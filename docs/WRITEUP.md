# ReturnGift: submission writeup (draft)

> Fill in the two `[…]` placeholders after testing on AWS, then paste into the submission form.

## The problem

At every Indian wedding, haldi, naming ceremony or housewarming, someone sits at the entrance and
writes every gift into a notebook: the *moi* book in Tamil Nadu, the *shagun* register up north.
Years later, when that family invites you to their function, the custom is to give back the same
amount or a little more. But the notebook is lost, the handwriting is hard to read, and it mixes
Tamil, Hindi and English on the same page. Families end up guessing.

## What we built

ReturnGift turns a phone photo of a register page into a searchable list.

- **Read:** Amazon Bedrock reads each handwritten entry (name in its original script, name in
  English, gift item, amount in Indian format like 1,00,000/-) and marks entries it is unsure about.
- **Check:** uncertain entries are highlighted so a family member can fix them in one tap.
  The app never silently invents an amount.
- **Ask:** "What did Muthu uncle give?" finds முத்துசாமி, Muthusamy and "Muthu uncle" as the same
  person, across scripts.
- **Give back:** tap a name to see what they gave and a suggested return amount (ending in 1, as
  custom expects).

## How it is built on AWS

React frontend (Amplify) → API Gateway → one Python Lambda → photo stored in **S3** →
**Amazon Bedrock** (`[model used]`) reads the page through the Converse API → entries saved in
**DynamoDB**. Questions go through the same Lambda: it loads the family's entries from DynamoDB
and Bedrock answers using only those entries.

## The hard part

1. Handwriting in mixed scripts on one page, often slanted or photographed at an angle.
2. The same person written many ways (script, initials, "& family", "uncle", place names).
3. Being honest about uncertainty: a wrong amount is worse than a flagged one, so the model
   returns a confidence for each entry and the UI asks for a human check.

## Results

We wrote ~50 test entries by hand across 7 language mixes (English, Tamil, Hindi and their
combinations), including repeated names, gift items and a crossed-out amount.
`[paste the accuracy table from backend/evaluate.py]`

## What's next

- Sign-in with Amazon Cognito so each family's register stays private.
- More scripts (Kannada, Telugu, Malayalam), which work today but need more testing.
- Export to Excel/PDF and reminders before a relative's function.

## AI tools used

Claude (Anthropic) as a coding assistant for parts of the backend, frontend and deployment guide,
and for planning. All code was reviewed and run by the team.
