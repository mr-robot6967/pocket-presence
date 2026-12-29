#!/bin/sh
# Builds the app and, when a phone or emulator is connected, installs and opens it.
#   sh scripts/android.sh          CLEAN=1 remakes the native project first (after app.json or module changes)
set -eu
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}" ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}" EXPO_NO_TELEMETRY=1
pick() { if [ -d "$ANDROID_HOME/$1/$2" ]; then echo "$2"; else /bin/ls "$ANDROID_HOME/$1" | sort -V | tail -1; fi; }
if [ -n "${CLEAN:-}" ] || [ ! -d android ]; then pnpm exec expo prebuild --platform android --clean --no-install; fi
NDK=$(pick ndk 27.1.12297006) TOOLS=$(pick build-tools 37.0.0)
(cd android && ./gradlew ${TASKS:-:app:assembleRelease} --no-daemon --max-workers=4 --console=plain ${QUIET--q} -Pkotlin.compiler.execution.strategy=in-process -Pandroid.builder.sdkDownload=false -PndkVersion="$NDK" -PbuildToolsVersion="$TOOLS" -PreactNativeArchitectures=arm64-v8a)
APK=android/app/build/outputs/apk/release/app-release.apk
ls -l "$APK"
if [ -z "${ONLY_BUILD:-}" ] && adb get-state >/dev/null 2>&1; then adb install -r "$APK" && adb shell am start -n in.mrrobot.loadout/.MainActivity; fi
