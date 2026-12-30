# Nexora Launcher — Separate ABI APK Build Guide

- **Project:** Nexora Launcher
- **Package ID:** `com.nexora.launcher`
- **Version:** `1.0.0` (`versionCode: 100000`)
- **Universal APK:** **Disabled** (`isUniversalApk = false`)

## Target Separate Outputs

| Target | ABI | Display Name | Release Filename |
| --- | --- | --- | --- |
| APK 1 | `arm64-v8a` | `Nexora Launcher ARM64` | `Nexora-Launcher-arm64-v8a.apk` |
| APK 2 | `armeabi-v7a` | `Nexora Launcher ARMv7` | `Nexora-Launcher-armeabi-v7a.apk` |

## Current Build Status (Honest Report)

- **ARM64 APK (`Nexora-Launcher-arm64-v8a.apk`):** **Not built yet** — this workspace currently contains only the Vite/React web workbench (no `gradlew`, `settings.gradle.kts`, `ZalithLauncher/build.gradle.kts`, Android SDK/NDK, or `.so` native libraries).
- **ARMv7 APK (`Nexora-Launcher-armeabi-v7a.apk`):** **Not built yet** — same reason. Per policy, zero fake/empty APKs are generated.

## Files Prepared for Real Android Build

1. `.github/workflows/android-apk.yml` — Automated GitHub Actions workflow building:
   - Debug ARM64 (`nexora-debug-arm64-v8a`)
   - Debug ARMv7 (`nexora-debug-armeabi-v7a`)
   - Release ARM64 (`nexora-release-arm64-v8a`)
   - Release ARMv7 (`nexora-release-armeabi-v7a`)
   - Separate artifact upload + `compare-abi-parity` job proving the two APKs differ in SHA-256 and native ABI directories.
2. `public/downloads/nexora_abi_splits.gradle.kts` — Drop-in Android Gradle `splits { abi { ... } }` config with `isUniversalApk = false`, separate `versionCodeOffset`, per-ABI display name placeholder, and exact output filenames.
3. `public/downloads/verify_abi_apks.sh` — Verification script checking ZIP integrity, `lib/<abi>/*.so` exclusivity, zero cross-ABI leakage, `AndroidManifest.xml`, package ID `com.nexora.launcher`, APK size (`>= 10 MiB`), `aapt2` badging, and `apksigner verify`.

## Steps to Produce Both Real APKs

1. Import upstream `https://github.com/Star1xr/ZalithLauncher2Plus` using `public/downloads/migrate_zalith_upstream.sh`.
2. Merge `public/downloads/nexora_abi_splits.gradle.kts` into `ZalithLauncher/build.gradle.kts`.
3. Configure GitHub Repository Secrets (never commit keystores or passwords):
   - `NEXORA_KEYSTORE_BASE64`
   - `NEXORA_KEYSTORE_PASSWORD`
   - `NEXORA_KEY_ALIAS`
   - `NEXORA_KEY_PASSWORD`
4. Push to GitHub and trigger **Actions → Nexora Launcher Separate ABI APK Build (ARM64 & ARMv7)**.
5. Verify both outputs pass `verify_abi_apks.sh` before publishing.
