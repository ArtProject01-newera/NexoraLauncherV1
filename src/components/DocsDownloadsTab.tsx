import { useEffect, useState } from 'react';
import { Download, FileCode2, FileText } from 'lucide-react';

interface DownloadEntry {
  file: string;
  title: string;
  description: string;
  kind: 'patch' | 'doc' | 'config';
}

const DELIVERABLES: DownloadEntry[] = [
  {
    file: 'NEXORA_ABI_SPLIT_BUILD.md',
    title: 'NEXORA_ABI_SPLIT_BUILD.md',
    description: 'Separate ARM64 & ARMv7 APK build guide (Universal disabled), honest build status, and 6-point verification steps.',
    kind: 'doc',
  },
  {
    file: 'nexora_abi_splits.gradle.kts',
    title: 'ZalithLauncher/nexora_abi_splits.gradle.kts',
    description: 'Android Gradle ABI Splits config for separate Nexora-Launcher-arm64-v8a.apk and Nexora-Launcher-armeabi-v7a.apk.',
    kind: 'config',
  },
  {
    file: 'verify_abi_apks.sh',
    title: 'verify_abi_apks.sh',
    description: 'Bash validator checking ZIP contents, native lib ABI exclusivity, AndroidManifest, package ID, size, and distinct hashes.',
    kind: 'config',
  },
  {
    file: 'NEXORA_PHASE5_VERSION_MANAGER.md',
    title: 'NEXORA_PHASE5_VERSION_MANAGER.md',
    description: 'Phase 5 live Mojang Manifest v2 report (936 official versions, SHA-1 verified metadata, Java 25 & mod loader CORS audit).',
    kind: 'doc',
  },
  {
    file: 'NexoraOfficialVersionManager.kt',
    title: 'game/version/download/NexoraOfficialVersionManager.kt',
    description: 'Android Kotlin Mojang Manifest v2 client with offline cache, SHA-1 verification, resumable Range downloader & mod loader URLs.',
    kind: 'config',
  },
  {
    file: 'NEXORA_CONTENT_CENTER.md',
    title: 'NEXORA_CONTENT_CENTER.md',
    description: 'Content Center report: live Modrinth v2 integration, CurseForge backend proxy architecture, compatibility engine & download verification.',
    kind: 'doc',
  },
  {
    file: 'NexoraContentApiClient.kt',
    title: 'game/content/NexoraContentApiClient.kt',
    description: 'Android Kotlin REST client for Modrinth v2 & CurseForge proxy with Nexora User-Agent, TTL cache, retry & 429 handling.',
    kind: 'config',
  },
  {
    file: 'NexoraCompatibilityEngine.kt',
    title: 'game/content/NexoraCompatibilityEngine.kt',
    description: 'Android Kotlin validator for MC version, loader, Java runtime, renderer matrix, ARMv7/ARM64 ABI, dependencies & trusted URLs.',
    kind: 'config',
  },
  {
    file: 'NexoraContentDownloadManager.kt',
    title: 'game/content/NexoraContentDownloadManager.kt',
    description: 'Android Kotlin resumable Range downloader with atomic .part rename & SHA-1/SHA-512 verification.',
    kind: 'config',
  },
  {
    file: 'curseforge-proxy.example.ts',
    title: 'curseforge-proxy.example.ts',
    description: 'Secure Express backend proxy template keeping CURSEFORGE_API_KEY strictly server-side (never in client JS or APKs).',
    kind: 'config',
  },
  {
    file: 'REPOSITORY_STRUCTURE_AUDIT.md',
    title: 'REPOSITORY_STRUCTURE_AUDIT.md',
    description: 'Honest 10-point audit confirming this repo is currently Vite/React web (no Android/Gradle tree yet) with missing module inventory & migration roadmap.',
    kind: 'doc',
  },
  {
    file: 'migrate_zalith_upstream.sh',
    title: 'migrate_zalith_upstream.sh',
    description: 'Helper script to clone Star1xr/ZalithLauncher2Plus locally, verify GPL-3.0 & 6 modules, and stage Nexora Kotlin helpers.',
    kind: 'config',
  },
  {
    file: 'nexora-phase14.patch',
    title: 'nexora-phase14.patch',
    description: 'Phase 14 Final Release patch: automated GitHub Actions release workflow, README, Changelog, Install Guide & GPL-3.0 notice.',
    kind: 'patch',
  },
  {
    file: 'nexora_release_v1.yml',
    title: '.github/workflows/nexora_release_v1.yml',
    description: 'GitHub Actions build/validation/secret-only signing/artifact/log/draft-release pipeline for ARMv7, ARM64 & conditional Universal APKs.',
    kind: 'config',
  },
  {
    file: 'README_v1.0.0.md',
    title: 'README_v1.0.0.md',
    description: 'Production README for Nexora Launcher v1.0.0 covering features, signing secrets, known issues, and upstream attribution.',
    kind: 'doc',
  },
  {
    file: 'CHANGELOG_v1.0.0.md',
    title: 'CHANGELOG_v1.0.0.md',
    description: 'Complete Phase 1–14 changelog for Nexora Launcher v1.0.0.',
    kind: 'doc',
  },
  {
    file: 'INSTALL_v1.0.0.md',
    title: 'INSTALL_v1.0.0.md',
    description: 'Installation & pre-publication verification guide (SHA-256, apksigner verify, compatibility_check.sh).',
    kind: 'doc',
  },
  {
    file: 'LICENSE_GPL3.txt',
    title: 'LICENSE_GPL3.txt',
    description: 'GNU GPL v3.0 license notice and attribution for Star1xr/ZalithLauncher2Plus, MovTery, and PojavLauncherTeam.',
    kind: 'doc',
  },
  {
    file: 'nexora-phase13.patch',
    title: 'nexora-phase13.patch',
    description: 'Phase 13 Compatibility Testing patch: honest static vs device audit report and adb on-device test helper script.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_COMPATIBILITY_REPORT.md',
    title: 'NEXORA_COMPATIBILITY_REPORT.md',
    description: 'Comprehensive armeabi-v7a, arm64-v8a & API 26+ report with Passed (static), Failed (blockers), Not Tested (device), and Known Issues.',
    kind: 'doc',
  },
  {
    file: 'compatibility_check.sh',
    title: 'compatibility_check.sh',
    description: 'Executable adb script to verify device API >= 26, ABI, page size, APK install, startup, and linker errors on physical hardware.',
    kind: 'config',
  },
  {
    file: 'nexora-phase12.patch',
    title: 'nexora-phase12.patch',
    description: 'Phase 12 Settings patch: isolated nexora_app_preferences manager, Dark/Light/System theme, accents, languages & GPL-3.0 licenses.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_SETTINGS.md',
    title: 'NEXORA_SETTINGS.md',
    description: 'Phase 12 Settings docs: 12 menus, Dark/Light theming, upstream config isolation, and open-source attributions.',
    kind: 'doc',
  },
  {
    file: 'NexoraPreferences.kt',
    title: 'settings/NexoraPreferences.kt',
    description: 'Isolated SharedPreferences manager preserving upstream Zalith AllSettings keys with theme, language, appearance, and safety flags.',
    kind: 'config',
  },
  {
    file: 'nexora-phase11.patch',
    title: 'nexora-phase11.patch',
    description: 'Phase 11 File Manager patch: Android API 26–35 storage permission resolver, protected Minecraft file guards, safe rename & bounded text preview.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_FILE_MANAGER.md',
    title: 'NEXORA_FILE_MANAGER.md',
    description: 'Phase 11 File Manager docs: .minecraft tree, game files, mods, packs, shaders, screenshots, worlds, backup/restore & Android permissions.',
    kind: 'doc',
  },
  {
    file: 'NexoraStoragePermissions.kt',
    title: 'game/files/NexoraStoragePermissions.kt',
    description: 'Android storage permission plan (API 26–35), MANAGE_EXTERNAL_STORAGE intent helper, safe text preview (256 KiB), and protected rename guard.',
    kind: 'config',
  },
  {
    file: 'nexora-phase10.patch',
    title: 'nexora-phase10.patch',
    description: 'Phase 10 Performance Settings patch: safe RAM ceiling clamping, 4 presets, risky JVM flag filter, and persistent SharedPreferences storage.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_PERFORMANCE.md',
    title: 'NEXORA_PERFORMANCE.md',
    description: 'Phase 10 Performance docs: RAM headroom formula, 32-bit ARMv7 cap, resolution/render scale, FPS/VSync, GC tuning, and presets.',
    kind: 'doc',
  },
  {
    file: 'NexoraPerformanceConfig.kt',
    title: 'game/performance/NexoraPerformanceConfig.kt',
    description: 'Device memory limit detector, preset builder, full validation & JVM flag sanitizer, and persistent Android SharedPreferences manager.',
    kind: 'config',
  },
  {
    file: 'nexora-phase9.patch',
    title: 'nexora-phase9.patch',
    description: 'Phase 9 Game Management patch: canonical Minecraft Java directory guard, SAF helpers, ZipSlip protection, and world backup/restore.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_GAME_MANAGEMENT.md',
    title: 'NEXORA_GAME_MANAGEMENT.md',
    description: 'Phase 9 Game Management docs: mods, resource packs, shaders, screenshots, worlds, ZIP import/export, backups, restore & Android SAF.',
    kind: 'doc',
  },
  {
    file: 'NexoraFileGuard.kt',
    title: 'game/files/NexoraFileGuard.kt',
    description: 'Minecraft Java folder layout validator, ZipSlip/zip-bomb safe ZIP inspector & extractor, confirmation-gated deletion, and SAF intents.',
    kind: 'config',
  },
  {
    file: 'NexoraWorldBackupManager.kt',
    title: 'game/files/NexoraWorldBackupManager.kt',
    description: 'Atomic SHA-1 verified world backup (.tmp → .zip) and non-destructive restore with automatic pre-restore safety snapshots & rollback.',
    kind: 'config',
  },
  {
    file: 'nexora-phase8.patch',
    title: 'nexora-phase8.patch',
    description: 'Cumulative Phase 1–8 text git patch across all 58 modified Gradle, Kotlin, XML, markdown, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_CONTROL_SYSTEM.md',
    title: 'NEXORA_CONTROL_SYSTEM.md',
    description: 'Phase 8 Control System docs: touch, virtual joystick, keyboard, mouse, gamepad, profile import/export guards & atomic saves.',
    kind: 'doc',
  },
  {
    file: 'NexoraControlGuard.kt',
    title: 'game/control/NexoraControlGuard.kt',
    description: 'Bounded UTF-8 import reader (5 MiB), layer/widget caps, canonical dir confinement, filename sanitizer & range clamps.',
    kind: 'config',
  },
  {
    file: 'ControlManager.kt',
    title: 'game/control/ControlManager.kt',
    description: 'Hardens deleteControl, saveControl (atomic .tmp replace prevents profile loss), and importControl validation.',
    kind: 'config',
  },
  {
    file: 'nexora-phase7.patch',
    title: 'nexora-phase7.patch',
    description: 'Cumulative Phase 1–7 text git patch across all 55 modified Gradle, Kotlin, XML, markdown, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_GAME_ENGINE.md',
    title: 'NEXORA_GAME_ENGINE.md',
    description: 'Phase 7 Game Engine audit: PojavLauncher, LWJGL, OpenGL ES, 7 renderers, 52 JNI bindings, logs, crashes, and native caveats.',
    kind: 'doc',
  },
  {
    file: 'NexoraEngineDiagnostics.kt',
    title: 'game/launch/NexoraEngineDiagnostics.kt',
    description: 'Engine preflight library/ABI checker and OAuth/password log redaction helper (non-destructive, creates sanitized cache copies).',
    kind: 'config',
  },
  {
    file: 'JvmLauncher.kt',
    title: 'game/launch/JvmLauncher.kt',
    description: 'Redacts JVM launch arguments before writing them to latestlog.txt via LoggerBridge.',
    kind: 'config',
  },
  {
    file: 'ErrorActivity.kt',
    title: 'ui/activities/ErrorActivity.kt',
    description: 'Uploads and shares sanitized crash log copies from cache-path so tokens are never exported externally.',
    kind: 'config',
  },
  {
    file: 'nexora-phase6.patch',
    title: 'nexora-phase6.patch',
    description: 'Cumulative Phase 1–6 text git patch across all 51 modified Gradle, Kotlin, XML, markdown, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_JAVA_RUNTIME.md',
    title: 'NEXORA_JAVA_RUNTIME.md',
    description: 'Phase 6 Java Runtime docs: ABI detection, ELF validation, MC↔Java matching, TarSlip hardening, and bundled archive audit.',
    kind: 'doc',
  },
  {
    file: 'NexoraRuntimeManager.kt',
    title: 'game/multirt/NexoraRuntimeManager.kt',
    description: 'Device ABI detector, 20-byte ELF arch inspector, MC-to-Java version matcher, storage calculator, and runtime health validator.',
    kind: 'config',
  },
  {
    file: 'RuntimesManager.kt',
    title: 'game/multirt/RuntimesManager.kt',
    description: 'Hardens uncompressTarXZ with canonical path confinement (TarSlip) and symlink target validation.',
    kind: 'config',
  },
  {
    file: 'GameLauncher.kt',
    title: 'game/launch/GameLauncher.kt',
    description: 'Enforces exact MC-compatible Java selection so legacy Minecraft (<=1.16.5) no longer runs on Java 17/21/25.',
    kind: 'config',
  },
  {
    file: 'JavaManageScreen.kt',
    title: 'ui/screens/content/settings/JavaManageScreen.kt',
    description: 'Adds Runtime Environment ABI/storage card, auto-pick switch, ARMv7 JNA warning, tap-to-select, and Validate dialog.',
    kind: 'config',
  },
  {
    file: 'nexora-phase5.patch',
    title: 'nexora-phase5.patch',
    description: 'Cumulative Phase 1–5 git patch across all 39 modified Gradle, Kotlin, XML, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_VERSION_MANAGER.md',
    title: 'NEXORA_VERSION_MANAGER.md',
    description: 'Phase 5 Version Manager docs: Vanilla/Fabric/Forge/NeoForge/OptiFine, trusted hosts, SHA-1 verify/repair, retry & cancel.',
    kind: 'doc',
  },
  {
    file: 'NexoraDownloadTrust.kt',
    title: 'game/version/download/NexoraDownloadTrust.kt',
    description: 'HTTPS trusted-host allowlist, official Mojang metadata refresh, SHA-1/ZIP integrity check, and VERIFY_AND_REPAIR launcher.',
    kind: 'config',
  },
  {
    file: 'DownloadTask.kt',
    title: 'game/version/download/DownloadTask.kt',
    description: 'Enforces filterTrustedUrls() before downloading assets, libraries, or client JARs.',
    kind: 'config',
  },
  {
    file: 'DownloadGameScreen.kt',
    title: 'ui/screens/content/download/DownloadGameScreen.kt',
    description: 'Adds lastInstallInfo and one-tap Retry Download button on failed game installations.',
    kind: 'config',
  },
  {
    file: 'VersionsManageScreen.kt',
    title: 'ui/screens/content/VersionsManageScreen.kt',
    description: 'Adds Update Metadata and Verify/Repair Files actions alongside Add, Select, and Delete version controls.',
    kind: 'config',
  },
  {
    file: 'nexora-phase4.patch',
    title: 'nexora-phase4.patch',
    description: 'Cumulative Phase 1–4 git patch across all 35 modified Gradle, Kotlin, XML, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_ACCOUNT_SYSTEM.md',
    title: 'NEXORA_ACCOUNT_SYSTEM.md',
    description: 'Phase 4 Account System security architecture: Microsoft OAuth, Android Keystore vault, refresh, logout & offline UUIDs.',
    kind: 'doc',
  },
  {
    file: 'SecureTokenVault.kt',
    title: 'game/account/SecureTokenVault.kt',
    description: 'Android Keystore AES-256-GCM token vault, export sanitizer, token expiry check, and offline username/UUID validators.',
    kind: 'config',
  },
  {
    file: 'AccountsManager.kt',
    title: 'game/account/AccountsManager.kt',
    description: 'Encrypts tokens on save, decrypts and silently migrates on load, handles clean logout and guarded offline profile edits.',
    kind: 'config',
  },
  {
    file: 'SettingsTransferUtils.kt',
    title: 'utils/settings/SettingsTransferUtils.kt',
    description: 'Sanitizes exported JSON backups so OAuth tokens and auth-server passwords are never written to external storage.',
    kind: 'config',
  },
  {
    file: 'AccountManageScreen.kt',
    title: 'ui/screens/content/AccountManageScreen.kt',
    description: 'Upgraded Account UI with profile & Keystore status card, Microsoft/Offline actions, edit profile dialog, and logout confirmation.',
    kind: 'config',
  },
  {
    file: 'nexora-phase3.patch',
    title: 'nexora-phase3.patch',
    description: 'Cumulative Phase 1 + 2 + 3 git patch covering all 28 modified Gradle, Kotlin, XML, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_MAIN_UI.md',
    title: 'NEXORA_MAIN_UI.md',
    description: 'Phase 3 Main UI documentation mapping Home, Library, Mods, Files, and Settings to real upstream APIs.',
    kind: 'doc',
  },
  {
    file: 'NexoraBottomNav.kt',
    title: 'ui/components/NexoraBottomNav.kt',
    description: 'Persistent 5-tab futuristic bottom navigation bar with active cyan/purple indicator and download badge.',
    kind: 'config',
  },
  {
    file: 'NexoraHomeDashboard.kt',
    title: 'ui/screens/content/NexoraHomeDashboard.kt',
    description: 'Responsive phone/tablet Home Dashboard wired to AccountsManager, VersionsManager, TaskSystem, RAM & PlayTime.',
    kind: 'config',
  },
  {
    file: 'MainScreen.kt',
    title: 'ui/screens/main/MainScreen.kt',
    description: 'Main launcher shell anchoring NexoraBottomNavBar below NavigationUI while preserving TopBar and TaskMenu.',
    kind: 'config',
  },
  {
    file: 'LauncherScreen.kt',
    title: 'ui/screens/content/LauncherScreen.kt',
    description: 'Hosts NexoraHomeDashboard while preserving AboutDialog, PerformanceSettingsDialog, and URI handling.',
    kind: 'config',
  },
  {
    file: 'nexora-phase2.patch',
    title: 'nexora-phase2.patch',
    description: 'Combined Phase 1 + Phase 2 text git patch across all 20 modified Gradle, Kotlin, XML, and string files.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_BRANDING.md',
    title: 'NEXORA_BRANDING.md',
    description: 'Phase 2 visual identity specification: icons, colors, Splash, Loading, Welcome, About, and GPL-3.0.',
    kind: 'doc',
  },
  {
    file: 'NexoraBrand.kt',
    title: 'ui/theme/NexoraBrand.kt',
    description: 'Material Design 3 Electric Cyan, Neon Purple, and Deep Dark ColorSchemes.',
    kind: 'config',
  },
  {
    file: 'NexoraBranding.kt',
    title: 'ui/components/NexoraBranding.kt',
    description: 'NexoraLogoMark, NexoraLoadingProgressBanner, and responsive phone/tablet NexoraWelcomeScreen.',
    kind: 'config',
  },
  {
    file: 'SplashScreen.kt',
    title: 'ui/screens/splash/SplashScreen.kt',
    description: 'Updated non-blocking animated splash screen preserving NavDisplay and UnpackScreen.',
    kind: 'config',
  },
  {
    file: 'AboutDialog.kt',
    title: 'ui/screens/content/elements/AboutDialog.kt',
    description: 'About Nexora dialog with version, build code, package ID, developer, upstream credits, and GPL-3.0.',
    kind: 'config',
  },
  {
    file: 'ic_launcher_foreground.xml',
    title: 'drawable/ic_launcher_foreground.xml',
    description: 'Adaptive vector icon with hex prism frame and Electric Cyan to Neon Purple N emblem.',
    kind: 'config',
  },
  {
    file: 'ic_launcher_monochrome.xml',
    title: 'drawable/ic_launcher_monochrome.xml',
    description: 'Android 13+ Material You monochrome themed launcher icon vector.',
    kind: 'config',
  },
  {
    file: 'themes.xml',
    title: 'values/themes.xml',
    description: 'Deep Dark Material 3 theme and SplashScreen API configuration (#07090F, 180ms).',
    kind: 'config',
  },
  {
    file: 'nexora-phase1.patch',
    title: 'nexora-phase1.patch',
    description: 'Phase 1-only patch covering package ID, Gradle properties, and upstream attribution fixes.',
    kind: 'patch',
  },
  {
    file: 'NEXORA_CHANGES.md',
    title: 'NEXORA_CHANGES.md',
    description: 'Phase 1 change log, preserved modules/namespace, and security/build audit notes.',
    kind: 'doc',
  },
  {
    file: 'INSTALL.md',
    title: 'INSTALL.md',
    description: 'Step-by-step Android Studio, Gradle CLI, and GitHub Actions build instructions.',
    kind: 'doc',
  },
  {
    file: 'DEPENDENCY_REPORT.md',
    title: 'DEPENDENCY_REPORT.md',
    description: 'Breakdown of 6 modules, 5 Gradle plugins, 70 catalog libraries, and 20 local JAR/AAR files.',
    kind: 'doc',
  },
  {
    file: 'ABI_COMPATIBILITY_REPORT.md',
    title: 'ABI_COMPATIBILITY_REPORT.md',
    description: 'Static ELF readelf audit for 43 arm64-v8a and 44 armeabi-v7a shared libraries.',
    kind: 'doc',
  },
  {
    file: 'nexora_debug_arm.yml',
    title: 'nexora_debug_arm.yml',
    description: 'GitHub Actions workflow to build arm-dual, arm, and arm64 debug APKs.',
    kind: 'config',
  },
  {
    file: 'AndroidManifest.xml',
    title: 'AndroidManifest.xml',
    description: 'Audited launcher manifest using dynamic ${launcher_name} and ${packageName} placeholders.',
    kind: 'config',
  },
];

export function DocsDownloadsTab() {
  const [selected, setSelected] = useState<string>('REPOSITORY_STRUCTURE_AUDIT.md');
  const [content, setContent] = useState<string>('Loading preview...');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    setContent('Loading preview...');
    fetch(`/downloads/${selected}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (active) setContent(text);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load file preview.');
      });
    return () => {
      active = false;
    };
  }, [selected]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
      <div className="border border-[#1F2937] rounded-lg bg-[#111827] divide-y divide-[#1F2937]">
        {DELIVERABLES.map((item) => {
          const isActive = selected === item.file;
          const Icon = item.kind === 'doc' ? FileText : FileCode2;
          return (
            <div
              key={item.file}
              className={`p-3.5 transition-colors ${isActive ? 'bg-[#1E293B]' : 'hover:bg-[#172033]'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelected(item.file)}
                  className="text-left flex-1 min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-xs font-mono font-medium text-[#F1F5F9] truncate">
                    <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.title}</span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#94A3B8]">{item.description}</p>
                </button>
                <a
                  href={`/downloads/${item.file}`}
                  download
                  aria-label={`Download ${item.title}`}
                  className="p-2 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0B0F17] rounded-md transition-colors shrink-0"
                >
                  <Download className="w-4 h-4" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-[#1F2937]">
          <span className="text-xs font-mono text-[#E2E8F0] truncate">{selected}</span>
          <a
            href={`/downloads/${selected}`}
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B0F17] bg-[#38BDF8] rounded-md hover:bg-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </a>
        </div>
        {error ? (
          <div className="p-6 text-xs text-red-400">Could not load preview: {error}</div>
        ) : (
          <pre className="p-4 text-xs leading-relaxed text-[#CBD5E1] overflow-x-auto max-h-[680px] overflow-y-auto whitespace-pre-wrap break-words">
            {content}
          </pre>
        )}
      </div>
    </div>
  );
}
