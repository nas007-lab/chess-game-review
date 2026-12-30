#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
BT="${ANDROID_BUILD_TOOLS:-$PWD/../toolchain/android-15}"
PL="${ANDROID_PLATFORM_JAR:-$PWD/../toolchain/android-35/android.jar}"
ECJ="${ECJ_JAR:-$PWD/../toolchain/ecj.jar}"
mkdir -p build/classes build/dex
rm -rf build/classes/* build/dex/*
java -jar "$ECJ" -source 8 -target 8 -proc:none -bootclasspath "$PL:$BT/core-lambda-stubs.jar" -d build/classes app/src/app/chessgamereview/MainActivity.java
"$BT/aapt2" compile --dir app/res -o build/res.zip
"$BT/aapt2" link -I "$PL" --manifest app/AndroidManifest.xml --min-sdk-version 29 --target-sdk-version 35 --version-code 10 --version-name 1.9 -A app/assets -o build/base.apk build/res.zip
"$BT/d8" --min-api 29 --lib "$PL" --output build/dex $(find build/classes -name '*.class')
(cd build/dex; zip -q -j ../base.apk classes.dex)
(cd app; zip -q -3 ../build/base.apk lib/arm64-v8a/libstockfish.so)
"$BT/zipalign" -f -p 4 build/base.apk build/aligned.apk
if [[ ! -f release-signing.jks ]]; then 
  umask 077
  python -c "import secrets; print(secrets.token_urlsafe(32))" > release-signing-password.txt
  keytool -genkeypair -keystore release-signing.jks -storepass:file release-signing-password.txt -keypass:file release-signing-password.txt -alias chessgamereview -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Chess Game Review Release'
fi
"$BT/apksigner" sign --ks release-signing.jks --ks-key-alias chessgamereview --ks-pass file:release-signing-password.txt --out Chess-Game-Review-1.9.apk build/aligned.apk
"$BT/apksigner" verify --verbose --print-certs Chess-Game-Review-1.9.apk
"$BT/aapt" dump badging Chess-Game-Review-1.9.apk | head -15
