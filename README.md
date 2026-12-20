# ReturnGift

**Every gift your family received, searchable. Know what to give back.**

Built for **AWS Winter Hacks 2026** (WeMakeDevs × AWS Builder Center, Bharat Builds Tour).

> **This is ReturnGift v2:** Google sign-in (Firebase), a home page listing your functions,
> and each function stored separately in DynamoDB. The first version (shown in the demo video and
> used for the accuracy test, run in an AWS workshop sandbox) is kept on the `v1` branch. Live: https://v2.d15ju9vt7r8hww.amplifyapp.com (v1 stays at
> https://main.d15ju9vt7r8hww.amplifyapp.com).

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
- **v2: sign in with Google:** each family sees only its own functions
- **v2: your functions:** a home page listing every function (search, filter by type, totals); each function keeps its own gift register, colours and page photos
- **v2: type entries by hand:** next to the photo scan, add a gift by typing the name (any language), amount, gift item and place
- **v2: any kind of function:** pick "Other" and write your own, e.g. Seemantham or Upanayanam

## Screenshots

From the v1 run on AWS, reading a handwritten Tamil page (v2 adds sign-in and a home page of functions):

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
`backend/evaluate.py` against `docs/answer_key.csv`, Claude Sonnet 4.5 on Bedrock. These runs used
the v1 API (see the `v1` branch); v2 reads pages with the same prompt and model, but its API needs a
Google sign-in token, so the script runs against v1 or `backend/local_server.py`:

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

## AWS stack (v2)

| Part | Service |
|---|---|
| Sign-in | Google sign-in through Firebase Authentication; API Gateway checks the Firebase token (JWT authorizer) |
| API | Amazon API Gateway (HTTP API) |
| Backend logic | AWS Lambda (Python 3.12, one function, `returngift-v2-api`) |
| Functions and gift entries | Amazon DynamoDB, two tables (below) |
| Page photos | Amazon S3, one folder per user and function |
| Reading handwriting and answering questions | Amazon Bedrock, Claude Sonnet 4.5 (Converse API) |
| Frontend | React + Vite on AWS Amplify (branch `v2`) |

Deployed with CloudFormation (`infra/cloudformation.yaml`, stack `returngift-v2`) in our own AWS
account, Asia Pacific (Sydney), next to the v1 stack.

### How functions are stored

Each function (a wedding, a housewarming, ...) is its own item, and all of its gift entries sit
together under the function's ID, so one function is read with a single query and can never mix
with another.

| Table | Partition key | Sort key | Holds |
|---|---|---|---|
| `returngift-v2-functions` | `userId` (Google account) | `functionId` | name, type, entry count, total received |
| `returngift-v2-entries` | `functionId` | `entryId` | one handwritten line: name, amount, gift, confidence |

Every request checks that the function belongs to the signed-in user; someone else's function
answers exactly like one that does not exist (404).

**Bedrock status on the live v2 site.** The reading code uses Amazon Bedrock (Claude Sonnet 4.5).
v1, shown in the demo video and used for the accuracy test, ran fully on Bedrock in an AWS workshop
sandbox. v2 runs in our own new AWS account, where AWS has not finished enabling Bedrock yet; until it
does, the live site reads pages with Google Gemini as a temporary stand-in and says so on screen.
Bedrock is always tried first, so the stand-in switches itself off once Bedrock is enabled.

![ReturnGift architecture](docs/architecture.png)

## Security and privacy

Gift amounts are private family data. You sign in with Google, and every function, entry and page
photo is stored under your account: API Gateway checks the Firebase sign-in token before the request
reaches Lambda, and one account can never open another account's functions.

- Page photos sit in a private S3 bucket; entries are in DynamoDB, keyed by user and function.
- Uploads are checked: JPEG only, 8 MB maximum, and the AI's output is validated before saving.
- Errors shown to users are generic; details are logged to Amazon CloudWatch only.
- The same page can't be added twice (SHA-256 check), so totals are never double-counted.
- Not yet: sharing a function with other family members, and an audit log of edits.

## What's next

- Share a function with other family members
- More scripts (Kannada, Telugu, Malayalam)
- Export to Excel/PDF, reminders before a relative's function

## Run it locally

```bash
# backend (fake AI + in-memory storage, no AWS needed)
cd backend
USE_FAKE=1 python local_server.py

# frontend (new terminal). VITE_DEV_USER skips Google sign-in, only against the local server.
cd frontend
printf 'VITE_API_URL=http://localhost:8000\nVITE_DEV_USER=dev-user\n' > .env.local
npm install
npm run dev
```

## Deploy (v2)

1. Firebase console: create a project, turn on **Authentication > Sign-in method > Google**, add a
   web app, and add your site's domain under **Authentication > Settings > Authorized domains**.
2. AWS: `FIREBASE_PROJECT_ID=<id> ./infra/deploy.sh` (or upload `infra/cloudformation.yaml` in the
   CloudFormation console with the Lambda zip in S3). Note the `ApiUrl` output.
3. Frontend: copy `frontend/.env.example` to `frontend/.env.production`, fill in `VITE_API_URL` and
   the Firebase web config, run `npm run build`, and deploy `frontend/dist` (Amplify: Deploy without Git).

## Repository structure

```
returngift/
├── backend/    # Lambda function, local server, accuracy evaluation
├── frontend/   # React web app (sign-in, your functions, one function's register)
├── infra/      # CloudFormation / SAM templates and deploy script
└── docs/       # Architecture, team plan (docs/PLAN.md), demo assets
```

## Team

| Name | Role |
|---|---|
| Padmapriya R | Full-stack build: React frontend and Python Lambda backend, Bedrock prompt design, AWS deployment (API Gateway, Lambda, S3, Bedrock), architecture |
| Nikhil | Handwritten test dataset and answer key, accuracy evaluation and testing, prompt improvements from test results |
| Gandhimathi | Festive UI themes and demo video |
| Dhanush | v2: Google sign-in, home page of functions, manual entries, DynamoDB backend and CloudFormation deployment; testing and documentation |

## Progress

- **17 Dec:** team formed, idea decided, repo created
- **18 Dec:** architecture and team plan added ([docs/PLAN.md](docs/PLAN.md)), frontend built
- **19 Dec:** backend Lambda, Bedrock integration, festive themes, return planner, accuracy script
- **20 Dec:** moved from the sandbox to our own AWS account (Amplify + CloudFormation), demo video,
  Gemini stand-in while Bedrock access for the new account is pending
- **20 Dec (v2):** Google sign-in with Firebase, home page of your functions, each function stored
  separately in DynamoDB, separate v2 stack and site; typed entries and custom function types

## AI tools used

- **Claude (Anthropic)**: coding assistant for the backend Lambda, API client and deployment guide; also used to plan the architecture and test handwriting reading. Claude also wrote the CloudFormation template, the Gemini stand-in, the v2 sign-in, home page and DynamoDB backend, and helped make the demo video.
