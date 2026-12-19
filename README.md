# ReturnGift 🎁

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

## Planned features

- [ ] Upload a photo of a register page
- [ ] AI reads every entry: name, place, relation, amount
- [ ] Review screen that highlights entries the AI is unsure about
- [ ] Search across name spellings and scripts (முருகன் / S. Murugan / Murugan uncle)
- [ ] "Return mode": what to give back at someone's function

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
├── backend/    # Lambda functions and infrastructure
├── frontend/   # React web app
└── docs/       # Architecture, team plan (docs/PLAN.md), demo assets
```

## Team

| Name | Role |
|---|---|
| Padmapriya R | |
| Nikhil | |
| Gandhimathi | |
| Dhanush | |

## Progress

- **17 Dec:** team formed, idea decided, repo created
- **18 Dec:** architecture and team plan added ([docs/PLAN.md](docs/PLAN.md))

## AI tools used

- **Claude (Anthropic)**: coding assistant for the backend Lambda, API client and deployment guide; also used to plan the architecture and test handwriting reading.
