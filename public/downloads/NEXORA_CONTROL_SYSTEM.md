# Nexora Launcher — Phase 8: Control System

- **Application ID:** `com.nexora.launcher` (internal namespace preserved: `com.movtery.zalithlauncher`)
- **Base Repository:** `https://github.com/Star1xr/ZalithLauncher2Plus` (`7d7578c5542f65751af4f50963fd74aaa6c5bf1c`)
- **License:** GPL-3.0 (MovTery, Star1xr, Nexora Team)

## 1. Audited Control & Input Architecture (Preserved Intact)

| Feature | Upstream Implementation | Details |
| --- | --- | --- |
| **Touch Controls** | `:LayerController` (55 files) + `ControlEditorActivity.kt` | Layered buttons, text widgets, visibility rules (`always` / `in_game`), opacity `0..100` |
| **Virtual Joystick** | `JoystickWidget.kt`, `JoystickData.kt`, `JoystickStyle.kt`, `EditJoystickConfig.kt` | Configurable direction, trigger mode, and custom style editor |
| **Camera Movement** | `MouseLayout.kt`, `TouchInput.kt`, `AllSettings.gyroscope*`, `gestureControl` | Slide/click mouse modes, tap/long-press gestures, optional gyroscope with smoothing & invert X/Y |
| **Keyboard Support** | `:InputMap` (8 files), `Keyboard.kt`, `KeyboardListener.kt`, `LWJGLCharSender.kt`, `AWTCharSender.kt` | Physical keyboard IME code, LWJGL2 & GLFW keycode mapping, text input strategies |
| **Mouse Support** | `SwitchableMouseLayout.kt`, `MouseLayout.kt`, `physicalMouseMode`, hotspot configs | Cursor size `5..50`, hide/click toggles, custom cursor hotspots |
| **Gamepad Support** | `ui/control/gamepad/*` (10 files) + `GamepadSettingsScreen.kt` | Left/right joysticks, dead-zone scale `50..200`, remapper UI, camera & cursor sensitivity |
| **Custom Button Layout** | `ControlEditor.kt`, `EditControlLayerDialog.kt`, `default_layout.json` | Default schema v10: 5 layers, 23 buttons, 8 styles |
| **Button Size Settings** | `ButtonSize.kt` (`percentage` or `dp` sizing) + `controlsOpacity` | Reference-scaled (`screen_height`) percentage and DP sizing |
| **Sensitivity Settings** | `AllSettings.kt` | Cursor `25..300`, capture `25..300`, gamepad cursor/camera `25..300`, gyro `25..300` |
| **Save Control Profiles** | `ControlManager.kt` + `ControlManageScreen.kt` | Managed JSON profiles under `control_layouts/` with name/author/version/description editing |
| **Import / Export Profiles** | `ControlManager.importControl()` + `shareFile()` | Multi-file `.json` import & Android FileProvider export (plus `PojavParser.kt` legacy import) |

## 2. Phase 8 Security & Reliability Changes

1. **New `game/control/NexoraControlGuard.kt`:**
   - `MAX_PROFILE_BYTES = 5 MiB`, `MAX_LAYERS = 64`, `MAX_WIDGETS_TOTAL = 1024` to stop oversized/malformed JSON imports from causing `OutOfMemoryError`.
   - `isInsideControlLayoutsDir(file)` verifies canonical path confinement strictly inside `PathManager.DIR_CONTROL_LAYOUTS`.
   - `readBoundedUtf8(inputStream)` streams untrusted input safely and rejects non-JSON payloads before deserialization.
   - `validateLayoutStructure(layout)` checks layer/widget counts without modifying valid upstream schemas.
   - `sanitizeExportFileName(rawName)` and range-clamping helpers aligned with `AllSettings.kt` (`sensitivity 25..300`, `opacity 0..100`, `mouseSize 5..50`, `deadZone 50..200`, `buttonSizeDp 16f..250f`).

2. **Hardened `game/control/ControlManager.kt`:**
   - `deleteControl(data)` verifies canonical confinement inside `control_layouts/` before deletion.
   - `saveControl(data)` validates layout structure, writes atomically to `<name>.tmp`, and replaces the target file **without deleting the user's existing profile on error** (fixes upstream data-loss bug where write failure deleted `data.file`).
   - `importControl(inputStream)` replaces unbounded `readText()` with `NexoraControlGuard.readBoundedUtf8()` + `validateLayoutStructure()`.

## 3. Honest Verification Status

- **Verified statically in this container:** String-aware Kotlin brace/paren/bracket balance (`0/0/0`), `ControlLayout` / `ControlLayer` field verification (`normalButtons`, `textBoxes`, `joystickButtons`, `editorVersion`), and `git diff --check`.
- **Not executed in this container:** Gradle compilation, APK packaging, physical touch/keyboard/mouse/gamepad event testing, and Android IME/gyroscope runtime tests require JDK, Android SDK/NDK, and a physical Android device.
