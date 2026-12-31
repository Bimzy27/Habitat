#!/usr/bin/env bash
# Runs on an emulator, started by .github/workflows/argent.yml: replays the tests in .argent on apps/new.apk, and on the update to it from apps/old.apk.
# The log ends with "ARGENT PASSED" or with "ARGENT FAILED" and what went wrong.
set -uo pipefail
APP=com.bimzy27.streakbound; LAUNCHER=com.google.android.apps.nexuslauncher
mkdir -p shots; failed=()
phone() { timeout -k 5 "${LIMIT:-90}" adb "$@"; }
finish() {
  echo; if [ ${#failed[@]} = 0 ]; then echo "ARGENT PASSED: $(cat apps/tag)" | tee -a "$GITHUB_STEP_SUMMARY"; exit 0; fi
  { echo "ARGENT FAILED: $(cat apps/tag)"; printf -- '- %s\n' "${failed[@]}"; } | tee -a "$GITHUB_STEP_SUMMARY"; exit 1
}
# What was on screen, for whoever only has the log.
why() {
  phone exec-out screencap -p > "shots/$1.png"
  python3 -c "import PIL" 2>/dev/null || pip install --quiet --break-system-packages pillow
  python3 -c "
import base64, io, sys
from PIL import Image
i = Image.open(sys.argv[1]).convert('RGB'); i.thumbnail((360, 800)); b = io.BytesIO(); i.save(b, 'WEBP', quality=45); print('PICTURE', base64.b64encode(b.getvalue()).decode())" "shots/$1.png" | fold -w 4000
  LIMIT=60 timeout 60 argent run e2e-tree --udid "$(adb devices | awk '/\tdevice/{print $1; exit}')" 2>&1 | head -c 9000; echo
}
play() { # name, what it means when it fails, and "clean" when it starts with an app that was never opened
  echo "== $1"; local try lost
  for try in 1 2; do
    if argent e2e run ".argent/e2e/$1" --platform android --output "shots/${1%.yaml}" 2>&1 | tee run.log; then return 0; fi
    # Argent's own helper on the phone can drop out or be too slow to read the screen. Then, and only then, it plays once more.
    # A page that is too busy to be read looks the same, so the step is written down and whatever fails the second time counts. A crash of the app is still read from the log.
    lost=$(grep -E '✗ +[0-9]+ ' run.log | grep -cE 'AndroidDevtools socket closed|HelperTimeoutException')
    if [ "$try" = 2 ] || [ "$lost" = 0 ] || [ "$lost" != "$(grep -cE '✗ +[0-9]+ ' run.log)" ]; then break; fi
    echo "- Argent could not read the phone and played $1 again: $(grep -m1 -E '✗ +[0-9]+ ' run.log | sed 's/^ *✗ *//' | cut -c1-200)" | tee -a "$GITHUB_STEP_SUMMARY"
    argent server stop || true; phone shell am force-stop $APP; if [ "${3:-}" = clean ]; then phone shell pm clear $APP; fi; sleep 15
  done
  why "$(basename "$1" .yaml)"; failed+=("$2: $(grep '✗' run.log | awk '!seen[$0]++' | sed 's/^ *✗ *//' | head -3 | paste -sd'|' | cut -c1-500)"); return 1
}
put() { LIMIT=300 phone install -r "$1" || { failed+=("$2"); return 1; }; }
crashes() { # what was going on
  phone logcat -d -b all > crash.log
  if grep -E "AndroidRuntime: Process: $APP|>>> $APP <<<|ANR in $APP" crash.log; then failed+=("The app crashed or hung $1"); grep -E "AndroidRuntime|DEBUG  " crash.log | tail -60; fi
  phone logcat -b all -c || true
}

for _ in $(seq 30); do if phone shell dumpsys window | grep mCurrentFocus | grep -qi launcher; then break; fi; sleep 2; done
# The home screen or Google's services can hang on a slow simulated phone and lay a question over the app. That is the phone: a hang of the app itself is read from the log.
phone shell settings put global hide_error_dialogs 1; phone shell settings put global heads_up_notifications_enabled 0
phone shell pm disable-user --user 0 com.google.android.gms || true; sleep 5; phone shell am force-stop $LAUNCHER; phone shell input keyevent KEYCODE_HOME
phone shell svc power stayon true; sleep 10; phone logcat -b all -c || true

# Only for now: how far a page moves in both versions, on the same phone.
for v in new old; do
  put apps/$v.apk "no install"; sleep 45; echo "MEASURE $v $(cat apps/tag) $(cat apps/from)"; phone shell dumpsys package $APP | grep versionName
  play update/before.yaml "$v" clean; phone uninstall $APP
done
finish
