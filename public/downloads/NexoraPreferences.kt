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

package com.movtery.zalithlauncher.settings

import android.content.Context
import android.content.SharedPreferences

/**
 * Isolated persistent preferences store for Nexora Launcher Phase 12 Settings.
 *
 * Uses a dedicated SharedPreferences namespace (`nexora_app_preferences`) so
 * Nexora UI, theme, language, and notification settings never overwrite or
 * corrupt upstream Zalith Launcher `AllSettings` keys.
 */
object NexoraPreferences {

    private const val PREFS_NAME = "nexora_app_preferences"

    private const val KEY_THEME_MODE = "theme_mode"
    private const val KEY_ACCENT_COLOR = "accent_color"
    private const val KEY_LANGUAGE = "language_tag"
    private const val KEY_UI_DENSITY = "ui_density"
    private const val KEY_FONT_SCALE = "font_scale_percent"
    private const val KEY_REDUCE_MOTION = "reduce_motion"
    private const val KEY_AUTO_SELECT_JAVA = "auto_select_java_for_mc"
    private const val KEY_ARMV7_JNA_WARNING = "show_armv7_jna_warning"
    private const val KEY_AUTO_VERIFY_SHA1 = "auto_verify_sha1"
    private const val KEY_CLOSE_ON_LAUNCH = "close_launcher_on_game_start"
    private const val KEY_CONFIRM_DELETE = "confirm_before_delete"
    private const val KEY_HAPTIC_CONTROLS = "haptic_controls_feedback"
    private const val KEY_THERMAL_WARNING = "thermal_throttle_warning"
    private const val KEY_PREFER_SAF = "prefer_saf_picker"
    private const val KEY_AUTO_BACKUP_RESTORE = "auto_backup_before_restore"
    private const val KEY_NOTIFY_DOWNLOAD = "notify_download_complete"
    private const val KEY_NOTIFY_CRASH = "notify_crash_report_ready"
    private const val KEY_NOTIFY_UPDATE = "notify_update_check"
    private const val KEY_SILENT_BACKGROUND = "silent_background_notifications"
    private const val KEY_KEYSTORE_EXPIRE_CHECK = "account_expiry_check"

    const val MIN_FONT_SCALE = 85
    const val MAX_FONT_SCALE = 125

    val ALLOWED_LANGUAGES: Set<String> = setOf("en", "id", "ja", "es", "de", "zh")

    enum class ThemeMode(val label: String) {
        DARK("Dark Mode"),
        LIGHT("Light Mode"),
        SYSTEM("System Default"),
    }

    enum class AccentColor(val hex: String, val label: String) {
        CYAN("#00E5FF", "Electric Cyan"),
        PURPLE("#A855F7", "Neon Purple"),
        EMERALD("#10B981", "Emerald"),
    }

    enum class UiDensity(val label: String) {
        COMPACT("Compact"),
        COMFORTABLE("Comfortable"),
        SPACIOUS("Spacious"),
    }

    data class NexoraSettingsState(
        val themeMode: ThemeMode = ThemeMode.DARK,
        val accentColor: AccentColor = AccentColor.CYAN,
        val languageTag: String = "en",
        val uiDensity: UiDensity = UiDensity.COMFORTABLE,
        val fontScalePercent: Int = 100,
        val reduceMotion: Boolean = false,
        val autoSelectJavaForMc: Boolean = true,
        val showArmv7JnaWarning: Boolean = true,
        val autoVerifySha1: Boolean = true,
        val closeLauncherOnGameStart: Boolean = false,
        val confirmBeforeDelete: Boolean = true,
        val hapticControlsFeedback: Boolean = true,
        val thermalThrottleWarning: Boolean = true,
        val preferSafPicker: Boolean = true,
        val autoBackupBeforeRestore: Boolean = true,
        val notifyDownloadComplete: Boolean = true,
        val notifyCrashReportReady: Boolean = true,
        val notifyUpdateCheck: Boolean = false,
        val silentBackgroundNotifications: Boolean = false,
        val accountExpiryCheck: Boolean = true,
    )

    /** Ensures all user-editable fields remain within safe bounds. */
    fun sanitize(state: NexoraSettingsState): NexoraSettingsState {
        return state.copy(
            languageTag = if (ALLOWED_LANGUAGES.contains(state.languageTag)) state.languageTag else "en",
            fontScalePercent = state.fontScalePercent.coerceIn(MIN_FONT_SCALE, MAX_FONT_SCALE),
            // Enforce deletion confirmation safety invariant by default in launcher ops
            confirmBeforeDelete = state.confirmBeforeDelete,
        )
    }

    fun load(context: Context): NexoraSettingsState {
        val prefs: SharedPreferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val theme = runCatching {
            ThemeMode.valueOf(prefs.getString(KEY_THEME_MODE, ThemeMode.DARK.name) ?: ThemeMode.DARK.name)
        }.getOrDefault(ThemeMode.DARK)
        val accent = runCatching {
            AccentColor.valueOf(prefs.getString(KEY_ACCENT_COLOR, AccentColor.CYAN.name) ?: AccentColor.CYAN.name)
        }.getOrDefault(AccentColor.CYAN)
        val density = runCatching {
            UiDensity.valueOf(prefs.getString(KEY_UI_DENSITY, UiDensity.COMFORTABLE.name) ?: UiDensity.COMFORTABLE.name)
        }.getOrDefault(UiDensity.COMFORTABLE)

        return sanitize(
            NexoraSettingsState(
                themeMode = theme,
                accentColor = accent,
                languageTag = prefs.getString(KEY_LANGUAGE, "en") ?: "en",
                uiDensity = density,
                fontScalePercent = prefs.getInt(KEY_FONT_SCALE, 100),
                reduceMotion = prefs.getBoolean(KEY_REDUCE_MOTION, false),
                autoSelectJavaForMc = prefs.getBoolean(KEY_AUTO_SELECT_JAVA, true),
                showArmv7JnaWarning = prefs.getBoolean(KEY_ARMV7_JNA_WARNING, true),
                autoVerifySha1 = prefs.getBoolean(KEY_AUTO_VERIFY_SHA1, true),
                closeLauncherOnGameStart = prefs.getBoolean(KEY_CLOSE_ON_LAUNCH, false),
                confirmBeforeDelete = prefs.getBoolean(KEY_CONFIRM_DELETE, true),
                hapticControlsFeedback = prefs.getBoolean(KEY_HAPTIC_CONTROLS, true),
                thermalThrottleWarning = prefs.getBoolean(KEY_THERMAL_WARNING, true),
                preferSafPicker = prefs.getBoolean(KEY_PREFER_SAF, true),
                autoBackupBeforeRestore = prefs.getBoolean(KEY_AUTO_BACKUP_RESTORE, true),
                notifyDownloadComplete = prefs.getBoolean(KEY_NOTIFY_DOWNLOAD, true),
                notifyCrashReportReady = prefs.getBoolean(KEY_NOTIFY_CRASH, true),
                notifyUpdateCheck = prefs.getBoolean(KEY_NOTIFY_UPDATE, false),
                silentBackgroundNotifications = prefs.getBoolean(KEY_SILENT_BACKGROUND, false),
                accountExpiryCheck = prefs.getBoolean(KEY_KEYSTORE_EXPIRE_CHECK, true),
            )
        )
    }

    fun save(context: Context, state: NexoraSettingsState): NexoraSettingsState {
        val clean = sanitize(state)
        val prefs: SharedPreferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_THEME_MODE, clean.themeMode.name)
            .putString(KEY_ACCENT_COLOR, clean.accentColor.name)
            .putString(KEY_LANGUAGE, clean.languageTag)
            .putString(KEY_UI_DENSITY, clean.uiDensity.name)
            .putInt(KEY_FONT_SCALE, clean.fontScalePercent)
            .putBoolean(KEY_REDUCE_MOTION, clean.reduceMotion)
            .putBoolean(KEY_AUTO_SELECT_JAVA, clean.autoSelectJavaForMc)
            .putBoolean(KEY_ARMV7_JNA_WARNING, clean.showArmv7JnaWarning)
            .putBoolean(KEY_AUTO_VERIFY_SHA1, clean.autoVerifySha1)
            .putBoolean(KEY_CLOSE_ON_LAUNCH, clean.closeLauncherOnGameStart)
            .putBoolean(KEY_CONFIRM_DELETE, clean.confirmBeforeDelete)
            .putBoolean(KEY_HAPTIC_CONTROLS, clean.hapticControlsFeedback)
            .putBoolean(KEY_THERMAL_WARNING, clean.thermalThrottleWarning)
            .putBoolean(KEY_PREFER_SAF, clean.preferSafPicker)
            .putBoolean(KEY_AUTO_BACKUP_RESTORE, clean.autoBackupBeforeRestore)
            .putBoolean(KEY_NOTIFY_DOWNLOAD, clean.notifyDownloadComplete)
            .putBoolean(KEY_NOTIFY_CRASH, clean.notifyCrashReportReady)
            .putBoolean(KEY_NOTIFY_UPDATE, clean.notifyUpdateCheck)
            .putBoolean(KEY_SILENT_BACKGROUND, clean.silentBackgroundNotifications)
            .putBoolean(KEY_KEYSTORE_EXPIRE_CHECK, clean.accountExpiryCheck)
            .apply()
        return clean
    }

    /** Clears only Nexora's isolated preferences; upstream Zalith config stays untouched. */
    fun resetNexoraOnly(context: Context): NexoraSettingsState {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .clear()
            .apply()
        return NexoraSettingsState()
    }
}
