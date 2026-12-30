# Nexora Launcher — Phase 11: File Manager

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## 1. File Manager Scope (All 10 Capabilities)

| Capability | Canonical Path | Safety Controls |
| --- | --- | --- |
| **Minecraft Directory** | `<gameDir>/` | Canonical path confinement; isolated per-instance dirs |
| **Game Files** | `options.txt`, `servers.dat`, `config/`, `logs/`, `crash-reports/`, `versions/`, `libraries/`, `assets/` | Safe UTF-8 preview (256 KiB cap); protected core files (`level.dat`, `session.lock`, `launcher_accounts.json`) |
| **Mods** | `mods/` | `.jar` / `.jar.disabled` non-destructive toggle |
| **Resource Packs** | `resourcepacks/` | `.zip` + `pack.mcmeta` verification |
| **Shader Packs** | `shaderpacks/` | `.zip` + `shaders/` check; preserves `.txt` configs |
| **Screenshots** | `screenshots/` | PNG gallery metadata, export via `FileProvider` / SAF |
| **Worlds** | `saves/<world>/` | Requires typed folder name before deletion |
| **Backup** | `nexora_backups/worlds/` | Atomic `.tmp → .zip`, excludes `session.lock`, SHA-1 digest |
| **Restore** | `saves/<world>/` | SHA-1 verification, ZipSlip guard, automatic `pre-restore` snapshot |
| **Import / Export** | SAF / `FolderProvider` | Bounded ZIP inspection (20k entries / 2 GiB cap) & sanitized export names |

## 2. Android Storage Permissions Strategy

Handled by `NexoraStoragePermissions.resolvePermissionPlan(sdkInt)`:

| Android Version | Strategy | Permissions |
| --- | --- | --- |
| **Android 8–9 (API 26–28)** | `LEGACY_RUNTIME` | `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` |
| **Android 10 (API 29)** | `TRANSITIONAL_SCOPED` | Legacy flags + app-private dir + SAF fallback |
| **Android 11–12 (API 30–32)** | `SCOPED_SAF_OR_ALL_FILES` | Prefer SAF / `FolderProvider`; `MANAGE_EXTERNAL_STORAGE` only for shared external `.minecraft` |
| **Android 13–15 (API 33–35)** | `STRICT_SCOPED_SAF` | Zero broad permissions for SAF import/export; `READ_MEDIA_IMAGES` only when exporting screenshots to shared gallery |

## 3. File Security & Confirmation Rules

- **Strict confinement:** Every read, rename, extract, export, and delete verifies `target.canonicalFile` stays inside `gameDir.canonicalFile`.
- **Protected files:** `level.dat`, `level.dat_old`, `session.lock`, and `launcher_accounts.json` cannot be renamed or edited recklessly.
- **No silent deletion:** All deletions require a matching `NexoraFileGuard.DeletionConfirmation` token issued after explicit user confirmation in UI (plus typed folder name for directories/worlds).
- **Bounded text preview:** `readSafeTextPreview()` caps reads at `256 KiB` so large logs cannot trigger `OutOfMemoryError`.

## 4. Honest Verification Status

- **Verified statically in this container:** Kotlin brace/paren/bracket balance (`0/0/0`), API 26–35 permission branching, path confinement, and interactive browser file manager simulation.
- **Not executed in this container:** Gradle APK builds, live Android runtime permission dialogs, `ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION`, and real device `FolderProvider` tests require JDK, Android SDK, and an Android device.
