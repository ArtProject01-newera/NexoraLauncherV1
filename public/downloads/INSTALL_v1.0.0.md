# Installation Guide — Nexora Launcher v1.0.0

## 1. Choose the Right APK

| Device Type | Recommended File | Notes |
| --- | --- | --- |
| Modern 64-bit phones/tablets (most Android 9+ devices) | `nexora-release-arm64-v8a.apk` | Recommended. Includes Turnip Vulkan (`libvulkan_freedreno.so`) & `jna-arm64.zip`. |
| Legacy 32-bit devices | `nexora-release-armeabi-v7a.apk` | Capped at 2048 MB JVM heap for stability. No Turnip Vulkan driver. |
| Dual-ABI Universal | `nexora-release-arm-dual.apk` *(conditional)* | Only publish after resolving `libopenal.so` conflict and verifying both ABIs on device. |

## 2. Install Steps (Android 8.0 / API 26+)

1. Verify the APK checksum against the `.sha256` file from the release assets:
   ```bash
   sha256sum -c checksums-release-arm64.sha256
   ```
2. On your Android device, enable **Install unknown apps** for your browser or file manager.
3. Open the downloaded `.apk` and tap **Install**.
4. Open **Nexora Launcher** and allow runtime permissions only when prompted:
   - App-private `.minecraft/` works without broad storage permissions on Android 10–15.
   - Use the system **Storage Access Framework (SAF)** picker for importing/exporting ZIPs, mods, worlds, and backups.

## 3. Verify Release APK Before Publishing

Run locally on a machine with Android SDK Build Tools and `adb`:

```bash
# Verify cryptographic signature
apksigner verify --print-certs nexora-release-arm64-v8a.apk

# Run Phase 13 startup & linker error check on physical device
chmod +x compatibility_check.sh
./compatibility_check.sh nexora-release-arm64-v8a.apk
```

Confirm all 12 manual tests (install, startup, OAuth login, download, JRE, native libs, LWJGL, renderer, launch, touch, keyboard/mouse, crash recovery) pass on both `arm64-v8a` and `armeabi-v7a` before publishing the draft GitHub Release.
