# Nexora Launcher — Phase 1 Change Log

- **Upstream Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus`
- **Base Commit:** `7d7578c5542f65751af4f50963fd74aaa6c5bf1c` (2026-08-14 04:51:14 +0300)
- **Upstream License:** GPL-3.0 (preserved verbatim in `LICENSE` and source file headers)
- **Fork Identity:** `Nexora Launcher` (`com.nexora.launcher` v1.0.0, versionCode `100000`)
- **Developer:** Nexora Team

## Summary of Modifications (5 files)

| File | Change | Rationale |
|---|---|---|
| `settings.gradle.kts` | `rootProject.name = "NexoraLauncher"` | Updates Gradle project name while preserving all 6 modules (`:ZalithLauncher`, `:LWJGL`, `:LayerController`, `:ColorPicker`, `:Terracotta`, `:InputMap`). |
| `ZalithLauncher/gradle.properties` | Updated `launcher_name=NexoraLauncher`, `launcher_app_name=Nexora Launcher`, `launcher_short_name=Nexora`, `launcher_version_code=100000`, `launcher_version_name=1.0.0`, `url_home` | Feeds `BuildKeys` (`LAUNCHER_NAME`, `LAUNCHER_IDENTIFIER`, `LAUNCHER_SHORT_NAME`) and `AndroidManifest.xml` `${launcher_name}` placeholder cleanly without touching Kotlin business logic. |
| `ZalithLauncher/build.gradle.kts` | Set `applicationId = "com.nexora.launcher"`, removed `.v2` suffix, gated `.debug` suffix behind `-Pnexora_debug_suffix`, added `arm-dual` default ABI filter (`armeabi-v7a`, `arm64-v8a`), updated `JREAssetsCleanup` and output APK naming | Keeps internal `namespace = "com.movtery.zalithlauncher"` intact to protect all **24 JNI symbol/FindClass bindings** and cross-module imports. |
| `ZalithLauncher/src/main/java/com/movtery/zalithlauncher/ui/screens/content/elements/AboutDialog.kt` | Replaced `BuildKeys.LAUNCHER_NAME` argument with literal `"Zalith Launcher 2+"` in Star1xr credit | Prevents misleading attribution showing Star1xr as author of Nexora Launcher. |
| `ZalithLauncher/src/main/java/com/movtery/zalithlauncher/ui/screens/content/settings/AboutInfoScreen.kt` | Replaced `BuildKeys.LAUNCHER_NAME` argument with `"Zalith Launcher 2"` and `"Zalith Launcher 2+"` | Keeps upstream attribution accurate across all 17 localized `strings.xml` files. |

## Intentionally Preserved (Unmodified)

- **Internal Namespace:** `com.movtery.zalithlauncher` (protects `24` JNI bindings in `ZalithLauncher/src/main/jni/`).
- **AndroidManifest.xml:** Already uses `${launcher_name}` and `${packageName}` placeholders for `FolderProvider` and `FileProvider`; component class names resolve against `namespace`.
- **Core Minecraft Engine & Modules:** All 6 Gradle modules, PojavLauncher-derived JNI bridges (`Android.mk`, `Application.mk`), LWJGL 3.3.6 module, JRE 8/17/21/25 assets, and Terracotta VPN multiplayer module are untouched.
- **License & Copyright:** `LICENSE` (GPL-3.0) and original MovTery / Star1xr copyright headers remain intact.

## Important Security & Build Findings

1. **Committed Debug Keystore Passwords:** Upstream `ZalithLauncher/gradle.properties` commits `default_store_password` and `default_key_password` for `zalith_launcher_debug.jks`. Replace with environment variables or CI secrets before any public release.
2. **Duplicate `libopenal.so`:** Exists in both `ZalithLauncher/src/main/jniLibs/` (~15.9 MB arm64 / ~15.3 MB armv7, links `libOpenSLES.so`, 4KB-aligned) and `ZalithLauncher/libs/openal-soft-release.aar` (~1.98 MB arm64 / ~1.37 MB armv7, 16KB-aligned). Verify merge behavior during `assembleDebug`.
3. **Environment Limitation:** This Phase 1 audit was produced in a Linux workspace without JDK, Gradle runtime, or Android SDK/NDK. Gradle Sync, Kotlin compilation, resource processing, `assembleDebug`, and on-device ARMv7/ARM64 runtime tests are **NOT yet executed**.
