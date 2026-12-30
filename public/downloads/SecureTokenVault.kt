/*
 * Nexora Launcher
 * Copyright (C) 2026 Nexora Team
 * Derived from Zalith Launcher 2 (Copyright (C) 2025 MovTery) and Zalith Launcher 2+ (Star1xr)
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

package com.movtery.zalithlauncher.game.account

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.movtery.zalithlauncher.utils.logging.Logger
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Hardware-backed Android Keystore (AES-256-GCM) token vault for Nexora Launcher.
 *
 * - Protects OAuth access tokens, refresh tokens, client tokens, Xbox UIDs, and
 *   custom auth-server passwords before persistence in Room SQLite.
 * - Uses unique 12-byte random IVs per encrypted value with a 128-bit GCM tag.
 * - Leaves sentinel placeholder values ("0", "", "NULL") untouched.
 * - Reads legacy plaintext Room entries cleanly so existing accounts can be
 *   migrated silently without breaking active sessions.
 * - Never logs raw secret values.
 */
object SecureTokenVault {
    private const val TAG = "SecureTokenVault"
    private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
    private const val KEY_ALIAS = "nexora_account_token_key_v1"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"
    private const val GCM_TAG_LENGTH_BITS = 128
    private const val ENVELOPE_PREFIX = "nexora_enc_v1:"
    private const val TOKEN_REFRESH_LEEWAY_MS = 5L * 60L * 1000L

    private val USERNAME_REGEX = Regex("^[A-Za-z0-9_]{3,16}$")
    private val HEX_UUID_REGEX = Regex("^[0-9a-fA-F]{32}$")
    private val DASHED_UUID_REGEX = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")

    @Volatile
    private var cachedKey: SecretKey? = null

    private fun getOrCreateKey(): SecretKey {
        cachedKey?.let { return it }
        synchronized(this) {
            cachedKey?.let { return it }
            val keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
            if (existing != null) {
                cachedKey = existing
                return existing
            }
            val keyGenerator = KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_AES,
                KEYSTORE_PROVIDER,
            )
            val spec = KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build()
            keyGenerator.init(spec)
            return keyGenerator.generateKey().also { cachedKey = it }
        }
    }

    private fun isSentinel(value: String?): Boolean {
        return value.isNullOrEmpty() || value == "0" || value == "NULL"
    }

    fun isEncrypted(value: String?): Boolean {
        return value != null && value.startsWith(ENVELOPE_PREFIX)
    }

    fun encrypt(plainText: String?): String? {
        if (isSentinel(plainText) || isEncrypted(plainText)) return plainText
        return try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
            val iv = cipher.iv
            val cipherBytes = cipher.doFinal(plainText!!.toByteArray(Charsets.UTF_8))
            val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
            val ctB64 = Base64.encodeToString(cipherBytes, Base64.NO_WRAP)
            "$ENVELOPE_PREFIX$ivB64:$ctB64"
        } catch (e: Exception) {
            Logger.error(TAG, "Failed to encrypt token via Android Keystore", e)
            throw IllegalStateException("Android Keystore encryption failed; refusing plaintext token storage", e)
        }
    }

    fun decrypt(stored: String?): String? {
        if (isSentinel(stored)) return stored
        if (!isEncrypted(stored)) {
            // Legacy plaintext entry from upstream DB before Phase 4 migration
            return stored
        }
        return try {
            val payload = stored!!.removePrefix(ENVELOPE_PREFIX)
            val parts = payload.split(":", limit = 2)
            if (parts.size != 2) return null
            val iv = Base64.decode(parts[0], Base64.NO_WRAP)
            val cipherBytes = Base64.decode(parts[1], Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            val gcmSpec = GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv)
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), gcmSpec)
            String(cipher.doFinal(cipherBytes), Charsets.UTF_8)
        } catch (e: Exception) {
            Logger.error(TAG, "Failed to decrypt token via Android Keystore", e)
            null
        }
    }

    fun encryptAccountForStorage(account: Account): Account {
        return account.copy(
            accessToken = encrypt(account.accessToken) ?: "0",
            refreshToken = encrypt(account.refreshToken) ?: "0",
            clientToken = encrypt(account.clientToken) ?: "0",
            xUid = encrypt(account.xUid),
            otherPassword = encrypt(account.otherPassword),
        )
    }

    fun decryptAccountFromStorage(account: Account): Account {
        return account.copy(
            accessToken = decrypt(account.accessToken) ?: "0",
            refreshToken = decrypt(account.refreshToken) ?: "0",
            clientToken = decrypt(account.clientToken) ?: "0",
            xUid = decrypt(account.xUid),
            otherPassword = decrypt(account.otherPassword),
        )
    }

    fun needsEncryptionMigration(rawAccount: Account): Boolean {
        val candidates = listOf(
            rawAccount.accessToken,
            rawAccount.refreshToken,
            rawAccount.clientToken,
            rawAccount.xUid,
            rawAccount.otherPassword,
        )
        return candidates.any { !isSentinel(it) && !isEncrypted(it) }
    }

    /**
     * Strips all authentication tokens and credentials before writing backup JSON.
     * Prevents leaking OAuth sessions or auth-server passwords to external storage.
     */
    fun sanitizeForExport(account: Account): Account {
        return account.copy(
            accessToken = "0",
            refreshToken = "0",
            clientToken = "0",
            xUid = null,
            otherPassword = null,
            expiresAt = 0L,
        )
    }

    fun isMicrosoftTokenExpiringSoon(
        account: Account,
        leewayMs: Long = TOKEN_REFRESH_LEEWAY_MS,
    ): Boolean {
        if (!account.isMicrosoftAccount()) return false
        if (isSentinel(account.accessToken)) return true
        return account.expiresAt <= 0L || System.currentTimeMillis() > (account.expiresAt - leewayMs)
    }

    fun isValidOfflineUsername(username: String): Boolean {
        return USERNAME_REGEX.matches(username.trim())
    }

    fun isValidUuidInput(input: String): Boolean {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return true
        return HEX_UUID_REGEX.matches(trimmed) || DASHED_UUID_REGEX.matches(trimmed)
    }

    /**
     * Returns a compact 32-char lowercase UUID string.
     * Falls back to deterministic Minecraft OfflinePlayer UUID when blank.
     */
    fun normalizeOfflineUUID(input: String?, username: String): String {
        val trimmed = input?.trim().orEmpty()
        if (trimmed.isEmpty()) {
            return accountUUID(getUUIDFromUserName(username.trim()))
        }
        return if (DASHED_UUID_REGEX.matches(trimmed)) {
            accountUUID(UUID.fromString(trimmed))
        } else if (HEX_UUID_REGEX.matches(trimmed)) {
            trimmed.lowercase()
        } else {
            throw IllegalArgumentException("Invalid UUID format")
        }
    }

    fun formatShortUuid(profileId: String): String {
        val clean = profileId.replace("-", "")
        return if (clean.length >= 12) "${clean.take(8)}…${clean.takeLast(4)}" else clean
    }

    fun formatDashedUuid(profileId: String): String {
        val clean = profileId.replace("-", "")
        return if (HEX_UUID_REGEX.matches(clean)) {
            runCatching { accountUUID(clean).toString() }.getOrDefault(profileId)
        } else {
            profileId
        }
    }
}
