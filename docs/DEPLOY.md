# Deploying ReturnGift on AWS (console only, no CLI needed)

This is how we deployed it, in an AWS Builder Center workshop sandbox (us-west-2). The sandbox allowed
Lambda, API Gateway, S3 and Bedrock, but not DynamoDB or creating buckets and roles, so entries are
stored as JSON in an existing S3 bucket and the Lambda uses an existing role.

## 0. Run it locally first

```
cd backend && python local_server.py        # fake mode, no AWS needed
cd frontend && npm install && npm run dev   # with frontend/.env: VITE_API_URL=http://localhost:8000
```

## 1. Bedrock model access

Use a Claude model on Amazon Bedrock. We used `us.anthropic.claude-sonnet-4-5-20250929-v1:0`.
On a new account the model may need a one-time agreement first (Bedrock console, or
`aws bedrock create-foundation-model-agreement`).

## 2. S3 bucket

Any private bucket. Photos go to `returngift/<function>/pages/` and entries to
`returngift/<function>/entries.json`.

## 3. Lambda function

1. Lambda → **Create function** → Author from scratch → name `returngift-api`, runtime **Python 3.12**.
2. Execution role: one that can call `bedrock:InvokeModel` and read/write the bucket.
3. Paste `backend/lambda_function.py` into the editor → **Deploy**.
4. Configuration → General: memory **512 MB**, timeout **1 min**.
5. Configuration → Environment variables:

| Key | Value |
|---|---|
| `BUCKET_NAME` | your bucket name |
| `MODEL_ID` | `us.anthropic.claude-sonnet-4-5-20250929-v1:0` |

(Optional: set `TABLE_NAME` to a DynamoDB table to store entries there instead of S3.)

## 4. API Gateway (HTTP API)

1. API Gateway → **Create API** → **HTTP API** → Add integration: Lambda `returngift-api`.
2. Route: **ANY** `/{proxy+}`. Stage `$default`, auto-deploy on.
3. CORS: Allow-Origin `*`, Allow-Headers `*`, Allow-Methods `GET, POST, PUT, DELETE, OPTIONS`.
4. Test: open `<invoke URL>/entries?eventId=test` → `{"entries": []}`.

## 5. Frontend

- Local: `frontend/.env` → `VITE_API_URL=<invoke URL>`.
- Public: `.github/workflows/pages.yml` builds the app and publishes it to GitHub Pages on every push
  (repo Settings → Pages → Source: GitHub Actions). If the API can't be reached, the site falls back
  to sample data and says so.

## 6. Measure accuracy

```
python backend/evaluate.py --api <invoke URL> --pages test_pages --key docs/answer_key.csv
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `AccessDeniedException ... aws-marketplace` | Model agreement not finished: create it, wait a few minutes |
| `Model ... reached the end of its life` | Use a newer model ID |
| 502 with "Could not read the page" | Read the error text; usually model access or a timeout |
| CORS error in the browser | Check the API Gateway CORS settings, including DELETE |
