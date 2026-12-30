import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Loader2,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { evaluateCompatibility } from '../lib/compatibilityEngine';
import {
  formatDownloads,
  formatRelativeDate,
  getModrinthProject,
  getModrinthVersionById,
  getModrinthVersions,
} from '../lib/modrinthApi';
import { formatBytes } from '../types/audit';
import type {
  ContentProjectDetails,
  ContentProjectType,
  ContentSearchHit,
  ContentVersion,
  NexoraInstanceProfile,
  ReleaseChannel,
} from '../types/content';

interface ResolvedDepInfo {
  projectId: string;
  title: string;
  slug: string;
  latestVersion: ContentVersion | null;
  dependencyType: 'required' | 'optional' | 'incompatible' | 'embedded';
  alreadyInstalled: boolean;
}

interface ContentDetailModalProps {
  hit: ContentSearchHit;
  instance: NexoraInstanceProfile;
  installedProjectIds: Set<string>;
  onClose: () => void;
  onStartDownload: (params: {
    projectId: string;
    projectSlug: string;
    projectTitle: string;
    projectType: ContentProjectType;
    version: ContentVersion;
    iconUrl: string | null;
    author: string;
    license: string | null;
    projectUrl: string;
  }) => void;
}

export function ContentDetailModal({
  hit,
  instance,
  installedProjectIds,
  onClose,
  onStartDownload,
}: ContentDetailModalProps) {
  const [details, setDetails] = useState<ContentProjectDetails | null>(null);
  const [versions, setVersions] = useState<ContentVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<'overview' | 'versions' | 'gallery'>('overview');
  const [channelFilter, setChannelFilter] = useState<'all' | ReleaseChannel>('all');
  const [onlyMatchingMc, setOnlyMatchingMc] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [resolvingDeps, setResolvingDeps] = useState(false);
  const [resolvedDeps, setResolvedDeps] = useState<ResolvedDepInfo[]>([]);

  useEffect(() => {
    if (hit.provider !== 'modrinth') {
      setLoading(false);
      setError('Detailed CurseForge inspection requires a configured backend proxy with CURSEFORGE_API_KEY.');
      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setError(null);
    setResolvedDeps([]);
    setOverrideConfirmed(false);

    Promise.all([
      getModrinthProject(hit.projectId, ac.signal),
      getModrinthVersions(hit.projectId, { signal: ac.signal }),
    ])
      .then(([proj, vers]) => {
        if (ac.signal.aborted) return;
        setDetails(proj);
        setVersions(vers);
        const preferred =
          vers.find(
            (v) =>
              v.gameVersions.includes(instance.mcVersion) &&
              (hit.projectType === 'resourcepack' ||
                hit.projectType === 'shader' ||
                v.loaders.map((l) => l.toLowerCase()).includes(instance.loader))
          ) ?? vers[0];
        setSelectedVersionId(preferred?.id ?? null);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load project details from Modrinth.');
        setLoading(false);
      });

    return () => ac.abort();
  }, [hit.projectId, hit.provider, hit.projectType, instance.loader, instance.mcVersion]);

  const filteredVersions = useMemo(() => {
    return versions.filter((v) => {
      if (channelFilter !== 'all' && v.versionType !== channelFilter) return false;
      if (onlyMatchingMc && !v.gameVersions.includes(instance.mcVersion)) return false;
      return true;
    });
  }, [versions, channelFilter, onlyMatchingMc, instance.mcVersion]);

  const selectedVersion = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) ?? filteredVersions[0] ?? null,
    [versions, selectedVersionId, filteredVersions]
  );

  const compatReport = useMemo(() => {
    if (!selectedVersion) return null;
    return evaluateCompatibility(
      selectedVersion,
      hit.projectType,
      instance,
      installedProjectIds,
      hit.title
    );
  }, [selectedVersion, hit.projectType, hit.title, instance, installedProjectIds]);

  const handleResolveDependencies = async () => {
    if (!selectedVersion) return;
    setResolvingDeps(true);
    setResolvedDeps([]);
    const list: ResolvedDepInfo[] = [];

    for (const dep of selectedVersion.dependencies) {
      if (dep.dependencyType === 'embedded') continue;
      let targetProjectId = dep.projectId;
      let pinnedVersion: ContentVersion | null = null;
      try {
        if (dep.versionId) {
          pinnedVersion = await getModrinthVersionById(dep.versionId);
          targetProjectId = targetProjectId ?? pinnedVersion.projectId;
        }
        if (!targetProjectId) continue;
        const proj = await getModrinthProject(targetProjectId);
        let chosenVer = pinnedVersion;
        if (!chosenVer && dep.dependencyType !== 'incompatible') {
          const depVers = await getModrinthVersions(targetProjectId, {
            gameVersions: [instance.mcVersion],
            loaders:
              proj.projectType === 'mod' && instance.loader !== 'vanilla'
                ? [instance.loader]
                : undefined,
          });
          chosenVer = depVers[0] ?? null;
        }
        list.push({
          projectId: targetProjectId,
          title: proj.title,
          slug: proj.slug,
          latestVersion: chosenVer,
          dependencyType: dep.dependencyType,
          alreadyInstalled: installedProjectIds.has(targetProjectId),
        });
      } catch {
        if (targetProjectId) {
          list.push({
            projectId: targetProjectId,
            title: targetProjectId,
            slug: targetProjectId,
            latestVersion: null,
            dependencyType: dep.dependencyType,
            alreadyInstalled: installedProjectIds.has(targetProjectId),
          });
        }
      }
    }

    setResolvedDeps(list);
    setResolvingDeps(false);
  };

  const handleInstallClick = () => {
    if (!selectedVersion || !compatReport) return;
    if (!compatReport.canInstallDirectly && !overrideConfirmed) return;
    onStartDownload({
      projectId: hit.projectId,
      projectSlug: hit.slug,
      projectTitle: hit.title,
      projectType: hit.projectType,
      version: selectedVersion,
      iconUrl: details?.iconUrl ?? hit.iconUrl,
      author: details?.author ?? hit.author,
      license: details?.license?.id ?? hit.license,
      projectUrl: details?.projectUrl ?? hit.projectUrl,
    });
  };

  const primaryFile = selectedVersion?.files.find((f) => f.primary) ?? selectedVersion?.files[0] ?? null;
  const gallery = details?.gallery ?? [];
  const activeGallery = gallery[galleryIndex] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-[#1F2937] bg-[#0D131F] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1F2937] flex items-start justify-between gap-4 bg-[#0B0F17]">
          <div className="flex items-start gap-3.5 min-w-0">
            {hit.iconUrl ? (
              <img
                src={hit.iconUrl}
                alt={hit.title}
                className="w-14 h-14 rounded-lg object-cover border border-[#1F2937] shrink-0 bg-[#111827]"
              />
            ) : (
              <div className="w-14 h-14 rounded-lg border border-[#1F2937] bg-[#111827] flex items-center justify-center text-[#00E5FF] font-semibold shrink-0">
                {hit.title.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-[#F8FAFC] truncate">{hit.title}</h2>
                <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#1E293B] text-[#00E5FF] uppercase">
                  {hit.projectType}
                </span>
                <span className="px-2 py-0.5 text-[11px] rounded bg-[#A855F7]/15 text-[#E9D5FF]">
                  {hit.provider === 'modrinth' ? 'Modrinth' : 'CurseForge'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#94A3B8] line-clamp-2">{hit.description}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                <span>
                  by <span className="text-[#CBD5E1] font-medium">{details?.author ?? hit.author}</span>
                </span>
                <span className="tabular-nums">{formatDownloads(details?.downloads ?? hit.downloads)} downloads</span>
                <span className="tabular-nums">{formatDownloads(details?.follows ?? hit.follows)} followers</span>
                {(details?.license?.id ?? hit.license) && (
                  <span className="font-mono text-[#94A3B8]">{details?.license?.id ?? hit.license}</span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 py-2 border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-2 bg-[#0D131F]">
          <div className="flex items-center gap-1">
            {(['overview', 'versions', 'gallery'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActivePanel(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  activePanel === tab
                    ? 'bg-[#1E293B] text-[#00E5FF]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {tab === 'versions'
                  ? `Versions (${versions.length})`
                  : tab === 'gallery'
                  ? `Gallery (${gallery.length})`
                  : 'Overview'}
              </button>
            ))}
          </div>
          <a
            href={details?.projectUrl ?? hit.projectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#38BDF8] hover:text-[#00E5FF] transition-colors"
          >
            Official Project Page
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#00E5FF]" />
              Fetching official project metadata & versions from Modrinth API…
            </div>
          ) : error ? (
            <div className="p-4 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-200">
              {error}
            </div>
          ) : (
            <>
              {/* Compatibility Panel always visible for selected version */}
              {selectedVersion && compatReport && (
                <div
                  className={`p-4 rounded-lg border space-y-3 ${
                    compatReport.status === 'COMPATIBLE'
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : compatReport.status === 'WARNING'
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-red-500/40 bg-red-500/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {compatReport.status === 'COMPATIBLE' ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-300" />
                      ) : compatReport.status === 'WARNING' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-300" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-red-300" />
                      )}
                      <span
                        className={
                          compatReport.status === 'COMPATIBLE'
                            ? 'text-emerald-200'
                            : compatReport.status === 'WARNING'
                            ? 'text-amber-200'
                            : 'text-red-200'
                        }
                      >
                        Compatibility Check: {compatReport.status} — {selectedVersion.versionNumber}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#94A3B8]">
                      Target: {instance.mcVersion} · {instance.loader} · Java {instance.javaVersion} · {instance.abi}
                    </span>
                  </div>

                  {compatReport.issues.length > 0 ? (
                    <ul className="space-y-1.5 text-xs">
                      {compatReport.issues.map((issue, idx) => (
                        <li key={`${issue.code}-${idx}`} className="flex items-start gap-2">
                          {issue.severity === 'error' ? (
                            <ShieldAlert className="w-3.5 h-3.5 text-red-300 shrink-0 mt-0.5" />
                          ) : issue.severity === 'warning' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" />
                          )}
                          <span className="text-[#E2E8F0]">{issue.message}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-200 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Matches Minecraft {instance.mcVersion}, loader {instance.loader}, Java {compatReport.requiredJavaVersion}+, and official HTTPS CDN with hash verification.
                    </p>
                  )}

                  {/* File & Hash details */}
                  {primaryFile && (
                    <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#CBD5E1]">
                      <span className="truncate">
                        {primaryFile.filename} ({formatBytes(primaryFile.size)}) → {compatReport.expectedInstallPath}
                      </span>
                      <span className="text-[#94A3B8]">
                        {primaryFile.hashes.sha512
                          ? `SHA-512: ${primaryFile.hashes.sha512.slice(0, 12)}…`
                          : primaryFile.hashes.sha1
                          ? `SHA-1: ${primaryFile.hashes.sha1.slice(0, 12)}…`
                          : 'No hash'}
                      </span>
                    </div>
                  )}

                  {/* Dependency resolver */}
                  {selectedVersion.dependencies.some((d) => d.dependencyType !== 'embedded') && (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      <button
                        type="button"
                        onClick={handleResolveDependencies}
                        disabled={resolvingDeps}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded bg-[#1E293B] hover:bg-[#334155] text-[#E2E8F0] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {resolvingDeps ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <PackageCheck className="w-3.5 h-3.5 text-[#00E5FF]" />
                        )}
                        Resolve Dependencies ({selectedVersion.dependencies.filter((d) => d.dependencyType !== 'embedded').length})
                      </button>

                      {resolvedDeps.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {resolvedDeps.map((dep) => (
                            <div
                              key={`${dep.projectId}-${dep.dependencyType}`}
                              className="p-2.5 rounded border border-[#1F2937] bg-[#0B0F17] flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-[#F1F5F9] truncate">{dep.title}</div>
                                <div className="text-[11px] uppercase font-mono text-[#94A3B8]">
                                  {dep.dependencyType}
                                  {dep.alreadyInstalled ? ' · Installed' : ''}
                                </div>
                              </div>
                              {dep.dependencyType !== 'incompatible' &&
                                !dep.alreadyInstalled &&
                                dep.latestVersion && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onStartDownload({
                                        projectId: dep.projectId,
                                        projectSlug: dep.slug,
                                        projectTitle: dep.title,
                                        projectType: hit.projectType === 'modpack' ? 'mod' : hit.projectType,
                                        version: dep.latestVersion!,
                                        iconUrl: null,
                                        author: 'Dependency',
                                        license: null,
                                        projectUrl: `https://modrinth.com/project/${dep.slug}`,
                                      })
                                    }
                                    className="px-2 py-1 rounded bg-[#00E5FF] text-[#002029] font-medium hover:bg-[#67E8F9] shrink-0 cursor-pointer"
                                  >
                                    Queue
                                  </button>
                                )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {!compatReport.canInstallDirectly && (
                    <label className="flex items-start gap-2 pt-2 border-t border-white/10 text-xs text-red-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overrideConfirmed}
                        onChange={(e) => setOverrideConfirmed(e.target.checked)}
                        className="mt-0.5 accent-red-400"
                      />
                      <span>
                        I understand this version is incompatible with my active instance ({instance.mcVersion} /{' '}
                        {instance.loader} / {instance.renderer}) and still want to download it manually.
                      </span>
                    </label>
                  )}
                </div>
              )}

              {/* Tab Content */}
              {activePanel === 'overview' && details && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                      <div className="text-[#64748B]">Supported Loaders</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {(details.loaders.length > 0 ? details.loaders : ['any']).map((l) => (
                          <span key={l} className="px-1.5 py-0.5 rounded bg-[#1E293B] font-mono text-[#E2E8F0]">
                            {l}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                      <div className="text-[#64748B]">Side Support</div>
                      <div className="mt-1 text-[#E2E8F0] capitalize">
                        Client: <span className="font-mono">{details.clientSide}</span> · Server:{' '}
                        <span className="font-mono">{details.serverSide}</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                      <div className="text-[#64748B]">Updated</div>
                      <div className="mt-1 text-[#E2E8F0]">{formatRelativeDate(details.updated)}</div>
                    </div>
                  </div>

                  {/* External links */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    {details.sourceUrl && (
                      <a
                        href={details.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF]"
                      >
                        Source Code <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {details.issuesUrl && (
                      <a
                        href={details.issuesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF]"
                      >
                        Issue Tracker <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {details.wikiUrl && (
                      <a
                        href={details.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF]"
                      >
                        Wiki <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {details.license.url && (
                      <a
                        href={details.license.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF]"
                      >
                        License ({details.license.id}) <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Supported MC versions */}
                  <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                    <div className="text-xs text-[#64748B] mb-2">
                      Supported Minecraft Versions ({details.gameVersions.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {details.gameVersions.slice(-24).reverse().map((v) => (
                        <span
                          key={v}
                          className={`px-1.5 py-0.5 text-[11px] font-mono rounded ${
                            v === instance.mcVersion
                              ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40'
                              : 'bg-[#0B0F17] text-[#94A3B8]'
                          }`}
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Description body rendered safely as plain pre-wrapped text (no raw HTML injection) */}
                  <div className="p-4 rounded-lg border border-[#1F2937] bg-[#0B0F17]">
                    <div className="text-xs font-medium text-[#94A3B8] mb-2">Project Description (Markdown Source)</div>
                    <pre className="text-xs leading-relaxed text-[#CBD5E1] whitespace-pre-wrap break-words max-h-80 overflow-y-auto font-sans">
                      {details.body || details.description}
                    </pre>
                  </div>

                  {/* Team attribution */}
                  {details.members.length > 0 && (
                    <div className="p-3 rounded-lg border border-[#1F2937] bg-[#111827]">
                      <div className="text-xs text-[#64748B] mb-2">Authors & Contributors Attribution</div>
                      <div className="flex flex-wrap gap-2">
                        {details.members.map((m) => (
                          <div
                            key={`${m.username}-${m.role}`}
                            className="flex items-center gap-2 px-2.5 py-1 rounded bg-[#0B0F17] border border-[#1F2937] text-xs"
                          >
                            {m.avatarUrl && (
                              <img src={m.avatarUrl} alt={m.username} className="w-4 h-4 rounded-full object-cover" />
                            )}
                            <span className="text-[#F1F5F9] font-medium">{m.username}</span>
                            <span className="text-[#64748B]">{m.role}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activePanel === 'versions' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(['all', 'release', 'beta', 'alpha'] as const).map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setChannelFilter(ch)}
                          className={`px-2.5 py-1 text-xs rounded capitalize cursor-pointer ${
                            channelFilter === ch
                              ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40'
                              : 'bg-[#111827] text-[#94A3B8] border border-[#1F2937]'
                          }`}
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={onlyMatchingMc}
                        onChange={(e) => setOnlyMatchingMc(e.target.checked)}
                        className="accent-[#00E5FF]"
                      />
                      Only Minecraft {instance.mcVersion}
                    </label>
                  </div>

                  <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg overflow-hidden">
                    {filteredVersions.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#94A3B8]">
                        No versions match the selected filter.
                      </div>
                    ) : (
                      filteredVersions.slice(0, 60).map((ver) => {
                        const isSelected = selectedVersion?.id === ver.id;
                        const file = ver.files.find((f) => f.primary) ?? ver.files[0];
                        return (
                          <button
                            key={ver.id}
                            type="button"
                            onClick={() => {
                              setSelectedVersionId(ver.id);
                              setOverrideConfirmed(false);
                              setResolvedDeps([]);
                            }}
                            className={`w-full text-left p-3 flex flex-wrap items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected ? 'bg-[#1E293B]' : 'bg-[#111827] hover:bg-[#172033]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-mono font-semibold text-[#F8FAFC]">
                                  {ver.versionNumber}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] uppercase rounded font-mono ${
                                    ver.versionType === 'release'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : ver.versionType === 'beta'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-purple-500/20 text-[#E9D5FF]'
                                  }`}
                                >
                                  {ver.versionType}
                                </span>
                                <span className="text-[11px] text-[#94A3B8] truncate">{ver.name}</span>
                              </div>
                              <div className="mt-1 text-[11px] text-[#64748B] flex flex-wrap gap-x-3">
                                <span>MC: {ver.gameVersions.slice(0, 4).join(', ')}</span>
                                <span>Loaders: {ver.loaders.join(', ')}</span>
                                <span>{formatRelativeDate(ver.datePublished)}</span>
                              </div>
                            </div>
                            <div className="text-right text-[11px] font-mono text-[#94A3B8] shrink-0">
                              {file ? formatBytes(file.size) : '—'}
                              <div className="text-[#64748B] tabular-nums">{formatDownloads(ver.downloads)} DL</div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {activePanel === 'gallery' && (
                <div>
                  {gallery.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#94A3B8] flex flex-col items-center gap-2">
                      <ImageIcon className="w-6 h-6 text-[#64748B]" />
                      No gallery previews published by the author.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeGallery && (
                        <div className="relative rounded-lg overflow-hidden border border-[#1F2937] bg-[#0B0F17]">
                          <img
                            src={activeGallery.url}
                            alt={activeGallery.title || hit.title}
                            className="w-full max-h-[400px] object-contain mx-auto"
                          />
                          {gallery.length > 1 && (
                            <>
                              <button
                                type="button"
                                aria-label="Previous image"
                                onClick={() => setGalleryIndex((i) => (i - 1 + gallery.length) % gallery.length)}
                                className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Next image"
                                onClick={() => setGalleryIndex((i) => (i + 1) % gallery.length)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {(activeGallery.title || activeGallery.description) && (
                            <div className="px-4 py-2.5 border-t border-[#1F2937] bg-[#111827] text-xs">
                              {activeGallery.title && (
                                <div className="font-medium text-[#F1F5F9]">{activeGallery.title}</div>
                              )}
                              {activeGallery.description && (
                                <div className="text-[#94A3B8] mt-0.5">{activeGallery.description}</div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {gallery.map((img, i) => (
                          <button
                            key={img.url}
                            type="button"
                            onClick={() => setGalleryIndex(i)}
                            className={`rounded overflow-hidden border cursor-pointer ${
                              i === galleryIndex ? 'border-[#00E5FF]' : 'border-[#1F2937] opacity-75 hover:opacity-100'
                            }`}
                          >
                            <img src={img.url} alt={img.title || `Preview ${i + 1}`} className="w-full h-14 object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="px-5 py-3.5 border-t border-[#1F2937] bg-[#0B0F17] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#94A3B8]">
            {installedProjectIds.has(hit.projectId) ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Already installed on active registry (duplicate check active)
              </span>
            ) : selectedVersion ? (
              <span>
                Selected: <span className="font-mono text-[#E2E8F0]">{selectedVersion.versionNumber}</span>
              </span>
            ) : (
              <span>No version selected</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:bg-[#1E293B] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!selectedVersion || !compatReport || (!compatReport.canInstallDirectly && !overrideConfirmed)}
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#00E5FF] text-[#002029] hover:bg-[#67E8F9] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {hit.projectType === 'modpack'
                ? 'Download .mrpack'
                : compatReport && !compatReport.canInstallDirectly
                ? 'Override & Download'
                : 'Download & Verify'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
