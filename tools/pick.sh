#!/usr/bin/env bash
# For publish.yml: waits for the newest build of main and says which steps it still needs. Changes nothing.
set -euo pipefail
R=repos/$GH_REPO; say() { echo "$1=$2" | tee -a "${GITHUB_OUTPUT:-/dev/null}"; }; stop() { echo "::error title=$1::$2"; exit 1; }
for i in $(seq 100); do
  gh api "$R/actions/workflows/release.yml/runs?branch=main&event=push&per_page=1" --jq '.workflow_runs[0] | [.id, .run_number, .status, .conclusion // "-"] | @tsv' > run
  read -r ID NUMBER STATUS RESULT < run
  [ "$STATUS" = completed ] && break
  echo "Build $NUMBER is still being checked"; sleep "${PAUSE:-30}"
done
[ "$STATUS" = completed ] || stop "The build takes too long" "Build $NUMBER is still not finished"
if [ "$RESULT" != success ]; then
  BAD=$(gh api "$R/actions/runs/$ID/jobs?per_page=100" --jq '[.jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out" or .conclusion == "cancelled").name] | join(", ")')
  [ "$ANYWAY" = true ] || stop "The newest build is not healthy" "Build $NUMBER did not pass: ${BAD:-$RESULT}"
fi
gh api "$R/releases?per_page=100" --jq '.[] | select(.draft | not).tag_name' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -Vr > tags
TAG=$(head -1 tags); VERSION=${TAG#v}
[ "${TAG##*.}" = "$NUMBER" ] || [ "$ANYWAY" = true ] || stop "The newest build is missing" "Build $NUMBER passed, but the newest one to download is $TAG"

LIVE=$(gh api "$R/releases/latest" --jq .tag_name)
gh api "$R/contents/live.json?ref=releases" -H 'Accept: application/vnd.github.raw+json' > live.json
now() { jq -r "$1 // empty" live.json; }
WEB=$(now '.places.web.now.version')
OUT=$([ "$LIVE" = "$TAG" ] && [ "$WEB" = "$VERSION" ] && echo no || echo yes)
# What Google Play has, or is looking at right now. One that was turned down does not count.
FROM=$(now '.places.play | if .next.status == "review" or .next.status == "rollout" then .next.version else .now.version end')
SEND=$([ "$PLAY" = yes ] && [ "$FROM" != "$VERSION" ] && echo yes || echo no)
[ "$PLAY" = yes ] || echo "::warning title=Google Play is not connected::The secret PLAY_KEY is missing, so this goes to the website and the Android download only"
# To update from in the test, it has to be one that people have.
HAVE=$(now '.places.play.now.version'); HAVE=${HAVE:-${LIVE#v}}; [ "$HAVE" != "$VERSION" ] || HAVE=

PHONES=no
if [ "$ANYWAY" != true ] && [ "$OUT$SEND" != nono ]; then
  PHONES=yes
  if gh api "$R/actions/workflows/argent.yml/runs?status=success&per_page=50" --jq '.workflow_runs[] | select(.event == "workflow_dispatch").display_title' | grep -qxF "Argent review $TAG"; then PHONES=no; fi
  for run in $(gh api "$R/actions/workflows/publish.yml/runs?per_page=5" --jq '.workflow_runs[].id' 2> /dev/null || true); do
    gh api "$R/actions/runs/$run/jobs?per_page=100" --jq ".jobs[] | select(.name | startswith(\"Test $VERSION / phone\")).conclusion" > phones || true
    if [ "$(grep -c '^success$' phones)" -ge 2 ] && ! grep -qv '^success$' phones; then PHONES=no; fi
  done
  [ $PHONES = yes ] || echo "$TAG was already tested on phones"
fi
FORMS=no
if [ -n "$FROM" ] && [ "$SEND" = yes ]; then
  FORMS=$({ git diff "v$FROM" "$TAG" -- public/privacypolicy.html; git diff "v$FROM" "$TAG" -- android/app/src/main/AndroidManifest.xml | grep -E '^[+-].*uses-permission' || true; } | grep -q . && echo yes || echo no)
fi
say tag "$TAG"; say version "$VERSION"; say from "${HAVE:+v$HAVE}"; say phones "$PHONES"; say out "$OUT"; say play "$SEND"; say forms "$FORMS"
echo "Publishing $VERSION. Players have ${LIVE#v} on the website, and Google Play has ${FROM:-nothing}." | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
