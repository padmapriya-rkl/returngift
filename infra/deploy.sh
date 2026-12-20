#!/usr/bin/env bash
# Deploys the ReturnGift v2 backend (stack "returngift-v2") to your own AWS account.
# Run in AWS CloudShell or any shell with AWS credentials and the AWS CLI.
#   FIREBASE_PROJECT_ID=returngift-xxxx ./infra/deploy.sh
#   REGION=us-west-2 FIREBASE_PROJECT_ID=... ./infra/deploy.sh   # only if your account allows that Region
# Optional: GEMINI_API_KEY=... to use Gemini while Bedrock is blocked for a new account.
set -euo pipefail
cd "$(dirname "$0")"
REGION="${REGION:-ap-southeast-2}"
: "${FIREBASE_PROJECT_ID:?Set FIREBASE_PROJECT_ID to your Firebase project ID}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
CODE_BUCKET="returngift-code-${ACCOUNT}"

aws s3api head-bucket --bucket "$CODE_BUCKET" 2>/dev/null || \
  aws s3 mb "s3://${CODE_BUCKET}" --region "$REGION"
(cd ../backend && rm -f /tmp/lambda-v2.zip && zip -q /tmp/lambda-v2.zip lambda_function.py)
aws s3 cp /tmp/lambda-v2.zip "s3://${CODE_BUCKET}/lambda-v2.zip" --region "$REGION"

aws cloudformation deploy --stack-name returngift-v2 --region "$REGION" \
  --template-file cloudformation.yaml --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset \
  --parameter-overrides CodeBucket="$CODE_BUCKET" FirebaseProjectId="$FIREBASE_PROJECT_ID" \
    GeminiApiKey="${GEMINI_API_KEY:-}"
# A new zip with the same name does not change the template, so push the code explicitly.
aws lambda update-function-code --function-name returngift-v2-api --region "$REGION" \
  --s3-bucket "$CODE_BUCKET" --s3-key lambda-v2.zip >/dev/null
echo
aws cloudformation describe-stacks --stack-name returngift-v2 --region "$REGION" \
  --query "Stacks[0].Outputs" --output table
