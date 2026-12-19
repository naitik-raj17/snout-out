# Snout Out: No snout left out.

#NoSnoutLeftOut

Snout Out gets winter help to street dogs and cats. Anyone who sees a shivering animal takes a photo and reports it, with no account. A volunteer nearby claims the spot, brings dry bedding and food, and uploads an "after" photo that turns the pin green.

**Live app:** https://main.d2wdts7uu2seid.amplifyapp.com
**Demo video:** YOUTUBE_LINK

**Stay safe:** leave bedding and food nearby. Never touch or pick up an animal you don't know.

Built during **Winter Hacks, 17–20 December 2026**, on the Bharat Builds Tour (WeMakeDevs x AWS Builder Center).

<p><img src="docs/screens/home.png" width="230" alt="Home: map of spots that need help"> <img src="docs/screens/spot.png" width="230" alt="A spot with its photo, claim button and safety tips"> <img src="docs/screens/done.png" width="230" alt="A finished spot: before and after slider, Boops and badges"></p>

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

- **Quests:** helping earns Boops, levels and badges. Top Packs ranks hostels, and shows only people who choose to be shown, by nickname.
- **Shiver spots:** a heat map of places reported again and again in the last 30 days, so a permanent warm box can go there.
- **Injured animals:** the reporter ticks "Looks hurt", or Rekognition spots a possible wound. It is only a hint: AI isn't a vet. One tap writes a WhatsApp message to the nearest listed rescue. The rescue updates the case from a secret link, with no account.
- **Blanket board:** rescues list what they need, and people pledge and deliver it.
- **Snoutfest:** a pet meet-up page with safety rules, sign-up and a count of promised blankets.

The live app currently shows made-up data around Jaipur, marked **DEMO DATA**. The demo rescues, scouts and numbers are not real.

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
  Lambda --> DB[(DynamoDB: Spots, Volunteers, Rescues, Handoffs, Needs, Events, RSVPs)]
  Sch[EventBridge Scheduler] -->|every 15 min| Expiry[Lambda: reopen expired claims] --> DB
  Sch -->|7 PM IST| Nudge[Lambda: cold-night alert] --> SNS -->|email| Volunteers
  Nudge --> DB
  Nudge --> Meteo[Open-Meteo forecast]
```

### AWS services

| Service | What it does in Snout Out |
|---|---|
| **Amplify Hosting** | Serves the web app |
| **Cognito** | Volunteer login. Reporting needs no account. |
| **API Gateway (HTTP API)** | The app's API, with Cognito checking logins |
| **Lambda** | Three functions: the API, reopening expired claims, the cold-night alert |
| **S3** | Photos, uploaded straight from the phone with a 5-minute link. The bucket is private. |
| **Rekognition** | Checks that a photo shows a dog or cat, marks puppies, kittens and groups urgent, finds faces to pixelate and hints at wounds |
| **DynamoDB** | Spots, volunteers, rescues, handoffs, needs, events and sign-ups. Conditional writes stop two people claiming one spot. |
| **Location Service** | Maps, street addresses and place search |
| **EventBridge Scheduler** | Runs the claim expiry every 15 minutes and the cold-night alert at 7 PM IST |
| **SNS** | Cold-night emails, filtered so each volunteer gets only their own |
| **SAM (CloudFormation)** | Deploys everything above from `template.yaml` |

| Route | Login | What it does |
|---|---|---|
| `POST /upload-url` | No | 5-minute S3 upload link |
| `POST /reports` | No | Checks the photo, then creates or joins a spot |
| `GET /spots` | No | Spots that need help, plus those closed in the last 24 hours |
| `POST /spots/{id}/seen` | No | "Still here" or "gone" |
| `POST /spots/{id}/claim` | Yes | Claim a spot for 3 hours |
| `POST /spots/{id}/release` | Yes | Give up a claim so someone else can go |
| `POST /spots/{id}/done` | Yes | Close a spot you claimed, with an after-photo |
| `GET`, `POST /volunteer` | Yes | Your location, alerts, claims, Boops and pledges |
| `POST /quests` | Yes | Nickname, hostel, and whether to be shown |
| `GET /packs`, `GET /hotspots` | No | Top Packs, Shiver spots |
| `POST /spots/{id}/handoff` | Yes | Picks the nearest rescue and returns a WhatsApp link |
| `GET`, `POST /case/{token}` | Secret link | The rescue sees the case and moves it one step forward |
| `GET /needs`, `GET /events` | No | Blanket board, Snoutfest |
| `POST /needs/{id}/pledge`, `/delivered` | Yes | Pledge items, then mark your own as delivered |
| `POST /events/{id}/rsvp` | Yes | Say you're coming, or cancel |
| `POST /demo/cold-night` | Admin key | Runs the cold-night email now at a pretend 3 °C, for one volunteer |

### Design choices

- **Two people can't claim the same spot.** Every status change is a DynamoDB conditional write: one request gets 200, the other 409.
- **The uploaded file is never shown.** An upload link stays valid for 5 minutes, so a photo could be swapped after the check. The app publishes its own checked copy.
- **Pledges never pass the target.** The same kind of conditional write stops two people promising the last blanket.
- **Demo data stays apart.** It never joins real reports, reaches real rescues or triggers the nightly email.
- **Personal emails from one SNS topic.** Each subscription has a filter on the volunteer's ID.

## Deploy

You need an AWS account, AWS CLI, SAM CLI and Node.js 22 or later.

```bash
npm install && npm test
sam build && sam deploy --guided   # stack name snout-out, region ap-south-1; say yes to creating IAM roles
./scripts/deploy-web.sh            # builds web/ and publishes it to Amplify Hosting
```

The stack creates the Amplify app itself, so there is nothing to set up in the Amplify console. `deploy-web.sh` reads the stack's outputs and builds the app with these settings, in `web/.env.local` (not committed):

| Setting | Where it comes from |
|---|---|
| `VITE_API` | Stack output `ApiUrl` |
| `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID` | Stack outputs `UserPoolId`, `UserPoolClientId` |
| `VITE_REGION` | Your AWS region, `ap-south-1` by default |
| `VITE_MAP_KEY` | The Location Service key named in stack output `MapKeyName` |

To run the app on your computer after a deploy: `BUILD_ONLY=1 ./scripts/deploy-web.sh`, then `cd web && npm run dev`.

To use `POST /demo/cold-night`, add `--parameter-overrides AdminKey=<a long random value>` to the first deploy.

## Demo data

```bash
DEMO_LAT=26.9124 DEMO_LON=75.7873 node scripts/seed-demo.mjs   # Jaipur is the default
node scripts/reset-demo.mjs                                    # removes everything the demo added
```

The seed adds, all marked `demo: true` and labelled **DEMO DATA** in the app:

- 12 spots that need help now: open, claimed, finished earlier today, and one injured dog handed to a rescue
- 46 finished spots from the last 30 days, so Shiver spots shows two clear hotspots
- 3 made-up rescues, 8 volunteers with Boops and badges, 2 Blanket board needs and a Snoutfest with 23 sign-ups

Demo spots never join real reports, reach real rescues or trigger the nightly email. `reset-demo.mjs` deletes only items marked `demo: true`.

Put your own photos in `scripts/demo-photos/` first; without them the app shows drawings. Name a photo after a spot, such as `demo-spot-03.jpg`, to put it on that spot only. Times are relative to now, so run the seed again just before presenting.

## Known limits

- Real rescues are added to the Rescues table by hand, with their permission. Until then an injured report outside the demo says no rescue is listed nearby.

- "Gone" votes are counted per browser, so one person with two browsers could hide a spot. Reporting it again brings it back.
- Rekognition may not mark a distant pair of puppies urgent. The report screen has a tick box for this.

## Submission files

`submission/` has the slide deck, the voice-over script for the demo video, its captions and the write-up for the Winter Hacks form.

## Code reused from Paala Alert

The first commit is a copy of [Paala Alert](https://github.com/naitik-raj17/paala-alert), written earlier the same day (17 December 2026) for this event. Snout Out keeps its SAM setup, weather forecast code and the idea of conditional writes.

## AI tools used

Claude helped plan the project, and Claude Code helped write the code, tests, docs, demo video and slides.

## Credits

- Libraries: [React](https://react.dev), [Vite](https://vite.dev), [MapLibre GL JS](https://maplibre.org), [AWS Amplify JS and UI](https://github.com/aws-amplify/amplify-js), the [AWS SDK for JavaScript](https://github.com/aws/aws-sdk-js-v3), [oxlint](https://oxc.rs).
- Fonts: [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) and [Noto Sans Devanagari](https://fonts.google.com/noto/specimen/Noto+Sans+Devanagari), both under the SIL Open Font License, through Fontsource.
- Weather: [Open-Meteo](https://open-meteo.com) forecasts (CC BY 4.0).
- Maps: Amazon Location Service. The map shows its own data credits.
- Snoot, the paw logo and the icons were made for this project. The demo dog photo was supplied by the team.
