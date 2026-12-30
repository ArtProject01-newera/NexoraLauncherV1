# Nexora Launcher v1.0.0

Nexora Launcher is a GPL-3.0 Android launcher for Minecraft: Java Edition, forked from [`Star1xr/ZalithLauncher2Plus`](https://github.com/Star1xr/ZalithLauncher2Plus) (derived from `MovTery/ZalithLauncher2` and `PojavLauncherTeam`).

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Version:** `v1.0.0`
- **Minimum Android:** API 26 (Android 8.0 Oreo) · `targetSdk 34` · `compileSdk 37`
- **Target ABIs:** `arm64-v8a` (recommended) and `armeabi-v7a`
- **License:** GNU General Public License v3.0 (GPL-3.0)

## Key Features (Phases 1–14)

- **Branding & Modern UI (Phases 1–3):** Nexora identity, Material 3 dark/light themes, Electric Cyan / Neon Purple / Emerald accents, responsive 5-tab navigation shell.
- **Account Security (Phase 4):** Microsoft OAuth flow, Android Keystore AES-256-GCM token vault, sanitized config exports, offline UUID validation.
- **Version Manager (Phase 5):** Vanilla, Fabric, Forge, NeoForge, OptiFine, HTTPS trusted-host allowlist, SHA-1 verify/repair, retryable downloads.
- **Java Runtime (Phase 6):** JRE 8/17/21/25 support, ABI/ELF inspector, MC↔Java matcher, TarSlip-hardened extractor.
- **Game Engine & Controls (Phases 7–8):** PojavLauncher/LWJGL/OpenGL ES/Vulkan renderers, touch & virtual joystick overlays, keyboard/mouse/gamepad support, atomic profile saves.
- **Game Management & File Manager (Phases 9 & 11):** Canonical `.minecraft/` directory layout (`mods/`, `resourcepacks/`, `shaderpacks/`, `screenshots/`, `saves/`, `config/`, `logs/`), ZipSlip/zip-bomb guard, SHA-1 world backup & non-destructive restore, confirmation-gated deletion, Android API 26–35 permissions & SAF `FolderProvider`.
- **Performance & Settings (Phases 10 & 12):** Device-clamped RAM limits (2048 MB ARMv7 cap), 4 presets (`Low End`, `Balanced`, `Performance`, `Custom`), JVM flag sanitizer, isolated `nexora_app_preferences`, Dark Mode & Light Mode.
- **Compatibility & Release (Phases 13–14):** Honest static ELF/ABI audit, `compatibility_check.sh` adb test script, automated GitHub Actions build & secret-only release signing pipeline.

## GitHub Actions Release Signing Secrets

**Never commit a release keystore or password to the repository.** Configure these repository secrets in GitHub Settings → Secrets and variables → Actions:

- `NEXORA_KEYSTORE_BASE64`: Base64-encoded `.jks` release keystore
- `NEXORA_KEYSTORE_PASSWORD`: Keystore password
- `NEXORA_KEY_ALIAS`: Signing key alias
- `NEXORA_KEY_PASSWORD`: Signing key password

## Known Issues (v1.0.0 Pre-Release Audit)

1. Duplicate `libopenal.so` in `jniLibs/` and `openal-soft-release.aar` (resolve before final Release APK packaging).
2. 16 KB page-size alignment (Android 15+): 9/43 `arm64-v8a` and 4/44 `armeabi-v7a` `.so` libraries aligned `>= 0x4000`.
3. `armeabi-v7a` lacks `jna-arm.zip` (falls back to `libjnidispatch.so`, 119.4 KB).
4. `arm64-v8a` lacks `libvirglrenderer_1.so` and `libepoxy_0.so` for VirGLRenderer.
5. `libMobileGlues.so` is not bundled (requires external plugin `com.fcl.plugin.mobileglues`).
6. `jni/stdio_is.c` sets `latestlog_fd = 0` on `open()` failure; Kotlin-level log redaction is enabled.

## Attribution & License

Derived from **ZalithLauncher2Plus** (Star1xr), **ZalithLauncher 2** (MovTery), and **PojavLauncher** (PojavLauncherTeam). Distributed under **GPL-3.0**. See `LICENSE_GPL3.txt`.
