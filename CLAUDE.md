# Habitat: notes for Claude

Personal habit, streak and calorie app. One React + TypeScript codebase (Vite), wrapped for Android with Capacitor 9. The owner mostly works from an Android phone, so keep summaries short and finish changes end to end.

## Shipping

- Pushing to `main` releases: tests, emulator check, signed APK on GitHub Releases, web version on Pages. There is no separate release step. For anything risky, open a pull request instead: it runs the same checks without publishing.
- The version is `major.minor` from `package.json` plus the workflow run number. Bump `minor` for notable features.
- Commit subjects become the release notes, so write them for the person using the app.
- CI adds `android/signing.p12` on the first run. Never delete or regenerate it: existing installs could no longer update.
- The Android SDK is often not reachable from a Claude session. Let CI compile Android changes and read the run's result.

## Before pushing

`npm test && npm run build` (Node 24 for the `cap` command). For visible changes, look at 393 px wide in light and dark.

## Where things are

- `src/lib/types.ts` the whole data model. `store.ts` keeps it as one object in IndexedDB. `migrate()` must keep old data and backups loading, so give every new field a default in `blank()`.
- `src/lib/streaks.ts` streak rules. Synced habits are worked out when read (`autoValue`). A hand-entered value in `logs` always wins. `null` clears it.
- `src/lib/sync.ts` Health Connect and app usage. `android/.../UsageReader.java` turns Android usage events into minutes per day.
- `src/lib/records.ts` splits the data into records. `engine.ts` syncs them: the newest edit of each record wins, longest app time wins. `cloud.ts` handles sign-in and timing. A new top-level field in `State` must be added to `flatten`, `apply` and `KNOWN`, or it will not sync.
- Data and sync notes (`Meta`) must always be saved in one write (`setBoth`). If they disagree, missing data looks like a deletion.
- `supabase/migrations` is the database. Never edit an applied migration, add a new one. Keep row-level security on.
- `src/lib/ai.ts` Claude and Gemini calls. Keys are the user's own, stay on the device and are left out of backups. Never put a key in the repo. Anthropic does not let apps like this use a Claude plan's login or usage, so do not add a claude.ai sign-in for estimates. Max and Ultra plans include API credits that work with a key.
- `src/lib/memory.ts` keeps AI use low: remembered meals, foods learned from the log, spending totals. `look.ts` compares photos on the device. Its threshold was measured on real food photos, so measure again before changing it. Never reuse a photo match without asking the person.
- `src/lib/nutrition.ts` targets. Keep the safety limits: calorie floor, healthy-weight floor, adults only, pace cap.
- `src/screens/Home.tsx` widgets. To add one: name it in `WIDGETS` in `store.ts`, then add it to `W` in `Home`.
- `src/components/critters.ts` holds the animal for each habit, original SVG art on a 48 px grid. Habits store the key (such as `gym`), so never rename one. New animals reuse `eye`, `smile` and `blush` so they look related. `Glyph.tsx` has the two-tone tab and food icons. Lucide is only for small controls.
- `src/styles.css` colours `--s-1..8` (on cards) and `--deep-1..8` (on the dark calendar panel) are colour-blind checked in this order. Do not reorder them.

## Limits worth knowing

- Bend has no API and no listed Health Connect support on Android. Only minutes open are visible, not routines or Bend's own streak number. Android keeps about a week of detail, so history starts at install.
- Supabase pauses free projects after a week without use. The app keeps working offline and syncs once the project is resumed.
