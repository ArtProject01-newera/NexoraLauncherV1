# Nexora Launcher — Phase 6: Java Runtime Manager

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## What Changed in Phase 6

1. **New `game/multirt/NexoraRuntimeManager.kt`:**
   - `detectDeviceAbiInfo()` reads `Build.SUPPORTED_ABIS` and `Architecture.getDeviceArchitecture()` to detect primary ABI, 64-bit capability, and ARM64/ARMv7 presence.
   - `inspectElfArch(file)` inspects the first 20 bytes of ELF binaries (`e_machine`: `183=arm64`, `40=arm`, `62=x86_64`, `3=x86`) **without executing untrusted binaries**.
   - `recommendedJavaMajor(mcVersion, manifestJavaMajor)` always prefers official manifest `javaVersion.majorVersion`, with version-aware fallback (`<=1.16.5 -> 8`, `1.17-1.20.4 -> 17`, `1.20.5+ -> 21`).
   - `isJavaCompatibleForTarget(runtimeJavaMajor, requiredJavaMajor)` prevents launching legacy Minecraft versions (`<=1.16.5`) on Java 17/21/25.
   - `validateRuntime(runtime)` checks managed-directory confinement, `bin/java` existence and executable permission flag, `libjvm.so` presence (JDK 8 and 11+ layouts), ELF architecture match against `ZLApplication.DEVICE_ARCHITECTURE`, `JAVA_VERSION` metadata, and disk usage.
   - `getRuntimeStorageBytes(name)` and `getTotalRuntimeStorageBytes()` compute real directory sizes for runtime storage management.

2. **Hardened `game/multirt/RuntimesManager.kt`:**
   - Added canonical path confinement (`TarSlip` / `ZipSlip` protection) inside `uncompressTarXZ(...)`.
   - Validated symlink targets before creating symlinks and fixed symlink destination path from raw `tarEntryName` to `destPath.absolutePath`.

3. **Fixed `game/launch/GameLauncher.kt`:**
   - Replaced upstream `pickedRuntime.javaVersion < targetJavaVersion` check (which allowed Java 21 to launch legacy MC 1.12.2/1.16.5) with `pickedRuntime.isCompatible() && NexoraRuntimeManager.isJavaCompatibleForTarget(...)`.
   - Prefers `RuntimesManager.getExactJreName(targetJavaVersion)` before falling back to `getNearestJreName(targetJavaVersion)`.

4. **Upgraded `ui/screens/content/settings/JavaManageScreen.kt`:**
   - Added **Runtime Environment** overview card showing primary/supported ABIs, active global default runtime, installed count, total storage usage, and **Match Java to Minecraft Version** auto-pick switch.
   - Displays an honest ARMv7 warning when `armeabi-v7a` is primary and `arm64-v8a` is unavailable (upstream is missing bundled `assets/runtimes/jna/jna-arm.zip`).
   - Wired runtime row tap to select the active global runtime via `AllSettings.javaRuntime.save(runtime.name)` (or open validation dialog if incompatible).
   - Added per-runtime disk size label and **Validate** button that runs `NexoraRuntimeManager.validateRuntime(runtime)` and displays the report dialog.
   - Preserved upstream Refresh, `.xz` runtime import, `.jar` executor, and delete confirmation flows.

5. **Localized Strings (EN & ID):**
   - Added 20 `nexora_rt_*` strings to `res/values/strings.xml` and `res/values-in/strings.xml` (121 total `nexora_*` keys per locale).

## Bundled Runtime Archive Audit (`assets/runtimes/`)

| Runtime | `bin-arm.tar.xz` | `bin-arm64.tar.xz` | `bin-x86.tar.xz` | `bin-x86_64.tar.xz` | `universal.tar.xz` |
| --- | ---: | ---: | ---: | ---: | ---: |
| `jre-8` | 3.22 MB | 4.15 MB | 3.71 MB | 5.90 MB | 9.10 MB |
| `jre-17` | 5.30 MB | 4.43 MB | 4.76 MB | 5.81 MB | 16.28 MB |
| `jre-21` | 5.45 MB | 6.53 MB | 6.57 MB | 7.48 MB | 18.10 MB |
| `jre-25` | 4.02 MB | 5.20 MB | MISSING | 6.22 MB | 31.29 MB |

- **`assets/runtimes/jna/`:** Contains `jna-arm64.zip` (0.98 MB) only — **`jna-arm.zip` is missing for `armeabi-v7a`**.
- **Minecraft ↔ Java Compatibility Policy:**
  - `1.8 – 1.16.5` (Vanilla/Forge/Fabric/OptiFine): **Java 8**
  - `1.17 – 1.20.4`: **Java 17**
  - `1.20.5+` (incl. `1.21.x`): **Java 21**
  - `Babric`: **Java 17** (preserved from upstream)
  - `Cleanroom <= 0.4.4-alpha`: **Java 21**; `>= 0.5.0-alpha`: **Java 25** (preserved from upstream)

## Verification & Honest Build Status

- Static checks passed in this container: string-aware Kotlin brace/paren/bracket balance (`0/0/0`), XML parsing (`121` EN = `121` ID `nexora_*` keys), `R.string`/`R.drawable` reference resolution in `JavaManageScreen.kt`, and `git diff --check`.
- **Not executed in this container:** JDK (`javac`/`java`), Gradle Sync, Kotlin compilation, `assembleDebug`, APK creation, and live Minecraft launch tests on ARMv7/ARM64 hardware are unavailable here because no JDK, Android SDK, or NDK is installed. Run `./gradlew :ZalithLauncher:assembleDebug` in Android Studio or via `nexora_debug_arm.yml` to compile and test on target devices.
