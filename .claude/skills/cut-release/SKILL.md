---
name: cut-release
description: Cuts a release of Streakbound - takes a test build of main and gives it to every player on streakbound.com and as the Android download, checks that it arrived, and writes down which version is live where. Use when asked to cut, ship, publish or promote a release, to put the current version on streakbound.com, or to note that Google Play or the App Store has a version.
---

# Cut a release

`main` is development. Each push makes a test build: a pre-release on GitHub, and test.streakbound.com. Players get nothing until a release is cut, and that takes the owner's word: "cut a release", or yes to a question that named the version. Merging a pull request is not that word.

To do all of it at once, Google Play included, start `publish.yml` (the button in the Hub does the same): `gh api -X POST repos/bimzy27/habitat/actions/workflows/publish.yml/dispatches -f ref=main`. It takes the newest build and leaves out what is done already, so after a failure start it again. With `-f 'inputs[anyway]=true'` it goes on in spite of failed checks: only on the owner's word. The steps below are for one build in particular, or for the website alone.

## 1. Pick the build

- The newest, unless the owner names one: `gh api 'repos/bimzy27/habitat/releases?per_page=1' --jq '.[0].tag_name'`. What players have: `gh api repos/bimzy27/habitat/releases/latest --jq .tag_name`.
- What is new: `git log --no-merges --format='%s' <live>..<tag>`.
- `git diff <live>..<tag> -- supabase/migrations public/privacypolicy.html`: migrations have to be on the live database already, and new data needs the privacy policy.

## 2. Look at it

- The run that made it is green, `phone-alongside` too. If a newer push cancelled that one, say so.
- Open test.streakbound.com, or run the walks of what changed. The first release after a big change also deserves the Argent review (`argent.yml` with `tag`, and `from` the version players have).

## 3. Cut it

`gh api -X POST repos/bimzy27/habitat/actions/workflows/cut.yml/dispatches -f ref=main -f 'inputs[tag]=<tag>'`. It refuses a build whose checks failed and one older than what is live. It puts up the website first, then the download, then writes both down. If the website fails, nothing has gone out.

Afterwards https://streakbound.com/version.txt shows the version, `releases/latest` is the tag, and `live.json` on the branch `releases` has both. Tell the owner the version and what is new in a few lines a player would understand. Something bad: `RUNBOOK.md`, A bad release.

## 4. The stores

A cut does not reach Google Play or the App Store. For Google Play follow `release-candidate` with the same tag. What `publish.yml` sent is followed by `store.yml` every hour. Whatever is done by hand there, write down yourself:

`gh api -X POST repos/bimzy27/habitat/actions/workflows/note.yml/dispatches -f ref=main -f 'inputs[place]=play' -f 'inputs[version]=1.43.400' -f 'inputs[status]=review'`

- `place`: `play`, `play-testing` (internal testing), `appstore`, `testflight`.
- `status`: `review` when it was sent in, `rollout` with `inputs[share]=20` while only some people have it, `live` when everybody can get it, `rejected`, `halted`.
- `inputs[at]` when it happened earlier, such as `2026-12-30T12:27Z`.
