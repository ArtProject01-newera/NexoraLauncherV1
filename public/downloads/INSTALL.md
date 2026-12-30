# Nexora Launcher — Installation & Build Guide (Phase 1)

## Prerequisites

- **JDK:** JDK 17 (Temurin recommended; used by upstream `.github/workflows/build_debug.yml`)
  - Note: `:LWJGL` uses Gradle Java Toolchain 8 (`foojay-resolver-convention:0.8.0` auto-provisions it if internet access is available).
- **Gradle Wrapper:** Gradle `9.4.1` (bundled in `./gradlew`)
- **Android Gradle Plugin:** `9.2.0`
- **Kotlin:** `2.4.0`
- **Android SDK:** `compileSdk 37`, `targetSdk 34`, `minSdk 26`
- **Android NDK:** `25.2.9519653` (required for `src/main/jni/Android.mk` via `ndkBuild`)

## Option A: Apply Phase 1 Patch to Upstream Clone

```bash
git clone https://github.com/Star1xr/ZalithLauncher2Plus.git nexora-launcher
cd nexora-launcher
git checkout 7d7578c5542f65751af4f50963fd74aaa6c5bf1c
git apply /path/to/nexora-phase1.patch
```

## Option B: Open in Android Studio

1. Open the patched `nexora-launcher` directory in Android Studio (AGP 9.2.0-compatible release).
2. Ensure **SDK Platform 37** and **NDK 25.2.9519653** are installed via SDK Manager.
3. Let Gradle Sync resolve `gradle/libs.versions.toml` and `https://jitpack.io` (`com.github.MovTery.BuildKeys:core:1.0.0`).
4. Build Debug APK:

```bash
# Default dual-ARM APK (armeabi-v7a + arm64-v8a) -> package com.nexora.launcher
./gradlew :ZalithLauncher:assembleDebug

# Single-ABI ARM64 split
./gradlew :ZalithLauncher:assembleDebug -Darch=arm64

# Single-ABI ARMv7 split
./gradlew :ZalithLauncher:assembleDebug -Darch=arm

# Optional side-by-side debug install (com.nexora.launcher.debug)
./gradlew :ZalithLauncher:assembleDebug -Pnexora_debug_suffix=.debug
```

## Option C: Build via GitHub Actions

Copy `nexora_debug_arm.yml` to `.github/workflows/nexora_debug_arm.yml` in your fork and trigger **Build Nexora Debug APK (ARM)** via `workflow_dispatch`.

## Output APK Locations

- `ZalithLauncher/build/outputs/apk/debug/NexoraLauncher-Debug-1.0.0-arm-dual.apk`
- `ZalithLauncher/build/outputs/apk/debug/NexoraLauncher-Debug-1.0.0-arm64-v8a.apk`
- `ZalithLauncher/build/outputs/apk/debug/NexoraLauncher-Debug-1.0.0-armeabi-v7a.apk`

## Verification Status

> **Unverified in Phase 1 workspace:** JDK, Gradle, Android SDK, and NDK `25.2.9519653` are not installed in the audit container. Do **not** claim ARMv7 or ARM64 runtime compatibility until `assembleDebug` succeeds and the resulting APKs are tested on physical devices or matching emulators.
