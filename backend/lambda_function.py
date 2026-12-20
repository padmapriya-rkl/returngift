"""ReturnGift v2 backend: one AWS Lambda function behind API Gateway (HTTP API).

Sign-in is Google through Firebase Authentication. API Gateway checks the Firebase ID token
(JWT authorizer) before the request reaches this function, and passes the user's ID in
requestContext.authorizer.jwt.claims.sub.

Every user has their own functions (wedding, housewarming, ...). Each function is one item in
the Functions table, and all of its gift entries sit together in the Entries table under the
function's ID, so one function's entries come back with a single query.

  Functions table  partition key userId,     sort key functionId
  Entries table    partition key functionId, sort key entryId

Routes (all need "Authorization: Bearer <Firebase ID token>", except GET /)
  GET    /functions                         -> {functions: [...]}
  POST   /functions                         {name, type, date?, place?} -> {function}
  GET    /functions/{fid}                   -> {function}
  PUT    /functions/{fid}                   {name?, type?, date?, place?} -> {function}
  DELETE /functions/{fid}                   -> {deleted}
  GET    /functions/{fid}/entries           -> {entries: [...]}
  POST   /functions/{fid}/entries           {name, amount?, gift_item?, place?, name_english?} -> {entry, function}
                                            (a gift typed in by hand; the photo scan stays the main way in)
  POST   /functions/{fid}/upload            {image (base64 JPEG)} -> {entries: [...], function}
  PUT    /functions/{fid}/entries/{eid}     {name_english?, amount?, ...} -> {entry, function}
  DELETE /functions/{fid}/entries/{eid}     -> {deleted, function}
  POST   /functions/{fid}/ask               {question} -> {answer, matches}
  GET    /                                  health check

Environment variables
  FUNCTIONS_TABLE, ENTRIES_TABLE  the two DynamoDB tables above
  BUCKET_NAME     S3 bucket for page photos (users/{userId}/functions/{fid}/pages/...)
  MODEL_ID        Bedrock model ID
  GEMINI_API_KEY  optional. Only used as a stand-in while Bedrock is blocked for the account
                  ("Operation not allowed"). Leave empty to use Bedrock only.
  GEMINI_MODEL    optional, comma-separated Gemini model IDs to try in order.
  USE_FAKE        "1" to run without AWS (in-memory storage, sample AI reply; the user comes
                  from an X-Debug-User header instead of a Firebase token)
"""
import base64
import hashlib
import json
import os
import re
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from decimal import Decimal

USE_FAKE = os.environ.get("USE_FAKE") == "1"
FUNCTIONS_TABLE = os.environ.get("FUNCTIONS_TABLE", "")
ENTRIES_TABLE = os.environ.get("ENTRIES_TABLE", "")
BUCKET_NAME = os.environ.get("BUCKET_NAME", "")
MODEL_ID = os.environ.get("MODEL_ID", "apac.amazon.nova-lite-v1:0")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
GEMINI_MODELS = [m.strip() for m in os.environ.get(
    "GEMINI_MODEL", "gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.8-flash").split(",") if m.strip()]

FUNCTION_TYPES = ["wedding", "engagement", "haldi", "babyshower", "naming", "housewarming",
                  "birthday", "anniversary", "other"]
MAX_FUNCTIONS_PER_USER = 200
MAX_IMAGE_BYTES = 8 * 1024 * 1024

EXTRACT_PROMPT = """You are reading one page of an Indian family's wedding/function gift register
(called moi in Tamil, shagun in Hindi). Each line records who gave a gift and how much.
The photo may be rotated or slanted. Entries may be in Tamil, Hindi, Kannada or English, or mixed.
Amounts may look like "Rs.501", "1000/-", "1,00,000/-" (Indian digit grouping), or be written in words.

First read each line carefully, letter by letter, then return ONLY a JSON array, no explanation.
One object per entry:
{"name_original": "the whole line's name part exactly as written, in its original script",
 "script": "tamil|hindi|kannada|english|mixed",
 "name_english": "ONLY the person's or family's name in English letters, e.g. 'Kumar' or 'Kumar Family'",
 "place": "town if written (e.g. Madurai, Chennai) else null",
 "relation": "relation word if written (mama/uncle, akka, aunty, mausi, friend...) else null",
 "gift_item": "item if written (gold ring, silver lamp, saree, sofa set...) in English, else null",
 "amount": number in rupees, or null if no amount is written or it is unreadable,
 "notes": "e.g. crossed-out amount, else null",
 "confidence": "high|medium|low"}

Rules:
- name_english must NOT contain the place, the relation word or the gift item. Put those in their own fields.
  Keep "Family" / "& family" as part of the name, in English: "குடும்பம்", "और परिवार", "parivar"
  all become "Family" (e.g. "Kumar Family", never "Kumar aur Parivar").
- Write gift_item, relation and place in plain English (e.g. "silver plate", "aunt", "friend"),
  not transliterated Hindi or Tamil.
- Transliterate Tamil and Hindi names into the usual Indian English spelling of that name.
- Amounts written in words (English, Tamil or Hindi, e.g. "five thousand one", "ஐந்நூற்று ஒன்று",
  "पाँच सौ एक") must be converted to the number (5001, 501, 501).
- If an amount is crossed out and a new one written, use the new amount and put the old one in notes.
- "₹" or "Rs" before an amount is the rupee sign, NOT a digit (it often looks like a 2, 3, 7 or Z).
  "/-" or "/" after an amount means "only", NOT a digit (it often looks like a 1).
  So "₹6,500/-" is 6500 - never 36500, 26500 or 65001.
- Gift amounts are almost always round: they end in 000, 500, 100, 001, 501, 101 or 51.
  If your reading is not like that, look again; if still unsure, use "low" confidence.
- Read digits carefully: 1/7, 2/7, 4/6, 3/5, 0/6 are often confused in handwriting.
- Pages can have several sections with their own headings. Read every section and every numbered
  line; return exactly one entry per numbered line, in order.
- Use "low" or "medium" confidence whenever any part is unclear.
- Never invent entries or amounts. Ignore headings, page numbers and line numbers.
- If the page has no entries, return []."""

ASK_PROMPT = """You help an Indian family look up their wedding gift register (moi / shagun book).

All saved entries (JSON):
{entries}

Question: "{question}"

Rules:
- Answer ONLY from these entries. If nothing matches, say so plainly.
- The same person can be written differently: other scripts, spellings, initials, or with
  words like uncle, family, "& co", or a place (e.g. "முத்துசாமி", "Muthusamy", "Muthu uncle").
  Treat them as the same person when reasonable, and say when you are not sure.
- If the user is going to someone's function and asks what to give, tell them what that
  person gave before and that families usually return the same amount or a little more.
- Format amounts in Indian style (Rs. 1,00,000). Keep the answer short and friendly.
- Plain text only: no markdown, no ** or #. For a list, put each item on its own line.

Return ONLY JSON: {{"answer": "...", "matches": ["entryId", ...]}}"""

FAKE_ENTRIES = [
    {"name_original": "Ramesh & Family", "script": "english", "name_english": "Ramesh",
     "gift_item": None, "amount": 50000, "notes": "& family", "confidence": "high"},
    {"name_original": "सुनीता शर्मा", "script": "hindi", "name_english": "Sunita Sharma",
     "gift_item": "gold chain", "amount": 90000, "notes": None, "confidence": "high"},
    {"name_original": "लक्ष्मी देवी", "script": "hindi", "name_english": "Lakshmi Devi",
     "gift_item": "silver plate", "amount": 12000, "notes": None, "confidence": "medium"},
]
FIELDS = ["name_original", "script", "name_english", "place", "relation", "gift_item", "notes"]

# ---------------------------------------------------------------- storage

_fake_functions = {}  # (userId, functionId) -> item; used only when USE_FAKE=1
_fake_entries = {}    # (functionId, entryId) -> item
_fake_photos = {}     # S3 key -> bytes

if not USE_FAKE:
    import boto3
    from boto3.dynamodb.conditions import Key
    _s3 = boto3.client("s3")
    _bedrock = boto3.client("bedrock-runtime")
    _ddb = boto3.resource("dynamodb")
    _functions = _ddb.Table(FUNCTIONS_TABLE)
    _entries = _ddb.Table(ENTRIES_TABLE)


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def _query_all(table, condition):
    items, kwargs = [], {"KeyConditionExpression": condition}
    while True:
        page = table.query(**kwargs)
        items += page.get("Items", [])
        if "LastEvaluatedKey" not in page:
            return items
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]


# Functions: one item per function, owned by one user.

def get_function(user_id, function_id):
    if USE_FAKE:
        item = _fake_functions.get((user_id, function_id))
        return dict(item) if item else None
    return _functions.get_item(Key={"userId": user_id, "functionId": function_id}).get("Item")


def list_functions(user_id):
    if USE_FAKE:
        items = [dict(v) for (u, _), v in _fake_functions.items() if u == user_id]
    else:
        items = _query_all(_functions, Key("userId").eq(user_id))
    return sorted(items, key=lambda f: f.get("createdAt", ""), reverse=True)


def put_function(item):
    if USE_FAKE:
        _fake_functions[(item["userId"], item["functionId"])] = dict(item)
    else:
        _functions.put_item(Item=item)
    return item


def update_function(user_id, function_id, fields):
    fields = dict(fields, updatedAt=now_iso())
    if USE_FAKE:
        item = _fake_functions[(user_id, function_id)]
        item.update(fields)
        return dict(item)
    names, values, sets = {}, {}, []
    for i, (k, v) in enumerate(fields.items()):
        names[f"#f{i}"], values[f":v{i}"] = k, v
        sets.append(f"#f{i} = :v{i}")
    return _functions.update_item(
        Key={"userId": user_id, "functionId": function_id},
        UpdateExpression="SET " + ", ".join(sets),
        ExpressionAttributeNames=names, ExpressionAttributeValues=values,
        ConditionExpression="attribute_exists(functionId)", ReturnValues="ALL_NEW",
    )["Attributes"]


def delete_function_item(user_id, function_id):
    if USE_FAKE:
        _fake_functions.pop((user_id, function_id), None)
    else:
        _functions.delete_item(Key={"userId": user_id, "functionId": function_id})


# Entries: all of one function's entries share its functionId.

def list_entries(function_id):
    if USE_FAKE:
        items = [dict(v) for (f, _), v in _fake_entries.items() if f == function_id]
    else:
        items = _query_all(_entries, Key("functionId").eq(function_id))
    return sorted(items, key=lambda e: e.get("createdAt", ""))


def put_entries(items):
    if USE_FAKE:
        for it in items:
            _fake_entries[(it["functionId"], it["entryId"])] = dict(it)
        return
    with _entries.batch_writer() as batch:
        for it in items:
            batch.put_item(Item=it)


def update_entry(function_id, entry_id, fields):
    if USE_FAKE:
        item = _fake_entries.get((function_id, entry_id))
        if item is None:
            return None
        item.update(fields)
        return dict(item)
    names, values, sets = {}, {}, []
    for i, (k, v) in enumerate(fields.items()):
        names[f"#f{i}"], values[f":v{i}"] = k, v
        sets.append(f"#f{i} = :v{i}")
    try:
        return _entries.update_item(
            Key={"functionId": function_id, "entryId": entry_id},
            UpdateExpression="SET " + ", ".join(sets),
            ExpressionAttributeNames=names, ExpressionAttributeValues=values,
            ConditionExpression="attribute_exists(entryId)", ReturnValues="ALL_NEW",
        )["Attributes"]
    except _ddb.meta.client.exceptions.ConditionalCheckFailedException:
        return None


def delete_entry(function_id, entry_id):
    if USE_FAKE:
        return _fake_entries.pop((function_id, entry_id), None) is not None
    old = _entries.delete_item(Key={"functionId": function_id, "entryId": entry_id},
                               ReturnValues="ALL_OLD")
    return "Attributes" in old


def delete_all_entries(function_id):
    entries = list_entries(function_id)
    if USE_FAKE:
        for e in entries:
            _fake_entries.pop((function_id, e["entryId"]), None)
        return
    with _entries.batch_writer() as batch:
        for e in entries:
            batch.delete_item(Key={"functionId": function_id, "entryId": e["entryId"]})


# Page photos in S3, one folder per user and function.

def _photo_prefix(user_id, function_id):
    return f"users/{user_id}/functions/{function_id}/pages/"


def save_photo(user_id, function_id, image_bytes):
    key = f"{_photo_prefix(user_id, function_id)}{uuid.uuid4()}.jpg"
    if USE_FAKE:
        _fake_photos[key] = image_bytes
    elif BUCKET_NAME:
        _s3.put_object(Bucket=BUCKET_NAME, Key=key, Body=image_bytes, ContentType="image/jpeg")
    return key


def delete_photos(user_id, function_id):
    prefix = _photo_prefix(user_id, function_id)
    if USE_FAKE:
        for k in [k for k in _fake_photos if k.startswith(prefix)]:
            del _fake_photos[k]
        return
    if not BUCKET_NAME:
        return
    for page in _s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET_NAME, Prefix=prefix):
        keys = [{"Key": o["Key"]} for o in page.get("Contents", [])]
        if keys:
            _s3.delete_objects(Bucket=BUCKET_NAME, Delete={"Objects": keys, "Quiet": True})


def refresh_totals(user_id, function_id):
    """Keep the counts shown on the home page in step with the function's entries."""
    entries = list_entries(function_id)
    total = sum((e.get("amount") or Decimal(0)) for e in entries)
    pages = len({e.get("pageKey") for e in entries if e.get("pageKey")})
    return update_function(user_id, function_id, {
        "entryCount": len(entries), "totalAmount": Decimal(total), "pageCount": pages})


# ---------------------------------------------------------------- AI


LAST_ENGINE = {"name": "bedrock"}  # which AI answered the current request (one request per Lambda at a time)


def bedrock_blocked(exc):
    """True when Bedrock refuses the whole account (new-account hold), not for ordinary errors."""
    code = getattr(exc, "response", {}).get("Error", {}).get("Code", "")
    text = str(exc)
    return "Operation not allowed" in text or "use case details" in text.lower() or code == "AccessDeniedException"


def ask_gemini(content, max_tokens):
    """Same request as ask_model, sent to the Google Gemini API (stand-in while Bedrock is blocked)."""
    parts = []
    for c in content:
        if "image" in c:
            parts.append({"inline_data": {"mime_type": "image/jpeg",
                                          "data": base64.b64encode(c["image"]["source"]["bytes"]).decode()}})
        elif "text" in c:
            parts.append({"text": c["text"]})
    def body(low_thinking):
        # Thinking tokens count against this limit on newer models, so leave room.
        cfg = {"maxOutputTokens": min(max_tokens * 4, 32000), "responseMimeType": "application/json"}
        if low_thinking:  # keeps replies well inside API Gateway's 30 s limit
            cfg["thinkingConfig"] = {"thinkingLevel": "low"}
        return json.dumps({"contents": [{"role": "user", "parts": parts}], "generationConfig": cfg}).encode()

    last = "no Gemini model configured"
    deadline = time.monotonic() + 27  # API Gateway gives up at 30 s
    for model in GEMINI_MODELS:
        for low_thinking in (True, False):
            remaining = deadline - time.monotonic()
            if remaining < 4:
                raise RuntimeError(last)
            req = urllib.request.Request(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                data=body(low_thinking), method="POST",
                headers={"Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY})
            try:
                with urllib.request.urlopen(req, timeout=min(remaining, 18)) as r:
                    data = json.loads(r.read())
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", "replace")[:300]
                last = f"Gemini {model} returned HTTP {e.code}: {detail}"
                if e.code == 400 and low_thinking and "think" in detail.lower():
                    continue  # this model has no thinking setting: same model, without it
                if e.code in (404, 429, 500, 503):
                    break  # not offered to this key, no free quota, or overloaded: next model
                raise RuntimeError(last)
            except (urllib.error.URLError, TimeoutError) as e:
                last = f"Gemini {model} did not answer in time ({e})"
                break
            cand = (data.get("candidates") or [{}])[0]
            text = "".join(p.get("text", "") for p in cand.get("content", {}).get("parts", [])
                           if not p.get("thought"))
            if text.strip():
                return text
            last = f"Gemini {model} sent an empty reply ({cand.get('finishReason')})"
            break
    raise RuntimeError(last)


def ask_model(content, max_tokens=4000):
    LAST_ENGINE["name"] = "bedrock"
    try:
        resp = _bedrock.converse(
            modelId=MODEL_ID,
            messages=[{"role": "user", "content": content}],
            inferenceConfig={"maxTokens": max_tokens, "temperature": 0},
        )
    except Exception as exc:
        if GEMINI_API_KEY and bedrock_blocked(exc):
            LAST_ENGINE["name"] = "gemini"
            return ask_gemini(content, max_tokens)
        raise
    return "".join(p.get("text", "") for p in resp["output"]["message"]["content"])


def parse_json(text):
    text = re.sub(r"```(?:json)?", "", text).strip()
    pairs = [("[", "]"), ("{", "}")]
    pairs.sort(key=lambda p: text.find(p[0]) if text.find(p[0]) != -1 else len(text))
    for o, c in pairs:  # try whichever bracket comes first
        s, e = text.find(o), text.rfind(c)
        if s != -1 and e > s:
            try:
                return json.loads(text[s:e + 1])
            except json.JSONDecodeError:
                pass
    raise ValueError("AI did not return JSON: " + text[:200])


def read_page(image_bytes):
    if USE_FAKE:
        return [dict(e) for e in FAKE_ENTRIES]
    reply = ask_model([
        {"image": {"format": "jpeg", "source": {"bytes": image_bytes}}},
        {"text": EXTRACT_PROMPT},
    ])
    data = parse_json(reply)
    return data.get("entries", []) if isinstance(data, dict) else data


def answer_question(entries, question):
    if USE_FAKE:
        q = question.lower()

        def matches(e):
            words = (e.get("name_english") or "").lower().split() + (e.get("gift_item") or "").lower().split()
            return any(w in q for w in words if len(w) > 2)

        hits = [e for e in entries if matches(e)]
        if not hits:
            return {"answer": "No matching entry found.", "matches": []}

        def line(e):
            gift = f" a {e['gift_item']} worth" if e.get("gift_item") else ""
            return f"{e['name_english']} gave{gift} Rs. {indian(e.get('amount'))}"
        return {"answer": ". ".join(line(e) for e in hits) + ".", "matches": [e["entryId"] for e in hits]}
    keep = ["entryId", "name_original", "name_english", "place", "relation", "gift_item", "amount", "notes"]
    compact = [{k: e.get(k) for k in keep} for e in entries]
    prompt = ASK_PROMPT.format(entries=json.dumps(compact, default=str, ensure_ascii=False), question=question)
    result = parse_json(ask_model([{"text": prompt}], max_tokens=1000))
    return {"answer": result.get("answer", ""), "matches": result.get("matches", [])}

# ---------------------------------------------------------------- helpers


def indian(n):
    """12345678 -> '1,23,45,678' (Indian digit grouping)."""
    if n is None:
        return "?"
    s = str(int(n))
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    return ",".join([head] + parts + [tail]) if head else ",".join(parts + [tail])


def to_amount(value):
    if value is None:
        return None
    match = re.search(r"\d[\d,]*(\.\d+)?", str(value))  # "Rs.501", "1,00,000/-", 5000
    try:
        return Decimal(match.group(0).replace(",", "")) if match else None
    except Exception:
        return None


class _Enc(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, Decimal):
            return int(o) if o == o.to_integral_value() else float(o)
        return super().default(o)


def respond(status, body):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "*",
                    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS"},
        "body": json.dumps(body, cls=_Enc, ensure_ascii=False),
    }


def body_of(event):
    raw = event.get("body") or "{}"
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8")
    return json.loads(raw)

AI_PAUSED = ("Handwriting reading is paused: AWS is still enabling Amazon Bedrock (the AI service) "
             "for our new AWS account. Your saved entries, edits and the return planner still work.")


def ai_error(prefix, exc):
    """Turn Bedrock account-level blocks into a plain message; keep other errors as they are."""
    if bedrock_blocked(exc):
        return respond(503, {"error": AI_PAUSED, "aiPaused": True})
    print(f"{prefix}:", repr(exc))  # details go to CloudWatch, not to the user
    return respond(502, {"error": f"{prefix}. Please try again, or use a clearer photo."})

# ---------------------------------------------------------------- routes


def user_of(event):
    """The signed-in user's Firebase ID, as checked by API Gateway's JWT authorizer."""
    claims = (((event.get("requestContext") or {}).get("authorizer") or {}).get("jwt") or {}).get("claims") or {}
    user_id = claims.get("sub") or claims.get("user_id")
    if not user_id and USE_FAKE:
        headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
        user_id = headers.get("x-debug-user", "local-user")
    return user_id


def clean_function_fields(body, partial=False):
    out = {}
    if "name" in body or not partial:
        name = re.sub(r"\s+", " ", str(body.get("name") or "")).strip()
        if not name:
            raise ValueError("Give the function a name, for example Priya's wedding.")
        out["name"] = name[:80]
    if "type" in body or not partial:
        kind = str(body.get("type") or "other").strip().lower()
        out["type"] = kind if kind in FUNCTION_TYPES else "other"
        # "Other" functions can carry their own name, e.g. Seemantham or Upanayanam.
        label = re.sub(r"\s+", " ", str(body.get("typeLabel") or "")).strip()[:40]
        out["typeLabel"] = label if out["type"] == "other" and label else None
    if "date" in body:
        date = str(body.get("date") or "").strip() or None
        if date and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
            raise ValueError("Use a date like 2026-12-20.")
        out["date"] = date
    if "place" in body:
        out["place"] = re.sub(r"\s+", " ", str(body.get("place") or "")).strip()[:60] or None
    return out


def handle_list_functions(user_id):
    return respond(200, {"functions": list_functions(user_id)})


def handle_create_function(user_id, body):
    fields = clean_function_fields(body)
    fields.setdefault("date", None)
    fields.setdefault("place", None)
    if len(list_functions(user_id)) >= MAX_FUNCTIONS_PER_USER:
        raise ValueError("You have reached the limit of functions for one account.")
    now = now_iso()
    item = {"userId": user_id, "functionId": str(uuid.uuid4()), **fields,
            "entryCount": 0, "totalAmount": Decimal(0), "pageCount": 0,
            "createdAt": now, "updatedAt": now}
    return respond(201, {"function": put_function(item)})


def handle_update_function(user_id, function_id, body):
    fields = clean_function_fields(body, partial=True)
    if not fields:
        raise ValueError("Nothing to change.")
    return respond(200, {"function": update_function(user_id, function_id, fields)})


def handle_delete_function(user_id, function_id):
    delete_all_entries(function_id)
    delete_photos(user_id, function_id)
    delete_function_item(user_id, function_id)
    return respond(200, {"deleted": function_id})


def handle_upload(user_id, function_id, body):
    image_b64 = body.get("image") or ""
    if not image_b64:
        return respond(400, {"error": "image is required"})
    if "," in image_b64[:100]:  # strip "data:image/jpeg;base64,"
        image_b64 = image_b64.split(",", 1)[1]
    try:
        image = base64.b64decode(image_b64, validate=True)
    except Exception:
        return respond(400, {"error": "The photo could not be read. Please try again."})
    if len(image) > MAX_IMAGE_BYTES:
        return respond(413, {"error": "The photo is too large (max 8 MB)."})
    if not image.startswith(b"\xff\xd8"):
        return respond(400, {"error": "Please upload a JPEG photo."})

    # Same photo already added to this function? Don't read it twice.
    page_hash = hashlib.sha256(image).hexdigest()
    if any(e.get("pageHash") == page_hash for e in list_entries(function_id)):
        return respond(409, {"error": "This page was already added to this function.", "duplicate": True})

    try:
        raw_entries = read_page(image)
    except Exception as exc:
        return ai_error("Could not read the page", exc)
    key = save_photo(user_id, function_id, image)
    now = now_iso()
    items = []
    for i, raw in enumerate(raw_entries):
        item = {"functionId": function_id, "entryId": str(uuid.uuid4()), "userId": user_id,
                "pageKey": key, "pageHash": page_hash,
                "createdAt": f"{now}#{i:03d}", "amount": to_amount(raw.get("amount")),
                "confidence": (raw.get("confidence") or "low").lower(),
                "readBy": "fake" if USE_FAKE else LAST_ENGINE["name"]}
        for f in FIELDS:
            item[f] = raw.get(f) or None
        items.append(item)
    put_entries(items)
    return respond(200, {"entries": items, "function": refresh_totals(user_id, function_id)})


def script_of(text):
    """Which script a typed name is in, for the badge in the entries table."""
    scripts = set()
    for ch in text:
        if "\u0b80" <= ch <= "\u0bff":
            scripts.add("tamil")
        elif "\u0900" <= ch <= "\u097f":
            scripts.add("hindi")
        elif "\u0c80" <= ch <= "\u0cff":
            scripts.add("kannada")
        elif ch.isascii() and ch.isalpha():
            scripts.add("english")
    return scripts.pop() if len(scripts) == 1 else ("mixed" if scripts else None)


def handle_add_entry(user_id, function_id, body):
    """A gift typed in by hand (no photo, no AI). Counts as checked, like a fixed entry."""
    def text(key, limit):
        return re.sub(r"\s+", " ", str(body.get(key) or "")).strip()[:limit] or None

    name = text("name", 80)
    if not name:
        raise ValueError("Enter the name of the person who gave the gift.")
    script = script_of(name)
    amount = to_amount(body.get("amount")) if body.get("amount") not in (None, "") else None
    if body.get("amount") not in (None, "") and amount is None:
        raise ValueError("Enter the amount in numbers, for example 1001.")
    item = {"functionId": function_id, "entryId": str(uuid.uuid4()), "userId": user_id,
            "pageKey": None, "pageHash": None, "createdAt": f"{now_iso()}#000",
            "amount": amount, "confidence": "verified", "readBy": "manual",
            "name_original": name, "script": script,
            "name_english": text("name_english", 80) or (name if script == "english" else None),
            "place": text("place", 60), "relation": text("relation", 40),
            "gift_item": text("gift_item", 60), "notes": text("notes", 120)}
    put_entries([item])
    return respond(201, {"entry": item, "function": refresh_totals(user_id, function_id)})


def handle_update_entry(user_id, function_id, entry_id, body):
    fields = {"confidence": "verified"}
    for f in FIELDS:
        if f in body:
            fields[f] = body[f] or None
    if "amount" in body:
        fields["amount"] = to_amount(body["amount"])
    entry = update_entry(function_id, entry_id, fields)
    if entry is None:
        return respond(404, {"error": "Entry not found"})
    return respond(200, {"entry": entry, "function": refresh_totals(user_id, function_id)})


def handle_delete_entry(user_id, function_id, entry_id):
    if not delete_entry(function_id, entry_id):
        return respond(404, {"error": "Entry not found"})
    return respond(200, {"deleted": entry_id, "function": refresh_totals(user_id, function_id)})


def handle_ask(function_id, body):
    question = (body.get("question") or "").strip()
    if not question:
        return respond(400, {"error": "question is required"})
    entries = list_entries(function_id)
    if not entries:
        return respond(200, {"answer": "No entries saved for this function yet.", "matches": []})
    try:
        result = answer_question(entries, question)
        result["engine"] = "fake" if USE_FAKE else LAST_ENGINE["name"]
        return respond(200, result)
    except Exception as exc:
        return ai_error("Could not answer", exc)


ROUTE = re.compile(r"^/functions(?:/([A-Za-z0-9-]{1,64})(?:/(entries|upload|ask)(?:/([A-Za-z0-9-]{1,64}))?)?)?/?$")


def route(method, path, user_id, event):
    match = ROUTE.match(path)
    if not match:
        return respond(404, {"error": f"No route for {method} {path}"})
    function_id, section, entry_id = match.groups()

    if function_id is None:
        if method == "GET":
            return handle_list_functions(user_id)
        if method == "POST":
            return handle_create_function(user_id, body_of(event))
        return respond(405, {"error": "Method not allowed"})

    # Every function route checks the function belongs to this user first.
    # Someone else's function looks exactly like one that does not exist.
    if get_function(user_id, function_id) is None:
        return respond(404, {"error": "Function not found"})

    if section is None:
        if method == "GET":
            return respond(200, {"function": get_function(user_id, function_id)})
        if method == "PUT":
            return handle_update_function(user_id, function_id, body_of(event))
        if method == "DELETE":
            return handle_delete_function(user_id, function_id)
    elif section == "entries" and entry_id is None and method == "GET":
        return respond(200, {"entries": list_entries(function_id)})
    elif section == "entries" and entry_id is None and method == "POST":
        return handle_add_entry(user_id, function_id, body_of(event))
    elif section == "entries" and entry_id and method == "PUT":
        return handle_update_entry(user_id, function_id, entry_id, body_of(event))
    elif section == "entries" and entry_id and method == "DELETE":
        return handle_delete_entry(user_id, function_id, entry_id)
    elif section == "upload" and entry_id is None and method == "POST":
        return handle_upload(user_id, function_id, body_of(event))
    elif section == "ask" and entry_id is None and method == "POST":
        return handle_ask(function_id, body_of(event))
    return respond(405, {"error": "Method not allowed"})


def lambda_handler(event, context):
    method = event.get("requestContext", {}).get("http", {}).get("method", "GET")
    path = event.get("rawPath", "/")
    if method == "OPTIONS":
        return respond(200, {})
    if method == "GET" and path in ("", "/"):
        return respond(200, {"service": "ReturnGift API v2", "status": "ok"})
    user_id = user_of(event)
    if not user_id:
        return respond(401, {"error": "Please sign in again."})
    try:
        return route(method, path, user_id, event)
    except ValueError as exc:
        return respond(400, {"error": str(exc)})
    except Exception as exc:
        print("ERROR", method, path, repr(exc))
        return respond(500, {"error": "Something went wrong on our side. Please try again."})
