#!/usr/bin/env bash
# Runs on an emulator: checks that app-usage tracking works, then that the real release APK opens and shows its screens.
set -euo pipefail
APP=com.bimzy27.habitat
A=android/app/build/outputs/apk
mkdir -p shots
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
# The first habit pushes him past the first boss, so there are two chests: the boss's, then the one for the habit.
pip install pillow > /dev/null 2>&1 || true
pic() { shot "$1"; python3 - "$1" <<'PY'
import sys,io,base64
from PIL import Image
x=Image.open(f'shots/{sys.argv[1]}.png').convert('RGB'); x=x.crop((0,300,x.width,1300)); x.thumbnail((300,300)); b=io.BytesIO(); x.save(b,'JPEG',quality=45); s=base64.b64encode(b.getvalue()).decode()
for i in range(0,len(s),200): print('PIC',sys.argv[1],s[i:i+200])
PY
}
tones() { python3 - "$1" <<'PY'
import sys
from PIL import Image
x=Image.open(f'shots/{sys.argv[1]}.png').convert('RGB').crop((80,600,1000,1000)); print(len(set(c for _,c in (x.resize((92,40)).getcolors(9999)))))
PY
}
tap "Stretch with Bend"; wait_for "Open 2 chests"; sleep 5
tap "Open 2 chests"; wait_for "Ember Heart"; tap "Open next \(1\)"; wait_for "Runeblade"; tap "Wear it"; tap "Done"
tap "Hero"; wait_for "What makes his power"; sleep 2
adb shell settings put global animator_duration_scale 1; adb shell settings put global transition_animation_scale 1; adb shell settings put global window_animation_scale 1
for i in $(seq 14); do
  adb logcat -c; adb shell am force-stop "$APP"; adb shell am start -W -n "$APP/.MainActivity" > /dev/null; sleep 14; shot "c$i"; n=$(tones "c$i"); echo "START $i tones $n $(mem $i | cut -c1-60)"
  if [ "$n" -lt 40 ]; then pic "c$i"; adb logcat -d | grep -E "DIAG|chromium|cr_|GPU|gralloc|lowmem|Skia|OpenGL" | cut -c1-420 | tail -60; sleep 8; pic "again$i"; echo "again $(tones "again$i")"; adb logcat -d | grep DIAG | tail -2 | cut -c1-400; fi
done
exit 0
