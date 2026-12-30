# Nexora Launcher — Phase 12: Settings

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## 1. All 12 Settings Menus

1. **Appearance:** UI density (`Compact`, `Comfortable`, `Spacious`), font scale (`85%–125%`), reduce motion toggle.
2. **Theme:** **Dark Mode**, **Light Mode**, and **System Default** plus accent colors (`Electric Cyan`, `Neon Purple`, `Emerald`).
3. **Language:** English (`en`), Bahasa Indonesia (`id`), 日本語 (`ja`), Español (`es`), Deutsch (`de`), 中文 (`zh`).
4. **Account:** Keystore AES-256-GCM vault status, token expiry check toggle, shortcut to Account System.
5. **Java Runtime:** Automatic MC↔Java matcher toggle, ARMv7 JNA warning toggle, shortcut to Java Runtime.
6. **Game Settings:** Auto SHA-1 verify, close launcher on game start, explicit delete confirmation preference.
7. **Controls:** Haptic feedback toggle and shortcut to Control System.
8. **Performance:** Thermal throttling warning toggle and shortcut to Performance Settings.
9. **Storage:** Prefer SAF (`FolderProvider`), automatic pre-restore backup snapshot toggle, shortcut to File Manager & Game Management.
10. **Notifications:** Download complete, crash report ready, update check reminder, silent background mode.
11. **About:** App name, package ID, version, upstream commit SHA, GPL-3.0 credit.
12. **Open-source Licenses:** GPL-3.0 and attribution for ZalithLauncher2, ZalithLauncher2+, PojavLauncher, LWJGL3, OpenAL Soft, GL4ES, Mesa/Freedreno/Panfrost/Zink, Kotlin/Compose, and Lucide.

## 2. Upstream Configuration Isolation

`NexoraPreferences.kt` stores all Phase 12 preferences in a dedicated Android `SharedPreferences` file (`nexora_app_preferences`). Calling `resetNexoraOnly(context)` clears **only** Nexora preferences and **never modifies or deletes** upstream Zalith `AllSettings.kt` keys, control profiles, accounts, or game instances.

## 3. Dark Mode & Light Mode

- **Android:** `ThemeMode` enum (`DARK`, `LIGHT`, `SYSTEM`) persisted in `nexora_app_preferences` and compatible with Material 3 `NexoraBrand.kt` color schemes.
- **Web Workbench:** Persisted in `localStorage` (`nexora_phase12_settings_v1`) and applied immediately to `<html class="dark|light">` so all workspace panels switch smoothly between Dark Mode and Light Mode.

## 4. Honest Verification Status

- **Verified statically in this container:** Kotlin brace/paren/bracket balance (`0/0/0`), preference isolation, live Dark/Light CSS theming, and persistent browser `localStorage` save/export/import/reset.
- **Not executed in this container:** Gradle APK compilation and Android system night-mode configuration testing require JDK, Android SDK, and an Android device.
