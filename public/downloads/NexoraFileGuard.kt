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

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.security.MessageDigest
import java.util.UUID
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream

/**
 * Security, Minecraft Java directory layout, ZipSlip/Zip-Bomb protection,
 * confirmation-gated deletion, and Android Storage Access Framework (SAF)
 * helpers for Nexora Launcher Phase 9 Game Management.
 */
object NexoraFileGuard {

    /** Canonical Minecraft Java subdirectories preserved per game instance. */
    val MINECRAFT_JAVA_DIRS: List<String> = listOf(
        "mods",
        "resourcepacks",
        "shaderpacks",
        "screenshots",
        "saves",
        "config",
        "logs",
        "crash-reports",
        "versions",
        "libraries",
        "assets",
        "nexora_backups/worlds",
    )

    /** Hard caps to mitigate ZIP bombs and archive exhaustion attacks. */
    const val MAX_ZIP_ENTRIES: Int = 20_000
    const val MAX_ZIP_UNCOMPRESSED_BYTES: Long = 2L * 1024L * 1024L * 1024L // 2 GiB
    const val MAX_SINGLE_ENTRY_BYTES: Long = 512L * 1024L * 1024L // 512 MiB

    /** FolderProvider authority declared in AndroidManifest.xml. */
    const val DOCUMENTS_AUTHORITY_SUFFIX: String = ".document.provider"

    enum class ContentCategory(val relativeDir: String) {
        MOD("mods"),
        RESOURCE_PACK("resourcepacks"),
        SHADER_PACK("shaderpacks"),
        SCREENSHOT("screenshots"),
        WORLD("saves"),
        BACKUP("nexora_backups/worlds"),
        UNKNOWN(""),
    }

    /**
     * Explicit token that must be issued after a user confirms deletion in UI.
     * Prevents accidental or silent removal of user mods, packs, screenshots, or worlds.
     */
    data class DeletionConfirmation(
        val tokenId: String = UUID.randomUUID().toString(),
        val targetCanonicalPath: String,
        val targetDisplayName: String,
        val category: ContentCategory,
        val confirmedAtEpochMs: Long,
    )

    data class ZipInspectionReport(
        val entryCount: Int,
        val estimatedBytes: Long,
        val detectedCategory: ContentCategory,
        val hasPathTraversal: Boolean,
        val sampleEntries: List<String>,
    )

    /** Ensures the canonical Minecraft Java directory structure exists under [gameDir]. */
    fun ensureMinecraftDirectoryLayout(gameDir: File): Map<String, File> {
        val canonicalRoot = gameDir.canonicalFile
        if (!canonicalRoot.exists() && !canonicalRoot.mkdirs()) {
            throw IOException("Failed to create game directory: ${canonicalRoot.path}")
        }
        val created = LinkedHashMap<String, File>()
        for (rel in MINECRAFT_JAVA_DIRS) {
            val dir = File(canonicalRoot, rel).canonicalFile
            require(isInsideDirectory(dir, canonicalRoot)) {
                "Directory escaped game root: $rel"
            }
            if (!dir.exists()) {
                dir.mkdirs()
            }
            created[rel] = dir
        }
        return created
    }

    /** Verifies that [target] resolves strictly inside [baseDir] (prevents path traversal / ZipSlip). */
    fun isInsideDirectory(target: File, baseDir: File): Boolean {
        return runCatching {
            val basePath = baseDir.canonicalFile.path
            val targetPath = target.canonicalFile.path
            targetPath == basePath || targetPath.startsWith(basePath + File.separator)
        }.getOrDefault(false)
    }

    /** Sanitizes a user-supplied filename for safe storage across Android/FAT/ext4 filesystems. */
    fun sanitizeFileName(rawName: String, fallback: String = "nexora_export"): String {
        val cleaned = rawName.trim()
            .replace(Regex("""[\\/:*?"<>|\u0000-\u001F]"""), "_")
            .replace(Regex("""\.{2,}"""), ".")
            .trim('.', ' ', '_')
            .take(96)
        return cleaned.ifEmpty { fallback }
    }

    /**
     * Deletes a file or directory ONLY when backed by a matching [DeletionConfirmation]
     * and confined strictly inside [gameDir].
     */
    @Throws(SecurityException::class, IOException::class)
    fun deleteWithConfirmation(
        gameDir: File,
        target: File,
        confirmation: DeletionConfirmation,
    ): Boolean {
        val canonicalRoot = gameDir.canonicalFile
        val canonicalTarget = target.canonicalFile

        if (!isInsideDirectory(canonicalTarget, canonicalRoot) || canonicalTarget == canonicalRoot) {
            throw SecurityException("Refused to delete path outside game directory: ${canonicalTarget.path}")
        }
        if (confirmation.targetCanonicalPath != canonicalTarget.path) {
            throw SecurityException("Deletion confirmation token does not match target file")
        }
        if (confirmation.confirmedAtEpochMs <= 0L) {
            throw SecurityException("Deletion requires explicit user confirmation")
        }
        if (!canonicalTarget.exists()) return false
        return if (canonicalTarget.isDirectory) {
            canonicalTarget.deleteRecursively()
        } else {
            canonicalTarget.delete()
        }
    }

    /**
     * Inspects a ZIP stream without writing anything to disk and detects the
     * Minecraft Java content type (mod, resource pack, shader pack, or world).
     */
    @Throws(IOException::class)
    fun inspectZipStream(inputStream: InputStream): ZipInspectionReport {
        var entryCount = 0
        var totalEstimated = 0L
        var hasTraversal = false
        var hasModMetadata = false
        var hasPackMcmeta = false
        var hasShadersDir = false
        var hasLevelDat = false
        val samples = ArrayList<String>(12)

        ZipInputStream(inputStream).use { zis ->
            while (true) {
                val entry: ZipEntry = zis.nextEntry ?: break
                entryCount++
                if (entryCount > MAX_ZIP_ENTRIES) {
                    throw IOException("ZIP archive exceeds maximum entry count ($MAX_ZIP_ENTRIES)")
                }
                val name = entry.name.replace('\\', '/')
                if (name.startsWith("/") || name.contains("../") || name == "..") {
                    hasTraversal = true
                }
                if (samples.size < 12) samples.add(name)

                val lower = name.lowercase()
                if (lower == "fabric.mod.json" || lower == "meta-inf/mods.toml" || lower == "meta-inf/neoforge.mods.toml" || lower == "mcmod.info") {
                    hasModMetadata = true
                }
                if (lower == "pack.mcmeta") {
                    hasPackMcmeta = true
                }
                if (lower.startsWith("shaders/") || lower.contains("/shaders/")) {
                    hasShadersDir = true
                }
                if (lower == "level.dat" || lower.endsWith("/level.dat")) {
                    hasLevelDat = true
                }

                if (entry.size > 0L) {
                    totalEstimated += entry.size
                }
                zis.closeEntry()
            }
        }

        val category = when {
            hasLevelDat -> ContentCategory.WORLD
            hasShadersDir -> ContentCategory.SHADER_PACK
            hasModMetadata -> ContentCategory.MOD
            hasPackMcmeta -> ContentCategory.RESOURCE_PACK
            else -> ContentCategory.UNKNOWN
        }

        return ZipInspectionReport(
            entryCount = entryCount,
            estimatedBytes = totalEstimated,
            detectedCategory = category,
            hasPathTraversal = hasTraversal,
            sampleEntries = samples,
        )
    }

    /**
     * Extracts a ZIP stream safely into [destDir] with ZipSlip canonical path
     * checks and strict entry/byte caps.
     */
    @Throws(IOException::class, SecurityException::class)
    fun extractZipSafely(inputStream: InputStream, destDir: File): Int {
        val canonicalDest = destDir.canonicalFile
        if (!canonicalDest.exists() && !canonicalDest.mkdirs()) {
            throw IOException("Could not create extraction destination: ${canonicalDest.path}")
        }

        var entryCount = 0
        var totalWritten = 0L
        val buffer = ByteArray(16 * 1024)

        ZipInputStream(inputStream).use { zis ->
            while (true) {
                val entry: ZipEntry = zis.nextEntry ?: break
                entryCount++
                if (entryCount > MAX_ZIP_ENTRIES) {
                    throw IOException("ZIP archive exceeds maximum entry count ($MAX_ZIP_ENTRIES)")
                }

                val outFile = File(canonicalDest, entry.name)
                if (!isInsideDirectory(outFile, canonicalDest)) {
                    throw SecurityException("Blocked ZipSlip path traversal entry: ${entry.name}")
                }

                if (entry.isDirectory) {
                    if (!outFile.exists()) outFile.mkdirs()
                } else {
                    outFile.parentFile?.let { parent ->
                        if (!parent.exists()) parent.mkdirs()
                    }
                    var entryWritten = 0L
                    outFile.outputStream().use { fos ->
                        while (true) {
                            val read = zis.read(buffer)
                            if (read <= 0) break
                            entryWritten += read
                            totalWritten += read
                            if (entryWritten > MAX_SINGLE_ENTRY_BYTES) {
                                throw IOException("ZIP entry exceeds single-file cap: ${entry.name}")
                            }
                            if (totalWritten > MAX_ZIP_UNCOMPRESSED_BYTES) {
                                throw IOException("ZIP archive exceeds maximum extracted size (2 GiB)")
                            }
                            fos.write(buffer, 0, read)
                        }
                    }
                }
                zis.closeEntry()
            }
        }
        return entryCount
    }

    /** Computes a lowercase hex SHA-1 digest for integrity verification of backups/exports. */
    fun computeSha1(file: File): String {
        val digest = MessageDigest.getInstance("SHA-1")
        val buffer = ByteArray(16 * 1024)
        file.inputStream().use { input ->
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    /**
     * Copies a file to a Storage Access Framework (SAF) Uri opened via
     * [Intent.ACTION_CREATE_DOCUMENT] or [DocumentsContract].
     */
    @Throws(IOException::class)
    fun exportFileToSafUri(context: Context, sourceFile: File, targetUri: Uri): Long {
        val output: OutputStream = context.contentResolver.openOutputStream(targetUri, "wt")
            ?: throw IOException("Unable to open SAF output stream for $targetUri")
        var copied = 0L
        output.use { out ->
            sourceFile.inputStream().use { input ->
                val buffer = ByteArray(16 * 1024)
                while (true) {
                    val read = input.read(buffer)
                    if (read <= 0) break
                    out.write(buffer, 0, read)
                    copied += read
                }
            }
        }
        return copied
    }

    /** True when Android Scoped Storage restrictions apply and SAF should be preferred. */
    fun shouldPreferSaf(): Boolean {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
            !Environment.isExternalStorageManager()
    }

    /** Builds a standard SAF intent for importing ZIPs, JARs, PNGs, or modpacks. */
    fun createImportDocumentIntent(mimeTypes: Array<String> = arrayOf("application/zip", "application/java-archive", "*/*")): Intent {
        return Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    /** Builds a standard SAF intent for choosing an external game directory tree. */
    fun createSelectGameDirectoryIntent(): Intent {
        return Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
            )
        }
    }

    /** Builds a standard SAF intent for exporting a backup or file cleanly without broad permissions. */
    fun createExportDocumentIntent(fileName: String, mimeType: String = "application/zip"): Intent {
        return Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mimeType
            putExtra(Intent.EXTRA_TITLE, sanitizeFileName(fileName))
        }
    }

    /** Builds the FolderProvider URI used by Android's Files app / SAF picker. */
    fun buildFolderProviderAuthority(context: Context): String {
        return context.packageName + DOCUMENTS_AUTHORITY_SUFFIX
    }
}
