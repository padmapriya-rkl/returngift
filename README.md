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

_Run `backend/evaluate.py` on the test pages and paste the table here._

## The hard part

- Reading messy handwriting in mixed scripts, on rotated or poorly lit photos
- Matching the same person written in different ways

## AWS stack

| Part | Service |
|---|---|
| Web app hosting | AWS Amplify |
| API | Amazon API Gateway |
| Backend logic | AWS Lambda (Python) |
| Page photos | Amazon S3 |
| Reading handwriting and answering questions | Amazon Bedrock |
| Gift entries | Amazon DynamoDB |

![ReturnGift architecture](docs/architecture.png)

## Privacy

Gift amounts are private family data. Page photos are kept in a private S3 bucket and entries in
DynamoDB, separated by function name. Next step: sign-in with Amazon Cognito so only your family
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
