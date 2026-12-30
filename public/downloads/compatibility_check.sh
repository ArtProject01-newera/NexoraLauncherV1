#!/usr/bin/env bash
# Nexora Launcher — Phase 13 On-Device Compatibility Test Helper
# Usage: ./compatibility_check.sh path/to/nexora-debug.apk
set -euo pipefail

APK="${1:-}"
PKG="com.nexora.launcher"

if [[ -z "$APK" || ! -f "$APK" ]]; then
  echo "Usage: $0 <path-to-nexora-apk>"
  exit 1
fi

echo "== 1. Detecting connected Android device =="
adb get-state
ABI="$(adb shell getprop ro.product.cpu.abi | tr -d '\r')"
ABIS="$(adb shell getprop ro.product.cpu.abilist | tr -d '\r')"
SDK="$(adb shell getprop ro.build.version.sdk | tr -d '\r')"
MODEL="$(adb shell getprop ro.product.model | tr -d '\r')"
PAGESIZE="$(adb shell getconf PAGE_SIZE 2>/dev/null | tr -d '\r' || echo unknown)"

echo "Model: $MODEL | API: $SDK | Primary ABI: $ABI | ABIs: $ABIS | Page Size: $PAGESIZE"

if [[ "$SDK" -lt 26 ]]; then
  echo "FAIL: Device API $SDK is below minSdk 26."
  exit 1
fi

echo "== 2. Installing APK =="
adb install -r "$APK"

echo "== 3. Clearing logcat & launching app =="
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 4

echo "== 4. Checking process & native linker errors =="
adb shell pidof "$PKG" || { echo "FAIL: Process not running after startup."; exit 1; }
adb logcat -d | grep -iE "UnsatisfiedLinkError|FATAL EXCEPTION|dlopen failed|alignment|libopenal|libjnidispatch" || echo "No obvious linker/crash errors captured during startup window."

echo "== Complete remaining manual tests (auth, download, JRE, LWJGL, renderer, game launch, touch, KB/mouse, crash recovery) =="
