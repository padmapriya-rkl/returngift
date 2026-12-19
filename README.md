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

_Add after the AWS deployment: home page, entries table, Ask answer, Return planner._

## Accuracy

50 handwritten test entries on 4 pages (English, Hindi, Tamil and mixed; includes a crossed-out
amount, amounts written in words, an entry with no amount and repeated names). Measured with
`backend/evaluate.py` against `docs/answer_key.csv`, Claude Sonnet 4.5 on Bedrock:

| Script | Entries | Names correct | Amounts correct |
|---|---|---|---|
| English | 21 | 21/21 (100%) | 19/21 (90%) |
| Hindi | 7 | 6/7 (86%) | 5/7 (71%) |
| Mixed | 11 | 10/11 (91%) | 8/11 (73%) |
| Tamil | 11 | 8/11 (73%) | 8/11 (73%) |
| **All** | **50** | **45/50 (90%)** | **40/50 (80%)** |

Most amount errors come from one small, WhatsApp-compressed photo (page 1, 22 lines), where the
₹ sign and "/-" can look like digits. Results vary a little between runs (Tamil names scored
73-91% across runs). Only 3 of the 12 wrong entries were flagged yellow, so better uncertainty
flagging is our main next step. Every entry can be checked and fixed in the app.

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

## Privacy

Gift amounts are private family data. Page photos and entries are kept in a private S3 bucket,
separated by function name. Next step: sign-in with Amazon Cognito so only your family
can see your register.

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
| Padmapriya R | Built the app: frontend, backend, AWS |
| Nikhil | Handwritten test dataset and answer key |
| Gandhimathi | |
| Dhanush | |

## Progress

- **17 Dec:** team formed, idea decided, repo created
- **18 Dec:** architecture and team plan added ([docs/PLAN.md](docs/PLAN.md)), frontend built
- **19 Dec:** backend Lambda, Bedrock integration, festive themes, return planner, accuracy script

## AI tools used

- **Claude (Anthropic)**: coding assistant for the backend Lambda, API client and deployment guide; also used to plan the architecture and test handwriting reading.
