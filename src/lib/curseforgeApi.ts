import type {
  ContentProjectType,
  ContentSearchHit,
  ContentSearchResult,
  ContentSortIndex,
  CurseForgeProxyStatus,
} from '../types/content';

/**
 * CurseForge API v1 client adapter for Nexora Launcher.
 *
 * SECURITY RULE:
 * CurseForge requires an `x-api-key` header. NEVER embed a CurseForge API key
 * in client-side JS bundles or public Android APKs. All CurseForge requests
 * MUST route through a backend proxy holding `CURSEFORGE_API_KEY` securely.
 *
 * Configure `VITE_CURSEFORGE_PROXY_URL` (e.g. https://api.nexora.example/api/curseforge)
 * using the template in `public/downloads/curseforge-proxy.example.ts`.
 */
export function getCurseForgeProxyBase(): string {
  const envUrl = import.meta.env.VITE_CURSEFORGE_PROXY_URL as string | undefined;
  return (envUrl?.trim() || '/api/curseforge').replace(/\/+$/, '');
}

const MINECRAFT_GAME_ID = 432;

const PROJECT_TYPE_TO_CLASS_ID: Record<ContentProjectType, number> = {
  mod: 6,
  resourcepack: 12,
  shader: 6552,
  modpack: 4471,
};

const SORT_TO_CF_FIELD: Record<ContentSortIndex, number> = {
  relevance: 1, // Featured
  downloads: 6, // TotalDownloads
  follows: 2, // Popularity
  newest: 11, // ReleasedDate
  updated: 3, // LastUpdated
};

export async function checkCurseForgeProxyStatus(signal?: AbortSignal): Promise<CurseForgeProxyStatus> {
  const proxyBase = getCurseForgeProxyBase();
  try {
    const res = await fetch(`${proxyBase}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        state: 'unconfigured',
        proxyBase,
        message:
          'CurseForge backend proxy is not deployed in this SPA environment. No API key is embedded client-side. Deploy curseforge-proxy.example.ts with CURSEFORGE_API_KEY to activate.',
      };
    }
    const body = (await res.json()) as { ok?: boolean; configured?: boolean; error?: string };
    if (!res.ok || !body.configured) {
      return {
        state: 'unconfigured',
        proxyBase,
        message: body.error ?? 'Backend proxy reached, but CURSEFORGE_API_KEY is not configured on the server.',
      };
    }
    return {
      state: 'ready',
      proxyBase,
      message: 'Connected to CurseForge API v1 via secure backend proxy.',
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return {
      state: 'unconfigured',
      proxyBase,
      message:
        'CurseForge backend proxy endpoint is unreachable. Set VITE_CURSEFORGE_PROXY_URL to your secure server proxy.',
    };
  }
}

interface CfMod {
  id: number;
  slug: string;
  classId?: number;
  name: string;
  summary: string;
  downloadCount: number;
  thumbsUpCount?: number;
  dateCreated: string;
  dateModified: string;
  logo?: { thumbnailUrl?: string; url?: string };
  authors?: Array<{ name: string }>;
  categories?: Array<{ name: string; slug: string }>;
  latestFilesIndexes?: Array<{ gameVersion: string; modLoader?: number; filename?: string }>;
  links?: { websiteUrl?: string };
}

function classIdToType(classId?: number): ContentProjectType {
  if (classId === 12) return 'resourcepack';
  if (classId === 6552) return 'shader';
  if (classId === 4471) return 'modpack';
  return 'mod';
}

export async function searchCurseForge(params: {
  query?: string;
  projectType?: ContentProjectType | 'all';
  mcVersion?: string;
  index?: ContentSortIndex;
  offset?: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<ContentSearchResult> {
  const proxyBase = getCurseForgeProxyBase();
  const sp = new URLSearchParams();
  sp.set('gameId', String(MINECRAFT_GAME_ID));
  if (params.projectType && params.projectType !== 'all') {
    sp.set('classId', String(PROJECT_TYPE_TO_CLASS_ID[params.projectType]));
  }
  if (params.query?.trim()) sp.set('searchFilter', params.query.trim());
  if (params.mcVersion && params.mcVersion !== 'all') sp.set('gameVersion', params.mcVersion);
  sp.set('sortField', String(SORT_TO_CF_FIELD[params.index ?? 'downloads']));
  sp.set('sortOrder', 'desc');
  sp.set('index', String(Math.max(0, params.offset ?? 0)));
  sp.set('pageSize', String(Math.min(Math.max(params.limit ?? 20, 1), 50)));

  const res = await fetch(`${proxyBase}/v1/mods/search?${sp.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: params.signal,
  });

  if (!res.ok) {
    throw new Error(
      res.status === 404 || res.status === 503
        ? 'CurseForge backend proxy is not configured (missing server-side CURSEFORGE_API_KEY).'
        : `CurseForge proxy HTTP ${res.status}`
    );
  }

  const ct = res.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) {
    throw new Error('CurseForge proxy endpoint did not return JSON (proxy not deployed).');
  }

  const json = (await res.json()) as {
    data: CfMod[];
    pagination?: { index: number; pageSize: number; totalCount: number };
  };

  const hits: ContentSearchHit[] = (json.data ?? []).map((m) => ({
    provider: 'curseforge',
    projectId: String(m.id),
    slug: m.slug,
    projectType: classIdToType(m.classId),
    title: m.name,
    description: m.summary ?? '',
    author: m.authors?.map((a) => a.name).join(', ') || 'Unknown',
    iconUrl: m.logo?.thumbnailUrl || m.logo?.url || null,
    featuredGallery: null,
    categories: (m.categories ?? []).map((c) => c.slug),
    displayCategories: (m.categories ?? []).map((c) => c.name),
    gameVersions: Array.from(new Set((m.latestFilesIndexes ?? []).map((i) => i.gameVersion).filter(Boolean))),
    loaders: [],
    downloads: m.downloadCount ?? 0,
    follows: m.thumbsUpCount ?? 0,
    dateCreated: m.dateCreated,
    dateModified: m.dateModified,
    latestVersion: m.latestFilesIndexes?.[0]?.filename ?? null,
    license: 'CurseForge Distribution',
    clientSide: 'unknown',
    serverSide: 'unknown',
    projectUrl: m.links?.websiteUrl ?? `https://www.curseforge.com/minecraft/mc-mods/${m.slug}`,
  }));

  return {
    provider: 'curseforge',
    hits,
    offset: json.pagination?.index ?? 0,
    limit: json.pagination?.pageSize ?? 20,
    totalHits: json.pagination?.totalCount ?? hits.length,
    cached: false,
    fetchedAt: Date.now(),
  };
}
