#!/bin/bash
# Runs the real app in Apple's simulator: installs it, touches it as a finger would, and photographs every step.
LIKE="$2"; L="$3"; R="$4"; O=/tmp/out/$1; rm -rf /tmp/app; mkdir -p $O; cd "$(dirname "$0")"; export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=240000
ID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; want='$LIKE'.split('|')
all=[(k,x) for k in sorted(d,reverse=True) if 'iOS' in k for x in d[k]]
for w in want:
    m=[(k,x) for k,x in all if x['name'].startswith(w)]
    if m: print(m[0][1]['udid']); sys.stderr.write(m[0][0]+' '+m[0][1]['name']+'\n'); break")
xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b | tail -1
xcrun simctl spawn $ID defaults write "Apple Global Domain" AppleLanguages -array $L; xcrun simctl spawn $ID defaults write "Apple Global Domain" AppleLocale $R
xcrun simctl shutdown $ID; xcrun simctl boot $ID; xcrun simctl bootstatus $ID -b | tail -1
ditto -x -k /tmp/App.app.zip /tmp/app; xcrun simctl install $ID /tmp/app/App.app
A=com.pagebypage.smudge
( xcrun simctl launch --console-pty $ID $A > $O/console.txt 2>&1 & ); sleep 40; xcrun simctl io $ID screenshot $O/00-first.png; xcrun simctl terminate $ID $A
for f in flows/*.yaml; do n=$(basename $f .yaml); python3 fill.py $L $f > $O/$n.yaml; echo "== $n"
  (cd $O && perl -e 'alarm 420; exec @ARGV' maestro --device $ID test --debug-output $O/debug-$n $O/$n.yaml 2>&1) | tee -a $O/log.txt | grep -v "^ *$" | tail -30; xcrun simctl io $ID screenshot $O/$n-end.png; done
ls ~/Library/Logs/DiagnosticReports/ | grep -i "^App" && cp ~/Library/Logs/DiagnosticReports/App* $O/; xcrun simctl shutdown $ID; exit 0
