import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FolderArchive,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Package,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { evaluateCompatibility, getInstallPathForType, getRequiredJavaForMcVersion } from '../lib/compatibilityEngine';
import { checkCurseForgeProxyStatus, searchCurseForge } from '../lib/curseforgeApi';
import {
  cancelDownload,
  clearVerifiedBlob,
  getVerifiedBlob,
  inspectMrpackFile,
  pauseDownload,
  runRealDownload,
  triggerBrowserSave,
} from '../lib/downloadManager';
import {
  NEXORA_USER_AGENT,
  clearModrinthCache,
  formatDownloads,
  formatRelativeDate,
  getModrinthGameVersions,
  getModrinthRateLimit,
  getModrinthVersions,
  searchModrinth,
} from '../lib/modrinthApi';
import { formatBytes } from '../types/audit';
import type {
  AndroidRendererId,
  ContentProjectType,
  ContentProviderId,
  ContentSearchHit,
  ContentSortIndex,
  ContentVersion,
  CurseForgeProxyStatus,
  DownloadTask,
  InstalledContentItem,
  MrpackManifest,
  NexoraInstanceProfile,
  TargetAbi,
} from '../types/content';
import { ContentDetailModal } from './ContentDetailModal';

const STORAGE_KEY_INSTALLED = 'nexora_content_installed_v1';
const STORAGE_KEY_INSTANCE = 'nexora_content_instance_v1';
const STORAGE_KEY_DOWNLOADS = 'nexora_content_downloads_v1';

type SectionId =
  | 'overview'
  | 'mods'
  | 'resourcepacks'
  | 'shaders'
  | 'modpacks'
  | 'downloads'
  | 'installed';

const DEFAULT_INSTANCE: NexoraInstanceProfile = {
  id: 'default-fabric-1-21-1',
  name: 'Survival Fabric 1.21.1',
  mcVersion: '1.21.1',
  loader: 'fabric',
  loaderVersion: '0.16.x',
  javaVersion: 21,
  abi: 'arm64-v8a',
  renderer: 'mobileglues',
  shaderLoader: 'iris',
  ramMb: 3072,
};

const CATEGORY_CHIPS: Record<ContentProjectType, Array<{ label: string; slug: string }>> = {
  mod: [
    { label: 'All', slug: 'all' },
    { label: 'Optimization', slug: 'optimization' },
    { label: 'Utility', slug: 'utility' },
    { label: 'Library', slug: 'library' },
    { label: 'Adventure', slug: 'adventure' },
    { label: 'Technology', slug: 'technology' },
    { label: 'Magic', slug: 'magic' },
    { label: 'Worldgen', slug: 'worldgen' },
    { label: 'Decoration', slug: 'decoration' },
  ],
  resourcepack: [
    { label: 'All', slug: 'all' },
    { label: 'Realistic', slug: 'realistic' },
    { label: 'Faithful', slug: 'tweaks' },
    { label: 'Vanilla-like', slug: 'vanilla-like' },
    { label: 'Combat / PvP', slug: 'combat' },
    { label: 'Simplistic', slug: 'simplistic' },
    { label: '32x', slug: '32x' },
    { label: '64x', slug: '64x' },
    { label: '128x+', slug: '128x' },
    { label: 'Themed / Medieval', slug: 'themed' },
  ],
  shader: [
    { label: 'All', slug: 'all' },
    { label: 'Realistic', slug: 'realistic' },
    { label: 'Vanilla-like', slug: 'vanilla-like' },
    { label: 'Low End', slug: 'potato' },
    { label: 'Lightweight', slug: 'low' },
    { label: 'Medium', slug: 'medium' },
    { label: 'High Quality', slug: 'high' },
    { label: 'Atmosphere', slug: 'atmosphere' },
    { label: 'Fantasy', slug: 'fantasy' },
  ],
  modpack: [
    { label: 'All', slug: 'all' },
    { label: 'Optimization', slug: 'optimization' },
    { label: 'Adventure', slug: 'adventure' },
    { label: 'Technology', slug: 'technology' },
    { label: 'Magic', slug: 'magic' },
    { label: 'Challenging', slug: 'challenging' },
    { label: 'Kitchen Sink', slug: 'kitchen-sink' },
    { label: 'Lightweight', slug: 'lightweight' },
    { label: 'Combat', slug: 'combat' },
  ],
};

const SORT_OPTIONS: Array<{ id: ContentSortIndex; label: string }> = [
  { id: 'downloads', label: 'Popular' },
  { id: 'follows', label: 'Trending' },
  { id: 'updated', label: 'Recently Updated' },
  { id: 'newest', label: 'New Releases' },
  { id: 'relevance', label: 'Featured' },
];

const SECTION_META: Array<{ id: SectionId; label: string; Icon: typeof Package; type?: ContentProjectType }> = [
  { id: 'overview', label: 'Overview', Icon: LayoutGrid },
  { id: 'mods', label: 'Mods', Icon: Package, type: 'mod' },
  { id: 'resourcepacks', label: 'Resource Packs', Icon: ImageIcon, type: 'resourcepack' },
  { id: 'shaders', label: 'Shaders', Icon: Sparkles, type: 'shader' },
  { id: 'modpacks', label: 'Modpacks', Icon: Layers, type: 'modpack' },
  { id: 'downloads', label: 'Downloads', Icon: Download },
  { id: 'installed', label: 'Installed', Icon: FolderArchive },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ContentCenterTab() {
  const [section, setSection] = useState<SectionId>('overview');
  const [provider, setProvider] = useState<ContentProviderId>('modrinth');
  const [instance, setInstance] = useState<NexoraInstanceProfile>(() =>
    loadJson(STORAGE_KEY_INSTANCE, DEFAULT_INSTANCE)
  );
  const [installed, setInstalled] = useState<InstalledContentItem[]>(() =>
    loadJson(STORAGE_KEY_INSTALLED, [])
  );
  const [downloads, setDownloads] = useState<DownloadTask[]>(() =>
    loadJson<DownloadTask[]>(STORAGE_KEY_DOWNLOADS, []).map((t) =>
      t.status === 'downloading' || t.status === 'verifying'
        ? { ...t, status: 'cancelled', speedBytesPerSec: 0, error: 'Interrupted by page reload.' }
        : t
    )
  );

  // Live Modrinth tags
  const [mcVersions, setMcVersions] = useState<string[]>([
    '1.21.4',
    '1.21.3',
    '1.21.1',
    '1.21',
    '1.20.6',
    '1.20.4',
    '1.20.1',
    '1.19.4',
    '1.19.2',
    '1.18.2',
    '1.16.5',
    '1.12.2',
  ]);

  // Search & filter state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sortIndex, setSortIndex] = useState<ContentSortIndex>('downloads');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loaderFilter, setLoaderFilter] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('');
  const [mcVersionFilter, setMcVersionFilter] = useState<string>('all');
  const [page, setPage] = useState(0);
  const pageSize = 16;

  const [searchHits, setSearchHits] = useState<ContentSearchHit[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [searchCached, setSearchCached] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Overview live snapshots
  const [overviewData, setOverviewData] = useState<{
    mods: ContentSearchHit[];
    resourcepacks: ContentSearchHit[];
    shaders: ContentSearchHit[];
    modpacks: ContentSearchHit[];
    loading: boolean;
    error: string | null;
  }>({ mods: [], resourcepacks: [], shaders: [], modpacks: [], loading: true, error: null });

  // CurseForge proxy status
  const [cfStatus, setCfStatus] = useState<CurseForgeProxyStatus>({
    state: 'unconfigured',
    proxyBase: '/api/curseforge',
    message: 'Checking backend proxy…',
  });

  // UI modals & feedback
  const [detailHit, setDetailHit] = useState<ContentSearchHit | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InstalledContentItem | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [installedFilter, setInstalledFilter] = useState<'all' | ContentProjectType>('all');
  const [mrpackPreview, setMrpackPreview] = useState<{ fileName: string; manifest: MrpackManifest } | null>(null);
  const mrpackInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((type: 'ok' | 'warn' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  }, []);

  // Persist state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INSTANCE, JSON.stringify(instance));
    } catch {
      // ignore quota
    }
  }, [instance]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INSTALLED, JSON.stringify(installed));
    } catch {
      // ignore quota
    }
  }, [installed]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DOWNLOADS, JSON.stringify(downloads.slice(0, 60)));
    } catch {
      // ignore quota
    }
  }, [downloads]);

  // Debounce search query (350ms)
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(searchInput);
      setPage(0);
    }, 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Load real MC release versions + CurseForge proxy health once
  useEffect(() => {
    const ac = new AbortController();
    getModrinthGameVersions(ac.signal)
      .then((list) => {
        const releases = list.filter((v) => v.versionType === 'release').map((v) => v.version);
        if (releases.length > 0) setMcVersions(releases.slice(0, 45));
      })
      .catch(() => {
        // fallback list kept silently
      });

    checkCurseForgeProxyStatus(ac.signal)
      .then((st) => setCfStatus(st))
      .catch(() => {
        // keep unconfigured status
      });

    return () => ac.abort();
  }, []);

  // Load live Overview cards from Modrinth
  const loadOverview = useCallback(async (bypassCache = false) => {
    setOverviewData((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const [mods, resourcepacks, shaders, modpacks] = await Promise.all([
        searchModrinth({ projectType: 'mod', index: 'downloads', limit: 4, bypassCache }),
        searchModrinth({ projectType: 'resourcepack', index: 'downloads', limit: 4, bypassCache }),
        searchModrinth({ projectType: 'shader', index: 'downloads', limit: 4, bypassCache }),
        searchModrinth({ projectType: 'modpack', index: 'downloads', limit: 4, bypassCache }),
      ]);
      setOverviewData({
        mods: mods.hits,
        resourcepacks: resourcepacks.hits,
        shaders: shaders.hits,
        modpacks: modpacks.hits,
        loading: false,
        error: null,
      });
    } catch (err) {
      setOverviewData((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to reach Modrinth API v2.',
      }));
    }
  }, []);

  useEffect(() => {
    if (section === 'overview') {
      void loadOverview(false);
    }
  }, [section, loadOverview]);

  const activeProjectType: ContentProjectType | null = useMemo(() => {
    const found = SECTION_META.find((s) => s.id === section);
    return found?.type ?? null;
  }, [section]);

  // Reset filters when switching content type tabs
  const handleSelectSection = (next: SectionId) => {
    setSection(next);
    setCategoryFilter('all');
    setLoaderFilter('all');
    setPage(0);
    setSearchError(null);
  };

  // Run live search against selected official provider
  const executeSearch = useCallback(
    async (signal?: AbortSignal, bypassCache = false) => {
      if (!activeProjectType) return;
      setLoading(true);
      setSearchError(null);

      try {
        if (provider === 'curseforge') {
          const res = await searchCurseForge({
            query: debouncedQuery,
            projectType: activeProjectType,
            mcVersion: mcVersionFilter,
            index: sortIndex,
            offset: page * pageSize,
            limit: pageSize,
            signal,
          });
          setSearchHits(res.hits);
          setTotalHits(res.totalHits);
          setSearchCached(false);
        } else {
          const res = await searchModrinth({
            query: debouncedQuery,
            projectType: activeProjectType,
            mcVersion: mcVersionFilter,
            loader: loaderFilter,
            category: categoryFilter,
            author: authorFilter,
            index: sortIndex,
            offset: page * pageSize,
            limit: pageSize,
            signal,
            bypassCache,
          });
          setSearchHits(res.hits);
          setTotalHits(res.totalHits);
          setSearchCached(res.cached);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSearchHits([]);
        setTotalHits(0);
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [
      activeProjectType,
      provider,
      debouncedQuery,
      mcVersionFilter,
      loaderFilter,
      categoryFilter,
      authorFilter,
      sortIndex,
      page,
    ]
  );

  useEffect(() => {
    if (!activeProjectType) return;
    const ac = new AbortController();
    void executeSearch(ac.signal, false);
    return () => ac.abort();
  }, [activeProjectType, executeSearch]);

  const installedProjectIds = useMemo(
    () => new Set(installed.map((i) => i.projectId)),
    [installed]
  );

  const updateDownloadTask = useCallback((taskId: string, patch: Partial<DownloadTask>) => {
    setDownloads((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
    );
  }, []);

  const handleStartDownload = useCallback(
    (params: {
      projectId: string;
      projectSlug: string;
      projectTitle: string;
      projectType: ContentProjectType;
      version: ContentVersion;
      iconUrl: string | null;
      author: string;
      license: string | null;
      projectUrl: string;
    }) => {
      const file = params.version.files.find((f) => f.primary) ?? params.version.files[0];
      if (!file) {
        showNotice('err', 'Selected version has no primary downloadable file.');
        return;
      }

      // Duplicate detection by projectId + versionId or SHA-512/SHA-1
      const dupActive = downloads.find(
        (d) =>
          (d.status === 'downloading' || d.status === 'verifying' || d.status === 'queued') &&
          d.projectId === params.projectId &&
          d.versionId === params.version.id
      );
      if (dupActive) {
        showNotice('warn', `${file.filename} is already in the download queue.`);
        setDetailHit(null);
        setSection('downloads');
        return;
      }

      const dupInstalled = installed.find(
        (i) =>
          i.projectId === params.projectId &&
          i.versionId === params.version.id &&
          (!file.hashes.sha512 || i.sha512 === file.hashes.sha512)
      );
      if (dupInstalled) {
        showNotice('warn', `${params.projectTitle} (${params.version.versionNumber}) is already installed.`);
        return;
      }

      const taskId = `${params.projectId}-${params.version.id}-${Date.now()}`;
      const installPath = getInstallPathForType(params.projectType, params.projectTitle);

      const newTask: DownloadTask = {
        id: taskId,
        provider: params.version.provider,
        projectId: params.projectId,
        projectSlug: params.projectSlug,
        projectTitle: params.projectTitle,
        projectType: params.projectType,
        versionId: params.version.id,
        versionNumber: params.version.versionNumber,
        filename: file.filename,
        url: file.url,
        installPath,
        totalBytes: file.size,
        receivedBytes: 0,
        speedBytesPerSec: 0,
        supportsResume: true,
        expectedSha1: file.hashes.sha1,
        expectedSha512: file.hashes.sha512,
        hashVerified: false,
        status: 'queued',
        attempts: 0,
        startedAt: Date.now(),
        iconUrl: params.iconUrl,
        author: params.author,
        license: params.license,
        projectUrl: params.projectUrl,
        gameVersions: params.version.gameVersions,
        loaders: params.version.loaders,
        instanceId: instance.id,
      };

      setDownloads((prev) => [newTask, ...prev]);
      setDetailHit(null);
      setSection('downloads');
      showNotice('ok', `Started official download & hash verification for ${file.filename}`);

      void runRealDownload(newTask, {
        onUpdate: (patch) => updateDownloadTask(taskId, patch),
        onVerifiedComplete: (_blob, sha1, sha512) => {
          updateDownloadTask(taskId, { status: 'installed' });
          setInstalled((prev) => {
            const existingIdx = prev.findIndex((i) => i.projectId === params.projectId);
            const record: InstalledContentItem = {
              id: `${params.projectId}-${instance.id}`,
              provider: params.version.provider,
              projectId: params.projectId,
              slug: params.projectSlug,
              title: params.projectTitle,
              projectType: params.projectType,
              author: params.author,
              iconUrl: params.iconUrl,
              versionId: params.version.id,
              versionNumber: params.version.versionNumber,
              filename: file.filename,
              sizeBytes: file.size,
              sha1,
              sha512,
              installPath,
              enabled: true,
              priority:
                params.projectType === 'resourcepack'
                  ? prev.filter((x) => x.projectType === 'resourcepack').length + 1
                  : 0,
              instanceId: instance.id,
              gameVersions: params.version.gameVersions,
              loaders: params.version.loaders,
              license: params.license,
              projectUrl: params.projectUrl,
              installedAt: Date.now(),
              updateAvailable: false,
              savedBlobAvailable: true,
            };
            if (existingIdx >= 0) {
              const copy = [...prev];
              copy[existingIdx] = { ...record, priority: prev[existingIdx].priority };
              return copy;
            }
            return [record, ...prev];
          });
          showNotice('ok', `Verified SHA-1/SHA-512 & registered ${file.filename}. Click "Save File" to keep it on disk.`);
        },
      });
    },
    [downloads, installed, instance.id, showNotice, updateDownloadTask]
  );

  const handleResumeOrRetry = (task: DownloadTask, resume: boolean) => {
    void runRealDownload(
      task,
      {
        onUpdate: (patch) => updateDownloadTask(task.id, patch),
        onVerifiedComplete: (_blob, sha1, sha512) => {
          updateDownloadTask(task.id, { status: 'installed' });
          setInstalled((prev) => {
            if (prev.some((i) => i.projectId === task.projectId && i.versionId === task.versionId)) {
              return prev;
            }
            return [
              {
                id: `${task.projectId}-${task.instanceId ?? instance.id}`,
                provider: task.provider,
                projectId: task.projectId,
                slug: task.projectSlug,
                title: task.projectTitle,
                projectType: task.projectType,
                author: task.author ?? 'Unknown',
                iconUrl: task.iconUrl ?? null,
                versionId: task.versionId,
                versionNumber: task.versionNumber,
                filename: task.filename,
                sizeBytes: task.totalBytes,
                sha1,
                sha512,
                installPath: task.installPath,
                enabled: true,
                priority: 1,
                instanceId: task.instanceId ?? instance.id,
                gameVersions: task.gameVersions ?? [],
                loaders: task.loaders ?? [],
                license: task.license ?? null,
                projectUrl: task.projectUrl ?? `https://modrinth.com/project/${task.projectSlug}`,
                installedAt: Date.now(),
                savedBlobAvailable: true,
              },
              ...prev,
            ];
          });
          showNotice('ok', `Verified ${task.filename}.`);
        },
      },
      resume
    );
  };

  const handleCheckUpdates = async () => {
    if (installed.length === 0) return;
    setCheckingUpdates(true);
    let found = 0;
    const updatedList = await Promise.all(
      installed.map(async (item) => {
        if (item.provider !== 'modrinth') return item;
        try {
          const vers = await getModrinthVersions(item.projectId, {
            gameVersions: [instance.mcVersion],
            loaders:
              item.projectType === 'mod' && instance.loader !== 'vanilla'
                ? [instance.loader]
                : undefined,
          });
          const latest = vers[0];
          if (latest && latest.id !== item.versionId) {
            found++;
            return {
              ...item,
              latestVersionId: latest.id,
              latestVersionNumber: latest.versionNumber,
              updateAvailable: true,
            };
          }
          return { ...item, updateAvailable: false };
        } catch {
          return item;
        }
      })
    );
    setInstalled(updatedList);
    setCheckingUpdates(false);
    showNotice(found > 0 ? 'warn' : 'ok', found > 0 ? `${found} update(s) available for ${instance.mcVersion}.` : 'All installed items are up to date.');
  };

  const handleUpdateInstalled = async (item: InstalledContentItem) => {
    try {
      const vers = await getModrinthVersions(item.projectId, {
        gameVersions: [instance.mcVersion],
        loaders:
          item.projectType === 'mod' && instance.loader !== 'vanilla'
            ? [instance.loader]
            : undefined,
      });
      const target = vers.find((v) => v.id === item.latestVersionId) ?? vers[0];
      if (!target) {
        showNotice('err', `No compatible update found for ${item.title}.`);
        return;
      }
      const report = evaluateCompatibility(target, item.projectType, instance, installedProjectIds, item.title);
      if (!report.canInstallDirectly) {
        showNotice('warn', `Update ${target.versionNumber} has compatibility warnings. Open details to review.`);
      }
      handleStartDownload({
        projectId: item.projectId,
        projectSlug: item.slug,
        projectTitle: item.title,
        projectType: item.projectType,
        version: target,
        iconUrl: item.iconUrl,
        author: item.author,
        license: item.license,
        projectUrl: item.projectUrl,
      });
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to fetch update.');
    }
  };

  const handleMoveResourcePack = (itemId: string, dir: 'up' | 'down') => {
    setInstalled((prev) => {
      const packs = prev
        .filter((x) => x.projectType === 'resourcepack')
        .sort((a, b) => a.priority - b.priority);
      const idx = packs.findIndex((p) => p.id === itemId);
      if (idx < 0) return prev;
      const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= packs.length) return prev;
      const reordered = [...packs];
      [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
      const priorityMap = new Map(reordered.map((p, i) => [p.id, i + 1]));
      return prev.map((item) =>
        priorityMap.has(item.id) ? { ...item, priority: priorityMap.get(item.id)! } : item
      );
    });
  };

  const handleImportMrpack = async (file: File) => {
    try {
      const manifest = await inspectMrpackFile(file);
      setMrpackPreview({ fileName: file.name, manifest });
      showNotice(
        manifest.hasTraversalPaths || manifest.untrustedUrls.length > 0 ? 'warn' : 'ok',
        `Inspected ${file.name}: ${manifest.files.length} files, ${manifest.trustedUrlsCount} trusted URLs.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not inspect .mrpack file.');
    }
  };

  const handleExportManifest = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      application: 'Nexora Launcher',
      packageId: 'com.nexora.launcher',
      instance,
      items: installed,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerBrowserSave(blob, `nexora-content-manifest-${instance.mcVersion}.json`);
    showNotice('ok', 'Exported installed content manifest JSON.');
  };

  const rateLimit = getModrinthRateLimit();
  const activeDownloadsCount = downloads.filter(
    (d) => d.status === 'downloading' || d.status === 'verifying' || d.status === 'queued'
  ).length;
  const updatesCount = installed.filter((i) => i.updateAvailable).length;
  const totalPages = Math.max(1, Math.ceil(totalHits / pageSize));

  const visibleInstalled = useMemo(() => {
    const list = installed.filter((i) => installedFilter === 'all' || i.projectType === installedFilter);
    return list.sort((a, b) => {
      if (a.projectType === 'resourcepack' && b.projectType === 'resourcepack') {
        return a.priority - b.priority;
      }
      return b.installedAt - a.installedAt;
    });
  }, [installed, installedFilter]);

  const renderProjectCard = (hit: ContentSearchHit) => {
    const isInstalled = installedProjectIds.has(hit.projectId);
    return (
      <article
        key={`${hit.provider}-${hit.projectId}`}
        className="flex flex-col rounded-xl border border-[#1F2937] bg-[#111827] hover:border-[#00E5FF]/50 transition-colors overflow-hidden"
      >
        {hit.featuredGallery && (
          <div className="h-28 w-full overflow-hidden bg-[#0B0F17] border-b border-[#1F2937]">
            <img
              src={hit.featuredGallery}
              alt={hit.title}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="p-4 flex-1 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            {hit.iconUrl ? (
              <img
                src={hit.iconUrl}
                alt={hit.title}
                loading="lazy"
                className="w-11 h-11 rounded-lg object-cover border border-[#1F2937] bg-[#0B0F17] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-lg border border-[#1F2937] bg-[#0B0F17] flex items-center justify-center text-xs font-semibold text-[#00E5FF] shrink-0">
                {hit.title.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F8FAFC] truncate">{hit.title}</h3>
                {isInstalled && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-label="Installed" />
                )}
              </div>
              <div className="text-[11px] text-[#94A3B8] truncate">
                by {hit.author} · {formatDownloads(hit.downloads)} DL
              </div>
            </div>
          </div>

          <p className="text-xs text-[#CBD5E1] line-clamp-2 flex-1">{hit.description}</p>

          <div className="flex flex-wrap gap-1.5">
            {hit.loaders.slice(0, 3).map((l) => (
              <span
                key={l}
                className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#00E5FF]/10 text-[#00E5FF] border border-[#00E5FF]/20"
              >
                {l}
              </span>
            ))}
            {hit.gameVersions.includes(instance.mcVersion) ? (
              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/15 text-emerald-300">
                MC {instance.mcVersion}
              </span>
            ) : (
              hit.gameVersions.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#1E293B] text-[#94A3B8]">
                  {hit.gameVersions[hit.gameVersions.length - 1]}
                </span>
              )
            )}
          </div>

          <div className="pt-2 border-t border-[#1F2937] flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#64748B] truncate font-mono">
              {hit.license || formatRelativeDate(hit.dateModified)}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={hit.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open official project page"
                className="p-1.5 rounded-md border border-[#1F2937] text-[#94A3B8] hover:text-[#00E5FF] hover:bg-[#0B0F17]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setDetailHit(hit)}
                className="px-2.5 py-1.5 rounded-md bg-[#00E5FF] text-[#002029] font-semibold hover:bg-[#67E8F9] transition-colors cursor-pointer"
              >
                Details
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-[#F8FAFC]">Official Content Center</h2>
              <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#00E5FF]/15 text-[#00E5FF]">
                Modrinth API v2 Live
              </span>
              <span
                className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                  cfStatus.state === 'ready'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-[#A855F7]/15 text-[#E9D5FF]'
                }`}
              >
                CurseForge: {cfStatus.state === 'ready' ? 'Proxy Ready' : 'Needs Backend Key'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] max-w-2xl">
              Live integration with official Minecraft distribution APIs. Zero dummy data, zero unofficial mirrors. Every download streams directly from verified HTTPS CDNs with real SHA-1/SHA-512 Web Crypto verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearModrinthCache();
                if (section === 'overview') void loadOverview(true);
                else void executeSearch(undefined, true);
                showNotice('ok', 'Cleared API cache & refreshed live provider data.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh API
            </button>
            <div className="flex rounded-lg border border-[#1F2937] bg-[#111827] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setProvider('modrinth');
                  setPage(0);
                }}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  provider === 'modrinth' ? 'bg-[#00E5FF] text-[#002029]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Modrinth
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvider('curseforge');
                  setPage(0);
                }}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  provider === 'curseforge' ? 'bg-[#A855F7] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                CurseForge
              </button>
            </div>
          </div>
        </div>

        {/* Active Target Instance Profile */}
        <div className="pt-3 border-t border-[#1F2937] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] text-[#64748B]">Instance MC Version</span>
            <select
              value={instance.mcVersion}
              onChange={(e) => {
                const mc = e.target.value;
                setInstance((prev) => ({
                  ...prev,
                  mcVersion: mc,
                  javaVersion: getRequiredJavaForMcVersion(mc),
                }));
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] font-mono"
            >
              {mcVersions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#64748B]">Mod Loader</span>
            <select
              value={instance.loader}
              onChange={(e) =>
                setInstance((prev) => ({
                  ...prev,
                  loader: e.target.value as NexoraInstanceProfile['loader'],
                }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
            >
              <option value="fabric">Fabric</option>
              <option value="neoforge">NeoForge</option>
              <option value="forge">Forge</option>
              <option value="quilt">Quilt</option>
              <option value="vanilla">Vanilla</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#64748B]">Java Runtime</span>
            <select
              value={instance.javaVersion}
              onChange={(e) => setInstance((prev) => ({ ...prev, javaVersion: Number(e.target.value) }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] font-mono"
            >
              <option value={8}>Java 8</option>
              <option value={17}>Java 17</option>
              <option value={21}>Java 21</option>
              <option value={25}>Java 25</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#64748B]">Target ABI</span>
            <select
              value={instance.abi}
              onChange={(e) => setInstance((prev) => ({ ...prev, abi: e.target.value as TargetAbi }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] font-mono"
            >
              <option value="arm64-v8a">arm64-v8a (64-bit)</option>
              <option value="armeabi-v7a">armeabi-v7a (32-bit)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#64748B]">Android Renderer</span>
            <select
              value={instance.renderer}
              onChange={(e) =>
                setInstance((prev) => ({ ...prev, renderer: e.target.value as AndroidRendererId }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
            >
              <option value="mobileglues">MobileGlues</option>
              <option value="ltw">LTW</option>
              <option value="zink_turnip">Zink / Turnip (Adreno)</option>
              <option value="virgl">VirGL</option>
              <option value="gl4es">GL4ES</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#64748B]">Shader Loader</span>
            <select
              value={instance.shaderLoader}
              onChange={(e) =>
                setInstance((prev) => ({
                  ...prev,
                  shaderLoader: e.target.value as NexoraInstanceProfile['shaderLoader'],
                }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
            >
              <option value="iris">Iris Shaders</option>
              <option value="optifine">OptiFine</option>
              <option value="none">None Installed</option>
            </select>
          </label>
        </div>
      </section>

      {/* Sub Navigation */}
      <nav className="flex flex-wrap gap-1.5 border-b border-[#1F2937] pb-3" aria-label="Content Center sections">
        {SECTION_META.map(({ id, label, Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectSection(id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#00E5FF] text-[#002029]'
                  : 'bg-[#111827] border border-[#1F2937] text-[#CBD5E1] hover:border-[#00E5FF]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
              {id === 'downloads' && activeDownloadsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#A855F7] text-white font-mono">
                  {activeDownloadsCount}
                </span>
              )}
              {id === 'installed' && installed.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] rounded-full font-mono ${
                    active ? 'bg-[#002029]/20 text-[#002029]' : 'bg-[#1E293B] text-[#E2E8F0]'
                  }`}
                >
                  {installed.length}
                </span>
              )}
              {id === 'installed' && updatesCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-500 text-black font-mono">
                  {updatesCount}↑
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Notice toast */}
      {notice && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
            notice.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : notice.type === 'warn'
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-current opacity-80 hover:opacity-100 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* CurseForge honest notice if selected and unconfigured */}
      {provider === 'curseforge' && cfStatus.state !== 'ready' && (
        <div className="p-4 rounded-xl border border-[#A855F7]/40 bg-[#A855F7]/10 text-xs space-y-2">
          <div className="font-semibold text-[#E9D5FF] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#A855F7]" />
            CurseForge API Key Protection Active
          </div>
          <p className="text-[#E2E8F0]">{cfStatus.message}</p>
          <p className="text-[#CBD5E1] font-mono text-[11px]">
            User-Agent header (Android OkHttp): {NEXORA_USER_AGENT}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href="/downloads/curseforge-proxy.example.ts"
              download
              className="px-2.5 py-1 rounded bg-[#1E293B] text-[#00E5FF] hover:bg-[#334155]"
            >
              Download Backend Proxy Template
            </a>
            <button
              type="button"
              onClick={() => setProvider('modrinth')}
              className="px-2.5 py-1 rounded bg-[#00E5FF] text-[#002029] font-semibold cursor-pointer"
            >
              Switch to Modrinth (Live)
            </button>
          </div>
        </div>
      )}

      {/* OVERVIEW SECTION */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#1F2937] bg-[#111827]">
              <div className="text-xs text-[#64748B]">Primary Provider</div>
              <div className="mt-1 text-base font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#00E5FF]" /> Modrinth API v2
              </div>
              <div className="mt-1 text-[11px] font-mono text-emerald-300">
                {rateLimit.remaining !== null
                  ? `Rate limit: ${rateLimit.remaining}/${rateLimit.limit ?? 300} remaining`
                  : 'Official HTTPS REST · CORS enabled'}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[#1F2937] bg-[#111827]">
              <div className="text-xs text-[#64748B]">Secondary Provider</div>
              <div className="mt-1 text-base font-semibold text-[#F8FAFC]">CurseForge API v1</div>
              <div className="mt-1 text-[11px] text-[#E9D5FF]">
                {cfStatus.state === 'ready' ? 'Proxy connected' : 'Requires server-side CURSEFORGE_API_KEY'}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[#1F2937] bg-[#111827]">
              <div className="text-xs text-[#64748B]">Installed Registry</div>
              <div className="mt-1 text-2xl font-semibold text-[#F8FAFC] tabular-nums">{installed.length}</div>
              <div className="mt-1 text-[11px] text-[#94A3B8]">
                {updatesCount > 0 ? `${updatesCount} update(s) available` : 'Local browser registry'}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[#1F2937] bg-[#111827]">
              <div className="text-xs text-[#64748B]">Downloads Queue</div>
              <div className="mt-1 text-2xl font-semibold text-[#F8FAFC] tabular-nums">{downloads.length}</div>
              <div className="mt-1 text-[11px] text-[#94A3B8]">
                {activeDownloadsCount} active · SHA-1/SHA-512 verified
              </div>
            </div>
          </div>

          {overviewData.loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-xs text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#00E5FF]" />
              Loading live catalog from api.modrinth.com/v2…
            </div>
          ) : overviewData.error ? (
            <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-200 flex items-center justify-between gap-4">
              <span>{overviewData.error}</span>
              <button
                type="button"
                onClick={() => void loadOverview(true)}
                className="px-3 py-1.5 rounded bg-red-500/20 hover:bg-red-500/30 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {(
                [
                  { label: 'Popular Mods', sectionId: 'mods' as SectionId, items: overviewData.mods },
                  { label: 'Popular Resource Packs', sectionId: 'resourcepacks' as SectionId, items: overviewData.resourcepacks },
                  { label: 'Popular Shaders', sectionId: 'shaders' as SectionId, items: overviewData.shaders },
                  { label: 'Popular Modpacks', sectionId: 'modpacks' as SectionId, items: overviewData.modpacks },
                ] as const
              ).map((group) => (
                <section key={group.label} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">{group.label}</h3>
                    <button
                      type="button"
                      onClick={() => handleSelectSection(group.sectionId)}
                      className="text-xs text-[#00E5FF] hover:underline cursor-pointer"
                    >
                      Browse all →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {group.items.map(renderProjectCard)}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BROWSE SECTIONS: MODS / RESOURCE PACKS / SHADERS / MODPACKS */}
      {activeProjectType && (
        <div className="space-y-4">
          {/* Modpack Import & Note */}
          {activeProjectType === 'modpack' && (
            <div className="p-4 rounded-xl border border-[#1F2937] bg-[#111827] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-[#F8FAFC]">Modrinth `.mrpack` Safe Inspector & Isolated Instances</div>
                <p className="text-[#94A3B8]">
                  Inspect any local `.mrpack` archive to verify `modrinth.index.json`, hashes, trusted HTTPS URLs, and path-traversal safety before creating an isolated instance folder.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={mrpackInputRef}
                  type="file"
                  accept=".mrpack,.zip"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportMrpack(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => mrpackInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/10 text-[#00E5FF] hover:bg-[#00E5FF]/20 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Inspect / Import .mrpack
                </button>
              </div>
            </div>
          )}

          {mrpackPreview && activeProjectType === 'modpack' && (
            <div className="p-4 rounded-xl border border-[#00E5FF]/40 bg-[#0D131F] space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#F8FAFC]">
                    {mrpackPreview.manifest.name} ({mrpackPreview.manifest.versionId})
                  </div>
                  <div className="text-[#94A3B8] font-mono text-[11px]">{mrpackPreview.fileName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setMrpackPreview(null)}
                  className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="p-2 rounded bg-[#111827] border border-[#1F2937]">
                  <span className="text-[#64748B]">Files</span>
                  <div className="font-mono text-[#F8FAFC]">{mrpackPreview.manifest.files.length}</div>
                </div>
                <div className="p-2 rounded bg-[#111827] border border-[#1F2937]">
                  <span className="text-[#64748B]">Trusted URLs</span>
                  <div className="font-mono text-emerald-300">{mrpackPreview.manifest.trustedUrlsCount}</div>
                </div>
                <div className="p-2 rounded bg-[#111827] border border-[#1F2937]">
                  <span className="text-[#64748B]">Untrusted URLs</span>
                  <div className={`font-mono ${mrpackPreview.manifest.untrustedUrls.length > 0 ? 'text-red-300' : 'text-emerald-300'}`}>
                    {mrpackPreview.manifest.untrustedUrls.length}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#111827] border border-[#1F2937]">
                  <span className="text-[#64748B]">ZipSlip Traversal</span>
                  <div className={`font-mono ${mrpackPreview.manifest.hasTraversalPaths ? 'text-red-300' : 'text-emerald-300'}`}>
                    {mrpackPreview.manifest.hasTraversalPaths ? 'BLOCKED' : 'Clean'}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#CBD5E1]">
                Dependencies:{' '}
                <span className="font-mono text-[#00E5FF]">
                  {Object.entries(mrpackPreview.manifest.dependencies)
                    .map(([k, v]) => `${k}=${v}`)
                    .join(', ') || 'none'}
                </span>
              </div>
            </div>
          )}

          {/* Shader renderer honesty note */}
          {activeProjectType === 'shader' && (instance.renderer === 'gl4es' || instance.renderer === 'virgl' || instance.shaderLoader === 'none') && (
            <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Active instance uses renderer <span className="font-mono font-semibold">{instance.renderer}</span> and shader loader{' '}
                <span className="font-mono font-semibold">{instance.shaderLoader}</span>. Not every shader works on every Android renderer — switch to Iris + MobileGlues or Zink/Turnip (ARM64 Adreno) for best compatibility.
              </span>
            </div>
          )}

          {/* Search & Filter Toolbar */}
          <div className="p-4 rounded-xl border border-[#1F2937] bg-[#0D131F] space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={`Search official ${provider === 'modrinth' ? 'Modrinth' : 'CurseForge'} ${activeProjectType}s…`}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#00E5FF]"
                />
              </div>

              <select
                value={sortIndex}
                onChange={(e) => {
                  setSortIndex(e.target.value as ContentSortIndex);
                  setPage(0);
                }}
                aria-label="Sort order"
                className="px-3 py-2 text-xs rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>

              <select
                value={mcVersionFilter}
                onChange={(e) => {
                  setMcVersionFilter(e.target.value);
                  setPage(0);
                }}
                aria-label="Filter by Minecraft version"
                className="px-3 py-2 text-xs rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] font-mono"
              >
                <option value="all">All MC Versions</option>
                {mcVersions.map((v) => (
                  <option key={v} value={v}>
                    MC {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[200px_200px_1fr] gap-2.5 items-center">
              {(activeProjectType === 'mod' || activeProjectType === 'modpack') && (
                <select
                  value={loaderFilter}
                  onChange={(e) => {
                    setLoaderFilter(e.target.value);
                    setPage(0);
                  }}
                  aria-label="Filter by mod loader"
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
                >
                  <option value="all">All Loaders</option>
                  <option value="fabric">Fabric</option>
                  <option value="forge">Forge</option>
                  <option value="neoforge">NeoForge</option>
                  <option value="quilt">Quilt</option>
                </select>
              )}
              {activeProjectType === 'shader' && (
                <select
                  value={loaderFilter}
                  onChange={(e) => {
                    setLoaderFilter(e.target.value);
                    setPage(0);
                  }}
                  aria-label="Filter by shader loader"
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
                >
                  <option value="all">All Shader Loaders</option>
                  <option value="iris">Iris</option>
                  <option value="optifine">OptiFine</option>
                  <option value="canvas">Canvas</option>
                </select>
              )}
              <input
                type="text"
                value={authorFilter}
                onChange={(e) => {
                  setAuthorFilter(e.target.value);
                  setPage(0);
                }}
                placeholder="Filter by author (exact)"
                className="px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] placeholder-[#64748B]"
              />
              <div className="text-[11px] text-[#64748B] flex flex-wrap items-center justify-end gap-3">
                {searchCached && <span className="text-[#38BDF8]">Cached response</span>}
                <span className="tabular-nums">{totalHits.toLocaleString()} official results</span>
              </div>
            </div>

            {/* Category Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {CATEGORY_CHIPS[activeProjectType].map((chip) => {
                const active = categoryFilter === chip.slug;
                return (
                  <button
                    key={chip.slug}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(chip.slug);
                      setPage(0);
                    }}
                    className={`px-2.5 py-1 text-[11px] rounded-full transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#A855F7] text-white font-medium'
                        : 'bg-[#111827] border border-[#1F2937] text-[#CBD5E1] hover:border-[#A855F7]/60'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Results Grid */}
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-xs text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#00E5FF]" />
              Querying official {provider === 'modrinth' ? 'Modrinth API v2' : 'CurseForge proxy'}…
            </div>
          ) : searchError ? (
            <div className="p-5 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-200 flex flex-wrap items-center justify-between gap-3">
              <span>{searchError}</span>
              <button
                type="button"
                onClick={() => void executeSearch(undefined, true)}
                className="px-3 py-1.5 rounded bg-red-500/20 hover:bg-red-500/30 cursor-pointer"
              >
                Retry Request
              </button>
            </div>
          ) : searchHits.length === 0 ? (
            <div className="py-14 text-center rounded-xl border border-[#1F2937] bg-[#111827] text-xs text-[#94A3B8]">
              No official projects matched your search and filters.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {searchHits.map(renderProjectCard)}
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <span className="text-[#94A3B8] tabular-nums">
                  Page {page + 1} of {totalPages.toLocaleString()} ({totalHits.toLocaleString()} total hits)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page === 0}
                    onClick={() => {
                      setPage((p) => Math.max(0, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages}
                    onClick={() => {
                      setPage((p) => Math.min(totalPages - 1, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] disabled:opacity-40 cursor-pointer"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* DOWNLOADS SECTION */}
      {section === 'downloads' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Real Streaming Download Manager</h3>
              <p className="text-xs text-[#94A3B8]">
                Downloads stream directly from official CDNs and run Web Crypto SHA-1 & SHA-512 verification before marking complete.
              </p>
            </div>
            {downloads.some((d) => d.status === 'cancelled' || d.status === 'failed') && (
              <button
                type="button"
                onClick={() =>
                  setDownloads((prev) => prev.filter((d) => d.status !== 'cancelled' && d.status !== 'failed'))
                }
                className="px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
              >
                Clear Failed / Cancelled
              </button>
            )}
          </div>

          {downloads.length === 0 ? (
            <div className="py-14 text-center rounded-xl border border-[#1F2937] bg-[#111827] text-xs text-[#94A3B8]">
              No downloads yet. Browse Mods, Resource Packs, Shaders, or Modpacks and click Details → Download & Verify.
            </div>
          ) : (
            <div className="space-y-3">
              {downloads.map((task) => {
                const pct =
                  task.totalBytes > 0
                    ? Math.min(100, Math.round((task.receivedBytes / task.totalBytes) * 100))
                    : task.status === 'installed' || task.status === 'verified'
                    ? 100
                    : 0;
                const savedBlob = getVerifiedBlob(task.id);
                return (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl border border-[#1F2937] bg-[#111827] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC] truncate">{task.projectTitle}</span>
                          <span className="text-xs font-mono text-[#94A3B8]">{task.versionNumber}</span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded ${
                              task.status === 'installed' || task.status === 'verified'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : task.status === 'downloading' || task.status === 'verifying'
                                ? 'bg-[#00E5FF]/20 text-[#00E5FF]'
                                : task.status === 'paused'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-red-500/20 text-red-300'
                            }`}
                          >
                            {task.status}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] font-mono text-[#64748B] truncate">
                          {task.filename} → {task.installPath}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {task.status === 'downloading' && (
                          <button
                            type="button"
                            onClick={() => pauseDownload(task.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-[#1F2937] bg-[#0B0F17] text-amber-300 cursor-pointer"
                          >
                            <Pause className="w-3.5 h-3.5" /> Pause
                          </button>
                        )}
                        {task.status === 'paused' && (
                          <button
                            type="button"
                            onClick={() => handleResumeOrRetry(task, task.supportsResume)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-[#00E5FF] text-[#002029] font-medium cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> {task.supportsResume ? 'Resume' : 'Restart'}
                          </button>
                        )}
                        {(task.status === 'downloading' || task.status === 'paused' || task.status === 'queued') && (
                          <button
                            type="button"
                            onClick={() => cancelDownload(task.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-red-500/40 text-red-300 hover:bg-red-500/10 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                        {(task.status === 'failed' || task.status === 'cancelled') && (
                          <button
                            type="button"
                            onClick={() => handleResumeOrRetry(task, false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-[#1E293B] text-[#00E5FF] cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Retry
                          </button>
                        )}
                        {savedBlob && (
                          <button
                            type="button"
                            onClick={() => triggerBrowserSave(savedBlob, task.filename)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-emerald-500 text-black font-semibold hover:bg-emerald-400 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> Save File
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            cancelDownload(task.id);
                            clearVerifiedBlob(task.id);
                            setDownloads((prev) => prev.filter((d) => d.id !== task.id));
                          }}
                          aria-label="Remove download record"
                          className="p-1.5 rounded text-[#64748B] hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 w-full rounded-full bg-[#0B0F17] overflow-hidden border border-[#1F2937]">
                      <div
                        className={`h-full transition-all duration-200 ${
                          task.status === 'installed' || task.status === 'verified'
                            ? 'bg-emerald-400'
                            : task.status === 'failed'
                            ? 'bg-red-400'
                            : 'bg-[#00E5FF]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#94A3B8]">
                      <span className="tabular-nums">
                        {formatBytes(task.receivedBytes)} / {formatBytes(task.totalBytes)} ({pct}%)
                        {task.speedBytesPerSec > 0 ? ` · ${formatBytes(task.speedBytesPerSec)}/s` : ''}
                      </span>
                      <span className="flex items-center gap-2">
                        {task.hashVerified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Hash Verified ({task.actualSha1?.slice(0, 8)}…)
                          </span>
                        ) : task.status === 'verifying' ? (
                          <span className="text-[#00E5FF]">Computing SHA-1 & SHA-512…</span>
                        ) : task.expectedSha512 ? (
                          <span>Expected SHA-512: {task.expectedSha512.slice(0, 10)}…</span>
                        ) : null}
                      </span>
                    </div>

                    {task.error && (
                      <div className="text-xs text-red-300 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        {task.error}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INSTALLED CONTENT SECTION */}
      {section === 'installed' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'mod', 'resourcepack', 'shader', 'modpack'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setInstalledFilter(t)}
                  className={`px-3 py-1.5 text-xs rounded-lg capitalize cursor-pointer ${
                    installedFilter === t
                      ? 'bg-[#1E293B] text-[#00E5FF] font-medium'
                      : 'bg-[#111827] border border-[#1F2937] text-[#94A3B8]'
                  }`}
                >
                  {t === 'all' ? `All (${installed.length})` : t}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={checkingUpdates || installed.length === 0}
                onClick={() => void handleCheckUpdates()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#00E5FF] disabled:opacity-40 cursor-pointer"
              >
                {checkingUpdates ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Check Updates
              </button>
              <button
                type="button"
                disabled={installed.length === 0}
                onClick={handleExportManifest}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-[#00E5FF] text-[#002029] font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Manifest JSON
              </button>
            </div>
          </div>

          {visibleInstalled.length === 0 ? (
            <div className="py-14 text-center rounded-xl border border-[#1F2937] bg-[#111827] text-xs text-[#94A3B8]">
              No verified items installed yet in this category.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleInstalled.map((item, idx) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border border-[#1F2937] bg-[#111827] flex flex-wrap items-center justify-between gap-3 ${
                    !item.enabled ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {item.iconUrl ? (
                      <img src={item.iconUrl} alt={item.title} className="w-10 h-10 rounded-lg object-cover border border-[#1F2937]" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg border border-[#1F2937] bg-[#0B0F17] flex items-center justify-center text-xs font-semibold text-[#00E5FF]">
                        {item.title.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#F8FAFC] truncate">{item.title}</span>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#1E293B] text-[#00E5FF] uppercase">
                          {item.projectType}
                        </span>
                        <span className="text-[11px] font-mono text-[#94A3B8]">{item.versionNumber}</span>
                        {item.updateAvailable && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-500/20 text-amber-300">
                            Update: {item.latestVersionNumber}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] font-mono text-[#64748B] truncate">
                        {item.installPath}
                        {item.filename} · {formatBytes(item.sizeBytes)} · by {item.author}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {item.projectType === 'resourcepack' && (
                      <div className="flex items-center gap-0.5 mr-1">
                        <span className="text-[10px] font-mono text-[#64748B] mr-1">#{item.priority}</span>
                        <button
                          type="button"
                          onClick={() => handleMoveResourcePack(item.id, 'up')}
                          disabled={idx === 0}
                          aria-label="Increase resource pack priority"
                          className="p-1 rounded border border-[#1F2937] text-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveResourcePack(item.id, 'down')}
                          aria-label="Decrease resource pack priority"
                          className="p-1 rounded border border-[#1F2937] text-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {item.updateAvailable && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateInstalled(item)}
                        className="px-2.5 py-1 text-xs rounded bg-amber-500 text-black font-semibold hover:bg-amber-400 cursor-pointer"
                      >
                        Update
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setInstalled((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, enabled: !x.enabled } : x))
                        )
                      }
                      className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                        item.enabled
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-[#1F2937] bg-[#0B0F17] text-[#94A3B8]'
                      }`}
                    >
                      {item.enabled ? 'Enabled' : 'Disabled'}
                    </button>

                    <a
                      href={item.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded border border-[#1F2937] text-[#94A3B8] hover:text-[#00E5FF]"
                      aria-label="Open official page"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="p-1.5 rounded border border-red-500/30 text-red-300 hover:bg-red-500/10 cursor-pointer"
                      aria-label={`Remove ${item.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Project Detail Modal */}
      {detailHit && (
        <ContentDetailModal
          hit={detailHit}
          instance={instance}
          installedProjectIds={installedProjectIds}
          onClose={() => setDetailHit(null)}
          onStartDownload={handleStartDownload}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#F8FAFC]">Confirm Removal</h3>
            <p className="text-xs text-[#CBD5E1]">
              Remove <span className="font-semibold text-[#F8FAFC]">{deleteTarget.title}</span> ({deleteTarget.filename}) from the Content Center registry? Files previously saved to your device disk are not touched.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 text-xs rounded-lg border border-[#1F2937] text-[#CBD5E1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setInstalled((prev) => prev.filter((x) => x.id !== deleteTarget.id));
                  setDeleteTarget(null);
                  showNotice('ok', `Removed ${deleteTarget.title}.`);
                }}
                className="px-3.5 py-1.5 text-xs rounded-lg bg-red-500 text-white font-semibold hover:bg-red-400 cursor-pointer"
              >
                Confirm Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
