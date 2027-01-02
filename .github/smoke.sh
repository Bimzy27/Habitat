#!/usr/bin/env bash
# Runs on an emulator: checks that app-usage tracking works, then that the real release APK opens and shows its screens.
# PART=app stops before the home screen widget, PART=widget goes straight there, and without it one phone does everything.
set -euo pipefail
APP=com.bimzy27.streakbound
A=android/app/build/outputs/apk
PART=${PART:-all}
mkdir -p shots
python3 -c "import PIL" 2>/dev/null || pip install --quiet --break-system-packages pillow
# The emulator sometimes drops its connection, and a call can then wait forever. So every call has a time limit, and only a dropped or stuck
# connection is tried again, any other failure counts. When the phone stays away, the walk stops at once and leaves shots/lost behind,
# which tells phone.yml that the phone broke and not the app. It ends a frozen phone itself, or shutting it down would wait forever as well.
rm -f shots/lost; trap 'exit 75' TERM
adb() {
  local out err code try limit=60; case "$1 ${2:-} ${3:-}" in install*|"shell am instrument") limit=240;; esac
  out=$(mktemp); err=$(mktemp)
  for try in 1 2 3; do
    code=0; timeout -k 5 $limit adb "$@" > "$out" 2> "$err" || code=$?
    if [ $code != 124 ] && [ $code != 137 ] && { [ $code = 0 ] || ! grep -qE "error: closed|device offline|no devices/emulators|device '.*' not found" "$err"; }; then
      cat "$out" || true; cat "$err" >&2; rm -f "$out" "$err"; return $code
    fi
    echo "The connection dropped at \"adb $*\" (try $try)" >&2; sleep 3
    if ! pgrep -f qemu-system > /dev/null; then echo "The simulator itself has crashed" >&2; break; fi
    if ! timeout -k 5 20 adb wait-for-device; then timeout -k 5 10 adb kill-server || true; timeout -k 5 20 adb wait-for-device || true; fi
  done
  rm -f "$out" "$err"
  if [ ! -f shots/lost ]; then touch shots/lost; echo "The simulated phone is gone" >&2; pkill -9 -f qemu-system || true; kill -TERM $$; fi
  return 75
}
shot() { adb exec-out screencap -p > "shots/$1.png"; }
# Throws the last reading away first. Reading fails while the screen keeps changing, and the old one would then pass for what is on it now.
read_screen() { adb shell "rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml > /sdcard/ui.log 2>&1; cat /sdcard/ui.xml 2>/dev/null" || true; }
# Right after the start another app, mostly the home screen, can be too slow for Android, which then lays a question over everything until somebody
# answers. Waiting does not help: it stays stuck and can place no widget. So that app is closed, and the home screen comes back by itself, fresh.
# The same question about this app stays, and fails the walk.
screen() {
  local s b x1 y1 x2 y2; s=$(read_screen)
  if grep -qE "text=\"[^\"]* isn(.|&apos;|&#39;)t responding\"" <<< "$s" && ! grep -qE "text=\"Streakbound isn" <<< "$s"; then
    b=$(grep -oE 'text="Close app"[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' <<< "$s" | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+' | tr '][,' '   ' || true)
    if [ -n "$b" ]; then read -r x1 y1 x2 y2 <<< "$b"; echo "Closing what hangs: $(grep -oE "text=\"[^\"]* responding\"" <<< "$s" | head -1)" >&2; adb shell "logcat -d -b events | grep am_anr | tail -1" >&2 || true; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2)); sleep 2; s=$(read_screen); fi
  fi
  printf '%s\n' "$s"
}
wait_for() {
  for _ in $(seq 40); do if screen | grep -qF "$1"; then echo "Found: $1"; return 0; fi; sleep 2; done
  echo "::error::Never saw \"$1\" on screen"; why; exit 1
}
# A small picture in the log itself, because the attached files cannot be opened from everywhere.
picture() { python3 -c "
import base64, io, sys
from PIL import Image
i = Image.open(sys.argv[1]).convert('RGB'); i.thumbnail((360, 800)); b = io.BytesIO(); i.save(b, 'WEBP', quality=45); print('PICTURE', base64.b64encode(b.getvalue()).decode())" "shots/$1.png" | fold -w 4000; }
# When Android started a screen again by itself, and which settings had changed.
restarts() { adb shell "logcat -d -b events | grep -E 'wm_relaunch|configuration_changed' | tail -8" || true; }
# Everything that could explain a missing screen, without the noise the test tools make.
why() {
  set +e; shot failed; picture failed; screen | grep -oE 'text="[^"]+"' | head -40
  echo "-- windows"; adb shell dumpsys window windows | grep -E "Window #|isVisible=true|touchable region" | head -60; adb shell dumpsys notification --noredact | grep -E "pkg=|android.title=" | head -20
  echo "-- screens started again by Android"; restarts
  echo "-- reading the screen: $(adb shell cat /sdcard/ui.log)"; adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp"
  echo "-- running: $(adb shell pidof "$APP" || echo no)"; echo "-- crashes"; adb logcat -d -b crash | tail -60
  echo "-- app"; adb logcat -d -b all | grep -E "Capacitor|chromium|cr_|$APP|lowmemorykiller|am_(proc|crash|kill|anr)|wm_(finish|destroy|relaunch|on_create|on_destroy)" | grep -v uiautomator | tail -120
  echo "-- widget"; adb logcat -d -s StreakWidget | tail -10
  stuck
}
# Android itself can get stuck: then the clock at the top stands still, and new widgets and other news never reach the apps. That is the phone, not the app.
stuck() {
  shot clock1; sleep 65; shot clock2
  python3 -c "
import sys
from PIL import Image, ImageChops
a, b = (Image.open(f'shots/clock{n}.png').convert('L').crop((30, 40, 140, 95)) for n in (1, 2)); sys.exit(1 if ImageChops.difference(a, b).getbbox() else 0)" && { echo "The clock of the simulated phone has stopped"; touch shots/lost; }
}
# Taps something if it is there. Looks a few times, because the screen cannot be read while it is changing.
tap_if() {
  local b=""
  for _ in $(seq "$2"); do
    b=$(screen | grep -oE "(text|content-desc)=\"$1\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+' | tr '][,' '   ' || true)
    if [ -n "$b" ]; then break; fi; sleep 2
  done
  [ -n "$b" ] || return 1
  read -r x1 y1 x2 y2 <<< "$b"; echo "Tap: $1 at $b"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2)); sleep 1
}
tap() { tap_if "$1" 10 || { echo "::error::Nothing called \"$1\" to tap"; why; exit 1; }; }

# Taps something and makes sure the next screen came; a slow emulator can swallow a tap.
go() {
  for _ in 1 2 3; do tap "$1"; for _ in $(seq 6); do if screen | grep -qF "$2"; then echo "Found: $2"; return 0; fi; sleep 2; done; screen | grep -qF "\"$1\"" || break; done
  wait_for "$2"
}

# How much of the stage changed between two pictures, in percent. The scenery alone is a still picture, so only a real fight moves.
moved() { python3 - "$1" "$2" "${3:-600}" <<'PY'
import sys
from PIL import Image, ImageChops
y = int(sys.argv[3])
a, b = (Image.open(f'shots/{n}.png').convert('L').crop((80, y, 1000, y + 400)).resize((184, 80)) for n in sys.argv[1:3])
d = ImageChops.difference(a, b).histogram(); print(round(100 * sum(d[24:]) / sum(d)))
PY
}
fighting() {
  local n; for i in $(seq 20); do shot 6-fight; sleep 1; shot next; n=$(moved 6-fight next); if [ "$n" -ge 2 ]; then echo "The hero is fighting ($n% of the stage moved, try $i)"; rm shots/next.png; return 0; fi; sleep 2; done
  echo "::error::Nothing moves on the stage"; why; exit 1
}
# Whether the light page behind the stage shows through it right now.
hole() {
  shot hole; python3 -c "
import sys
from PIL import Image
d = Image.open('shots/hole.png').convert('RGB').crop((80, 600, 1000, 1000)).resize((92, 40), 0); d = d.get_flattened_data() if hasattr(d, 'get_flattened_data') else d.getdata()
sys.exit(sum(max(abs(a - b) for a, b in zip(p, (232, 236, 250))) < 4 for p in d) < 180)"
}
# The light page behind the stage must never show through it. One bad picture can be the simulated graphics card, so it looks at several.
whole() {
  local i n=0; for i in $(seq 8); do if hole; then n=$((n + 1)); cp shots/hole.png "shots/hole-$i.png"; picture "hole-$i"; fi; sleep 1; done
  echo "Pictures of the stage with a hole in it: $n of 8"; if [ "$n" -gt 2 ]; then echo "::error::The page shows through the stage"; why; exit 1; fi
}

# The same for the still picture shown with less motion. A bad one stays until the app is opened again and comes at random, so it opens the app many times.
opens() {
  local i n=0; for i in $(seq 12); do
    adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 6
    if hole && { sleep 1; hole; }; then n=$((n + 1)); [ "$n" -gt 1 ] || picture hole; fi
  done
  echo "Times the still stage had a hole in it: $n of 12"; if [ "$n" -gt 0 ]; then echo "::error::The page shows through the still stage"; why; exit 1; fi
}

echo "== The phone is up, part: $PART"
# "Started" comes before the home screen does, and until then the phone ignores what is opened on it.
for _ in $(seq 30); do if adb shell dumpsys window | grep mCurrentFocus | grep -qi launcher; then echo "The home screen is up"; break; fi; sleep 2; done
if [ "$PART" != widget ]; then
echo "== App usage tracking"
adb install -r "$A/debug/app-debug.apk"
adb install -r "$A/androidTest/debug/app-debug-androidTest.apk"
adb shell am instrument -w "$APP.test/androidx.test.runner.AndroidJUnitRunner" | tee test.log
grep -q "OK (" test.log
adb uninstall "$APP.test"; adb uninstall "$APP"
else
  # The home screen is still busy when it first shows up. The tests give it that time on the other phone.
  sleep 10
fi

echo "== Release APK"
# Google Play services restart while they update themselves, and Android then closes every app that uses them. The app does not need them.
# Without them, other Google apps keep asking for them in notifications that drop over the top of the screen and catch the taps there.
adb shell settings put global heads_up_notifications_enabled 0
adb shell pm disable-user --user 0 com.google.android.gms || true; sleep 5
# The home screen talks to them too, and sometimes hangs for good when they go away. So it starts afresh without them.
LAUNCHER=com.google.android.apps.nexuslauncher
adb shell am force-stop $LAUNCHER; adb shell input keyevent KEYCODE_HOME; sleep 5
for _ in $(seq 15); do if screen | grep -qF "$LAUNCHER"; then echo "The home screen is up again"; break; fi; sleep 2; done
adb logcat -c
adb install out/Streakbound.apk
adb shell appops set "$APP" GET_USAGE_STATS allow
# Android tells every part of itself about a new app, a slow phone up to a minute later, and then starts the app again if it is already open.
# That throws the walk back to the first screen, so wait until the news is out.
for _ in $(seq 40); do if adb shell "logcat -d | grep -q 'onPackageAdded: $APP\$' && echo out" | grep -q out; then echo "Everyone knows the new app"; break; fi; sleep 2; done
sleep 5
adb shell am start -W -n "$APP/.MainActivity"
wait_for "Your habits power your hero"; shot 1-welcome
# Android starts the app again once it has told everyone that a new app is there, and the welcome then begins anew. So it goes by what is on screen.
food=""; for _ in $(seq 30); do
  now=$(screen)
  if grep -qF "0 of 3 habits done" <<< "$now"; then break; elif grep -qF "Skip the opening" <<< "$now"; then shot 1-opening; tap_if "Skip the opening" 1 || true; elif grep -qF "Ready to fight?" <<< "$now"; then tap_if "Fight as a human" 1 || true; elif grep -qF "When will you do it?" <<< "$now"; then tap_if "Right now" 1 || true; elif grep -qF "Create a human" <<< "$now"; then tap_if "Create a human" 1 || true; elif grep -qF "Want a calorie target?" <<< "$now"; then tap_if "Skip for now" 1 || true; elif grep -qF '"Add habit"' <<< "$now"; then tap_if "Add habit" 1 || true; elif grep -qF "Your habits power your hero" <<< "$now"; then tap_if "Create your hero" 1 || true
  elif grep -qF "What do you want to keep up?" <<< "$now"; then next=Continue; for h in Walk Gym Stretch; do grep -qF "\"Change $h\"" <<< "$now" || next=$h; done
    # Food is only on the widget for who asked for it, so the phone with the widget does. The other phone leaves it off, as it is at first.
    if [ "$next" = Continue ] && [ "$PART" != app ] && [ -z "$food" ]; then if tap_if Food 1; then food=on; fi; else tap_if "$next" 1 || true; fi
  else sleep 2; fi
done
restarts
# Not a habit name: the welcome screen lists those too, so it would pass without ever leaving it.
wait_for "0 of 3 habits done"; shot 2-today
mem() { echo "MEM $1: $(adb shell dumpsys meminfo "$APP" | grep -E "TOTAL PSS|TOTAL RSS" | tr -s ' ') | $(adb shell cat /proc/meminfo | grep -E "MemTotal|MemAvailable" | tr -s ' \n' ' ')"; }
if [ "$PART" != widget ]; then
go "Settings" "Sign in or create account"; wait_for "Health Connect"; sleep 3; shot 3-settings
wait_for 'text="On"' # access to app usage was seen. Health Connect has the same word, but is not connected here
adb shell input keyevent KEYCODE_BACK; wait_for "Stretch"
adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity"
wait_for "Stretch"; echo "Data survived a restart"; shot 4-restarted
# Turned on its side, the app has to stay upright.
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 4; shot 4-turned
adb shell dumpsys window displays | grep -oE "mUserRotation=[A-Z_0-9]+" | head -1 || true
python3 -c "
import sys
from PIL import Image
w, h = Image.open('shots/4-turned.png').size; print(f'Turned on its side, the screen is {w} x {h}'); sys.exit(w > h)" || { echo "::error::The app turns sideways with the phone"; why; exit 1; }
adb shell settings put system user_rotation 0; sleep 2; wait_for "Stretch"
# A friend's link opens the app, closed or running, and it knows who sent it. Signing in, which adding them needs, cannot be done here.
link() { adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://streakbound.com/join?friend=$1" -p "$APP"; wait_for "$1 wants to be friends"; }
adb shell am force-stop "$APP"; link Lyra; shot 4-link; adb shell input keyevent KEYCODE_BACK; wait_for "Stretch"; link Grommash
adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity"; wait_for "Stretch"
opens; wait_for "Stretch"; mem start
fi
if [ "$PART" != app ]; then
echo "== Home screen widget"
onscreen() { screen | grep -oE "text=\"$1\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" | head -1 | grep -oE '[0-9]+\]"$' | tr -d ']"' || true; }
# The home screen asks where to put it, with a button of the same name. Only once its question is there can that one be tapped.
# Android can start the app again at any moment, when a part of the phone it uses was updated. That ends on the first screen, so then it goes back.
asked() {
  if ! screen | grep -qF "Add to home screen"; then
    go "Settings" "Sign in or create account"
    for _ in $(seq 8); do y=$(onscreen "Add to home screen"); if [ -n "$y" ] && [ "$y" -gt 300 ] && [ "$y" -lt 2050 ]; then break; fi; adb shell input swipe 500 1700 500 900 600; sleep 1; done
  fi
  tap_if "Add to home screen" 3 || return 1
  for _ in $(seq 8); do if screen | grep -qF "com.google.android.apps.nexuslauncher"; then echo "The home screen asks"; return 0; fi; sleep 2; done; return 1
}
for i in 1 2 3; do if asked; then break; fi; echo "The home screen did not ask (try $i)"; restarts; done
wait_for "com.google.android.apps.nexuslauncher"; shot 7-asked; tap "Add to home screen"; sleep 3
# Android may have put it on the second page. It shows that page once, then goes back to the first.
adb shell input keyevent KEYCODE_HOME; sleep 4; adb shell input keyevent KEYCODE_HOME; sleep 3
page=2; for _ in 1 2 3 4; do if screen | grep -qF "Log food by voice"; then page=1; break; fi; sleep 1; done # several looks, because a single one can fail
# A slow home screen can take the swipe to the second page for a long press: then it stays on the first page, with its menu open. Gmail stands only there.
home() {
  for _ in 1 2 3 4; do
    adb shell input keyevent KEYCODE_HOME; sleep 1; adb shell input keyevent KEYCODE_HOME; sleep 2; if [ $page = 1 ]; then return 0; fi
    adb shell input swipe 900 1300 150 1300 200; sleep 2
    if screen | grep -qE 'text="(Gmail|Home settings)"'; then echo "Still on the first page, swiping again"; else return 0; fi
  done
}
home
# A slow home screen may still have been showing the second page when it was looked at, or swallow the swipe. Then it is on the other one.
for _ in 1 2 3 4; do if screen | grep -qF "Log food with a photo"; then break; fi; page=$((3 - page)); echo "Not here, looking on page $page"; home; done
wait_for "Log food with a photo"; wait_for "Log food by voice"; shot 7-widget
# A habit ticked here, with the app closed, has to be waiting for it when it opens.
adb shell am kill "$APP"; sleep 1; echo "running: $(adb shell pidof "$APP" || echo no)"
tap "Stretch, Not done yet"; wait_for "Stretch, Done"; shot 7-ticked
adb shell am start -W -n "$APP/.MainActivity"; wait_for "1 of 3 habits done"
# The first habit pushes him past the first boss, so there are three chests: the one for the hero, the boss's, then the one for the habit. A big push is played in stops before they show.
wait_for "Open 3 chests"; sleep 5; shot 5-surge
# The first chest waits for a tap, the others open by themselves, and everything is shown together at the end. What the first chests hold goes on without a button, so the last one only says "Done".
tap "Open 3 chests"; go "Open the chest" '"Done"'; wait_for "Ember Heart"; wait_for "3 chests opened"; tap "Done"
# What has opened says so a moment later, over the whole screen: once now, and the next one when the app is opened again.
later() { sleep 8; tap_if "Later" 1 || true; sleep 2; }
# The first visit to the game begins with one line of story, over the whole screen.
later; tap 'Game[^"]*'; sleep 6; tap_if "Carry on" 1 || true; wait_for "Fed by your habits"; sleep 2; shot 5-hero
# The emulator starts with animations off, which stills the hero. Turn them on and let him fight for a while.
adb shell settings put global animator_duration_scale 1; adb shell settings put global transition_animation_scale 1; adb shell settings put global window_animation_scale 1
adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity"; later; shot 6-start; fighting; whole
# The app draws the moving pictures for the widget a few seconds after it starts, and only while it is open. This emulator needs anything from
# 20 seconds to over a minute for that, so each visit is longer than the last. It goes on as soon as something moves.
n=0; for i in 20 20 30 45 60; do
  adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep $i; home; shot 8-widget; sleep 1; shot next; n=$(moved 8-widget next 230); echo "Home screen: $n% moved after $i s in the app"
  if [ "$n" -ge 1 ]; then break; fi
done; rm shots/next.png
adb logcat -d -s StreakWidget | grep "New pictures" || echo "No pictures reached the widget"
[ "$n" -ge 1 ] || { echo "::error::The fight on the home screen widget does not move"; why; exit 1; }
fi
# Java crashes name the process, native ones wrap it in arrows. Other apps and the test tools may crash without failing this.
adb logcat -d -b all > crash.log
if grep -E "AndroidRuntime: Process: $APP|>>> $APP <<<|ANR in $APP" crash.log; then echo "::error::The app crashed"; grep -E "AndroidRuntime|DEBUG  " crash.log | tail -80; exit 1; fi
adb shell pidof "$APP" > /dev/null || { echo "::error::The app is no longer running"; exit 1; }
adb logcat -d | grep -E "Capacitor/Console.*(Error|error)" || true
