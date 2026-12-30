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

package com.movtery.zalithlauncher.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.movtery.zalithlauncher.BuildConfig
import com.movtery.zalithlauncher.BuildKeys
import com.movtery.zalithlauncher.R
import com.movtery.zalithlauncher.ui.theme.NexoraPalette

/**
 * Animated Nexora geometric emblem used on splash, loading, welcome, and about surfaces.
 * Uses pure GPU-friendly alpha/scale animations so startup stays completely non-blocking.
 */
@Composable
fun NexoraLogoMark(
    modifier: Modifier = Modifier,
    size: Dp = 72.dp,
    animate: Boolean = true,
) {
    var mounted by remember { mutableStateOf(!animate) }
    LaunchedEffect(Unit) { mounted = true }

    val entryScale by animateFloatAsState(
        targetValue = if (mounted) 1f else 0.9f,
        animationSpec = tween(durationMillis = 360, easing = FastOutSlowInEasing),
        label = "nexora_logo_scale"
    )

    val glowAlpha = if (animate) {
        val transition = rememberInfiniteTransition(label = "nexora_logo_pulse")
        val value by transition.animateFloat(
            initialValue = 0.28f,
            targetValue = 0.62f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 1900, easing = LinearEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "nexora_glow_alpha"
        )
        value
    } else {
        0.4f
    }

    Box(
        modifier = modifier
            .size(size)
            .scale(entryScale),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .clip(RoundedCornerShape(size * 0.26f))
                .background(
                    Brush.linearGradient(
                        colors = listOf(
                            NexoraPalette.ElectricCyan.copy(alpha = glowAlpha),
                            NexoraPalette.NeonPurple.copy(alpha = glowAlpha)
                        )
                    )
                )
                .border(
                    width = 1.5.dp,
                    brush = Brush.linearGradient(
                        colors = listOf(
                            NexoraPalette.ElectricCyan,
                            NexoraPalette.NeonPurple
                        )
                    ),
                    shape = RoundedCornerShape(size * 0.26f)
                )
        )
        Image(
            painter = painterResource(R.drawable.img_launcher),
            contentDescription = BuildKeys.LAUNCHER_NAME,
            modifier = Modifier
                .fillMaxSize()
                .padding(2.dp)
                .clip(RoundedCornerShape(size * 0.24f)),
            contentScale = ContentScale.Crop
        )
    }
}

/**
 * Compact futuristic loading progress bar driven strictly by real unpack/startup counts.
 */
@Composable
fun NexoraLoadingProgressBanner(
    completedCount: Int,
    totalCount: Int,
    statusLabel: String,
    modifier: Modifier = Modifier,
) {
    val hasTotal = totalCount > 0
    val progress = if (hasTotal) {
        (completedCount.toFloat() / totalCount.toFloat()).coerceIn(0f, 1f)
    } else {
        0f
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = NexoraPalette.SurfaceElevated.copy(alpha = 0.92f),
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .border(
                    width = 1.dp,
                    color = NexoraPalette.OutlineDark,
                    shape = RoundedCornerShape(14.dp)
                )
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = statusLabel,
                    style = MaterialTheme.typography.labelLarge,
                    color = NexoraPalette.TextWhite
                )
                if (hasTotal) {
                    Text(
                        text = "$completedCount / $totalCount",
                        style = MaterialTheme.typography.labelMedium,
                        color = NexoraPalette.ElectricCyan
                    )
                }
            }
            if (hasTotal) {
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(5.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = NexoraPalette.ElectricCyan,
                    trackColor = NexoraPalette.SurfaceHighest
                )
            } else {
                LinearProgressIndicator(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(5.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = NexoraPalette.ElectricCyan,
                    trackColor = NexoraPalette.SurfaceHighest
                )
            }
        }
    }
}

/**
 * Responsive first-run Welcome screen for phones and tablets.
 * Shown once via MMKV flag and dismissed instantly on tap without delaying game launch.
 */
@Composable
fun NexoraWelcomeScreen(
    onGetStarted: () -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .background(NexoraPalette.BackgroundDeep)
    ) {
        val isWideScreen = maxWidth >= 600.dp

        Image(
            painter = painterResource(R.drawable.nexora_welcome_bg),
            contentDescription = null,
            modifier = Modifier
                .fillMaxSize()
                .alpha(0.88f),
            contentScale = ContentScale.Crop
        )

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0x9907090F),
                            Color(0xCC07090F)
                        )
                    )
                )
        )

        if (isWideScreen) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 48.dp, vertical = 32.dp)
                    .widthIn(max = 1040.dp)
                    .align(Alignment.Center),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(48.dp)
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    NexoraLogoMark(size = 84.dp)
                    Text(
                        text = stringResource(R.string.nexora_welcome_title, BuildKeys.LAUNCHER_NAME),
                        style = MaterialTheme.typography.headlineLarge,
                        fontWeight = FontWeight.Bold,
                        color = NexoraPalette.TextWhite
                    )
                    Text(
                        text = stringResource(R.string.nexora_welcome_subtitle),
                        style = MaterialTheme.typography.bodyLarge,
                        color = NexoraPalette.TextGray
                    )
                    Text(
                        text = stringResource(
                            R.string.nexora_meta_line,
                            BuildConfig.VERSION_NAME,
                            stringResource(R.string.nexora_developer_name)
                        ),
                        style = MaterialTheme.typography.labelMedium,
                        color = NexoraPalette.ElectricCyan
                    )
                }

                WelcomeActionPanel(
                    onGetStarted = onGetStarted,
                    modifier = Modifier.weight(0.95f)
                )
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 24.dp, vertical = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                NexoraLogoMark(size = 76.dp)
                Spacer(modifier = Modifier.height(20.dp))
                Text(
                    text = stringResource(R.string.nexora_welcome_title, BuildKeys.LAUNCHER_NAME),
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = NexoraPalette.TextWhite,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = stringResource(R.string.nexora_welcome_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = NexoraPalette.TextGray,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(24.dp))
                WelcomeActionPanel(
                    onGetStarted = onGetStarted,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun WelcomeActionPanel(
    onGetStarted: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(20.dp))
            .background(NexoraPalette.SurfaceDark.copy(alpha = 0.88f))
            .border(1.dp, NexoraPalette.OutlineDark, RoundedCornerShape(20.dp))
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        WelcomeFeatureRow(
            title = stringResource(R.string.nexora_feature_engine_title),
            summary = stringResource(R.string.nexora_feature_engine_summary)
        )
        WelcomeFeatureRow(
            title = stringResource(R.string.nexora_feature_theme_title),
            summary = stringResource(R.string.nexora_feature_theme_summary)
        )
        WelcomeFeatureRow(
            title = stringResource(R.string.nexora_feature_license_title),
            summary = stringResource(R.string.nexora_feature_license_summary)
        )
        Spacer(modifier = Modifier.height(4.dp))
        Button(
            onClick = onGetStarted,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = NexoraPalette.ElectricCyan,
                contentColor = Color(0xFF002029)
            )
        ) {
            Text(
                text = stringResource(R.string.nexora_welcome_get_started),
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}

@Composable
private fun WelcomeFeatureRow(
    title: String,
    summary: String,
) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.SemiBold,
            color = NexoraPalette.TextWhite
        )
        Text(
            text = summary,
            style = MaterialTheme.typography.bodySmall,
            color = NexoraPalette.TextGray
        )
    }
}
