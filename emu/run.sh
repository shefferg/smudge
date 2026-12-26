set -x
APK=$1; P=com.pagebypage.smudge; O=/tmp/out; cd /tmp/t
adb shell getprop ro.build.version.release; adb shell dumpsys package com.google.android.webview | grep versionName | head -1
adb install -r "$APK" | tee $O/install.txt
# English phone first: only which language opens
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1; adb shell settings put global hide_error_dialogs 1; sleep 25; adb exec-out screencap -p > $O/00-english-phone.png
adb shell pm clear $P
# then a Hebrew phone
if [ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 35 ]; then adb shell cmd locale set-app-locales $P --user 0 --locales he-IL; adb shell cmd locale get-app-locales $P; sleep 5
else
adb root; sleep 4; adb wait-for-device; adb shell setprop persist.sys.locale he-IL; adb reboot; sleep 10; adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done
for i in $(seq 1 60); do adb shell cmd package resolve-activity --brief $P 2>/dev/null | grep -q MainActivity && break; sleep 3; done; sleep 40
fi
adb shell input keyevent 82; adb shell getprop persist.sys.locale; adb shell settings put global hide_error_dialogs 1
adb logcat -c; (adb logcat -v time > $O/full.txt) &
adb shell am start -W -n $P/.MainActivity | tee $O/launch.txt
for i in 1 2 3 4 5 6; do adb exec-out screencap -p > $O/01-start-$i.png; sleep 1; done; sleep 4
(adb shell screenrecord --size 540x1200 --bit-rate 3000000 --time-limit 170 /sdcard/r.mp4) &
timeout 420 node run.mjs 2>&1 | tee $O/log.txt
adb shell pkill -INT screenrecord; sleep 4; adb pull /sdcard/r.mp4 $O/run.mp4
adb pull /sdcard/Documents $O/docs; adb logcat -d | grep -iE "FATAL|AndroidRuntime|Capacitor/Console|chromium.*(Uncaught|error)|ANR in" | tail -60 > $O/logcat.txt
adb shell dumpsys gfxinfo $P | head -40 > $O/gfx.txt; adb shell dumpsys meminfo $P | head -40 > $O/mem.txt
exit 0
