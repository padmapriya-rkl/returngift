"""ReturnGift backend: one AWS Lambda function behind API Gateway (HTTP API).

Routes
  POST /upload             {eventId, image (base64 JPEG)}  -> {entries: [...]}
  GET  /entries?eventId=..                                 -> {entries: [...]}
  PUT  /entries/{entryId}  {eventId, name_english, amount} -> {entry}
  DELETE /entries/{entryId}?eventId=..                     -> {deleted}
  POST /ask                {eventId, question}             -> {answer, matches}

Environment variables
  TABLE_NAME  DynamoDB table (partition key eventId, sort key entryId)
  BUCKET_NAME S3 bucket for page photos
  MODEL_ID    Bedrock model ID, e.g. apac.amazon.nova-lite-v1:0
  USE_FAKE    "1" to run without AWS (in-memory storage + sample AI reply)
"""
import base64
import hashlib
import json
import os
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal

USE_FAKE = os.environ.get("USE_FAKE") == "1"
# Leave TABLE_NAME empty to keep entries as a JSON file in S3 instead of DynamoDB.
TABLE_NAME = os.environ.get("TABLE_NAME", "")
PREFIX = os.environ.get("S3_PREFIX", "returngift/")
BUCKET_NAME = os.environ.get("BUCKET_NAME", "")
MODEL_ID = os.environ.get("MODEL_ID", "apac.amazon.nova-lite-v1:0")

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

_memory = {}  # used only when USE_FAKE=1

if not USE_FAKE:
    import boto3
    from boto3.dynamodb.conditions import Key
    _s3 = boto3.client("s3")
    _bedrock = boto3.client("bedrock-runtime")
    _table = boto3.resource("dynamodb").Table(TABLE_NAME) if TABLE_NAME else None


def _s3_key(event_id):
    return f"{PREFIX}{event_id}/entries.json"


def _s3_load(event_id):
    try:
        obj = _s3.get_object(Bucket=BUCKET_NAME, Key=_s3_key(event_id))
    except Exception as exc:  # a new function has no file yet
        code = getattr(exc, "response", {}).get("Error", {}).get("Code", "")
        if code in ("NoSuchKey", "404", "AccessDenied"):
            return []
        raise
    return json.loads(obj["Body"].read(), parse_float=Decimal)


def _s3_save(event_id, items):
    _s3.put_object(Bucket=BUCKET_NAME, Key=_s3_key(event_id), ContentType="application/json",
                   Body=json.dumps(items, cls=_Enc, ensure_ascii=False).encode("utf-8"))


def save_photo(event_id, image_bytes):
    key = f"{PREFIX}{event_id}/pages/{uuid.uuid4()}.jpg"
    if not USE_FAKE and BUCKET_NAME:
        _s3.put_object(Bucket=BUCKET_NAME, Key=key, Body=image_bytes, ContentType="image/jpeg")
    return key


def put_entries(items):
    if USE_FAKE:
        for it in items:
            _memory[(it["eventId"], it["entryId"])] = dict(it)
        return
    if _table is None:
        by_event = {}
        for it in items:
            by_event.setdefault(it["eventId"], []).append(it)
        for ev, new in by_event.items():
            _s3_save(ev, _s3_load(ev) + new)
        return
    with _table.batch_writer() as batch:
        for it in items:
            batch.put_item(Item=it)


def list_entries(event_id):
    if USE_FAKE:
        items = [v for (ev, _), v in _memory.items() if ev == event_id]
    elif _table is None:
        items = _s3_load(event_id)
    else:
        items, kwargs = [], {"KeyConditionExpression": Key("eventId").eq(event_id)}
        while True:
            page = _table.query(**kwargs)
            items += page.get("Items", [])
            if "LastEvaluatedKey" not in page:
                break
            kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    return sorted(items, key=lambda i: i.get("createdAt", ""))


def update_entry(event_id, entry_id, fields):
    if USE_FAKE:
        item = _memory.get((event_id, entry_id))
        if item is None:
            return None
        item.update(fields)
        return item
    if _table is None:
        items = _s3_load(event_id)
        for it in items:
            if it.get("entryId") == entry_id:
                it.update(fields)
                _s3_save(event_id, items)
                return it
        return None
    names, values, sets = {}, {}, []
    for i, (k, v) in enumerate(fields.items()):
        names[f"#f{i}"], values[f":v{i}"] = k, v
        sets.append(f"#f{i} = :v{i}")
    return _table.update_item(
        Key={"eventId": event_id, "entryId": entry_id},
        UpdateExpression="SET " + ", ".join(sets),
        ExpressionAttributeNames=names, ExpressionAttributeValues=values,
        ConditionExpression="attribute_exists(entryId)", ReturnValues="ALL_NEW",
    )["Attributes"]

def delete_entry(event_id, entry_id):
    if USE_FAKE:
        return _memory.pop((event_id, entry_id), None) is not None
    if _table is None:
        items = _s3_load(event_id)
        kept = [it for it in items if it.get("entryId") != entry_id]
        _s3_save(event_id, kept)
        return len(kept) < len(items)
    _table.delete_item(Key={"eventId": event_id, "entryId": entry_id})
    return True

# ---------------------------------------------------------------- AI


def ask_model(content, max_tokens=4000, temperature=0):
    resp = _bedrock.converse(
        modelId=MODEL_ID,
        messages=[{"role": "user", "content": content}],
        inferenceConfig={"maxTokens": max_tokens, "temperature": temperature},
    )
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


def _read_once(image_bytes, temperature):
    reply = ask_model([
        {"image": {"format": "jpeg", "source": {"bytes": image_bytes}}},
        {"text": EXTRACT_PROMPT},
    ], temperature=temperature)
    data = parse_json(reply)
    return data.get("entries", []) if isinstance(data, dict) else data


def _cross_check(first, second):
    """Flag entries where two independent readings of the page disagree."""
    from difflib import SequenceMatcher
    unused = list(range(len(second)))
    for i, entry in enumerate(first):
        name = (entry.get("name_english") or "").lower()
        best, best_score = None, 0.0
        for j in unused:
            score = SequenceMatcher(None, name, (second[j].get("name_english") or "").lower()).ratio()
            if score > best_score:
                best, best_score = j, score
        if best is None or best_score < 0.6:
            if len(first) == len(second) and i in unused:  # same line count: compare line by line
                best = i
            else:
                entry["confidence"] = "medium" if entry.get("confidence") == "high" else entry.get("confidence")
                continue
        unused.remove(best)
        a, b = to_amount(entry.get("amount")), to_amount(second[best].get("amount"))
        if a != b:
            entry["confidence"] = "low"
            other = indian(b) if b is not None else "no amount"
            entry["notes"] = "; ".join(x for x in [entry.get("notes"), f"second reading: {other}"] if x)
        if a is None:
            entry["confidence"] = "low"
    return first


def read_page(image_bytes):
    if USE_FAKE:
        return [dict(e) for e in FAKE_ENTRIES]
    # Read the page twice at the same time; where the two readings disagree, ask a human to check.
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=2) as pool:
        main = pool.submit(_read_once, image_bytes, 0)
        check = pool.submit(_read_once, image_bytes, 0.7)
        first = main.result()
        try:
            second = check.result()
        except Exception:
            return first
    return _cross_check(first, second)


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

# ---------------------------------------------------------------- routes


def handle_upload(body):
    event_id, image_b64 = (body.get("eventId") or "").strip(), body.get("image") or ""
    if not event_id or not image_b64:
        return respond(400, {"error": "eventId and image are required"})
    if "," in image_b64[:100]:  # strip "data:image/jpeg;base64,"
        image_b64 = image_b64.split(",", 1)[1]
    image = base64.b64decode(image_b64)

    # Same photo already added to this function? Don't read it twice.
    page_hash = hashlib.sha256(image).hexdigest()
    if any(e.get("pageHash") == page_hash for e in list_entries(event_id)):
        return respond(409, {"error": "This page was already added to this function.", "duplicate": True})

    key = save_photo(event_id, image)
    try:
        raw_entries = read_page(image)
    except Exception as exc:
        return respond(502, {"error": f"Could not read the page: {exc}"})
    now = datetime.now(timezone.utc).isoformat()
    items = []
    for i, raw in enumerate(raw_entries):
        item = {"eventId": event_id, "entryId": str(uuid.uuid4()), "pageKey": key, "pageHash": page_hash,
                "createdAt": f"{now}#{i:03d}", "amount": to_amount(raw.get("amount")),
                "confidence": (raw.get("confidence") or "low").lower()}
        for f in FIELDS:
            item[f] = raw.get(f) or None
        items.append(item)
    put_entries(items)
    return respond(200, {"entries": items})


def handle_list(params):
    event_id = (params or {}).get("eventId")
    if not event_id:
        return respond(400, {"error": "eventId is required"})
    return respond(200, {"entries": list_entries(event_id)})


def handle_update(entry_id, body):
    event_id = body.get("eventId")
    if not event_id:
        return respond(400, {"error": "eventId is required"})
    fields = {"confidence": "verified"}
    for f in FIELDS:
        if f in body:
            fields[f] = body[f] or None
    if "amount" in body:
        fields["amount"] = to_amount(body["amount"])
    entry = update_entry(event_id, entry_id, fields)
    if entry is None:
        return respond(404, {"error": "Entry not found"})
    return respond(200, {"entry": entry})


def handle_delete(entry_id, params):
    event_id = (params or {}).get("eventId")
    if not event_id:
        return respond(400, {"error": "eventId is required"})
    if not delete_entry(event_id, entry_id):
        return respond(404, {"error": "Entry not found"})
    return respond(200, {"deleted": entry_id})


def handle_ask(body):
    event_id, question = body.get("eventId"), (body.get("question") or "").strip()
    if not event_id or not question:
        return respond(400, {"error": "eventId and question are required"})
    entries = list_entries(event_id)
    if not entries:
        return respond(200, {"answer": "No entries saved for this function yet.", "matches": []})
    try:
        return respond(200, answer_question(entries, question))
    except Exception as exc:
        return respond(502, {"error": f"Could not answer: {exc}"})


def lambda_handler(event, context):
    method = event.get("requestContext", {}).get("http", {}).get("method", "GET")
    path = event.get("rawPath", "/")
    if method == "OPTIONS":
        return respond(200, {})
    try:
        if method == "POST" and path.endswith("/upload"):
            return handle_upload(body_of(event))
        if method == "GET" and path.endswith("/entries"):
            return handle_list(event.get("queryStringParameters"))
        if method == "DELETE" and "/entries/" in path:
            return handle_delete(path.rsplit("/", 1)[-1], event.get("queryStringParameters"))
        if method == "PUT" and "/entries/" in path:
            return handle_update(path.rsplit("/", 1)[-1], body_of(event))
        if method == "POST" and path.endswith("/ask"):
            return handle_ask(body_of(event))
        return respond(404, {"error": f"No route for {method} {path}"})
    except Exception as exc:
        return respond(500, {"error": str(exc)})
