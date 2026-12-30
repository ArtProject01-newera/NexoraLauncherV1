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

package com.movtery.zalithlauncher.game.multirt

import android.os.Build
import com.movtery.zalithlauncher.ZLApplication
import com.movtery.zalithlauncher.path.PathManager
import com.movtery.zalithlauncher.utils.device.Architecture
import com.movtery.zalithlauncher.utils.logging.Logger
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.RandomAccessFile

private const val TAG = "NexoraRuntimeManager"

object NexoraRuntimeManager {
    data class DeviceAbiInfo(
        val primaryAbi: String,
        val deviceArchInt: Int,
        val deviceArchName: String,
        val is64Bit: Boolean,
        val supportedAbis: List<String>,
        val hasArm64: Boolean,
        val hasArmV7: Boolean,
    )

    data class RuntimeValidationReport(
        val runtimeName: String,
        val versionString: String?,
        val javaMajor: Int,
        val declaredArch: String?,
        val executableElfArch: String?,
        val hasJavaExecutable: Boolean,
        val isJavaExecutableFlagSet: Boolean,
        val hasLibJvm: Boolean,
        val isAbiCompatible: Boolean,
        val storageBytes: Long,
        val isInsideRuntimeDir: Boolean,
        val issues: List<String>,
    ) {
        val isHealthy: Boolean
            get() = isInsideRuntimeDir &&
                hasJavaExecutable &&
                hasLibJvm &&
                isAbiCompatible &&
                javaMajor > 0 &&
                issues.isEmpty()
    }

    fun detectDeviceAbiInfo(): DeviceAbiInfo {
        val supported = Build.SUPPORTED_ABIS?.toList().orEmpty()
        val archInt = Architecture.getDeviceArchitecture()
        val primary = supported.firstOrNull() ?: Architecture.archAsString(archInt)
        return DeviceAbiInfo(
            primaryAbi = primary,
            deviceArchInt = archInt,
            deviceArchName = Architecture.archAsString(archInt),
            is64Bit = Architecture.is64BitsDevice,
            supportedAbis = supported,
            hasArm64 = supported.any { it.equals("arm64-v8a", ignoreCase = true) },
            hasArmV7 = supported.any { it.equals("armeabi-v7a", ignoreCase = true) },
        )
    }

    /**
     * Reads the first 20 bytes of an ELF binary to verify its real machine architecture
     * without executing untrusted binaries.
     */
    fun inspectElfArch(file: File): String? {
        if (!file.exists() || !file.isFile || file.length() < 20L) return null
        return runCatching {
            val header = ByteArray(20)
            RandomAccessFile(file, "r").use { raf ->
                val read = raf.read(header)
                if (read < 20) return@runCatching null
            }
            // ELF magic: 0x7F 'E' 'L' 'F'
            if (header[0] != 0x7F.toByte() ||
                header[1] != 'E'.code.toByte() ||
                header[2] != 'L'.code.toByte() ||
                header[3] != 'F'.code.toByte()
            ) {
                return@runCatching null
            }
            val isLittleEndian = header[5].toInt() == 1
            val b0 = header[18].toInt() and 0xFF
            val b1 = header[19].toInt() and 0xFF
            val eMachine = if (isLittleEndian) (b0 or (b1 shl 8)) else ((b0 shl 8) or b1)
            when (eMachine) {
                183 -> "arm64"
                40 -> "arm"
                62 -> "x86_64"
                3 -> "x86"
                else -> "unknown($eMachine)"
            }
        }.onFailure { e ->
            Logger.warning(TAG, "Failed to inspect ELF header: ${file.name}", e)
        }.getOrNull()
    }

    /**
     * Determines the recommended Java major version for a Minecraft version.
     * Always prefers official manifest javaVersion.majorVersion when available.
     * Does NOT assume newer Java versions are backwards-compatible with legacy MC.
     */
    fun recommendedJavaMajor(mcVersion: String?, manifestJavaMajor: Int?): Int {
        if (manifestJavaMajor != null && manifestJavaMajor > 0) return manifestJavaMajor
        val clean = mcVersion?.trim().orEmpty()
        val parts = clean.split('.').mapNotNull { it.takeWhile(Char::isDigit).toIntOrNull() }
        if (parts.size < 2) return 8
        val major = parts[0]
        val minor = parts[1]
        val patch = parts.getOrElse(2) { 0 }
        return when {
            major > 1 -> 21
            minor <= 16 -> 8
            minor == 17 -> 17 // MC 1.17 requires 16+, JRE 17 is bundled & supported
            minor < 20 -> 17
            minor == 20 && patch < 5 -> 17
            else -> 21 // MC 1.20.5+ requires Java 21
        }
    }

    /**
     * Evaluates whether a Java major version is compatible with the target requirement.
     * Legacy Minecraft (<= 1.16.5 / Java 8) is NOT treated as compatible with Java 17/21/25.
     */
    fun isJavaCompatibleForTarget(runtimeJavaMajor: Int, requiredJavaMajor: Int): Boolean {
        if (runtimeJavaMajor <= 0 || requiredJavaMajor <= 0) return false
        return when {
            requiredJavaMajor <= 8 -> runtimeJavaMajor == 8
            requiredJavaMajor in 16..17 -> runtimeJavaMajor in 16..17
            requiredJavaMajor == 21 -> runtimeJavaMajor == 21
            requiredJavaMajor >= 25 -> runtimeJavaMajor >= 25
            else -> runtimeJavaMajor == requiredJavaMajor
        }
    }

    fun getRuntimeStorageBytes(name: String): Long {
        val dir = RuntimesManager.getRuntimeHome(name)
        return computeDirectorySize(dir)
    }

    suspend fun getTotalRuntimeStorageBytes(): Long = withContext(Dispatchers.IO) {
        computeDirectorySize(PathManager.DIR_MULTIRT)
    }

    private fun computeDirectorySize(root: File): Long {
        if (!root.exists()) return 0L
        if (root.isFile) return root.length()
        return runCatching {
            root.walkTopDown().filter { it.isFile }.sumOf { it.length() }
        }.getOrDefault(0L)
    }

    suspend fun validateRuntime(runtime: Runtime): RuntimeValidationReport =
        withContext(Dispatchers.IO) {
            val baseDir = PathManager.DIR_MULTIRT.canonicalFile
            val runtimeDir = RuntimesManager.getRuntimeHome(runtime.name).canonicalFile
            val isInside = runtimeDir.path.startsWith(baseDir.path + File.separator) || runtimeDir == baseDir
            val issues = mutableListOf<String>()

            if (!isInside) {
                issues.add("Runtime path escapes managed runtime directory")
            }

            val javaBin = File(runtimeDir, "bin/java")
            val hasJavaExe = javaBin.exists() && javaBin.isFile
            var isExe = hasJavaExe && javaBin.canExecute()
            if (hasJavaExe && !isExe) {
                isExe = runCatching { javaBin.setExecutable(true, false) }.getOrDefault(false) && javaBin.canExecute()
            }
            if (!hasJavaExe) {
                issues.add("Missing bin/java executable")
            } else if (!isExe) {
                issues.add("bin/java is not marked executable")
            }

            val isJdk8 = RuntimesManager.isJDK8(runtimeDir.absolutePath)
            val libDirCandidates = if (isJdk8) {
                listOf(
                    File(runtimeDir, "jre/lib/aarch64/server/libjvm.so"),
                    File(runtimeDir, "jre/lib/arm/server/libjvm.so"),
                    File(runtimeDir, "jre/lib/amd64/server/libjvm.so"),
                    File(runtimeDir, "jre/lib/i386/server/libjvm.so"),
                )
            } else {
                listOf(File(runtimeDir, "lib/server/libjvm.so"))
            }
            val foundLibJvm = libDirCandidates.firstOrNull { it.exists() && it.isFile }
            if (foundLibJvm == null) {
                issues.add("Missing libjvm.so")
            }

            val elfArch = inspectElfArch(javaBin) ?: foundLibJvm?.let { inspectElfArch(it) }
            val effectiveArch = elfArch ?: runtime.arch
            val deviceArch = ZLApplication.DEVICE_ARCHITECTURE
            val abiCompatible = effectiveArch != null && Architecture.archAsInt(effectiveArch) == deviceArch
            if (!abiCompatible) {
                issues.add("ABI mismatch: runtime=${effectiveArch ?: "unknown"}, device=${Architecture.archAsString(deviceArch)}")
            }

            if (runtime.javaVersion <= 0) {
                issues.add("Invalid or missing release metadata (JAVA_VERSION)")
            }

            val sizeBytes = computeDirectorySize(runtimeDir)

            RuntimeValidationReport(
                runtimeName = runtime.name,
                versionString = runtime.versionString,
                javaMajor = runtime.javaVersion,
                declaredArch = runtime.arch,
                executableElfArch = elfArch,
                hasJavaExecutable = hasJavaExe,
                isJavaExecutableFlagSet = isExe,
                hasLibJvm = foundLibJvm != null,
                isAbiCompatible = abiCompatible,
                storageBytes = sizeBytes,
                isInsideRuntimeDir = isInside,
                issues = issues,
            )
        }

    fun formatBytes(bytes: Long): String {
        val mb = bytes / (1024.0 * 1024.0)
        return if (mb >= 1024.0) {
            String.format(java.util.Locale.US, "%.2f GB", mb / 1024.0)
        } else {
            String.format(java.util.Locale.US, "%.1f MB", mb)
        }
    }
}
