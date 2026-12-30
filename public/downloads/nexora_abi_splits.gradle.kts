/*
 * Nexora Launcher — Separate ABI Gradle Splits Configuration
 * Apply inside ZalithLauncher/build.gradle.kts (android { ... })
 *
 * Project:    Nexora Launcher
 * Package ID: com.nexora.launcher
 * Version:    1.0.0
 * Target ABI: arm64-v8a & armeabi-v7a (Universal APK disabled)
 */

// Optional Gradle properties passed from CLI / GitHub Actions:
//   -PnexoraTargetAbi=arm64-v8a | armeabi-v7a
//   -PnexoraAppName="Nexora Launcher ARM64" | "Nexora Launcher ARMv7"
val requestedAbi: String? = (project.findProperty("nexoraTargetAbi") as String?)?.trim()
val requestedAppName: String? = (project.findProperty("nexoraAppName") as String?)?.trim()

android {
    defaultConfig {
        applicationId = "com.nexora.launcher"
        versionName = "1.0.0"
        versionCode = 100000

        // Dynamic display name per ABI APK (falls back to "Nexora Launcher")
        manifestPlaceholders["launcher_name"] = requestedAppName ?: when (requestedAbi) {
            "arm64-v8a" -> "Nexora Launcher ARM64"
            "armeabi-v7a" -> "Nexora Launcher ARMv7"
            else -> "Nexora Launcher"
        }

        // Strict single-ABI filter when building one ABI via CLI/CI
        ndk {
            abiFilters.clear()
            when (requestedAbi) {
                "arm64-v8a" -> abiFilters.add("arm64-v8a")
                "armeabi-v7a" -> abiFilters.add("armeabi-v7a")
                else -> {
                    abiFilters.add("arm64-v8a")
                    abiFilters.add("armeabi-v7a")
                }
            }
        }
    }

    // Android Gradle ABI Splits — Universal APK strictly disabled
    splits {
        abi {
            isEnable = true
            reset()
            when (requestedAbi) {
                "arm64-v8a" -> include("arm64-v8a")
                "armeabi-v7a" -> include("armeabi-v7a")
                else -> include("arm64-v8a", "armeabi-v7a")
            }
            isUniversalApk = false
        }
    }

    // Keep versionCode distinct per ABI split to prevent store/upgrade collisions
    val abiVersionCodeOffset = mapOf(
        "armeabi-v7a" to 1,
        "arm64-v8a" to 2,
    )

    applicationVariants.all {
        val variantName = name
        outputs.all {
            val output = this as com.android.build.gradle.internal.api.BaseVariantOutputImpl
            val abi = output.getFilter(com.android.build.OutputFile.ABI) ?: requestedAbi
            if (abi != null) {
                val offset = abiVersionCodeOffset[abi] ?: 0
                output.versionCodeOverride = (defaultConfig.versionCode ?: 100000) * 10 + offset
                output.outputFileName = if (variantName.contains("release", ignoreCase = true)) {
                    "Nexora-Launcher-$abi.apk"
                } else {
                    "Nexora-Launcher-$abi-debug.apk"
                }
            }
        }
    }
}
