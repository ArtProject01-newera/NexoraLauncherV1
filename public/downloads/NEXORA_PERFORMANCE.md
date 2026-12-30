# Nexora Launcher — Phase 10: Performance Settings

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## 1. Settings & Validation Bounds

| Setting | Valid Range / Options | Crash Prevention Guard |
| --- | --- | --- |
| **RAM Allocation (`-Xmx`)** | `512 MB` – `safeMaxRamMb` | Reserves `max(1280 MB, 35% total RAM)` for Android OS + GPU driver; hard cap `2048 MB` on 32-bit ARMv7 |
| **Game Resolution** | `320×240` – `3840×2160` | Rejects malformed/negative dimensions |
| **Render Scale** | `25%` – `150%` | Computes exact internal framebuffer dimensions |
| **FPS Limit** | `15` – `240` or `0` (Unlimited) | Warns above `120 FPS` / Unlimited about mobile thermal throttling |
| **VSync** | `ON` / `OFF` | Preserves SurfaceView swap interval safely |
| **Renderer Selection** | 7 upstream Zalith renderers | Surfaces ABI caveats for `MobileGlues`, `Freedreno` (ARMv7), and `VirGL` (ARM64) |
| **Java Arguments** | Max `2048` chars | Blocks duplicate `-Xmx`/`-Xms`, conflicting `-XX:+Use*GC`, `-javaagent:`, `-Dorg.lwjgl.opengl.libname=`, and secrets |
| **JVM Configuration** | `G1GC`, `ParallelGC`, `SerialGC`, `ZGC` + `-Xms` ratio (`25%..100%`) + `MaxGCPauseMillis` (`20..200`) + StringDedup + DirectMemory cap | Blocks `ZGC` on 32-bit ARMv7 or Java < 17 and caps `-XX:MaxDirectMemorySize` (`256..1024 MB`) |
| **Background Behavior** | `Keep Alive`, `Throttle FPS (15)`, `Suspend Audio`, `Freeze Render` | Reduces ANR / thermal kills while switched away |

## 2. Presets

| Preset | Target Hardware | RAM | Resolution | Scale | FPS | VSync | Renderer | GC | Background |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Low End** | 3–4 GB / ARMv7 | `1024 MB` (clamped) | `960×540` | `65%` | `30` | ON | `opengles2` (GL4ES) | `SerialGC` | `Freeze Render` |
| **Balanced** | 4–8 GB / Mid-range | `55%` of safe max | `1280×720` | `85%` | `60` | ON | `opengles3` (NGGL4ES) | `G1GC` | `Throttle FPS (15)` |
| **Performance** | 8–12 GB+ / ARM64 | `85%` of safe max | `1600×720` | `100%` | `120` | OFF | `gallium_freedreno` (or `opengles3` on ARMv7) | `G1GC` | `Suspend Audio` |
| **Custom** | User-defined | Clamped safely | User-defined | User-defined | User-defined | User | User | Validated | User |

## 3. Safe Memory Formula

```text
osReserveMb  = max(1280, floor(totalDeviceRamMb * 0.35))
safeMaxRamMb = max(512, totalDeviceRamMb - osReserveMb)
if (is32BitAbi) safeMaxRamMb = min(safeMaxRamMb, 2048)
```

This guarantees Android's Low Memory Killer (LMK), SurfaceFlinger, OpenAL, and mesa/ANGLE native drivers keep dedicated headroom.

## 4. Persistent Storage

- **Android:** `SharedPreferences` (`nexora_performance_settings`) inside `NexoraPerformanceManager.save()` / `load()`, re-validated on **both** save and load.
- **Web Workbench:** `localStorage` (`nexora_phase10_performance_v1`) with JSON export.

## 5. Honest Verification Status

- **Verified statically in this workspace:** Kotlin brace/paren/bracket balance (`0/0/0`), safe memory clamping logic, JVM flag conflict/secret blocker, and interactive browser validation.
- **Not executed in this container:** Gradle compilation, `ActivityManager.getMemoryInfo()` on physical hardware, and real-device FPS/thermal benchmarks require JDK, Android SDK/NDK, and an Android device.
