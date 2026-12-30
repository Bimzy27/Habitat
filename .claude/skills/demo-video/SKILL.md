---
name: demo-video
description: Makes the 2 to 3 minute playthrough video of Streakbound (a new player's first day, then the middle and the end of the game) so the owner can check a version by watching it. Use when asked for a demo, playthrough or review video, and as a step of the release-candidate skill.
---

# Playthrough video

One command films the real app while a script plays it, with sound, and writes the steps beside it. It takes about 5 minutes.

1. Decide which version. For a release candidate or "the current version", take the newest build: `gh api 'repos/bimzy27/habitat/releases?per_page=1' --jq '.[0].tag_name'`. For work that is not out yet, film the branch.
2. Start from the newest `main` (`git fetch origin main`), because the script lives there, and run `npm ci` if `node_modules` is missing. Then, in the foreground with a timeout of 10 minutes:

   ```
   CHROME=/opt/pw-browsers/chromium npm run demo -- --tag v1.35.90   # a version that is out
   CHROME=/opt/pw-browsers/chromium npm run demo                     # the app as it is here
   ```

   Leave `CHROME` out where Chrome is installed. It needs `ffmpeg`.
3. Read what it prints and the `.md` in `out/demo/`. The command fails when a step did not work, a script error came up, there is no sound, or the length is off.
4. A step that did not work is one of two things, so look at `out/demo/failed-<n>.png` and at the app before touching anything:
   - **The app changed** (a button has another name, a page moved): correct the step in `ACTS` in `tools/demo.mjs`, try it with `--only first|chapter|middle|end`, and film again.
   - **The app is broken**: keep the video as it is, with its red bar, and report the fault. Never rewrite a step to get around a fault.
5. Look at it yourself before handing it over, as a sheet of stills:
   `ffmpeg -v error -y -i <video> -vf "fps=1/2.6,scale=230:-1,tile=12x3" /tmp/sheet%d.png`. Look for empty pages, a step filmed too early, and anything that looks wrong in the app.
6. Copy the `.mp4` and the `.md` to `/mnt/project-files/release-candidates/<version>/` and attach the video to the reply. Say how many steps worked, name what looked wrong with its time in the video, and say what it does not show (below).

## What it shows

The number above the picture is the step, so the owner can answer with "step 12". The first act is a real new player. The others start from profiles of the test lab, which play the real rules, and the lab itself is never in the picture.

Not in it: accounts, the leaderboard, the shared raid (the test lab keeps them off), the store, the Android widget, photo and voice logging, the desktop layout, and anything only a phone does. The browser walks and the Argent review are the places for those.

## Changing it

- A new feature gets a step in the act where a player meets it. Keep the whole video between 2 and 3 minutes: shorten or drop something older for it.
- A step is a title, what is filmed, and optionally what happens off camera first. Wait for what the step should lead to, so that a broken app fails the step.
- `tools/film.mjs` films and cuts. It knows nothing about the app.
