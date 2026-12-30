# Nexora Launcher — Phase 9: Game Management

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## 1. Minecraft Java Directory Structure (Preserved & Validated)

Every game instance follows the canonical Minecraft Java layout enforced by `NexoraFileGuard.ensureMinecraftDirectoryLayout(gameDir)`:

```text
<gameDir>/
├── mods/                    # Fabric / Forge / NeoForge / Quilt .jar (toggle via .disabled)
├── resourcepacks/           # Resource pack .zip archives (pack.mcmeta)
├── shaderpacks/             # Iris / OptiFine shader .zip archives & .txt profiles
├── screenshots/             # In-game .png captures
├── saves/                   # Singleplayer worlds (level.dat, region/, data/, DIM-1/, DIM1/)
├── config/                  # Mod configuration files
├── logs/                    # latest.log & rotated gzip logs
├── crash-reports/           # Minecraft crash report text files
├── versions/                # Version JSON manifests & client JARs
├── libraries/               # Maven libraries & native LWJGL JARs
├── assets/                  # Object store & asset indexes
└── nexora_backups/
    └── worlds/              # Atomic SHA-1 verified world backup .zip archives
```

## 2. Phase 9 Feature Coverage

| Feature | Android / Kotlin Implementation | Safety Guarantee |
| --- | --- | --- |
| **Mod Manager** | `mods/` scanner (`.jar` / `.jar.disabled`) | Non-destructive enable/disable rename; confirmation-gated delete |
| **Resource Pack Manager** | `resourcepacks/` (`.zip` + `pack.mcmeta` check) | Validates archive before copying; confirmation-gated delete |
| **Shader Manager** | `shaderpacks/` (`.zip` + `shaders/` folder check) | Preserves companion `.txt` shader option profiles |
| **Screenshot Viewer** | `screenshots/` (`.png` metadata & preview) | Export via `FileProvider` or SAF; confirmation-gated delete |
| **World Management** | `saves/<world>/` (`level.dat` check) | Never touches `session.lock`; atomic backup/restore |
| **Game Directory** | `ensureMinecraftDirectoryLayout()` + `FolderProvider` | Canonical root confinement; isolated per-instance dirs |
| **Import ZIP** | `inspectZipStream()` + `extractZipSafely()` | Blocks ZipSlip (`../`), 20,000 entry cap, 2 GiB bomb cap |
| **Export Files** | `exportFileToSafUri()` + `createExportDocumentIntent()` | Filename sanitization & SAF `ACTION_CREATE_DOCUMENT` |
| **Backup Worlds** | `NexoraWorldBackupManager.createBackup()` | Atomic `.tmp` write, `session.lock` excluded, SHA-1 digest |
| **Restore Backups** | `NexoraWorldBackupManager.restoreBackup()` | SHA-1 verify, ZipSlip check, **pre-restore safety snapshot** & rollback |

## 3. Non-Destructive Deletion Policy

`NexoraFileGuard.deleteWithConfirmation(gameDir, target, confirmation)` refuses to delete any file or folder unless:

1. `target.canonicalFile` resides strictly inside `gameDir.canonicalFile` (cannot delete the game root or escape via symlinks/`..`).
2. `confirmation.targetCanonicalPath == target.canonicalFile.path`.
3. `confirmation.confirmedAtEpochMs > 0L`, proving the user explicitly confirmed the deletion in UI.

## 4. Android Storage Access Framework (SAF) & Scoped Storage

| Android Version | Storage Model | Nexora Strategy |
| --- | --- | --- |
| **Android 8.0–9 (API 26–28)** | Legacy external storage | Direct app dir + optional external storage |
| **Android 10 (API 29)** | Transitional (`requestLegacyExternalStorage`) | Direct access + SAF picker option |
| **Android 11–12 (API 30–32)** | Scoped Storage | Prefer `FolderProvider` + `ACTION_OPEN_DOCUMENT_TREE` / `ACTION_CREATE_DOCUMENT` unless `MANAGE_EXTERNAL_STORAGE` is granted |
| **Android 13–15 (API 33–35)** | Strict Scoped Storage | Zero broad permissions needed for import/export via `createImportDocumentIntent()` and `createExportDocumentIntent()`; `AndroidManifest.xml` already registers `FolderProvider` (`${packageName}.document.provider`) |

## 5. Honest Verification Status

- **Verified statically in this workspace:** Kotlin syntax/brace balance, canonical path confinement logic, ZipSlip/zip-bomb guard thresholds, SHA-1 digest computation, and interactive browser simulation of Minecraft Java folders, ZIP inspection, backup/restore, and confirmation-gated deletion.
- **Not executed in this container:** Gradle compilation, APK packaging, physical Android SAF pickers (`ACTION_OPEN_DOCUMENT_TREE` / `ACTION_CREATE_DOCUMENT`), and live Android `ContentResolver` stream tests require JDK, Android SDK/NDK, and an Android device.
