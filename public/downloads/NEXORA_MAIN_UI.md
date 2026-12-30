# Nexora Launcher — Phase 3: Main UI Documentation

- **Application ID:** `com.nexora.launcher`
- **Version:** `1.0.0` (versionCode `100000`)
- **Base Repository:** `Star1xr/ZalithLauncher2Plus` (GPL-3.0)
- **Framework:** Kotlin + Jetpack Compose + Material Design 3

## New & Modified Files

| File | Role |
| --- | --- |
| `ui/components/NexoraBottomNav.kt` | Persistent 5-tab bottom navigation (`Home`, `Library`, `Mods`, `Files`, `Settings`) with active cyan/purple indicator and download task badge. Auto-hides on full-screen editors/viewers (`FileEditor`, `WebScreen`, `LogView`, `FileSelector`). |
| `ui/screens/content/NexoraHomeDashboard.kt` | Responsive phone/tablet Home Dashboard connected directly to upstream flows (`AccountsManager`, `VersionsManager`, `TaskSystem`, `PlayTimeRepository`, `PlayTimeUtils`, `MemoryUtils`, `AllSettings`, `Renderers`, `GamePathManager`). |
| `ui/screens/content/LauncherScreen.kt` | Hosts `NexoraHomeDashboard` while preserving `AboutDialog`, `PerformanceSettingsDialog`, `LocalUriHandler`, and all navigation callbacks. |
| `ui/screens/main/MainScreen.kt` | Anchors `NexoraBottomNavBar` below `NavigationUI`, keeping `TopBar`, `TaskMenu`, disclaimer dialog, and `keepScreenOn` logic intact. |
| `ui/screens/content/VersionsManageScreen.kt` | Adds Nexora Library summary header showing installed count, active version, **Add Version**, and **Delete Selected Version** (reusing existing `VersionsOperation.Delete` dialog) above upstream categories, pin, rename, copy, export, and cleanup tools. |
| `res/values/strings.xml` & `res/values-in/strings.xml` | Adds 52 new `nexora_nav_*`, `nexora_home_*`, and `nexora_lib_*` strings in both English and Indonesian. |

## Real Action Mapping (No Decorative Buttons)

- **User Avatar / Account Card** → `NormalNavKey.AccountManager(FirstLoginMenu.NONE)`
- **Play / Launch Button** → `eventViewModel.sendEvent(EventViewModel.Event.Launch.Game(version))` (or opens `downloadGameScreen` if no version installed)
- **Switch / Library Button** → `NormalNavKey.VersionsManager`
- **Add Version** → `backStackViewModel.navigateToDownload(downloadGameScreen)`
- **Delete Version** → `VersionsOperation.Delete(version)` → `VersionsManager.deleteVersion(version)`
- **Recent Version Card** → `VersionsManager.saveVersion(version)`
- **Game Directory Shortcut** → `NormalNavKey.BuiltInFileManager(startPath = gameDirPath)`
- **Active Download Cancel** → `TaskSystem.cancelTask(task.id)`
- **Fullscreen Toggle** → `AllSettings.gameFullScreen.save(!enabled)`
- **FPS Limit Toggle** → `AllSettings.fpsLimitEnabled.save(!enabled)`
- **RAM / Performance Tune** → `PerformanceSettingsDialog(PerformanceSettingsOperation.Fps)`
- **Activity Shortcuts** → `PlayTimeStats`, `GameStats`, and `LogView(latest.log)`
- **About Nexora** → `AboutDialog`

## Verification Status (Honest Reporting)

- **Static checks passed in container:** XML well-formedness (`xml.etree.ElementTree`), brace/parenthesis balance, `R.string` / `R.drawable` existence (72 `nexora_*` keys in EN & ID), and `git diff --check`.
- **Not run in container:** Gradle Sync, Kotlin compilation, resource merging, `assembleDebug`, and ARMv7/ARM64 device execution require JDK + Android SDK/NDK, which are not installed in this environment. Use the included `.github/workflows/nexora_debug_arm.yml` or local Android Studio to compile and test on hardware.
