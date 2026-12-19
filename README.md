# ReturnGift

**Every gift your family received, searchable. Know what to give back.**

Built for **AWS Winter Hacks 2026** (WeMakeDevs × AWS Builder Center, Bharat Builds Tour).

---

## The problem

After every Indian wedding or family function, someone writes every cash gift into a notebook:
the *moi* book in Tamil Nadu, the *shagun* register in the north. Years later, when it is your
turn to attend their function, nobody can find the notebook, read the handwriting, or remember
who gave what.

## Our solution

Take a phone photo of a register page. ReturnGift reads the handwritten entries (Tamil, Hindi
or English), turns them into a searchable list, and answers questions like:

> "We're going to Murugan uncle's daughter's wedding. What did he give us?"

## Features

- **Read a page:** photo of a register page in, every handwritten entry out (name in its original script, name in English, gift item, amount)
- **Mixed scripts:** Tamil, Hindi and English on the same page; Indian amounts like `1,00,000/-`
- **Honest about uncertainty:** entries the AI isn't sure about are highlighted for a one-tap fix
- **Ask in plain words:** "What did Muthu uncle give?" matches முத்துசாமி / Muthusamy / Muthu uncle
- **Return planner:** tap a name to see what they gave and a suggested amount to give back
- **Every family function:** wedding, engagement, haldi, baby shower, naming ceremony, housewarming, birthday, anniversary

## Screenshots

Live on AWS, reading a handwritten Tamil page:

| Home (theme changes by itself) | Entries read from the photo |
|---|---|
| ![Home](docs/screenshots/home.jpg) | ![Entries](docs/screenshots/entries.jpg) |
| **Return planner** | **Ask across scripts** |
| ![Return planner](docs/screenshots/planner.jpg) | ![Ask](docs/screenshots/ask.jpg) |

The Return planner is plain code, not AI: it totals what that person gave and suggests the same
amount ending in 1 (as custom expects) or a little more.

## Accuracy

50 handwritten test entries on 4 pages (English, Hindi, Tamil and mixed; includes a crossed-out
amount, amounts written in words, an entry with no amount and repeated names). Measured with
`backend/evaluate.py` against `docs/answer_key.csv`, Claude Sonnet 4.5 on Bedrock:

| Script | Entries | Names correct | Amounts correct |
|---|---|---|---|
| English | 21 | 20/21 (95%) | 21/21 (100%) |
| Hindi | 7 | 7/7 (100%) | 5/7 (71%) |
| Mixed | 11 | 9/11 (82%) | 7/11 (64%) |
| Tamil | 11 | 10/11 (91%) | 9/11 (82%) |
| **All** | **50** | **46/50 (92%)** | **42/50 (84%)** |

Across our final three runs on the same pages, names scored 88-92% and amounts 82-84%
(the table above is the best of those runs).

Photo quality matters most: on page 1 (22 lines), a skewed, compressed photo gave 11/22 correct
amounts; a flatter retake of the same page gave 19/22. Results vary a little between runs.
Only 2 of the 10 wrong entries were flagged yellow, so better uncertainty flagging is our main
next step. Every entry can be checked and fixed in the app.

## The hard part

- Reading messy handwriting in mixed scripts, on rotated or poorly lit photos
- Matching the same person written in different ways

## AWS stack

| Part | Service |
|---|---|
| API | Amazon API Gateway (HTTP API) |
| Backend logic | AWS Lambda (Python 3.12, one function) |
| Reading handwriting and answering questions | Amazon Bedrock, Claude Sonnet 4.5 (Converse API) |
| Page photos and gift entries | Amazon S3 (photos + one JSON file per function) |
| Frontend | React + Vite (static, Amplify-ready) |

Deployed in an AWS Builder Center workshop sandbox (us-west-2), which allows Lambda, API Gateway,
S3 and Bedrock but not DynamoDB, so entries are stored as JSON in S3. The backend also supports
DynamoDB: set `TABLE_NAME` and it uses a table instead.

![ReturnGift architecture](docs/architecture.png)

## Security and privacy

Gift amounts are private family data, so we are explicit about what is and isn't protected today.

**In place now**
- Photos and entries are in a private S3 bucket (no public access); only the Lambda function's
  role can read or write them, and the app only talks to the API.
- Each family function's entries are kept separately, by function name.
- Uploads are checked: JPEG only, 8 MB maximum, and the AI's output is validated before saving.
- Errors shown to users are generic; details are logged to Amazon CloudWatch only.
- The same page can't be added twice (SHA-256 check), so totals are never double-counted.

**Not yet, and planned**
- **No sign-in yet.** Anyone who knows a function's exact name can open its entries. Until sign-in
  exists, use a name that is hard to guess (e.g. `priya-wedding-7f3k`). Next step: Amazon Cognito
  sign-in, with each function owned by a user and checked in Lambda on every request.
- Entries are one JSON file per function in S3, which is simple but not built for many people
  editing the same function at the same moment. The backend already supports DynamoDB
  (set `TABLE_NAME`), which we would use outside the sandbox.

## What's next

- Sign-in with Amazon Cognito
- More scripts (Kannada, Telugu, Malayalam)
- Export to Excel/PDF, reminders before a relative's function

## Run it locally

```bash
# backend (fake AI mode, no AWS needed)
cd backend
python local_server.py

# frontend (new terminal)
cd frontend
echo VITE_API_URL=http://localhost:8000 > .env
npm install
npm run dev
```

Deploying to AWS: see [docs/DEPLOY.md](docs/DEPLOY.md).

## Repository structure

```
returngift/
├── backend/    # Lambda function, local server, accuracy evaluation
├── frontend/   # React web app
└── docs/       # Architecture, team plan (docs/PLAN.md), demo assets
```

## Team

| Name | Role |
|---|---|
| **Padmapriya R** (lead) | Idea and product design; built the full app: React frontend (themes, entries, Ask, Return planner), Python Lambda backend, Bedrock prompt design, AWS deployment (API Gateway, Lambda, S3, Bedrock), accuracy evaluation script and results, documentation, demo video |
| Nikhil | Handwritten test pages (English and Hindi) and the answer key; photo retakes for testing |
| Gandhimathi | Demo video review, voice-over check and YouTube upload; final README review |
| Dhanush | Testing the live app on phones and laptops; AWS Builder Center article and submission |

## Progress

- **17 Dec:** team formed, idea decided, repo created
- **18 Dec:** architecture and team plan added ([docs/PLAN.md](docs/PLAN.md)), frontend built
- **19 Dec:** backend Lambda, Bedrock integration, festive themes, return planner, accuracy script

## AI tools used

- **Claude (Anthropic)**: coding assistant for the backend Lambda, API client and deployment guide; also used to plan the architecture and test handwriting reading.
