/*
 * Nexora Launcher
 * Copyright (C) 2026 Nexora Team
 * Derived from Zalith Launcher 2 (Copyright (C) 2025 MovTery) and Zalith Launcher 2+ (Star1xr)
 *
 * Licensed under the GNU General Public License v3.0 (GPL-3.0).
 */

package com.movtery.zalithlauncher.game.content

import java.net.URI

/**
 * Validates Minecraft version, mod loader, Java runtime, Android renderer,
 * ABI constraints, dependencies, and trusted download URLs prior to installation.
 */
object NexoraCompatibilityEngine {

    val TRUSTED_HOSTS: Set<String> = setOf(
        "cdn.modrinth.com",
        "edge.forgecdn.net",
        "mediafilez.forgecdn.net",
    )

    enum class Severity { ERROR, WARNING, INFO }
    enum class Verdict { COMPATIBLE, WARNING, INCOMPATIBLE }

    data class Issue(val severity: Severity, val code: String, val message: String)

    data class InstanceSpec(
        val mcVersion: String,
        val loader: String,
        val javaVersion: Int,
        val abi: String,
        val renderer: String,
        val shaderLoader: String,
        val ramMb: Int,
    )

    data class Report(
        val verdict: Verdict,
        val canInstallDirectly: Boolean,
        val requiredJava: Int,
        val issues: List<Issue>,
    )

    fun isTrustedDownloadUrl(rawUrl: String): Boolean {
        return runCatching {
            val uri = URI(rawUrl)
            if (!uri.scheme.equals("https", ignoreCase = true)) return false
            val host = uri.host?.lowercase() ?: return false
            TRUSTED_HOSTS.any { allowed -> host == allowed || host.endsWith(".$allowed") }
        }.getOrDefault(false)
    }

    fun requiredJavaForMinecraft(mcVersion: String): Int {
        val parts = mcVersion.split(".").mapNotNull { it.toIntOrNull() }
        if (parts.size < 2) return 21
        val minor = parts[1]
        val patch = parts.getOrElse(2) { 0 }
        return when {
            minor <= 16 -> 8
            minor == 17 -> 16
            minor in 18..19 -> 17
            minor == 20 && patch <= 4 -> 17
            else -> 21
        }
    }

    fun evaluate(
        projectType: String,
        downloadUrl: String,
        sha1: String?,
        sha512: String?,
        targetMcVersions: List<String>,
        targetLoaders: List<String>,
        instance: InstanceSpec,
        requiredDepCount: Int = 0,
        conflictingDepCount: Int = 0,
    ): Report {
        val issues = mutableListOf<Issue>()
        val reqJava = requiredJavaForMinecraft(instance.mcVersion)

        if (!isTrustedDownloadUrl(downloadUrl)) {
            issues.add(Issue(Severity.ERROR, "UNTRUSTED_URL", "Blocked non-official download URL: $downloadUrl"))
        }
        if (sha512.isNullOrBlank() && sha1.isNullOrBlank()) {
            issues.add(Issue(Severity.WARNING, "MISSING_HASH", "Provider did not supply SHA-1/SHA-512 checksums."))
        }
        if (targetMcVersions.isNotEmpty() && !targetMcVersions.contains(instance.mcVersion)) {
            issues.add(Issue(Severity.ERROR, "MC_VERSION_MISMATCH", "Requires MC ${targetMcVersions.take(4).joinToString(", ")} (instance: ${instance.mcVersion})."))
        }
        if (instance.javaVersion < reqJava) {
            issues.add(Issue(Severity.ERROR, "JAVA_TOO_OLD", "MC ${instance.mcVersion} requires Java $reqJava+ (instance: Java ${instance.javaVersion})."))
        }

        val lowerLoaders = targetLoaders.map { it.lowercase() }
        if (projectType == "mod" || projectType == "modpack") {
            if (instance.loader.equals("vanilla", ignoreCase = true)) {
                issues.add(Issue(Severity.ERROR, "VANILLA_INSTANCE", "Vanilla instance cannot load mods or modpacks."))
            } else if (lowerLoaders.isNotEmpty() && !lowerLoaders.contains(instance.loader.lowercase())) {
                issues.add(Issue(Severity.ERROR, "LOADER_MISMATCH", "Requires loader ${targetLoaders.joinToString("/")} (instance: ${instance.loader})."))
            }
        } else if (projectType == "shader") {
            if (instance.shaderLoader.equals("none", ignoreCase = true)) {
                issues.add(Issue(Severity.ERROR, "SHADER_LOADER_MISSING", "Install Iris or OptiFine before installing shaders."))
            }
            if (instance.renderer.equals("gl4es", true) || instance.renderer.equals("virgl", true)) {
                issues.add(Issue(Severity.ERROR, "RENDERER_UNSUPPORTED", "Renderer ${instance.renderer} has limited shader support on Android."))
            } else if (instance.renderer.equals("mobileglues", true) || instance.renderer.equals("ltw", true)) {
                issues.add(Issue(Severity.WARNING, "MOBILE_RENDERER_CHECK", "Shader compatibility on ${instance.renderer} varies per GPU driver."))
            }
        }

        if (instance.abi.equals("armeabi-v7a", ignoreCase = true)) {
            issues.add(Issue(Severity.WARNING, "ARMV7_CONSTRAINTS", "32-bit ARMv7 caps JVM heap at 2048 MB and lacks jna-arm.zip upstream."))
        }
        if (requiredDepCount > 0) {
            issues.add(Issue(Severity.WARNING, "MISSING_REQUIRED_DEPS", "$requiredDepCount required dependenc(ies) must be resolved."))
        }
        if (conflictingDepCount > 0) {
            issues.add(Issue(Severity.ERROR, "INCOMPATIBLE_DEP", "Conflicts with $conflictingDepCount installed project(s)."))
        }

        val hasError = issues.any { it.severity == Severity.ERROR }
        val hasWarning = issues.any { it.severity == Severity.WARNING }
        val verdict = when {
            hasError -> Verdict.INCOMPATIBLE
            hasWarning -> Verdict.WARNING
            else -> Verdict.COMPATIBLE
        }
        return Report(verdict = verdict, canInstallDirectly = !hasError, requiredJava = reqJava, issues = issues)
    }
}
