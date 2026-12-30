# Nexora Launcher — Phase 13: Compatibility Testing Report

> **HONEST VERIFICATION NOTICE:** This container does **not** have a JDK, Android SDK/NDK, emulator, or physical Android device. **Zero runtime tests have been executed on real `armeabi-v7a` or `arm64-v8a` hardware.** Do **not** claim device compatibility is verified until tested on physical ARMv7 and ARM64 devices across Android API 26+.

- **Application ID:** `com.nexora.launcher` (internal namespace: `com.movtery.zalithlauncher`)
- **Base Repository:** `Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **Target ABIs:** `armeabi-v7a` (ELF32/ARM) & `arm64-v8a` (ELF64/AArch64)
- **Target OS:** Android API 26 (8.0 Oreo) through API 35 (Android 15) (`minSdk 26`, `targetSdk 34`, `compileSdk 37`)

---

## 1. Executive Summary Buckets

| Bucket | Count | Scope |
| --- | ---: | --- |
| **Passed (Static Audit Only)** | 6 | Config/code/manifest/ELF inspections that passed statically (does **not** confirm runtime) |
| **Failed / Static Blockers** | 3 | Concrete static gaps found directly in repo artifacts |
| **Not Tested (Runtime / Device)** | 12 | All 12 requested end-to-end tests on real `armeabi-v7a`, `arm64-v8a`, and API 26+ hardware |
| **Known Issues** | 9 | Documented upstream, ABI, 16 KB page-size, and Gradle toolchain risks |

---

## 2. Passed (Static Checks Only — NOT Runtime Verified)

1. **AndroidManifest & Gradle Identity:** `applicationId = "com.nexora.launcher"`, `minSdk = 26`, `targetSdk = 34`, `FolderProvider` (`${packageName}.document.provider`), and `FileProvider` (`${packageName}.provider`) are properly configured.
2. **Kotlin Phase 1–12 Syntax Balance:** All Nexora Kotlin files (`NexoraFileGuard.kt`, `NexoraWorldBackupManager.kt`, `NexoraStoragePermissions.kt`, `NexoraPerformanceConfig.kt`, `NexoraPreferences.kt`, `NexoraControlGuard.kt`, etc.) passed raw-string-aware brace/paren/bracket balance (`0/0/0`).
3. **Dual-ABI JRE Archives:** Both `arm64-v8a` and `armeabi-v7a` bundle JRE 8, 17, 21, and 25 archive definitions in `build.gradle.kts` (`arm-dual` split keeps `bin-arm.tar.xz` and `bin-arm64.tar.xz`).
4. **Core Native Library Parity:** Both ABIs contain core engine `.so` files (`libpojavexec`, `liblwjgl`, `libSDL3`, `libEGL_angle`, `libGLESv2_angle`, `libopenal`, `libng_gl4es`, `libgl4es_114`, `libOSMesa_*`, `libterracotta`).
5. **Control & File Guard Logic:** Canonical path confinement, ZipSlip/zip-bomb caps, atomic `.tmp` saves, confirmation-gated deletion tokens, and RAM ceiling clamping are verified statically.
6. **Dependency Inventory Audited:** All 6 Gradle modules, 70 version-catalog libraries, and 22 local JAR/AAR files are inventoried in `DEPENDENCY_REPORT.md`.

---

## 3. Failed / Static Blockers Found

1. **Duplicate `libopenal.so` (Both ABIs):** Exists in both `ZalithLauncher/src/main/jniLibs/` (4 KB aligned, ~15 MB) and `ZalithLauncher/libs/openal-soft-release.aar` (16 KB aligned, ~1.3–1.9 MB). `packaging.jniLibs.pickFirsts` only lists `**/libbytehook.so`, creating a merge conflict risk during Gradle packaging.
2. **Missing `jna-arm.zip` (`armeabi-v7a`):** `assets/runtimes/jna/` ships `jna-arm64.zip` (25 versions) only. On `armeabi-v7a`, versioned JNA extraction is skipped and falls back to `jniLibs/libjnidispatch.so` (119.4 KB).
3. **Missing VirGL Helper Libs (`arm64-v8a`):** `libvirglrenderer_1.so` and `libepoxy_0.so` are present on `armeabi-v7a` but missing from `arm64-v8a`, making VirGLRenderer incomplete on ARM64.

---

## 4. Not Tested (All 12 Required Runtime Tests)

| # | Test Area | `armeabi-v7a` | `arm64-v8a` | `API 26–35` | Why Not Tested Here |
| ---: | --- | :---: | :---: | :---: | --- |
| 1 | APK installation | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires Gradle APK build + physical device / `adb install` |
| 2 | App startup | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires Android runtime (Splash, Hilt, Room, Compose) |
| 3 | Account authentication | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires Microsoft OAuth flow & Android Keystore hardware |
| 4 | Minecraft version download | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires live Mojang/Fabric/Forge network download & disk I/O |
| 5 | Java runtime | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires extracting & invoking JRE 8/17/21/25 on target ABI |
| 6 | Native library loading | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires Android dynamic linker (`dlopen`) on real hardware |
| 7 | LWJGL initialization | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires JVM + `:LWJGL` JNI bridge execution |
| 8 | Renderer initialization | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires real GLES/Vulkan GPU driver context creation |
| 9 | Game launch | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires full `:game` process launching Minecraft |
| 10 | Touch controls | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires physical multi-touch display & `:LayerController` |
| 11 | Keyboard/mouse | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires USB/Bluetooth HID devices & Android IME |
| 12 | Crash recovery | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Requires induced crash & `ErrorActivity` log sanitization check |

---

## 5. Separate ABI Native Library & Dependency Audit

### `arm64-v8a` (ELF64 / AArch64)
- **Audited `.so` count:** 43 (9 are 16 KB aligned `>= 0x4000`, 34 are 4 KB-only `0x1000`).
- **ABI-exclusive libs:** `libvulkan_freedreno.so` (9.91 MB), `libVkLayer_khronos_timeline_semaphore.so` (209.9 KB).
- **JNA bundle:** `jna-arm64.zip` present (25 versions: 4.4.0–5.18.0).
- **Notable gap:** Missing `libvirglrenderer_1.so` and `libepoxy_0.so` for VirGLRenderer; `libMobileGlues.so` not bundled.

### `armeabi-v7a` (ELF32 / ARM)
- **Audited `.so` count:** 44 (4 are 16 KB aligned `>= 0x4000`, 40 are 4 KB-only `0x1000`).
- **ABI-exclusive libs:** NEON FFmpeg (`libavcodec_neon.so`, etc.), `libtwitchsdk.so` (5.0 KB), `libepoxy_0.so` (3.08 MB), `libvirglrenderer_1.so` (597.4 KB).
- **JNA bundle:** **Missing** `jna-arm.zip` (falls back to `jniLibs/libjnidispatch.so`, 119.4 KB).
- **Notable gap:** No Turnip Vulkan driver (`libvulkan_freedreno.so` is `arm64-v8a` only); hard 2048 MB heap ceiling enforced in Phase 10.

---

## 6. Known Issues

1. **Duplicate `libopenal.so`** in `jniLibs/` and `openal-soft-release.aar` (both ABIs).
2. **16 KB page-size alignment (Android 15+):** Only 9/43 (`arm64-v8a`) and 4/44 (`armeabi-v7a`) `.so` binaries are `>= 0x4000` aligned. `useLegacyPackaging = true` mitigates extraction for now, but uncompressed 16 KB devices need relinked binaries.
3. **ARMv7 missing `jna-arm.zip`.**
4. **ARM64 missing `libvirglrenderer_1.so` & `libepoxy_0.so`.**
5. **MobileGlues (`libMobileGlues.so`) not bundled** on either ABI (requires external plugin `com.fcl.plugin.mobileglues`).
6. **`jni/stdio_is.c` lines 97–101:** Sets `latestlog_fd = 0` (stdin) when `open()` fails and performs no token redaction in C.
7. **Unscanned Maven native `.so` artifacts:** `sqlcipher-android:4.16.0`, `bytehook:1.0.10`, and `mmkv:1.3.14` fetch additional `.so` files at Gradle sync time.
8. **Pre-release dependencies:** `material3 = 1.5.0-alpha20`, `haze = 2.0.0-alpha03`, `navigation3 = 1.1.4`, plus JitPack `BuildKeys:core:1.0.0`.
9. **Toolchain requirement:** `compileSdk = 37`, `AGP = 9.2.0`, `Gradle = 9.4.1`, `Kotlin = 2.4.0`, `NDK = 25.2.9519653`.
