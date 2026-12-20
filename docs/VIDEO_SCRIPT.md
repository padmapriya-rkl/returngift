# ReturnGift: demo video script (maximum 3:00)

Judges see only the video, the repo and the writeup. The video must show **what it does, who
it's for, and where AWS fits**, and it must **show AWS on screen** (mentioning it is not enough).

## Before recording

- Website (v1, used for the video): https://padmapriya-rkl.github.io/returngift/ . The live site is now v2 on AWS Amplify (see README).
- **The live AWS backend stops at about 10:57 PM IST on 19 Dec. Record before 9:30 PM.**
- Function name: type a **new** one, e.g. `sharma-wedding-2`, so the list starts empty.
- Photos: `test_pages/page2.jpg` (Tamil) and `test_pages/page3.jpg` (messy page).
  **Do not use page1.jpg in the video.**
- Browser zoom 100%, close other tabs, notifications off, 1080p screen recording
  (Win+Alt+R or OBS).
- Record the voice separately in a quiet room, or speak slowly while recording.

## Script

| Time | On screen | Voice |
|---|---|---|
| 0:00-0:15 | A real gift notebook (moi / shagun book), flipping pages. If you don't have one, show `page2.jpg` full screen. | "After every wedding or function, Indian families write every gift in a notebook: who came, what they gave. Years later, when it's our turn to give back, nobody can find it." |
| 0:15-0:30 | The ReturnGift home page; let the theme change once (wedding, then haldi...). | "ReturnGift turns that handwritten notebook into a list you can search, in Tamil, Hindi and English, even mixed on one page." |
| 0:30-1:05 | Type the function name. Upload **page2.jpg**, click **Read this page**. Speed up the waiting part in editing (label it "sped up"). The entries appear; scroll slowly. | "I take a photo of a page. Claude on Amazon Bedrock reads every line: the name as written in Tamil, the name in English, the gift and the amount, in Indian format." |
| 1:05-1:25 | Point at a **yellow row**, click **Check this**, fix the amount, Save. It turns green. | "When the handwriting is unclear, it doesn't guess silently. It asks a family member to check, and fixing it takes one tap." |
| 1:25-1:40 | Upload **page2.jpg again**: the message "This page was already added" appears. Then upload **page3.jpg**. | "Uploading the same page twice doesn't double-count. This messy page has a crossed-out amount and amounts written in words, and it still reads them." |
| 1:40-2:05 | In **Ask**, type "What did Ramesh give?" (it finds the Tamil ரமேஷ்). Then click a name to open the **Return planner**. | "I can ask in plain English, and it finds people even when their name is written in another script. Tap a name, and it shows what they gave and what to give back." |
| 2:05-2:35 | The **architecture diagram** (`docs/architecture.png`), then the **AWS console**: Lambda `returngift-api` Monitor tab, API Gateway `returngift`, and the S3 `returngift/` folder (Padmapriya records this part). | "The React app calls Amazon API Gateway and one AWS Lambda function. Lambda sends the photo to Claude Sonnet 4.5 on Amazon Bedrock, and stores the photos and entries in Amazon S3." |
| 2:35-2:52 | The **Accuracy** table from the README. | "We tested it on 50 handwritten entries in four scripts: 92% of names and 84% of amounts were read correctly. The biggest factor is photo quality, so the app tells you how to take a good photo." |
| 2:52-3:00 | The app logo, team names, GitHub link. | "ReturnGift. Never forget who gave what." |

## Editing checklist

- [ ] **Under 3:00** (cut the intro before cutting the demo)
- [ ] The AWS console part is in the video
- [ ] Waiting time sped up, with a small "sped up" label
- [ ] Captions on (many judges watch muted)
- [ ] Numbers match the README: **92% names, 84% amounts, 50 entries, 4 scripts**
- [ ] No passwords, emails or account IDs visible on screen
- [ ] Uploaded to YouTube as **Unlisted**, and checked in a **signed-out** browser

## Who does what

| Part | Person |
|---|---|
| Notebook intro + app recording (0:00-2:05) | Teammates |
| AWS console clip (2:05-2:35) | Padmapriya (needs the sandbox login) |
| Voice-over | Whoever has the clearest voice |
| Editing + YouTube upload | Teammates |
