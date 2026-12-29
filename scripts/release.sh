#!/bin/sh
# Builds the app from scratch and signs it with the release key, which lives outside this repository.
# KEYSTORE is the .p12 file. Its password comes from KEYSTORE_PASS, or the macOS Keychain (service "loadout-signing").
set -eu
cd "$(dirname "$0")/.."
KEYSTORE="${KEYSTORE:-$HOME/.loadout-signing/loadout.p12}"
KEYSTORE_PASS="${KEYSTORE_PASS:-$(security find-generic-password -s loadout-signing -a keystore -w)}"
export KEYSTORE_PASS JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
CLEAN=1 ONLY_BUILD=1 TASKS=":playtracker:testDebugUnitTest :app:assembleRelease" sh scripts/android.sh
SIGNER=$(/bin/ls -d "${ANDROID_HOME:-$HOME/Library/Android/sdk}"/build-tools/*/apksigner | sort -V | tail -1)
mkdir -p dist
OUT="dist/loadout-$(node -p "require('./app.json').expo.version").apk"
"$SIGNER" sign --ks "$KEYSTORE" --ks-key-alias loadout --ks-pass env:KEYSTORE_PASS --out "$OUT" android/app/build/outputs/apk/release/app-release.apk
rm -f "$OUT.idsig"
"$SIGNER" verify --print-certs "$OUT" | grep -E 'DN|SHA-256'
(cd dist && shasum -a 256 "$(basename "$OUT")" | tee "$(basename "$OUT").sha256")
