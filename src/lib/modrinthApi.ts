import type {
  ContentDependency,
  ContentFile,
  ContentMember,
  ContentProjectDetails,
  ContentProjectType,
  ContentSearchHit,
  ContentSearchResult,
  ContentSortIndex,
  ContentVersion,
  ModrinthTagCategory,
  ModrinthTagGameVersion,
  RateLimitInfo,
  ReleaseChannel,
} from '../types/content';

export const MODRINTH_API_BASE = 'https://api.modrinth.com/v2';
export const MODRINTH_WEB_BASE = 'https://modrinth.com';
/**
 * Official User-Agent identifier per Modrinth policy.
 * Note: browsers forbid overriding the User-Agent header in fetch().
 * The Android Kotlin OkHttp client (NexoraContentApiClient.kt) sends this exact header.
 */
export const NEXORA_USER_AGENT = 'NexoraLauncher/1.0.0 (com.nexora.launcher; contact@nexoralauncher.local)';

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const DETAIL_CACHE_TTL_MS = 10 * 60 * 1000;
const TAG_CACHE_TTL_MS = 30 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
let lastRateLimit: RateLimitInfo = {
  remaining: null,
  limit: null,
  resetSeconds: null,
  lastUpdated: null,
};

export function getModrinthRateLimit(): RateLimitInfo {
  return { ...lastRateLimit };
}

export function clearModrinthCache(): void {
  cache.clear();
}

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function captureRateLimit(headers: Headers): void {
  const rem = headers.get('x-ratelimit-remaining');
  const lim = headers.get('x-ratelimit-limit');
  const rst = headers.get('x-ratelimit-reset');
  if (rem !== null || lim !== null || rst !== null) {
    lastRateLimit = {
      remaining: rem !== null ? Number(rem) : lastRateLimit.remaining,
      limit: lim !== null ? Number(lim) : lastRateLimit.limit,
      resetSeconds: rst !== null ? Number(rst) : lastRateLimit.resetSeconds,
      lastUpdated: Date.now(),
    };
  }
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function fetchJsonWithRetry<T>(
  url: string,
  options?: { signal?: AbortSignal; maxRetries?: number }
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options?.signal?.aborted) {
      throw new DOMException('Request aborted', 'AbortError');
    }
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: options?.signal,
      });

      captureRateLimit(response.headers);

      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after') ?? response.headers.get('x-ratelimit-reset') ?? '2');
        const waitMs = Math.min(Math.max(retryAfter, 1), 10) * 1000;
        if (attempt < maxRetries) {
          await sleep(waitMs, options?.signal);
          continue;
        }
        throw new Error(`Modrinth rate limit reached (HTTP 429). Retry after ${retryAfter}s.`);
      }

      if (response.status >= 500 && attempt < maxRetries) {
        await sleep(500 * Math.pow(2, attempt), options?.signal);
        continue;
      }

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(`Modrinth API HTTP ${response.status}${text ? `: ${text.slice(0, 140)}` : ''}`);
      }

      return (await response.json()) as T;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries) {
        await sleep(400 * Math.pow(2, attempt), options?.signal);
      }
    }
  }

  throw lastError ?? new Error('Unknown Modrinth API error');
}

function projectTypeToWebPath(type: ContentProjectType): string {
  switch (type) {
    case 'resourcepack':
      return 'resourcepack';
    case 'shader':
      return 'shader';
    case 'modpack':
      return 'modpack';
    default:
      return 'mod';
  }
}

interface RawSearchHit {
  project_id: string;
  project_type: ContentProjectType;
  slug: string;
  author: string;
  title: string;
  description: string;
  categories: string[];
  display_categories?: string[];
  versions: string[];
  downloads: number;
  follows: number;
  icon_url?: string | null;
  featured_gallery?: string | null;
  date_created: string;
  date_modified: string;
  latest_version?: string | null;
  license?: string | null;
  client_side?: string;
  server_side?: string;
}

interface RawSearchResponse {
  hits: RawSearchHit[];
  offset: number;
  limit: number;
  total_hits: number;
}

export interface SearchModrinthParams {
  query?: string;
  projectType?: ContentProjectType | 'all';
  mcVersion?: string;
  loader?: string;
  category?: string;
  author?: string;
  index?: ContentSortIndex;
  offset?: number;
  limit?: number;
  signal?: AbortSignal;
  bypassCache?: boolean;
}

const KNOWN_LOADERS = new Set(['fabric', 'forge', 'neoforge', 'quilt', 'iris', 'optifine', 'canvas', 'liteloader', 'rift']);

export async function searchModrinth(params: SearchModrinthParams): Promise<ContentSearchResult> {
  const facets: string[][] = [];
  if (params.projectType && params.projectType !== 'all') {
    facets.push([`project_type:${params.projectType}`]);
  }
  if (params.mcVersion && params.mcVersion !== 'all') {
    facets.push([`versions:${params.mcVersion}`]);
  }
  if (params.loader && params.loader !== 'all') {
    facets.push([`categories:${params.loader}`]);
  }
  if (params.category && params.category !== 'all') {
    facets.push([`categories:${params.category}`]);
  }
  if (params.author && params.author.trim().length > 0) {
    facets.push([`author:${params.author.trim()}`]);
  }

  const sp = new URLSearchParams();
  if (params.query?.trim()) sp.set('query', params.query.trim());
  if (facets.length > 0) sp.set('facets', JSON.stringify(facets));
  sp.set('index', params.index ?? 'relevance');
  sp.set('offset', String(Math.max(0, params.offset ?? 0)));
  sp.set('limit', String(Math.min(Math.max(params.limit ?? 20, 1), 50)));

  const url = `${MODRINTH_API_BASE}/search?${sp.toString()}`;
  if (!params.bypassCache) {
    const cached = getCached<ContentSearchResult>(url);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const raw = await fetchJsonWithRetry<RawSearchResponse>(url, { signal: params.signal });
  const hits: ContentSearchHit[] = raw.hits.map((h) => {
    const pType: ContentProjectType = h.project_type || 'mod';
    const cats = h.categories ?? [];
    return {
      provider: 'modrinth',
      projectId: h.project_id,
      slug: h.slug,
      projectType: pType,
      title: h.title,
      description: h.description ?? '',
      author: h.author ?? 'Unknown',
      iconUrl: h.icon_url || null,
      featuredGallery: h.featured_gallery || null,
      categories: cats,
      displayCategories: h.display_categories ?? cats,
      gameVersions: h.versions ?? [],
      loaders: cats.filter((c) => KNOWN_LOADERS.has(c)),
      downloads: h.downloads ?? 0,
      follows: h.follows ?? 0,
      dateCreated: h.date_created,
      dateModified: h.date_modified,
      latestVersion: h.latest_version ?? null,
      license: h.license ?? null,
      clientSide: h.client_side ?? 'unknown',
      serverSide: h.server_side ?? 'unknown',
      projectUrl: `${MODRINTH_WEB_BASE}/${projectTypeToWebPath(pType)}/${h.slug}`,
    };
  });

  const result: ContentSearchResult = {
    provider: 'modrinth',
    hits,
    offset: raw.offset,
    limit: raw.limit,
    totalHits: raw.total_hits,
    cached: false,
    fetchedAt: Date.now(),
  };

  setCached(url, result, SEARCH_CACHE_TTL_MS);
  return result;
}

interface RawProject {
  id: string;
  slug: string;
  project_type: ContentProjectType;
  title: string;
  description: string;
  body: string;
  icon_url?: string | null;
  categories?: string[];
  additional_categories?: string[];
  loaders?: string[];
  game_versions?: string[];
  downloads: number;
  followers: number;
  published: string;
  updated: string;
  license?: { id: string; name?: string | null; url?: string | null };
  source_url?: string | null;
  issues_url?: string | null;
  wiki_url?: string | null;
  discord_url?: string | null;
  client_side?: string;
  server_side?: string;
  gallery?: Array<{
    url: string;
    raw_url?: string;
    featured?: boolean;
    title?: string | null;
    description?: string | null;
  }>;
}

interface RawMember {
  role: string;
  user?: {
    username?: string;
    avatar_url?: string | null;
  };
}

export async function getModrinthProject(
  idOrSlug: string,
  signal?: AbortSignal
): Promise<ContentProjectDetails> {
  const key = `project:${idOrSlug}`;
  const cached = getCached<ContentProjectDetails>(key);
  if (cached) return cached;

  const [raw, rawMembers] = await Promise.all([
    fetchJsonWithRetry<RawProject>(`${MODRINTH_API_BASE}/project/${encodeURIComponent(idOrSlug)}`, { signal }),
    fetchJsonWithRetry<RawMember[]>(
      `${MODRINTH_API_BASE}/project/${encodeURIComponent(idOrSlug)}/members`,
      { signal }
    ).catch(() => [] as RawMember[]),
  ]);

  const members: ContentMember[] = rawMembers
    .filter((m) => Boolean(m.user?.username))
    .map((m) => ({
      username: m.user!.username!,
      role: m.role,
      avatarUrl: m.user?.avatar_url ?? null,
    }));

  const owner = members.find((m) => m.role.toLowerCase() === 'owner')?.username ?? members[0]?.username ?? 'Unknown';
  const pType: ContentProjectType = raw.project_type || 'mod';

  const details: ContentProjectDetails = {
    provider: 'modrinth',
    projectId: raw.id,
    slug: raw.slug,
    projectType: pType,
    title: raw.title,
    description: raw.description ?? '',
    body: raw.body ?? '',
    author: owner,
    members,
    iconUrl: raw.icon_url ?? null,
    categories: [...(raw.categories ?? []), ...(raw.additional_categories ?? [])],
    loaders: raw.loaders ?? [],
    gameVersions: raw.game_versions ?? [],
    downloads: raw.downloads ?? 0,
    follows: raw.followers ?? 0,
    published: raw.published,
    updated: raw.updated,
    license: {
      id: raw.license?.id ?? 'LicenseRef-Custom',
      name: raw.license?.name ?? null,
      url: raw.license?.url ?? null,
    },
    sourceUrl: raw.source_url ?? null,
    issuesUrl: raw.issues_url ?? null,
    wikiUrl: raw.wiki_url ?? null,
    discordUrl: raw.discord_url ?? null,
    projectUrl: `${MODRINTH_WEB_BASE}/${projectTypeToWebPath(pType)}/${raw.slug}`,
    gallery: (raw.gallery ?? []).map((g) => ({
      url: g.url,
      rawUrl: g.raw_url,
      featured: Boolean(g.featured),
      title: g.title ?? null,
      description: g.description ?? null,
    })),
    clientSide: raw.client_side ?? 'unknown',
    serverSide: raw.server_side ?? 'unknown',
  };

  setCached(key, details, DETAIL_CACHE_TTL_MS);
  return details;
}

interface RawVersion {
  id: string;
  project_id: string;
  name: string;
  version_number: string;
  changelog?: string;
  date_published: string;
  downloads: number;
  version_type: ReleaseChannel;
  game_versions: string[];
  loaders: string[];
  featured: boolean;
  dependencies?: Array<{
    version_id?: string | null;
    project_id?: string | null;
    file_name?: string | null;
    dependency_type: 'required' | 'optional' | 'incompatible' | 'embedded';
  }>;
  files?: Array<{
    url: string;
    filename: string;
    primary: boolean;
    size: number;
    file_type?: string | null;
    hashes?: { sha1?: string; sha512?: string };
  }>;
}

function mapRawVersion(v: RawVersion): ContentVersion {
  const dependencies: ContentDependency[] = (v.dependencies ?? []).map((d) => ({
    versionId: d.version_id ?? null,
    projectId: d.project_id ?? null,
    fileName: d.file_name ?? null,
    dependencyType: d.dependency_type,
  }));
  const files: ContentFile[] = (v.files ?? []).map((f) => ({
    url: f.url,
    filename: f.filename,
    primary: f.primary,
    size: f.size,
    fileType: f.file_type ?? null,
    hashes: {
      sha1: f.hashes?.sha1,
      sha512: f.hashes?.sha512,
    },
  }));
  return {
    provider: 'modrinth',
    id: v.id,
    projectId: v.project_id,
    name: v.name,
    versionNumber: v.version_number,
    changelog: v.changelog ?? '',
    datePublished: v.date_published,
    downloads: v.downloads ?? 0,
    versionType: v.version_type,
    gameVersions: v.game_versions ?? [],
    loaders: v.loaders ?? [],
    featured: Boolean(v.featured),
    dependencies,
    files,
  };
}

export async function getModrinthVersions(
  idOrSlug: string,
  options?: { loaders?: string[]; gameVersions?: string[]; signal?: AbortSignal }
): Promise<ContentVersion[]> {
  const sp = new URLSearchParams();
  if (options?.loaders && options.loaders.length > 0) {
    sp.set('loaders', JSON.stringify(options.loaders));
  }
  if (options?.gameVersions && options.gameVersions.length > 0) {
    sp.set('game_versions', JSON.stringify(options.gameVersions));
  }
  const qs = sp.toString();
  const url = `${MODRINTH_API_BASE}/project/${encodeURIComponent(idOrSlug)}/version${qs ? `?${qs}` : ''}`;
  const cached = getCached<ContentVersion[]>(url);
  if (cached) return cached;

  const raw = await fetchJsonWithRetry<RawVersion[]>(url, { signal: options?.signal });
  const versions = raw.map(mapRawVersion);
  setCached(url, versions, DETAIL_CACHE_TTL_MS);
  return versions;
}

export async function getModrinthVersionById(
  versionId: string,
  signal?: AbortSignal
): Promise<ContentVersion> {
  const url = `${MODRINTH_API_BASE}/version/${encodeURIComponent(versionId)}`;
  const cached = getCached<ContentVersion>(url);
  if (cached) return cached;

  const raw = await fetchJsonWithRetry<RawVersion>(url, { signal });
  const mapped = mapRawVersion(raw);
  setCached(url, mapped, DETAIL_CACHE_TTL_MS);
  return mapped;
}

export async function getModrinthCategories(signal?: AbortSignal): Promise<ModrinthTagCategory[]> {
  const url = `${MODRINTH_API_BASE}/tag/category`;
  const cached = getCached<ModrinthTagCategory[]>(url);
  if (cached) return cached;

  const raw = await fetchJsonWithRetry<Array<{ name: string; project_type: string; header: string }>>(url, { signal });
  const mapped: ModrinthTagCategory[] = raw.map((c) => ({
    name: c.name,
    projectType: c.project_type,
    header: c.header,
  }));
  setCached(url, mapped, TAG_CACHE_TTL_MS);
  return mapped;
}

export async function getModrinthGameVersions(signal?: AbortSignal): Promise<ModrinthTagGameVersion[]> {
  const url = `${MODRINTH_API_BASE}/tag/game_version`;
  const cached = getCached<ModrinthTagGameVersion[]>(url);
  if (cached) return cached;

  const raw = await fetchJsonWithRetry<
    Array<{ version: string; version_type: 'release' | 'snapshot' | 'alpha' | 'beta'; date: string; major: boolean }>
  >(url, { signal });
  const mapped: ModrinthTagGameVersion[] = raw.map((v) => ({
    version: v.version,
    versionType: v.version_type,
    date: v.date,
    major: v.major,
  }));
  setCached(url, mapped, TAG_CACHE_TTL_MS);
  return mapped;
}

export function formatDownloads(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function formatRelativeDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return `${Math.floor(diffMo / 12)}y ago`;
}
