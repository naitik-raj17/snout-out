# Garam Kona (गरम कोना, "warm corner")

Garam Kona gets winter help to street dogs and cats. Anyone who sees a shivering animal takes a photo and reports it, with no account. A volunteer nearby claims the spot, brings dry bedding and food, and uploads an "after" photo.

**Stay safe:** leave bedding and food nearby. Never touch or pick up an animal you don't know.

Built for **Winter Hacks, Bharat Builds Tour** (WeMakeDevs x AWS Builder Center).

## Status

- [x] Report with a photo: Amazon Rekognition checks for a dog or cat and marks puppies, kittens and groups of three or more urgent
- [x] List of spots that need help
- [ ] Web app, volunteer claims, joining duplicate reports
- [ ] Cold-night email

## API

| Route | What it does |
|---|---|
| `POST /upload-url` | Returns a 5-minute S3 upload link and the photo's key |
| `POST /reports` | Checks the photo, then creates a spot |
| `GET /spots` | Spots that need help, plus those closed in the last 24 hours |

Photos go straight from the phone to a private S3 bucket. Spots are stored in DynamoDB. One Lambda function serves every route.

## Deploy

You need an AWS account, the AWS CLI and the SAM CLI.

```bash
npm install && npm test
sam build
sam deploy --stack-name garam-kona --region ap-south-1 --capabilities CAPABILITY_IAM --resolve-s3
```

## Code reused from Paala Alert

The first commit is a copy of [Paala Alert](https://github.com/naitik-raj17/paala-alert), written earlier the same day (17 December 2026) for this event. Garam Kona keeps its SAM setup and weather forecast code.

## AI tools used

Claude helped plan the project, and Claude Code helped write the code, tests and docs.
