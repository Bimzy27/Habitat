---
name: release-candidate
description: Takes a version of Streakbound through every check before it goes to Google Play - picks the candidate, looks at the health of the build, makes the playthrough video, runs the Argent review, reports it all in one message and waits for the owner's yes. Use when asked for a release candidate, an RC, a full release check, or to get a version ready for the store.
---

# Release candidate

Every push to `main` is already released on GitHub and the web. A release candidate is one of those versions, picked to go to Google Play. Nothing is built again: the store gets the `Streakbound-google-play.aab` of that release.

Post the steps below as a checklist and keep it up to date. Start step 4 before step 3, because it runs on GitHub meanwhile. One step that fails does not stop the others: the owner gets the whole picture once.

## 1. Pick the candidate

- The newest release, unless the owner names one: `gh api repos/bimzy27/habitat/releases/latest`. Call it by its tag from here on, and never change to a newer one halfway.
- Look at the open pull requests and the threads still at work. If something the owner wants in this candidate is not merged yet, say so first.
- Find the last approved candidate: the newest release whose title ends in `(approved candidate)`. What changed since is `git log --no-merges --format='%s' <last>..<tag>`. Without one, this is the first.

## 2. Build health

- The run on `main` that made this release is green, `phone-alongside` too. A walk that only passed the second time is worth a mention.
- The release has both `Streakbound.apk` and `Streakbound-google-play.aab`.
- The newest bot report (`README.md` on the branch `bots`): every check that says LOOK.
- `git diff <last>..<tag> -- public/privacypolicy.html supabase/migrations android/app/src/main/AndroidManifest.xml`: if what the app reads, stores or sends has changed, the Data safety form in Play Console has to change before the upload. If there is no approved candidate yet, the form has to be compared with the whole privacy policy.

## 3. Playthrough video

Follow the `demo-video` skill with `--tag <tag>`.

## 4. Argent review

Automatic tests of the Google Play build on a simulated phone, `.github/workflows/argent.yml`.

- If that file is not on `main` yet, the review is **not available**: report it as not run, never as passed.
- Start it: `gh api -X POST repos/bimzy27/habitat/actions/workflows/argent.yml/dispatches -f ref=main -f 'inputs[tag]=<tag>'`. Wait by scheduling a look later, not with a loop.
- Each phone's log ends with `ARGENT PASSED`, or with `ARGENT FAILED` and a list of what failed. Anything that failed is a finding.

## 5. Report

One message, the video attached:

- The verdict first: ready, or not ready and why.
- One line for each check: passed, failed or not run, with a link.
- What is new since the last approved candidate, in a few lines a player would understand.
- Findings, worst first. A finding stops the candidate if it loses data, blocks a main flow, breaks the update from the version in the store, or makes the Data safety form wrong. The rest goes on a list for later.

Then ask the owner once, with a decision card where there is one: approve it, or fix the findings first. The checks never approve anything by themselves.

## 6. After the answer

- **Approved:** mark it, so the next candidate knows where to compare from: `gh api -X PATCH repos/bimzy27/habitat/releases/<release id> -f name='Streakbound <version> (approved candidate)'`. Link the `.aab` for the upload. Uploading to Google Play is done by hand, and only when the owner says so: approving a candidate is not that word.
- **Fix first:** the fixes go through pull requests as always and make a new version. That one is a new candidate and starts at step 1. Findings that were fixed get checked by name.

## Adding a check

Give it a section of its own between 2 and 5, with four things: how to start it for one tag, how to read the result, what counts as failed, and what to say when it cannot run. If it is long, make it a skill of its own and link it, as with the video. Checks still missing: accounts and sync with the real service, the leaderboard and raid, the home screen widget on a real phone.
