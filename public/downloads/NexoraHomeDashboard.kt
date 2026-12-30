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

package com.movtery.zalithlauncher.ui.screens.content

import android.text.format.DateUtils
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.movtery.zalithlauncher.BuildConfig
import com.movtery.zalithlauncher.R
import com.movtery.zalithlauncher.coroutine.Task
import com.movtery.zalithlauncher.coroutine.TaskSystem
import com.movtery.zalithlauncher.game.account.Account
import com.movtery.zalithlauncher.game.account.AccountsManager
import com.movtery.zalithlauncher.game.account.getAccountTypeName
import com.movtery.zalithlauncher.game.account.isAuthServerAccount
import com.movtery.zalithlauncher.game.account.isElyByAccount
import com.movtery.zalithlauncher.game.account.isLocalAccount
import com.movtery.zalithlauncher.game.account.isMicrosoftAccount
import com.movtery.zalithlauncher.game.path.GamePathManager
import com.movtery.zalithlauncher.game.renderer.Renderers
import com.movtery.zalithlauncher.game.version.installed.PlayTimeRepository
import com.movtery.zalithlauncher.game.version.installed.Version
import com.movtery.zalithlauncher.game.version.installed.VersionsManager
import com.movtery.zalithlauncher.BuildKeys
import com.movtery.zalithlauncher.setting.AllSettings
import com.movtery.zalithlauncher.ui.AndroidStringText
import com.movtery.zalithlauncher.ui.components.NexoraLogoMark
import com.movtery.zalithlauncher.ui.screens.content.elements.AccountAvatar
import com.movtery.zalithlauncher.ui.screens.content.elements.VersionIconImage
import com.movtery.zalithlauncher.ui.theme.NexoraPalette
import com.movtery.zalithlauncher.utils.PlayTimeUtils
import com.movtery.zalithlauncher.utils.file.formatFileSize
import com.movtery.zalithlauncher.utils.platform.bytesToMB
import com.movtery.zalithlauncher.utils.platform.getFreeMemory
import com.movtery.zalithlauncher.utils.platform.getTotalMemory
import com.movtery.zalithlauncher.utils.platform.getUsedMemory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

@Composable
fun NexoraHomeDashboard(
    onLaunchGame: (Version?) -> Unit,
    onOpenAccountManager: () -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenVersionSettings: (Version) -> Unit,
    onAddVersion: () -> Unit,
    onOpenGameDirectory: (String) -> Unit,
    onOpenPerformanceSettings: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenAbout: () -> Unit,
    onNavigateToStats: () -> Unit,
    onNavigateToPlayTimeStats: () -> Unit,
    onNavigateToLog: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val account by AccountsManager.currentAccountFlow.collectAsStateWithLifecycle()
    val currentVersion by VersionsManager.currentVersion.collectAsStateWithLifecycle()
    val allVersions by VersionsManager.versions.collectAsStateWithLifecycle()
    val isRefreshing by VersionsManager.isRefreshing.collectAsStateWithLifecycle()
    val tasks by TaskSystem.tasksFlow.collectAsStateWithLifecycle()

    var totalRamBytes by remember { mutableLongStateOf(0L) }
    var usedRamBytes by remember { mutableLongStateOf(0L) }
    var freeRamBytes by remember { mutableLongStateOf(0L) }

    LaunchedEffect(Unit) {
        while (true) {
            withContext(Dispatchers.IO) {
                totalRamBytes = getTotalMemory(context)
                usedRamBytes = getUsedMemory(context)
                freeRamBytes = getFreeMemory(context)
            }
            delay(5000L)
        }
    }

    val allocatedRamMb = remember(currentVersion, AllSettings.ramAllocation.state) {
        currentVersion?.getRamAllocation(context) ?: AllSettings.ramAllocation.getOrMin()
    }
    val rendererName = remember {
        if (Renderers.isCurrentRendererValid()) {
            Renderers.getCurrentRenderer().getRendererName()
        } else {
            "—"
        }
    }
    val fullScreenEnabled = AllSettings.gameFullScreen.state
    val fpsLimitEnabled = AllSettings.fpsLimitEnabled.state
    val fpsLimitValue = AllSettings.fpsLimit.state

    val versionNames = remember(allVersions) { allVersions.map { it.getVersionName() } }
    val recentVersions = remember(allVersions) {
        allVersions
            .sortedByDescending { PlayTimeRepository.getLastPlayed(it.getVersionName()) }
            .take(4)
    }
    val weeklyPlayTimeMs = remember(versionNames) {
        PlayTimeRepository.getLastNDaysTotal(versionNames, 7)
    }
    val totalPlayTimeMs = remember(versionNames) {
        versionNames.sumOf { PlayTimeRepository.getTotalPlayTime(it) }
    }
    val todayPlayTimeMs = remember(versionNames) {
        PlayTimeRepository.getDailyTotalPlayTime(PlayTimeRepository.today(), versionNames)
    }
    val playerRank = remember(totalPlayTimeMs, context) {
        PlayTimeUtils.getRankName(context, totalPlayTimeMs)
    }
    val gameDirPath = remember(currentVersion) {
        currentVersion?.getGameDir()?.absolutePath ?: GamePathManager.getCurrentPath()
    }

    val scrollState = rememberScrollState()

    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        val isWide = maxWidth >= 680.dp

        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (BuildConfig.DEBUG) {
                NexoraCard(
                    borderColor = NexoraPalette.NeonPurple.copy(alpha = 0.45f),
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_warning_outlined),
                            contentDescription = null,
                            tint = NexoraPalette.NeonPurple,
                            modifier = Modifier.size(18.dp),
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = stringResource(R.string.generic_warning),
                                style = MaterialTheme.typography.labelLarge,
                                color = NexoraPalette.TextWhite,
                            )
                            Text(
                                text = stringResource(R.string.launcher_version_debug_warning, BuildKeys.LAUNCHER_NAME),
                                style = MaterialTheme.typography.bodySmall,
                                color = NexoraPalette.TextGray,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }

            NexoraIdentityHeader(
                account = account,
                onOpenAccountManager = onOpenAccountManager,
                onOpenAbout = onOpenAbout,
            )

            AnimatedVisibility(
                visible = tasks.isNotEmpty(),
                enter = fadeIn() + expandVertically(),
                exit = fadeOut() + shrinkVertically(),
            ) {
                NexoraDownloadProgressCard(
                    tasks = tasks,
                    onCancelTask = { taskId -> TaskSystem.cancelTask(taskId) },
                )
            }

            if (isWide) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.Top,
                ) {
                    Column(
                        modifier = Modifier.weight(1.35f),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        NexoraHeroLaunchCard(
                            currentVersion = currentVersion,
                            isRefreshing = isRefreshing,
                            activeTasksCount = tasks.size,
                            gameDirPath = gameDirPath,
                            onPlayClick = {
                                if (currentVersion?.isValid() == true) {
                                    onLaunchGame(currentVersion)
                                } else {
                                    onAddVersion()
                                }
                            },
                            onChangeVersion = onOpenLibrary,
                            onOpenVersionSettings = {
                                currentVersion?.let { onOpenVersionSettings(it) }
                            },
                            onOpenGameDir = { onOpenGameDirectory(gameDirPath) },
                        )

                        NexoraRecentVersionsCard(
                            versions = recentVersions,
                            selectedVersion = currentVersion,
                            onSelectVersion = { version ->
                                if (version != currentVersion) {
                                    VersionsManager.saveVersion(version)
                                }
                            },
                            onOpenVersionSettings = onOpenVersionSettings,
                            onViewAll = onOpenLibrary,
                            onAddVersion = onAddVersion,
                        )
                    }

                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        NexoraPerformanceRamCard(
                            totalRamBytes = totalRamBytes,
                            usedRamBytes = usedRamBytes,
                            freeRamBytes = freeRamBytes,
                            allocatedRamMb = allocatedRamMb,
                            rendererName = rendererName,
                            fpsLimitEnabled = fpsLimitEnabled,
                            fpsLimitValue = fpsLimitValue,
                            onOpenPerformanceSettings = onOpenPerformanceSettings,
                        )

                        NexoraQuickSettingsCard(
                            fullScreenEnabled = fullScreenEnabled,
                            fpsLimitEnabled = fpsLimitEnabled,
                            fpsLimitValue = fpsLimitValue,
                            onToggleFullScreen = { AllSettings.gameFullScreen.save(!fullScreenEnabled) },
                            onToggleFpsLimit = { AllSettings.fpsLimitEnabled.save(!fpsLimitEnabled) },
                            onOpenPerformance = onOpenPerformanceSettings,
                            onOpenSettings = onOpenSettings,
                            onOpenAbout = onOpenAbout,
                        )

                        NexoraActivityCard(
                            todayPlayTimeMs = todayPlayTimeMs,
                            weeklyPlayTimeMs = weeklyPlayTimeMs,
                            totalPlayTimeMs = totalPlayTimeMs,
                            playerRank = playerRank,
                            installedCount = allVersions.size,
                            onOpenPlayTimeStats = onNavigateToPlayTimeStats,
                            onOpenGameStats = onNavigateToStats,
                            onOpenLog = {
                                val latestLog = currentVersion?.getGameDir()?.resolve("logs/latest.log")?.absolutePath
                                if (!latestLog.isNullOrBlank()) {
                                    onNavigateToLog(latestLog)
                                }
                            },
                            canOpenLog = currentVersion?.getGameDir()?.resolve("logs/latest.log")?.exists() == true,
                        )
                    }
                }
            } else {
                NexoraHeroLaunchCard(
                    currentVersion = currentVersion,
                    isRefreshing = isRefreshing,
                    activeTasksCount = tasks.size,
                    gameDirPath = gameDirPath,
                    onPlayClick = {
                        if (currentVersion?.isValid() == true) {
                            onLaunchGame(currentVersion)
                        } else {
                            onAddVersion()
                        }
                    },
                    onChangeVersion = onOpenLibrary,
                    onOpenVersionSettings = {
                        currentVersion?.let { onOpenVersionSettings(it) }
                    },
                    onOpenGameDir = { onOpenGameDirectory(gameDirPath) },
                )

                NexoraPerformanceRamCard(
                    totalRamBytes = totalRamBytes,
                    usedRamBytes = usedRamBytes,
                    freeRamBytes = freeRamBytes,
                    allocatedRamMb = allocatedRamMb,
                    rendererName = rendererName,
                    fpsLimitEnabled = fpsLimitEnabled,
                    fpsLimitValue = fpsLimitValue,
                    onOpenPerformanceSettings = onOpenPerformanceSettings,
                )

                NexoraRecentVersionsCard(
                    versions = recentVersions,
                    selectedVersion = currentVersion,
                    onSelectVersion = { version ->
                        if (version != currentVersion) {
                            VersionsManager.saveVersion(version)
                        }
                    },
                    onOpenVersionSettings = onOpenVersionSettings,
                    onViewAll = onOpenLibrary,
                    onAddVersion = onAddVersion,
                )

                NexoraQuickSettingsCard(
                    fullScreenEnabled = fullScreenEnabled,
                    fpsLimitEnabled = fpsLimitEnabled,
                    fpsLimitValue = fpsLimitValue,
                    onToggleFullScreen = { AllSettings.gameFullScreen.save(!fullScreenEnabled) },
                    onToggleFpsLimit = { AllSettings.fpsLimitEnabled.save(!fpsLimitEnabled) },
                    onOpenPerformance = onOpenPerformanceSettings,
                    onOpenSettings = onOpenSettings,
                    onOpenAbout = onOpenAbout,
                )

                NexoraActivityCard(
                    todayPlayTimeMs = todayPlayTimeMs,
                    weeklyPlayTimeMs = weeklyPlayTimeMs,
                    totalPlayTimeMs = totalPlayTimeMs,
                    playerRank = playerRank,
                    installedCount = allVersions.size,
                    onOpenPlayTimeStats = onNavigateToPlayTimeStats,
                    onOpenGameStats = onNavigateToStats,
                    onOpenLog = {
                        val latestLog = currentVersion?.getGameDir()?.resolve("logs/latest.log")?.absolutePath
                        if (!latestLog.isNullOrBlank()) {
                            onNavigateToLog(latestLog)
                        }
                    },
                    canOpenLog = currentVersion?.getGameDir()?.resolve("logs/latest.log")?.exists() == true,
                )
            }

            Spacer(modifier = Modifier.height(6.dp))
        }
    }
}

@Composable
private fun NexoraCard(
    modifier: Modifier = Modifier,
    borderColor: Color = NexoraPalette.OutlineDark,
    backgroundColor: Color = NexoraPalette.SurfaceElevated,
    content: @Composable () -> Unit,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = backgroundColor,
        border = BorderStroke(1.dp, borderColor),
        tonalElevation = 0.dp,
        shadowElevation = 0.dp,
        content = content,
    )
}

@Composable
private fun NexoraIdentityHeader(
    account: Account?,
    onOpenAccountManager: () -> Unit,
    onOpenAbout: () -> Unit,
) {
    val accountStatusText = when {
        account == null -> stringResource(R.string.nexora_home_account_signed_out)
        account.isMicrosoftAccount() -> stringResource(R.string.nexora_home_account_microsoft)
        account.isElyByAccount() -> stringResource(R.string.nexora_home_account_elyby)
        account.isAuthServerAccount() -> getAccountTypeName(account)
        account.isLocalAccount() -> stringResource(R.string.nexora_home_account_local)
        else -> getAccountTypeName(account)
    }

    val statusColor = when {
        account == null -> NexoraPalette.TextGray
        account.isMicrosoftAccount() -> NexoraPalette.ElectricCyan
        else -> NexoraPalette.NeonPurple
    }

    NexoraCard(
        backgroundColor = NexoraPalette.SurfaceDark,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(onClick = onOpenAbout)
            ) {
                NexoraLogoMark(size = 44.dp, animate = false)
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(
                    text = stringResource(R.string.nexora_home_welcome),
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.Bold,
                    ),
                    color = NexoraPalette.TextWhite,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = if (account != null) {
                        stringResource(R.string.nexora_home_ready_subtitle, account.username)
                    } else {
                        stringResource(R.string.nexora_home_signin_subtitle)
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = NexoraPalette.TextGray,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            Surface(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(onClick = onOpenAccountManager),
                shape = RoundedCornerShape(12.dp),
                color = NexoraPalette.SurfaceElevated,
                border = BorderStroke(1.dp, statusColor.copy(alpha = 0.35f)),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AccountAvatar(
                        account = account,
                        avatarSize = 30.dp,
                        onClick = onOpenAccountManager,
                    )
                    Column(
                        verticalArrangement = Arrangement.spacedBy(1.dp),
                    ) {
                        Text(
                            text = account?.username ?: stringResource(R.string.nexora_home_account_tap_signin),
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = FontWeight.SemiBold,
                            ),
                            color = NexoraPalette.TextWhite,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(statusColor)
                            )
                            Text(
                                text = accountStatusText,
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                color = statusColor,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NexoraHeroLaunchCard(
    currentVersion: Version?,
    isRefreshing: Boolean,
    activeTasksCount: Int,
    gameDirPath: String,
    onPlayClick: () -> Unit,
    onChangeVersion: () -> Unit,
    onOpenVersionSettings: () -> Unit,
    onOpenGameDir: () -> Unit,
) {
    val hasValidVersion = currentVersion?.isValid() == true
    val statusLabel = when {
        isRefreshing -> stringResource(R.string.nexora_home_status_refreshing)
        activeTasksCount > 0 -> stringResource(R.string.nexora_home_status_downloading, activeTasksCount)
        hasValidVersion -> stringResource(R.string.nexora_home_status_ready)
        else -> stringResource(R.string.nexora_home_status_no_version)
    }
    val statusColor = when {
        activeTasksCount > 0 -> NexoraPalette.NeonPurple
        hasValidVersion -> NexoraPalette.ElectricCyan
        else -> NexoraPalette.TextGray
    }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = NexoraPalette.SurfaceElevated,
        border = BorderStroke(
            width = 1.dp,
            brush = Brush.linearGradient(
                colors = listOf(
                    NexoraPalette.ElectricCyan.copy(alpha = 0.55f),
                    NexoraPalette.OutlineDark,
                    NexoraPalette.NeonPurple.copy(alpha = 0.45f),
                )
            )
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            NexoraPalette.ElectricCyan.copy(alpha = 0.08f),
                            Color.Transparent,
                        )
                    )
                )
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = stringResource(R.string.nexora_home_selected_version).uppercase(),
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.SemiBold,
                        letterSpacing = 1.sp,
                    ),
                    color = NexoraPalette.TextGray,
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(statusColor)
                    )
                    Text(
                        text = statusLabel,
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                        color = statusColor,
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (currentVersion != null) {
                    VersionIconImage(
                        version = currentVersion,
                        modifier = Modifier
                            .size(54.dp)
                            .clip(RoundedCornerShape(14.dp)),
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .size(54.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(NexoraPalette.SurfaceHigh),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_sports_esports_outlined),
                            contentDescription = null,
                            tint = NexoraPalette.TextGray,
                            modifier = Modifier.size(26.dp),
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        text = currentVersion?.getVersionName()
                            ?: stringResource(R.string.nexora_home_no_version_title),
                        style = MaterialTheme.typography.titleLarge.copy(
                            fontWeight = FontWeight.Bold,
                        ),
                        color = NexoraPalette.TextWhite,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = currentVersion?.getVersionSummary()?.takeIf { it.isNotBlank() }
                            ?: currentVersion?.getVersionInfo()?.minecraftVersion
                            ?: stringResource(R.string.nexora_home_no_version_desc),
                        style = MaterialTheme.typography.bodySmall,
                        color = NexoraPalette.TextGray,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                if (hasValidVersion) {
                    IconButton(onClick = onOpenVersionSettings) {
                        Icon(
                            painter = painterResource(R.drawable.ic_settings_filled),
                            contentDescription = stringResource(R.string.versions_manage_settings),
                            tint = NexoraPalette.TextGray,
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Button(
                    onClick = onPlayClick,
                    enabled = !isRefreshing,
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NexoraPalette.ElectricCyan,
                        contentColor = Color(0xFF002029),
                        disabledContainerColor = NexoraPalette.SurfaceHigh,
                        disabledContentColor = NexoraPalette.TextGray,
                    ),
                ) {
                    Icon(
                        painter = painterResource(
                            if (hasValidVersion) R.drawable.ic_play_arrow_filled else R.drawable.ic_download
                        ),
                        contentDescription = null,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (hasValidVersion) {
                            stringResource(R.string.main_launch_game)
                        } else {
                            stringResource(R.string.nexora_lib_add_version)
                        },
                        style = MaterialTheme.typography.labelLarge.copy(
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.4.sp,
                        ),
                    )
                }

                OutlinedButton(
                    onClick = onChangeVersion,
                    modifier = Modifier.height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, NexoraPalette.OutlineDark),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = NexoraPalette.TextWhite,
                    ),
                    contentPadding = PaddingValues(horizontal = 14.dp),
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_sports_esports_outlined),
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                        tint = NexoraPalette.ElectricCyan,
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = stringResource(R.string.nexora_home_switch_version),
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        maxLines = 1,
                    )
                }
            }

            HorizontalDivider(color = NexoraPalette.OutlineVariantDark)

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(onClick = onOpenGameDir)
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    painter = painterResource(R.drawable.ic_folder_outlined),
                    contentDescription = null,
                    tint = NexoraPalette.NeonPurple,
                    modifier = Modifier.size(16.dp),
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.nexora_home_game_directory),
                        style = MaterialTheme.typography.labelSmall,
                        color = NexoraPalette.TextGray,
                    )
                    Text(
                        text = gameDirPath,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                        ),
                        color = NexoraPalette.TextWhite,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Icon(
                    painter = painterResource(R.drawable.ic_arrow_right_rounded),
                    contentDescription = null,
                    tint = NexoraPalette.TextGray,
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    }
}

@Composable
private fun NexoraDownloadProgressCard(
    tasks: List<Task>,
    onCancelTask: (String) -> Unit,
) {
    NexoraCard(
        borderColor = NexoraPalette.NeonPurple.copy(alpha = 0.5f),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_download),
                        contentDescription = null,
                        tint = NexoraPalette.NeonPurple,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = stringResource(R.string.nexora_home_downloads_title, tasks.size),
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = NexoraPalette.TextWhite,
                    )
                }
            }

            tasks.take(3).forEach { task ->
                val progress by task.progress.collectAsStateWithLifecycle()
                val message by task.message.collectAsStateWithLifecycle()
                val rateBytes by task.rateBytesPerSec.collectAsStateWithLifecycle()

                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = NexoraPalette.SurfaceDark,
                    border = BorderStroke(1.dp, NexoraPalette.OutlineVariantDark),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            message?.let { msg ->
                                AndroidStringText(
                                    text = msg,
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        color = NexoraPalette.TextWhite,
                                    ),
                                )
                            }
                            if (progress < 0f) {
                                LinearProgressIndicator(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(3.dp)),
                                    color = NexoraPalette.ElectricCyan,
                                    trackColor = NexoraPalette.SurfaceHigh,
                                )
                            } else {
                                LinearProgressIndicator(
                                    progress = { progress.coerceIn(0f, 1f) },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(3.dp)),
                                    color = NexoraPalette.ElectricCyan,
                                    trackColor = NexoraPalette.SurfaceHigh,
                                )
                            }
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                if (progress >= 0f) {
                                    Text(
                                        text = "${(progress * 100).toInt()}%",
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontFamily = FontFamily.Monospace,
                                            color = NexoraPalette.ElectricCyan,
                                        ),
                                    )
                                }
                                rateBytes?.let { bytes ->
                                    val formatted = remember(bytes) { "${formatFileSize(bytes)}/s" }
                                    Text(
                                        text = formatted,
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontFamily = FontFamily.Monospace,
                                            color = NexoraPalette.TextGray,
                                        ),
                                    )
                                }
                            }
                        }

                        IconButton(
                            onClick = { onCancelTask(task.id) },
                            modifier = Modifier.size(32.dp),
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_close),
                                contentDescription = stringResource(R.string.generic_cancel),
                                tint = NexoraPalette.TextGray,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NexoraPerformanceRamCard(
    totalRamBytes: Long,
    usedRamBytes: Long,
    freeRamBytes: Long,
    allocatedRamMb: Int,
    rendererName: String,
    fpsLimitEnabled: Boolean,
    fpsLimitValue: Int,
    onOpenPerformanceSettings: () -> Unit,
) {
    val totalMb = remember(totalRamBytes) { totalRamBytes.bytesToMB(decimals = 0).toLong() }
    val usedMb = remember(usedRamBytes) { usedRamBytes.bytesToMB(decimals = 0).toLong() }
    val freeMb = remember(freeRamBytes) { freeRamBytes.bytesToMB(decimals = 0).toLong() }
    val usageRatio = remember(usedRamBytes, totalRamBytes) {
        if (totalRamBytes > 0L) (usedRamBytes.toFloat() / totalRamBytes.toFloat()).coerceIn(0f, 1f) else 0f
    }

    NexoraCard {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_dashboard_outlined),
                        contentDescription = null,
                        tint = NexoraPalette.ElectricCyan,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = stringResource(R.string.nexora_home_performance_title),
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = NexoraPalette.TextWhite,
                    )
                }
                TextButton(
                    onClick = onOpenPerformanceSettings,
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                ) {
                    Text(
                        text = stringResource(R.string.nexora_home_tune),
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = NexoraPalette.ElectricCyan,
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = stringResource(R.string.nexora_home_ram_usage),
                        style = MaterialTheme.typography.labelSmall,
                        color = NexoraPalette.TextGray,
                    )
                    Text(
                        text = if (totalMb > 0L) "${usedMb} MB / ${totalMb} MB" else "—",
                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace),
                        color = NexoraPalette.TextWhite,
                    )
                }
                LinearProgressIndicator(
                    progress = { usageRatio },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(7.dp)
                        .clip(RoundedCornerShape(4.dp)),
                    color = if (usageRatio > 0.85f) NexoraPalette.NeonPurple else NexoraPalette.ElectricCyan,
                    trackColor = NexoraPalette.SurfaceHigh,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = stringResource(R.string.nexora_home_ram_allocated, allocatedRamMb),
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontFamily = FontFamily.Monospace,
                            color = NexoraPalette.ElectricCyan,
                        ),
                    )
                    Text(
                        text = if (freeMb > 0L) stringResource(R.string.nexora_home_ram_free, freeMb) else "",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontFamily = FontFamily.Monospace,
                            color = NexoraPalette.TextGray,
                        ),
                    )
                }
            }

            HorizontalDivider(color = NexoraPalette.OutlineVariantDark)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                MetricBox(
                    modifier = Modifier.weight(1f),
                    label = stringResource(R.string.nexora_home_renderer),
                    value = rendererName,
                )
                MetricBox(
                    modifier = Modifier.weight(1f),
                    label = stringResource(R.string.nexora_home_fps_limit),
                    value = if (fpsLimitEnabled) "${fpsLimitValue} FPS" else stringResource(R.string.nexora_home_unlimited),
                )
            }
        }
    }
}

@Composable
private fun MetricBox(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = NexoraPalette.SurfaceDark,
        border = BorderStroke(1.dp, NexoraPalette.OutlineVariantDark),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                color = NexoraPalette.TextGray,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = value,
                style = MaterialTheme.typography.labelMedium.copy(
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = FontFamily.Monospace,
                ),
                color = NexoraPalette.TextWhite,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun NexoraQuickSettingsCard(
    fullScreenEnabled: Boolean,
    fpsLimitEnabled: Boolean,
    fpsLimitValue: Int,
    onToggleFullScreen: () -> Unit,
    onToggleFpsLimit: () -> Unit,
    onOpenPerformance: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenAbout: () -> Unit,
) {
    NexoraCard {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = stringResource(R.string.nexora_home_quick_settings),
                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                color = NexoraPalette.TextWhite,
            )

            QuickToggleRow(
                iconRes = R.drawable.ic_fullscreen,
                label = stringResource(R.string.nexora_home_fullscreen),
                checked = fullScreenEnabled,
                onToggle = onToggleFullScreen,
            )

            QuickToggleRow(
                iconRes = R.drawable.ic_video_settings,
                label = stringResource(R.string.nexora_home_fps_cap_label, fpsLimitValue),
                checked = fpsLimitEnabled,
                onToggle = onToggleFpsLimit,
            )

            HorizontalDivider(color = NexoraPalette.OutlineVariantDark)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_build_outlined,
                    label = stringResource(R.string.nexora_home_action_perf),
                    onClick = onOpenPerformance,
                )
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_settings_filled,
                    label = stringResource(R.string.nexora_nav_settings),
                    onClick = onOpenSettings,
                )
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_info_outlined,
                    label = stringResource(R.string.nexora_home_action_about),
                    onClick = onOpenAbout,
                )
            }
        }
    }
}

@Composable
private fun QuickToggleRow(
    @DrawableRes iconRes: Int,
    label: String,
    checked: Boolean,
    onToggle: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onToggle)
            .padding(horizontal = 6.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(
            painter = painterResource(iconRes),
            contentDescription = null,
            tint = if (checked) NexoraPalette.ElectricCyan else NexoraPalette.TextGray,
            modifier = Modifier.size(18.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
            color = NexoraPalette.TextWhite,
            modifier = Modifier.weight(1f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Switch(
            checked = checked,
            onCheckedChange = { onToggle() },
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF002029),
                checkedTrackColor = NexoraPalette.ElectricCyan,
                uncheckedThumbColor = NexoraPalette.TextGray,
                uncheckedTrackColor = NexoraPalette.SurfaceHigh,
            ),
        )
    }
}

@Composable
private fun QuickActionTile(
    @DrawableRes iconRes: Int,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = NexoraPalette.SurfaceDark,
        border = BorderStroke(1.dp, NexoraPalette.OutlineVariantDark),
    ) {
        Column(
            modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                painter = painterResource(iconRes),
                contentDescription = label,
                tint = NexoraPalette.ElectricCyan,
                modifier = Modifier.size(16.dp),
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                color = NexoraPalette.TextWhite,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun NexoraRecentVersionsCard(
    versions: List<Version>,
    selectedVersion: Version?,
    onSelectVersion: (Version) -> Unit,
    onOpenVersionSettings: (Version) -> Unit,
    onViewAll: () -> Unit,
    onAddVersion: () -> Unit,
) {
    NexoraCard {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_sports_esports_outlined),
                        contentDescription = null,
                        tint = NexoraPalette.NeonPurple,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = stringResource(R.string.nexora_home_recent_versions),
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = NexoraPalette.TextWhite,
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                    TextButton(
                        onClick = onAddVersion,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                    ) {
                        Text(
                            text = stringResource(R.string.nexora_lib_add_short),
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = NexoraPalette.ElectricCyan,
                        )
                    }
                    TextButton(
                        onClick = onViewAll,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                    ) {
                        Text(
                            text = stringResource(R.string.nexora_home_view_all),
                            style = MaterialTheme.typography.labelSmall,
                            color = NexoraPalette.TextGray,
                        )
                    }
                }
            }

            if (versions.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = NexoraPalette.SurfaceDark,
                    border = BorderStroke(1.dp, NexoraPalette.OutlineVariantDark),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = stringResource(R.string.nexora_home_no_version_desc),
                            style = MaterialTheme.typography.bodySmall,
                            color = NexoraPalette.TextGray,
                        )
                        OutlinedButton(
                            onClick = onAddVersion,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, NexoraPalette.ElectricCyan.copy(alpha = 0.5f)),
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_add),
                                contentDescription = null,
                                tint = NexoraPalette.ElectricCyan,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = stringResource(R.string.nexora_lib_add_version),
                                color = NexoraPalette.ElectricCyan,
                                style = MaterialTheme.typography.labelMedium,
                            )
                        }
                    }
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    versions.forEach { version ->
                        val isSelected = version == selectedVersion
                        val lastPlayed = remember(version) {
                            PlayTimeRepository.getLastPlayed(version.getVersionName())
                        }
                        val lastPlayedText = remember(lastPlayed) {
                            if (lastPlayed > 0L) {
                                DateUtils.getRelativeTimeSpanString(
                                    lastPlayed,
                                    System.currentTimeMillis(),
                                    DateUtils.MINUTE_IN_MILLIS,
                                ).toString()
                            } else {
                                null
                            }
                        }

                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { onSelectVersion(version) },
                            shape = RoundedCornerShape(12.dp),
                            color = if (isSelected) NexoraPalette.ElectricCyan.copy(alpha = 0.08f) else NexoraPalette.SurfaceDark,
                            border = BorderStroke(
                                1.dp,
                                if (isSelected) NexoraPalette.ElectricCyan.copy(alpha = 0.5f) else NexoraPalette.OutlineVariantDark,
                            ),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                VersionIconImage(
                                    version = version,
                                    modifier = Modifier
                                        .size(34.dp)
                                        .clip(RoundedCornerShape(9.dp)),
                                )
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(1.dp),
                                ) {
                                    Text(
                                        text = version.getVersionName(),
                                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                                        color = NexoraPalette.TextWhite,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = lastPlayedText
                                            ?: version.getVersionSummary().ifBlank { version.getVersionInfo()?.minecraftVersion ?: "" },
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (isSelected) NexoraPalette.ElectricCyan else NexoraPalette.TextGray,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                if (isSelected) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_check),
                                        contentDescription = stringResource(R.string.nexora_lib_selected),
                                        tint = NexoraPalette.ElectricCyan,
                                        modifier = Modifier.size(18.dp),
                                    )
                                }
                                IconButton(
                                    onClick = { onOpenVersionSettings(version) },
                                    modifier = Modifier.size(30.dp),
                                ) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_more_vert),
                                        contentDescription = stringResource(R.string.versions_manage_settings),
                                        tint = NexoraPalette.TextGray,
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NexoraActivityCard(
    todayPlayTimeMs: Long,
    weeklyPlayTimeMs: Long,
    totalPlayTimeMs: Long,
    playerRank: String,
    installedCount: Int,
    onOpenPlayTimeStats: () -> Unit,
    onOpenGameStats: () -> Unit,
    onOpenLog: () -> Unit,
    canOpenLog: Boolean,
) {
    val context = LocalContext.current

    NexoraCard {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_schedule_outlined),
                        contentDescription = null,
                        tint = NexoraPalette.ElectricCyan,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = stringResource(R.string.nexora_home_latest_activity),
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = NexoraPalette.TextWhite,
                    )
                }
                Text(
                    text = playerRank,
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                    color = NexoraPalette.NeonPurple,
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                MetricBox(
                    modifier = Modifier.weight(1f),
                    label = stringResource(R.string.nexora_home_stat_today),
                    value = PlayTimeUtils.formatPlayTime(context, todayPlayTimeMs),
                )
                MetricBox(
                    modifier = Modifier.weight(1f),
                    label = stringResource(R.string.nexora_home_stat_week),
                    value = PlayTimeUtils.formatPlayTime(context, weeklyPlayTimeMs),
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                MetricBox(
                    modifier = Modifier.weight(1f),
                    label = stringResource(R.string.nexora_home_stat_total),
                    value = PlayTimeUtils.formatPlayTime(context, totalPlayTimeMs),
                )
                MetricBox(
                    modifier = Modifier.weight(1f),
                    label = stringResource(R.string.nexora_home_stat_installed),
                    value = installedCount.toString(),
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_schedule_outlined,
                    label = stringResource(R.string.nexora_home_action_playtime),
                    onClick = onOpenPlayTimeStats,
                )
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_dashboard_outlined,
                    label = stringResource(R.string.nexora_home_action_stats),
                    onClick = onOpenGameStats,
                )
                if (canOpenLog) {
                    QuickActionTile(
                        modifier = Modifier.weight(1f),
                        iconRes = R.drawable.ic_terminal_outlined,
                        label = stringResource(R.string.nexora_home_action_log),
                        onClick = onOpenLog,
                    )
                }
            }
        }
    }
}
