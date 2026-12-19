# Deploying ReturnGift (AWS console, no CLI needed)

Works in your own AWS account or a Builder Center workshop sandbox.
Total time: about 45 minutes. Do everything in **one region** (use the sandbox's default region).

---

## 0. Before starting the sandbox (on your laptop)

Test the whole app locally in fake mode first:

```bash
cd backend
python local_server.py          # prints: ReturnGift local API on http://localhost:8000 [FAKE]
```

In `frontend/.env`:
```
VITE_API_URL=http://localhost:8000
```
Then `cd frontend && npm run dev`, upload any photo: three sample entries appear, Ask works.

---

## 1. Check Bedrock works and copy the model ID (5 min)

1. Console → **Amazon Bedrock** → **Workbench** (or Playground) → choose **Nova Lite** (or Claude Haiku) → type `hello`.
2. If it replies, go to **Models** → click the model → **copy its model ID / inference profile ID**.
   Examples: `us.amazon.nova-lite-v1:0`, `apac.amazon.nova-lite-v1:0`, `amazon.nova-lite-v1:0`.
3. Optional: attach a register photo in the Workbench to check reading quality.

## 2. S3 bucket (2 min)

S3 → **Create bucket** → name `returngift-pages-<yourname>` (must be globally unique) → keep defaults → **Create**.

## 3. DynamoDB table (2 min)

DynamoDB → **Create table**
- Table name: `ReturnGiftEntries`
- Partition key: `eventId` (String)
- Sort key: `entryId` (String)
- Default settings (on-demand) → **Create table**

## 4. Lambda function (10 min)

Lambda → **Create function** → **Author from scratch**
- Name: `returngift-api`
- Runtime: **Python 3.12**
- Execution role: **Create a new role with basic Lambda permissions** (if blocked in a sandbox, choose an existing role that mentions Lambda)
- **Create function**

Then:
1. **Code** tab → open `lambda_function.py` → delete everything → paste the contents of `backend/lambda_function.py` → **Deploy**.
2. **Configuration → General configuration → Edit**: Memory **512 MB**, Timeout **1 min** → Save.
3. **Configuration → Environment variables → Edit → Add**:
   | Key | Value |
   |---|---|
   | `TABLE_NAME` | `ReturnGiftEntries` |
   | `BUCKET_NAME` | your bucket name |
   | `MODEL_ID` | the model ID from step 1 |
4. **Configuration → Permissions** → click the **role name** (opens IAM) → **Add permissions → Attach policies** →
   tick `AmazonS3FullAccess`, `AmazonDynamoDBFullAccess`, `AmazonBedrockFullAccess` → **Add permissions**.
5. **Test** tab → new event, paste and run:
   ```json
   {"rawPath": "/entries", "requestContext": {"http": {"method": "GET"}},
    "queryStringParameters": {"eventId": "demo"}}
   ```
   Expect `statusCode: 200` and `{"entries": []}`.

## 5. API Gateway (5 min)

API Gateway → **HTTP API → Build**
1. **Add integration** → Lambda → `returngift-api` → API name `returngift-api` → Next
2. Routes: method **ANY**, path **`/{proxy+}`** → Next
3. Stage `$default`, auto-deploy on → Next → **Create**
4. Left menu **CORS → Configure**:
   - Access-Control-Allow-Origin: `*`
   - Access-Control-Allow-Headers: `*`
   - Access-Control-Allow-Methods: `GET, POST, PUT, DELETE, OPTIONS`
   - **Save**
5. Copy the **Invoke URL** (e.g. `https://abc123.execute-api.us-east-1.amazonaws.com`).

Quick check in the browser: `<Invoke URL>/entries?eventId=demo` → `{"entries": []}`.

## 6. Connect the frontend (2 min)

`frontend/.env`:
```
VITE_API_URL=https://abc123.execute-api.us-east-1.amazonaws.com
```
Restart `npm run dev`. The "Demo mode" note disappears. Upload a real register page.

## 7. Optional: host the frontend on Amplify

```bash
cd frontend && npm run build
```
Zip the **contents** of `frontend/dist` → Amplify → **Deploy without Git** → drag the zip → Save and deploy.
(If Amplify isn't allowed in the sandbox, record the demo from `localhost`.)

## 8. Before the sandbox expires

- Record the demo video (show the app, then the Lambda, DynamoDB items and Bedrock pages in the console).
- Take screenshots of the console for the README.
- Everything else is already in the GitHub repo.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Browser says CORS error | Re-check step 5.4; make sure the URL in `.env` has no trailing `/` |
| `Could not read the page: ...AccessDenied` | Step 4.4: Bedrock policy missing on the Lambda role |
| `...ValidationException: The provided model identifier is invalid` | Wrong `MODEL_ID`; copy the exact ID (with `us.`/`apac.` prefix) from Bedrock → Models |
| `...Operation not allowed` | Bedrock isn't enabled on this account; use the sandbox |
| Request takes >30 s and fails | Use a smaller photo; API Gateway stops waiting after 30 s |
| `Task timed out` | Step 4.2: set the Lambda timeout to 1 min |
