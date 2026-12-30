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

import java.io.File
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.Deflater
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Atomic Minecraft Java world backup and non-destructive restore manager.
 *
 * Stores compressed backups inside `<gameDir>/nexora_backups/worlds/` with
 * SHA-1 verification and creates an automatic pre-restore safety snapshot
 * before replacing an existing world folder inside `<gameDir>/saves/`.
 */
object NexoraWorldBackupManager {

    const val SAVES_DIR_NAME = "saves"
    const val BACKUPS_RELATIVE_DIR = "nexora_backups/worlds"

    data class WorldBackupRecord(
        val backupFile: File,
        val worldFolderName: String,
        val createdAtEpochMs: Long,
        val sizeBytes: Long,
        val sha1: String,
        val entryCount: Int,
    )

    data class RestoreResult(
        val restoredWorldDir: File,
        val preRestoreSafetyBackup: WorldBackupRecord?,
        val extractedEntries: Int,
    )

    /** Lists valid Minecraft Java world directories containing `level.dat`. */
    fun listWorlds(gameDir: File): List<File> {
        val savesDir = File(gameDir, SAVES_DIR_NAME)
        if (!savesDir.isDirectory) return emptyList()
        return savesDir.listFiles()
            ?.filter { it.isDirectory && File(it, "level.dat").isFile }
            ?.sortedByDescending { it.lastModified() }
            ?: emptyList()
    }

    /** Creates an atomic `.zip` backup of `saves/<worldFolderName>` with SHA-1 checksum. */
    @Throws(IOException::class, SecurityException::class)
    fun createBackup(
        gameDir: File,
        worldFolderName: String,
        labelSuffix: String = "",
    ): WorldBackupRecord {
        val canonicalRoot = gameDir.canonicalFile
        val savesDir = File(canonicalRoot, SAVES_DIR_NAME).canonicalFile
        val worldDir = File(savesDir, worldFolderName).canonicalFile

        if (!NexoraFileGuard.isInsideDirectory(worldDir, savesDir) || !worldDir.isDirectory) {
            throw SecurityException("Invalid Minecraft world directory: $worldFolderName")
        }
        if (!File(worldDir, "level.dat").isFile) {
            throw IOException("World '$worldFolderName' is missing level.dat")
        }

        val backupsDir = File(canonicalRoot, BACKUPS_RELATIVE_DIR).canonicalFile
        if (!backupsDir.exists() && !backupsDir.mkdirs()) {
            throw IOException("Failed to create backups directory: ${backupsDir.path}")
        }

        val stamp = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())
        val safeWorld = NexoraFileGuard.sanitizeFileName(worldFolderName, "world")
        val safeSuffix = if (labelSuffix.isBlank()) "" else "-${NexoraFileGuard.sanitizeFileName(labelSuffix)}"
        val finalFile = File(backupsDir, "${safeWorld}-${stamp}${safeSuffix}.zip")
        val tempFile = File(backupsDir, "${finalFile.name}.tmp")

        var entryCount = 0
        try {
            ZipOutputStream(tempFile.outputStream().buffered()).use { zos ->
                zos.setLevel(Deflater.DEFAULT_COMPRESSION)
                val basePrefix = worldDir.path + File.separator
                worldDir.walkTopDown().forEach { item ->
                    if (item == worldDir) return@forEach
                    val relPath = item.path.removePrefix(basePrefix).replace(File.separatorChar, '/')
                    // Avoid copying Minecraft runtime lock file into snapshot
                    if (relPath == "session.lock") return@forEach
                    if (item.isDirectory) {
                        zos.putNextEntry(ZipEntry("$worldFolderName/$relPath/"))
                        zos.closeEntry()
                    } else if (item.isFile) {
                        zos.putNextEntry(ZipEntry("$worldFolderName/$relPath"))
                        item.inputStream().use { input -> input.copyTo(zos, bufferSize = 16 * 1024) }
                        zos.closeEntry()
                        entryCount++
                    }
                }
            }
            if (finalFile.exists() && !finalFile.delete()) {
                throw IOException("Could not replace existing backup file: ${finalFile.name}")
            }
            if (!tempFile.renameTo(finalFile)) {
                throw IOException("Could not finalize backup archive: ${finalFile.name}")
            }
        } catch (t: Throwable) {
            if (tempFile.exists()) tempFile.delete()
            throw t
        }

        return WorldBackupRecord(
            backupFile = finalFile,
            worldFolderName = worldFolderName,
            createdAtEpochMs = finalFile.lastModified(),
            sizeBytes = finalFile.length(),
            sha1 = NexoraFileGuard.computeSha1(finalFile),
            entryCount = entryCount,
        )
    }

    /**
     * Restores a world backup archive into `saves/<targetWorldName>`.
     *
     * Always creates an automatic pre-restore safety backup when overwriting
     * an existing world so user progress is never silently lost.
     */
    @Throws(IOException::class, SecurityException::class)
    fun restoreBackup(
        gameDir: File,
        backupZip: File,
        targetWorldName: String,
        createSafetySnapshot: Boolean = true,
        expectedSha1: String? = null,
    ): RestoreResult {
        val canonicalRoot = gameDir.canonicalFile
        val backupsDir = File(canonicalRoot, BACKUPS_RELATIVE_DIR).canonicalFile
        val canonicalBackup = backupZip.canonicalFile

        if (!NexoraFileGuard.isInsideDirectory(canonicalBackup, backupsDir) || !canonicalBackup.isFile) {
            throw SecurityException("Backup file must reside inside $BACKUPS_RELATIVE_DIR")
        }

        if (!expectedSha1.isNullOrBlank()) {
            val actualSha1 = NexoraFileGuard.computeSha1(canonicalBackup)
            if (!actualSha1.equals(expectedSha1, ignoreCase = true)) {
                throw IOException("Backup integrity check failed (expected SHA-1 $expectedSha1, got $actualSha1)")
            }
        }

        val savesDir = File(canonicalRoot, SAVES_DIR_NAME).canonicalFile
        if (!savesDir.exists()) savesDir.mkdirs()
        val safeTargetName = NexoraFileGuard.sanitizeFileName(targetWorldName, "restored_world")
        val targetWorldDir = File(savesDir, safeTargetName).canonicalFile
        if (!NexoraFileGuard.isInsideDirectory(targetWorldDir, savesDir)) {
            throw SecurityException("Restore target escapes saves/ directory")
        }

        // Pre-flight inspection blocks ZipSlip archives before touching disk
        val inspection = canonicalBackup.inputStream().use { NexoraFileGuard.inspectZipStream(it) }
        if (inspection.hasPathTraversal) {
            throw SecurityException("Backup archive contains unsafe path traversal entries")
        }

        // Extract into a staging directory first to keep restore atomic
        val stagingDir = File(savesDir, ".nexora_restore_stage_${System.currentTimeMillis()}").canonicalFile
        val extracted = try {
            canonicalBackup.inputStream().use { NexoraFileGuard.extractZipSafely(it, stagingDir) }
        } catch (t: Throwable) {
            stagingDir.deleteRecursively()
            throw t
        }

        val innerRoot = resolveWorldRoot(stagingDir)
            ?: run {
                stagingDir.deleteRecursively()
                throw IOException("Backup archive does not contain a valid level.dat")
            }

        var safetySnapshot: WorldBackupRecord? = null
        if (targetWorldDir.exists()) {
            if (createSafetySnapshot && File(targetWorldDir, "level.dat").isFile) {
                safetySnapshot = createBackup(canonicalRoot, safeTargetName, labelSuffix = "pre-restore")
            }
            val oldBackupDir = File(savesDir, ".nexora_old_${System.currentTimeMillis()}").canonicalFile
            if (!targetWorldDir.renameTo(oldBackupDir)) {
                stagingDir.deleteRecursively()
                throw IOException("Could not move existing world before restore")
            }
            if (!innerRoot.renameTo(targetWorldDir)) {
                // Roll back original world immediately on error
                oldBackupDir.renameTo(targetWorldDir)
                stagingDir.deleteRecursively()
                throw IOException("Could not finalize restored world; original world rolled back")
            }
            oldBackupDir.deleteRecursively()
        } else if (!innerRoot.renameTo(targetWorldDir)) {
            stagingDir.deleteRecursively()
            throw IOException("Could not move restored world into saves/")
        }

        stagingDir.deleteRecursively()
        return RestoreResult(
            restoredWorldDir = targetWorldDir,
            preRestoreSafetyBackup = safetySnapshot,
            extractedEntries = extracted,
        )
    }

    /** Finds either the root itself or the single top-level folder containing `level.dat`. */
    private fun resolveWorldRoot(stagingDir: File): File? {
        if (File(stagingDir, "level.dat").isFile) return stagingDir
        val children = stagingDir.listFiles()?.filter { it.isDirectory } ?: return null
        return children.firstOrNull { File(it, "level.dat").isFile }
    }
}
