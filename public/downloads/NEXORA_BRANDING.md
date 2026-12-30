# Nexora Launcher — Phase 2 Visual Branding Specification

## Identity Tokens

- **Application Name:** Nexora Launcher
- **Developer:** Nexora Team
- **Package ID:** `com.nexora.launcher`
- **Style:** Futuristic Gaming (Material Design 3 / Jetpack Compose)
- **License:** GNU GPL-3.0 (full text bundled in `res/raw/nexora_gpl_3_license.txt`)

## Color Palette (`ui/theme/NexoraBrand.kt`)

| Role | Name | Hex |
|---|---|---|
| Primary | Electric Cyan | `#00E5FF` |
| On Primary | Deep Cyan Ink | `#002029` |
| Secondary | Neon Purple | `#A855F7` |
| On Secondary | Deep Violet Ink | `#210042` |
| Background | Deep Dark | `#07090F` |
| Surface | Obsidian Surface | `#0D111A` |
| Surface Container | Slate Elevated | `#131926` |
| Outline | Hairline Dark | `#2A354D` |
| Primary Text | Crisp White | `#F8FAFC` |
| Secondary Text | Cool Gray | `#94A3B8` |

## Implemented Branding Features

1. **Custom Launcher Icon (Adaptive + Legacy + Monochrome):**
   - `res/drawable/ic_launcher_foreground.xml` (vector hex prism + N emblem, `#00E5FF` → `#A855F7` gradient)
   - `res/drawable/ic_launcher_monochrome.xml` (Android 13+ Material You themed icon)
   - `res/values/ic_launcher_background.xml` (`#07090F`)
   - `res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher{,_round}.webp`
   - `res/drawable/img_launcher.png` (512×512) and `ic_launcher-playstore.png` (512×512)
2. **Animated Splash Screen (Non-Blocking):**
   - System `SplashScreen` theme updated to `#07090F` with `splash_launcher.xml` (180ms transition).
   - `SplashScreen.kt` renders `NexoraLogoMark` (GPU alpha/scale animation) and cyan-to-purple hairline divider without delaying `checkTasksToMain()`.
3. **Loading Screen (Real Progress):**
   - `UnpackScreen.kt` displays `NexoraLoadingProgressBanner` driven strictly by actual `InstallableItem.State.FINISHED / total` runtime unpack counts.
4. **Responsive Welcome Screen (Phone & Tablet):**
   - `NexoraWelcomeScreen` adapts via `BoxWithConstraints` (`maxWidth >= 600.dp` horizontal split on tablets/landscape phones, vertical scroll on narrow phones).
   - Persisted once via `AllSettings.nexoraWelcomeCompleted` in MMKV so returning users go straight into the launcher.
5. **About Nexora, Version, Developer & GPL-3.0 Attribution:**
   - `AboutDialog.kt` and `AboutInfoScreen.kt` show Nexora Launcher logo, `BuildConfig.VERSION_NAME`, `BuildConfig.VERSION_CODE`, `BuildConfig.APPLICATION_ID`, Nexora Team developer card, **GPL-3.0 License** button opening `res/raw/nexora_gpl_3_license.txt`, and accurate preserved credits for MovTery (`Zalith Launcher 2`) and Star1xr (`Zalith Launcher 2+`).
6. **Bilingual Strings (English & Indonesian):**
   - Added 21 `nexora_*` / `theme_color_nexora` strings to both `res/values/strings.xml` and `res/values-in/strings.xml`.

## Compilation Status

> **Important:** All modified XML files passed `xml.etree.ElementTree` validation, all 12 modified/added Kotlin files passed brace/paren balance and `R.string`/`R.drawable`/`R.raw` reference checks, and `git diff --check` passed. However, because JDK 17, Android SDK, and NDK `25.2.9519653` are not installed in this container, full Kotlin/Gradle compilation (`./gradlew :ZalithLauncher:assembleDebug`) has **not** yet been executed.
