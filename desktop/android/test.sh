#!/bin/bash
# Dans l'émulateur : installe, ouvre, choisit « Continuer sans compte », ferme, rouvre.
set -e
textes() { adb shell uiautomator dump /sdcard/v.xml >/dev/null 2>&1; adb shell cat /sdcard/v.xml; }
attendre() { for i in $(seq 1 30); do textes > /tmp/v.xml || true; if grep -q "$1" /tmp/v.xml; then echo "OK : $2"; return; fi; sleep 2; done; echo "ÉCHEC : $2"; adb logcat -d | grep -iE 'AndroidRuntime|horizon|chromium|RustStdout' | tail -40; photo echec; exit 1; }
photo() { adb exec-out screencap -p > /tmp/p.png; convert /tmp/p.png -resize 40% -quality 55 /tmp/p.jpg; echo "CAPTURE_$1:$(base64 -w0 /tmp/p.jpg)"; }
ouvrir() { adb shell am start -W -n io.github.marky348.horizon/.MainActivity >/dev/null; }
adb install -r "$1"
ouvrir; attendre 'Connexion à Horizon' "l'écran de connexion s'affiche"; photo connexion
B=$(grep -oP 'text="Continuer sans compte[^>]*?bounds="\K[^"]+' /tmp/v.xml | head -1 | tr '][' ',,' )
IFS=, read -r _ x1 y1 _ x2 y2 _ <<< "$B"
adb shell input tap $(((x1+x2)/2)) $(((y1+y2)/2))
attendre 'Disponible en' "l'accueil s'ouvre sans compte"; photo accueil
adb shell am force-stop io.github.marky348.horizon; sleep 2
ouvrir; attendre 'Disponible en' "le choix est gardé après avoir fermé et rouvert"
adb shell pidof io.github.marky348.horizon >/dev/null && echo "OK : l'appli tourne toujours"
