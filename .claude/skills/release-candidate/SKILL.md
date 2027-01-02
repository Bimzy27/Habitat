---
name: release-candidate
description: Takes a version of Streakbound through every check before it goes to Google Play - picks the candidate, looks at the health of the build, makes the playthrough video, runs the Argent review, brings the store page and the release notes up to date, reports it all in one message, waits for the owner's yes, and then sees it through to the launch. Use when asked for a release candidate, an RC, a full release check, or to get a version ready for the store.
---

# Release candidate

Every push to `main` is a test build, a pre-release on GitHub. A release candidate is one of those, picked to go to Google Play. Nothing is built again: the store gets the `Streakbound-google-play-<version>.aab` of that build. streakbound.com gets the same version with the skill `cut-release`, which can go ahead of the store.

Post the steps below as a checklist and keep it up to date. Start step 4 before step 3, because it runs on GitHub meanwhile. One step that fails does not stop the others: the owner gets the whole picture once.

## 1. Pick the candidate

- The newest build, unless the owner names one: `gh api 'repos/bimzy27/habitat/releases?per_page=1' --jq '.[0].tag_name'` (`releases/latest` is what players have). Call it by its tag from here on, and never change to a newer one halfway.
- Look at the open pull requests and the threads still at work. If something the owner wants in this candidate is not merged yet, say so first.
- Find the last approved candidate: the first line of the table in `store/approved.md`. What changed since is `git log --no-merges --format='%s' <last>..<tag>`. With an empty table, this is the first.

## 2. Build health

- The run on `main` that made this build is green, `phone-alongside` too. A walk that only passed the second time is worth a mention.
- The release has both `Streakbound.apk` and `Streakbound-google-play-<version>.aab`.
- The newest bot report (`README.md` on the branch `bots`): every check that says LOOK.
- `git diff <last>..<tag> -- public/privacypolicy.html supabase/migrations android/app/src/main/AndroidManifest.xml`: if what the app reads, stores or sends has changed, the Data safety form in Play Console has to change before the upload. If there is no approved candidate yet, the form has to be compared with the whole privacy policy.
- The age rating answers in Play Console still hold. Look through the new talents, items, effects and words since the last approved candidate for blood, gambling, alcohol, chat or sharing with others. Something new there means a new questionnaire before the upload, or taking it out, and that is the owner's choice.

## 3. Playthrough video

Follow the `demo-video` skill with `--tag <tag>`.

## 4. Argent review

Automatic tests of the Google Play build on a simulated phone, `.github/workflows/argent.yml`.

- If it cannot run, report it as not run, never as passed.
- Start it: `gh api -X POST repos/bimzy27/habitat/actions/workflows/argent.yml/dispatches -f ref=main -f 'inputs[tag]=<tag>'`. Wait by scheduling a look later, not with a loop.
- Each phone's log ends with `ARGENT PASSED`, or with `ARGENT FAILED` and a list of what failed. Anything that failed is a finding.
- "Argent lost its connection to the phone ... and played it again" is the test tool dropping out, not the app: the result after it counts.
- It takes about 20 minutes, and does not cover signing in, the home screen widget or real phones.

## 5. Store page

The words are in `store/listing/`, one file for each language. The pictures are in `store/pictures/`: `icon-512.png`, `banner.png` (1024 x 500) and `screenshot-1.jpg` to `-8.jpg` (1080 x 1920). The same pictures are in the project's files, `google-play/`, for the owner, with what makes the icon and the banner in `source/`.

- Read what changed since the last approved candidate (step 1) and look at every picture and every sentence with that in mind. Does this screen still look like that? Is this still true? Is something new worth a line or a picture? Without an approved candidate, compare all of it with the app.
- **Words:** change the English file and the 15 others in the same change, in a pull request. `npm test` checks the lengths (80 and 4000 characters). No other app's name, no promise about health, and keep the paragraph about not being a medical device.
- **Screenshots:** `npm run build`, then `npm run store` makes all eight (`--only 4,7` for some): 1, 2, 3, 5 and 6 are paintings (`store/art`), 4, 7 and 8 the running app. `--lang all` makes them in every language, into `out/store`, and `--save` keeps the English ones. Where something moves there are several takes in `out/store/raw`: look at them and pick with `--take 7=5`. A line marked LOOK is too dark beside other apps. The captions are in `store/captions.json`, in all languages. No sparkle or ray over a hero's face, no text over other text, no pop-up in the way. A screen that is new and worth showing gets a line in `SHOTS` in `tools/store.mjs`. Only heroes, bosses and pets the game has may be painted, in gear it has.
- **Icon and banner:** `npm run store -- --save` puts the banner and `public/share.jpg` together from `store/art/banner.webp`. New art only when the hero, the logo or the art they show has changed. Read the art direction board first, and show the owner a new one before it goes anywhere: it is the face of the app.
- Look at each new picture yourself, then put it in `store/pictures/` and in `google-play/` under the same name, with the old one kept in `google-play/before-<version>/`.
- Google wants pictures made with AI declared one by one. All of ours are, because the art was made with Layer.
- Say what changed, or that nothing had to. A picture or sentence that shows something the app no longer has is a finding.

## 6. Release notes

`store/notes/<version>.txt`, for the first version in the store `store/notes/first.txt`. All languages in one file, each between its tags (`<de-DE>` and so on), which is how Play Console takes them: the whole file goes into the one box.

- Written from the commit subjects since the last approved candidate, but only what a player notices: three to five short lines, the best one first. Leave out repairs to things that were never in the store.
- At most 500 characters in each language (`npm test` checks). The tags have to be the languages the store page has: if it has fewer, leave the others out when pasting.

## 7. Ready for the store

Ask Play Console, or whoever has it open, and never answer from memory. What it wants is in the owner's release plan.

- Every form under App content is filed, and Data safety matches this version (step 2).
- The store page is saved: words, icon, banner, screenshots, category, contact email. Countries are chosen.
- The version code (the last number of the version) is higher than any uploaded before.
- Google sign-in has a client for the app signing key of Google Play. Without it the phone's own account list does not work there.
- The privacy policy, `delete-account.html` and `rules.html` open on the web, and the test login for Google's reviewers works.
- The bundle has been on **internal testing** first: installed from Google Play on a real phone, opened, signed in, one habit done, and over the version that is in the store when there is one. Google's own pre-launch report there shows no crash.
- Only before the first launch: the pretend players (`src/bots`) are still on the leaderboard. Hiding them changes the live database, so it is the owner's word, and it belongs right before the launch.

## 8. Report

One message, the video attached:

- The verdict first: ready, or not ready and why.
- One line for each check: passed, failed or not run, with a link.
- What is new since the last approved candidate, in a few lines a player would understand.
- Findings, worst first. A finding stops the candidate if it loses data, blocks a main flow, breaks the update from the version in the store, or makes the Data safety form wrong. The rest goes on a list for later.

Then ask the owner once, with a decision card where there is one: approve it, or fix the findings first. The checks never approve anything by themselves.

## 9. After the answer

- **Approved:** write it down as the first line of the table in `store/approved.md`, with what it was approved for, so the next candidate knows where to compare from. That goes in by pull request and does not release anything. Link the `.aab` for the upload. Uploading to Google Play is done by hand, and only when the owner says so: approving a candidate is not that word. On that word: the bundle to internal testing, step 7, then the same bundle to production with the notes from step 6, and send it for review. Write down each step with `note.yml` (`cut-release`, step 4), or the Hub shows the wrong thing. Google can take a week or more for a review, longest for a first one, so never promise a day.
- **Fix first:** the fixes go through pull requests as always and make a new version. That one is a new candidate and starts at step 1. Findings that were fixed get checked by name.

## 10. After it is live

- Install it from the store page on a phone. The page, the pictures and the version are the new ones.
- For two days, look once in the morning and once in the evening: new errors in Grafana (dashboard "Streakbound errors"), crashes under Android vitals in Play Console, reviews, and names reported by players (`private.reports`). Google expects somebody to act on those.
- Supabase: how close the project is to the limits of its plan, before and after anything that brings in many players.
- Something bad: stop the rollout in Play Console if it is staged. An update cannot be taken back, only replaced, so the repair is a new version, checked the short way: steps 2, 3 and 7.
- An update to an app that already has players goes out in stages, 20% first. The first version cannot.

## Adding a check

Give it a section of its own between 2 and 7, with four things: how to start it for one tag, how to read the result, what counts as failed, and what to say when it cannot run. If it is long, make it a skill of its own and link it, as with the video. Still missing: sending the store page to Play Console without pasting (`tools/play.mjs` sends the bundle and the notes, and could learn it), and checks of accounts and sync with the real service, the leaderboard and raid, the home screen widget on a real phone.
