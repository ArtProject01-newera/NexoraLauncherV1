/*
 * Zalith Launcher 2
 * Copyright (C) 2025 MovTery <movtery228@qq.com> and contributors
 * Modifications for Nexora Launcher (C) 2026 Nexora Team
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

package com.movtery.zalithlauncher.ui.screens.content.elements

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.movtery.zalithlauncher.BuildConfig
import com.movtery.zalithlauncher.BuildKeys
import com.movtery.zalithlauncher.R
import com.movtery.zalithlauncher.ui.components.NexoraLogoMark
import com.movtery.zalithlauncher.ui.theme.NexoraPalette

@Composable
fun AboutDialog(
    onDismissRequest: () -> Unit
) {
    Dialog(
        onDismissRequest = onDismissRequest,
        properties = DialogProperties(
            dismissOnClickOutside = true,
            dismissOnBackPress = true
        )
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = MaterialTheme.shapes.extraLarge,
            color = NexoraPalette.SurfaceDark,
            tonalElevation = 0.dp
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(24.dp)
                    .verticalScroll(rememberScrollState()),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                NexoraLogoMark(size = 80.dp)

                Text(
                    text = BuildKeys.LAUNCHER_NAME,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = NexoraPalette.TextWhite
                )

                Text(
                    text = stringResource(
                        R.string.nexora_version_full,
                        BuildConfig.VERSION_NAME,
                        BuildConfig.VERSION_CODE
                    ),
                    style = MaterialTheme.typography.bodyMedium,
                    color = NexoraPalette.ElectricCyan
                )

                Text(
                    text = stringResource(R.string.nexora_package_label, BuildConfig.APPLICATION_ID),
                    style = MaterialTheme.typography.labelSmall,
                    color = NexoraPalette.TextGray
                )

                Text(
                    text = stringResource(R.string.nexora_about_summary),
                    style = MaterialTheme.typography.bodySmall,
                    color = NexoraPalette.TextGray,
                    textAlign = TextAlign.Center
                )

                HorizontalDivider(color = NexoraPalette.OutlineDark)

                Text(
                    text = stringResource(R.string.nexora_developer_name),
                    style = MaterialTheme.typography.titleMedium,
                    color = NexoraPalette.TextWhite
                )
                Text(
                    text = stringResource(R.string.nexora_developer_role),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.alpha(0.75f),
                    color = NexoraPalette.TextGray
                )

                Text(
                    text = stringResource(R.string.about_launcher_author_movtery_title),
                    style = MaterialTheme.typography.titleSmall,
                    color = NexoraPalette.TextWhite
                )
                Text(
                    text = stringResource(R.string.about_launcher_author_movtery_text, "Zalith Launcher 2"),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.alpha(0.75f),
                    color = NexoraPalette.TextGray
                )

                Text(
                    text = stringResource(R.string.about_launcher_author_star1xr_title),
                    style = MaterialTheme.typography.titleSmall,
                    color = NexoraPalette.TextWhite
                )
                Text(
                    text = stringResource(R.string.about_launcher_author_star1xr_text, "Zalith Launcher 2+"),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.alpha(0.75f),
                    color = NexoraPalette.TextGray
                )

                Text(
                    text = stringResource(R.string.nexora_license_notice),
                    style = MaterialTheme.typography.labelSmall,
                    color = NexoraPalette.NeonPurple,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.weight(1f, fill = false))

                Button(
                    onClick = onDismissRequest,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NexoraPalette.ElectricCyan,
                        contentColor = Color(0xFF002029)
                    )
                ) {
                    Text(text = stringResource(R.string.generic_confirm))
                }
            }
        }
    }
}
