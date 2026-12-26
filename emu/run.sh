set -x
APK=$1; P=com.pagebypage.smudge; O=/tmp/out; cd /tmp/t
adb shell getprop ro.build.version.release; adb shell dumpsys package com.google.android.webview | grep versionName | head -1
adb install -r "$APK" | tee $O/install.txt
# English phone first: only which language opens
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1; sleep 12; adb exec-out screencap -p > $O/00-english-phone.png
adb shell pm clear $P
# then a Hebrew phone
adb root; sleep 4; adb wait-for-device; adb shell setprop persist.sys.locale he-IL; adb shell stop; sleep 3; adb shell start; sleep 5
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && adb shell pm path $P >/dev/null 2>&1; do sleep 2; done; sleep 25
adb shell input keyevent 82; adb shell getprop persist.sys.locale
adb logcat -c
adb shell am start -W -n $P/.MainActivity | tee $O/launch.txt
sleep 6; adb exec-out screencap -p > $O/01-hebrew-phone.png
(adb shell screenrecord --size 540x1200 --bit-rate 3000000 --time-limit 170 /sdcard/r.mp4) &
timeout 420 node run.mjs 2>&1 | tee $O/log.txt
adb shell pkill -INT screenrecord; sleep 4; adb pull /sdcard/r.mp4 $O/run.mp4
adb logcat -d | grep -iE "FATAL|AndroidRuntime|Capacitor/Console|chromium.*(Uncaught|error)|ANR in" | tail -60 > $O/logcat.txt
adb shell dumpsys gfxinfo $P | head -40 > $O/gfx.txt; adb shell dumpsys meminfo $P | head -40 > $O/mem.txt
exit 0
