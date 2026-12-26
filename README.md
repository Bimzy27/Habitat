# Habitat

Habits, streaks and calories on one dashboard. Runs in a browser and as an Android app, from the same code.

**Android:** [download the latest APK](https://github.com/Bimzy27/Habitat/releases/latest/download/Habitat.apk) on your phone and open it.
**Web:** https://bimzy27.github.io/Habitat/

## What it does

- Streak calendar where every habit is a ribbon that stays joined for as long as the streak lasts
- Widgets for calories eaten and burned, gym visits, Bend minutes, weight, steps and streaks, which you can hide and reorder
- Habits every day, on set days, or a number of times a week, with amounts and reminders
- Food logging by photo, voice, text or exact numbers, with a daily target worked out from your weight goal
- Habits that tick themselves off from other apps (Bend and any other app on your phone), workouts, steps or food logs

Data stays on the device. There is no account or server, so the phone and web apps do not sync with each other yet. Use Settings, Backup to move data across.

## Keeping AI cheap

Habitat only asks AI when it has to:

1. Meals you described before, and foods it already knows, are answered on the device for free. It learns your own foods and corrected numbers.
2. A new photo is compared with meals you logged earlier. If one looks alike, you can reuse it with a tap. This compares colours and layout, so you confirm every match.
3. Anything else is sent small: photos at 784 px, low effort, with a monthly spending limit.

## How other apps connect

| Source | How | Needs |
|---|---|---|
| Bend, or any app | Android's usage access: minutes the app was open per day | Turn on usage access in Settings |
| Workouts, steps, active calories, weight | Health Connect (read only) | Tap Connect in Settings |
| Food photos | Claude or Gemini, called directly from the device | Your own API key in Settings. Claude Max and Ultra plans include monthly API credits that cover it |

Bend has no public API and does not list Health Connect support on Android, which is why Habitat uses screen time for it.

## Releases

Every push to `main` is tested, tried on an Android emulator, signed and published as a release. The app tells you when a new one is out.

One-time setup in the repo settings:

1. **Secrets and variables, Actions:** add `SIGNING_PASSWORD`, 20 or more random characters. Keep a copy. The first run uses it to create `android/signing.p12`. Android only installs an update when it is signed with the same key, so do not delete that file or change the password.
2. **Pages:** set Source to **GitHub Actions** to publish the web version.

## Working on it

Needs Node 24.

```
npm install
npm run dev       # web app
npm test          # streaks, calorie plan, food parser
npm run android   # build and copy into the Android project
```
