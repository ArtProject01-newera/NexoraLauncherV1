# Nexora Launcher — Phase 7: Game Engine Audit & Integration

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## 1. Engine Components Audited (Preserved Intact — Zero Simulation)

| Subsystem | Upstream Implementation | Status |
| --- | --- | --- |
| **PojavLauncher Bridge** | `org.lwjgl.opengl.PojavRendererInit`, `org.lwjgl.glfw.CallbackBridge`, `jni/egl_bridge.c`, `jni/input_bridge_v3.c`, `jni/jre_launcher.c`, `jni/ctxbridges/*`, `jni/driver_helper/nsbypass.c`, `jni/vulkan_checker.c` | Preserved intact |
| **LWJGL Module** | `:LWJGL` (`GLFW.java`, `CallbackBridge.java`, `GLFWNativeEGL.java`, `GLFWNativeOSMesa.java`, `PojavRendererInit.java`) + `libs/lwjgl3-natives-release.aar` (32 `.so` across 4 ABIs) | Preserved intact |
| **Native Build (`Android.mk`)** | 10 NDK modules: `pojavexec`, `vulkan_check`, `exithook`, `driver_helper`, `linkerhook`, `pojavexec_awt`, `awt_headless`, `awt_xawt`, `namespace_shim`, `zl_fsr` | Preserved intact |
| **JNI Bindings** | 52 native/external declarations across `LoggerBridge`, `ZLBridge`, `CriticalNativeTest`, `VulkanCapabilities`, `VMLauncher`, `CallbackBridge`, `GLFW`, `PojavRendererInit` | Preserved intact |
| **Game Launch Pipeline** | `GameLauncher.kt`, `JvmLauncher.kt`, `LaunchArgs.kt`, `GameService.kt`, `GameHandler.kt`, `JVMHandler.kt`, `MCOptions.kt`, `LibSortFix.kt` | Enhanced with preflight + log redaction |
| **Window Management** | `VMActivity.kt` (`SurfaceView` / `TextureView` switching, `ZLBridge.setupBridgeWindow`, lifecycle forwarding `onResume`/`onPause`/`onDestroy`) | Preserved intact |
| **Game Logs** | `LoggerBridge.java` + `LogMultiplexer.kt` + `jni/stdio_is.c` + `utils/logging/Logger.kt` | Hardened Kotlin log export (see native caveat below) |
| **Crash Reporting** | `ErrorActivity.kt` + `FatalErrorActivity.kt` + `CrashAnalyzer.kt` (958 lines) + `ModScanner.kt` | Hardened share/upload with redacted temp copy |

## 2. OpenGL ES / Vulkan Renderer & Native Library Matrix

- **Total unique `.so` libraries (jniLibs + local AARs):** `arm64-v8a`: **42**, `armeabi-v7a`: **43**, `x86_64`: **41**, `x86`: **36**.
- **Duplicate library notice:** `libopenal.so` appears in both `jniLibs/` and `libs/openal-soft-release.aar` across all 4 ABIs.

| Renderer | ID | Library | `arm64-v8a` | `armeabi-v7a` | Notes |
| --- | --- | --- | :---: | :---: | --- |
| **Krypton Wrapper (NGGL4ES)** | `opengles3` | `libng_gl4es.so` | Bundled (`jniLibs`) | Bundled (`jniLibs`) | GLES 3 wrapper |
| **GL4ES** | `opengles2` | `libgl4es_114.so` | Bundled (`jniLibs`) | Bundled (`jniLibs`) | Max MC `1.21.4` |
| **Kopper Zink** | `opengles3_desktopgl_zink_kopper` | `libglxshim.so` + `libEGL_mesa.so` | Bundled (`kopper-zink-release.aar`) | Bundled (`kopper-zink-release.aar`) | 20 `.so` across 4 ABIs |
| **Panfrost (Mali)** | `gallium_panfrost` | `libOSMesa_2300d.so` | Bundled (`jniLibs`) | Bundled (`jniLibs`) | Max MC `1.21.4` |
| **Freedreno (Adreno)** | `gallium_freedreno` | `libOSMesa_8.so` | Bundled + `libvulkan_freedreno.so` | `libOSMesa_8.so` only | Turnip Vulkan driver is `arm64-v8a` only |
| **VirGLRenderer** | `gallium_virgl` | `libOSMesa_2121.so` + `libvirgl_test_server.so` | Missing `libvirglrenderer_1.so` & `libepoxy_0.so` | Bundled (incl. `libvirglrenderer_1.so` & `libepoxy_0.so`) | `arm64-v8a` lacks helper libs |
| **MobileGlues** | `mobileglues` | `libMobileGlues.so` | NOT bundled | NOT bundled | Requires external plugin `com.fcl.plugin.mobileglues` |

## 3. Real Findings & Phase 7 Changes

1. **New `game/launch/NexoraEngineDiagnostics.kt`:**
   - `inspectNativeEngine(nativeLibDir, renderer, hasExternalRendererPlugin)` verifies presence of 8 core `.so` libs (`libpojavexec.so`, `libexithook.so`, `libpojavexec_awt.so`, `liblwjgl.so`, `libopenal.so`, `libSDL3.so`, `libEGL_angle.so`, `libGLESv2_angle.so`) plus the selected renderer library without executing untrusted binaries.
   - Emits explicit ABI warnings for `MobileGlues` (missing bundled `libMobileGlues.so`), `Freedreno` on `armeabi-v7a` (missing `libvulkan_freedreno.so`), and `VirGL` on `arm64-v8a` (missing `libvirglrenderer_1.so` / `libepoxy_0.so`).
   - `redactSensitiveLogText(text)` and `createRedactedLogCopy(source)` scrub `--accessToken`, `auth_access_token`, `auth_session`, `Authorization: Bearer`, `refresh_token`, and `-D*password=` values from exported logs without altering the original file on disk.
2. **Hardened `game/launch/GameLauncher.kt`:**
   - Emits engine preflight lines and ABI/renderer warnings to `LoggerBridge` and `Logger.warning` inside `dlopenEngine()`.
   - Logs renderer `dlopen` failures into `latestlog.txt` (previously only `Logcat`/`Logger.error`).
   - Redacts custom Java arguments via `redactSensitiveLogText`.
3. **Hardened `game/launch/JvmLauncher.kt`:**
   - Redacts JVM arguments before writing them to `latestlog.txt`.
4. **Hardened `ui/activities/ErrorActivity.kt`:**
   - Uploads and shares sanitized temp copies created by `NexoraEngineDiagnostics.createRedactedLogCopy(logFile)` (uses existing `cache-path` in `provider_paths.xml`).

## 4. Documented Upstream Native Caveats (Not Modified — Require NDK Build to Fix & Test)

- **`jni/stdio_is.c` lines 97–101:** If `open(logFilePath, O_WRONLY | O_TRUNC)` returns `-1`, upstream sets `latestlog_fd = 0` (stdin) instead of leaving it `-1`. Also, despite `LoggerBridge.java`'s javadoc mentioning "if not censored", `stdio_is.c` performs no token censorship in C.
- **`GameLauncher.kt` line 430:** Upstream applies `MESA_LOADER_DRIVER_OVERRIDE=zink` and `LIB_MESA_NAME` to every renderer except `GL4ESRenderer` and `NGGL4ESRenderer` (including `MobileGluesRenderer`). Preserved as-is pending device testing with `com.fcl.plugin.mobileglues`.
- **Android 15 16 KB page alignment:** Only a subset of prebuilt `.so` binaries are 16 KB aligned (documented in Phase 1 `ABI_COMPATIBILITY_REPORT.md`).

## 5. Honest Build & Device Testing Status

- **Verified statically in this container:** String-aware Kotlin brace/paren/bracket balance (`0/0/0`), `provider_paths.xml` `cache-path` check, `.so`/`.aar` ABI parity scan, and `git diff --check`.
- **Not executed in this container:** NDK/CMake native build, Gradle `assembleDebug`, APK creation, OpenGL ES/Vulkan context creation, and live Minecraft launch tests on ARMv7/ARM64 devices cannot be executed here because no JDK, Android SDK, or NDK is installed. **Do not treat engine compatibility as runtime-verified until tested on physical ARMv7 and ARM64 devices.**
