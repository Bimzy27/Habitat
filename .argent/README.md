# Tests for a release candidate

What a person would do, replayed by [Argent](https://argent.swmansion.com/) on a simulated phone, on the very file that goes to Google Play. No AI takes part in a run.

- `e2e/candidate` a new player, one test after the other on the same phone. `suite.config.yaml` has the order.
- `e2e/update` the same person before and after an update. `.github/argent.sh` puts the new version over the old one in between.
- `parts` steps that several tests share, `scripts` what a step cannot say by itself.

Run them on GitHub: Actions, Argent review, Run workflow. Check the files without a phone: `npx @swmansion/argent e2e check .argent/e2e/candidate/1-first-start.yaml`.
The Google Play version has no Health Connect, no update button and no test lab, so do not look for them here.
