#!/usr/bin/env bash
# Crea Lumen.apk senza Gradle. Ubuntu/WSL: sudo apt install default-jdk python3 aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
set -euo pipefail
cd "$(dirname "$0")"
AJ="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
rm -rf out && mkdir -p out/classes assets/sfondi
python3 make_assets.py
aapt2 compile --dir res -o out/res.zip
aapt2 link -o out/base.apk -I "$AJ" --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "${VERSION_CODE:-1}" --version-name "1.0.${VERSION_CODE:-1}" ${DEBUG:+--debug-mode} -A assets out/res.zip
javac -encoding utf-8 -source 8 -target 8 -nowarn -cp "$AJ" -d out/classes src/it/lumen/tv/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/classes
(cd out && zip -q base.apk classes.dex)
zipalign -f -p 4 out/base.apk out/aligned.apk
[ -f lumen.keystore ] || keytool -genkeypair -keystore lumen.keystore -storepass lumentv -keypass lumentv -alias lumen \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Lumen TV" 2>/dev/null
apksigner sign --ks lumen.keystore --ks-pass pass:lumentv --out Lumen.apk out/aligned.apk
apksigner verify Lumen.apk && echo "Creato Lumen.apk"
