#!/usr/bin/env bash
# Builds web/ with the stack's settings and publishes it to Amplify Hosting.
# Usage: ./scripts/deploy-web.sh [stack-name]    (BUILD_ONLY=1 builds without publishing)
set -euo pipefail
STACK="${1:-garam-kona}"
export AWS_DEFAULT_REGION="${AWS_REGION:-ap-south-1}" AWS_PAGER=""
cd "$(dirname "$0")/../web"
OUT=$(aws cloudformation describe-stacks --stack-name "$STACK" --query 'Stacks[0].Outputs' --output json)
get() { node -pe 'JSON.parse(process.argv[1]).find(o => o.OutputKey === process.argv[2]).OutputValue' "$OUT" "$1"; }
cat > .env.local <<ENV
VITE_API=$(get ApiUrl)
VITE_USER_POOL_ID=$(get UserPoolId)
VITE_USER_POOL_CLIENT_ID=$(get UserPoolClientId)
VITE_REGION=$AWS_DEFAULT_REGION
VITE_MAP_KEY=$(aws location describe-key --key-name "$(get MapKeyName)" --query Key --output text)
ENV
[ -d node_modules ] || npm ci
npm run build
[ -n "${BUILD_ONLY:-}" ] && exit 0
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
(cd dist && zip -qr "$TMP/site.zip" .)
APP_ID=$(get WebAppId)
read -r JOB URL < <(aws amplify create-deployment --app-id "$APP_ID" --branch-name main --query '[jobId, zipUploadUrl]' --output text)
curl -fsS -T "$TMP/site.zip" -H 'Content-Type: application/zip' "$URL"
aws amplify start-deployment --app-id "$APP_ID" --branch-name main --job-id "$JOB" >/dev/null
for _ in $(seq 60); do
  S=$(aws amplify get-job --app-id "$APP_ID" --branch-name main --job-id "$JOB" --query job.summary.status --output text)
  case "$S" in SUCCEED) echo "Live: $(get AppUrl)"; exit 0;; FAILED|CANCELLED) echo "Amplify deployment $S" >&2; exit 1;; esac
  sleep 3
done
echo 'Amplify deployment is taking too long' >&2; exit 1
