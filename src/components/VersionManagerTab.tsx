import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';

type LoaderKey = 'Vanilla' | 'Fabric' | 'Forge' | 'NeoForge' | 'OptiFine';

interface LoaderSource {
  loader: LoaderKey;
  endpoint: string;
  resolver: string;
  note: string;
}

const LOADER_SOURCES: LoaderSource[] = [
  {
    loader: 'Vanilla',
    endpoint: 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json',
    resolver: 'MinecraftVersions.kt · BaseMinecraftDownloader.kt',
    note: 'Official Mojang manifest, client JAR, assets & libraries with SHA-1 checks.',
  },
  {
    loader: 'Fabric',
    endpoint: 'https://meta.fabricmc.net/v2',
    resolver: 'FabricVersions.kt · Download.FabricLike.kt',
    note: 'Official Fabric Meta API; OFFICIAL_FIRST source policy.',
  },
  {
    loader: 'Forge',
    endpoint: 'https://files.minecraftforge.net/maven/net/minecraftforge/forge',
    resolver: 'ForgeVersions.kt · Install.ForgeLike.kt',
    note: 'Official Forge Maven installer & processor pipeline.',
  },
  {
    loader: 'NeoForge',
    endpoint: 'https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge',
    resolver: 'NeoForgeVersions.kt · Install.ForgeLike.kt',
    note: 'Official NeoForged Maven API for modern versions.',
  },
  {
    loader: 'OptiFine',
    endpoint: 'optifine.net / official resolver',
    resolver: 'OptiFineVersions.kt · Download.OptiFine.kt',
    note: 'Installed when compatible with the selected Minecraft version.',
  },
];

const TRUSTED_HOSTS = [
  'piston-meta.mojang.com',
  'piston-data.mojang.com',
  'launchermeta.mojang.com',
  'resources.download.minecraft.net',
  'libraries.minecraft.net',
  'meta.fabricmc.net',
  'maven.fabricmc.net',
  'files.minecraftforge.net',
  'maven.minecraftforge.net',
  'maven.neoforged.net',
  'meta.quiltmc.org',
  'optifine.net',
  'bmclapi2.bangbang93.com',
];

interface SimTask {
  id: string;
  label: string;
  loader: LoaderKey;
  progress: number;
  state: 'downloading' | 'failed' | 'done' | 'cancelled';
}

export function VersionManagerTab() {
  const [selectedLoader, setSelectedLoader] = useState<LoaderKey>('Fabric');
  const [task, setTask] = useState<SimTask | null>({
    id: 'dl-preview',
    label: 'Minecraft 1.21.4 + Fabric (UI Preview)',
    loader: 'Fabric',
    progress: 72,
    state: 'downloading',
  });
  const [urlInput, setUrlInput] = useState('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  const [lastAction, setLastAction] = useState(
    'NexoraDownloadTrust.filterTrustedUrls() enforced in DownloadTask.kt'
  );

  const checkUrlAllowed = (raw: string): boolean => {
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
      return TRUSTED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    } catch {
      return false;
    }
  };

  const urlTrusted = checkUrlAllowed(urlInput);

  const startDownload = (loader: LoaderKey) => {
    setSelectedLoader(loader);
    setTask({
      id: `dl-${Date.now()}`,
      label: `Minecraft 1.21.4 + ${loader} (UI Preview)`,
      loader,
      progress: 18,
      state: 'downloading',
    });
    setLastAction(`GameInstaller.installGame() -> verifyIntegrity = true (${loader})`);
  };

  const advanceProgress = () => {
    if (!task || task.state !== 'downloading') return;
    const next = Math.min(100, task.progress + 28);
    setTask({ ...task, progress: next, state: next === 100 ? 'done' : 'downloading' });
    setLastAction(
      next === 100
        ? 'VersionsManager.refresh("[DownloadGame] GameInstaller.onInstalled")'
        : `MinecraftDownloader downloading assets/libraries (${next}%)`
    );
  };

  const simulateFailure = () => {
    if (!task) return;
    setTask({ ...task, state: 'failed' });
    setLastAction('GameInstallOperation.Error -> Retry button enabled via lastInstallInfo');
  };

  const retryDownload = () => {
    if (!task) return;
    setTask({ ...task, progress: 35, state: 'downloading' });
    setLastAction('viewModel.lastInstallInfo -> retry triggered in DownloadGameScreen.kt');
  };

  const cancelDownload = () => {
    if (!task) return;
    setTask({ ...task, state: 'cancelled' });
    setLastAction('installer.cancelInstall() / TaskSystem.cancelTask(task.id)');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="border border-[#1F2937] bg-[#0D131F] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Phase 5 Version Manager &amp; Integrity Guard
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Official Mojang &amp; modloader endpoints with trusted HTTPS allowlist, SHA-1/ZIP verification,
            metadata refresh, one-tap retry, and cancellation implemented in{' '}
            <span className="font-mono text-[#E2E8F0]">NexoraDownloadTrust.kt</span>,{' '}
            <span className="font-mono text-[#E2E8F0]">DownloadTask.kt</span>,{' '}
            <span className="font-mono text-[#E2E8F0]">DownloadGameScreen.kt</span>, and{' '}
            <span className="font-mono text-[#E2E8F0]">VersionsManageScreen.kt</span>.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF] bg-[#07090F] border border-[#00E5FF]/35 px-3 py-2 rounded-lg shrink-0">
          <ShieldCheck className="w-4 h-4" />
          SHA-1 · HTTPS Allowlist
        </div>
      </div>

      {/* Action Strip */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-[#2A354D] bg-[#07090F] text-xs">
        <span className="text-[#94A3B8] shrink-0 font-medium">Mapped Kotlin Action</span>
        <span className="font-mono text-[#00E5FF] truncate text-right">{lastAction}</span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6 items-start">
        {/* Loaders + Download State Machine */}
        <div className="space-y-4">
          {/* Supported Loaders */}
          <div className="rounded-2xl border border-[#2A354D] bg-[#0D111A] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#F8FAFC]">
                Supported Loaders &amp; Official Sources
              </div>
              <button
                type="button"
                onClick={() =>
                  setLastAction('NexoraDownloadTrust.updateVersionMetadata(force = true)')
                }
                className="h-8 px-3 rounded-lg border border-[#00E5FF]/40 bg-[#131926] text-xs text-[#00E5FF] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Update Metadata
              </button>
            </div>
            <div className="space-y-2">
              {LOADER_SOURCES.map((src) => {
                const active = selectedLoader === src.loader;
                return (
                  <div
                    key={src.loader}
                    className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#00E5FF]/10 border-[#00E5FF]/50'
                        : 'bg-[#131926] border-[#1D2638]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#F8FAFC]">{src.loader}</span>
                        <span className="text-[11px] font-mono text-[#94A3B8] truncate">
                          {src.resolver}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#00E5FF] truncate mt-0.5">
                        {src.endpoint}
                      </div>
                      <div className="text-xs text-[#94A3B8] mt-0.5">{src.note}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startDownload(src.loader)}
                      className="h-8 px-3 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Queue
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Download Progress / Retry / Cancel */}
          <div className="rounded-2xl border border-[#2A354D] bg-[#0D111A] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Download className="w-4 h-4 text-[#A855F7]" />
                Install / Verify Flow (UI Preview)
              </div>
              {task && (
                <span
                  className={`text-xs font-mono font-semibold ${
                    task.state === 'failed'
                      ? 'text-red-400'
                      : task.state === 'done'
                        ? 'text-[#00E5FF]'
                        : task.state === 'cancelled'
                          ? 'text-[#94A3B8]'
                          : 'text-[#A855F7]'
                  }`}
                >
                  {task.state.toUpperCase()}
                </span>
              )}
            </div>

            {task ? (
              <div className="rounded-xl border border-[#1D2638] bg-[#131926] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F8FAFC] truncate">{task.label}</span>
                  <span className="font-mono text-[#00E5FF] tabular-nums">{task.progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#07090F] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      task.state === 'failed' ? 'bg-red-400' : 'bg-[#00E5FF]'
                    }`}
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {task.state === 'downloading' && (
                    <>
                      <button
                        type="button"
                        onClick={advanceProgress}
                        className="h-8 px-3 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold cursor-pointer"
                      >
                        Advance
                      </button>
                      <button
                        type="button"
                        onClick={simulateFailure}
                        className="h-8 px-3 rounded-lg border border-red-400/40 bg-red-500/10 text-red-300 text-xs font-semibold cursor-pointer"
                      >
                        Simulate Error
                      </button>
                      <button
                        type="button"
                        onClick={cancelDownload}
                        className="h-8 px-3 rounded-lg border border-[#2A354D] text-[#E2E8F0] text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                  {(task.state === 'failed' || task.state === 'cancelled') && (
                    <button
                      type="button"
                      onClick={retryDownload}
                      className="h-8 px-3 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Retry Download
                    </button>
                  )}
                  {task.state === 'done' && (
                    <button
                      type="button"
                      onClick={() =>
                        setLastAction(
                          `NexoraDownloadTrust.submitVerifyAndRepair(context, "${task.loader}")`
                        )
                      }
                      className="h-8 px-3 rounded-lg border border-[#00E5FF]/40 bg-[#0D111A] text-[#00E5FF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verify &amp; Repair Files
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTask(null);
                      setLastAction('VersionsManager.deleteVersion(version)');
                    }}
                    className="h-8 px-3 rounded-lg border border-[#2A354D] text-[#94A3B8] hover:text-red-300 text-xs inline-flex items-center gap-1 ml-auto cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#1D2638] bg-[#131926] p-5 text-center text-xs text-[#94A3B8]">
                Click <strong>Queue</strong> on any loader above to step through install, error retry, cancel, and verify states.
              </div>
            )}
          </div>
        </div>

        {/* Trusted HTTPS URL Tester + Allowlist */}
        <div className="rounded-2xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-4">
          <div className="text-sm font-semibold text-[#F8FAFC]">
            Trusted Download Host Allowlist Tester
          </div>
          <p className="text-xs text-[#94A3B8]">
            Mirrors <span className="font-mono text-[#E2E8F0]">NexoraDownloadTrust.isTrustedDownloadUrl()</span>.
            Plain HTTP, IP literals, localhost, and unknown hosts are blocked before downloading.
          </p>
          <div className="space-y-2">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full rounded-lg border border-[#2A354D] bg-[#07090F] px-3 py-2 text-xs font-mono text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
              aria-label="Test download URL"
            />
            <div
              className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                urlTrusted
                  ? 'border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF]'
                  : 'border-red-400/40 bg-red-500/10 text-red-300'
              }`}
            >
              {urlTrusted
                ? 'ALLOWED — Verified HTTPS official/supported host'
                : 'BLOCKED — Non-HTTPS, IP address, or untrusted host'}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  setUrlInput('https://resources.download.minecraft.net/ab/abcdef1234')
                }
                className="px-2.5 py-1 rounded border border-[#2A354D] text-[#CBD5E1] cursor-pointer"
              >
                Assets HTTPS
              </button>
              <button
                type="button"
                onClick={() =>
                  setUrlInput('http://piston-meta.mojang.com/mc/game/version_manifest_v2.json')
                }
                className="px-2.5 py-1 rounded border border-[#2A354D] text-[#CBD5E1] cursor-pointer"
              >
                Test HTTP (Blocked)
              </button>
              <button
                type="button"
                onClick={() => setUrlInput('https://evil.example.com/client.jar')}
                className="px-2.5 py-1 rounded border border-[#2A354D] text-[#CBD5E1] cursor-pointer"
              >
                Test Untrusted (Blocked)
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[#1D2638]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
              Allowed Domains ({TRUSTED_HOSTS.length}+)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TRUSTED_HOSTS.map((h) => (
                <span
                  key={h}
                  className="text-[10px] font-mono px-2 py-1 rounded bg-[#07090F] border border-[#1D2638] text-[#CBD5E1]"
                >
                  {h}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
