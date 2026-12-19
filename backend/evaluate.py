"""Measure how well ReturnGift reads handwritten register pages.

1. Put the page photos in a folder, e.g. test_pages/page1.jpg, page2.jpg ...
2. Fill in an answer key CSV (see docs/answer_key_template.csv):
       page,name_english,amount,script
       page1.jpg,Ramesh,50000,english
       page1.jpg,Sunita Sharma,90000,hindi
3. Run against the deployed API (or the local server):
       python evaluate.py --api https://abc.execute-api.us-east-1.amazonaws.com \
                          --pages ../test_pages --key ../test_pages/answer_key.csv

It uploads every page, matches each expected entry to what the app read,
and prints an accuracy table you can paste into the README.
Only the Python standard library is used.
"""
import argparse
import base64
import csv
import json
import os
import re
import time
import unicodedata
import urllib.request
from collections import defaultdict
from difflib import SequenceMatcher


def norm(name):
    name = unicodedata.normalize("NFKC", name or "").lower()
    name = re.sub(r"\b(and|&|family|co|uncle|aunty|mr|mrs|smt|shri)\b", " ", name)
    return re.sub(r"[^a-z\u0900-\u0dff ]", " ", name).split()


def name_score(a, b):
    a, b = " ".join(norm(a)), " ".join(norm(b))
    return SequenceMatcher(None, a, b).ratio() if a and b else 0.0


def upload(api, event_id, path):
    image = base64.b64encode(open(path, "rb").read()).decode()
    body = json.dumps({"eventId": event_id, "image": image}).encode()
    req = urllib.request.Request(api.rstrip("/") + "/upload", data=body,
                                 headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read())["entries"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", required=True)
    ap.add_argument("--pages", required=True, help="folder with the page photos")
    ap.add_argument("--key", required=True, help="answer key CSV")
    args = ap.parse_args()

    expected = defaultdict(list)
    with open(args.key, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            expected[row["page"].strip()].append(row)

    event_id = f"eval-{int(time.time())}"
    totals = defaultdict(lambda: [0, 0, 0])  # script -> [entries, names ok, amounts ok]
    flagged_wrong = [0, 0]  # [wrong entries, of which flagged for review]

    for page, rows in expected.items():
        path = os.path.join(args.pages, page)
        if not os.path.exists(path):  # "1" -> page1.jpg / page1.png / 1.jpg ...
            for name in sorted(os.listdir(args.pages)):
                stem = os.path.splitext(name)[0].lower()
                if stem in (page.lower(), f"page{page}".lower()):
                    path = os.path.join(args.pages, name)
                    break
        print(f"\nReading {page} ...", flush=True)
        try:
            got = upload(args.api, event_id, path)
        except Exception as exc:
            detail = exc.read().decode("utf-8", "replace")[:300] if hasattr(exc, "read") else ""
            print(f"  FAILED: {exc} {detail}")
            continue
        used = set()
        for row in rows:
            best, best_i = 0.0, None
            for i, e in enumerate(got):
                if i in used:
                    continue
                s = name_score(row["name_english"], e.get("name_english"))
                if s > best:
                    best, best_i = s, i
            entry = got[best_i] if best_i is not None and best >= 0.5 else None
            if entry:
                used.add(best_i)
            name_ok = best >= 0.8
            try:
                amount_ok = entry is not None and float(entry.get("amount") or 0) == float(row["amount"] or 0)
            except ValueError:
                amount_ok = False
            script = (row.get("script") or "unknown").strip().lower()
            t = totals[script]
            t[0] += 1
            t[1] += name_ok
            t[2] += amount_ok
            if not (name_ok and amount_ok):
                flagged_wrong[0] += 1
                if entry and entry.get("confidence") in ("low", "medium"):
                    flagged_wrong[1] += 1
            mark = "ok " if name_ok and amount_ok else "XX "
            read = f"{entry.get('name_english')} / {entry.get('amount')}" if entry else "not found"
            print(f"  {mark} expected {row['name_english']} / {row['amount']}  ->  read {read}")

    print("\n| Script | Entries | Names correct | Amounts correct |")
    print("|---|---|---|---|")
    all_t = [0, 0, 0]
    for script, (n, names, amounts) in sorted(totals.items()):
        print(f"| {script.title()} | {n} | {names}/{n} ({names / n:.0%}) | {amounts}/{n} ({amounts / n:.0%}) |")
        all_t = [all_t[0] + n, all_t[1] + names, all_t[2] + amounts]
    if all_t[0]:
        n = all_t[0]
        print(f"| **All** | **{n}** | **{all_t[1]}/{n} ({all_t[1] / n:.0%})** | **{all_t[2]}/{n} ({all_t[2] / n:.0%})** |")
    if flagged_wrong[0]:
        print(f"\nOf {flagged_wrong[0]} entries with a mistake, {flagged_wrong[1]} were flagged yellow for review.")


if __name__ == "__main__":
    main()
