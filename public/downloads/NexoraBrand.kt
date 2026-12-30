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

package com.movtery.zalithlauncher.ui.theme

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color

object NexoraPalette {
    val ElectricCyan = Color(0xFF00E5FF)
    val CyanMuted = Color(0xFF38BDF8)
    val NeonPurple = Color(0xFFA855F7)
    val PurpleDeep = Color(0xFF4C1D95)
    val BackgroundDeep = Color(0xFF07090F)
    val SurfaceDark = Color(0xFF0D111A)
    val SurfaceElevated = Color(0xFF131926)
    val SurfaceHigh = Color(0xFF1A2233)
    val SurfaceHighest = Color(0xFF232D42)
    val OutlineDark = Color(0xFF2A354D)
    val OutlineVariantDark = Color(0xFF1D2638)
    val TextWhite = Color(0xFFF8FAFC)
    val TextGray = Color(0xFF94A3B8)
}

val nexoraDark = darkColorScheme(
    primary = NexoraPalette.ElectricCyan,
    onPrimary = Color(0xFF002029),
    primaryContainer = Color(0xFF003B4A),
    onPrimaryContainer = Color(0xFFB3F7FF),
    secondary = NexoraPalette.NeonPurple,
    onSecondary = Color(0xFF210042),
    secondaryContainer = Color(0xFF3B136B),
    onSecondaryContainer = Color(0xFFEDD8FF),
    tertiary = Color(0xFF38BDF8),
    onTertiary = Color(0xFF001E2E),
    tertiaryContainer = Color(0xFF0B3552),
    onTertiaryContainer = Color(0xFFCAE9FF),
    error = Color(0xFFF87171),
    onError = Color(0xFF3B0808),
    errorContainer = Color(0xFF5C1515),
    onErrorContainer = Color(0xFFFEE2E2),
    background = NexoraPalette.BackgroundDeep,
    onBackground = NexoraPalette.TextWhite,
    surface = NexoraPalette.SurfaceDark,
    onSurface = NexoraPalette.TextWhite,
    surfaceVariant = NexoraPalette.SurfaceElevated,
    onSurfaceVariant = NexoraPalette.TextGray,
    outline = NexoraPalette.OutlineDark,
    outlineVariant = NexoraPalette.OutlineVariantDark,
    scrim = Color(0xFF000000),
    inverseSurface = Color(0xFFE2E8F0),
    inverseOnSurface = Color(0xFF0D111A),
    inversePrimary = Color(0xFF006B7D),
    surfaceDim = Color(0xFF05070C),
    surfaceBright = Color(0xFF1E273B),
    surfaceContainerLowest = Color(0xFF05070B),
    surfaceContainerLow = NexoraPalette.SurfaceDark,
    surfaceContainer = NexoraPalette.SurfaceElevated,
    surfaceContainerHigh = NexoraPalette.SurfaceHigh,
    surfaceContainerHighest = NexoraPalette.SurfaceHighest,
)

val nexoraLight = lightColorScheme(
    primary = Color(0xFF006B7D),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFAEF3FF),
    onPrimaryContainer = Color(0xFF001F26),
    secondary = Color(0xFF7E22CE),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFF3E8FF),
    onSecondaryContainer = Color(0xFF2B0052),
    tertiary = Color(0xFF0284C7),
    onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFE0F2FE),
    onTertiaryContainer = Color(0xFF001E2E),
    background = Color(0xFFF8FAFC),
    onBackground = Color(0xFF0F172A),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFE2E8F0),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFF94A3B8),
    outlineVariant = Color(0xFFCBD5E1),
)
