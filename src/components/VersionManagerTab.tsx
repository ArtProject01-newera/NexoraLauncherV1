import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  MOJANG_MANIFEST_V2_URL,
  OFFICIAL_MODLOADER_ENDPOINTS,
  TRUSTED_MINECRAFT_HOSTS,
  fetchFabricLoaderVersionsForMc,
  fetchOfficialManifest,
  fetchQuiltLoaderVersionsForMc,
  isTrustedMinecraftUrl,
} from '../lib/mojangApi';
import { formatBytes } from '../types/audit';
import type {
  ModLoaderProviderId,
  ModLoaderVersionEntry,
  MojangManifestVersion,
  MojangVersionManifest,
  VersionInstallRecord,
} from '../types/versions';
import { VersionDetailModal } from './VersionDetailModal';

type FilterTab = 'all' | 'release' | 'snapshot' | 'old_beta' | 'old_alpha' | 'installed' | 'modded';
type InstallFilter = 'all' | 'installed' | 'not_installed';
type SortOrder = 'newest' | 'oldest';

const STORAGE_INSTALLED_VERSIONS = 'nexora_installed_mc_versions_v1';
const PAGE_SIZE = 24;

function loadInstalledVersions(): VersionInstallRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_INSTALLED_VERSIONS);
    return raw ? (JSON.parse(raw) as VersionInstallRecord[]) : [];
  } catch {
    return [];
  }
}

function typeBadgeClass(type: MojangManifestVersion['type']): string {
  switch (type) {
    case 'release':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'snapshot':
      return 'bg-[#A855F7]/15 text-[#E9D5FF] border-[#A855F7]/30';
    case 'old_beta':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'old_alpha':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
  }
}

function typeLabel(type: MojangManifestVersion['type']): string {
  switch (type) {
    case 'release':
      return 'RELEASE';
    case 'snapshot':
      return 'SNAPSHOT';
    case 'old_beta':
      return 'OLD BETA';
    case 'old_alpha':
      return 'OLD ALPHA';
  }
}

function formatDateShort(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Date(ts).toISOString().slice(0, 10);
}

export function VersionManagerTab() {
  const [manifest, setManifest] = useState<MojangVersionManifest | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [installFilter, setInstallFilter] = useState<InstallFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(0);

  const [installed, setInstalled] = useState<VersionInstallRecord[]>(loadInstalledVersions);
  const [selectedVersion, setSelectedVersion] = useState<MojangManifestVersion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VersionInstallRecord | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  // Modded loader explorer state (kept strictly separate from Vanilla Mojang list)
  const [selectedModLoader, setSelectedModLoader] = useState<ModLoaderProviderId>('fabric');
  const [modMcVersion, setModMcVersion] = useState<string>('');
  const [loaderVersions, setLoaderVersions] = useState<ModLoaderVersionEntry[]>([]);
  const [loaderLoading, setLoaderLoading] = useState(false);
  const [loaderError, setLoaderError] = useState<string | null>(null);

  // Trusted URL check
  const [urlInput, setUrlInput] = useState(MOJANG_MANIFEST_V2_URL);

  const showNotice = useCallback((kind: 'ok' | 'warn' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INSTALLED_VERSIONS, JSON.stringify(installed));
    } catch {
      // ignore quota errors
    }
  }, [installed]);

  // 300ms search debounce
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadManifest = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchOfficialManifest({ forceRefresh });
      setManifest(result.record.manifest);
      setFetchedAt(result.record.fetchedAt);
      setFromCache(result.fromCache);
      setOfflineFallback(result.offlineFallback);
      setModMcVersion((prev) => prev || result.record.manifest.latest.release);
      if (forceRefresh) {
        showNotice(
          result.offlineFallback ? 'warn' : 'ok',
          result.offlineFallback
            ? 'Network unavailable — displaying cached official Mojang manifest.'
            : `Refreshed official Mojang manifest: ${result.record.manifest.versions.length} versions loaded.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch official Mojang manifest.');
    } finally {
      setLoading(false);
    }
  }, [showNotice]);

  useEffect(() => {
    void loadManifest(false);
  }, [loadManifest]);

  // Fetch official mod loader versions when on Modded tab
  useEffect(() => {
    if (filterTab !== 'modded' || !modMcVersion) return;
    if (selectedModLoader === 'forge' || selectedModLoader === 'neoforge') {
      setLoaderVersions([]);
      setLoaderError(
        `${selectedModLoader === 'forge' ? 'Forge' : 'NeoForge'} official endpoint does not emit browser CORS headers. On Android, Kotlin OkHttp reads it directly without CORS restrictions.`
      );
      setLoaderLoading(false);
      return;
    }

    const ac = new AbortController();
    setLoaderLoading(true);
    setLoaderError(null);
    const fn =
      selectedModLoader === 'fabric'
        ? fetchFabricLoaderVersionsForMc
        : fetchQuiltLoaderVersionsForMc;
    fn(modMcVersion, ac.signal)
      .then((list) => {
        if (ac.signal.aborted) return;
        setLoaderVersions(list);
        setLoaderLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLoaderVersions([]);
        setLoaderError(err instanceof Error ? err.message : 'Failed to load official loader metadata.');
        setLoaderLoading(false);
      });
    return () => ac.abort();
  }, [filterTab, selectedModLoader, modMcVersion]);

  const installedMap = useMemo(
    () => new Map(installed.map((rec) => [rec.id, rec])),
    [installed]
  );

  const counts = useMemo(() => {
    const all = manifest?.versions ?? [];
    return {
      all: all.length,
      release: all.filter((v) => v.type === 'release').length,
      snapshot: all.filter((v) => v.type === 'snapshot').length,
      old_beta: all.filter((v) => v.type === 'old_beta').length,
      old_alpha: all.filter((v) => v.type === 'old_alpha').length,
      installed: installed.length,
    };
  }, [manifest, installed.length]);

  const filteredVersions = useMemo(() => {
    const list = manifest?.versions ?? [];
    const matched = list.filter((v) => {
      if (filterTab === 'release' && v.type !== 'release') return false;
      if (filterTab === 'snapshot' && v.type !== 'snapshot') return false;
      if (filterTab === 'old_beta' && v.type !== 'old_beta') return false;
      if (filterTab === 'old_alpha' && v.type !== 'old_alpha') return false;
      if (filterTab === 'installed' && !installedMap.has(v.id)) return false;

      if (installFilter === 'installed' && !installedMap.has(v.id)) return false;
      if (installFilter === 'not_installed' && installedMap.has(v.id)) return false;

      if (debouncedQuery) {
        const hay = `${v.id} ${v.type} ${v.releaseTime}`.toLowerCase();
        if (!hay.includes(debouncedQuery)) return false;
      }
      return true;
    });

    const sorted = [...matched].sort((a, b) => {
      const ta = Date.parse(a.releaseTime) || 0;
      const tb = Date.parse(b.releaseTime) || 0;
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return sorted;
  }, [manifest, filterTab, installFilter, debouncedQuery, sortOrder, installedMap]);

  const totalPages = Math.max(1, Math.ceil(filteredVersions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = filteredVersions.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const releaseOptions = useMemo(
    () => (manifest?.versions ?? []).filter((v) => v.type === 'release').map((v) => v.id),
    [manifest]
  );

  const urlTrusted = isTrustedMinecraftUrl(urlInput);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-[#F8FAFC]">
                Minecraft Version Manager
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#00E5FF]/15 text-[#00E5FF]">
                Mojang Manifest v2 Live
              </span>
              {offlineFallback ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono rounded bg-amber-500/20 text-amber-300">
                  <WifiOff className="w-3 h-3" /> Offline Cache
                </span>
              ) : fromCache ? (
                <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#1E293B] text-[#94A3B8]">
                  Cached
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[#94A3B8] max-w-2xl">
              Dynamically fetched from{' '}
              <span className="font-mono text-[#CBD5E1]">{MOJANG_MANIFEST_V2_URL}</span>. Zero hardcoded versions, zero unofficial mirrors. Every metadata JSON and artifact checks real SHA-1 integrity.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {fetchedAt && (
              <span className="text-[11px] font-mono text-[#64748B]">
                Updated {new Date(fetchedAt).toLocaleTimeString()}
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadManifest(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#00E5FF] text-[#002029] hover:bg-[#67E8F9] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Manifest
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="pt-3 border-t border-[#1F2937] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-2.5 rounded-lg border border-[#1F2937] bg-[#111827]">
            <div className="text-[11px] text-[#64748B]">Total Official</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC] tabular-nums">
              {counts.all}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-[#1F2937] bg-[#111827]">
            <div className="text-[11px] text-[#64748B]">Latest Release</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-emerald-300 truncate">
              {manifest?.latest.release ?? '—'}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-[#1F2937] bg-[#111827]">
            <div className="text-[11px] text-[#64748B]">Latest Snapshot</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#E9D5FF] truncate">
              {manifest?.latest.snapshot ?? '—'}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-[#1F2937] bg-[#111827]">
            <div className="text-[11px] text-[#64748B]">Releases</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC] tabular-nums">
              {counts.release}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-[#1F2937] bg-[#111827]">
            <div className="text-[11px] text-[#64748B]">Snapshots</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC] tabular-nums">
              {counts.snapshot}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-[#1F2937] bg-[#111827]">
            <div className="text-[11px] text-[#64748B]">Old Beta / Alpha</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC] tabular-nums">
              {counts.old_beta} / {counts.old_alpha}
            </div>
          </div>
        </div>
      </section>

      {notice && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            notice.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : notice.kind === 'warn'
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <nav className="flex flex-wrap gap-1.5 border-b border-[#1F2937] pb-3" aria-label="Version categories">
        {(
          [
            { id: 'all', label: `All (${counts.all})` },
            { id: 'release', label: `Release (${counts.release})` },
            { id: 'snapshot', label: `Snapshot (${counts.snapshot})` },
            { id: 'old_beta', label: `Old Beta (${counts.old_beta})` },
            { id: 'old_alpha', label: `Old Alpha (${counts.old_alpha})` },
            { id: 'installed', label: `Installed (${counts.installed})` },
            { id: 'modded', label: 'Modded (Loaders)' },
          ] as Array<{ id: FilterTab; label: string }>
        ).map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilterTab(tab.id);
                setPage(0);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00E5FF] text-[#002029]'
                  : 'bg-[#111827] border border-[#1F2937] text-[#CBD5E1] hover:border-[#00E5FF]/50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* MODDED LOADER EXPLORER (SEPARATE FROM VANILLA MOJANG LIST) */}
      {filterTab === 'modded' ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[#1F2937] bg-[#0D131F] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  Official Mod Loader Versions (Separate from Vanilla Mojang)
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Uses official Fabric Meta v2 &amp; Quilt Meta v3 APIs live in browser. Forge &amp; NeoForge use Kotlin OkHttp natively on Android.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={modMcVersion}
                  onChange={(e) => setModMcVersion(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] font-mono"
                >
                  {releaseOptions.map((id) => (
                    <option key={id} value={id}>
                      MC {id}
                    </option>
                  ))}
                </select>
                <div className="flex rounded-lg border border-[#1F2937] bg-[#111827] p-0.5">
                  {(['fabric', 'quilt', 'forge', 'neoforge'] as ModLoaderProviderId[]).map((ldr) => (
                    <button
                      key={ldr}
                      type="button"
                      onClick={() => setSelectedModLoader(ldr)}
                      className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                        selectedModLoader === ldr
                          ? 'bg-[#A855F7] text-white font-medium'
                          : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {ldr}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-mono text-[#64748B] truncate">
              Official Endpoint: {OFFICIAL_MODLOADER_ENDPOINTS[selectedModLoader]}
            </div>
          </div>

          {loaderLoading ? (
            <div className="py-12 flex flex-col items-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="w-5 h-5 animate-spin text-[#00E5FF]" />
              Querying official {selectedModLoader} API for Minecraft {modMcVersion}…
            </div>
          ) : loaderError ? (
            <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{loaderError}</span>
            </div>
          ) : loaderVersions.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-[#1F2937] bg-[#111827] text-xs text-[#94A3B8]">
              No compatible {selectedModLoader} builds found for Minecraft {modMcVersion}.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {loaderVersions.slice(0, 48).map((lv) => (
                <div
                  key={`${lv.loader}-${lv.loaderVersion}`}
                  className="p-3.5 rounded-xl border border-[#1F2937] bg-[#111827] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#F8FAFC] truncate">
                      {lv.loaderVersion}
                    </span>
                    {lv.recommended ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/20 text-emerald-300">
                        RECOMMENDED
                      </span>
                    ) : lv.stable ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#00E5FF]/15 text-[#00E5FF]">
                        STABLE
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-500/15 text-amber-300">
                        BETA
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] font-mono">
                    {lv.loader} · MC {lv.mcVersion}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* VANILLA MOJANG VERSIONS LIST (ALL 936+ ACCESSIBLE) */
        <div className="space-y-4">
          {/* Search / Sort / Filter Bar */}
          <div className="p-4 rounded-xl border border-[#1F2937] bg-[#0D131F] grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-2.5 items-center text-xs">
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search any version ID (e.g. 1.21.4, 1.16.5, 24w, b1.7.3, a1.2.6)…"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#00E5FF]"
              />
            </div>

            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as SortOrder);
                setPage(0);
              }}
              aria-label="Sort versions"
              className="px-3 py-2 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
            >
              <option value="newest">Newest → Oldest</option>
              <option value="oldest">Oldest → Newest</option>
            </select>

            <select
              value={installFilter}
              onChange={(e) => {
                setInstallFilter(e.target.value as InstallFilter);
                setPage(0);
              }}
              aria-label="Filter install status"
              className="px-3 py-2 rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9]"
            >
              <option value="all">All Status</option>
              <option value="installed">Installed Only</option>
              <option value="not_installed">Not Installed</option>
            </select>

            <div className="font-mono text-[#94A3B8] text-right tabular-nums px-1">
              {filteredVersions.length} matched
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-xs text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#00E5FF]" />
              Fetching full official Mojang version_manifest_v2.json…
            </div>
          ) : error ? (
            <div className="p-5 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-200 flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadManifest(true)}
                className="px-3 py-1.5 rounded bg-red-500/20 hover:bg-red-500/30 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : pageItems.length === 0 ? (
            <div className="py-14 text-center rounded-xl border border-[#1F2937] bg-[#111827] text-xs text-[#94A3B8]">
              No Minecraft versions matched your current search and filter.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {pageItems.map((ver) => {
                  const isLatestRel = manifest?.latest.release === ver.id;
                  const isLatestSnap = manifest?.latest.snapshot === ver.id;
                  const inst = installedMap.get(ver.id);
                  return (
                    <article
                      key={ver.id}
                      className="p-4 rounded-xl border border-[#1F2937] bg-[#111827] hover:border-[#00E5FF]/50 transition-colors flex flex-col gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-mono font-semibold text-[#F8FAFC]">
                            {ver.id}
                          </h3>
                          <span className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${typeBadgeClass(ver.type)}`}>
                            {typeLabel(ver.type)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(isLatestRel || isLatestSnap) && (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/20 text-emerald-300">
                              LATEST
                            </span>
                          )}
                          {inst && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#00E5FF]/20 text-[#00E5FF]">
                              <CheckCircle2 className="w-3 h-3" /> INSTALLED
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] text-[#94A3B8] space-y-0.5 font-mono flex-1">
                        <div>Released: {formatDateShort(ver.releaseTime)}</div>
                        <div className="truncate text-[#64748B]">SHA-1: {ver.sha1.slice(0, 12)}…</div>
                        {inst && (
                          <div className="text-[#CBD5E1]">
                            Java {inst.javaMajor} · {inst.clientSize ? formatBytes(inst.clientSize) : 'Verified'}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#1F2937] flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedVersion(ver)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#1F2937] bg-[#0B0F17] text-[#CBD5E1] hover:text-[#00E5FF] cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5" /> Details
                        </button>
                        {inst ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inst)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-500/30 text-red-300 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedVersion(ver)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#00E5FF] text-[#002029] font-semibold hover:bg-[#67E8F9] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> Install
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <span className="text-[#94A3B8] tabular-nums">
                  Showing {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filteredVersions.length)} of{' '}
                  {filteredVersions.length} versions (Page {safePage + 1} / {totalPages})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage === 0}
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
                    disabled={safePage + 1 >= totalPages}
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

      {/* Trusted HTTPS Host Allowlist Tester */}
      <section className="rounded-xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#00E5FF]" />
            Official Download Host Allowlist Guard
          </div>
          <span className="text-[11px] font-mono text-[#64748B]">
            {TRUSTED_MINECRAFT_HOSTS.length} official HTTPS hosts
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2.5 items-center">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            aria-label="Test official Minecraft download URL"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#1F2937] bg-[#0B0F17] text-[#F1F5F9] focus:outline-none focus:border-[#00E5FF]"
          />
          <span
            className={`px-3 py-2 text-xs font-mono font-semibold rounded-lg border whitespace-nowrap ${
              urlTrusted
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-300'
            }`}
          >
            {urlTrusted ? 'ALLOWED (Official HTTPS)' : 'BLOCKED (Untrusted)'}
          </span>
        </div>
      </section>

      {/* Version Detail & Real Download Modal */}
      {selectedVersion && (
        <VersionDetailModal
          version={selectedVersion}
          isLatestRelease={manifest?.latest.release === selectedVersion.id}
          isLatestSnapshot={manifest?.latest.snapshot === selectedVersion.id}
          installedRecord={installedMap.get(selectedVersion.id)}
          onClose={() => setSelectedVersion(null)}
          onInstalled={(rec) => {
            setInstalled((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
            showNotice('ok', `Verified & registered Minecraft ${rec.id} (${rec.verifiedComponents.length} official components SHA-1 checked).`);
          }}
          onDeleteInstalled={(id) => {
            const found = installedMap.get(id);
            if (found) setDeleteTarget(found);
          }}
          onLaunchAttempt={(id, javaMajor) => {
            showNotice(
              'warn',
              `Minecraft ${id} (requires Java ${javaMajor}) cannot execute inside a web browser — use the Android Kotlin ZalithLauncher2Plus runtime to launch.`
            );
          }}
        />
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#F8FAFC]">Confirm Version Removal</h3>
            <p className="text-xs text-[#CBD5E1]">
              Remove <span className="font-mono font-semibold text-[#F8FAFC]">Minecraft {deleteTarget.id}</span> from the installed version registry? Previously saved files on your disk will not be deleted.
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
                  setSelectedVersion(null);
                  setDeleteTarget(null);
                  showNotice('ok', `Removed Minecraft ${deleteTarget.id} from registry.`);
                }}
                className="px-3.5 py-1.5 text-xs rounded-lg bg-red-500 text-white font-semibold hover:bg-red-400 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
