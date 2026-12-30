#!/usr/bin/env bash
# Writes down which version is live where, in live.json on the branch 'releases' (only in GitHub Actions). See live.mjs for the arguments.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); url="https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY"
for i in 1 2 3 4 5; do
  d=$(mktemp -d)
  git clone -q --depth 1 --branch releases "$url" "$d" 2>/dev/null || { git init -q -b releases "$d"; git -C "$d" remote add origin "$url"; }
  node "$here/live.mjs" "$d/live.json" "$@"
  git -C "$d" add -A
  git -C "$d" -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -qm "$2: $3 $4"
  # Somebody else may have written at the same moment.
  git -C "$d" push -q origin releases && exit 0
  sleep $((i * 2))
done
echo "::error::Could not write down that $2 has $3"; exit 1
