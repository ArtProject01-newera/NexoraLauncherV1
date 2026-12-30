/*
 * Nexora Launcher
 * Copyright (C) 2026 Nexora Team
 * Derived from Zalith Launcher 2 (Copyright (C) 2025 MovTery) and Zalith Launcher 2+ (Star1xr)
 *
 * Licensed under the GNU General Public License v3.0 (GPL-3.0).
 */

package com.movtery.zalithlauncher.game.content

import com.movtery.zalithlauncher.game.files.NexoraFileGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.coroutines.coroutineContext

/**
 * Atomic, hash-verified, resumable content downloader for Android.
 *
 * Guarantees:
 * - Only downloads from official trusted HTTPS hosts.
 * - Supports HTTP Range resume (.part file) when server advertises Accept-Ranges: bytes.
 * - Computes SHA-1 & SHA-512 BEFORE renaming .part -> final filename.
 * - Deletes corrupt .part files on checksum mismatch (never marks corrupt download successful).
 */
class NexoraContentDownloadManager {

    data class DownloadRequest(
        val url: String,
        val targetFile: File,
        val gameDir: File,
        val expectedSha1: String? = null,
        val expectedSha512: String? = null,
    )

    data class DownloadResult(
        val file: File,
        val bytesWritten: Long,
        val sha1: String,
        val sha512: String,
        val resumed: Boolean,
    )

    suspend fun downloadAndVerify(
        request: DownloadRequest,
        onProgress: (receivedBytes: Long, totalBytes: Long, speedBytesPerSec: Long) -> Unit = { _, _, _ -> },
    ): DownloadResult = withContext(Dispatchers.IO) {
        if (!NexoraCompatibilityEngine.isTrustedDownloadUrl(request.url)) {
            throw SecurityException("Blocked untrusted content download host: ${request.url}")
        }
        if (!NexoraFileGuard.isInsideDirectory(request.targetFile, request.gameDir)) {
            throw SecurityException("Target path escapes game directory: ${request.targetFile.path}")
        }

        request.targetFile.parentFile?.let { parent ->
            if (!parent.exists() && !parent.mkdirs()) {
                throw IOException("Failed to create directory: ${parent.path}")
            }
        }

        val partFile = File(request.targetFile.parentFile, "${request.targetFile.name}.nexora.part")
        var existingBytes = if (partFile.exists()) partFile.length() else 0L

        val conn = (URL(request.url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 30_000
            setRequestProperty("User-Agent", NexoraContentApiClient.USER_AGENT)
            if (existingBytes > 0L) {
                setRequestProperty("Range", "bytes=$existingBytes-")
            }
        }

        var resumed = false
        try {
            val code = conn.responseCode
            if (code == 206 && existingBytes > 0L) {
                resumed = true
            } else if (code in 200..299) {
                existingBytes = 0L
                if (partFile.exists()) partFile.delete()
            } else {
                throw IOException("Download CDN returned HTTP $code")
            }

            val contentLen = conn.contentLengthLong.coerceAtLeast(0L)
            val totalBytes = if (resumed) existingBytes + contentLen else contentLen

            val buffer = ByteArray(16 * 1024)
            var received = existingBytes
            var sampleTimeNs = System.nanoTime()
            var sampleBytes = received

            RandomAccessFile(partFile, "rw").use { raf ->
                if (resumed) raf.seek(existingBytes) else raf.setLength(0L)
                conn.inputStream.use { input ->
                    while (true) {
                        coroutineContext.ensureActive()
                        val read = input.read(buffer)
                        if (read <= 0) break
                        raf.write(buffer, 0, read)
                        received += read

                        val nowNs = System.nanoTime()
                        val elapsedSec = (nowNs - sampleTimeNs) / 1_000_000_000.0
                        if (elapsedSec >= 0.25) {
                            val speed = ((received - sampleBytes) / elapsedSec).toLong().coerceAtLeast(0L)
                            sampleTimeNs = nowNs
                            sampleBytes = received
                            onProgress(received, totalBytes.coerceAtLeast(received), speed)
                        }
                    }
                }
            }

            val sha1 = digestFile(partFile, "SHA-1")
            val sha512 = digestFile(partFile, "SHA-512")

            if (!request.expectedSha512.isNullOrBlank() && !sha512.equals(request.expectedSha512, ignoreCase = true)) {
                partFile.delete()
                throw IOException("SHA-512 mismatch: expected ${request.expectedSha512.take(12)}…, got ${sha512.take(12)}…")
            }
            if (!request.expectedSha1.isNullOrBlank() && !sha1.equals(request.expectedSha1, ignoreCase = true)) {
                partFile.delete()
                throw IOException("SHA-1 mismatch: expected ${request.expectedSha1.take(12)}…, got ${sha1.take(12)}…")
            }

            if (request.targetFile.exists()) request.targetFile.delete()
            if (!partFile.renameTo(request.targetFile)) {
                partFile.copyTo(request.targetFile, overwrite = true)
                partFile.delete()
            }

            onProgress(received, received, 0L)
            return@withContext DownloadResult(
                file = request.targetFile,
                bytesWritten = received,
                sha1 = sha1,
                sha512 = sha512,
                resumed = resumed,
            )
        } finally {
            conn.disconnect()
        }
    }

    private fun digestFile(file: File, algorithm: String): String {
        val md = MessageDigest.getInstance(algorithm)
        val buffer = ByteArray(16 * 1024)
        file.inputStream().use { input ->
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                md.update(buffer, 0, read)
            }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }
}
