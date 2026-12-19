> This is our original plan from the start of the hackathon, kept for history. The final build differs:
> entries are stored in S3 (the sandbox had no DynamoDB) and the model is Claude Sonnet 4.5. See the README.

# ReturnGift: team plan

Deadline: **Sunday 20 Dec, midnight IST**. Aim to submit by **6 PM Sunday**.

Submission needs: public repo, demo video of 3 minutes or less on YouTube, short writeup
(problem, what we built, where AWS fits, AI tools used).

---

## Roles

| Role | Owner | Responsible for |
|---|---|---|
| 1. AI | _name_ | Bedrock prompt (page photo → JSON), name matching across scripts, "ask" and "return mode" prompts |
| 2. Backend | _name_ | S3 upload (presigned URL), Lambda functions, API Gateway, DynamoDB table |
| 3. Frontend | _name_ | React app: upload screen, review table, search/ask box; deploy on Amplify |
| 4. Data and demo | _name_ | Sample register pages, accuracy testing, README, architecture diagram, video script and editing |

---

## Friday 18 Dec: make the core path work

- [ ] **Everyone:** one AWS account on the **Free plan** (region `ap-south-1` Mumbai); add the others as IAM users
- [ ] **AI:** in the Bedrock playground, test 3–5 page photos (Tamil, Hindi, English) with Claude and Nova Lite; pick the more accurate model
- [ ] **Backend:** create the S3 bucket and DynamoDB table (`eventId` partition key, `entryId` sort key)
- [ ] **Backend:** Lambda `POST /upload-url` returns a presigned S3 URL
- [ ] **Backend + AI:** Lambda `POST /process` reads the photo, calls Bedrock, saves entries
- [ ] **Frontend:** React app with photo upload calling the two endpoints and showing the result table
- [ ] **Data:** write 4–5 realistic register pages (mixed scripts, one rotated, one messy) and photograph them

**Friday night goal:** photo in → entries saved in DynamoDB → shown in the app. Ugly UI is fine.

## Saturday 19 Dec: features and polish

- [ ] **Backend:** `GET /entries` and `PUT /entries/{id}` (correct an entry, mark it verified)
- [ ] **Frontend:** review table, unsure entries highlighted yellow, one-tap fix
- [ ] **AI + Backend:** `POST /ask` answers "What did Murugan uncle give?", matching name variants
- [ ] **AI:** return mode: "We're going to X's wedding" → what X gave + suggestion
- [ ] **Frontend:** clean, simple UI; deploy on Amplify; test on a phone
- [ ] **Data:** README updated, writeup draft, video script final

**Freeze features by Saturday 10 PM.** Only bug fixes after that.

## Sunday 20 Dec: video and submit

- [ ] Record the demo video in the morning (screen recording + voice)
- [ ] Upload to YouTube (unlisted is fine)
- [ ] Final README: setup steps, screenshots, AI tools used
- [ ] Submit the form by **6 PM**

---

## API

| Method | Path | Body / query | Returns |
|---|---|---|---|
| POST | `/upload-url` | `{eventId, contentType}` | `{uploadUrl, key}` |
| POST | `/process` | `{eventId, key}` | `{entries: [...]}` |
| GET | `/entries` | `?eventId=` | `{entries: [...]}` |
| PUT | `/entries/{entryId}` | `{eventId, ...fields}` | `{entry}` |
| POST | `/ask` | `{eventId, question}` | `{answer, matches}` |

## Entry format (DynamoDB item)

```json
{
  "eventId": "priya-wedding-2026",
  "entryId": "uuid",
  "name_original": "முருகன்",
  "script": "tamil",
  "name_english": "Murugan",
  "place": "Salem",
  "relation": "uncle",
  "amount": 1001,
  "notes": "+ family",
  "confidence": "high | medium | low | verified",
  "pageKey": "s3 key of the photo",
  "createdAt": "ISO time"
}
```

## Bedrock extraction prompt (starting point)

```
You are reading a page from an Indian wedding gift register (moi/shagun book).
The page may be rotated and may mix Tamil, Hindi and English.
Return ONLY a JSON array. For each entry:
{"name_original": "", "script": "tamil|hindi|english", "name_english": "",
 "place": "", "relation": "", "amount": 0, "notes": "", "confidence": "high|medium|low"}
Copy name_original exactly in the script it is written in. Do not translate it.
Use null for fields not written. Amount must be a number in rupees.
Never invent entries. Use low or medium confidence when anything is unclear.
```

---

## Demo video (3 minutes)

| Time | Show |
|---|---|
| 0:00–0:20 | The problem: a real gift notebook; "who gave what?" |
| 0:20–1:20 | Take a photo → entries appear → fix one yellow entry |
| 1:20–2:10 | Ask "What did Murugan uncle give?" → return mode |
| 2:10–2:40 | Architecture diagram + quick look at Bedrock and DynamoDB consoles |
| 2:40–3:00 | The hard part (handwriting, name variants) and what's next |

## Rules to remember

- All code written during the event (17–20 Dec); commit often so history shows it.
- The demo video must **show** AWS being used.
- List AI coding tools used in the writeup.
- Never commit AWS keys or `.env` files.
