# Snout Out: No snout left out.

**Problem:** Every winter, street puppies and kittens sleep on cold concrete. People want to help, but they don't know where help is needed, or whether someone already went.

**Who it's for:** Students and young volunteers in Indian cities and on campuses.

**What it does:**
- Anyone snaps a photo, with no account. AI checks that it shows a dog or cat, and marks puppies, kittens and groups of three or more as urgent.
- A Snout Scout claims the spot (only one can), brings a dry sack and food, and adds an after-photo. The pin turns green.
- On cold nights (6 °C or colder), volunteers get an email listing open spots within 10 km.
- Injured animals get a one-tap WhatsApp handoff to the nearest listed rescue, which updates the case from a secret link.
- Quests, a Shiver spots heat map, a Blanket board for rescues' needs, and Hindi and English.

**How it's built on AWS:**
Amplify Hosting (web app), Cognito (volunteer login), API Gateway and Lambda (API and two scheduled jobs), S3 (private photos, uploaded straight from the phone with a 5-minute link), Rekognition (dog or cat check, puppies, face pixelation, injury hint), DynamoDB (seven tables, with conditional writes so two people never claim the same spot), Location Service (map, addresses, search), EventBridge Scheduler (claim expiry every 15 minutes, cold-night job at 7 PM IST), SNS (personal cold-night emails), and SAM (deploys it all).

**Hard parts:** race-free claims, joining repeat reports within 100 m and 6 hours, safe direct-to-S3 uploads (the app publishes its own checked copy), and hiding faces.

**What's next:** real rescue partners, blanket drives with Snoutfest, more cities and campuses, more Indian languages.

**AI tools used:** Claude for planning and design, and Claude Code for help with the code, tests, docs, demo video and slides.

**Demo note:** the video uses seeded demo data, clearly labelled DEMO DATA in the app.

**Live app:** https://main.d3s3hdhhxoz31i.amplifyapp.com
**Code:** https://github.com/naitik-raj17/snout-out
**Video:** YOUTUBE_LINK
