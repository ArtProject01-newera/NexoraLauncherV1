# Nexora Launcher — Phase 5: Version Manager Documentation

- **Application ID:** `com.nexora.launcher`
- **Version:** `1.0.0` (versionCode `100000`)
- **Base Repository:** `Star1xr/ZalithLauncher2Plus` (GPL-3.0)

## Supported ModLoaders & Official Metadata Sources

| Loader / Source | Upstream Endpoint | Verified File |
| --- | --- | --- |
| **Vanilla (Mojang)** | `https://piston-meta.mojang.com/mc/game/version_manifest_v2.json` | `MinecraftVersions.kt`, `UrlManager.kt` |
| **Assets & Libraries** | `https://resources.download.minecraft.net/` & `https://libraries.minecraft.net/` | `BaseMinecraftDownloader.kt` |
| **Fabric** | `https://meta.fabricmc.net/v2` | `FabricVersions.kt` |
| **Forge** | `https://files.minecraftforge.net/maven/net/minecraftforge/forge` | `ForgeVersions.kt` |
| **NeoForge** | `https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge` | `NeoForgeVersions.kt` |
| **OptiFine** | Official OptiFine resolver with mirror fallback (`OFFICIAL_FIRST`) | `OptiFineVersions.kt`, `Download.OptiFine.kt` |

## Phase 5 Enhancements

1. **Trusted HTTPS Host Allowlist (`NexoraDownloadTrust.kt` + `DownloadTask.kt`):**
   - Rejects non-HTTPS (`http://`), IP literals, loopback, and untrusted hosts before calling `downloadFromMirrorList(...)`.
   - Fails fast with `SecurityException` if no trusted HTTPS URL remains.
2. **Official Metadata Refresh (`VersionsManageScreen.kt`):**
   - Adds **Update Metadata** action calling `MinecraftVersions.refreshVersions(force = true)` against Mojang's official `version_manifest_v2.json`.
   - Displays real version count or connection error message (never fabricates version lists).
3. **SHA-1 / JSON / ZIP Integrity Check & Repair (`NexoraDownloadTrust.kt` + `VersionsManageScreen.kt`):**
   - Validates installed `<version>.json` (`GameManifest`), client JAR (`compareSHA1` or `checkZip`, supporting `inheritsFrom`), asset index SHA-1, and missing library artifacts.
   - Displays exact report dialog and launches upstream `MinecraftDownloader` in `DownloadMode.VERIFY_AND_REPAIR` with live progress, speed, retry, and cancellation via `TaskSystem`.
   - Main-thread-safe completion/error callbacks via `Handler(Looper.getMainLooper()).post`.
4. **One-Tap Download Retry (`DownloadGameScreen.kt`):**
   - Stores `lastInstallInfo` in `GameDownloadViewModel` and adds a **Retry Download** button to `GameInstallOperation.Error`.
   - Preserves upstream `cancelInstall()`, background minimize/restore (`InstallerRestoreRegistry`), and automatic failed-file retry inside `MinecraftDownloader.kt`.

## Verification Status (Honest Reporting)

- **Static checks passed in container:** String-aware brace/parenthesis balance across all 4 Kotlin files (`0/0`), EN/ID XML well-formedness (`101` total `nexora_*` keys), drawable existence, and `git diff --check`.
- **Not run in container:** Gradle Sync, Kotlin compilation, `assembleDebug`, live manifest download, and ARMv7/ARM64 game execution require JDK, Android SDK/NDK, and a real Android device/emulator.
