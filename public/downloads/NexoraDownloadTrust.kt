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

package com.movtery.zalithlauncher.game.version.download

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.movtery.zalithlauncher.coroutine.TaskSystem
import com.movtery.zalithlauncher.game.path.getAssetsHome
import com.movtery.zalithlauncher.game.path.getLibrariesHome
import com.movtery.zalithlauncher.game.version.installed.Version
import com.movtery.zalithlauncher.game.versioninfo.MinecraftVersions
import com.movtery.zalithlauncher.game.versioninfo.models.GameManifest
import com.movtery.zalithlauncher.utils.file.checkZip
import com.movtery.zalithlauncher.utils.file.compareSHA1
import com.movtery.zalithlauncher.utils.logging.Logger
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.net.URI

private const val TAG = "NexoraDownloadTrust"

/**
 * Trusted HTTPS host allowlist, official metadata refresh, and file integrity
 * verification for Nexora Launcher's Minecraft Version Manager.
 */
object NexoraDownloadTrust {
    private val TRUSTED_HOSTS = setOf(
        // Official Mojang / Microsoft game metadata, assets & libraries
        "piston-meta.mojang.com",
        "piston-data.mojang.com",
        "launchermeta.mojang.com",
        "launcher.mojang.com",
        "resources.download.minecraft.net",
        "libraries.minecraft.net",
        // Official ModLoaders
        "meta.fabricmc.net",
        "maven.fabricmc.net",
        "meta.quiltmc.org",
        "maven.quiltmc.org",
        "meta.legacyfabric.net",
        "maven.legacyfabric.net",
        "meta.babric.glass-launcher.net",
        "files.minecraftforge.net",
        "maven.minecraftforge.net",
        "maven.neoforged.net",
        "optifine.net",
        "optifined.net",
        // Upstream-supported metadata / mirror hosts
        "hmcl-dev.github.io",
        "bmclapi2.bangbang93.com",
        "maven.creeperhost.net",
    )

    private val IPV4_REGEX = Regex("^\\d{1,3}(\\.\\d{1,3}){3}$")

    fun isTrustedDownloadUrl(rawUrl: String): Boolean {
        val trimmed = rawUrl.trim()
        if (trimmed.isEmpty()) return false
        return try {
            val uri = URI(trimmed)
            if (!uri.scheme.equals("https", ignoreCase = true)) return false
            val host = uri.host?.lowercase()?.removeSuffix(".") ?: return false
            if (host == "localhost" || host.startsWith("127.") || IPV4_REGEX.matches(host)) {
                return false
            }
            TRUSTED_HOSTS.any { allowed -> host == allowed || host.endsWith(".$allowed") }
        } catch (_: Exception) {
            false
        }
    }

    fun filterTrustedUrls(urls: List<String>): List<String> {
        val filtered = urls.filter { isTrustedDownloadUrl(it) }
        if (filtered.isEmpty() && urls.isNotEmpty()) {
            Logger.warning(TAG, "Blocked untrusted or non-HTTPS download URLs: ${urls.joinToString(", ")}")
        }
        return filtered
    }

    data class VersionIntegrityReport(
        val versionName: String,
        val manifestId: String?,
        val detectedLoader: String,
        val isJsonValid: Boolean,
        val isClientJarValid: Boolean,
        val isAssetIndexValid: Boolean,
        val missingLibrariesCount: Int,
        val corruptedFiles: List<String>,
    ) {
        val isHealthy: Boolean
            get() = isJsonValid && isClientJarValid && isAssetIndexValid &&
                missingLibrariesCount == 0 && corruptedFiles.isEmpty()
    }

    /**
     * Forces refresh from the official Mojang version_manifest_v2.json endpoint
     * (https://piston-meta.mojang.com/mc/game/version_manifest_v2.json).
     */
    suspend fun updateVersionMetadata(force: Boolean = true): Result<Int> {
        return runCatching {
            MinecraftVersions.refreshVersions(force = force)
            MinecraftVersions.allVersions.value.size
        }.onFailure { e ->
            Logger.error(TAG, "Failed to update official Minecraft version manifest", e)
        }
    }

    /**
     * Performs local JSON, ZIP, and SHA-1 integrity checks on an installed version.
     */
    suspend fun verifyInstalledVersionIntegrity(version: Version): VersionIntegrityReport =
        withContext(Dispatchers.IO) {
            val name = version.getVersionName()
            val versionDir = version.getVersionPath()
            val jsonFile = File(versionDir, "$name.json")
            val jarFile = File(versionDir, "$name.jar")
            val loader = version.getVersionInfo()?.loaderInfo?.loader?.displayName ?: "Vanilla"
            val corrupted = mutableListOf<String>()

            if (!jsonFile.exists() || !jsonFile.canRead()) {
                return@withContext VersionIntegrityReport(
                    versionName = name,
                    manifestId = null,
                    detectedLoader = loader,
                    isJsonValid = false,
                    isClientJarValid = false,
                    isAssetIndexValid = false,
                    missingLibrariesCount = 0,
                    corruptedFiles = listOf(jsonFile.name),
                )
            }

            val manifest = runCatching {
                jsonFile.readText().parseTo(GameManifest::class.java)
            }.getOrNull()

            if (manifest == null || manifest.id.isNullOrBlank()) {
                return@withContext VersionIntegrityReport(
                    versionName = name,
                    manifestId = null,
                    detectedLoader = loader,
                    isJsonValid = false,
                    isClientJarValid = false,
                    isAssetIndexValid = false,
                    missingLibrariesCount = 0,
                    corruptedFiles = listOf(jsonFile.name),
                )
            }

            // Client JAR check (supports inheritsFrom parent jar check)
            val parentJar = manifest.inheritsFrom?.takeIf { it.isNotBlank() }?.let { parentName ->
                File(File(version.getVersionsFolder(), parentName), "$parentName.jar")
            }
            val effectiveJar = when {
                jarFile.exists() -> jarFile
                parentJar != null && parentJar.exists() -> parentJar
                else -> jarFile
            }
            val expectedClientSha1 = manifest.downloads?.client?.sha1
            val jarValid = if (!effectiveJar.exists()) {
                corrupted.add(effectiveJar.name)
                false
            } else if (!expectedClientSha1.isNullOrBlank()) {
                val ok = compareSHA1(effectiveJar, expectedClientSha1)
                if (!ok) corrupted.add("${effectiveJar.name} (SHA-1 mismatch)")
                ok
            } else {
                val ok = checkZip(effectiveJar)
                if (!ok) corrupted.add("${effectiveJar.name} (corrupt ZIP)")
                ok
            }

            // Asset index check
            val assetIndexId = manifest.assetIndex?.id ?: manifest.assets
            val assetIndexValid = if (!assetIndexId.isNullOrBlank()) {
                val idxFile = File(File(getAssetsHome(), "indexes"), "$assetIndexId.json")
                val expectedSha = manifest.assetIndex?.sha1
                when {
                    !idxFile.exists() -> {
                        corrupted.add("assets/indexes/$assetIndexId.json")
                        false
                    }
                    !expectedSha.isNullOrBlank() -> {
                        val ok = compareSHA1(idxFile, expectedSha)
                        if (!ok) corrupted.add("assets/indexes/$assetIndexId.json (SHA-1 mismatch)")
                        ok
                    }
                    else -> true
                }
            } else {
                true
            }

            // Libraries existence check (for artifacts with explicit path)
            val librariesDir = File(getLibrariesHome())
            var missingLibs = 0
            manifest.libraries?.forEach { lib ->
                val artifact = lib.downloads?.artifact
                val relPath = artifact?.path
                if (!relPath.isNullOrBlank()) {
                    val libFile = File(librariesDir, relPath)
                    if (!libFile.exists()) {
                        missingLibs++
                    }
                }
            }

            VersionIntegrityReport(
                versionName = name,
                manifestId = manifest.id,
                detectedLoader = loader,
                isJsonValid = true,
                isClientJarValid = jarValid,
                isAssetIndexValid = assetIndexValid,
                missingLibrariesCount = missingLibs,
                corruptedFiles = corrupted,
            )
        }

    /**
     * Submits a real VERIFY_AND_REPAIR task to TaskSystem using the upstream
     * MinecraftDownloader (supports progress, speed, retry, and cancellation).
     */
    fun submitVerifyAndRepair(
        context: Context,
        version: Version,
        onComplete: () -> Unit = {},
        onError: (String) -> Unit = {},
    ) {
        val name = version.getVersionName()
        val downloader = MinecraftDownloader(
            context = context,
            version = name,
            customName = name,
            verifyIntegrity = true,
            mode = DownloadMode.VERIFY_AND_REPAIR,
            onCompletion = {
                Handler(Looper.getMainLooper()).post { onComplete() }
            },
            onError = { msg ->
                Handler(Looper.getMainLooper()).post { onError(msg) }
            },
        )
        TaskSystem.submitTask(downloader.getDownloadTask())
    }
}
