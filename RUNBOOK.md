# When something is wrong

Look here first when a release is bad, something is down, data is lost or a key got out. Alerts come by email from Grafana, where the folder [Streakbound](https://glowingmuffin898.grafana.net/alerting/list) holds all of them.

| Alert | It means | Go to |
|---|---|---|
| a new error in the app | something broke that was not seen in the last two weeks | A bad release |
| many players hit errors | 10 openings of the app within an hour ran into errors | A bad release |
| the website is down | the web version has not answered for 10 minutes | The website is down |
| sign-in is down | Supabase has not answered for 10 minutes | The server is down |
| the database is down or filling up | no answer for 10 minutes, or more than 350 of the free 500 MB are used | The server is down |
| no copy of the database last night | the newest nightly copy is more than 26 hours old | A copy is missing |
| a player was reported | somebody reported a name on the leaderboard in the last day | A player was reported |

## A bad release

1. **Go back.** On GitHub: Actions, [Undo a release](https://github.com/Bimzy27/Streakbound/actions/workflows/undo.yml), Run workflow. Without a tag it takes the release before the one that is live. After about two minutes streakbound.com is back on that one, and it is the download on offer again, so nobody new gets the bad one. It refuses a release that stores data in an older way (`FORMAT` in `src/lib/engine.ts`): then go straight to step 2.
2. **Mend it on `main`.** `git revert <commit>` or a real fix, as a pull request. The next release is cut from what `main` holds, so without this step the fault comes back with it. Try the test build, then [cut it](https://github.com/Bimzy27/Streakbound/actions/workflows/cut.yml). Phones that already have the bad version only get well with this newer one: Android never goes back to an older version.
3. **Google Play is separate.** Halt the rollout under Release, Production in Play Console if it is not at 100% yet. A version that is out for everybody cannot be called back, only replaced: upload the bundle of the mended release.
4. A test or a walk that would have caught it goes in with the fix.

Which version, phone and line: the [errors dashboard](https://glowingmuffin898.grafana.net/d/streakbound-errors), then `npm run trace -- <version> <file:line:column>`.

## The website is down

Phones with the app keep working. streakbound.com lies on Cloudflare: look at [cloudflarestatus.com](https://www.cloudflarestatus.com), then at the last run that put it there. If Cloudflare is fine, Undo a release puts the page up again. If the name itself no longer works, look in the Cloudflare dashboard under Domain Registration whether it was renewed. The old address, bimzy27.github.io/Streakbound/, only forwards.

## The server is down

The app keeps working offline and sends everything later, so nothing is lost by waiting. Look at [status.supabase.com](https://status.supabase.com), then at the [project](https://supabase.com/dashboard/project/aklggofogmuthsxealin): a free project is paused after a week without use, and Restore project brings it back within a few minutes. If the database is filling up, find out who or what fills it (`select user_id, count(*), sum(pg_column_size(data)) from public.records group by 1 order by 3 desc limit 10`) before deleting anything. The paid plan holds 8 GB.

## Data is lost

Every night at 17:40 UTC everything people have on the server is copied inside the database and kept for seven nights. That helps after a bad migration or a wrong delete. **It does not help if the whole Supabase project is gone:** for that there has to be a copy somewhere else. Phones and browsers hold their own data either way and send it again.

In the [SQL editor](https://supabase.com/dashboard/project/aklggofogmuthsxealin/sql):

1. See what there is: `select night, at, counts from backup.nights order by night`. Tonight's copy replaces nothing older, but the eighth night back is deleted, so do not wait.
2. Bring back what is missing, in this order, because each needs the ones before it: `select tab, backup.restore('2026-12-30', tab) from backup.tables() order by n`. Rows that are still there are left alone, so it is safe to run twice.
3. For one person: `backup.restore('2026-12-30', 'public.records', '<user id>')`.
4. To put rows back that are there but wrong, add `true`: `backup.restore('2026-12-30', 'private.players', null, true)`. This overwrites everything newer in that table, so take a copy first with `select backup.take()`, unless today's was already made and is the good one: it replaces the copy of the same day.

After bringing records back, run `private.players` and `private.days` again with `true`: a record of somebody's reset empties both.

## A copy is missing

In the same SQL editor: `select * from cron.job_run_details order by start_time desc limit 5` says why the last ones failed. Make one by hand with `select backup.take()`. A project that was paused has missed its nights, and carries on by itself.

## A player was reported

`select sent_at, name, player from private.reports order by sent_at desc` shows the names. To free a rude one, give that player another name: `update private.players set name = 'Player' || floor(random() * 90000 + 10000) where user_id = '<player>'`. The alert ends by itself a day after the report. A name that starts with `Clan: ` is the name of a clan, and the player is its leader: `update private.clans set name = 'Clan' || floor(random() * 1000000)::int where name = '<name>'`. To take a clan off the list of public clans and leave everything else as it is: `update private.clans set listed = false where name = '<name>'`. Its leader can list it again, so give it another name as well if that was the trouble. Three people who report the name of a public clan take it off the list by themselves, until the name changes.

## A key got out

- **`SIGNING_PASSWORD`** opens `android/signing.p12`, which is in this public repository. Whoever has both can sign an app that installs over the one from GitHub. Never make a new key in a hurry: existing installs could not update any more. Tell people to move to the version from Google Play, which Google signs with a key of its own.
- **The Google client secret:** make a new one in Google Cloud, enter it in Supabase under Authentication, Google, then delete the old one.
- **The App Store Connect key** (`ASC_KEY`) can upload apps and change the account at Apple. Revoke it in App Store Connect under Users and Access, Integrations, then make a new one and replace the three `ASC_` secrets.
- **The database password or `service_role` key:** Supabase, Project Settings. The app uses neither. Grafana has a login of its own, `grafana_reader`.
- **The publishable key and the web client id** are public on purpose.
- **The Google Play key** (`PLAY_KEY`) can release versions of the app. In Google Cloud, under IAM, Service accounts, delete its key and make a new JSON one, and save the whole file in GitHub under the same name. To stop it at once, remove the service account in Play Console under Users and permissions.
- **The Cloudflare key** (`CLOUDFLARE_API_TOKEN`) can replace the website. Delete it in Cloudflare under Manage account, Account API tokens, make a new one with "Edit Cloudflare Workers" and save that in GitHub under the same name.
- **An account (GitHub, Google, Supabase, Grafana):** change the password, sign out everywhere, check the two-step sign-in.

## The protection of `main`

`.github/protect-main.json` holds a rule for GitHub: `main` takes changes only through a pull request whose tests, browser walks and builds are green, and its history cannot be rewritten or deleted. It asks nobody for a review. To switch it on: Settings, Rules, [Rulesets](https://github.com/Bimzy27/Streakbound/settings/rules), New ruleset, Import a ruleset, pick that file, Create. If GitHub's checks themselves are broken and something has to go out, set the rule to Disabled there, and back to Active afterwards.

## Practice

Run Undo a release once with the tag that is live every few months: it puts up what is there already, so nobody notices, and it shows that the button still works.
