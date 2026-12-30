# Changelog — Nexora Launcher v1.0.0

All notable milestones prepared across Phases 1–14 for the initial `v1.0.0` release candidate.

## [1.0.0] — 2026-12-30 (Release Candidate — Pending On-Device Verification)

### Added
- **Phase 1 — Foundation:** Fork identity `com.nexora.launcher`, Gradle/manifest audit, dependency & ELF compatibility reports.
- **Phase 2 — Branding:** Adaptive launcher icon, monochrome icon, Deep Dark Material 3 theme, animated SplashScreen, About dialog.
- **Phase 3 — Main UI:** Responsive phone/tablet dashboard and 5-tab navigation shell.
- **Phase 4 — Account System:** `SecureTokenVault.kt` (Android Keystore AES-256-GCM), sanitized settings export, logout confirmation, offline UUID validation.
- **Phase 5 — Version Manager:** `NexoraDownloadTrust.kt` HTTPS allowlist, SHA-1 integrity verify/repair, retryable downloads.
- **Phase 6 — Java Runtime:** `NexoraRuntimeManager.kt` ELF arch inspector, MC↔Java matcher, TarSlip protection in `RuntimesManager.kt`.
- **Phase 7 — Game Engine:** `NexoraEngineDiagnostics.kt` preflight library/ABI checks and OAuth/password log redaction.
- **Phase 8 — Control System:** `NexoraControlGuard.kt` 5 MiB import cap, structural bounds, atomic `.tmp` profile saves.
- **Phase 9 — Game Management:** `NexoraFileGuard.kt` & `NexoraWorldBackupManager.kt` canonical `.minecraft/` tree, ZipSlip guard, SHA-1 backups, pre-restore safety snapshot, confirmation-gated deletion, SAF intents.
- **Phase 10 — Performance:** `NexoraPerformanceConfig.kt` OS/GPU RAM headroom ceiling, 2048 MB ARMv7 cap, 4 presets, risky JVM flag filter, persistent `SharedPreferences`.
- **Phase 11 — File Manager:** `NexoraStoragePermissions.kt` API 26–35 permission resolver, bounded 256 KiB text preview, protected core file rename guards.
- **Phase 12 — Settings:** `NexoraPreferences.kt` isolated preference namespace (`nexora_app_preferences`), 12-menu hub, live Dark Mode / Light Mode / System theming, GPL-3.0 licenses.
- **Phase 13 — Compatibility Testing:** Honest static audit report (`NEXORA_COMPATIBILITY_REPORT.md`) and `compatibility_check.sh` adb helper script.
- **Phase 14 — Final Release:** `nexora_release_v1.yml` GitHub Actions build/validation/signing/log/draft-release pipeline, `README_v1.0.0.md`, `INSTALL_v1.0.0.md`, and `LICENSE_GPL3.txt`.

### Pre-Publication Caveat
- Physical on-device testing on `armeabi-v7a` and `arm64-v8a` across Android API 26–35 is **required** before removing the draft flag from the GitHub Release.
