/*
 * Nexora Launcher
 * Copyright (C) 2026 Nexora Team
 * Derived from Zalith Launcher 2 (Copyright (C) 2025 MovTery) and Zalith Launcher 2+ (Star1xr)
 *
 * Licensed under the GNU General Public License v3.0 (GPL-3.0).
 * See https://www.gnu.org/licenses/gpl-3.0.txt
 */

package com.movtery.zalithlauncher.game.content

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap

/**
 * Official Content Provider REST client for Nexora Launcher (Android).
 *
 * - Primary: Modrinth REST API v2 (https://api.modrinth.com/v2)
 * - Secondary: CurseForge API v1 routed strictly via a secure backend proxy
 *   so NO CurseForge API key is ever embedded inside the public APK.
 */
class NexoraContentApiClient(
    private val curseForgeProxyBaseUrl: String? = null,
    private val connectTimeoutMs: Int = 12_000,
    private val readTimeoutMs: Int = 20_000,
) {
    companion object {
        const val MODRINTH_API_BASE = "https://api.modrinth.com/v2"
        const val USER_AGENT = "NexoraLauncher/1.0.0 (com.nexora.launcher; contact@nexoralauncher.local)"
        private const val SEARCH_TTL_MS = 5L * 60L * 1000L
        private const val DETAIL_TTL_MS = 10L * 60L * 1000L
        private const val MAX_RETRIES = 2
    }

    private data class CacheEntry(val body: String, val expiresAtMs: Long)

    @Volatile
    var lastRateLimitRemaining: Int? = null
        private set

    private val responseCache = ConcurrentHashMap<String, CacheEntry>()

    fun clearCache() {
        responseCache.clear()
    }

    /** Official Modrinth /v2/search endpoint with facets, sort index, and pagination. */
    suspend fun searchModrinth(
        query: String,
        projectType: String?,
        mcVersion: String?,
        loader: String?,
        category: String?,
        author: String?,
        index: String = "downloads",
        offset: Int = 0,
        limit: Int = 20,
        bypassCache: Boolean = false,
    ): String {
        val facets = mutableListOf<String>()
        if (!projectType.isNullOrBlank() && projectType != "all") {
            facets.add("[\"project_type:${escapeJson(projectType)}\"]")
        }
        if (!mcVersion.isNullOrBlank() && mcVersion != "all") {
            facets.add("[\"versions:${escapeJson(mcVersion)}\"]")
        }
        if (!loader.isNullOrBlank() && loader != "all") {
            facets.add("[\"categories:${escapeJson(loader)}\"]")
        }
        if (!category.isNullOrBlank() && category != "all") {
            facets.add("[\"categories:${escapeJson(category)}\"]")
        }
        if (!author.isNullOrBlank()) {
            facets.add("[\"author:${escapeJson(author.trim())}\"]")
        }

        val params = linkedMapOf(
            "index" to index,
            "offset" to offset.coerceAtLeast(0).toString(),
            "limit" to limit.coerceIn(1, 50).toString(),
        )
        if (query.isNotBlank()) params["query"] = query.trim()
        if (facets.isNotEmpty()) params["facets"] = "[${facets.joinToString(",")}]"

        val qs = params.entries.joinToString("&") { (k, v) ->
            "${URLEncoder.encode(k, "UTF-8")}=${URLEncoder.encode(v, "UTF-8")}"
        }
        return getWithCacheAndRetry("$MODRINTH_API_BASE/search?$qs", SEARCH_TTL_MS, bypassCache)
    }

    suspend fun getModrinthProject(idOrSlug: String): String {
        val encoded = URLEncoder.encode(idOrSlug, "UTF-8")
        return getWithCacheAndRetry("$MODRINTH_API_BASE/project/$encoded", DETAIL_TTL_MS, false)
    }

    suspend fun getModrinthVersions(idOrSlug: String): String {
        val encoded = URLEncoder.encode(idOrSlug, "UTF-8")
        return getWithCacheAndRetry("$MODRINTH_API_BASE/project/$encoded/version", DETAIL_TTL_MS, false)
    }

    suspend fun getModrinthVersionById(versionId: String): String {
        val encoded = URLEncoder.encode(versionId, "UTF-8")
        return getWithCacheAndRetry("$MODRINTH_API_BASE/version/$encoded", DETAIL_TTL_MS, false)
    }

    /** Routes CurseForge queries strictly through a configured HTTPS backend proxy. */
    suspend fun searchCurseForgeViaProxy(
        classId: Int,
        searchFilter: String,
        gameVersion: String?,
        index: Int = 0,
        pageSize: Int = 20,
    ): String {
        val base = curseForgeProxyBaseUrl?.trimEnd('/')
            ?: throw IllegalStateException("CurseForge backend proxy URL is not configured.")
        require(base.startsWith("https://")) {
            "CurseForge backend proxy must use HTTPS."
        }
        val params = linkedMapOf(
            "gameId" to "432",
            "classId" to classId.toString(),
            "index" to index.coerceAtLeast(0).toString(),
            "pageSize" to pageSize.coerceIn(1, 50).toString(),
        )
        if (searchFilter.isNotBlank()) params["searchFilter"] = searchFilter.trim()
        if (!gameVersion.isNullOrBlank()) params["gameVersion"] = gameVersion

        val qs = params.entries.joinToString("&") { (k, v) ->
            "${URLEncoder.encode(k, "UTF-8")}=${URLEncoder.encode(v, "UTF-8")}"
        }
        return getWithCacheAndRetry("$base/v1/mods/search?$qs", SEARCH_TTL_MS, false)
    }

    private suspend fun getWithCacheAndRetry(
        urlString: String,
        ttlMs: Long,
        bypassCache: Boolean,
    ): String = withContext(Dispatchers.IO) {
        if (!bypassCache) {
            val cached = responseCache[urlString]
            if (cached != null && System.currentTimeMillis() < cached.expiresAtMs) {
                return@withContext cached.body
            }
        }

        var lastError: Exception? = null
        for (attempt in 0..MAX_RETRIES) {
            val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", USER_AGENT)
            }
            try {
                val code = conn.responseCode
                conn.getHeaderField("x-ratelimit-remaining")?.toIntOrNull()?.let {
                    lastRateLimitRemaining = it
                }

                if (code == 429) {
                    val waitSec = (conn.getHeaderField("retry-after")?.toLongOrNull() ?: 2L).coerceIn(1L, 10L)
                    if (attempt < MAX_RETRIES) {
                        delay(waitSec * 1000L)
                        continue
                    }
                    throw IOException("Provider rate limit reached (HTTP 429). Retry after ${waitSec}s.")
                }

                if (code in 500..599 && attempt < MAX_RETRIES) {
                    delay(500L * (1L shl attempt))
                    continue
                }

                if (code !in 200..299) {
                    val errText = conn.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                    throw IOException("Content API HTTP $code: ${errText.take(160)}")
                }

                val body = conn.inputStream.bufferedReader().use { it.readText() }
                responseCache[urlString] = CacheEntry(body, System.currentTimeMillis() + ttlMs)
                return@withContext body
            } catch (e: IOException) {
                lastError = e
                if (attempt < MAX_RETRIES) {
                    delay(400L * (1L shl attempt))
                }
            } finally {
                conn.disconnect()
            }
        }
        throw lastError ?: IOException("Unknown content API error")
    }

    private fun escapeJson(value: String): String {
        return value.replace("\\", "\\\\").replace("\"", "\\\"")
    }
}
