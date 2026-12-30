# Nexora Launcher — Phase 4: Account System Documentation

- **Application ID:** `com.nexora.launcher`
- **Version:** `1.0.0` (versionCode `100000`)
- **Base Repository:** `Star1xr/ZalithLauncher2Plus` (GPL-3.0)

## Security & Authentication Safeguards

1. **Official Microsoft OAuth 2.0 Device Code Flow (Preserved):**
   - Uses `MicrosoftAuthenticator.kt` with `https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode` → Xbox Live → XSTS → Minecraft Services → `verifyGameOwnership` → Profile fetch.
   - Uses public client ID from `BuildKeys.OAUTH_CLIENT_ID` (loaded from Gradle property / `.oauth_client_id.txt`). **No Microsoft passwords stored and no hardcoded client secret.**
   - **No fake premium accounts:** entitlement verification (`verifyGameOwnership`) remains strictly enforced.
2. **Android Keystore AES-256-GCM Token Vault (`SecureTokenVault.kt`):**
   - Encrypts `accessToken`, `refreshToken`, `clientToken`, `xUid`, and `otherPassword` before writing to Room SQLite (`launcher_data.db`).
   - Uses key alias `nexora_account_token_key_v1` in `AndroidKeyStore`, AES-256-GCM with unique random 12-byte IVs and 128-bit authentication tag (`nexora_enc_v1:<iv>:<ciphertext>`).
   - Fails closed if Keystore encryption throws (refuses to persist plaintext tokens).
   - Transparently reads and silently migrates any legacy plaintext Room entries on startup.
3. **Backup Export/Import Hardening (`SettingsTransferUtils.kt`):**
   - Strips `accessToken`, `refreshToken`, `clientToken`, `xUid`, `otherPassword`, and `expiresAt` during JSON export via `SecureTokenVault.sanitizeForExport(...)`.
   - Routes account import through `AccountsManager.suspendSaveAccount(SecureTokenVault.sanitizeForExport(account))`.
4. **Session Refresh & Logout (`AccountsManager.kt`, `LaunchGame.kt`):**
   - Pre-launch session refresh checks `SecureTokenVault.isMicrosoftTokenExpiringSoon(account)` (5-minute leeway) while keeping auth-server expiry checks intact.
   - `logoutAccount(account)` deletes the DB entry, cached skin/cape files, and clears `AllSettings.currentAccount` if active.
5. **Offline Account Username & UUID Management:**
   - `updateOfflineProfile(...)` validates 3–16 chars `[A-Za-z0-9_]` and UUID format (or auto-generates standard deterministic `OfflinePlayer:<username>` UUID).
   - Strictly restricted to `isLocalAccount()` so Microsoft/Yggdrasil accounts cannot be spoofed or renamed locally.

## UI Enhancements (`AccountManageScreen.kt`)

- Active **Account Profile & Security Summary Header** displaying username, account type, short UUID, encryption/refresh state, and account count.
- Quick **Microsoft Login**, **Offline Account**, **Refresh**, **Edit Profile** (offline only), and **Log Out** actions.
- **Account Selector List** preserving upstream drag-and-drop reordering, 3D skin/cape preview, and UUID copy.
- **Logout Confirmation Dialog** clearly describing removal of encrypted tokens and cached skin/cape files.
- **Edit Offline Profile Dialog** with live username and UUID validation.

## Verification Status (Honest Reporting)

- **Static checks passed in container:** String-aware brace/parenthesis balance across all 6 Kotlin files (`0/0`), `SimpleAlertDialog` overload verification, EN/ID XML well-formedness (`91` total `nexora_*` keys), drawable existence, secret/logging scan, and `git diff --check`.
- **Not run in container:** Gradle Sync, Kotlin compilation, `assembleDebug`, and real Android Keystore/Microsoft OAuth runtime tests require JDK, Android SDK/NDK, and a real device/emulator with network access.
