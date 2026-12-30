import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileJson,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  NEXORA_JAVA_RUNTIMES,
  fetchAndVerifyVersionDetails,
  fetchFabricLoaderVersionsForMc,
  fetchQuiltLoaderVersionsForMc,
  streamAndVerifyArtifact,
  triggerBlobDownload,
} from '../lib/mojangApi';
import { formatBytes } from '../types/audit';
import type {
  ComponentDownloadState,
  InstallComponentKey,
  ModLoaderVersionEntry,
  MojangManifestVersion,
  VerifiedVersionDetailsResult,
  VersionInstallRecord,
} from '../types/versions';

interface VersionDetailModalProps {
  version: MojangManifestVersion;
  isLatestRelease: boolean;
  isLatestSnapshot: boolean;
  installedRecord?: VersionInstallRecord;
  onClose: () => void;
  onInstalled: (record: VersionInstallRecord) => void;
  onDeleteInstalled: (versionId: string) => void;
  onLaunchAttempt: (versionId: string, javaMajor: number) => void;
}

export function VersionDetailModal({
  version,
  isLatestRelease,
  isLatestSnapshot,
  installedRecord,
  onClose,
  onInstalled,
  onDeleteInstalled,
  onLaunchAttempt,
}: VersionDetailModalProps) {
  const [verifiedMeta, setVerifiedMeta] = useState<VerifiedVersionDetailsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [components, setComponents] = useState<ComponentDownloadState[]>([]);
  const [blobs, setBlobs] = useState<Partial<Record<InstallComponentKey, Blob>>>({});
  const [fabricLoaders, setFabricLoaders] = useState<ModLoaderVersionEntry[]>([]);
  const [quiltLoaders, setQuiltLoaders] = useState<ModLoaderVersionEntry[]>([]);
  const [loaderCheckNote, setLoaderCheckNote] = useState<string | null>(null);
  const [showAllArgs, setShowAllArgs] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setError(null);
    setComponents([]);
    setBlobs({});

    fetchAndVerifyVersionDetails(version.url, version.sha1, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setVerifiedMeta(res);
        setLoading(false);

        const d = res.details;
        const list: ComponentDownloadState[] = [
          {
            key: 'manifest_json',
            label: `${d.id}.json (Version Metadata)`,
            url: res.metadataUrl,
            expectedSha1: version.sha1,
            totalBytes: res.rawText.length,
            receivedBytes: res.rawText.length,
            speedBytesPerSec: 0,
            status: res.sha1Verified ? 'installed' : 'failed',
            verified: res.sha1Verified,
            computedSha1: res.computedSha1,
            error: res.sha1Verified ? undefined : 'Metadata SHA-1 mismatch!',
          },
        ];
        if (d.assetIndex) {
          list.push({
            key: 'asset_index',
            label: `assets/indexes/${d.assetIndex.id}.json`,
            url: d.assetIndex.url,
            expectedSha1: d.assetIndex.sha1,
            totalBytes: d.assetIndex.size,
            receivedBytes: 0,
            speedBytesPerSec: 0,
            status: 'idle',
            verified: false,
          });
        }
        if (d.logging?.client?.file) {
          list.push({
            key: 'logging_xml',
            label: `logging/${d.logging.client.file.id}`,
            url: d.logging.client.file.url,
            expectedSha1: d.logging.client.file.sha1,
            totalBytes: d.logging.client.file.size,
            receivedBytes: 0,
            speedBytesPerSec: 0,
            status: 'idle',
            verified: false,
          });
        }
        if (d.downloads?.client) {
          list.push({
            key: 'client_jar',
            label: `versions/${d.id}/${d.id}.jar (Client JAR)`,
            url: d.downloads.client.url,
            expectedSha1: d.downloads.client.sha1,
            totalBytes: d.downloads.client.size,
            receivedBytes: 0,
            speedBytesPerSec: 0,
            status: 'idle',
            verified: false,
          });
        }
        setComponents(list);
        setBlobs({
          manifest_json: new Blob([res.rawText], { type: 'application/json' }),
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load version metadata.');
        setLoading(false);
      });

    // Live check Fabric & Quilt compatibility for this MC version
    setLoaderCheckNote('Checking Fabric & Quilt Meta APIs…');
    Promise.allSettled([
      fetchFabricLoaderVersionsForMc(version.id, ac.signal),
      fetchQuiltLoaderVersionsForMc(version.id, ac.signal),
    ]).then(([fab, qlt]) => {
      if (ac.signal.aborted) return;
      if (fab.status === 'fulfilled') setFabricLoaders(fab.value);
      if (qlt.status === 'fulfilled') setQuiltLoaders(qlt.value);
      setLoaderCheckNote(null);
    });

    return () => {
      ac.abort();
      abortRef.current?.abort();
    };
  }, [version.id, version.url, version.sha1]);

  const javaMajor = verifiedMeta?.details.javaVersion?.majorVersion ?? 8;
  const runtimeInfo = useMemo(
    () =>
      NEXORA_JAVA_RUNTIMES.find((r) => r.majorVersion === javaMajor) ?? {
        majorVersion: javaMajor,
        label: `Java ${javaMajor}`,
        arm64Available: false,
        armv7Available: false,
        note: 'Custom/newer runtime not pre-bundled in upstream audit.',
      },
    [javaMajor]
  );

  const isDownloading = components.some((c) => c.status === 'downloading' || c.status === 'verifying');
  const allVerified = components.length > 0 && components.every((c) => c.verified);

  const updateComponent = (key: InstallComponentKey, patch: Partial<ComponentDownloadState>) => {
    setComponents((prev) => prev.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  };

  const handleInstallAll = async () => {
    if (!verifiedMeta) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    const verifiedKeys: InstallComponentKey[] = verifiedMeta.sha1Verified ? ['manifest_json'] : [];
    const nextBlobs: Partial<Record<InstallComponentKey, Blob>> = { ...blobs };

    for (const comp of components) {
      if (comp.key === 'manifest_json') continue;
      if (comp.verified) {
        verifiedKeys.push(comp.key);
        continue;
      }
      if (ac.signal.aborted) break;

      const res = await streamAndVerifyArtifact(comp, ac.signal, (patch) =>
        updateComponent(comp.key, patch)
      );
      if (res) {
        verifiedKeys.push(comp.key);
        nextBlobs[comp.key] = res.blob;
        setBlobs((prev) => ({ ...prev, [comp.key]: res.blob }));
      } else {
        // Do NOT mark installation successful if any mandatory component fails/cancels
        return;
      }
    }

    if (!ac.signal.aborted && verifiedKeys.length === components.length) {
      const d = verifiedMeta.details;
      onInstalled({
        id: d.id,
        type: d.type,
        releaseTime: d.releaseTime,
        javaMajor,
        metadataSha1: version.sha1,
        clientSha1: d.downloads?.client?.sha1,
        clientSize: d.downloads?.client?.size,
        assetIndexId: d.assetIndex?.id,
        assetTotalSize: d.assetIndex?.totalSize,
        librariesCount: d.libraries?.length ?? 0,
        verifiedComponents: verifiedKeys,
        installDir: `.minecraft/versions/${d.id}/`,
        installedAt: Date.now(),
      });
    }
  };

  const handleRetryComponent = async (comp: ComponentDownloadState) => {
    const ac = new AbortController();
    abortRef.current = ac;
    const res = await streamAndVerifyArtifact(comp, ac.signal, (patch) =>
      updateComponent(comp.key, patch)
    );
    if (res) {
      setBlobs((prev) => ({ ...prev, [comp.key]: res.blob }));
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleSaveComponent = (comp: ComponentDownloadState) => {
    const blob = blobs[comp.key];
    if (!blob) return;
    const filename =
      comp.key === 'manifest_json'
        ? `${version.id}.json`
        : comp.key === 'asset_index'
        ? `${verifiedMeta?.details.assetIndex?.id ?? 'index'}.json`
        : comp.key === 'logging_xml'
        ? verifiedMeta?.details.logging?.client?.file?.id ?? 'logging.xml'
        : `${version.id}.jar`;
    triggerBlobDownload(blob, filename);
  };

  const gameArgsList = useMemo(() => {
    const d = verifiedMeta?.details;
    if (!d) return [];
    if (d.arguments?.game) {
      return d.arguments.game.map((entry) =>
        typeof entry === 'string'
          ? entry
          : `[conditional] ${Array.isArray(entry.value) ? entry.value.join(' ') : entry.value}`
      );
    }
    if (d.minecraftArguments) {
      return d.minecraftArguments.split(' ').filter(Boolean);
    }
    return [];
  }, [verifiedMeta]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-[#1F2937] bg-[#0D131F] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1F2937] bg-[#0B0F17] flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold font-mono text-[#F8FAFC]">
                Minecraft {version.id}
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase rounded bg-[#1E293B] text-[#00E5FF]">
                {version.type.replace('_', ' ')}
              </span>
              {isLatestRelease && (
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase rounded bg-emerald-500/20 text-emerald-300">
                  LATEST RELEASE
                </span>
              )}
              {isLatestSnapshot && (
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase rounded bg-[#A855F7]/20 text-[#E9D5FF]">
                  LATEST SNAPSHOT
                </span>
              )}
              {installedRecord && (
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase rounded bg-[#00E5FF]/20 text-[#00E5FF]">
                  INSTALLED
                </span>
              )}
            </div>
            <div className="text-xs text-[#94A3B8] font-mono truncate">
              Release: {version.releaseTime} · Compliance: {version.complianceLevel}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close version details"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-xs text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#00E5FF]" />
              Fetching official Mojang metadata & verifying SHA-1…
            </div>
          ) : error || !verifiedMeta ? (
            <div className="p-4 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-200">
              {error ?? 'Unable to load version metadata.'}
            </div>
          ) : (
            <>
              {/* Metadata SHA-1 Verification Banner */}
              <div
                className={`p-3.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-3 ${
                  verifiedMeta.sha1Verified
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-red-500/40 bg-red-500/10 text-red-200'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  {verifiedMeta.sha1Verified ? (
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold">
                      {verifiedMeta.sha1Verified
                        ? 'Metadata SHA-1 Verified Against Official Manifest v2'
                        : 'WARNING: Metadata SHA-1 Mismatch!'}
                    </div>
                    <div className="font-mono text-[11px] opacity-90 truncate">
                      SHA-1: {verifiedMeta.computedSha1}
                    </div>
                  </div>
                </div>
                <a
                  href={verifiedMeta.metadataUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline text-[11px] shrink-0"
                >
                  Open JSON <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Technical Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                  <div className="text-[#64748B] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#00E5FF]" /> Java Requirement
                  </div>
                  <div className="mt-1 font-mono font-semibold text-[#F8FAFC]">
                    Java {javaMajor}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    {verifiedMeta.details.javaVersion?.component ?? 'legacy-jre-8'}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                  <div className="text-[#64748B]">Client JAR</div>
                  <div className="mt-1 font-mono font-semibold text-[#F8FAFC]">
                    {verifiedMeta.details.downloads?.client
                      ? formatBytes(verifiedMeta.details.downloads.client.size)
                      : 'Unavailable'}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] font-mono truncate">
                    {verifiedMeta.details.downloads?.client?.sha1.slice(0, 12) ?? '—'}…
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                  <div className="text-[#64748B]">Assets Index</div>
                  <div className="mt-1 font-mono font-semibold text-[#F8FAFC]">
                    ID {verifiedMeta.details.assetIndex?.id ?? '—'}
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    {verifiedMeta.details.assetIndex
                      ? formatBytes(verifiedMeta.details.assetIndex.totalSize)
                      : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                  <div className="text-[#64748B]">Libraries &amp; Min Launcher</div>
                  <div className="mt-1 font-mono font-semibold text-[#F8FAFC]">
                    {verifiedMeta.details.libraries?.length ?? 0} libs
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Min launcher: v{verifiedMeta.details.minimumLauncherVersion ?? '—'}
                  </div>
                </div>
              </div>

              {/* Java Architecture Compatibility */}
              <div className="p-4 rounded-lg border border-[#1F2937] bg-[#111827] space-y-2 text-xs">
                <div className="font-semibold text-[#F8FAFC] flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-[#A855F7]" />
                  Java Runtime &amp; ABI Compatibility Check
                </div>
                <div className="flex flex-wrap gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-mono ${
                      runtimeInfo.arm64Available
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-red-500/15 text-red-300'
                    }`}
                  >
                    {runtimeInfo.arm64Available ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                    arm64-v8a: {runtimeInfo.arm64Available ? `JRE ${javaMajor} Supported` : `Needs JRE ${javaMajor}`}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-mono ${
                      runtimeInfo.armv7Available
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {runtimeInfo.armv7Available ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                    armeabi-v7a: {runtimeInfo.armv7Available ? `JRE ${javaMajor} Supported` : `Verify 32-bit JRE ${javaMajor}`}
                  </span>
                </div>
                <p className="text-[#94A3B8]">{runtimeInfo.note}</p>
              </div>

              {/* Official Download & SHA-1 Verification Pipeline */}
              <div className="rounded-lg border border-[#1F2937] bg-[#0B0F17] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#1F2937] bg-[#111827] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
                      <FileJson className="w-4 h-4 text-[#00E5FF]" />
                      Official Component Downloads &amp; SHA-1 Verification
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      Streams directly from Mojang HTTPS CDNs. Full 115+ library JARs and asset objects unpack into `.minecraft/` on Android via Kotlin.
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-[#64748B]">
                    .minecraft/versions/{version.id}/
                  </div>
                </div>

                <div className="divide-y divide-[#1F2937]">
                  {components.map((comp) => {
                    const pct =
                      comp.totalBytes > 0
                        ? Math.min(100, Math.round((comp.receivedBytes / comp.totalBytes) * 100))
                        : comp.verified
                        ? 100
                        : 0;
                    const hasBlob = Boolean(blobs[comp.key]);
                    return (
                      <div key={comp.key} className="p-3.5 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono font-medium text-[#F1F5F9] truncate">
                              {comp.label}
                            </div>
                            <div className="text-[11px] font-mono text-[#64748B] truncate">
                              {formatBytes(comp.receivedBytes)} / {formatBytes(comp.totalBytes)}
                              {comp.speedBytesPerSec > 0 ? ` · ${formatBytes(comp.speedBytesPerSec)}/s` : ''}
                              {comp.expectedSha1 ? ` · SHA-1 ${comp.expectedSha1.slice(0, 10)}…` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {comp.verified ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px]">
                                <ShieldCheck className="w-3 h-3" /> VERIFIED
                              </span>
                            ) : comp.status === 'downloading' || comp.status === 'verifying' ? (
                              <span className="px-2 py-0.5 rounded bg-[#00E5FF]/20 text-[#00E5FF] font-mono text-[10px] uppercase">
                                {comp.status}
                              </span>
                            ) : comp.status === 'failed' ? (
                              <button
                                type="button"
                                onClick={() => void handleRetryComponent(comp)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 text-red-200 hover:bg-red-500/30 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" /> Retry
                              </button>
                            ) : null}
                            {hasBlob && (
                              <button
                                type="button"
                                onClick={() => handleSaveComponent(comp)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF] cursor-pointer"
                              >
                                <Download className="w-3 h-3" /> Save
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#111827] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              comp.verified
                                ? 'bg-emerald-400'
                                : comp.status === 'failed'
                                ? 'bg-red-400'
                                : 'bg-[#00E5FF]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {comp.error && <div className="text-[11px] text-red-300">{comp.error}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mod Loader Compatibility */}
              <div className="p-4 rounded-lg border border-[#1F2937] bg-[#111827] space-y-2 text-xs">
                <div className="font-semibold text-[#F8FAFC]">Compatible Mod Loaders for {version.id}</div>
                {loaderCheckNote ? (
                  <div className="text-[#94A3B8]">{loaderCheckNote}</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded border border-[#1F2937] bg-[#0B0F17]">
                      <div className="font-medium text-[#00E5FF]">Fabric (Meta v2 Live)</div>
                      <div className="text-[11px] text-[#CBD5E1] font-mono mt-0.5">
                        {fabricLoaders.length > 0
                          ? `Latest: ${fabricLoaders[0].loaderVersion} (${fabricLoaders.length} builds)`
                          : 'No Fabric build published for this MC version'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded border border-[#1F2937] bg-[#0B0F17]">
                      <div className="font-medium text-[#E9D5FF]">Quilt (Meta v3 Live)</div>
                      <div className="text-[11px] text-[#CBD5E1] font-mono mt-0.5">
                        {quiltLoaders.length > 0
                          ? `Latest: ${quiltLoaders[0].loaderVersion} (${quiltLoaders.length} builds)`
                          : 'No Quilt build published for this MC version'}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Launch Arguments */}
              <div className="p-4 rounded-lg border border-[#1F2937] bg-[#111827] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F8FAFC]">
                    Main Class &amp; Game Arguments ({gameArgsList.length})
                  </span>
                  {gameArgsList.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllArgs((s) => !s)}
                      className="text-[#00E5FF] hover:underline cursor-pointer"
                    >
                      {showAllArgs ? 'Show less' : 'Show all'}
                    </button>
                  )}
                </div>
                <div className="font-mono text-[11px] text-[#00E5FF]">
                  mainClass: {verifiedMeta.details.mainClass ?? '—'}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {(showAllArgs ? gameArgsList : gameArgsList.slice(0, 10)).map((arg, idx) => (
                    <span
                      key={`${arg}-${idx}`}
                      className="px-1.5 py-0.5 rounded bg-[#0B0F17] border border-[#1F2937] font-mono text-[10px] text-[#CBD5E1]"
                    >
                      {arg}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#1F2937] bg-[#0B0F17] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {installedRecord && (
              <button
                type="button"
                onClick={() => onDeleteInstalled(version.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Version
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isDownloading && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel Download
              </button>
            )}
            <button
              type="button"
              onClick={() => onLaunchAttempt(version.id, javaMajor)}
              disabled={!installedRecord && !allVerified}
              className="px-3.5 py-2 text-xs rounded-lg border border-[#1F2937] bg-[#111827] text-[#E2E8F0] hover:border-[#00E5FF] disabled:opacity-40 cursor-pointer"
            >
              Launch Version
            </button>
            <button
              type="button"
              disabled={!verifiedMeta || isDownloading || allVerified}
              onClick={() => void handleInstallAll()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#00E5FF] text-[#002029] hover:bg-[#67E8F9] disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {allVerified ? 'All Verified' : 'Install & Verify Version'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
