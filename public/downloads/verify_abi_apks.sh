#!/usr/bin/env bash
# Nexora Launcher — Separate ABI APK Verification Script
# Validates:
#   1. ZIP archive integrity & contents
#   2. Native library ABI exclusivity (no cross-ABI .so contamination)
#   3. AndroidManifest & Package ID (com.nexora.launcher)
#   4. APK file size (> 10 MiB guard against empty/stub APKs)
#   5. Distinct SHA-256 hashes & native libs between ARM64 and ARMv7 APKs
set -euo pipefail

MODE="${1:-}"

check_single() {
  local apk="$1"
  local expected_abi="$2"
  local forbidden_abi="$3"
  local expected_pkg="${4:-com.nexora.launcher}"

  echo "=== Verifying: $apk (expected ABI: $expected_abi) ==="

  if [[ ! -f "$apk" ]]; then
    echo "ERROR: APK file not found: $apk"
    exit 1
  fi

  local size_bytes
  size_bytes=$(stat -c%s "$apk" 2>/dev/null || wc -c < "$apk")
  echo "APK size: $size_bytes bytes"
  if [[ "$size_bytes" -lt 10485760 ]]; then
    echo "ERROR: APK is suspiciously small (< 10 MiB). Refusing empty/stub APK."
    exit 1
  fi

  echo "Checking ZIP archive integrity..."
  unzip -tq "$apk"

  local zip_list
  zip_list=$(unzip -Z1 "$apk")

  echo "Checking AndroidManifest.xml presence..."
  if ! grep -qx 'AndroidManifest.xml' <<< "$zip_list"; then
    echo "ERROR: AndroidManifest.xml missing from APK."
    exit 1
  fi

  echo "Checking native library ABI exclusivity..."
  local expected_so_count forbidden_so_count
  expected_so_count=$(grep -cE "^lib/${expected_abi}/.*\.so$" <<< "$zip_list" || true)
  forbidden_so_count=$(grep -cE "^lib/${forbidden_abi}/.*\.so$" <<< "$zip_list" || true)
  echo "  lib/${expected_abi}/*.so  : $expected_so_count"
  echo "  lib/${forbidden_abi}/*.so : $forbidden_so_count"

  if [[ "$expected_so_count" -eq 0 ]]; then
    echo "ERROR: No native libraries found for expected ABI: $expected_abi"
    exit 1
  fi
  if [[ "$forbidden_so_count" -gt 0 ]]; then
    echo "ERROR: Cross-ABI contamination detected! Found $forbidden_so_count .so files for $forbidden_abi inside $expected_abi APK."
    grep -E "^lib/${forbidden_abi}/.*\.so$" <<< "$zip_list" | head -n 20
    exit 1
  fi

  if grep -qE '^lib/(x86|x86_64)/.*\.so$' <<< "$zip_list"; then
    echo "ERROR: Unexpected x86/x86_64 native libraries found in ARM APK."
    exit 1
  fi

  if command -v aapt2 >/dev/null 2>&1; then
    echo "Checking package ID & manifest via aapt2..."
    local badging
    badging=$(aapt2 dump badging "$apk")
    echo "$badging" | head -n 5
    if ! grep -q "package: name='${expected_pkg}'" <<< "$badging"; then
      echo "ERROR: Package ID mismatch (expected '$expected_pkg')."
      exit 1
    fi
    if ! grep -q "native-code:.*'${expected_abi}'" <<< "$badging"; then
      echo "ERROR: aapt2 native-code does not declare '${expected_abi}'."
      exit 1
    fi
  else
    echo "NOTE: aapt2 not installed; skipped manifest dump (install Android Build-Tools to enable)."
  fi

  if command -v apksigner >/dev/null 2>&1; then
    echo "Verifying APK signature..."
    apksigner verify --print-certs "$apk"
  else
    echo "NOTE: apksigner not installed; skipped signature verification."
  fi

  echo "SHA-256:"
  sha256sum "$apk"
  echo "PASS: $apk verified for $expected_abi only."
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
    echo "ERROR: Both APKs contain the same native ABI directory set!"
    exit 1
  fi
  echo "PASS: Both APKs are genuinely distinct architectures."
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
