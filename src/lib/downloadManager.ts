import { isTrustedContentUrl } from './compatibilityEngine';
import type { DownloadTask, MrpackManifest } from '../types/content';

export interface ActiveDownloadController {
  abortController: AbortController;
  chunks: Uint8Array[];
  receivedBytes: number;
  paused: boolean;
}

const controllers = new Map<string, ActiveDownloadController>();
const verifiedBlobs = new Map<string, Blob>();

export function getVerifiedBlob(taskId: string): Blob | undefined {
  return verifiedBlobs.get(taskId);
}

export function clearVerifiedBlob(taskId: string): void {
  verifiedBlobs.delete(taskId);
}

export function triggerBrowserSave(blob: Blob, filename: string): void {
  const safeName = filename.replace(/[\\/:*?"<>|]/g, '_');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function computeHashes(bytes: Uint8Array): Promise<{ sha1: string; sha512: string }> {
  const view = new Uint8Array(bytes);
  const [sha1Buf, sha512Buf] = await Promise.all([
    crypto.subtle.digest('SHA-1', view),
    crypto.subtle.digest('SHA-512', view),
  ]);
  return {
    sha1: bufferToHex(sha1Buf),
    sha512: bufferToHex(sha512Buf),
  };
}

function mergeChunks(chunks: Uint8Array[], totalLen: number): Uint8Array {
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

export interface RunDownloadCallbacks {
  onUpdate: (patch: Partial<DownloadTask>) => void;
  onVerifiedComplete: (blob: Blob, sha1: string, sha512: string) => void;
}

export async function runRealDownload(
  task: DownloadTask,
  callbacks: RunDownloadCallbacks,
  resumeFromExisting = false
): Promise<void> {
  if (!isTrustedContentUrl(task.url)) {
    callbacks.onUpdate({
      status: 'failed',
      error: `Blocked untrusted download URL: ${task.url}`,
      speedBytesPerSec: 0,
    });
    return;
  }

  let ctrl = controllers.get(task.id);
  if (!ctrl || !resumeFromExisting) {
    ctrl = {
      abortController: new AbortController(),
      chunks: [],
      receivedBytes: 0,
      paused: false,
    };
    controllers.set(task.id, ctrl);
  } else {
    ctrl.abortController = new AbortController();
    ctrl.paused = false;
  }

  const headers: Record<string, string> = {};
  if (resumeFromExisting && ctrl.receivedBytes > 0) {
    headers.Range = `bytes=${ctrl.receivedBytes}-`;
  }

  callbacks.onUpdate({
    status: 'downloading',
    error: undefined,
    attempts: task.attempts + 1,
  });

  try {
    const response = await fetch(task.url, {
      method: 'GET',
      headers,
      signal: ctrl.abortController.signal,
    });

    if (!response.ok && response.status !== 206) {
      throw new Error(`CDN returned HTTP ${response.status} (${response.statusText || 'Error'})`);
    }

    const acceptRanges = (response.headers.get('accept-ranges') ?? '').toLowerCase();
    const supportsResume = acceptRanges.includes('bytes') || response.status === 206;

    // If server ignored Range and sent 200, restart cleanly from 0
    if (resumeFromExisting && response.status === 200) {
      ctrl.chunks = [];
      ctrl.receivedBytes = 0;
    }

    const contentLengthHeader = response.headers.get('content-length');
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    const totalBytes =
      response.status === 206 && contentLength > 0
        ? ctrl.receivedBytes + contentLength
        : contentLength || task.totalBytes;

    callbacks.onUpdate({
      supportsResume,
      totalBytes,
    });

    if (!response.body) {
      throw new Error('Response stream body is unavailable in this browser.');
    }

    const reader = response.body.getReader();
    let sampleTime = performance.now();
    let sampleBytes = ctrl.receivedBytes;
    let currentSpeed = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        ctrl.chunks.push(value);
        ctrl.receivedBytes += value.byteLength;

        const now = performance.now();
        const elapsedSec = (now - sampleTime) / 1000;
        if (elapsedSec >= 0.25) {
          currentSpeed = (ctrl.receivedBytes - sampleBytes) / elapsedSec;
          sampleTime = now;
          sampleBytes = ctrl.receivedBytes;
          callbacks.onUpdate({
            receivedBytes: ctrl.receivedBytes,
            speedBytesPerSec: Math.max(0, currentSpeed),
            totalBytes: Math.max(totalBytes, ctrl.receivedBytes),
          });
        }
      }
    }

    // Stream completed — verify integrity BEFORE marking installed/complete
    callbacks.onUpdate({
      status: 'verifying',
      receivedBytes: ctrl.receivedBytes,
      totalBytes: Math.max(totalBytes, ctrl.receivedBytes),
      speedBytesPerSec: 0,
    });

    const merged = mergeChunks(ctrl.chunks, ctrl.receivedBytes);
    const { sha1, sha512 } = await computeHashes(merged);

    if (task.expectedSha512 && sha512.toLowerCase() !== task.expectedSha512.toLowerCase()) {
      controllers.delete(task.id);
      callbacks.onUpdate({
        status: 'failed',
        actualSha1: sha1,
        actualSha512: sha512,
        hashVerified: false,
        error: `SHA-512 mismatch! Expected ${task.expectedSha512.slice(0, 12)}…, got ${sha512.slice(0, 12)}…. File rejected.`,
      });
      return;
    }

    if (task.expectedSha1 && sha1.toLowerCase() !== task.expectedSha1.toLowerCase()) {
      controllers.delete(task.id);
      callbacks.onUpdate({
        status: 'failed',
        actualSha1: sha1,
        actualSha512: sha512,
        hashVerified: false,
        error: `SHA-1 mismatch! Expected ${task.expectedSha1.slice(0, 12)}…, got ${sha1.slice(0, 12)}…. File rejected.`,
      });
      return;
    }

    const blob = new Blob([new Uint8Array(merged)], { type: 'application/octet-stream' });
    verifiedBlobs.set(task.id, blob);
    controllers.delete(task.id);

    callbacks.onUpdate({
      status: 'verified',
      actualSha1: sha1,
      actualSha512: sha512,
      hashVerified: true,
      speedBytesPerSec: 0,
      completedAt: Date.now(),
    });
    callbacks.onVerifiedComplete(blob, sha1, sha512);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (ctrl.paused) {
        callbacks.onUpdate({
          status: 'paused',
          speedBytesPerSec: 0,
          receivedBytes: ctrl.receivedBytes,
        });
      } else {
        controllers.delete(task.id);
        callbacks.onUpdate({
          status: 'cancelled',
          speedBytesPerSec: 0,
        });
      }
      return;
    }
    controllers.delete(task.id);
    callbacks.onUpdate({
      status: 'failed',
      speedBytesPerSec: 0,
      error: err instanceof Error ? err.message : 'Download failed',
    });
  }
}

export function pauseDownload(taskId: string): boolean {
  const ctrl = controllers.get(taskId);
  if (!ctrl) return false;
  ctrl.paused = true;
  ctrl.abortController.abort();
  return true;
}

export function cancelDownload(taskId: string): void {
  const ctrl = controllers.get(taskId);
  if (!ctrl) return;
  ctrl.paused = false;
  ctrl.abortController.abort();
  controllers.delete(taskId);
}

/**
 * Lightweight client-side parser for Modrinth `.mrpack` archives.
 * Extracts `modrinth.index.json` using browser `DecompressionStream('deflate-raw')`
 * without modifying the archive or writing anything to disk.
 */
export async function inspectMrpackFile(file: Blob): Promise<MrpackManifest> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const searchStart = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .mrpack archive: missing ZIP end-of-central-directory record.');
  }

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const cdEntries = view.getUint16(eocdOffset + 10, true);
  const decoder = new TextDecoder('utf-8');

  let pos = cdOffset;
  let hasTraversalPaths = false;
  let indexEntry: { localOffset: number; method: number; compSize: number } | null = null;

  for (let i = 0; i < cdEntries; i++) {
    if (pos + 46 > buf.length || view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(buf.subarray(pos + 46, pos + 46 + nameLen)).replace(/\\/g, '/');
    if (name.startsWith('/') || name.includes('../') || name === '..') {
      hasTraversalPaths = true;
    }
    if (name === 'modrinth.index.json') {
      indexEntry = { localOffset, method, compSize };
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }

  if (!indexEntry) {
    throw new Error('Archive does not contain modrinth.index.json.');
  }

  const lfh = indexEntry.localOffset;
  if (lfh + 30 > buf.length || view.getUint32(lfh, true) !== 0x04034b50) {
    throw new Error('Corrupt local file header for modrinth.index.json.');
  }
  const lfhNameLen = view.getUint16(lfh + 26, true);
  const lfhExtraLen = view.getUint16(lfh + 28, true);
  const dataStart = lfh + 30 + lfhNameLen + lfhExtraLen;
  const compressed = buf.subarray(dataStart, dataStart + indexEntry.compSize);

  let jsonText: string;
  if (indexEntry.method === 0) {
    jsonText = decoder.decode(compressed);
  } else if (indexEntry.method === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser does not support DecompressionStream deflate-raw for .mrpack parsing.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([new Uint8Array(compressed)]).stream().pipeThrough(ds);
    jsonText = await new Response(stream).text();
  } else {
    throw new Error(`Unsupported ZIP compression method (${indexEntry.method}) for modrinth.index.json.`);
  }

  const parsed = JSON.parse(jsonText) as {
    formatVersion: number;
    game: string;
    versionId: string;
    name: string;
    summary?: string;
    dependencies?: Record<string, string>;
    files?: Array<{
      path: string;
      hashes: { sha1?: string; sha512?: string };
      env?: { client?: string; server?: string };
      downloads: string[];
      fileSize: number;
    }>;
  };

  const files = parsed.files ?? [];
  let trustedUrlsCount = 0;
  const untrustedUrls: string[] = [];

  for (const f of files) {
    const normalizedPath = f.path.replace(/\\/g, '/');
    if (normalizedPath.startsWith('/') || normalizedPath.includes('../')) {
      hasTraversalPaths = true;
    }
    for (const u of f.downloads ?? []) {
      if (isTrustedContentUrl(u)) {
        trustedUrlsCount++;
      } else {
        untrustedUrls.push(u);
      }
    }
  }

  return {
    formatVersion: parsed.formatVersion,
    game: parsed.game,
    versionId: parsed.versionId,
    name: parsed.name,
    summary: parsed.summary,
    dependencies: parsed.dependencies ?? {},
    files,
    trustedUrlsCount,
    untrustedUrls,
    hasTraversalPaths,
  };
}
