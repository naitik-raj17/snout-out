<div align="center">

<img src="docs/banner.svg" alt="Snout Out: No snout left out. Paw prints walk across a yellow banner while snow falls." width="100%">

[![Live app](https://img.shields.io/badge/🐾_Try_the_live_app-FFE14D?style=for-the-badge&labelColor=141414)](https://main.d2wdts7uu2seid.amplifyapp.com)
[![Watch the demo](https://img.shields.io/badge/▶_Watch_the_demo-FF4D6D?style=for-the-badge&labelColor=141414)](YOUTUBE_LINK)
[![Built on AWS](https://img.shields.io/badge/Built_on-AWS-FF9900?style=for-the-badge&labelColor=141414)](#-built-on-aws)
[![Winter Hacks 2026](https://img.shields.io/badge/Winter_Hacks-17–20_Dec_2026-5AA9F0?style=for-the-badge&labelColor=141414)](#-made-for-winter-hacks)

### It's 3 °C outside. A puppy is curled up on cold concrete.<br>You want to help. But where? And did someone already go?

**Snout Out** puts every shivering street dog and cat on one live map,<br>sends one volunteer to each, and turns the pin green when the animal is warm.

</div>

> [!WARNING]
> **One rule, always:** leave bedding and food nearby. **Never touch or pick up an animal you don't know.**

---

## 🎬 Watch it

<div align="center">

<a href="YOUTUBE_LINK"><img src="docs/video-thumb.png" alt="Play the Snout Out demo video" width="720"></a>

*Under 3 minutes: the problem, the app on a phone, and what AWS does behind it.*

</div>

## 🐶 The 30-second story

<table>
<tr>
<td width="300" align="center"><img src="docs/demo.gif" alt="The app in action: a street dog photo is reported, a Scout claims the spot, ticks the kit and adds an after-photo" width="280"></td>
<td>

### 1. 📸 Snap
You see a dog shivering by a wall. You open Snout Out, take a photo and tap **Send**. No account. No forms.

### 2. 🤖 Check
**Amazon Rekognition** looks at the photo. A wall? Rejected. A dog? On the map. Puppies, kittens and groups of 3+ jump to the top as **Tiny snouts**. Any faces get blurred.

### 3. 🙋 Claim
A volunteer nearby (a **Snout Scout**) taps **Scout's on it!** Now it's theirs for 3 hours, so nobody else wastes a trip.

### 4. 🧣 Snug
They bring a dry sack and plain food, then snap an **after-photo**. The pin turns green. They earn **Boops** and badges. 🎉

</td>
</tr>
</table>

---

## 🧭 Pick your path

*Click a line to open it.*

<details>
<summary><b>🐕 I just saw a shivering dog or cat</b></summary>
<br>

1. Open **[the app](https://main.d2wdts7uu2seid.amplifyapp.com)** on your phone.
2. Tap the big pink **Snap** button and take a photo. Stay a few steps away, and keep people out of the photo.
3. Your phone's GPS sets the place. Slide the map or search a landmark if it's off.
4. Tick **"There are puppies or kittens"** or **"Looks hurt"** if you can see it.
5. Tap **Send for help**. Share the WhatsApp message so more people see it.

That's it. You don't need an account. 💛
</details>

<details>
<summary><b>🦸 I want to be a Snout Scout</b></summary>
<br>

1. Log in from **Settings** and set your area.
2. Turn on **Cold-night alerts**. On nights of 6 °C or colder, you get an email at 7 PM with open spots within 10 km.
3. On the map, pick a spot and tap **Scout's on it!** You have 3 hours. Can't make it? Tap **Pass the paw** so someone else can go.
4. Follow the **Snug kit**: a dry gunny sack or old blanket, a cardboard box, water, plain roti or rice. **No chocolate, onion or spicy food.**
5. Tap **Snoot secured** and take an after-photo. Watch the before-and-after slider. 🥹
6. Climb the levels (Pup Scout → Boop Buddy → Snug Captain → Head Snoot) and help your hostel top the **Top Packs** board.
</details>

<details>
<summary><b>🏥 I run an animal rescue</b></summary>
<br>

- When an animal **looks hurt**, a Scout can tap one button to send it to the **nearest listed rescue** on WhatsApp.
- You get a **secret link**. Open it (no account needed) and move the case along: *Sent → Accepted → On the way → Picked up*.
- List what you need on the **Blanket board** (blankets, food packs). People pledge, then deliver.
- Want to be listed? Rescues are added by hand, with your permission. Open an issue on this repo.
</details>

<details>
<summary><b>⚖️ I'm a judge: show me the good bits in 60 seconds</b></summary>
<br>

| Look at | Why it's interesting |
|---|---|
| 🏁 [The race test](#-two-scouts-one-spot-the-same-second) | Two phones claim one spot in the same second. Exactly one wins: DynamoDB conditional writes. |
| 🤖 [The AI check](#-whats-inside) | Rekognition rejects non-animals, flags litters, blurs faces, and hints at injuries ("AI isn't a vet"). |
| 🔒 [Safe uploads](#-clever-bits) | Photos go straight to S3, but the app never shows the uploaded file, only its own checked copy. |
| 🌙 [Cold-night email](#-built-on-aws) | EventBridge + Lambda + SNS, personal per volunteer, from one topic. |
| 🧪 Tests | `npm test`: 26 tests against an in-memory DynamoDB that runs our real conditions. |

The live app shows **seeded demo data** around Jaipur, labelled **DEMO DATA**. [How it's made ↓](#-demo-data)
</details>

<details>
<summary><b>👩‍💻 I'm a developer</b></summary>
<br>

Jump to: [Architecture](#-built-on-aws) · [Run it yourself](#-run-it-yourself) · [API routes](#api-routes) · [Demo data](#-demo-data) · [Known limits](#-known-limits)
</details>

---

## ✨ What's inside

| | | |
|---|---|---|
| 📸 **Report in seconds**<br>Photo, place, send. Hindi and English. No account. | 🤖 **AI photo check**<br>No dog or cat? Turned away. Puppies, kittens and groups of 3+ are urgent. | 🙈 **Faces hidden**<br>Rekognition finds faces; we pixelate them before anyone sees the photo. |
| 🗺️ **Live map**<br>Amazon Location Service, with your position. Tap to go full screen. | 📍 **Exact place**<br>GPS sets the pin. Slide the map or search a landmark to fix it. | 🧩 **No duplicates**<br>A report within 100 m of a spot seen in the last 6 hours joins that spot. |
| 🙋 **One Scout per spot**<br>A claim lasts 3 hours, then the spot reopens. | 🎒 **Snug kit**<br>What to bring, and what never to feed. | 🔁 **Before and after**<br>Drag a slider to see the difference. |
| 👀 **"Still there?"**<br>Two "gone" votes, or 48 hours unseen, take a spot off the map. | 💬 **Share on WhatsApp**<br>From every spot, in one tap. | 🌙 **Cold-night email**<br>6 °C or colder? Scouts get nearby open spots at 7 PM. |
| 🚑 **Rescue handoff**<br>Looks hurt? One tap to the nearest listed rescue. | 🏆 **Quests**<br>Boops, levels, badges. Top Packs ranks hostels, by nickname only. | 🔥 **Shiver spots**<br>A heat map of places reported again and again: put a warm box there. |
| 🧺 **Blanket board**<br>Rescues list needs; people pledge and deliver. | 🎪 **Snoutfest**<br>A pet meet-up page with safety rules and a blanket count. | 📲 **Installs like an app**<br>Android, iPhone, desktop. Opens offline (reports need a connection). |

<div align="center">
<img src="docs/screens/home.png" width="230" alt="Home: map of spots that need help">&nbsp;&nbsp;
<img src="docs/screens/spot.png" width="230" alt="A spot with its photo, claim button and safety tips">&nbsp;&nbsp;
<img src="docs/screens/done.png" width="230" alt="A finished spot: before and after slider, Boops and badges">
</div>

---

## 🏁 Two Scouts, one spot, the same second

What if two people tap **Scout's on it!** at the exact same moment? We tried it with two phones:

<table>
<tr>
<td width="500" align="center"><img src="docs/race.gif" alt="Two phones claim the same spot at once: one shows 'Scout's on it', the other 'Someone else is already helping here'" width="480"></td>
<td>

```mermaid
sequenceDiagram
  participant A as 📱 Scout A
  participant B as 📱 Scout B
  participant L as Lambda
  participant D as DynamoDB
  A->>L: Claim!
  B->>L: Claim! (same second)
  L->>D: CLAIMED, only if still OPEN
  D-->>L: ✅ done
  L-->>A: 200 You're on it
  L->>D: CLAIMED, only if still OPEN
  D-->>L: ❌ not OPEN any more
  L-->>B: 409 Someone else is already helping
```

</td>
</tr>
</table>

Every status change is a **DynamoDB conditional write**, so only one can ever win. The Blanket board uses the same trick, so nobody can promise the last blanket twice.

---

## ☁️ Built on AWS

```mermaid
flowchart LR
  Phone["📱 Phone<br>React app on Amplify Hosting"] -->|JSON| API[API Gateway]
  Phone -->|photo, 5-minute link| S3[("🪣 S3, private")]
  Phone -->|log in| Cognito["🔐 Cognito"]
  Phone -->|maps, addresses, search| Location["🗺️ Amazon Location Service"]
  Cognito -.->|checks logins| API
  API --> Lambda["λ Lambda: api"]
  Lambda --> S3
  Lambda -->|animal? faces?| Rekognition["🤖 Rekognition"]
  Lambda --> DB[("🗄️ DynamoDB<br>7 tables")]
  Sch["⏰ EventBridge Scheduler"] -->|every 15 min| Expiry["λ reopen expired claims"] --> DB
  Sch -->|7 PM IST| Nudge["λ cold-night alert"] --> SNS["📧 SNS"] -->|email| Volunteers
  Nudge --> DB
  Nudge --> Meteo["🌡️ Open-Meteo forecast"]
```

| AWS service | Its job in Snout Out |
|---|---|
| 🌐 **Amplify Hosting** | Serves the web app |
| 🔐 **Cognito** | Volunteer login. Reporting needs no account. |
| 🚪 **API Gateway (HTTP API)** | The app's API, with Cognito checking logins |
| λ **Lambda** | Three functions: the API, reopening expired claims, the cold-night alert |
| 🪣 **S3** | Photos, uploaded straight from the phone with a 5-minute link. The bucket is private. |
| 🤖 **Rekognition** | Dog or cat? Puppies, kittens, groups? Faces to blur? Signs of a wound? |
| 🗄️ **DynamoDB** | Spots, volunteers, rescues, handoffs, needs, events and sign-ups. Conditional writes stop double claims. |
| 🗺️ **Location Service** | Maps, street addresses and place search |
| ⏰ **EventBridge Scheduler** | Claim expiry every 15 minutes, cold-night alert at 7 PM IST |
| 📧 **SNS** | Cold-night emails, filtered so each volunteer gets only their own |
| 🧰 **SAM (CloudFormation)** | Deploys everything above from `template.yaml` |

### 🧠 Clever bits

<details>
<summary><b>The uploaded photo is never shown. Why?</b></summary>
<br>
An upload link stays valid for 5 minutes, so someone could swap the photo after it was checked. So the app checks the photo, blurs faces, and publishes <b>its own copy</b> under a new name. The uploaded file is never shown to anyone.
</details>

<details>
<summary><b>How do repeat reports not flood the map?</b></summary>
<br>
A new report within 100 m of a spot seen in the last 6 hours joins that spot instead. The spot's report count goes up, and its photo updates.
</details>

<details>
<summary><b>How does one SNS topic send personal emails?</b></summary>
<br>
Each volunteer's email subscription has a filter on their own ID. The job publishes one message per volunteer with that ID attached, so each person only gets their own list.
</details>

<details>
<summary><b>Can demo data reach real people?</b></summary>
<br>
No. Demo spots never join real reports, never go to real rescues, and never trigger the nightly email.
</details>

<details>
<summary><b id="api-routes">API routes</b></summary>
<br>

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

</details>

---

## 🛠️ Run it yourself

You need an AWS account, the AWS CLI, the SAM CLI and Node.js 22 or later.

```bash
npm install && npm test            # 26 tests, no AWS needed
sam build && sam deploy --guided   # stack name snout-out, region ap-south-1; say yes to creating IAM roles
./scripts/deploy-web.sh            # builds web/ and publishes it to Amplify Hosting
```

The stack creates the Amplify app itself, so there is nothing to set up in the Amplify console.

<details>
<summary><b>Amplify build settings (filled in for you)</b></summary>
<br>

`deploy-web.sh` reads the stack's outputs and writes these to `web/.env.local` (never committed):

| Setting | Where it comes from |
|---|---|
| `VITE_API` | Stack output `ApiUrl` |
| `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID` | Stack outputs `UserPoolId`, `UserPoolClientId` |
| `VITE_REGION` | Your AWS region, `ap-south-1` by default |
| `VITE_MAP_KEY` | The Location Service key named in stack output `MapKeyName` |

- Run the app on your computer after a deploy: `BUILD_ONLY=1 ./scripts/deploy-web.sh`, then `cd web && npm run dev`.
- To use `POST /demo/cold-night`, add `--parameter-overrides AdminKey=<a long random value>` to the first deploy.
</details>

## 🎭 Demo data

```bash
DEMO_LAT=26.9124 DEMO_LON=75.7873 node scripts/seed-demo.mjs   # Jaipur is the default
node scripts/reset-demo.mjs                                    # removes everything the demo added
```

The seed adds these, all marked `demo: true` and labelled **DEMO DATA** in the app. None of it is real:

- 🐾 **12 spots** that need help now: open, claimed, finished earlier today, and one injured dog handed to a rescue
- 🔥 **46 finished spots** from the last 30 days, so Shiver spots shows two clear hotspots
- 🏥 **3 made-up rescues**, 🦸 **8 volunteers** with Boops and badges, 🧺 **2 Blanket board needs** and 🎪 **a Snoutfest** with 23 sign-ups

`reset-demo.mjs` deletes only items marked `demo: true`.

> [!TIP]
> Times are relative to now, so **run the seed again just before you present**. Put your own photos in `scripts/demo-photos/`, or the app shows drawings. Name a photo after a spot, like `demo-spot-03.jpg`, to put it on that spot only.

## 🚧 Known limits

- Real rescues are added to the Rescues table by hand, with their permission. Until then, an injured report outside the demo says no rescue is listed nearby.
- "Gone" votes are counted per browser, so one person with two browsers could hide a spot. Reporting it again brings it back.
- Rekognition may not mark a distant pair of puppies urgent. That's why the report screen has a tick box for it.

## ❓ Quick questions

<details><summary><b>Do I need an account to report?</b></summary><br>No. Only Scouts log in, so the app knows who claimed a spot.</details>
<details><summary><b>Does the AI decide if an animal is hurt?</b></summary><br>No. It only gives a hint. AI isn't a vet. The person there can tick "Looks hurt", and a rescue makes the call.</details>
<details><summary><b>Should I pick the animal up?</b></summary><br><b>No.</b> Leave bedding and food nearby. Never touch or pick up an animal you don't know.</details>
<details><summary><b>Does it work in Hindi?</b></summary><br>Yes. हाँ! Switch the language in Settings.</details>

---

## 🏔️ Made for Winter Hacks

Built during **Winter Hacks, 17–20 December 2026**, on the Bharat Builds Tour (WeMakeDevs x AWS Builder Center).

- 📁 **`submission/`** has the slide deck, the voice-over script for the demo video, its captions and the write-up for the Winter Hacks form.
- ♻️ **Code reused:** the first commit is a copy of [Paala Alert](https://github.com/naitik-raj17/paala-alert), written earlier the same day (17 December 2026) for this event. Snout Out keeps its SAM setup, weather forecast code and the idea of conditional writes.
- 🤖 **AI tools used:** Claude helped plan the project, and Claude Code helped write the code, tests, docs, demo video and slides.

### 🙏 Credits

- **Libraries:** [React](https://react.dev), [Vite](https://vite.dev), [MapLibre GL JS](https://maplibre.org), [AWS Amplify JS and UI](https://github.com/aws-amplify/amplify-js), the [AWS SDK for JavaScript](https://github.com/aws/aws-sdk-js-v3), [oxlint](https://oxc.rs).
- **Fonts:** [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) and [Noto Sans Devanagari](https://fonts.google.com/noto/specimen/Noto+Sans+Devanagari), both under the SIL Open Font License, through Fontsource.
- **Weather:** [Open-Meteo](https://open-meteo.com) forecasts (CC BY 4.0).
- **Maps:** Amazon Location Service. The map shows its own data credits.
- **Art:** Snoot, the paw logo, the banner and the icons were made for this project. The demo dog photo was supplied by the team.

<div align="center">
<br>

**🐾 No snout left out. 🐾**

<sub>#NoSnoutLeftOut</sub>

</div>
