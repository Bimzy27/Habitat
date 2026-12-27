# Streakblade: notes for Claude

Called Habitat until 1.2. The repo, web address, app id `com.bimzy27.habitat`, storage names and the `app: 'habitat'` mark in backups keep the old name on purpose: changing any of them would cut people off from their data or updates.

Idle hack-and-slash game driven by daily habits, with streaks and calories. One React + TypeScript codebase (Vite), wrapped for Android with Capacitor 9. The owner mostly works from an Android phone, so keep summaries short and finish changes end to end.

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
- `src/lib/records.ts` splits the data into records. `engine.ts` syncs them: the newest edit of each record wins, longest app time wins. `cloud.ts` handles sign-in and timing. A new top-level field in `State` must be added to `flatten`, `apply` and `KNOWN`, or it will not sync. Raise `FORMAT` in `engine.ts` at the same time.
- Data and sync notes (`Meta`) must always be saved in one write (`setBoth`). If they disagree, missing data looks like a deletion.
- `supabase/migrations` is the database. Never edit an applied migration, add a new one. Keep row-level security on.
- `src/lib/ai.ts` Claude and Gemini calls. Keys are the user's own, stay on the device and are left out of backups. Never put a key in the repo. Anthropic does not let apps like this use a Claude plan's login or usage, so do not add a claude.ai sign-in for estimates. Max and Ultra plans include API credits that work with a key.
- `src/lib/memory.ts` keeps AI use low: remembered meals, foods learned from the log, spending totals. `look.ts` compares photos on the device. Its threshold was measured on real food photos, so measure again before changing it. Never reuse a photo match without asking the person.
- `src/lib/nutrition.ts` targets. Keep the safety limits: calorie floor, healthy-weight floor, adults only, pace cap.
- `src/screens/Home.tsx` widgets. To add one: name it in `WIDGETS` in `store.ts`, then add it to `W` in `Home`.
- `src/game` the idle RPG, in layers that can change on their own. `rules/types.ts` explains how they meet. The owner expects the mechanics to change often, so keep them apart:
  - `rules/signals.ts` turns habits into neutral `Deed`s. It is the only game file that reads habit data. Never report anything past a goal, how much was eaten, or gym days beyond the weekly target: the game must not reward undereating or overtraining.
  - `rules/layers.ts` everything that feeds Power, one entry per progression system in `LAYERS`. Power is all the additions times all the multipliers. To layer in a new system, add an entry with the wave that opens it, a panel in `HeroScreen` `PANELS` and an icon in `art/icons.js`.
  - `rules/waves.ts` turns Power and time into waves. It knows nothing about where Power comes from. Every tenth wave is a boss, every fiftieth it falls for good and fills a chest.
  - `rules/game.ts` ties them together. `bank(game, now)` works out the fight up to any moment and gives the same answer however often it is asked, so screens call it every second and only choices are saved. `play()` in `ui/useGame.ts` banks first. `rules/tuning.ts` holds every number. After changing one, simulate a few months at 100, 75, 40 and 0% of habits kept: habits must matter far more than idle time. `SOURCES` lists where rewards come from. Saved data holds facts (effort per day, rewards opened), not totals, so new rules can re-read old days. Nothing earned is ever taken away.
  - Upgrades are capped by level, and only habits raise the level. Keep it that way.
  - Two devices: `reconcile` joins both heroes instead of letting one replace the other. Choices come from the one used last (`acted`), progress from whichever got further.
  - `ui/` screens. They read `view()` and never work out a rule. `Keeper` is the only place that writes effort down. Everything is wrapped in `Safe`, so a game fault cannot block habit tracking.
  - `art/` canvas engine, loaded on demand through `art/index.js`. Agreed style: smooth, clean-line cartoon. No pixel art anywhere, the owner found it uncanny. Dark even outline (`outlined` draws everything twice), flat colour with one shadow side, light from the upper right, one glow per item, scenery without outlines. Everyone is an anime chibi: big heads, small bodies, the hero about two and a quarter heads tall with large clear eyes. There is one fixed hero and no way to change his looks. Effects live in `art/fx.js` and should be generous: sparkles, bursts, coins, light pillars. Sparkles are drawn normally and only glows add light, or everything burns out to white. `keep` caches drawings so slow phones cope, so measure speed after adding detail. Reuse canvases and give them back with `dispose()`: phones hold on to old ones, and the drawing surfaces together should stay under about 40 MB. `art/gear.js` has the house rules and one drawing per item id in `rules/items.ts` (a test checks they match). Item ids are saved, so never rename one.
- `src/assets/icons` holds the picture for each habit and tab, drawn in `src/game/art/tokens.js` and saved as 144 px images so they show before the art engine loads. After changing a drawing, render it again. Habits store the key (such as `gym`), so never rename one. `Glyph.tsx` has the food buttons. Lucide is only for small controls.
- Brand: navy `#0c1733`, periwinkle `#93a0e0`, teal `#18bfae`, gold `#ffd45c`. Lilita One for titles and the game, Gabarito for numbers, Figtree for text. The hero has white hair, a red feather and a dark blue scarf.
- `src/styles.css` colours `--s-1..8` (on cards) and `--deep-1..8` (on the dark calendar panel) are colour-blind checked in this order. Do not reorder them.

## Limits worth knowing

- Bend has no API and no listed Health Connect support on Android. Only minutes open are visible, not routines or Bend's own streak number. Android keeps about a week of detail, so history starts at install.
- Supabase pauses free projects after a week without use. The app keeps working offline and syncs once the project is resumed.

The live fight takes a moment to start (long on slow devices), so `Stage` shows a still of the realm from `src/assets/realms/<number>.webp` until the first frame is drawn. If a realm's scenery changes, make its still again. The release check compares two pictures of the stage and fails when nothing moves.

## The Android home screen widget

- `src/widget/` is the app's side. `snapshot.ts` writes down how the next days go if nothing is done (waves every 15 minutes, habits and streak per day), so the widget moves on while the app is closed. `frames.ts` draws a short looping fight with the real engine, and `HomeWidget.tsx` passes both to Android and takes over what was tapped.
- `android/.../StreakWidget.java` puts it together, `WidgetState` works out this moment, `WidgetStore` holds the files and the queue of taps, `WidgetArt` draws numbers and buttons, `QuickActivity` opens the camera or microphone straight from the home screen. The app picks up taps with `take()` and lets go of them in the same `save()` that contains them, so nothing is lost or counted twice.
- Habit pictures for Android are copies in `android/app/src/main/assets/widget` (a test checks they are all there). Copy again after changing `src/assets/icons`.
- Buttons keep the person's own order: one that moves after a tap gets the next tap wrong. Android limits a widget's pixels, so check `fight()` before making the loop longer or larger.
