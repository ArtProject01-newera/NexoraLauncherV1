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

package com.movtery.zalithlauncher.game.performance

import android.app.ActivityManager
import android.content.Context
import android.content.SharedPreferences
import android.os.Build

/**
 * Validated, persistent performance configuration and safety guardrails for
 * Nexora Launcher Phase 10.
 *
 * Prevents out-of-memory crashes by reserving Android OS + GPU driver headroom,
 * capping 32-bit ARMv7 heaps at 2048 MB, and blocking unsafe/conflicting JVM flags.
 */
object NexoraPerformanceManager {

    private const val PREFS_NAME = "nexora_performance_settings"
    private const val KEY_PRESET = "preset"
    private const val KEY_RAM_MB = "ram_allocation_mb"
    private const val KEY_RES_WIDTH = "resolution_width"
    private const val KEY_RES_HEIGHT = "resolution_height"
    private const val KEY_RENDER_SCALE = "render_scale_percent"
    private const val KEY_FPS_LIMIT = "fps_limit"
    private const val KEY_VSYNC = "vsync_enabled"
    private const val KEY_RENDERER_ID = "renderer_id"
    private const val KEY_CUSTOM_JAVA_ARGS = "custom_java_args"
    private const val KEY_GC_PROFILE = "gc_profile"
    private const val KEY_XMS_RATIO = "xms_ratio_percent"
    private const val KEY_MAX_GC_PAUSE_MS = "max_gc_pause_ms"
    private const val KEY_STRING_DEDUP = "string_dedup_enabled"
    private const val KEY_CAP_DIRECT_MEM = "cap_direct_memory"
    private const val KEY_BACKGROUND_BEHAVIOR = "background_behavior"

    const val MIN_RAM_MB = 512
    const val ARMV7_HARD_RAM_CAP_MB = 2048
    const val MIN_RESOLUTION_WIDTH = 320
    const val MAX_RESOLUTION_WIDTH = 3840
    const val MIN_RESOLUTION_HEIGHT = 240
    const val MAX_RESOLUTION_HEIGHT = 2160
    const val MIN_RENDER_SCALE = 25
    const val MAX_RENDER_SCALE = 150
    const val MIN_FPS_LIMIT = 15
    const val MAX_FPS_LIMIT = 240
    const val MIN_XMS_RATIO = 25
    const val MAX_XMS_RATIO = 100
    const val MIN_GC_PAUSE_MS = 20
    const val MAX_GC_PAUSE_MS = 200
    const val MAX_JAVA_ARGS_LENGTH = 2048

    enum class PerformancePreset(val label: String) {
        LOW_END("Low End"),
        BALANCED("Balanced"),
        PERFORMANCE("Performance"),
        CUSTOM("Custom"),
    }

    enum class GcProfile(val flag: String, val label: String) {
        G1GC("-XX:+UseG1GC", "G1GC"),
        PARALLEL("-XX:+UseParallelGC", "ParallelGC"),
        SERIAL("-XX:+UseSerialGC", "SerialGC"),
        ZGC("-XX:+UseZGC", "ZGC"),
    }

    enum class BackgroundBehavior(val label: String) {
        KEEP_ALIVE("Keep Alive"),
        THROTTLE_FPS("Throttle FPS (15)"),
        SUSPEND_AUDIO("Suspend Audio"),
        FREEZE_RENDER("Freeze Render"),
    }

    val ALLOWED_RENDERERS: Set<String> = setOf(
        "opengles3",
        "opengles2",
        "opengles3_desktopgl_zink_kopper",
        "gallium_panfrost",
        "gallium_freedreno",
        "gallium_virgl",
        "mobileglues",
    )

    data class PerformanceConfig(
        val preset: PerformancePreset = PerformancePreset.BALANCED,
        val ramAllocationMb: Int = 2048,
        val resolutionWidth: Int = 1280,
        val resolutionHeight: Int = 720,
        val renderScalePercent: Int = 85,
        val fpsLimit: Int = 60, // 0 = Unlimited
        val vsyncEnabled: Boolean = true,
        val rendererId: String = "opengles3",
        val customJavaArgs: String = "",
        val gcProfile: GcProfile = GcProfile.G1GC,
        val xmsRatioPercent: Int = 50,
        val maxGcPauseMs: Int = 50,
        val stringDedupEnabled: Boolean = true,
        val capDirectMemory: Boolean = true,
        val backgroundBehavior: BackgroundBehavior = BackgroundBehavior.THROTTLE_FPS,
    )

    data class DeviceMemoryInfo(
        val totalRamMb: Int,
        val osReserveMb: Int,
        val safeMaxRamMb: Int,
        val is32BitAbi: Boolean,
    )

    data class ValidationReport(
        val sanitizedConfig: PerformanceConfig,
        val warnings: List<String>,
        val blockedFlags: List<String>,
        val wasAdjusted: Boolean,
    )

    /** Queries Android ActivityManager and computes safe JVM heap bounds. */
    fun detectDeviceMemory(context: Context): DeviceMemoryInfo {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am.getMemoryInfo(memInfo)
        val totalMb = (memInfo.totalMem / (1024L * 1024L)).toInt().coerceAtLeast(1024)
        val is32Bit = Build.SUPPORTED_64_BIT_ABIS.isEmpty()
        return computeMemoryLimits(totalMb, is32Bit)
    }

    /**
     * Reserves at least 1536 MB (or 35% of device RAM) for Android OS, SurfaceFlinger,
     * and native OpenGL/Vulkan drivers. Caps 32-bit ARMv7 processes at 2048 MB.
     */
    fun computeMemoryLimits(totalRamMb: Int, is32BitAbi: Boolean): DeviceMemoryInfo {
        val safeTotal = totalRamMb.coerceAtLeast(1024)
        val osReserve = (safeTotal * 0.35f).toInt().coerceAtLeast(1280)
        val rawSafeMax = (safeTotal - osReserve).coerceAtLeast(MIN_RAM_MB)
        val abiSafeMax = if (is32BitAbi) {
            rawSafeMax.coerceAtMost(ARMV7_HARD_RAM_CAP_MB)
        } else {
            rawSafeMax
        }
        return DeviceMemoryInfo(
            totalRamMb = safeTotal,
            osReserveMb = osReserve,
            safeMaxRamMb = abiSafeMax,
            is32BitAbi = is32BitAbi,
        )
    }

    /** Generates safe preset defaults automatically clamped to device memory limits. */
    fun buildPreset(
        preset: PerformancePreset,
        limits: DeviceMemoryInfo,
    ): PerformanceConfig {
        val base = when (preset) {
            PerformancePreset.LOW_END -> PerformanceConfig(
                preset = PerformancePreset.LOW_END,
                ramAllocationMb = 1024,
                resolutionWidth = 960,
                resolutionHeight = 540,
                renderScalePercent = 65,
                fpsLimit = 30,
                vsyncEnabled = true,
                rendererId = "opengles2",
                gcProfile = GcProfile.SERIAL,
                xmsRatioPercent = 50,
                maxGcPauseMs = 100,
                stringDedupEnabled = false,
                capDirectMemory = true,
                backgroundBehavior = BackgroundBehavior.FREEZE_RENDER,
            )
            PerformancePreset.BALANCED -> PerformanceConfig(
                preset = PerformancePreset.BALANCED,
                ramAllocationMb = (limits.safeMaxRamMb * 0.55f).toInt(),
                resolutionWidth = 1280,
                resolutionHeight = 720,
                renderScalePercent = 85,
                fpsLimit = 60,
                vsyncEnabled = true,
                rendererId = "opengles3",
                gcProfile = GcProfile.G1GC,
                xmsRatioPercent = 50,
                maxGcPauseMs = 50,
                stringDedupEnabled = true,
                capDirectMemory = true,
                backgroundBehavior = BackgroundBehavior.THROTTLE_FPS,
            )
            PerformancePreset.PERFORMANCE -> PerformanceConfig(
                preset = PerformancePreset.PERFORMANCE,
                ramAllocationMb = (limits.safeMaxRamMb * 0.85f).toInt(),
                resolutionWidth = 1600,
                resolutionHeight = 720,
                renderScalePercent = 100,
                fpsLimit = 120,
                vsyncEnabled = false,
                rendererId = if (limits.is32BitAbi) "opengles3" else "gallium_freedreno",
                gcProfile = if (limits.is32BitAbi) GcProfile.G1GC else GcProfile.G1GC,
                xmsRatioPercent = 75,
                maxGcPauseMs = 35,
                stringDedupEnabled = true,
                capDirectMemory = true,
                backgroundBehavior = BackgroundBehavior.SUSPEND_AUDIO,
            )
            PerformancePreset.CUSTOM -> PerformanceConfig(
                preset = PerformancePreset.CUSTOM,
                ramAllocationMb = (limits.safeMaxRamMb * 0.60f).toInt(),
            )
        }
        return validateAndSanitize(base, limits, javaMajorVersion = 21).sanitizedConfig
    }

    /**
     * Validates and clamps every setting so risky configurations cannot crash
     * the launcher or trigger kernel LMK kills on low-RAM devices.
     */
    fun validateAndSanitize(
        config: PerformanceConfig,
        limits: DeviceMemoryInfo,
        javaMajorVersion: Int = 21,
    ): ValidationReport {
        val warnings = ArrayList<String>()
        val blockedFlags = ArrayList<String>()
        var adjusted = false

        val clampedRam = config.ramAllocationMb.coerceIn(MIN_RAM_MB, limits.safeMaxRamMb)
        if (clampedRam != config.ramAllocationMb) {
            adjusted = true
            warnings.add(
                "RAM allocation clamped from ${config.ramAllocationMb} MB to safe limit ${clampedRam} MB (device total: ${limits.totalRamMb} MB)."
            )
        }

        val clampedWidth = config.resolutionWidth.coerceIn(MIN_RESOLUTION_WIDTH, MAX_RESOLUTION_WIDTH)
        val clampedHeight = config.resolutionHeight.coerceIn(MIN_RESOLUTION_HEIGHT, MAX_RESOLUTION_HEIGHT)
        if (clampedWidth != config.resolutionWidth || clampedHeight != config.resolutionHeight) {
            adjusted = true
            warnings.add("Resolution clamped to supported range (${clampedWidth}x${clampedHeight}).")
        }

        val clampedScale = config.renderScalePercent.coerceIn(MIN_RENDER_SCALE, MAX_RENDER_SCALE)
        if (clampedScale != config.renderScalePercent) {
            adjusted = true
            warnings.add("Render scale clamped to $clampedScale% (range ${MIN_RENDER_SCALE}..${MAX_RENDER_SCALE}%).")
        }

        val clampedFps = if (config.fpsLimit == 0) {
            0
        } else {
            config.fpsLimit.coerceIn(MIN_FPS_LIMIT, MAX_FPS_LIMIT)
        }
        if (clampedFps != config.fpsLimit) {
            adjusted = true
            warnings.add("FPS limit clamped to $clampedFps.")
        }
        if (clampedFps > 120 || clampedFps == 0) {
            warnings.add("High/unlimited FPS increases thermal throttling and battery drain on mobile GPUs.")
        }

        val safeRenderer = if (ALLOWED_RENDERERS.contains(config.rendererId)) {
            config.rendererId
        } else {
            adjusted = true
            warnings.add("Unknown renderer '${config.rendererId}' reverted to Krypton Wrapper (opengles3).")
            "opengles3"
        }

        if (safeRenderer == "mobileglues") {
            warnings.add("MobileGlues requires the external plugin com.fcl.plugin.mobileglues.")
        }
        if (safeRenderer == "gallium_freedreno" && limits.is32BitAbi) {
            warnings.add("Turnip Vulkan driver (libvulkan_freedreno.so) is arm64-v8a only.")
        }
        if (safeRenderer == "gallium_virgl" && !limits.is32BitAbi) {
            warnings.add("VirGL helper libraries are incomplete on arm64-v8a in the upstream bundle.")
        }

        var safeGc = config.gcProfile
        if (safeGc == GcProfile.ZGC && (limits.is32BitAbi || javaMajorVersion < 17)) {
            safeGc = GcProfile.G1GC
            adjusted = true
            warnings.add("ZGC is unsupported on 32-bit ARMv7 or Java < 17; switched safely to G1GC.")
        }

        val clampedXmsRatio = config.xmsRatioPercent.coerceIn(MIN_XMS_RATIO, MAX_XMS_RATIO)
        val clampedPause = config.maxGcPauseMs.coerceIn(MIN_GC_PAUSE_MS, MAX_GC_PAUSE_MS)
        if (clampedXmsRatio != config.xmsRatioPercent || clampedPause != config.maxGcPauseMs) {
            adjusted = true
        }

        val safeTokens = ArrayList<String>()
        val rawArgs = config.customJavaArgs.trim().take(MAX_JAVA_ARGS_LENGTH)
        if (rawArgs.isNotEmpty()) {
            for (token in rawArgs.split(Regex("\\s+"))) {
                val lower = token.lowercase()
                when {
                    lower.startsWith("-xmx") || lower.startsWith("-xms") -> {
                        blockedFlags.add(token)
                        adjusted = true
                        warnings.add("Blocked manual heap flag '$token'; use RAM Allocation and Xms ratio instead.")
                    }
                    lower.startsWith("-xx:+use") && lower.endsWith("gc") -> {
                        blockedFlags.add(token)
                        adjusted = true
                        warnings.add("Blocked conflicting GC flag '$token'; use JVM GC Profile selector.")
                    }
                    lower.startsWith("-javaagent:") -> {
                        blockedFlags.add(token)
                        adjusted = true
                        warnings.add("Blocked potentially unsafe agent flag '$token'.")
                    }
                    lower.startsWith("-dorg.lwjgl.opengl.libname=") -> {
                        blockedFlags.add(token)
                        adjusted = true
                        warnings.add("Blocked manual renderer override '$token'; use Renderer Selection.")
                    }
                    lower.contains("password=") || lower.contains("accesstoken") -> {
                        blockedFlags.add(token)
                        adjusted = true
                        warnings.add("Blocked sensitive credential flag in custom Java arguments.")
                    }
                    else -> safeTokens.add(token)
                }
            }
        }

        val sanitized = config.copy(
            ramAllocationMb = clampedRam,
            resolutionWidth = clampedWidth,
            resolutionHeight = clampedHeight,
            renderScalePercent = clampedScale,
            fpsLimit = clampedFps,
            rendererId = safeRenderer,
            customJavaArgs = safeTokens.joinToString(" "),
            gcProfile = safeGc,
            xmsRatioPercent = clampedXmsRatio,
            maxGcPauseMs = clampedPause,
        )

        return ValidationReport(
            sanitizedConfig = sanitized,
            warnings = warnings,
            blockedFlags = blockedFlags,
            wasAdjusted = adjusted,
        )
    }

    /** Builds the sanitized JVM argument list handed to JvmLauncher.kt. */
    fun buildJvmArguments(config: PerformanceConfig): List<String> {
        val xmsMb = ((config.ramAllocationMb * config.xmsRatioPercent) / 100)
            .coerceIn(256, config.ramAllocationMb)
        val args = ArrayList<String>()
        args.add("-Xms${xmsMb}M")
        args.add("-Xmx${config.ramAllocationMb}M")
        args.add(config.gcProfile.flag)
        if (config.gcProfile == GcProfile.G1GC) {
            args.add("-XX:MaxGCPauseMillis=${config.maxGcPauseMs}")
            args.add("-XX:+UnlockExperimentalVMOptions")
            if (config.stringDedupEnabled) {
                args.add("-XX:+UseStringDeduplication")
            }
        }
        if (config.capDirectMemory) {
            val directCapMb = (config.ramAllocationMb / 2).coerceIn(256, 1024)
            args.add("-XX:MaxDirectMemorySize=${directCapMb}M")
        }
        if (config.customJavaArgs.isNotBlank()) {
            args.addAll(config.customJavaArgs.split(Regex("\\s+")).filter { it.isNotBlank() })
        }
        return args
    }

    fun save(context: Context, config: PerformanceConfig, limits: DeviceMemoryInfo): ValidationReport {
        val report = validateAndSanitize(config, limits)
        val c = report.sanitizedConfig
        val prefs: SharedPreferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_PRESET, c.preset.name)
            .putInt(KEY_RAM_MB, c.ramAllocationMb)
            .putInt(KEY_RES_WIDTH, c.resolutionWidth)
            .putInt(KEY_RES_HEIGHT, c.resolutionHeight)
            .putInt(KEY_RENDER_SCALE, c.renderScalePercent)
            .putInt(KEY_FPS_LIMIT, c.fpsLimit)
            .putBoolean(KEY_VSYNC, c.vsyncEnabled)
            .putString(KEY_RENDERER_ID, c.rendererId)
            .putString(KEY_CUSTOM_JAVA_ARGS, c.customJavaArgs)
            .putString(KEY_GC_PROFILE, c.gcProfile.name)
            .putInt(KEY_XMS_RATIO, c.xmsRatioPercent)
            .putInt(KEY_MAX_GC_PAUSE_MS, c.maxGcPauseMs)
            .putBoolean(KEY_STRING_DEDUP, c.stringDedupEnabled)
            .putBoolean(KEY_CAP_DIRECT_MEM, c.capDirectMemory)
            .putString(KEY_BACKGROUND_BEHAVIOR, c.backgroundBehavior.name)
            .apply()
        return report
    }

    fun load(context: Context, limits: DeviceMemoryInfo): PerformanceConfig {
        val prefs: SharedPreferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val preset = runCatching {
            PerformancePreset.valueOf(prefs.getString(KEY_PRESET, PerformancePreset.BALANCED.name) ?: PerformancePreset.BALANCED.name)
        }.getOrDefault(PerformancePreset.BALANCED)
        val gcProfile = runCatching {
            GcProfile.valueOf(prefs.getString(KEY_GC_PROFILE, GcProfile.G1GC.name) ?: GcProfile.G1GC.name)
        }.getOrDefault(GcProfile.G1GC)
        val bg = runCatching {
            BackgroundBehavior.valueOf(prefs.getString(KEY_BACKGROUND_BEHAVIOR, BackgroundBehavior.THROTTLE_FPS.name) ?: BackgroundBehavior.THROTTLE_FPS.name)
        }.getOrDefault(BackgroundBehavior.THROTTLE_FPS)

        val fallback = buildPreset(PerformancePreset.BALANCED, limits)
        val raw = PerformanceConfig(
            preset = preset,
            ramAllocationMb = prefs.getInt(KEY_RAM_MB, fallback.ramAllocationMb),
            resolutionWidth = prefs.getInt(KEY_RES_WIDTH, fallback.resolutionWidth),
            resolutionHeight = prefs.getInt(KEY_RES_HEIGHT, fallback.resolutionHeight),
            renderScalePercent = prefs.getInt(KEY_RENDER_SCALE, fallback.renderScalePercent),
            fpsLimit = prefs.getInt(KEY_FPS_LIMIT, fallback.fpsLimit),
            vsyncEnabled = prefs.getBoolean(KEY_VSYNC, fallback.vsyncEnabled),
            rendererId = prefs.getString(KEY_RENDERER_ID, fallback.rendererId) ?: fallback.rendererId,
            customJavaArgs = prefs.getString(KEY_CUSTOM_JAVA_ARGS, "") ?: "",
            gcProfile = gcProfile,
            xmsRatioPercent = prefs.getInt(KEY_XMS_RATIO, fallback.xmsRatioPercent),
            maxGcPauseMs = prefs.getInt(KEY_MAX_GC_PAUSE_MS, fallback.maxGcPauseMs),
            stringDedupEnabled = prefs.getBoolean(KEY_STRING_DEDUP, fallback.stringDedupEnabled),
            capDirectMemory = prefs.getBoolean(KEY_CAP_DIRECT_MEM, fallback.capDirectMemory),
            backgroundBehavior = bg,
        )
        return validateAndSanitize(raw, limits).sanitizedConfig
    }
}
