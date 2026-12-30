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

package com.movtery.zalithlauncher.game.launch

import com.movtery.zalithlauncher.ZLApplication
import com.movtery.zalithlauncher.game.renderer.RendererInterface
import com.movtery.zalithlauncher.path.PathManager
import com.movtery.zalithlauncher.utils.device.Architecture
import com.movtery.zalithlauncher.utils.logging.Logger
import java.io.File

private const val TAG = "NexoraEngineDiagnostics"

/**
 * Non-destructive game engine preflight inspector and log redaction utility.
 * Preserves all upstream PojavLauncher/LWJGL/Mesa/GL4ES engine behavior while
 * catching missing native libraries, ABI mismatches, and accidental token leaks.
 */
object NexoraEngineDiagnostics {

    val CORE_ENGINE_LIBRARIES = listOf(
        "libpojavexec.so",
        "libexithook.so",
        "libpojavexec_awt.so",
        "liblwjgl.so",
        "libopenal.so",
        "libSDL3.so",
        "libEGL_angle.so",
        "libGLESv2_angle.so",
    )

    private val REDACTION_PATTERNS: List<Pair<Regex, String>> = listOf(
        Regex("""(--accessToken\s+)([^\s"']+)""", RegexOption.IGNORE_CASE) to "$1[REDACTED]",
        Regex("""(auth_access_token["']?\s*[:=]\s*["']?)([^\s"',}]+)""", RegexOption.IGNORE_CASE) to "$1[REDACTED]",
        Regex("""(auth_session["']?\s*[:=]\s*["']?)([^\s"',}]+)""", RegexOption.IGNORE_CASE) to "$1[REDACTED]",
        Regex("""(Bearer\s+)([A-Za-z0-9\-._~+/]+=*)""", RegexOption.IGNORE_CASE) to "$1[REDACTED]",
        Regex("""(refresh_token["']?\s*[:=]\s*["']?)([^\s"',}]+)""", RegexOption.IGNORE_CASE) to "$1[REDACTED]",
        Regex("""(-D[^\s]*password=)([^\s"']+)""", RegexOption.IGNORE_CASE) to "$1[REDACTED]",
    )

    data class EnginePreflightReport(
        val deviceArchInt: Int,
        val deviceArchName: String,
        val nativeLibDir: String,
        val rendererId: String?,
        val rendererName: String?,
        val rendererLibrary: String?,
        val presentCoreLibs: List<String>,
        val missingCoreLibs: List<String>,
        val rendererLibPresent: Boolean,
        val warnings: List<String>,
    ) {
        val isHealthy: Boolean
            get() = missingCoreLibs.isEmpty() && rendererLibPresent && warnings.isEmpty()
    }

    /**
     * Masks OAuth tokens, session IDs, bearer headers, and JVM password flags
     * before logs are written or exported.
     */
    fun redactSensitiveLogText(text: String): String {
        if (text.isEmpty()) return text
        var result = text
        for ((pattern, replacement) in REDACTION_PATTERNS) {
            result = pattern.replace(result, replacement)
        }
        return result
    }

    /**
     * Creates a sanitized copy of a crash/game log file inside cache dir before
     * external sharing or upload so the original log stays intact on disk.
     */
    fun createRedactedLogCopy(source: File): File {
        if (!source.exists() || !source.isFile) return source
        return runCatching {
            val outDir = File(PathManager.DIR_CACHE, "sanitized_logs").apply { mkdirs() }
            val safeName = source.name.replace(Regex("""[^A-Za-z0-9._-]"""), "_")
            val dest = File(outDir, safeName)
            source.bufferedReader(Charsets.UTF_8).use { reader ->
                dest.bufferedWriter(Charsets.UTF_8).use { writer ->
                    reader.forEachLine { line ->
                        writer.write(redactSensitiveLogText(line))
                        writer.newLine()
                    }
                }
            }
            dest
        }.onFailure { e ->
            Logger.warning(TAG, "Failed to sanitize log copy: ${source.name}", e)
        }.getOrDefault(source)
    }

    /**
     * Inspects native engine shared libraries and renderer compatibility for the
     * active device ABI without executing untrusted binaries.
     */
    fun inspectNativeEngine(
        nativeLibDir: String,
        renderer: RendererInterface?,
        hasExternalRendererPlugin: Boolean = false,
    ): EnginePreflightReport {
        val archInt = ZLApplication.DEVICE_ARCHITECTURE
        val archName = Architecture.archAsString(archInt)
        val libDir = File(nativeLibDir)

        val presentCore = mutableListOf<String>()
        val missingCore = mutableListOf<String>()
        for (lib in CORE_ENGINE_LIBRARIES) {
            if (File(libDir, lib).exists()) {
                presentCore.add(lib)
            } else {
                missingCore.add(lib)
            }
        }

        val rendererId = renderer?.getRendererId()
        val rendererName = renderer?.getRendererName()
        val rendererLib = renderer?.getRendererLibrary()
        val warnings = mutableListOf<String>()

        val rendererLibPresent = when {
            hasExternalRendererPlugin -> true
            rendererLib.isNullOrBlank() -> false
            else -> File(libDir, rendererLib).exists()
        }

        if (!hasExternalRendererPlugin && rendererId != null) {
            when (rendererId) {
                "mobileglues" -> {
                    if (!rendererLibPresent) {
                        warnings.add("MobileGlues requires libMobileGlues.so (not bundled in APK; install com.fcl.plugin.mobileglues plugin).")
                    }
                }
                "gallium_freedreno" -> {
                    if (archInt == Architecture.ARCH_ARM && !File(libDir, "libvulkan_freedreno.so").exists()) {
                        warnings.add("Freedreno Turnip Vulkan driver (libvulkan_freedreno.so) is arm64-v8a only; unavailable on armeabi-v7a.")
                    }
                }
                "gallium_virgl" -> {
                    if (archInt == Architecture.ARCH_ARM64 && !File(libDir, "libvirglrenderer_1.so").exists()) {
                        warnings.add("Bundled libvirglrenderer_1.so / libepoxy_0.so are absent in arm64-v8a jniLibs; VirGL may fail without external libs.")
                    }
                }
            }
        }

        if (!rendererLibPresent && !hasExternalRendererPlugin && !rendererLib.isNullOrBlank()) {
            warnings.add("Renderer library not found in nativeLibraryDir: $rendererLib")
        }

        if (missingCore.isNotEmpty()) {
            warnings.add("Missing core native engine libraries: ${missingCore.joinToString(", ")}")
        }

        return EnginePreflightReport(
            deviceArchInt = archInt,
            deviceArchName = archName,
            nativeLibDir = nativeLibDir,
            rendererId = rendererId,
            rendererName = rendererName,
            rendererLibrary = rendererLib,
            presentCoreLibs = presentCore,
            missingCoreLibs = missingCore,
            rendererLibPresent = rendererLibPresent,
            warnings = warnings,
        )
    }

    fun formatPreflightLogLines(report: EnginePreflightReport): List<String> = buildList {
        add("▷ Engine ABI: ${report.deviceArchName} (${report.presentCoreLibs.size}/${CORE_ENGINE_LIBRARIES.size} core libs found)")
        add("▷ Engine Renderer Lib: ${report.rendererLibrary ?: "none"} (present=${report.rendererLibPresent})")
        report.warnings.forEach { warn ->
            add("⚠ Engine Warning: $warn")
        }
    }
}
