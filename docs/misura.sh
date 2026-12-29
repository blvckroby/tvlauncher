#!/bin/bash
# Misura Lumen e la Home di serie sulla tua TV e scatta le schermate per il sito.
# Uso:  bash misura.sh IP-DELLA-TV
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
component() {    # l'attività Home del pacchetto
  sh_ cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.HOME \
    | grep -o "$1/[^ ]*" | head -1
}
cold_start() {   # mediana di 5 avvii da app chiusa, in millisecondi
  c=$(component $1); [ -z "$c" ] && { echo "n.d."; return; }
  for i in 1 2 3 4 5; do
    sh_ am force-stop $1; sleep 2
    sh_ am start -W -n "$c" | awk '/TotalTime/{print $2}'
    sleep 3
  done | sort -n | awk '{a[NR]=$1} END{print (NR ? a[int((NR+1)/2)] : "n.d.")}'
}
open_() { c=$(component $1); [ -n "$c" ] && sh_ am start -n "$c" >/dev/null; }
memory() {       # memoria (PSS, KB) e CPU a schermo fermo
  open_ $1; sleep 45
  echo "-- memoria processi (KB PSS) --"
  sh_ dumpsys meminfo | sed -n '/Total PSS by process/,/Total PSS by OOM/p' | grep -E "$1|sandboxed_process"
  echo "-- cpu a schermo fermo --"
  sh_ dumpsys cpuinfo | grep -E "Load|CPU usage|$1|sandboxed_process|TOTAL"
}

echo "Misuro (circa 3 minuti, non toccare il telecomando)..."
{
  echo "TV: $(sh_ getprop ro.product.model), Android $(sh_ getprop ro.build.version.release)"
  echo "RAM: $(sh_ cat /proc/meminfo | grep MemTotal)"
  echo "Lumen: versione $(sh_ dumpsys package $LUMEN | grep -m1 versionName | cut -d= -f2)"
  echo "Home di serie: ${STOCK:-non trovata}"
  echo
  for p in $LUMEN $STOCK; do
    [ $p != $LUMEN ] && sh_ am force-stop $LUMEN      # che non pesi sulla misura dell'altra
    echo "===== $p ====="
    echo "APK_byte: $(size_of $p)"
    echo "Avvio_ms: $(cold_start $p)"
    memory $p
    echo
  done
} > "$OUT/misure.txt"
open_ $LUMEN
cat "$OUT/misure.txt"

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
