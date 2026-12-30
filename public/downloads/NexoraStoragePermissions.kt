/*
 * Nexora Launcher
 * Copyright (C) 2026 Nexora Team
 * Derived from Zalith Launcher 2 (Copyright (C) 2025 MovTery) and Zalith Launcher 2+ (Star1xr)
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/gpl-3.0.txt>.
 */

package com.movtery.zalithlauncher.game.files

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.core.content.ContextCompat
import java.io.File
import java.io.IOException

/**
 * Android storage permission resolver and safe file operations helper for
 * Nexora Launcher Phase 11 File Manager.
 *
 * Aligns with Android 8.0 through Android 15 (API 26–35) while reusing
 * [NexoraFileGuard] canonical path confinement and explicit deletion tokens.
 */
object NexoraStoragePermissions {

    /** Hard cap for in-app config/log text previews (256 KiB). */
    const val MAX_TEXT_PREVIEW_BYTES: Int = 256 * 1024

    /** Extensions allowed for safe in-app UTF-8 text preview/editing. */
    val SAFE_TEXT_EXTENSIONS: Set<String> = setOf(
        "txt",
        "json",
        "toml",
        "properties",
        "cfg",
        "ini",
        "yml",
        "yaml",
        "log",
        "mcmeta",
        "md",
    )

    /** Critical filenames that should never be silently overwritten or renamed. */
    val PROTECTED_GAME_FILES: Set<String> = setOf(
        "level.dat",
        "level.dat_old",
        "session.lock",
        "launcher_accounts.json",
    )

    enum class StorageStrategy {
        LEGACY_RUNTIME,
        TRANSITIONAL_SCOPED,
        SCOPED_SAF_OR_ALL_FILES,
        STRICT_SCOPED_SAF,
    }

    data class PermissionPlan(
        val sdkInt: Int,
        val strategy: StorageStrategy,
        val runtimePermissions: List<String>,
        val requiresAllFilesAccessForSharedDir: Boolean,
        val preferSafPicker: Boolean,
        val summary: String,
    )

    /** Returns the recommended storage permission strategy for the given Android API level. */
    fun resolvePermissionPlan(sdkInt: Int = Build.VERSION.SDK_INT): PermissionPlan {
        return when {
            sdkInt <= Build.VERSION_CODES.P -> PermissionPlan(
                sdkInt = sdkInt,
                strategy = StorageStrategy.LEGACY_RUNTIME,
                runtimePermissions = listOf(
                    Manifest.permission.READ_EXTERNAL_STORAGE,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE,
                ),
                requiresAllFilesAccessForSharedDir = false,
                preferSafPicker = false,
                summary = "Android 8–9 uses legacy READ/WRITE_EXTERNAL_STORAGE runtime permissions.",
            )
            sdkInt == Build.VERSION_CODES.Q -> PermissionPlan(
                sdkInt = sdkInt,
                strategy = StorageStrategy.TRANSITIONAL_SCOPED,
                runtimePermissions = listOf(
                    Manifest.permission.READ_EXTERNAL_STORAGE,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE,
                ),
                requiresAllFilesAccessForSharedDir = false,
                preferSafPicker = true,
                summary = "Android 10 uses transitional scoped storage; app-private dirs work without prompts and SAF covers external folders.",
            )
            sdkInt <= Build.VERSION_CODES.S_V2 -> PermissionPlan(
                sdkInt = sdkInt,
                strategy = StorageStrategy.SCOPED_SAF_OR_ALL_FILES,
                runtimePermissions = emptyList(),
                requiresAllFilesAccessForSharedDir = true,
                preferSafPicker = true,
                summary = "Android 11–12 enforces Scoped Storage. Prefer SAF/FolderProvider, or request MANAGE_EXTERNAL_STORAGE only if user picks shared /sdcard/.minecraft.",
            )
            else -> PermissionPlan(
                sdkInt = sdkInt,
                strategy = StorageStrategy.STRICT_SCOPED_SAF,
                runtimePermissions = listOf("android.permission.READ_MEDIA_IMAGES"),
                requiresAllFilesAccessForSharedDir = true,
                preferSafPicker = true,
                summary = "Android 13–15 uses strict Scoped Storage. Zero broad permissions needed for SAF import/export; READ_MEDIA_IMAGES is only for shared screenshot gallery export.",
            )
        }
    }

    /** True when the launcher can read/write its target storage without triggering SecurityException. */
    fun hasStorageAccess(context: Context, useSharedExternalStorage: Boolean): Boolean {
        if (!useSharedExternalStorage) return true // App-private getExternalFilesDir() needs no runtime permission
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            val readOk = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.READ_EXTERNAL_STORAGE,
            ) == PackageManager.PERMISSION_GRANTED
            val writeOk = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.WRITE_EXTERNAL_STORAGE,
            ) == PackageManager.PERMISSION_GRANTED
            readOk && writeOk
        }
    }

    /** Creates the system settings intent for MANAGE_EXTERNAL_STORAGE on Android 11+. */
    fun createManageAllFilesIntent(context: Context): Intent {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent(
                Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                Uri.parse("package:${context.packageName}"),
            )
        } else {
            Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}"),
            )
        }
    }

    /** Verifies whether [file] can be previewed safely as bounded UTF-8 text. */
    fun isSafeEditableTextFile(file: File): Boolean {
        if (!file.isFile) return false
        val ext = file.extension.lowercase()
        return SAFE_TEXT_EXTENSIONS.contains(ext) && file.length() <= MAX_TEXT_PREVIEW_BYTES
    }

    /**
     * Reads a bounded UTF-8 preview from [target] strictly inside [gameDir].
     * Prevents loading massive binary/log files into memory.
     */
    @Throws(SecurityException::class, IOException::class)
    fun readSafeTextPreview(
        gameDir: File,
        target: File,
        maxBytes: Int = MAX_TEXT_PREVIEW_BYTES,
    ): String {
        val canonicalRoot = gameDir.canonicalFile
        val canonicalTarget = target.canonicalFile
        if (!NexoraFileGuard.isInsideDirectory(canonicalTarget, canonicalRoot)) {
            throw SecurityException("Refused to read file outside game directory: ${canonicalTarget.path}")
        }
        if (!canonicalTarget.isFile) {
            throw IOException("Target is not a regular file: ${canonicalTarget.name}")
        }
        val length = canonicalTarget.length().coerceAtMost(maxBytes.toLong()).toInt()
        val buffer = ByteArray(length)
        canonicalTarget.inputStream().use { input ->
            var offset = 0
            while (offset < length) {
                val read = input.read(buffer, offset, length - offset)
                if (read <= 0) break
                offset += read
            }
            return String(buffer, 0, offset, Charsets.UTF_8)
        }
    }

    /**
     * Safely renames a file or directory strictly inside [gameDir] while blocking
     * overwrites, path traversal, and renaming protected Minecraft files.
     */
    @Throws(SecurityException::class, IOException::class)
    fun renameSafely(gameDir: File, source: File, rawNewName: String): File {
        val canonicalRoot = gameDir.canonicalFile
        val canonicalSource = source.canonicalFile
        if (!NexoraFileGuard.isInsideDirectory(canonicalSource, canonicalRoot) || canonicalSource == canonicalRoot) {
            throw SecurityException("Refused to rename path outside game directory")
        }
        if (PROTECTED_GAME_FILES.contains(canonicalSource.name.lowercase())) {
            throw SecurityException("Protected Minecraft file cannot be renamed: ${canonicalSource.name}")
        }
        val safeName = NexoraFileGuard.sanitizeFileName(rawNewName)
        val parent = canonicalSource.parentFile ?: throw IOException("Missing parent directory")
        val destination = File(parent, safeName).canonicalFile
        if (!NexoraFileGuard.isInsideDirectory(destination, canonicalRoot)) {
            throw SecurityException("Destination escapes game directory")
        }
        if (destination.exists()) {
            throw IOException("A file or folder named '$safeName' already exists")
        }
        if (!canonicalSource.renameTo(destination)) {
            throw IOException("Failed to rename '${canonicalSource.name}' to '$safeName'")
        }
        return destination
    }
}
