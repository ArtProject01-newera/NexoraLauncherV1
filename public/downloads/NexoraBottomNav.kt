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

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.movtery.zalithlauncher.R
import com.movtery.zalithlauncher.ui.theme.NexoraPalette

enum class NexoraNavTab(
    @field:StringRes val labelRes: Int,
    @field:DrawableRes val selectedIconRes: Int,
    @field:DrawableRes val unselectedIconRes: Int,
) {
    HOME(
        labelRes = R.string.nexora_nav_home,
        selectedIconRes = R.drawable.ic_home_filled,
        unselectedIconRes = R.drawable.ic_home_filled,
    ),
    LIBRARY(
        labelRes = R.string.nexora_nav_library,
        selectedIconRes = R.drawable.ic_sports_esports_filled,
        unselectedIconRes = R.drawable.ic_sports_esports_outlined,
    ),
    MODS(
        labelRes = R.string.nexora_nav_mods,
        selectedIconRes = R.drawable.ic_extension_outlined,
        unselectedIconRes = R.drawable.ic_extension_outlined,
    ),
    FILES(
        labelRes = R.string.nexora_nav_files,
        selectedIconRes = R.drawable.ic_folder_filled,
        unselectedIconRes = R.drawable.ic_folder_outlined,
    ),
    SETTINGS(
        labelRes = R.string.nexora_nav_settings,
        selectedIconRes = R.drawable.ic_settings_filled,
        unselectedIconRes = R.drawable.ic_settings_filled,
    ),
}

@Composable
fun NexoraBottomNavBar(
    selectedTab: NexoraNavTab?,
    activeTaskCount: Int,
    onSelectTab: (NexoraNavTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 12.dp, vertical = 6.dp),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier
                .widthIn(max = 680.dp)
                .fillMaxWidth(),
            shape = RoundedCornerShape(18.dp),
            color = NexoraPalette.SurfaceDark.copy(alpha = 0.96f),
            border = BorderStroke(
                width = 1.dp,
                brush = Brush.horizontalGradient(
                    colors = listOf(
                        NexoraPalette.ElectricCyan.copy(alpha = 0.28f),
                        NexoraPalette.OutlineDark,
                        NexoraPalette.NeonPurple.copy(alpha = 0.28f),
                    )
                )
            ),
            tonalElevation = 0.dp,
            shadowElevation = 0.dp,
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 6.dp, vertical = 5.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NexoraNavTab.entries.forEach { tab ->
                    val isSelected = selectedTab == tab
                    val contentColor by animateColorAsState(
                        targetValue = if (isSelected) NexoraPalette.ElectricCyan else NexoraPalette.TextGray,
                        animationSpec = tween(durationMillis = 180, easing = FastOutSlowInEasing),
                        label = "nexora_nav_fg_${tab.name}"
                    )
                    val indicatorColor by animateColorAsState(
                        targetValue = if (isSelected) NexoraPalette.ElectricCyan.copy(alpha = 0.14f) else Color.Transparent,
                        animationSpec = tween(durationMillis = 180, easing = FastOutSlowInEasing),
                        label = "nexora_nav_bg_${tab.name}"
                    )
                    val showBadge = tab == NexoraNavTab.MODS && activeTaskCount > 0

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(13.dp))
                            .background(indicatorColor)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                                onClick = { onSelectTab(tab) },
                            )
                            .padding(vertical = 6.dp, horizontal = 4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        Box(contentAlignment = Alignment.TopEnd) {
                            Icon(
                                painter = painterResource(
                                    if (isSelected) tab.selectedIconRes else tab.unselectedIconRes
                                ),
                                contentDescription = stringResource(tab.labelRes),
                                tint = contentColor,
                                modifier = Modifier.size(20.dp),
                            )
                            if (showBadge) {
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(NexoraPalette.NeonPurple)
                                )
                            }
                        }
                        Text(
                            text = stringResource(tab.labelRes),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 10.sp,
                                fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Medium,
                                letterSpacing = 0.2.sp,
                            ),
                            color = contentColor,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Box(
                            modifier = Modifier
                                .height(2.dp)
                                .fillMaxWidth(0.38f)
                                .clip(RoundedCornerShape(1.dp))
                                .background(
                                    if (isSelected) {
                                        Brush.horizontalGradient(
                                            listOf(
                                                NexoraPalette.ElectricCyan,
                                                NexoraPalette.NeonPurple,
                                            )
                                        )
                                    } else {
                                        Brush.horizontalGradient(
                                            listOf(Color.Transparent, Color.Transparent)
                                        )
                                    }
                                )
                        )
                    }
                }
            }
        }
    }
}
