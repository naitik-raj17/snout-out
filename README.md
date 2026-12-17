# Snout Out

*No snout left out.* #NoSnoutLeftOut

Snout Out gets winter help to street dogs and cats. Anyone who sees a shivering animal takes a photo and reports it, with no account. A volunteer nearby claims the spot, brings dry bedding and food, and uploads an "after" photo that turns the pin green.

**Live app:** https://main.d3s3hdhhxoz31i.amplifyapp.com

**Stay safe:** leave bedding and food nearby. Never touch or pick up an animal you don't know.

Built for **Winter Hacks, Bharat Builds Tour** (WeMakeDevs x AWS Builder Center).

## What it does

- **Report in seconds:** photo, location, send. Works in Hindi and English.
- **AI check:** Amazon Rekognition rejects photos without a dog or cat. Puppies, kittens and groups of three or more are marked urgent.
- **Privacy:** faces that Rekognition finds are pixelated before a photo is shown. It can miss some, so the app also asks people to keep others out of the photo.
- **Live map** from Amazon Location Service, with your position and an accuracy ring. Tap it to open it full screen.
- **Exact place:** GPS sets the pin, and you can slide the map or search a landmark to correct it.
- **Installs like an app** on Android, iPhone and desktop, and opens without a connection. Reports still need one.
- **No duplicates:** a report within 100 m of a spot seen in the last 6 hours joins that spot.
- **One helper per spot:** a claim lasts 3 hours, then the spot reopens.
- **Snug kit checklist:** what to bring, and what not to feed.
- **Before and after slider** on finished spots.
- **"Still there?":** two people saying "gone", or 48 hours without a sighting, takes a spot off the map.
- **Share on WhatsApp** from every spot.
- **Cold-night email:** at 7 PM, if tonight drops to 6 °C or lower, volunteers get the open spots within 10 km.

## Architecture

```mermaid
flowchart LR
  Phone[Phone: React app on Amplify Hosting] -->|JSON| API[API Gateway]
  Phone -->|photo, 5-minute link| S3[(S3, private)]
  Phone -->|log in| Cognito
  Phone -->|maps, addresses, search| Location[Amazon Location Service]
  Cognito -.->|checks logins| API
  API --> Lambda[Lambda: api]
  Lambda --> S3
  Lambda -->|animal? faces?| Rekognition
  Lambda --> DB[(DynamoDB: Spots, Volunteers)]
  Sch[EventBridge Scheduler] -->|every 15 min| Expiry[Lambda: reopen expired claims] --> DB
  Sch -->|7 PM IST| Nudge[Lambda: cold-night alert] --> SNS -->|email| Volunteers
  Nudge --> DB
  Nudge --> Meteo[Open-Meteo forecast]
```

| Route | Login | What it does |
|---|---|---|
| `POST /upload-url` | No | 5-minute S3 upload link |
| `POST /reports` | No | Checks the photo, then creates or joins a spot |
| `GET /spots` | No | Spots that need help, plus those closed in the last 24 hours |
| `POST /spots/{id}/seen` | No | "Still here" or "gone" |
| `POST /spots/{id}/claim` | Yes | Claim a spot for 3 hours |
| `POST /spots/{id}/release` | Yes | Give up a claim so someone else can go |
| `POST /spots/{id}/done` | Yes | Close a spot you claimed, with an after-photo |
| `GET`, `POST /volunteer` | Yes | Your location, alerts and claims |

### Design choices

- **Two people can't claim the same spot.** Every status change is a DynamoDB conditional write: one request gets 200, the other 409.
- **The uploaded file is never shown.** An upload link stays valid for 5 minutes, so a photo could be swapped after the check. The app publishes its own checked copy.
- **Personal emails from one SNS topic.** Each subscription has a filter on the volunteer's ID.

## Deploy

You need an AWS account, AWS CLI, SAM CLI and Node.js 22 or later.

```bash
npm install && npm test
sam build
sam deploy --stack-name garam-kona --region ap-south-1 --capabilities CAPABILITY_IAM --resolve-s3
./scripts/deploy-web.sh     # builds web/ and publishes it to Amplify Hosting
```

## Known limits

- "Gone" votes are counted per browser, so one person with two browsers could hide a spot. Reporting it again brings it back.
- Rekognition may not mark a distant pair of puppies urgent. The report screen has a tick box for this.

## Code reused from Paala Alert

The first commit is a copy of [Paala Alert](https://github.com/naitik-raj17/paala-alert), written earlier the same day (17 December 2026) for this event. Snout Out keeps its SAM setup, weather forecast code and the idea of conditional writes.

## AI tools used

Claude helped plan the project, and Claude Code helped write the code, tests and docs.
