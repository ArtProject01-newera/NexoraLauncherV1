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

package com.movtery.zalithlauncher.game.control

import com.movtery.layer_controller.layout.ControlLayout
import com.movtery.zalithlauncher.path.PathManager
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream

/**
 * Security and integrity guards for control profile import, export, saving,
 * and deletion. Preserves the upstream :LayerController JSON schema 100%.
 */
object NexoraControlGuard {

    /** Hard cap for imported control profile JSON payloads (5 MiB). */
    const val MAX_PROFILE_BYTES: Int = 5 * 1024 * 1024

    /** Bounded widget counts to prevent memory exhaustion on malformed layouts. */
    const val MAX_LAYERS: Int = 64
    const val MAX_WIDGETS_TOTAL: Int = 1024

    /** Bounds matching AllSettings.kt control ranges. */
    val CURSOR_SENSITIVITY_RANGE: IntRange = 25..300
    val MOUSE_CAPTURE_SENSITIVITY_RANGE: IntRange = 25..300
    val GAMEPAD_SENSITIVITY_RANGE: IntRange = 25..300
    val GAMEPAD_DEADZONE_SCALE_RANGE: IntRange = 50..200
    val CONTROLS_OPACITY_RANGE: IntRange = 0..100
    val MOUSE_SIZE_RANGE: IntRange = 5..50
    val BUTTON_SIZE_DP_RANGE: ClosedFloatingPointRange<Float> = 16f..250f

    data class ProfileSummary(
        val name: String,
        val layerCount: Int,
        val buttonCount: Int,
        val joystickCount: Int,
        val textBoxCount: Int,
        val editorVersion: Int,
    )

    /**
     * Verifies that a control layout file resolves strictly inside
     * [PathManager.DIR_CONTROL_LAYOUTS] (prevents path traversal).
     */
    fun isInsideControlLayoutsDir(file: File): Boolean {
        return runCatching {
            val base = PathManager.DIR_CONTROL_LAYOUTS.canonicalFile
            val target = file.canonicalFile
            target.path.startsWith(base.path + File.separator)
        }.getOrDefault(false)
    }

    /**
     * Reads UTF-8 text from an untrusted InputStream with a strict byte cap so
     * oversized files cannot trigger OutOfMemoryError during profile import.
     */
    @Throws(IOException::class)
    fun readBoundedUtf8(inputStream: InputStream, maxBytes: Int = MAX_PROFILE_BYTES): String {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0
        while (true) {
            val read = inputStream.read(buffer)
            if (read <= 0) break
            total += read
            if (total > maxBytes) {
                throw IOException("Control profile exceeds maximum allowed size (${maxBytes / (1024 * 1024)} MB)")
            }
            output.write(buffer, 0, read)
        }
        val text = output.toString(Charsets.UTF_8.name()).trim()
        if (text.isEmpty() || !text.startsWith("{") || !text.endsWith("}")) {
            throw IOException("Control profile is not a valid JSON object")
        }
        return text
    }

    /**
     * Performs structural sanity checks on a parsed [ControlLayout] without
     * altering valid upstream layouts.
     */
    @Throws(IllegalArgumentException::class)
    fun validateLayoutStructure(layout: ControlLayout): ProfileSummary {
        val layerCount = layout.layers.size
        require(layerCount <= MAX_LAYERS) {
            "Control layout has too many layers ($layerCount > $MAX_LAYERS)"
        }
        var buttonCount = 0
        var joystickCount = 0
        var textBoxCount = 0
        for (layer in layout.layers) {
            buttonCount += layer.normalButtons.size
            joystickCount += layer.joystickButtons.size
            textBoxCount += layer.textBoxes.size
        }
        val totalWidgets = buttonCount + joystickCount + textBoxCount
        require(totalWidgets <= MAX_WIDGETS_TOTAL) {
            "Control layout has too many widgets ($totalWidgets > $MAX_WIDGETS_TOTAL)"
        }
        return ProfileSummary(
            name = layout.info.name.default.ifBlank { "Unnamed" },
            layerCount = layerCount,
            buttonCount = buttonCount,
            joystickCount = joystickCount,
            textBoxCount = textBoxCount,
            editorVersion = layout.editorVersion,
        )
    }

    /**
     * Produces a safe filename for exported control profiles while preserving
     * readability across Android storage providers.
     */
    fun sanitizeExportFileName(rawName: String): String {
        val cleaned = rawName.trim()
            .replace(Regex("""[^A-Za-z0-9._-]+"""), "_")
            .trim('.', '_', '-')
            .take(64)
        val base = cleaned.ifEmpty { "nexora_control_profile" }
        return if (base.endsWith(".json", ignoreCase = true)) base else "$base.json"
    }

    fun clampSensitivity(value: Int): Int = value.coerceIn(CURSOR_SENSITIVITY_RANGE)
    fun clampOpacity(value: Int): Int = value.coerceIn(CONTROLS_OPACITY_RANGE)
    fun clampMouseSize(value: Int): Int = value.coerceIn(MOUSE_SIZE_RANGE)
    fun clampGamepadDeadZone(value: Int): Int = value.coerceIn(GAMEPAD_DEADZONE_SCALE_RANGE)
    fun clampButtonSizeDp(value: Float): Float = value.coerceIn(BUTTON_SIZE_DP_RANGE)
}
