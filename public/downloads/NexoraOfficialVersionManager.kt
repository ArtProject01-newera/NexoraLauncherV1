/*
 * Nexora Launcher
 * Copyright (C) 2026 Nexora Team
 * Derived from Zalith Launcher 2 (Copyright (C) 2025 MovTery) and Zalith Launcher 2+ (Star1xr)
 *
 * Licensed under the GNU General Public License v3.0 (GPL-3.0).
 * See https://www.gnu.org/licenses/gpl-3.0.txt
 */

package com.movtery.zalithlauncher.game.version.download

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.coroutines.coroutineContext

/**
 * Official Mojang Version Manifest v2 fetcher, SHA-1 metadata validator,
 * local offline cache, resumable component downloader, and Java runtime
 * compatibility checker for Nexora Launcher (Android).
 */
class NexoraOfficialVersionManager(
    private val cacheFile: File,
    private val minecraftDir: File,
) {
    companion object {
        const val MANIFEST_V2_URL = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
        const val USER_AGENT = "NexoraLauncher/1.0.0 (com.nexora.launcher)"
        const val FABRIC_META_URL = "https://meta.fabricmc.net/v2"
        const val QUILT_META_URL = "https://meta.quiltmc.org/v3"
        const val FORGE_PROMOTIONS_URL = "https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json"
        const val NEOFORGE_METADATA_URL = "https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml"
    }

    data class ManifestVersionEntry(
        val id: String,
        val type: String,
        val url: String,
        val time: String,
        val releaseTime: String,
        val sha1: String,
        val complianceLevel: Int,
    )

    data class ManifestSnapshot(
        val latestRelease: String,
        val latestSnapshot: String,
        val versions: List<ManifestVersionEntry>,
        val fromCache: Boolean,
        val offlineFallback: Boolean,
    )

    data class VerifiedMetadata(
        val versionId: String,
        val javaMajor: Int,
        val javaComponent: String,
        val clientUrl: String?,
        val clientSha1: String?,
        val clientSize: Long,
        val assetIndexId: String?,
        val assetIndexUrl: String?,
        val assetIndexSha1: String?,
        val loggingUrl: String?,
        val loggingSha1: String?,
        val libraryCount: Int,
        val rawJson: String,
    )

    /** Fetches ALL official versions from Mojang v2 manifest with offline cache fallback. */
    suspend fun fetchManifest(forceRefresh: Boolean = false): ManifestSnapshot = withContext(Dispatchers.IO) {
        if (!forceRefresh && cacheFile.exists()) {
            val ageMs = System.currentTimeMillis() - cacheFile.lastModified()
            if (ageMs < 10L * 60L * 1000L) {
                return@withContext parseManifest(cacheFile.readText(), fromCache = true, offlineFallback = false)
            }
        }

        try {
            val json = httpGetText(MANIFEST_V2_URL)
            cacheFile.parentFile?.mkdirs()
            cacheFile.writeText(json)
            return@withContext parseManifest(json, fromCache = false, offlineFallback = false)
        } catch (e: IOException) {
            if (cacheFile.exists()) {
                return@withContext parseManifest(cacheFile.readText(), fromCache = true, offlineFallback = true)
            }
            throw e
        }
    }

    /** Downloads a version's metadata JSON and verifies SHA-1 against the manifest entry. */
    suspend fun fetchAndVerifyVersionMetadata(entry: ManifestVersionEntry): VerifiedMetadata = withContext(Dispatchers.IO) {
        val rawJson = httpGetText(entry.url)
        val computedSha1 = sha1OfBytes(rawJson.toByteArray(Charsets.UTF_8))
        if (!computedSha1.equals(entry.sha1, ignoreCase = true)) {
            throw SecurityException(
                "Metadata SHA-1 mismatch for ${entry.id}: expected ${entry.sha1}, got $computedSha1"
            )
        }

        val obj = JSONObject(rawJson)
        val javaObj = obj.optJSONObject("javaVersion")
        val javaMajor = javaObj?.optInt("majorVersion", 8) ?: 8
        val javaComp = javaObj?.optString("component", "legacy-jre-8") ?: "legacy-jre-8"

        val clientObj = obj.optJSONObject("downloads")?.optJSONObject("client")
        val assetObj = obj.optJSONObject("assetIndex")
        val logObj = obj.optJSONObject("logging")?.optJSONObject("client")?.optJSONObject("file")
        val libs = obj.optJSONArray("libraries")

        return@withContext VerifiedMetadata(
            versionId = obj.getString("id"),
            javaMajor = javaMajor,
            javaComponent = javaComp,
            clientUrl = clientObj?.optString("url"),
            clientSha1 = clientObj?.optString("sha1"),
            clientSize = clientObj?.optLong("size", 0L) ?: 0L,
            assetIndexId = assetObj?.optString("id"),
            assetIndexUrl = assetObj?.optString("url"),
            assetIndexSha1 = assetObj?.optString("sha1"),
            loggingUrl = logObj?.optString("url"),
            loggingSha1 = logObj?.optString("sha1"),
            libraryCount = libs?.length() ?: 0,
            rawJson = rawJson,
        )
    }

    /** Resumable Range downloader enforcing SHA-1 verification before atomic rename. */
    suspend fun downloadFileVerified(
        url: String,
        target: File,
        expectedSha1: String,
        onProgress: (received: Long, total: Long) -> Unit = { _, _ -> },
    ): File = withContext(Dispatchers.IO) {
        require(url.startsWith("https://")) { "Only HTTPS official URLs are permitted: $url" }
        val canonicalRoot = minecraftDir.canonicalFile
        val canonicalTarget = target.canonicalFile
        if (!canonicalTarget.path.startsWith(canonicalRoot.path + File.separator)) {
            throw SecurityException("Target escaped Minecraft directory: ${target.path}")
        }

        canonicalTarget.parentFile?.mkdirs()
        val partFile = File(canonicalTarget.parentFile, "${canonicalTarget.name}.nexora.part")
        var existing = if (partFile.exists()) partFile.length() else 0L

        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 30_000
            setRequestProperty("User-Agent", USER_AGENT)
            if (existing > 0L) setRequestProperty("Range", "bytes=$existing-")
        }

        try {
            val code = conn.responseCode
            val resumed = code == 206 && existing > 0L
            if (!resumed && code !in 200..299) {
                throw IOException("Official host returned HTTP $code for $url")
            }
            if (!resumed) {
                existing = 0L
                if (partFile.exists()) partFile.delete()
            }

            val total = if (resumed) existing + conn.contentLengthLong.coerceAtLeast(0L) else conn.contentLengthLong.coerceAtLeast(0L)
            val buffer = ByteArray(16 * 1024)
            var received = existing

            RandomAccessFile(partFile, "rw").use { raf ->
                if (resumed) raf.seek(existing) else raf.setLength(0L)
                conn.inputStream.use { input ->
                    while (true) {
                        coroutineContext.ensureActive()
                        val read = input.read(buffer)
                        if (read <= 0) break
                        raf.write(buffer, 0, read)
                        received += read
                        onProgress(received, total.coerceAtLeast(received))
                    }
                }
            }

            val computedSha1 = sha1OfFile(partFile)
            if (!computedSha1.equals(expectedSha1, ignoreCase = true)) {
                partFile.delete()
                throw IOException("SHA-1 verification failed for ${target.name}: expected $expectedSha1, got $computedSha1")
            }

            if (canonicalTarget.exists()) canonicalTarget.delete()
            if (!partFile.renameTo(canonicalTarget)) {
                partFile.copyTo(canonicalTarget, overwrite = true)
                partFile.delete()
            }
            return@withContext canonicalTarget
        } finally {
            conn.disconnect()
        }
    }

    private fun parseManifest(jsonText: String, fromCache: Boolean, offlineFallback: Boolean): ManifestSnapshot {
        val root = JSONObject(jsonText)
        val latest = root.getJSONObject("latest")
        val arr = root.getJSONArray("versions")
        val list = ArrayList<ManifestVersionEntry>(arr.length())
        for (i in 0 until arr.length()) {
            val v = arr.getJSONObject(i)
            list.add(
                ManifestVersionEntry(
                    id = v.getString("id"),
                    type = v.getString("type"),
                    url = v.getString("url"),
                    time = v.getString("time"),
                    releaseTime = v.getString("releaseTime"),
                    sha1 = v.getString("sha1"),
                    complianceLevel = v.optInt("complianceLevel", 0),
                )
            )
        }
        return ManifestSnapshot(
            latestRelease = latest.getString("release"),
            latestSnapshot = latest.getString("snapshot"),
            versions = list,
            fromCache = fromCache,
            offlineFallback = offlineFallback,
        )
    }

    private fun httpGetText(urlString: String): String {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 20_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", USER_AGENT)
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IOException("HTTP $code from $urlString")
            }
            return conn.inputStream.bufferedReader().use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun sha1OfBytes(bytes: ByteArray): String {
        return MessageDigest.getInstance("SHA-1").digest(bytes).joinToString("") { "%02x".format(it) }
    }

    private fun sha1OfFile(file: File): String {
        val md = MessageDigest.getInstance("SHA-1")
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
