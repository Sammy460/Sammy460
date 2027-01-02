#!/bin/bash
# Baut die signierte APK. Aufruf: ./build.sh <Schlüsseldatei> <Ausgabe.apk>
# Braucht (Ubuntu): aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk-17-jdk-headless
# Das Schlüssel-Passwort steht in der Variable KEY_PASS. Schlüssel nicht einchecken.
set -euo pipefail
cd "$(dirname "$0")"
KEY=$(realpath "$1"); OUT=$(realpath -m "$2"); : "${KEY_PASS:?}"; export KEY_PASS
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/classes"
# Optional: DEFAULT_PIN=1234 füllt das PIN-Feld vor. Solche APKs nicht einchecken.
cp -r res "$T/res"
sed -i "s#\(name=\"default_pin\">\)#\1${DEFAULT_PIN:-}#" "$T/res/values/strings.xml"
/usr/lib/jvm/java-17-openjdk-amd64/bin/javac -encoding UTF-8 -source 7 -target 7 -Xlint:-options -bootclasspath "$JAR" -d "$T/classes" $(find src -name '*.java')
dalvik-exchange --dex --output="$T/classes.dex" "$T/classes"
aapt package -f -M AndroidManifest.xml -S "$T/res" -I "$JAR" -F "$T/app.apk"
(cd "$T" && aapt add app.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/app.apk" "$T/aligned.apk"
apksigner sign --v4-signing-enabled false --ks "$KEY" --ks-pass env:KEY_PASS --out "$OUT" "$T/aligned.apk"
apksigner verify --min-sdk-version 21 "$OUT"
