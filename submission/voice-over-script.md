# Snout Out demo video: voice-over script

The video `snout-out-demo.mp4` is 2:42 long, 1920×1080, with no sound. Each line below is also burned into the video as a caption, at the same time, so you can read along while you record. `snout-out-demo.srt` has the same lines as a subtitle file for YouTube.

Read slowly and clearly. If a line runs long, the next caption shows you where you should be.

| Time | On screen | Say |
|---|---|---|
| 0:00–0:07 | Title: paw logo, Snout Out | This is Snout Out. No snout left out. |
| 0:07–0:21 | The problem: the street dog photo | Every winter night, street puppies and kittens sleep on cold concrete. People want to help, but they don't know where help is needed, or if someone already went. |
| 0:21–0:31 | Snap, Claim, Snug cards | Snout Out fixes that in three steps: snap a photo, a Scout claims the spot, and the animal gets a warm corner. |
| 0:31–0:46 | Home screen and map | Here is the app, with seeded demo data around Jaipur. The map comes from Amazon Location Service. Red pins are tiny snouts, orange are shivering, and blue means a Scout is on the way. |
| 0:46–0:54 | Wall photo rejected | Anyone can report, no account needed. A photo of a wall? Rekognition finds no dog or cat, so it's turned away. |
| 0:54–1:05 | Real dog photo accepted | Now a real photo of a street dog. It uploads straight to Amazon S3, Rekognition finds the dog and checks for faces, and the spot is live. |
| 1:05–1:21 | Claim and Snug kit | A volunteer, a Snout Scout, taps Scout's on it. The spot is theirs for three hours. The Snug kit says what to bring: a dry sack, a box, water and plain food. |
| 1:21–1:29 | After-photo, before and after slider | They add an after-photo, the pin turns green, and they earn Boops and badges. |
| 1:29–1:42 | Two phones: 200 and 409 | Two Scouts tap at the same second? A DynamoDB conditional write lets only one win. One phone gets the spot. The other gets a 409: someone is already helping. |
| 1:42–1:48 | Settings: cold-night alerts on | Scouts can turn on cold-night alerts. |
| 1:48–1:58 | The cold-night email | At 7 every evening, EventBridge Scheduler runs a Lambda that checks the forecast. At 6 degrees or lower, Amazon SNS emails the open spots nearby. |
| 1:58–2:13 | Rescue handoff, Quests, Shiver spots | Injured animals get a one-tap handoff to a local rescue. Quests rank hostels by help given. And Shiver spots shows where animals are reported again and again, so a permanent warm box can go there. |
| 2:13–2:31 | AWS architecture | Everything runs on AWS. Amplify hosts the app, Cognito handles login, API Gateway and Lambda run the API, S3 stores photos, Rekognition checks them, DynamoDB keeps the spots, and SAM deploys it all. |
| 2:31–2:42 | Safety rule and links | One rule: leave bedding and food nearby, but never touch an animal you don't know. Snout Out. No snout left out. |

## Put your voice on the video

Record your voice in one take with your phone, as `voice.m4a`, while the video plays. Then:

```bash
ffmpeg -i snout-out-demo.mp4 -i voice.m4a -c:v copy -c:a aac -b:a 160k -shortest snout-out-demo-voice.mp4
```

Watch it once. If the voice starts late, add `-itsoffset -0.5` before `-i voice.m4a` to move it 0.5 s earlier.

## How this video was made

The app clips were recorded from the current code, running on a computer:

- The real app and the real Lambda code, with the data `scripts/seed-demo.mjs` makes.
- The real Amazon Location map, addresses and search.
- The real claim logic: the two-phone race really returned one 200 and one 409.
- The cold-night email is the real text the job writes.

Two parts were **not** the real AWS service, because this computer could not sign in to your AWS account:

- **Rekognition's answers were set by hand**, for example "Dog, 97%" for the dog photo and "Wall" for the wall photo.
- **DynamoDB, S3 and SNS were in-memory stand-ins** (the same ones the tests use). The email was not actually sent.

The "after" picture is a drawing, because there is no real after-photo yet.

## Before you submit: what the judges' checklist still needs

The checklist asks for **AWS visible on screen** in the console, and the app **on a real phone**. Only you can record those. The video is 2:42, so swap clips rather than add them, and stay under 2:45:

1. **Re-seed the live demo first:** `node scripts/seed-demo.mjs`. The live API returns no spots right now, because the demo data from 17 Dec has aged out.
2. **Real phone (10–15 s):** film your phone doing snap → AI check → map on the live site. Use it in place of the 0:31–0:46 map clip, or in place of part of the report clip.
3. **AWS console (about 15 s), in place of the 2:13–2:31 architecture slide, or most of it:**
   - DynamoDB: the Spots table, with your new spot as a row
   - CloudWatch Logs for the API Lambda: the `labels [["Dog",97,1]]` line
   - S3: the photo under `spots/`
4. **Cold-night email:** run `POST /demo/cold-night` with your admin key and your own email, then film the real email in your inbox.
5. Upload to YouTube as **Unlisted**, open it in an **incognito** window, and check it plays and is under 3:00.
6. Put the YouTube link into `README.md` in place of `YOUTUBE_LINK`.
