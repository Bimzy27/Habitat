# Streakbound

![Streakbound](public/logo.png)

Your habits hold the line. An idle hack-and-slash game driven by your daily habits, with streaks, food and workouts on one dashboard. Runs in a browser and as an app for Android and iPhone, from the same code. The iPhone app is not in the App Store yet.

**Android:** [download the latest APK](https://github.com/Bimzy27/Streakbound/releases/latest/download/Streakbound.apk) on your phone and open it. Then add the home screen widget from Settings, or by holding an empty spot on your home screen.
**Web:** https://streakbound.com/

## What it does

- An idle RPG on top of your habits: your hero clears wave after wave, every tenth is a boss, and every habit you finish pushes him ahead. Pick a side and a people, then build a hero from 176 items, talents and relics, with stats in the spirit of the classic role-playing games. How you fight follows your weapon: two-handers, shields, light blades, bows or staves. Lifting builds Strength, stretching Agility, steps and meals Stamina, focus Intellect, rest and water Spirit
- Three professions, each played its own way with what your habits bring: dig through the mine and read the rock, grow a grove and decide when to fell, and pull at the right moment to fill a book of fish. They also go on by themselves while the app is closed. Ore hardens your gear, timber builds your stronghold and fish make a feast. A full day of habits is worth two days of work
- A leaderboard for signed-in players, ordered by renown, power or streak. You choose a name, and your nameplate wears the colors and crest of your side. Your habits, food and email are never shown, and you can hide yourself at any time
- Clans: start one of your own, private or public, and be in up to five. Find public ones and ask to join, or come in by link, code or name. Each has a leaderboard of its own and a weekly goal with a chest for everyone who helped
- Streak calendar where every habit is a ribbon that stays joined for as long as the streak lasts
- Widgets for calories eaten and burned, gym visits, minutes in linked apps, weight, steps and streaks, which you can hide and reorder
- Habits every day, on set days, or a number of times a week, with amounts and reminders
- Food logging by photo, voice, text or exact numbers, with a daily target worked out from your weight goal
- Habits you make yourself: name, look, days, amount and reminder, and change them without losing a streak
- An optional link per habit to any app on your phone, your workouts, steps or food log, to show it or tick it off

An account is optional. Without one, data stays on the device. Signed in, the phone and web apps share one profile, work offline, and merge changes when they reconnect. API keys never leave the device.

For signed-in players the app also sends a few numbers a day that help balance the game: how many habits were planned and kept, and how far the hero is. Never which habits, food, weight or email. You can stop this under Account in Settings, which also deletes what was sent. While the game is being tested, the leaderboard includes pretend players, each marked as a bot.

## Keeping AI cheap

Streakbound only asks AI when it has to:

1. Meals you described before, and foods it already knows, are answered on the device for free. It learns your own foods and corrected numbers.
2. A new photo is compared with meals you logged earlier. If one looks alike, you can reuse it with a tap. This compares colours and layout, so you confirm every match.
3. Anything else is sent small: photos at 784 px, low effort, with a monthly spending limit.

## How other apps connect

| Source | How | Needs |
|---|---|---|
| Any app you link to a habit | Android's usage access: minutes the app was open per day | Turn on usage access in Settings |
| Workouts, steps, active calories, weight | Health Connect (read only) | Tap Connect in Settings |
| Food photos | Claude or Gemini, called directly from the device | Your own API key in Settings. Claude Max and Ultra plans include monthly API credits that cover it |

Most apps have no public API, which is why Streakbound uses screen time for linked apps.

## Releases


Every push to `main` is tested, walked through in a browser, signed, tried on a simulated Android phone and published as a test build: a [pre-release](https://github.com/Bimzy27/Streakbound/releases) and https://test.streakbound.com/. Players do not get those.

A release is cut from one of them with [Cut a release](https://github.com/Bimzy27/Streakbound/actions/workflows/cut.yml). The same files then go to https://streakbound.com/ and become the latest download, and the app tells you when a new one is out. [Publish the latest version](https://github.com/Bimzy27/Streakbound/actions/workflows/publish.yml) does all of it in one go, phone tests and Google Play included. `live.json` on the branch `releases` says which version is live where.

One-time setup in the repo settings:

1. **Secrets and variables, Actions:** add `SIGNING_PASSWORD`, 20 or more random characters. Keep a copy. The first run uses it to create `android/signing.p12`. Android only installs an update when it is signed with the same key, so do not delete that file or change the password.
2. In the same place, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` publish the web version on Cloudflare.

### iPhone

The project is in `ios/`, with the same app id. `.github/workflows/ios.yml` builds it on a Mac of GitHub's, so none is needed at home. To send a build to TestFlight, add these four secrets once (Secrets and variables, Actions), then start the workflow **iPhone** on `main` with **Send it to TestFlight** ticked:

1. `APPLE_TEAM_ID`: the ten characters under Membership details at [developer.apple.com](https://developer.apple.com/account).
2. `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY`: a team key with the role **Admin**, made in [App Store Connect](https://appstoreconnect.apple.com/access/integrations/api) under Users and Access, Integrations. `ASC_KEY` is all the text of the `.p8` file. Admin is needed because Apple then keeps the certificate itself, so there is none to store or renew.

The app has to exist in App Store Connect first (Apps, +, bundle id `com.bimzy27.streakbound`, with Sign in with Apple switched on for that id).

## Accounts

Accounts and sync run on a Supabase project. The tables, access rules and functions are in `supabase/migrations`. The app reads the project's address and publishable key from `src/lib/cloudConfig.ts`. Both are public by design: row-level security limits each account to its own records.

In the Supabase dashboard, under Authentication, URL Configuration, set the Site URL to the web address above and add it as a redirect URL, so links in emails open the app. Supabase's built-in email sender only reaches members of your Supabase organization, so add your own SMTP before inviting anyone else.

People sign in with Google. New accounts can only be made with Google, so it has to be switched on in Supabase. An email and password only open accounts that were made with one, such as the test login for Google's reviewers:

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), make a client of the type **Web application** with the redirect address `https://aklggofogmuthsxealin.supabase.co/auth/v1/callback`, and one of the type **Android** with the package `com.bimzy27.streakbound` and the SHA-1 of the signing key.
2. In Supabase, under Authentication, Sign In / Providers, Google, enter the web client's id and secret. The secret goes nowhere else.
3. Under URL Configuration, add the redirect address `com.bimzy27.streakbound://signed-in`, so the Android app gets people back from the browser.
4. Put the web client's id, which is public, in `GOOGLE_CLIENT` in `src/lib/cloudConfig.ts`. Android then shows the accounts on the phone instead of opening the browser.

The iPhone app also offers Sign in with Apple, because Apple asks for it beside Google. In Supabase, under Sign In / Providers, Apple, switch it on and enter `com.bimzy27.streakbound` under Client IDs. The app signs in on the phone itself, so no secret is needed. Without it the button does not show.

## Working on it

Needs Node 24. `npm run dev` starts it, `npm run check` runs everything a release has to pass. The small tools are in `tools/`.

```
npm install
npm run dev       # web app
npm test          # streaks, calorie plan, food parser
npm run bots      # plays the pretend players and reports how the game feels
npm run android   # build and copy into the Android project
npm run ios       # the same for iPhone, then open ios/App/App.xcodeproj on a Mac
```
