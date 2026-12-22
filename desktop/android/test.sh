#!/bin/bash
# Dans l'émulateur : installe, vérifie l'avis sans Internet, ouvre la version en ligne, ferme, rouvre.
set -e
# Touche l'élément dont le texte ou la description commence par $1, en faisant défiler au besoin.
toucher() {
  for i in $(seq 1 12); do
    textes > /tmp/v.xml || true
    B=$(grep -oP "(text|content-desc)=\"$1[^>]*?bounds=\"\K[^\"]+" /tmp/v.xml | tail -1 | tr '][' ',,')
    if [ -n "$B" ]; then
      IFS=, read -r _ x1 y1 _ x2 y2 _ <<< "$B"
      if [ $((y2-y1)) -gt 20 ] && [ "$y2" -lt 2350 ]; then adb shell input tap $(((x1+x2)/2)) $(((y1+y2)/2)); return; fi
    fi
    if [ $((i%3)) = 0 ]; then adb shell input swipe 400 1700 400 900 400; fi
    sleep 1
  done
  echo "ÉCHEC : « $1 » introuvable"; photo echec; exit 1
}
textes() { adb shell uiautomator dump /sdcard/v.xml >/dev/null 2>&1; adb shell cat /sdcard/v.xml; }
attendre() { for i in $(seq 1 30); do textes > /tmp/v.xml || true; if grep -qE "$1" /tmp/v.xml; then echo "OK : $2"; return; fi; fermer_alerte; sleep 2; done; echo "ÉCHEC : $2"; adb logcat -d | grep -iE 'AndroidRuntime|horizon|chromium|RustStdout' | tail -40; photo echec; exit 1; }
photo() { adb exec-out screencap -p > /tmp/p.png; convert /tmp/p.png -resize 40% -quality 55 /tmp/p.jpg; echo "CAPTURE_$1:$(base64 -w0 /tmp/p.jpg)"; }
ouvrir() { adb shell am start -W -n io.github.marky348.horizon/.MainActivity >/dev/null; }
# L'émulateur affiche parfois « Pixel Launcher ne répond pas » : sans rapport avec Horizon.
fermer_alerte() { if grep -q "Launcher isn't responding\|System UI isn't responding" /tmp/v.xml; then adb shell input keyevent KEYCODE_BACK; fi; }
adb shell settings put global hide_error_dialogs 1
adb install -r "$1"
adb shell cmd connectivity airplane-mode enable; sleep 5
ouvrir; attendre 'Pas de connexion' "sans Internet, un avis s'affiche"; photo horsligne
adb shell cmd connectivity airplane-mode disable; sleep 15
toucher 'Réessayer'
attendre 'Connexion à Horizon' "la version en ligne s'affiche"; photo connexion
# Un compte est obligatoire : la suite (sauvegarde, budgets) demande un vrai compte et se vérifie à la main.
textes > /tmp/v.xml; if grep -q 'Continuer sans compte' /tmp/v.xml; then echo "ÉCHEC : entrée sans compte possible"; exit 1; fi
adb shell am force-stop io.github.marky348.horizon; sleep 2
ouvrir; attendre 'Connexion à Horizon' "Horizon se rouvre après avoir été fermé"
adb shell pidof io.github.marky348.horizon >/dev/null && echo "OK : l'appli tourne toujours"
