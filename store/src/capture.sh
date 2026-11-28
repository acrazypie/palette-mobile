#!/usr/bin/env bash
# Captures the five store screens from the running emulator, for one language.
# capture.sh <lang> <outdir>
set -euo pipefail
LANG_CODE=$1
OUT=$2
S=$(dirname "$0")
A=~/Android/Sdk/platform-tools/adb
mkdir -p "$OUT"

fwd() { $A forward tcp:9333 "localabstract:webview_devtools_remote_$($A shell pidof com.egenesio.palette | tr -d '\r')" >/dev/null; }
ws() { curl -s http://127.0.0.1:9333/json | grep -m1 webSocketDebuggerUrl | sed 's/.*"\(ws:[^"]*\)".*/\1/'; }
js() { node "$S/cdp-eval.mjs" "$(ws)" "$1" >/dev/null; }
shot() { sleep "${2:-1}"; $A exec-out screencap -p > "$OUT/$1.png"; }

# clean status bar
$A shell settings put global sysui_demo_allowed 1
$A shell am broadcast -a com.android.systemui.demo -e command enter >/dev/null
$A shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0941 >/dev/null
$A shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false >/dev/null
$A shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4 -e mobile show -e level 4 -e datatype none >/dev/null
$A shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false >/dev/null

$A shell am force-stop com.egenesio.palette
$A shell am start -W -n com.egenesio.palette/.MainActivity >/dev/null
sleep 4; fwd

# the sample state: same palette as docs/mockups, a few saved ones, dark, mandarin
js "(async () => {
  const day = 86400000, now = Date.now();
  const saved = [
    { colors: ['#E9C46A','#F4A261','#E76F51','#2A9D8F','#264653'], at: now },
    { colors: ['#FC598E','#FE4654','#FF5733','#FF8021','#FFB10F'], at: now - day },
    { colors: ['#6899E5','#576BE4','#5746E3','#7335E2','#9723E2'], at: now - 4 * day },
    { colors: ['#0B132B','#1C2541','#3A506B','#5BC0BE','#E0FBFC','#F2F2F2'], at: now - 6 * day },
    { colors: ['#F2E8CF','#A7C957','#6A994E','#386641'], at: now - 8 * day },
  ];
  const st = { colors: saved[0].colors.map((hex, i) => ({ hex, locked: i === 2 })), base: '#E76F51', scheme: 'analogous', auto: null };
  const S = window.PaletteStorage;
  S.setItem('palette.saved', JSON.stringify(saved));
  S.setItem('palette.state', JSON.stringify(st));
  S.setItem('palette.prefs', JSON.stringify({ format: 'hex', vision: 'none', exportTab: 'css' }));
  S.setItem('theme', 'dark');
  S.setItem('lang', '$LANG_CODE');
  S.removeItem('native:accent');
  history.replaceState(null, '', '#e9c46a-f4a261-e76f51-2a9d8f-264653');
  await new Promise((r) => setTimeout(r, 600));
  return 1;
})()"
$A shell am force-stop com.egenesio.palette
$A shell am start -W -n com.egenesio.palette/.MainActivity >/dev/null
sleep 5; fwd

shot 01-generate
js "document.querySelectorAll('.sw')[2].click()"
shot 02-edit
js "document.querySelector('[data-act-edit=done]').click()"
sleep 0.6
js "Palette.openExport()"
shot 03-export
js "Palette.closeSheet()"
sleep 0.6
js "document.querySelector('.app-top [data-act=saved]').click()"
shot 04-saved
js "PaletteUI.back()"
sleep 0.6
js "document.querySelector('.app-menu [data-act=settings]').click()"
shot 05-settings
js "PaletteUI.back()"
echo "captured $LANG_CODE → $OUT"
