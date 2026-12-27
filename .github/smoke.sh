#!/usr/bin/env bash
# Runs on an emulator: checks that app-usage tracking works, then that the real release APK opens and shows its screens.
set -euo pipefail
APP=com.bimzy27.habitat
A=android/app/build/outputs/apk
mkdir -p shots
python3 -c "import PIL" 2>/dev/null || pip install --quiet --break-system-packages pillow
shot() { adb exec-out screencap -p > "shots/$1.png"; }
screen() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true; adb shell cat /sdcard/ui.xml 2>/dev/null || true; }
wait_for() {
  for _ in $(seq 40); do if screen | grep -qF "$1"; then echo "Found: $1"; return 0; fi; sleep 2; done
  echo "::error::Never saw \"$1\" on screen"; why; exit 1
}
# Everything that could explain a missing screen, without the noise the test tools make.
why() {
  set +e; shot failed; screen | grep -oE 'text="[^"]+"' | head -40
  echo "-- running: $(adb shell pidof "$APP" || echo no)"; echo "-- crashes"; adb logcat -d -b crash | tail -60
  echo "-- app"; adb logcat -d -b all | grep -E "Capacitor|chromium|cr_|$APP|lowmemorykiller|am_(proc|crash|kill|anr)|wm_(finish|destroy)" | grep -v uiautomator | tail -120
}
# Looks a few times, because the screen cannot be read while it is changing.
tap() {
  local b=""
  for _ in $(seq 10); do
    b=$(screen | grep -oE "(text|content-desc)=\"$1\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+' | tr '][,' '   ' || true)
    if [ -n "$b" ]; then break; fi; sleep 2
  done
  [ -n "$b" ] || { echo "::error::Nothing called \"$1\" to tap"; why; exit 1; }
  read -r x1 y1 x2 y2 <<< "$b"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2)); sleep 1
}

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

echo "== App usage tracking"
adb install -r "$A/debug/app-debug.apk"
adb install -r "$A/androidTest/debug/app-debug-androidTest.apk"
adb shell am instrument -w "$APP.test/androidx.test.runner.AndroidJUnitRunner" | tee test.log
grep -q "OK (" test.log
adb uninstall "$APP.test"; adb uninstall "$APP"

echo "== Release APK"
adb install out/Streakblade.apk
adb shell appops set "$APP" GET_USAGE_STATS allow
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
wait_for "What do you want to keep up?"; shot 1-welcome
go "Continue" "Want a calorie target?"
go "Skip for now" "Stretch with Bend"; shot 2-today
go "Settings" "Create account"; wait_for "Health Connect"; sleep 3; shot 3-settings
screen | grep -qF "On" || { echo "::error::Usage access was not detected"; exit 1; }
adb shell input keyevent KEYCODE_BACK; wait_for "Stretch with Bend"
adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity"
wait_for "Stretch with Bend"; echo "Data survived a restart"; shot 4-restarted
mem() { echo "MEM $1: $(adb shell dumpsys meminfo "$APP" | grep -E "TOTAL PSS|TOTAL RSS" | tr -s ' ') | $(adb shell cat /proc/meminfo | grep -E "MemTotal|MemAvailable" | tr -s ' \n' ' ')"; }
mem start
echo "== Home screen widget"
onscreen() { screen | grep -oE "text=\"$1\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" | head -1 | grep -oE '[0-9]+\]"$' | tr -d ']"' || true; }
pic() { python3 - "$1" <<'PY'
import sys,io,base64
from PIL import Image
x=Image.open(f'shots/{sys.argv[1]}.png').convert('RGB'); x=x.crop((0,200,1080,850)) if sys.argv[1] in('a1','a2','a3','8-widget') else x; x.thumbnail((432,960)); b=io.BytesIO(); x.save(b,'JPEG',quality=62); s=base64.b64encode(b.getvalue()).decode()
for i in range(0,len(s),200): print('PIC',sys.argv[1],s[i:i+200])
PY
}
trap 'for p in shots/failed.png shots/7-asked.png shots/7-widget.png shots/7-ticked.png shots/7-voice.png shots/7-key.png shots/7-camera.png shots/7-camera2.png shots/7-taken.png shots/7-photo.png shots/8-widget.png shots/a1.png shots/a2.png shots/a3.png; do [ -f $p ] && pic $(basename $p .png); done; adb logcat -d | grep -iE "StreakWidget|Widget|RemoteViews|QuickActivity" | grep -v "cr_\|nativeloader" | cut -c1-300 | tail -60' EXIT
go "Settings" "Create account"
for _ in $(seq 8); do y=$(onscreen "Add to home screen"); if [ -n "$y" ] && [ "$y" -gt 300 ] && [ "$y" -lt 2050 ]; then break; fi; adb shell input swipe 500 1700 500 900 600; sleep 1; done
tap "Add to home screen"; sleep 4; shot 7-asked; tap "Add to home screen"; sleep 3
# Android may have put it on the second page. It shows that page once, then goes back to the first.
page=1; adb shell input keyevent KEYCODE_HOME; sleep 4; adb shell input keyevent KEYCODE_HOME; sleep 3; screen | grep -qF "Log food by voice" || page=2
home() { adb shell input keyevent KEYCODE_HOME; sleep 1; adb shell input keyevent KEYCODE_HOME; sleep 2; if [ $page = 2 ]; then adb shell input swipe 900 1300 150 1300 200; sleep 2; fi; }
home
wait_for "Log food with a photo"; wait_for "Log food by voice"; shot 7-widget
# A habit ticked here, with the app closed, has to be waiting for it when it opens.
adb shell am kill "$APP"; sleep 1; echo "running: $(adb shell pidof "$APP" || echo no)"
tap "Stretch with Bend, not done yet"; wait_for "Stretch with Bend, done"; shot 7-ticked
tap "Log food by voice"; sleep 6; shot 7-voice; adb shell input keyevent KEYCODE_BACK; sleep 1; adb shell input keyevent KEYCODE_BACK; sleep 1; adb shell input keyevent KEYCODE_HOME; sleep 2
if (
  adb shell am start -W -n "$APP/.MainActivity"; wait_for "1 of 3 habits done"; go "Settings" "Create account"
  for _ in $(seq 9); do y=$(onscreen "Gemini"); if [ -n "$y" ] && [ "$y" -gt 500 ] && [ "$y" -lt 1900 ]; then break; fi; adb shell input swipe 500 1700 500 1000 600; sleep 1; done
  echo "gemini at $y"; tap "Gemini"; sleep 2; screen | grep -oE "[^<]*Gemini[^>]*" | cut -c1-260; y=$(onscreen "Gemini API key"); echo "label at $y"; adb shell input tap 400 $((${y:-1200} + 70)); sleep 1; adb shell input text testkey; sleep 1; shot 7-key; adb shell input keyevent KEYCODE_BACK; sleep 2
  home; tap "Log food with a photo"; sleep 9; shot 7-camera; screen | grep -oE '(text|content-desc)="[^"]+"' | sort -u | head -30
  for w in "While using the app" "NEXT" "Next" "OK"; do screen | grep -qF "\"$w\"" && { tap "$w"; sleep 2; }; done
  shot 7-camera2; tap "Shutter"; sleep 5; shot 7-taken; tap "Done"; sleep 9; shot 7-photo; screen | grep -oE 'text="[^"]+"' | head -20
); then echo camera ok; else echo camera stopped; fi
adb shell am force-stop "$APP"
adb shell am start -W -n "$APP/.MainActivity"; wait_for "1 of 3 habits done"
# The first habit pushes him past the first boss, so there are two chests: the boss's, then the one for the habit.
wait_for "Open 2 chests"; sleep 5; shot 5-surge
tap "Open 2 chests"; wait_for "Ember Heart"; tap "Open next \(1\)"; wait_for "Runeblade"; tap "Wear it"; tap "Done"
tap "Hero"; wait_for "What makes his power"; sleep 2; shot 5-hero
# The emulator starts with animations off, which stills the hero. Turn them on and let him fight for a while.
adb shell settings put global animator_duration_scale 1; adb shell settings put global transition_animation_scale 1; adb shell settings put global window_animation_scale 1
adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity"; sleep 5; shot 6-start; fighting
# The app draws the moving pictures for the widget a few seconds after it starts, and this emulator is slow at it.
n=0; for i in 1 2 3 4; do
  adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 20; home; shot a1; shot a2; shot a3; shot 8-widget; sleep 1; shot next; n=$(moved 8-widget next 230); echo "Home screen: $n% moved, try $i"
  if [ "$n" -ge 1 ]; then break; fi
done; rm shots/next.png
[ "$n" -ge 1 ] || { echo "::error::The fight on the home screen widget does not move"; why; exit 1; }
# Java crashes name the process, native ones wrap it in arrows. Other apps and the test tools may crash without failing this.
adb logcat -d -b all > crash.log
if grep -E "AndroidRuntime: Process: $APP|>>> $APP <<<|ANR in $APP" crash.log; then echo "::error::The app crashed"; grep -E "AndroidRuntime|DEBUG  " crash.log | tail -80; exit 1; fi
adb shell pidof "$APP" > /dev/null || { echo "::error::The app is no longer running"; exit 1; }
adb logcat -d | grep -E "Capacitor/Console.*(Error|error)" || true
