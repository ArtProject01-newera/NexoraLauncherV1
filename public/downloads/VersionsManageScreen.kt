/*
 * Zalith Launcher 2
 * Copyright (C) 2025 MovTery <movtery228@qq.com> and contributors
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

package com.movtery.zalithlauncher.ui.screens.content

import android.content.Context
import android.os.Environment
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import com.movtery.zalithlauncher.ui.components.SimpleAlertDialog
import com.movtery.zalithlauncher.game.version.download.NexoraDownloadTrust
import androidx.compose.runtime.rememberCoroutineScope
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.scrollbar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.movtery.zalithlauncher.R
import com.movtery.zalithlauncher.game.path.GamePathManager
import com.movtery.zalithlauncher.game.version.installed.Version
import com.movtery.zalithlauncher.game.version.installed.VersionComparator
import com.movtery.zalithlauncher.game.version.installed.VersionMover
import com.movtery.zalithlauncher.game.version.installed.VersionType
import com.movtery.zalithlauncher.game.version.installed.VersionsManager
import com.movtery.zalithlauncher.game.version.installed.cleanup.GameAssetCleaner
import com.movtery.zalithlauncher.ui.activities.MainActivity
import com.movtery.zalithlauncher.ui.base.BaseScreen
import com.movtery.zalithlauncher.ui.components.BackgroundCard
import com.movtery.zalithlauncher.ui.components.CardTitleLayout
import com.movtery.zalithlauncher.ui.components.EdgeDirection
import com.movtery.zalithlauncher.ui.components.IconTextButton
import com.movtery.zalithlauncher.ui.components.MarqueeText
import com.movtery.zalithlauncher.ui.theme.NexoraPalette
import com.movtery.zalithlauncher.ui.components.ScalingActionButton
import com.movtery.zalithlauncher.ui.components.ScalingLabel
import com.movtery.zalithlauncher.ui.components.fadeEdge
import com.movtery.zalithlauncher.ui.screens.NormalNavKey
import com.movtery.zalithlauncher.ui.screens.content.elements.CleanupOperation
import com.movtery.zalithlauncher.ui.screens.content.elements.GameFolderOperation
import com.movtery.zalithlauncher.ui.screens.content.elements.GameFolderOperationDialog
import com.movtery.zalithlauncher.ui.screens.content.elements.GamePathItemLayout
import com.movtery.zalithlauncher.ui.screens.content.elements.GamePathOperation
import com.movtery.zalithlauncher.ui.screens.content.elements.VersionCategory
import com.movtery.zalithlauncher.ui.screens.content.elements.VersionCategoryItem
import com.movtery.zalithlauncher.ui.screens.content.elements.VersionItemCallbacks
import com.movtery.zalithlauncher.ui.screens.content.elements.VersionItemLayout
import com.movtery.zalithlauncher.ui.screens.content.elements.VersionsOperation
import com.movtery.zalithlauncher.utils.ShortcutUtils
import com.movtery.zalithlauncher.utils.animation.swapAnimateDpAsState
import com.movtery.zalithlauncher.utils.canHandlePermission
import com.movtery.zalithlauncher.utils.checkStoragePermissions
import com.movtery.zalithlauncher.viewmodel.ErrorViewModel
import com.movtery.zalithlauncher.viewmodel.EventViewModel
import com.movtery.zalithlauncher.viewmodel.ScreenBackStackViewModel
import com.movtery.zalithlauncher.viewmodel.sendKeepScreen
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

private class VersionsScreenViewModel : ViewModel() {
    /** 版本类别分类 */
    var versionCategory by mutableStateOf(VersionCategory.ALL)
        private set
    /** 重排序刷新key */
    var resortKey by mutableIntStateOf(0)
        private set

    /** 游戏路径相关操作 */
    var gamePathOperation by mutableStateOf<GamePathOperation>(GamePathOperation.None)

    /** 全部版本的数量 */
    var allVersionsCount by mutableIntStateOf(0)
    /** 原版版本数量 */
    var vanillaVersionsCount by mutableIntStateOf(0)
    /** 模组加载器版本数量 */
    var modloaderVersionsCount by mutableIntStateOf(0)

    fun startRefreshVersions() {
        if (!VersionsManager.isRefreshing.value) {
            VersionsManager.refresh("VersionsScreenViewModel.startRefreshVersions")
        }
    }

    private var currentJob: Job? = null
    private var mutex: Mutex = Mutex()

    /**
     * 变更当前版本列表的过滤类型
     */
    fun changeCategory(category: VersionCategory) {
        currentJob?.cancel()
        currentJob = viewModelScope.launch {
            mutex.withLock {
                this@VersionsScreenViewModel.versionCategory = category
            }
        }
    }

    /**
     * 重新排序当前版本列表
     */
    fun resortVersions() {
        resortKey++
    }

    /** 清理游戏文件操作 */
    var cleanupOperation by mutableStateOf<CleanupOperation>(CleanupOperation.None)

    /** 游戏无用资源清理者 */
    var cleaner by mutableStateOf<GameAssetCleaner?>(null)

    /** 游戏文件夹操作（移动版本） */
    var gameFolderOperation by mutableStateOf<GameFolderOperation>(GameFolderOperation.None)

    /** 版本移动器 */
    var mover by mutableStateOf<VersionMover?>(null)

    fun startMoveVersions(
        context: Context,
        versions: List<Version>,
        targetPath: String,
        onStart: () -> Unit = {},
        onStop: () -> Unit = {},
        onComplete: ((List<String>, List<Pair<String, String>>) -> Unit)? = null
    ) {
        mover = VersionMover(
            context = context,
            scope = viewModelScope,
            versions = versions,
            sourceGameHome = GamePathManager.currentPath.value,
            targetGamePath = targetPath,
            changeState = { gameFolderOperation = it }
        ).also {
            gameFolderOperation = GameFolderOperation.MoveVersionsProgress(it)
            it.start(
                onEnd = { moved, failed ->
                    mover = null
                    gameFolderOperation = GameFolderOperation.MoveVersionsResult(moved, failed)
                    onComplete?.invoke(moved, failed)
                    onStop()
                },
                onThrowable = { th ->
                    mover = null
                    gameFolderOperation = GameFolderOperation.None
                    onStop()
                }
            )
        }
        onStart()
    }

    fun cancelMove() {
        mover?.cancel()
        mover = null
        gameFolderOperation = GameFolderOperation.None
    }

    fun cleanUnusedFiles(
        onStart: () -> Unit = {},
        onStop: () -> Unit = {}
    ) {
        cleaner = GameAssetCleaner(
            scope = viewModelScope
        ).also {
            cleanupOperation = CleanupOperation.Clean
            it.start(
                onEnd = { count, size ->
                    cleaner = null
                    cleanupOperation = CleanupOperation.Success(count, size)
                    onStop()
                },
                onThrowable = { th ->
                    cleaner = null
                    cleanupOperation = CleanupOperation.Error(th)
                    onStop()
                }
            )
        }
        onStart()
    }

    fun cancelCleaner() {
        cleaner?.cancel()
        cleaner = null
        cleanupOperation = CleanupOperation.None
    }

    override fun onCleared() {
        cancelCleaner()
        cancelMove()
        currentJob?.cancel()
    }
}

@Composable
private fun rememberVersionViewModel() : VersionsScreenViewModel {
    return viewModel(
        key = NormalNavKey.VersionsManager.toString()
    ) {
        VersionsScreenViewModel()
    }
}

@Composable
private fun rememberVersions(
    versions: StateFlow<List<Version>>,
    viewModel: VersionsScreenViewModel,
): State<List<Version>> {
    val vers by versions.collectAsStateWithLifecycle()
    val category = viewModel.versionCategory
    val resortKey = viewModel.resortKey

    return remember(vers, category, resortKey) {
        derivedStateOf {
            viewModel.allVersionsCount = vers.size

            val vanillaVersions = vers
                .filter { ver -> ver.versionType == VersionType.VANILLA }
                .also { viewModel.vanillaVersionsCount = it.size }
            val modloaderVersions = vers
                .filter { ver -> ver.versionType == VersionType.MODLOADERS }
                .also { viewModel.modloaderVersionsCount = it.size }

            when (category) {
                VersionCategory.ALL -> vers
                VersionCategory.VANILLA -> vanillaVersions
                VersionCategory.MODLOADER -> modloaderVersions
            }.sortedWith(VersionComparator)
        }
    }
}

@Composable
fun VersionsManageScreen(
    backScreenViewModel: ScreenBackStackViewModel,
    navigateToVersions: (Version) -> Unit,
    navigateToExport: (Version) -> Unit,
    eventViewModel: EventViewModel,
    submitError: (ErrorViewModel.ThrowableMessage) -> Unit
) {
    val viewModel = rememberVersionViewModel()
    val context = LocalContext.current

    val versions by rememberVersions(VersionsManager.versions, viewModel)
    val currentVersion by VersionsManager.currentVersion.collectAsStateWithLifecycle()
    val isRefreshing by VersionsManager.isRefreshing.collectAsStateWithLifecycle()

    GamePathOperation(
        gamePathOperation = viewModel.gamePathOperation,
        changeState = { viewModel.gamePathOperation = it },
        submitError = submitError
    )

    GameFolderOperationDialog(
        operation = viewModel.gameFolderOperation,
        changeState = { viewModel.gameFolderOperation = it },
        versions = versions,
        onStartMove = { selectedVersions, targetPath ->
            viewModel.startMoveVersions(
                context = context,
                versions = selectedVersions,
                targetPath = targetPath,
                onStart = { eventViewModel.sendKeepScreen(true) },
                onStop = { eventViewModel.sendKeepScreen(false) }
            )
        }
    )

    BaseScreen(
        screenKey = NormalNavKey.VersionsManager,
        currentKey = backScreenViewModel.mainScreen.currentKey
    ) { isVisible ->
        Row {
            LeftMenu(
                isVisible = isVisible,
                isRefreshing = isRefreshing,
                swapToFileSelector = { path ->
                    backScreenViewModel.mainScreen.backStack.navigateToFileSelector(
                        startPath = path,
                        selectFile = false,
                        saveKey = NormalNavKey.VersionsManager
                    ) { path ->
                        viewModel.gamePathOperation = GamePathOperation.AddNewPath(path)
                    }
                },
                onCleanupGameFiles = {
                    if (viewModel.cleanupOperation == CleanupOperation.None) {
                        viewModel.cleanupOperation = CleanupOperation.Tip
                    }
                },
                onMoveVersions = {
                    viewModel.gameFolderOperation = GameFolderOperation.MoveVersionsSelect
                },
                changePathOperation = {
                    viewModel.gamePathOperation = it
                },
                modifier = Modifier
                    .fillMaxHeight()
                    .weight(2.5f)
            )

            VersionsLayout(
                isVisible = isVisible,
                isRefreshing = isRefreshing,
                versions = versions,
                currentVersion = currentVersion,
                versionCategory = viewModel.versionCategory,
                onCategoryChange = { viewModel.changeCategory(it) },
                allVersionsCount = viewModel.allVersionsCount,
                vanillaVersionsCount = viewModel.vanillaVersionsCount,
                modloaderVersionsCount = viewModel.modloaderVersionsCount,
                navigateToVersions = navigateToVersions,
                navigateToExport = navigateToExport,
                modifier = Modifier
                    .fillMaxHeight()
                    .weight(7.5f)
                    .padding(vertical = 12.dp)
                    .padding(end = 12.dp),
                submitError = submitError,
                onRefresh = {
                    viewModel.startRefreshVersions()
                },
                onVersionPinned = {
                    viewModel.resortVersions()
                },
                onInstall = {
                    backScreenViewModel.navigateToDownload()
                }
            )

            CleanupOperation(
                operation = viewModel.cleanupOperation,
                changeOperation = { viewModel.cleanupOperation = it },
                cleaner = viewModel.cleaner,
                onClean = {
                    viewModel.cleanUnusedFiles(
                        onStart = {
                            eventViewModel.sendKeepScreen(true)
                        },
                        onStop = {
                            eventViewModel.sendKeepScreen(false)
                        }
                    )
                },
                onCancel = {
                    viewModel.cancelCleaner()
                    eventViewModel.sendKeepScreen(false)
                },
                submitError = submitError
            )
        }
    }
}

@Composable
private fun LeftMenu(
    isVisible: Boolean,
    isRefreshing: Boolean,
    swapToFileSelector: (path: String) -> Unit,
    onCleanupGameFiles: () -> Unit,
    onMoveVersions: () -> Unit,
    changePathOperation: (GamePathOperation) -> Unit,
    modifier: Modifier = Modifier
) {
    val surfaceXOffset by swapAnimateDpAsState(
        targetValue = (-40).dp,
        swapIn = isVisible,
        isHorizontal = true
    )

    Column(
        modifier = modifier.offset { IntOffset(x = surfaceXOffset.roundToPx(), y = 0) },
    ) {
        val gamePaths by GamePathManager.gamePathData.collectAsStateWithLifecycle()
        val currentPath by GamePathManager.currentPath.collectAsStateWithLifecycle()
        val context = LocalContext.current

        LazyColumn(
            modifier = Modifier
                .padding(all = 12.dp)
                .fillMaxWidth()
                .weight(1f)
        ) {
            items(gamePaths, key = { it.id }) { pathItem ->
                GamePathItemLayout(
                    item = pathItem,
                    selected = currentPath == pathItem.path,
                    enabled = canHandlePermission,
                    onClick = {
                        if (!isRefreshing) { //避免频繁刷新，防止currentGameInfo意外重置
                            if (pathItem.id == GamePathManager.DEFAULT_ID) {
                                GamePathManager.saveDefaultPath()
                            } else {
                                (context as? MainActivity)?.let { activity ->
                                    checkStoragePermissions(
                                        activity = activity,
                                        message = activity.getString(R.string.versions_manage_game_storage_permissions),
                                        messageSdk30 = activity.getString(R.string.versions_manage_game_storage_permissions_sdk30),
                                        hasPermission = {
                                            GamePathManager.saveCurrentPath(pathItem.id)
                                        }
                                    )
                                }
                            }
                        }
                    },
                    onDelete = {
                        changePathOperation(GamePathOperation.DeletePath(pathItem))
                    },
                    onRename = {
                        changePathOperation(GamePathOperation.RenamePath(pathItem))
                    }
                )
            }
        }

        ScalingActionButton(
            modifier = Modifier
                .padding(horizontal = 12.dp)
                .padding(top = 8.dp)
                .fillMaxWidth(),
            onClick = {
                (context as? MainActivity)?.let { activity ->
                    checkStoragePermissions(
                        activity = activity,
                        message = activity.getString(R.string.versions_manage_game_path_storage_permissions),
                        messageSdk30 = activity.getString(R.string.versions_manage_game_path_storage_permissions_sdk30),
                        hasPermission = {
                            swapToFileSelector(Environment.getExternalStorageDirectory().absolutePath)
                        }
                    )
                }
            },
            enabled = canHandlePermission
        ) {
            MarqueeText(text = stringResource(R.string.versions_manage_game_path_add_new))
        }

        ScalingActionButton(
            modifier = Modifier
                .padding(PaddingValues(horizontal = 12.dp, vertical = 8.dp))
                .fillMaxWidth(),
            onClick = onMoveVersions
        ) {
            MarqueeText(text = stringResource(R.string.versions_manage_move_versions))
        }

        ScalingActionButton(
            modifier = Modifier
                .padding(PaddingValues(horizontal = 12.dp, vertical = 8.dp))
                .fillMaxWidth(),
            onClick = onCleanupGameFiles
        ) {
            MarqueeText(text = stringResource(R.string.versions_manage_cleanup))
        }
    }
}

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun VersionsLayout(
    modifier: Modifier = Modifier,
    isVisible: Boolean,
    isRefreshing: Boolean,
    versions: List<Version>,
    currentVersion: Version?,
    versionCategory: VersionCategory,
    onCategoryChange: (VersionCategory) -> Unit,
    allVersionsCount: Int,
    vanillaVersionsCount: Int,
    modloaderVersionsCount: Int,
    navigateToVersions: (Version) -> Unit,
    navigateToExport: (Version) -> Unit,
    submitError: (ErrorViewModel.ThrowableMessage) -> Unit,
    onRefresh: () -> Unit,
    onVersionPinned: () -> Unit,
    onInstall: () -> Unit,
) {
    val context = LocalContext.current
    val surfaceYOffset by swapAnimateDpAsState(
        targetValue = (-40).dp,
        swapIn = isVisible
    )

    BackgroundCard(
        modifier = modifier.offset { IntOffset(x = 0, y = surfaceYOffset.roundToPx()) },
        shape = MaterialTheme.shapes.extraLarge
    ) {
        if (isRefreshing) { //版本正在刷新中
            Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = Alignment.Center
            ) {
                LoadingIndicator()
            }
        } else {
            var versionsOperation by remember { mutableStateOf<VersionsOperation>(VersionsOperation.None) }
            var integrityReport by remember { mutableStateOf<NexoraDownloadTrust.VersionIntegrityReport?>(null) }
            var isUpdatingMetadata by remember { mutableStateOf(false) }
            var isVerifyingFiles by remember { mutableStateOf(false) }
            val vmScope = rememberCoroutineScope()
            val vmContext = LocalContext.current

            integrityReport?.let { report ->
                SimpleAlertDialog(
                    title = stringResource(R.string.nexora_vm_integrity_title, report.versionName),
                    text = buildString {
                        append(stringResource(R.string.nexora_vm_loader_label, report.detectedLoader))
                        append("\n")
                        append(if (report.isJsonValid) "JSON: OK" else "JSON: INVALID")
                        append("  ·  ")
                        append(if (report.isClientJarValid) "Client JAR: OK" else "Client JAR: INVALID")
                        append("  ·  ")
                        append(if (report.isAssetIndexValid) "Assets: OK" else "Assets: MISSING/CORRUPT")
                        if (report.missingLibrariesCount > 0) {
                            append("\n")
                            append(stringResource(R.string.nexora_vm_missing_libs, report.missingLibrariesCount))
                        }
                        if (report.corruptedFiles.isNotEmpty()) {
                            append("\n")
                            append(report.corruptedFiles.take(4).joinToString("\n"))
                        }
                    },
                    confirmText = if (report.isHealthy) {
                        stringResource(R.string.generic_confirm)
                    } else {
                        stringResource(R.string.nexora_vm_repair_files)
                    },
                    dismissText = stringResource(R.string.generic_cancel),
                    onConfirm = {
                        val target = currentVersion
                        integrityReport = null
                        if (!report.isHealthy && target != null) {
                            NexoraDownloadTrust.submitVerifyAndRepair(
                                context = vmContext,
                                version = target,
                                onComplete = {
                                    Toast.makeText(vmContext, R.string.nexora_vm_repair_done, Toast.LENGTH_SHORT).show()
                                },
                                onError = { msg ->
                                    Toast.makeText(vmContext, msg, Toast.LENGTH_LONG).show()
                                },
                            )
                        }
                    },
                    onDismiss = { integrityReport = null },
                )
            }
            VersionsOperation(
                versionsOperation = versionsOperation,
                updateVersionsOperation = { versionsOperation = it },
                submitError = submitError
            )

            Column(modifier = Modifier.fillMaxSize()) {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 12.dp, end = 12.dp, top = 12.dp, bottom = 4.dp),
                    shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp),
                    color = NexoraPalette.SurfaceDark,
                    border = BorderStroke(1.dp, NexoraPalette.OutlineDark),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(
                                text = stringResource(R.string.nexora_lib_title, allVersionsCount),
                                style = MaterialTheme.typography.titleSmall.copy(
                                    fontWeight = androidx.compose.ui.text.font.FontWeight.Bold,
                                ),
                                color = NexoraPalette.TextWhite,
                                maxLines = 1,
                            )
                            Text(
                                text = currentVersion?.let {
                                    stringResource(R.string.nexora_lib_active_version, it.getVersionName())
                                } ?: stringResource(R.string.nexora_home_status_no_version),
                                style = MaterialTheme.typography.labelSmall,
                                color = if (currentVersion != null) NexoraPalette.ElectricCyan else NexoraPalette.TextGray,
                                maxLines = 1,
                                overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                            )
                        }
                        if (currentVersion != null) {
                            androidx.compose.material3.OutlinedButton(
                                onClick = { versionsOperation = VersionsOperation.Delete(currentVersion) },
                                shape = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.45f)),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                            ) {
                                Icon(
                                    painter = painterResource(R.drawable.ic_delete_outlined),
                                    contentDescription = stringResource(R.string.nexora_lib_delete_version),
                                    tint = MaterialTheme.colorScheme.error,
                                    modifier = Modifier.padding(end = 4.dp).size(16.dp),
                                )
                                Text(
                                    text = stringResource(R.string.generic_delete),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.error,
                                )
                            }
                        }
                        androidx.compose.material3.Button(
                            onClick = onInstall,
                            shape = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
                            colors = androidx.compose.material3.ButtonDefaults.buttonColors(
                                containerColor = NexoraPalette.ElectricCyan,
                                contentColor = androidx.compose.ui.graphics.Color(0xFF002029),
                            ),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        ) {
                            Icon(
                                painter = painterResource(R.drawable.ic_add),
                                contentDescription = stringResource(R.string.nexora_lib_add_version),
                                modifier = Modifier.padding(end = 4.dp).size(16.dp),
                            )
                            Text(
                                text = stringResource(R.string.nexora_lib_add_version),
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold,
                                ),
                            )
                        }
                    }
                }
                CardTitleLayout {
                    val scrollState = rememberScrollState()
                    Row(
                        modifier = Modifier
                            .fadeEdge(
                                state = scrollState,
                                length = 32.dp,
                                direction = EdgeDirection.Horizontal
                            )
                            .fillMaxWidth()
                            .horizontalScroll(state = scrollState)
                            .padding(all = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconTextButton(
                            onClick = {
                                if (isUpdatingMetadata) return@IconTextButton
                                isUpdatingMetadata = true
                                vmScope.launch {
                                    val result = NexoraDownloadTrust.updateVersionMetadata(force = true)
                                    withContext(Dispatchers.Main) {
                                        isUpdatingMetadata = false
                                        result.onSuccess { count ->
                                            Toast.makeText(
                                                vmContext,
                                                vmContext.getString(R.string.nexora_vm_metadata_updated, count),
                                                Toast.LENGTH_SHORT,
                                            ).show()
                                        }.onFailure {
                                            Toast.makeText(
                                                vmContext,
                                                R.string.nexora_vm_metadata_failed,
                                                Toast.LENGTH_SHORT,
                                            ).show()
                                        }
                                    }
                                }
                            },
                            painter = painterResource(R.drawable.ic_update),
                            contentDescription = stringResource(R.string.nexora_vm_update_metadata),
                            text = stringResource(R.string.nexora_vm_update_metadata),
                        )
                        if (currentVersion != null) {
                            IconTextButton(
                                onClick = {
                                    if (isVerifyingFiles) return@IconTextButton
                                    isVerifyingFiles = true
                                    vmScope.launch {
                                        val report = NexoraDownloadTrust.verifyInstalledVersionIntegrity(currentVersion)
                                        withContext(Dispatchers.Main) {
                                            isVerifyingFiles = false
                                            integrityReport = report
                                        }
                                    }
                                },
                                painter = painterResource(R.drawable.ic_list_alt_check_outlined),
                                contentDescription = stringResource(R.string.nexora_vm_verify_files),
                                text = stringResource(R.string.nexora_vm_verify_files),
                            )
                        }
                        IconTextButton(
                            onClick = onRefresh,
                            painter = painterResource(R.drawable.ic_refresh),
                            contentDescription = stringResource(R.string.generic_refresh),
                            text = stringResource(R.string.generic_refresh)
                        )
                        IconTextButton(
                            onClick = onInstall,
                            painter = painterResource(R.drawable.ic_download),
                            contentDescription = stringResource(R.string.versions_manage_install_new),
                            text = stringResource(R.string.versions_manage_install_new),
                        )
                        //版本分类
                        VersionCategoryItem(
                            value = VersionCategory.ALL,
                            versionsCount = allVersionsCount,
                            selected = versionCategory == VersionCategory.ALL,
                            onClick = { onCategoryChange(VersionCategory.ALL) }
                        )
                        VersionCategoryItem(
                            value = VersionCategory.VANILLA,
                            versionsCount = vanillaVersionsCount,
                            selected = versionCategory == VersionCategory.VANILLA,
                            onClick = { onCategoryChange(VersionCategory.VANILLA) }
                        )
                        VersionCategoryItem(
                            value = VersionCategory.MODLOADER,
                            versionsCount = modloaderVersionsCount,
                            selected = versionCategory == VersionCategory.MODLOADER,
                            onClick = { onCategoryChange(VersionCategory.MODLOADER) }
                        )
                    }
                }

                if (versions.isNotEmpty()) {
                    val scrollState = rememberLazyListState()
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .scrollbar(
                                state = scrollState.scrollIndicatorState,
                                orientation = Orientation.Vertical,
                            )
                            .clipToBounds(),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        state = scrollState,
                    ) {
                        items(versions, key = { it.toString() }) { version ->
                            val callbacks = remember(version) {
                                VersionItemCallbacks(
                                    submitError = submitError,
                                    onSelected = {
                                        if (version == currentVersion) return@VersionItemCallbacks
                                        if (!VersionsManager.saveVersion(version)) {
                                            //不允许选择无效版本
                                            versionsOperation = VersionsOperation.InvalidDelete(version)
                                        }
                                    },
                                    onSettingsClick = { navigateToVersions(version) },
                                    onRenameClick = { versionsOperation = VersionsOperation.Rename(version) },
                                    onCopyClick = { versionsOperation = VersionsOperation.Copy(version) },
                                    onExportClick = { navigateToExport(version) },
                                    onDeleteClick = { versionsOperation = VersionsOperation.Delete(version) },
                                    onPinned = onVersionPinned,
                                    onAddShortcutClick = { ShortcutUtils.pinVersion(context, version) }
                                )
                            }
                            VersionItemLayout(
                                version = version,
                                selected = version == currentVersion,
                                callbacks = callbacks,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 6.dp)
                                    .animateItem()
                            )
                        }
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                    ) {
                        ScalingLabel(
                            modifier = Modifier.align(Alignment.Center),
                            text = stringResource(R.string.versions_manage_no_versions)
                        )
                    }
                }
            }
        }
    }
}