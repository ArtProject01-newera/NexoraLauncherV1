#!/usr/bin/env bash
# Nexora Launcher — Separate ABI APK Verification Script
# Validates:
#   1. ZIP archive integrity & contents
#   2. AndroidManifest.xml presence & exact Package ID (aapt2)
#   3. Native libraries (.so) count, sample list & ABI exclusivity (no cross-ABI leakage)
#   4. APK signature (apksigner)
#   5. SHA-256 digest & file size (size alone is NOT treated as proof of validity)
#   6. Distinct ABI & SHA-256 comparison between ARM64 and ARMv7 APKs
set -euo pipefail

MODE="${1:-}"

find_sdk_tool() {
  local tool="$1"
  if command -v "$tool" >/dev/null 2>&1; then
    command -v "$tool"
    return 0
  fi
  local sdk_root="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
  if [[ -n "$sdk_root" && -d "$sdk_root/build-tools" ]]; then
    local found
    found=$(find "$sdk_root/build-tools" -type f -name "$tool" 2>/dev/null | sort -V | tail -n 1 || true)
    if [[ -n "$found" ]]; then
      echo "$found"
      return 0
    fi
  fi
  return 1
}

check_single() {
  local apk="$1"
  local expected_abi="$2"
  local forbidden_abi="$3"
  local expected_pkg="${4:-com.nexora.launcher}"

  echo "=== Verifying: $apk (expected ABI: $expected_abi, expected pkg: $expected_pkg) ==="

  if [[ ! -f "$apk" ]]; then
    echo "ERROR: APK file not found: $apk"
    exit 1
  fi

  local size_bytes
  size_bytes=$(stat -c%s "$apk" 2>/dev/null || wc -c < "$apk")
  echo "APK size: $size_bytes bytes"
  if [[ "$size_bytes" -lt 1048576 ]]; then
    echo "ERROR: APK is empty/stub (< 1 MiB)."
    exit 1
  fi

  echo "Checking ZIP archive integrity..."
  unzip -tq "$apk"

  local zip_list
  zip_list=$(unzip -Z1 "$apk")

  echo "Checking AndroidManifest.xml & classes.dex presence..."
  if ! grep -qx 'AndroidManifest.xml' <<< "$zip_list"; then
    echo "ERROR: AndroidManifest.xml missing from APK."
    exit 1
  fi
  if ! grep -qE '^classes[0-9]*\.dex$' <<< "$zip_list"; then
    echo "ERROR: No classes*.dex bytecode found inside APK."
    exit 1
  fi

  echo "Checking native library ABI exclusivity..."
  local expected_so_count forbidden_so_count x86_so_count
  expected_so_count=$(grep -cE "^lib/${expected_abi}/.*\.so$" <<< "$zip_list" || true)
  forbidden_so_count=$(grep -cE "^lib/${forbidden_abi}/.*\.so$" <<< "$zip_list" || true)
  x86_so_count=$(grep -cE "^lib/(x86|x86_64)/.*\.so$" <<< "$zip_list" || true)
  echo "  lib/${expected_abi}/*.so  : $expected_so_count"
  echo "  lib/${forbidden_abi}/*.so : $forbidden_so_count"
  echo "  lib/x86*/*.so             : $x86_so_count"

  if [[ "$expected_so_count" -eq 0 ]]; then
    echo "ERROR: No native libraries found for expected ABI: $expected_abi"
    exit 1
  fi
  if [[ "$forbidden_so_count" -gt 0 ]]; then
    echo "ERROR: Cross-ABI contamination! Found $forbidden_so_count .so files for $forbidden_abi inside $expected_abi APK."
    grep -E "^lib/${forbidden_abi}/.*\.so$" <<< "$zip_list" | head -n 20
    exit 1
  fi
  if [[ "$x86_so_count" -gt 0 ]]; then
    echo "ERROR: Unexpected x86/x86_64 native libraries found in ARM APK."
    exit 1
  fi

  echo "Sample native libs (${expected_abi}):"
  grep -E "^lib/${expected_abi}/.*\.so$" <<< "$zip_list" | sort | head -n 12 | sed 's/^/  - /'

  local aapt2_bin
  if aapt2_bin=$(find_sdk_tool aapt2); then
    echo "Checking AndroidManifest & Package ID via $aapt2_bin..."
    local badging
    badging=$("$aapt2_bin" dump badging "$apk")
    echo "$badging" | head -n 6
    if ! grep -q "package: name='${expected_pkg}'" <<< "$badging"; then
      echo "ERROR: Package ID mismatch! Expected '${expected_pkg}'."
      echo "$badging" | grep '^package:' || true
      exit 1
    fi
    if ! grep -q "native-code:.*'${expected_abi}'" <<< "$badging"; then
      echo "ERROR: aapt2 native-code does not declare '${expected_abi}'."
      exit 1
    fi
  else
    echo "WARN: aapt2 not found in PATH or ANDROID_HOME/build-tools."
  fi

  local apksigner_bin
  if apksigner_bin=$(find_sdk_tool apksigner); then
    echo "Verifying APK signature via $apksigner_bin..."
    "$apksigner_bin" verify --print-certs "$apk"
  else
    echo "WARN: apksigner not found in PATH or ANDROID_HOME/build-tools."
  fi

  echo "SHA-256:"
  sha256sum "$apk"
  echo "PASS: $apk verified exclusively for $expected_abi ($expected_so_count native .so files, pkg=$expected_pkg)."
}

compare_pair() {
  local arm64_apk="$1"
  local armv7_apk="$2"

  echo "=== Comparing ARM64 vs ARMv7 APKs ==="
  local hash64 hash32
  hash64=$(sha256sum "$arm64_apk" | awk '{print $1}')
  hash32=$(sha256sum "$armv7_apk" | awk '{print $1}')

  if [[ "$hash64" == "$hash32" ]]; then
    echo "ERROR: ARM64 and ARMv7 APKs have identical SHA-256 hashes!"
    exit 1
  fi

  local libs64 libs32
  libs64=$(unzip -Z1 "$arm64_apk" | grep -E '^lib/[^/]+/.*\.so$' | cut -d/ -f2 | sort -u | tr '\n' ',')
  libs32=$(unzip -Z1 "$armv7_apk" | grep -E '^lib/[^/]+/.*\.so$' | cut -d/ -f2 | sort -u | tr '\n' ',')

  echo "ARM64 ABI dirs: $libs64 (sha256: ${hash64:0:16}...)"
  echo "ARMv7 ABI dirs: $libs32 (sha256: ${hash32:0:16}...)"

  if [[ "$libs64" == "$libs32" ]]; then
    echo "ERROR: Both APKs contain identical native ABI directory sets!"
    exit 1
  fi
  echo "PASS: ARM64 and ARMv7 APKs are genuinely distinct architectures."
}

case "$MODE" in
  single)
    check_single "$2" "$3" "$4" "${5:-com.nexora.launcher}"
    ;;
  compare)
    compare_pair "$2" "$3"
    ;;
  *)
    echo "Usage:"
    echo "  $0 single <apk_path> <expected_abi> <forbidden_abi> [package_id]"
    echo "  $0 compare <arm64_apk> <armv7_apk>"
    exit 2
    ;;
esac
