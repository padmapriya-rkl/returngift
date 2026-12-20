# ReturnGift: submission writeup (draft)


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
  Every row shows the name as written next to what was read, so any mistake is easy to spot and fix.
- **Ask:** "What did Muthu uncle give?" finds முத்துசாமி, Muthusamy and "Muthu uncle" as the same
  person, across scripts.
- **Give back:** tap a name to see what they gave and a suggested return amount (ending in 1, as
  custom expects).

## How it is built on AWS

React app on **AWS Amplify**, with Google sign-in (Firebase) → **Amazon API Gateway**, which checks the
sign-in token before anything runs → one Python **AWS Lambda** function → page photo stored in a
private **Amazon S3** bucket → **Amazon Bedrock** (Claude Sonnet 4.5, Converse API) reads every line →
entries saved in **Amazon DynamoDB**, under each user's own functions (wedding, housewarming...).
Questions go through the same Lambda: it loads that function's entries and Bedrock answers using
only those entries. Everything is deployed with one CloudFormation template.

We first built and tested v1 in an AWS Builder Center sandbox (entries in S3, no sign-in); the demo
video and the accuracy test below come from that run. v2 added sign-in, a home page of functions,
manual entries and DynamoDB, and is live on AWS. Bedrock is still being enabled on that new account,
so for now the live v2 site reads pages with Google Gemini as a stand-in (shown on screen); the
Bedrock reading is demonstrated in v1.

## The hard part

1. Handwriting in mixed scripts on one page, often slanted or photographed at an angle.
2. The same person written many ways (script, initials, "& family", "uncle", place names).
3. Being honest about uncertainty: a wrong amount is worse than a flagged one, so the model
   returns a confidence for each entry and the UI asks for a human check.

## Results

We wrote 50 test entries by hand on 4 pages (English, Tamil, Hindi and mixed), including repeated names, gift items and a crossed-out amount.
| Script | Entries | Names correct | Amounts correct |
|---|---|---|---|
| English | 21 | 20/21 (95%) | 21/21 (100%) |
| Hindi | 7 | 7/7 (100%) | 5/7 (71%) |
| Mixed | 11 | 9/11 (82%) | 7/11 (64%) |
| Tamil | 11 | 10/11 (91%) | 9/11 (82%) |
| **All** | **50** | **46/50 (92%)** | **42/50 (84%)** |

Across our final three runs on the same pages, names scored 88-92% and amounts 82-84%
(the table above is the best of those runs).

The messy page (crossed-out amount, amounts written in English and Tamil words, an entry with no
amount) scored 10/10 on amounts. Photo quality matters most: a flatter retake of page 1 raised its
correct amounts from 11/22 to 19/22. Prompt
changes we measured: separating place and relation from the name raised Tamil name accuracy from
36% to 91%; telling the model that ₹ and "/-" are not digits fixed several amounts. Honest gap:
only 2 of 10 wrong entries were flagged for review, so uncertainty flagging is the next thing to
improve.

## What's next

- Sign-in with Amazon Cognito so each family's register stays private.
- More scripts (Kannada, Telugu, Malayalam), which work today but need more testing.
- Export to Excel/PDF and reminders before a relative's function.

## AI tools used

Claude (Anthropic) as a coding assistant for parts of the backend, frontend and deployment guide,
and for planning. All code was reviewed and run by the team.
