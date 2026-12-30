import type {
  AvailableRuntimeInfo,
  ComponentDownloadState,
  ModLoaderProviderId,
  ModLoaderVersionEntry,
  MojangManifestCacheRecord,
  MojangVersionDetails,
  MojangVersionManifest,
  VerifiedVersionDetailsResult,
} from '../types/versions';

export const MOJANG_MANIFEST_V2_URL =
  'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

export const OFFICIAL_MODLOADER_ENDPOINTS = {
  fabric: 'https://meta.fabricmc.net/v2',
  quilt: 'https://meta.quiltmc.org/v3',
  forge: 'https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json',
  neoforge: 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml',
} as const;

export const TRUSTED_MINECRAFT_HOSTS = [
  'piston-meta.mojang.com',
  'piston-data.mojang.com',
  'launchermeta.mojang.com',
  'launcher.mojang.com',
  'resources.download.minecraft.net',
  'libraries.minecraft.net',
  'meta.fabricmc.net',
  'maven.fabricmc.net',
  'meta.quiltmc.org',
  'maven.quiltmc.org',
  'files.minecraftforge.net',
  'maven.minecraftforge.net',
  'maven.neoforged.net',
] as const;

/**
 * Bundled/supported Java runtimes based on upstream ZalithLauncher2Plus audit.
 * Note: arm64-v8a / armeabi-v7a availability reflects actual audited runtime packages.
 */
export const NEXORA_JAVA_RUNTIMES: AvailableRuntimeInfo[] = [
  {
    majorVersion: 8,
    label: 'JRE 8 (Legacy MC <= 1.16.5)',
    arm64Available: true,
    armv7Available: true,
    note: 'Required for Minecraft 1.16.5 and older releases/betas/alphas.',
  },
  {
    majorVersion: 17,
    label: 'JRE 17 (MC 1.17 – 1.20.4)',
    arm64Available: true,
    armv7Available: true,
    note: 'Bundled target for Minecraft 1.17 through 1.20.4.',
  },
  {
    majorVersion: 21,
    label: 'JRE 21 (MC 1.20.5 – 1.21.x)',
    arm64Available: true,
    armv7Available: true,
    note: 'Modern LTS runtime required for 1.20.5+ and 1.21.x.',
  },
  {
    majorVersion: 25,
    label: 'JRE 25 (Latest MC 26.x+)',
    arm64Available: true,
    armv7Available: false,
    note: 'Required by latest Mojang manifest releases (java-runtime-epsilon). Verify ARMv7 32-bit build availability before launch.',
  },
];

const MANIFEST_CACHE_KEY = 'nexora_mojang_manifest_v2_cache';

export function isTrustedMinecraftUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
    return TRUSTED_MINECRAFT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function sha1Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  return bufferToHex(digest);
}

export function loadCachedManifest(): MojangManifestCacheRecord | null {
  try {
    const raw = localStorage.getItem(MANIFEST_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MojangManifestCacheRecord;
    if (!parsed?.manifest?.versions || !Array.isArray(parsed.manifest.versions)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedManifest(manifest: MojangVersionManifest): MojangManifestCacheRecord {
  const rec: MojangManifestCacheRecord = {
    manifest,
    fetchedAt: Date.now(),
    sourceUrl: MOJANG_MANIFEST_V2_URL,
  };
  try {
    localStorage.setItem(MANIFEST_CACHE_KEY, JSON.stringify(rec));
  } catch {
    // ignore storage quota errors on mobile browsers
  }
  return rec;
}

export async function fetchOfficialManifest(
  options?: { forceRefresh?: boolean; signal?: AbortSignal }
): Promise<{ record: MojangManifestCacheRecord; fromCache: boolean; offlineFallback: boolean }> {
  const cached = loadCachedManifest();
  if (!options?.forceRefresh && cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
    return { record: cached, fromCache: true, offlineFallback: false };
  }

  try {
    const res = await fetch(MOJANG_MANIFEST_V2_URL, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: options?.signal,
    });
    if (!res.ok) {
      throw new Error(`Mojang manifest returned HTTP ${res.status}`);
    }
    const manifest = (await res.json()) as MojangVersionManifest;
    if (!manifest?.latest?.release || !Array.isArray(manifest.versions)) {
      throw new Error('Malformed Mojang version_manifest_v2.json response.');
    }
    const saved = saveCachedManifest(manifest);
    return { record: saved, fromCache: false, offlineFallback: false };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    if (cached) {
      return { record: cached, fromCache: true, offlineFallback: true };
    }
    throw err instanceof Error ? err : new Error('Failed to fetch official Mojang manifest.');
  }
}

export async function fetchAndVerifyVersionDetails(
  metadataUrl: string,
  expectedSha1: string,
  signal?: AbortSignal
): Promise<VerifiedVersionDetailsResult> {
  if (!isTrustedMinecraftUrl(metadataUrl)) {
    throw new Error(`Blocked untrusted metadata URL: ${metadataUrl}`);
  }
  const res = await fetch(metadataUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Version metadata returned HTTP ${res.status}`);
  }
  const rawText = await res.text();
  const computedSha1 = await sha1Hex(rawText);
  const details = JSON.parse(rawText) as MojangVersionDetails;

  return {
    details,
    rawText,
    computedSha1,
    expectedSha1,
    sha1Verified: computedSha1.toLowerCase() === expectedSha1.toLowerCase(),
    metadataUrl,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const safe = filename.replace(/[\\/:*?"<>|]/g, '_');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safe;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Streams a real official Mojang artifact, computes SHA-1 via Web Crypto,
 * and rejects the download if the SHA-1 does not match the official manifest.
 */
export async function streamAndVerifyArtifact(
  state: ComponentDownloadState,
  signal: AbortSignal,
  onProgress: (patch: Partial<ComponentDownloadState>) => void
): Promise<{ blob: Blob; sha1: string } | null> {
  if (!isTrustedMinecraftUrl(state.url)) {
    onProgress({ status: 'failed', error: `Blocked untrusted URL: ${state.url}` });
    return null;
  }

  onProgress({ status: 'downloading', error: undefined, receivedBytes: 0, speedBytesPerSec: 0 });

  try {
    const res = await fetch(state.url, { method: 'GET', signal });
    if (!res.ok) {
      throw new Error(`Official host returned HTTP ${res.status}`);
    }
    const total = Number(res.headers.get('content-length')) || state.totalBytes;
    if (!res.body) {
      throw new Error('ReadableStream not supported by browser.');
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    let sampleTime = performance.now();
    let sampleBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        const now = performance.now();
        const elapsed = (now - sampleTime) / 1000;
        if (elapsed >= 0.2) {
          const speed = (received - sampleBytes) / elapsed;
          sampleTime = now;
          sampleBytes = received;
          onProgress({
            receivedBytes: received,
            totalBytes: Math.max(total, received),
            speedBytesPerSec: Math.max(0, speed),
          });
        }
      }
    }

    onProgress({
      status: 'verifying',
      receivedBytes: received,
      totalBytes: Math.max(total, received),
      speedBytesPerSec: 0,
    });

    const merged = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }

    const computedSha1 = await sha1Hex(merged);
    if (state.expectedSha1 && computedSha1.toLowerCase() !== state.expectedSha1.toLowerCase()) {
      onProgress({
        status: 'failed',
        verified: false,
        computedSha1,
        error: `SHA-1 mismatch! Expected ${state.expectedSha1.slice(0, 12)}…, got ${computedSha1.slice(0, 12)}…`,
      });
      return null;
    }

    const blob = new Blob([merged], { type: 'application/octet-stream' });
    onProgress({
      status: 'installed',
      verified: true,
      computedSha1,
      receivedBytes: received,
      totalBytes: Math.max(total, received),
      speedBytesPerSec: 0,
    });
    return { blob, sha1: computedSha1 };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      onProgress({ status: 'cancelled', speedBytesPerSec: 0 });
      return null;
    }
    onProgress({
      status: 'failed',
      speedBytesPerSec: 0,
      error: err instanceof Error ? err.message : 'Download failed',
    });
    return null;
  }
}

/**
 * Fetches official Fabric or Quilt loader versions directly from their CORS-enabled Meta APIs.
 * Forge & NeoForge endpoints do not send browser CORS headers (handled natively in Kotlin via OkHttp).
 */
export async function fetchFabricLoaderVersionsForMc(
  mcVersion: string,
  signal?: AbortSignal
): Promise<ModLoaderVersionEntry[]> {
  const url = `${OFFICIAL_MODLOADER_ENDPOINTS.fabric}/versions/loader/${encodeURIComponent(mcVersion)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Fabric Meta API HTTP ${res.status}`);
  const data = (await res.json()) as Array<{
    loader?: { version?: string; stable?: boolean };
  }>;
  let recommendedAssigned = false;
  return data
    .filter((item) => Boolean(item.loader?.version))
    .map((item) => {
      const stable = Boolean(item.loader?.stable);
      const recommended = stable && !recommendedAssigned;
      if (recommended) recommendedAssigned = true;
      return {
        loader: 'fabric' as ModLoaderProviderId,
        loaderVersion: item.loader!.version!,
        mcVersion,
        stable,
        recommended,
        source: OFFICIAL_MODLOADER_ENDPOINTS.fabric,
      };
    });
}

export async function fetchQuiltLoaderVersionsForMc(
  mcVersion: string,
  signal?: AbortSignal
): Promise<ModLoaderVersionEntry[]> {
  const url = `${OFFICIAL_MODLOADER_ENDPOINTS.quilt}/versions/loader/${encodeURIComponent(mcVersion)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Quilt Meta API HTTP ${res.status}`);
  const data = (await res.json()) as Array<{
    loader?: { version?: string };
  }>;
  return data
    .filter((item) => Boolean(item.loader?.version))
    .map((item, idx) => {
      const ver = item.loader!.version!;
      const stable = !ver.includes('beta') && !ver.includes('pre');
      return {
        loader: 'quilt' as ModLoaderProviderId,
        loaderVersion: ver,
        mcVersion,
        stable,
        recommended: idx === 0,
        source: OFFICIAL_MODLOADER_ENDPOINTS.quilt,
      };
    });
}
