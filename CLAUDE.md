# Streakbound: notes for Claude

Called Habitat until 1.2 and Streakblade until 1.10. The repo, web address, app id `com.bimzy27.habitat`, storage names and the `app: 'habitat'` mark in backups keep the old name on purpose: changing any of them would cut people off from their data or updates.

Idle hack-and-slash game driven by daily habits, with streaks and calories. One React + TypeScript codebase (Vite), wrapped for Android with Capacitor 9. The owner mostly works from an Android phone, so keep summaries short and finish changes end to end.

## Shipping

- Pushing to `main` releases: tests, browser walks, signed APK on GitHub Releases, web version on Pages, in about 3 minutes. There is no separate release step. Changes to `.md` files alone do not release.
- The walk on a simulated Android phone takes 7 minutes more. It holds up a release only if `android/`, `src/widget`, `src/lib/sync.ts`, `src/lib/native.ts`, `.github` or a Capacitor package changed. Otherwise it runs alongside as `phone-alongside`: look at it after the release, and fix forward if it is red.
- The version is `major.minor` from `package.json` plus the workflow run number. Bump `minor` for notable features.
- Commit subjects become the release notes, so write them for the person using the app.
- CI adds `android/signing.p12` on the first run. Never delete or regenerate it: existing installs could no longer update.
- The Android SDK is often not reachable from a Claude session. Let CI compile Android changes and read the run's result.

## Which check for which change

Run the smallest one that covers the change while working, and `npm run check` once before pushing (about a minute: tests, types, build, all the walks). Do not write a new script for something listed here.

| Changed | Run | Then look at |
|---|---|---|
| Words, colours, layout | `npm run smoke -- --dev` (add `--narrow`, `--wide`) | the pictures in `shots/` of the screens you touched |
| Rules or numbers in `game/rules` | `npm test` (6 s, the `balance` tests play a month) | nothing if green. If a bound moved, say why in the commit |
| Drawings in `game/art` | `npm run art -- heroes`, `styles`, `items`, `foes` (fails when a monster or its weapon is cut off), `fights`, `realms` or `tokens` (3 to 7 s each) | `shots/art-*.png` |
| Hero, items, saved data | `npm run smoke -- --walk old` | an old save has to carry over |
| `src/widget`, food by photo or voice | `npm run smoke -- --walk android` | `shots/widget.png` |
| `game/art/show*`, `reel.js`, `ui/live.ts`, effects | `npm run smoke -- --walk speed` (16 s) | the numbers it prints, about 5 ms of scripts a second is normal |
| Leaderboard, profiles, account | `npm run smoke -- --walk ranks` | it uses a pretend account service |
| The test lab (`rules/lab.ts`, `ui/Lab.tsx`, `lib/lab.ts`) | `npm run smoke -- --walk lab` | it also checks that the real hero stays untouched |
| `supabase/` | `npm run db` (2 s, an empty throwaway Postgres) | then apply it to the live project, and keep the file name equal to the version it got |
| `android/`, Capacitor | open a pull request | the `phone` job |

- A walk fails on script errors, missing screens, anything off the edge of the phone, cut-off button text and a fight that stands still. It cannot tell ugly from good, so look at the pictures too, a few at a time.
- When a fault gets past the checks, add it to a walk or a test in the same change.
- Every tool takes its own free port, so several can run at once. They need Chrome: set `CHROME` to its path if it is not found. Without any, `npm test && npm run build` and a pull request cover the same ground.
- Files attached to a workflow run cannot always be downloaded from a Claude session. Read the job's log, or run the same walk here.

## Several sessions at once

- One session, one task, one copy: a cloud session has its own clone, on a computer use a git worktree. Never have two sessions in one folder.
- Work on a branch and open a pull request. `gh pr` may be refused, `gh api repos/Bimzy27/Habitat/pulls` works. Merge with squash and a subject the player can read, because it becomes a release note.
- Before merging: `git fetch && git rebase origin/main`, `npm run check`, then merge once the pull request is green. If someone merged in between, do it again.
- Look at the open pull requests first and stay out of the files they change. Areas that rarely collide: rules (`game/rules`), drawings (`game/art`), game screens (`game/ui`), habits and food (`screens`, `lib`), Android and widget (`android`, `src/widget`). `tuning.ts`, `game.css`, `types.ts` and this file are shared, so keep changes to them small and merge those soon.
- Only the session whose feature is worth it bumps `minor`. Releases may finish in any order: an older one steps aside by itself.
- Database migrations: one session at a time.

## Art direction

How anything looks, moves or sounds is agreed on one whiteboard: https://claude.ai/artifact/Y3dhrSATVEsm4rDYR36qTb. The owner edits it directly, so read it fresh before making or changing art, effects, characters, items, icons, screens or in-game words. Where it differs from the style notes in this file, the board wins.

- To read it, use the `claude-artifacts` tools with slug `fb6967e6-6257-461b-af88-4b73f8dbef6e`: `db_list` of `elements`, limit 1000. Each element has a type, words, a place and a size, and belongs to the section (`container`) whose box it lies in. Open pictures with `read_asset` and the id after `_blob/`.
- Yellow blocks are rules to follow, pink ones are things to keep out. "Your references" holds the owner's examples and what to take from them: borrow the feeling, never another game's characters, names or logos. "Open questions" holds the owner's answers.
- After a change to the art has shipped, bring the board up to date: replace the picture and the caption beside it. Leave the owner's words, rules and references alone, and do not rebuild the board. If the board cannot be reached, go by the notes below and say so.

## Where things are

- `src/lib/types.ts` the whole data model. `store.ts` keeps it as one object in IndexedDB. `migrate()` must keep old data and backups loading, so give every new field a default in `blank()`.
- `src/lib/streaks.ts` streak rules. Synced habits are worked out when read (`autoValue`). A hand-entered value in `logs` always wins. `null` clears it.
- `src/lib/sync.ts` Health Connect and app usage. `android/.../UsageReader.java` turns Android usage events into minutes per day.
- `src/lib/records.ts` splits the data into records. `engine.ts` syncs them: the newest edit of each record wins, longest app time wins. `cloud.ts` handles sign-in and timing. A new top-level field in `State` must be added to `flatten`, `apply` and `KNOWN`, or it will not sync. Raise `FORMAT` in `engine.ts` at the same time.
- Reset my progress (`resetProgress` in `cloud.ts`, `startOver` in `engine.ts`) leaves one record, `reset`, with the moment it happened (`game.reset`). Every device that sees a newer one wipes itself, and records from before it, or a hero without that mark, are deleted again. A trigger on `records` clears the leaderboard entry. Phone data from before that day stays out (`since` in `sync.ts`).
- Data and sync notes (`Meta`) must always be saved in one write (`setBoth`). If they disagree, missing data looks like a deletion.
- `supabase/migrations` is the database. Never edit an applied migration, add a new one. Keep row-level security on.
- The leaderboard: `supabase/migrations/*_players.sql` holds the players in a schema the app cannot reach, so everything goes through five functions there (`claim_name`, `save_player`, `show_player`, `report_player`, `leaderboard`). `src/lib/ranks.ts` calls them, `game/rules/standing.ts` decides what is sent and cleans what comes back, `game/ui/Ranks.tsx` and `Nameplate.tsx` show it. Rules to keep:
  - Nobody appears before choosing a name, and only game facts are sent: never an email, user id, habit name, food or weight (tested).
  - Renown = cube root of Power, plus 1% per day of the longest running streak, up to 100. The sum exists twice, `renownOf` and `private.renown`: change both.
  - The game runs on the device, so scores are taken on trust within the limits of the table. Treat everything about another player as untrusted text and pass it through `readPlayer`.
  - Barred words live only in the database (`private.barred_names`), because this repo is public. Reports are in `private.reports`. To free a rude name, rename the row.
- `src/lib/ai.ts` Claude and Gemini calls. Keys are the user's own, stay on the device and are left out of backups. Never put a key in the repo. Anthropic does not let apps like this use a Claude plan's login or usage, so do not add a claude.ai sign-in for estimates. Max and Ultra plans include API credits that work with a key.
- `src/lib/memory.ts` keeps AI use low: remembered meals, foods learned from the log, spending totals. `look.ts` compares photos on the device. Its threshold was measured on real food photos, so measure again before changing it. Never reuse a photo match without asking the person.
- `src/lib/nutrition.ts` targets. Keep the safety limits: calorie floor, healthy-weight floor, adults only, pace cap.
- The layout has two sides and the footer never grows: **Habits** (real life, follows the light or dark theme), a **+** that logs anything (`screens/Log.tsx`), and **Game** (always dark, see `data-side` in `App.tsx`). Agreed with the owner, rules to keep:
  - A new habit feature is a tile in `Tiles` (`screens/Home.tsx`), a new game feature is one entry in `FEATURES` (`game/ui/Features.tsx`). Either gets a page of its own with a back arrow. Never a new tab. Only the next locked system shows, as a lock.
  - Teal means it comes from habits, gold means it is spent in the game.
  - No paragraphs. Explain with a picture that opens on a tap: `Hint`, `Ask` and `Gives` in `components/Hint.tsx`.
  - The live fight stays at the top of Today as well as Game, with the habits of the day filling the bar under it (`game/ui/PowerUp.tsx`).
- `src/screens/Trends.tsx` the charts and the calendar page. To add a chart: name it in `WIDGETS` in `store.ts`, then add it to `CHARTS`. `hero`, `today`, `calendar`, `calories` and `streaks` in `WIDGETS` are left from older versions and only kept so saved lists stay valid.
- `src/game` the idle RPG, in layers that can change on their own. `rules/types.ts` explains how they meet. The owner expects the mechanics to change often, so keep them apart:
  - `rules/signals.ts` turns habits into neutral `Deed`s. It is the only game file that reads habit data. Never report anything past a goal, how much was eaten, or gym days beyond the weekly target: the game must not reward undereating or overtraining.
  - `rules/stats.ts` the character sheet, modelled on World of Warcraft: Strength, Agility, Stamina, Intellect and Spirit, and what comes from them (attack power, crit, hit, expertise, dodge, parry, block, armor, resistances, health and mana regeneration). `derive()` turns raw stats into a sheet and one Power number. No attribute may be a bad choice, or one kind of habit would be worth less than another (tested).
  - `rules/gear.ts` item level, stats per item, what goes in which hand. `items.ts` the item list. `talents.ts` three paths. `races.ts` the two sides, six peoples and five ways to fight. There are no classes: the way of fighting (`styleWorn`) follows what is in his hands, is never asked, saved or shown as a choice, and changes with the gear (`equip()` in `ui/useGame.ts` announces it). Side and people are chosen once, see the next point.
  - Everyone creates their hero before anything else (`CreateHero` in `ui/Allegiance.tsx`, shown by `App.tsx` while `race` is empty), and is then locked in. Only a change token opens that again: one for each level in `TUNING.tokens`, and only habits raise the level. Tokens are worked out (`tokensLeft`), only the ones spent are saved (`remade`). `become()` is the one place that changes who he is, and `Reshape` the one button for it.
  - `rules/layers.ts` everything that feeds the stats, one entry per progression system in `LAYERS`. What a layer is worth is his Power with it, divided by his Power without it. To layer in a new system, add an entry with the wave that opens it, an entry with the same id in `FEATURES` in `ui/Features.tsx` and an icon in `art/icons.js`.
  - `rules/waves.ts` turns Power and time into waves. It knows nothing about where Power comes from. Every tenth wave is a boss, every fiftieth it falls for good and fills a chest.
  - `rules/game.ts` ties them together. `bank(game, now)` works out the fight up to any moment and gives the same answer however often it is asked, so screens call it every second and only choices are saved. `play()` in `ui/useGame.ts` banks first. `rules/tuning.ts` holds every number. The `balance` tests in `build.test.ts` guard the pace: habits must matter far more than idle time. `SOURCES` lists where rewards come from. Saved data holds facts (effort per day, rewards opened), not totals, so new rules can re-read old days. Nothing earned is ever taken away.
  - Upgrades are capped by level, and only habits raise the level. Keep it that way.
  - Two devices: `reconcile` joins both heroes instead of letting one replace the other. Choices come from the one used last (`acted`), progress from whichever got further.
  - `ui/` screens. `Camp.tsx` is the front page, `Features.tsx` every feature's page. They read `view()` and never work out a rule. `Keeper` is the only place that writes effort down. Everything is wrapped in `Safe`, so a game fault cannot block habit tracking.
  - `rules/lab.ts` and `ui/Lab.tsx` the test lab, for trying any stage of the game: Settings, Test lab, or `?debug` after the web address. It is the same app on a database of its own (`habitat-lab`), with a clock that can be moved (`lib/lab.ts` replaces `Date`) and with accounts, the leaderboard, reminders, the widget and phone data off. Anything new that leaves the device or lives outside the database has to check `LAB`, and a new `localStorage` note goes through `labelled()`. Profiles are played with the real rules, so they follow when a number changes: if a test in `lab.test.ts` says one no longer ends near today, change its `about`. A new progression system gets a cheat there too.
  - `art/` canvas engine, loaded on demand through `art/index.js`. Agreed style: a hard-edged fantasy cartoon, after the reference game on the board. No pixel art and no 3D look anywhere, the owner found both uncanny. Thick near-black outline (`outlined` draws everything twice), three flat tones with knife-sharp edges (`part` and `paint` in `figure.js`), deep colours with gold edging, light from the upper right, one glow per item, scenery without outlines, a solid black oval under everyone. Everyone is a chibi with a scowl, never cute: a big egg-shaped head, about two and a quarter heads tall, slanted glowing half-moon eyes with no pupil or white, a long heavy brow, no nose and next to no mouth, hair in a few big sharp locks. Gear is oversized and pointed: layered pauldrons, claws, swept hilts. Monsters wear dark plate with gold rims, spikes and skulls (`foeK`, `foeG`, `plate`, `skull` in `foes.js`). The player picks a people (human, dwarf, elf for the Unbroken, saved as `dawn`; orc, goblin, dark elf for the Relentless, saved as `maw`; the dark elf keeps the saved id `ogre`, which she replaced), and gear shows on the body. Each side has its own crest and nameplate shape in `Nameplate.tsx`, so they can be told apart without colour. There is no other way to change his looks. The peoples stay plain and true to their race: no scarves, feathers, jewels or gadgets of their own, only gear adds those. The dark elf is a grown woman, glamorous and clothed. Texts say "you" or "your hero", never "he". Names, items, faces and symbols are our own: take the spirit of Warcraft, never its characters, item names or crests. Effects live in `art/fx.js` and should be generous: sparkles, bursts, coins, light pillars. Sparkles are drawn normally and only glows add light, or everything burns out to white. The world is meant to feel big: `ZOOM` in `util.js` is how large the fighters are drawn in it (`k` and `W` in `fight.js` are in their units, `u` and `V` in the view's), bosses are `GRAND` times bigger again, and `SPEED` in `scenes.js` sets how fast each layer, strip of ground and the dark shapes in front go by. The fight runs in a thread of its own: `ui/live.ts` starts it and tells it what changed, `art/show-worker.js` receives that, `art/show.js` keeps its clock. It never answers, and nothing under `art/` may touch the page (there is no `document` or `window` there beyond making a canvas). `art/figure.js` draws heroes and monsters, `art/fight.js` decides what happens, and `art/reel.js` keeps every pose as a picture, so a figure is drawn once and then only shown. The fight never waits for a new pose: a painter in a second thread (`painter.js`) draws them from plain descriptions (`poses.js`), most of them long before they are needed (`plan()` in `fight.js`), and only without a painter does the fight draw for itself. A new thing that changes how a figure looks must be part of its description and its key (`self()`, `who()` and `beast()` in `fight.js`), or the old picture stays. Detail on figures and gear is therefore nearly free, but effects, scenery and particles are drawn every frame: run `npm run smoke -- --walk speed` after adding them. Reuse canvases and give them back with `dispose()`: phones hold on to old ones, and the drawing surfaces together should stay under about 40 MB. `art/heroes.js` has the peoples, `foes.js` the monsters, `armour.js` everything worn, and `art/gear.js` the house rules and weapons, one drawing per item id in `rules/items.ts` (a test checks they match). Item ids are saved, so never rename one.
- Game panels, tiles and buttons are forged metal: small corners, a near-black edge with a line of old gold (`--forged` and `--inlaid` in `game.css`), and colour in two flat halves in place of a gradient. Icons use the same dark metal, gold and bone (`IRON`, `GOLD`, `BONE`, `skull()` in `icons.js`). When the hero's look changes, make `src/assets/brand/key.webp` and `widget_still` and `widget_preview` in `android/.../drawable-nodpi` again.
- `src/assets/icons` holds the picture for each habit and tab, drawn in `src/game/art/tokens.js` and saved as 144 px images so they show before the art engine loads. After changing a drawing, render it again with `npm run art -- tokens --save <name>` (or `--save all`). Habits store the key (such as `gym`), so never rename one. `Glyph.tsx` has the food buttons. Lucide is only for small controls.
- Brand: navy `#0c1733`, periwinkle `#93a0e0`, teal `#18bfae`, gold `#ffd45c`. Lilita One for titles and the game, Gabarito for numbers, Figtree for text. The hero has white hair and a plain blue coat.
- `src/styles.css` colours `--s-1..8` (on cards) and `--deep-1..8` (on the dark calendar panel) are colour-blind checked in this order. Do not reorder them.

## Limits worth knowing

- Bend has no API and no listed Health Connect support on Android. Only minutes open are visible, not routines or Bend's own streak number. Android keeps about a week of detail, so history starts at install.
- Supabase pauses free projects after a week without use. The app keeps working offline and syncs once the project is resumed.

The live fight takes a moment to start (long on slow devices), so `Stage` shows a still of the realm from `src/assets/realms/<number>.webp` until the first frame is drawn. If a realm's scenery changes, make the stills again with `npm run art -- realms --save all`. The release check compares two pictures of the stage and fails when nothing moves.

## The Android home screen widget

- `src/widget/` is the app's side. `snapshot.ts` writes down how the next days go if nothing is done (waves every 15 minutes, habits and streak per day), so the widget moves on while the app is closed. `scene.js` draws the fight, and `HomeWidget.tsx` passes both to Android and takes over what was tapped, only when something changed.
- The widget's fight is its own thing, apart from the game's: the home screen lends a widget very little, so the game can grow richer without making the widget heavier. They share only the drawings of heroes, monsters and gear (`art/figure.js`). `scene.js` makes one JPEG with a still backdrop, eight key poses for the everyday fight and eight for the boss, each cut out tightly, plus a map of where they belong. `budget.js` holds the limits and the `android` walk checks them: when one breaks, draw less instead of raising it.
- `android/.../StreakWidget.java` puts it together, `WidgetState` works out this moment, `WidgetStore` holds the files and the queue of taps, `WidgetArt` draws numbers and buttons, `QuickActivity` opens the camera or microphone straight from the home screen. The app picks up taps with `take()` and lets go of them in the same `save()` that contains them, so nothing is lost or counted twice.
- Habit pictures for Android are copies in `android/app/src/main/assets/widget` (a test checks they are all there). Copy again after changing `src/assets/icons`.
- Buttons keep the person's own order: one that moves after a tap gets the next tap wrong. `StreakWidget` remembers what each widget shows (`shows()`) and sends only the pieces that differ, so anything new that can change needs a place in that list and an id of its own in `widget.xml`. Adding views (`addView`) in a partial update piles up, so only a full update may do that. Each update logs its time and size under the tag `StreakWidget`.
