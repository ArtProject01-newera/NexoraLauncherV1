#!/usr/bin/env bash
# Nexora Launcher — Safe Migration Helper from Star1xr/ZalithLauncher2Plus
# Run this locally on a machine with git (do NOT commit release keystores!).
# Usage: ./migrate_zalith_upstream.sh <target-android-branch-dir>
set -euo pipefail

UPSTREAM_URL="https://github.com/Star1xr/ZalithLauncher2Plus.git"
DEST="${1:-./nexora-android-fork}"
NEXORA_SRC="$(pwd)"

if [[ -e "$DEST" ]]; then
  echo "ERROR: Target directory '$DEST' already exists. Aborting to avoid overwriting files."
  exit 1
fi

echo "== 1. Cloning upstream Star1xr/ZalithLauncher2Plus =="
git clone --recurse-submodules "$UPSTREAM_URL" "$DEST"

echo "== 2. Verifying required Android/Gradle files & GPL-3.0 license =="
for req in settings.gradle.kts build.gradle.kts gradlew gradle/libs.versions.toml LICENSE ZalithLauncher LWJGL LayerController ColorPicker Terracotta InputMap; do
  if [[ ! -e "$DEST/$req" ]]; then
    echo "MISSING: $req"
    exit 1
  fi
  echo "OK: $req"
done

echo "== 3. Checking Nexora standalone Kotlin helpers to integrate =="
mkdir -p "$DEST/nexora_phase_imports"
cp "$NEXORA_SRC"/public/downloads/Nexora*.kt "$DEST/nexora_phase_imports/"
cp "$NEXORA_SRC"/public/downloads/REPOSITORY_STRUCTURE_AUDIT.md "$DEST/"
cp "$NEXORA_SRC"/public/downloads/NEXORA_COMPATIBILITY_REPORT.md "$DEST/" 2>/dev/null || true
cp "$NEXORA_SRC"/public/downloads/compatibility_check.sh "$DEST/" 2>/dev/null || true

echo "== 4. Security check: remind to scrub hardcoded secrets & keystores =="
echo "REMINDER: Remove any default passwords in ZalithLauncher/gradle.properties and"
echo "configure NEXORA_KEYSTORE_BASE64 / NEXORA_KEYSTORE_PASSWORD / NEXORA_KEY_ALIAS /"
echo "NEXORA_KEY_PASSWORD in GitHub Secrets before creating .github/workflows/android-apk.yml."
echo
echo "Done! Inspect '$DEST/nexora_phase_imports/' and merge each class into its matching"
echo "package under '$DEST/ZalithLauncher/src/main/java/com/movtery/zalithlauncher/'."
echo "Keep '$DEST/LICENSE' (GPL-3.0) and original upstream attribution intact."
