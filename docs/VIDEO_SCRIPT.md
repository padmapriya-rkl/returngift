# Demo video script (under 3:00)

**Before recording:** sandbox deployed, `.env` pointing at the AWS API, browser at 100% zoom,
notifications off, a real register notebook on the table, S3 + DynamoDB + Lambda consoles open
in other tabs. Record with Windows Game Bar (**Win + Alt + R**) or OBS. Speak slowly.

| Time | On screen | Say |
|---|---|---|
| 0:00–0:15 | The physical notebook, pages turning | "At every Indian wedding, someone writes down every gift in a notebook like this. Years later, when it's your turn to attend their function, nobody remembers who gave what." |
| 0:15–0:30 | ReturnGift home page, themes cycling (wedding → haldi → housewarming) | "ReturnGift turns that notebook into something you can search, for weddings, haldi, naming ceremonies, housewarmings, any family function." |
| 0:30–1:05 | Take/choose photo of a mixed Tamil + Hindi + English page → "Read this page" → table appears | "I take a photo of a page. Amazon Bedrock reads the handwriting: Tamil, Hindi and English on the same page, amounts in lakhs, even '& family'." |
| 1:05–1:25 | Point at a yellow row → "Check this" → fix → turns green | "When the AI isn't sure, it says so instead of guessing. One tap to fix it." |
| 1:25–1:55 | Ask: "What did Muthu uncle give?" → answer | "Now I can just ask. It knows முத்துசாமி, Muthusamy and Muthu uncle are the same person." |
| 1:55–2:15 | Tap a name → Return planner | "And when we go to their function, it tells us what they gave and what we could give back." |
| 2:15–2:40 | Architecture diagram, then S3 (photo), DynamoDB (items), Lambda, Bedrock | "It's built on AWS: the photo goes to S3, Lambda sends it to Amazon Bedrock, and every entry is stored in DynamoDB." |
| 2:40–2:55 | Accuracy table (README) | "On our 50 handwritten test entries, it read [X]% of names and [Y]% of amounts correctly, and flagged most of its mistakes." |
| 2:55–3:00 | Home page | "ReturnGift. Every gift remembered." |

**Tips:** do one practice run, keep each step short, and cut pauses when editing (Clipchamp is
built into Windows). Upload to YouTube as **Unlisted**.
