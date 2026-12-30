# Nexora Launcher — ABI Compatibility Report (ARMv7 & ARM64)

> **Status: Static ELF Audit Only — Runtime UNVERIFIED.** Native binaries were inspected with `readelf -h`, `readelf -lW`, and `readelf -dW` directly from the cloned upstream repository. No APK has been compiled or tested on physical `armeabi-v7a` or `arm64-v8a` hardware yet.

## Summary Matrix

| ABI | Total `.so` Audited | ELF Class / Machine | 16KB Page-Aligned | 4KB-Only (`0x1000`) | JRE Assets | JNA Asset Bundle |
|---|---:|---|---:|---:|---|---|
| `arm64-v8a` | 43 | ELF64 / AArch64 | 9 | 34 | JRE 8, 17, 21, 25 | `jna-arm64.zip` (25 versions: 4.4.0–5.18.0) |
| `armeabi-v7a` | 44 | ELF32 / ARM | 4 | 40 | JRE 8, 17, 21, 25 | **Missing** `jna-arm.zip` (falls back to `jniLibs/libjnidispatch.so`) |

## Critical Findings

1. **Duplicate `libopenal.so` conflict risk:** Both `ZalithLauncher/src/main/jniLibs/` and `ZalithLauncher/libs/openal-soft-release.aar` contain `libopenal.so` for both ABIs:
   - `arm64-v8a`: `jniLibs` is 15.18 MB (links `libOpenSLES.so`, 4KB-aligned) vs AAR 1.89 MB (16KB-aligned).
   - `armeabi-v7a`: `jniLibs` is 14.58 MB (4KB-aligned) vs AAR 1.30 MB (16KB-aligned).
   - `packaging.jniLibs.pickFirsts` currently only lists `**/libbytehook.so`.
2. **16KB Page-Size Readiness (Android 15+):** Only **9/43** `arm64-v8a` libraries and **4/44** `armeabi-v7a` libraries are 16KB-aligned (`>= 0x4000`). The app uses `useLegacyPackaging = true`, which extracts libs on install, avoiding Play Store uncompressed-SO alignment failure for now, though modern 16KB devices require full re-linking of 4KB libs for native compatibility.
3. **ARMv7 JNA Gap:** `assets/runtimes/jna/` only ships `jna-arm64.zip`. On `armeabi-v7a`, `UnpackJnaTask` will still mark finished using `version` without extracting versioned `libjnidispatch.so`, and `GameLauncher.kt` falls back to `PathManager.DIR_NATIVE_LIB/libjnidispatch.so` (120 KB).
4. **`arm64-v8a`-only Turnip / Vulkan libs:** `libvulkan_freedreno.so` and `libVkLayer_khronos_timeline_semaphore.so` are only present for `arm64-v8a` (expected for Turnip Adreno Vulkan). `Android.mk` also sets `-DADRENO_POSSIBLE` and `-lEGL -lGLESv2` exclusively on `arm64-v8a`.
5. **`armeabi-v7a`-only libs:** NEON-suffixed FFmpeg libs (`libavcodec_neon.so`, etc.), `libtwitchsdk.so` (5 KB), `libepoxy_0.so`, and `libvirglrenderer_1.so`.

## Complete Audited `.so` Inventory

| ABI | Library | Source | Size | ELF | LOAD Align | 16KB Ready |
|---|---|---|---:|---|---|---|
| `arm64-v8a` | `libterracotta.so` | `Terracotta/jniLibs` | 7.42 MB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libEGL_angle.so` | `ZalithLauncher/jniLibs` | 290.4 KB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libGLESv2_angle.so` | `ZalithLauncher/jniLibs` | 5.45 MB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libOSMesa_2121.so` | `ZalithLauncher/jniLibs` | 18.05 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libOSMesa_2300d.so` | `ZalithLauncher/jniLibs` | 15.03 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libOSMesa_8.so` | `ZalithLauncher/jniLibs` | 16.31 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libSDL3.so` | `ZalithLauncher/jniLibs` | 2.71 MB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libVkLayer_khronos_timeline_semaphore.so` | `ZalithLauncher/jniLibs` | 209.9 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libavcodec.so` | `ZalithLauncher/jniLibs` | 11.24 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libavdevice.so` | `ZalithLauncher/jniLibs` | 54.3 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libavfilter.so` | `ZalithLauncher/jniLibs` | 2.89 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libavformat.so` | `ZalithLauncher/jniLibs` | 1.91 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libavutil.so` | `ZalithLauncher/jniLibs` | 485.2 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libffmpeg.so` | `ZalithLauncher/jniLibs` | 237.2 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libffprobe.so` | `ZalithLauncher/jniLibs` | 127.0 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libgl4es_114.so` | `ZalithLauncher/jniLibs` | 2.53 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libimgui-java.so` | `ZalithLauncher/jniLibs` | 5.77 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libjnidispatch.so` | `ZalithLauncher/jniLibs` | 164.2 KB | ELF64/AArch64 | `0x10000` | Yes |
| `arm64-v8a` | `libng_gl4es.so` | `ZalithLauncher/jniLibs` | 6.52 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libopenal.so` | `ZalithLauncher/jniLibs` | 15.18 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libshaderconv.so` | `ZalithLauncher/jniLibs` | 7.65 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libswresample.so` | `ZalithLauncher/jniLibs` | 74.7 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libswscale.so` | `ZalithLauncher/jniLibs` | 306.7 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libunpack200.so` | `ZalithLauncher/jniLibs` | 178.6 KB | ELF64/AArch64 | `0x10000` | Yes |
| `arm64-v8a` | `libvirgl_test_server.so` | `ZalithLauncher/jniLibs` | 3.97 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libvulkan_freedreno.so` | `ZalithLauncher/jniLibs` | 9.91 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libzstd-jni-1.5.7-6-dhcompat.so` | `ZalithLauncher/jniLibs` | 589.0 KB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libzstd-jni_dh-1.5.7-6.so` | `ZalithLauncher/jniLibs` | 589.0 KB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libEGL_mesa.so` | `kopper-zink-release.aar` | 295.4 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libcutils.so` | `kopper-zink-release.aar` | 20.8 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libglapi.so` | `kopper-zink-release.aar` | 394.9 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libglxshim.so` | `kopper-zink-release.aar` | 255.5 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libzink_dri.so` | `kopper-zink-release.aar` | 11.93 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libfreetype.so` | `lwjgl3-natives-release.aar` | 705.0 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `liblwjgl.so` | `lwjgl3-natives-release.aar` | 523.8 KB | ELF64/AArch64 | `0x1000,0x4000` | No (4KB) |
| `arm64-v8a` | `liblwjgl_nanovg.so` | `lwjgl3-natives-release.aar` | 353.6 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `liblwjgl_opengl.so` | `lwjgl3-natives-release.aar` | 343.2 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `liblwjgl_stb.so` | `lwjgl3-natives-release.aar` | 415.8 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `liblwjgl_tinyfd.so` | `lwjgl3-natives-release.aar` | 86.7 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `liblwjgl_vma.so` | `lwjgl3-natives-release.aar` | 487.9 KB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libshaderc.so` | `lwjgl3-natives-release.aar` | 7.55 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `arm64-v8a` | `libopenal.so` | `openal-soft-release.aar` | 1.89 MB | ELF64/AArch64 | `0x4000` | Yes |
| `arm64-v8a` | `libspirv-cross-c-shared.so` | `spirv-cross-natives.aar` | 38.65 MB | ELF64/AArch64 | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libterracotta.so` | `Terracotta/jniLibs` | 5.30 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libEGL_angle.so` | `ZalithLauncher/jniLibs` | 131.8 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libGLESv2_angle.so` | `ZalithLauncher/jniLibs` | 3.80 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libOSMesa_2121.so` | `ZalithLauncher/jniLibs` | 15.60 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libOSMesa_2300d.so` | `ZalithLauncher/jniLibs` | 14.47 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libOSMesa_8.so` | `ZalithLauncher/jniLibs` | 15.36 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libSDL3.so` | `ZalithLauncher/jniLibs` | 1.72 MB | ELF32/ARM | `0x4000` | Yes |
| `armeabi-v7a` | `libavcodec_neon.so` | `ZalithLauncher/jniLibs` | 11.28 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libavdevice_neon.so` | `ZalithLauncher/jniLibs` | 44.7 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libavfilter_neon.so` | `ZalithLauncher/jniLibs` | 2.55 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libavformat_neon.so` | `ZalithLauncher/jniLibs` | 1.78 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libavutil_neon.so` | `ZalithLauncher/jniLibs` | 396.8 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libepoxy_0.so` | `ZalithLauncher/jniLibs` | 3.08 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libffmpeg.so` | `ZalithLauncher/jniLibs` | 225.8 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libffprobe.so` | `ZalithLauncher/jniLibs` | 111.2 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libgl4es_114.so` | `ZalithLauncher/jniLibs` | 1.63 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libimgui-java.so` | `ZalithLauncher/jniLibs` | 5.46 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libjnidispatch.so` | `ZalithLauncher/jniLibs` | 119.4 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libng_gl4es.so` | `ZalithLauncher/jniLibs` | 4.66 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libopenal.so` | `ZalithLauncher/jniLibs` | 14.58 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libshaderconv.so` | `ZalithLauncher/jniLibs` | 4.70 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libswresample_neon.so` | `ZalithLauncher/jniLibs` | 72.7 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libswscale_neon.so` | `ZalithLauncher/jniLibs` | 308.6 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libtwitchsdk.so` | `ZalithLauncher/jniLibs` | 5.0 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libunpack200.so` | `ZalithLauncher/jniLibs` | 169.4 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libvirgl_test_server.so` | `ZalithLauncher/jniLibs` | 52.5 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libvirglrenderer_1.so` | `ZalithLauncher/jniLibs` | 597.4 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libzstd-jni-1.5.7-6-dhcompat.so` | `ZalithLauncher/jniLibs` | 440.7 KB | ELF32/ARM | `0x4000` | Yes |
| `armeabi-v7a` | `libzstd-jni_dh-1.5.7-6.so` | `ZalithLauncher/jniLibs` | 440.7 KB | ELF32/ARM | `0x4000` | Yes |
| `armeabi-v7a` | `libEGL_mesa.so` | `kopper-zink-release.aar` | 231.0 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libcutils.so` | `kopper-zink-release.aar` | 17.6 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libglapi.so` | `kopper-zink-release.aar` | 231.7 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libglxshim.so` | `kopper-zink-release.aar` | 148.9 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libzink_dri.so` | `kopper-zink-release.aar` | 10.99 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libfreetype.so` | `lwjgl3-natives-release.aar` | 634.0 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `liblwjgl.so` | `lwjgl3-natives-release.aar` | 391.6 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `liblwjgl_nanovg.so` | `lwjgl3-natives-release.aar` | 349.1 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `liblwjgl_opengl.so` | `lwjgl3-natives-release.aar` | 294.4 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `liblwjgl_stb.so` | `lwjgl3-natives-release.aar` | 397.2 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `liblwjgl_tinyfd.so` | `lwjgl3-natives-release.aar` | 91.3 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `liblwjgl_vma.so` | `lwjgl3-natives-release.aar` | 340.6 KB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libshaderc.so` | `lwjgl3-natives-release.aar` | 5.35 MB | ELF32/ARM | `0x1000` | No (4KB) |
| `armeabi-v7a` | `libopenal.so` | `openal-soft-release.aar` | 1.30 MB | ELF32/ARM | `0x4000` | Yes |
| `armeabi-v7a` | `libspirv-cross-c-shared.so` | `spirv-cross-natives.aar` | 30.76 MB | ELF32/ARM | `0x1000` | No (4KB) |
