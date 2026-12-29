#!/bin/bash
# Misura Lumen e la Home di serie sulla tua TV e scatta le schermate per il sito.
# Uso:  bash misura.sh IP-DELLA-TV            (misure e schermate)
#       bash misura.sh IP-DELLA-TV solo-misure
export LC_ALL=C
[ -z "$1" ] && { echo "Uso: bash misura.sh IP-DELLA-TV"; exit 1; }
TV="$1:5555"
LUMEN=it.lumen.tv
OUT="$HOME/Desktop/lumen-misure"
mkdir -p "$OUT"
adb connect "$TV" >/dev/null
sh_() { adb -s "$TV" shell "$@" </dev/null | tr -d '\r'; }
[ "$(adb -s "$TV" get-state 2>/dev/null)" = device ] || { echo "La TV non risponde a adb ($TV)"; exit 1; }

STOCK=""
for p in com.google.android.apps.tv.launcherx com.google.android.tvlauncher com.google.android.leanbacklauncher; do
  [ -n "$(sh_ pm path $p)" ] && { STOCK=$p; break; }
done

size_of() {      # somma di tutti gli APK del pacchetto, in byte
  total=0
  for f in $(sh_ pm path $1 | sed 's/^package://'); do
    n=$(sh_ stat -c %s "$f"); total=$((total + ${n:-0}))
  done
  echo $total
}
component() {    # l'attività da aprire: Home, oppure quella nell'elenco delle app
  for cat in HOME LEANBACK_LAUNCHER LAUNCHER; do
    c=$(sh_ cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.$cat | grep -o "$1/[^ ]*" | head -1)
    [ -n "$c" ] && { echo "$c"; return; }
  done
}
cold_start() {   # mediana degli avvii davvero da zero (su 5), in millisecondi
  c=$(component $1); [ -z "$c" ] && { echo "n.d. (attività non trovata)"; return; }
  for i in 1 2 3 4 5; do
    sh_ am start -W -S -n "$c" | awk '/LaunchState/{s=$2} /TotalTime/{t=$2} END{if(t>0 && s!="HOT" && s!="WARM") print t}'
    sleep 4
  done | sort -n | awk '{a[NR]=$1} END{if(NR) print a[int((NR+1)/2)] " (" NR " avvii validi)"; else print "n.d."}'
}
renderers() { sh_ ps -A -o PID,NAME | awk '/webview.*sandboxed/{print $1}'; }
usage_() {       # memoria e CPU dei soli processi dell'app, a schermo fermo
  c=$(component $1); [ -z "$c" ] && { echo "Memoria_KB: n.d."; return; }
  sh_ am force-stop $1; sleep 3
  before=" $(renderers | tr '\n' ' ') "
  sh_ am start -n "$c" >/dev/null; sleep 45
  pids=$(sh_ pidof $1)
  for r in $(renderers); do case "$before" in *" $r "*) ;; *) pids="$pids $r";; esac; done
  total=0
  for pid in $pids; do
    kb=$(sh_ dumpsys meminfo $pid | awk '/TOTAL PSS:/{print $3; exit} /^ *TOTAL /{print $2; exit}')
    total=$((total + ${kb:-0}))
  done
  echo "Processi: $(echo $pids | wc -w | tr -d ' ')"
  echo "Memoria_KB: $total"
  list=$(echo $pids | tr ' ' ',')
  # il secondo giro di top misura i 30 secondi trascorsi
  echo "CPU_percento: $([ -n "$list" ] && sh_ top -b -q -n 2 -d 30 -p $list -o PID,%CPU | awk '{if(seen[$1]++) sum+=$2} END{printf "%.1f", sum}')"
}

echo "Misuro (circa 3 minuti, non toccare il telecomando)..."
{
  echo "TV: $(sh_ getprop ro.product.model), Android $(sh_ getprop ro.build.version.release)"
  echo "RAM: $(sh_ cat /proc/meminfo | grep MemTotal)"
  echo "Lumen: versione $(sh_ dumpsys package $LUMEN | grep -m1 versionName | cut -d= -f2)"
  echo "Home di serie: ${STOCK:-non trovata}"
  echo
  echo "Disattivate: $(sh_ pm list packages -d | grep -i launcher | tr '\n' ' ')"
  echo "Home possibili:"; sh_ cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.HOME | grep /
  echo
  for p in $LUMEN $STOCK; do
    [ $p != $LUMEN ] && sh_ am force-stop $LUMEN      # che non pesi sulla misura dell'altra
    echo "===== $p ====="
    echo "APK_byte: $(size_of $p)"
    echo "Avvio_ms: $(cold_start $p)"
    usage_ $p
    echo
  done
} > "$OUT/misure.txt"
sh_ am start -n "$(component $LUMEN)" >/dev/null
cat "$OUT/misure.txt"
[ "$2" = solo-misure ] && exit 0

echo
echo "Ora le schermate. Apri sulla TV quella richiesta e premi Invio (s + Invio per saltare)."
shot() {
  printf '%s: ' "$2"; read -r a; [ "$a" = s ] && return
  adb -s "$TV" exec-out screencap -p > "$OUT/.tmp.png" </dev/null
  if command -v sips >/dev/null; then
    sips -s format jpeg -s formatOptions 85 -Z 1920 "$OUT/.tmp.png" --out "$OUT/$1.jpg" >/dev/null
  else
    cp "$OUT/.tmp.png" "$OUT/$1.png"
  fi
}
shot sport "Live Sport"
shot film "Film e Serie TV"
shot app "Tutte le app"
shot menu "Menu di un'app (tieni premuto OK)"
shot sorgenti "Sorgenti"
shot impostazioni "Impostazioni"
shot qr "Finestra con il QR code"
shot home-originale "Home di serie di Google TV (facoltativa)"
rm -f "$OUT/.tmp.png"
(cd "$OUT/.." && rm -f lumen-misure.zip && zip -qr lumen-misure.zip lumen-misure)
echo "Fatto: $HOME/Desktop/lumen-misure.zip"
