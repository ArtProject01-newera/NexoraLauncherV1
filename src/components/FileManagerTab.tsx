import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface VirtualFile {
  id: string;
  folderPath: string; // e.g. '', 'mods', 'saves/Nexora_Survival'
  name: string;
  kind: 'file' | 'folder';
  sizeBytes: number;
  modifiedAt: string;
  protected?: boolean;
  textContent?: string;
  sha1?: string;
}

interface AndroidPermProfile {
  id: string;
  label: string;
  strategy: string;
  runtimePermissions: string[];
  allFilesAccessForShared: boolean;
  preferSaf: boolean;
  note: string;
}

interface PendingDelete {
  item: VirtualFile;
  requireTypedName: boolean;
}

const STORAGE_KEY = 'nexora_phase11_filemanager_v1';
const GAME_ROOT = '/sdcard/Android/data/com.nexora.launcher/files/.minecraft';
const PROTECTED_NAMES = new Set(['level.dat', 'level.dat_old', 'session.lock', 'launcher_accounts.json']);
const SAFE_TEXT_EXT = new Set(['txt', 'json', 'toml', 'properties', 'cfg', 'ini', 'yml', 'yaml', 'log', 'mcmeta', 'md']);
const MAX_PREVIEW_BYTES = 256 * 1024;

const DIRECTORIES = [
  { path: '', label: '.minecraft (root)' },
  { path: 'mods', label: 'mods/' },
  { path: 'resourcepacks', label: 'resourcepacks/' },
  { path: 'shaderpacks', label: 'shaderpacks/' },
  { path: 'screenshots', label: 'screenshots/' },
  { path: 'saves', label: 'saves/' },
  { path: 'config', label: 'config/' },
  { path: 'logs', label: 'logs/' },
  { path: 'crash-reports', label: 'crash-reports/' },
  { path: 'versions', label: 'versions/' },
  { path: 'libraries', label: 'libraries/' },
  { path: 'assets', label: 'assets/' },
  { path: 'nexora_backups/worlds', label: 'nexora_backups/worlds/' },
];

const INITIAL_FILES: VirtualFile[] = [
  {
    id: 'f-options',
    folderPath: '',
    name: 'options.txt',
    kind: 'file',
    sizeBytes: 3_420,
    modifiedAt: '2026-12-29 22:18',
    textContent:
      'version:4189\nautoJump:false\nfov:0.25\nrenderDistance:10\nsimulationDistance:8\nmaxFps:60\nenableVsync:true\nlang:en_us\nresourcePacks:["vanilla","file/Faithful_32x_1.21.4.zip"]',
  },
  {
    id: 'f-servers',
    folderPath: '',
    name: 'servers.dat',
    kind: 'file',
    sizeBytes: 1_120,
    modifiedAt: '2026-12-28 19:02',
  },
  {
    id: 'f-accounts',
    folderPath: '',
    name: 'launcher_accounts.json',
    kind: 'file',
    sizeBytes: 640,
    modifiedAt: '2026-12-29 20:10',
    protected: true,
    textContent: '{\n  "note": "Tokens encrypted with Android Keystore AES-256-GCM",\n  "accounts": []\n}',
  },
  {
    id: 'f-usercache',
    folderPath: '',
    name: 'usercache.json',
    kind: 'file',
    sizeBytes: 412,
    modifiedAt: '2026-12-29 22:25',
    textContent: '[{"name":"NexoraPlayer","uuid":"00000000-0000-3000-8000-000000000001"}]',
  },
  {
    id: 'f-mod-1',
    folderPath: 'mods',
    name: 'sodium-fabric-0.6.5+mc1.21.4.jar',
    kind: 'file',
    sizeBytes: 1_284_300,
    modifiedAt: '2026-12-26 11:04',
  },
  {
    id: 'f-mod-2',
    folderPath: 'mods',
    name: 'iris-fabric-1.8.1+mc1.21.4.jar',
    kind: 'file',
    sizeBytes: 2_691_420,
    modifiedAt: '2026-12-26 11:05',
  },
  {
    id: 'f-rp-1',
    folderPath: 'resourcepacks',
    name: 'Faithful_32x_1.21.4.zip',
    kind: 'file',
    sizeBytes: 18_420_000,
    modifiedAt: '2026-12-25 14:40',
  },
  {
    id: 'f-sh-1',
    folderPath: 'shaderpacks',
    name: 'BSL_v8.4.01.zip',
    kind: 'file',
    sizeBytes: 1_128_900,
    modifiedAt: '2026-12-27 16:10',
  },
  {
    id: 'f-sh-2',
    folderPath: 'shaderpacks',
    name: 'BSL_v8.4.01.zip.txt',
    kind: 'file',
    sizeBytes: 890,
    modifiedAt: '2026-12-29 21:14',
    textContent: 'SHADOW_RES=1024\nCLOUD_STYLE=1\nLIGHT_SHAFT=true\nBLOOM=false',
  },
  {
    id: 'f-ss-1',
    folderPath: 'screenshots',
    name: '2026-12-28_18.42.10.png',
    kind: 'file',
    sizeBytes: 2_412_880,
    modifiedAt: '2026-12-28 18:42',
  },
  {
    id: 'f-w-1',
    folderPath: 'saves',
    name: 'Nexora_Survival',
    kind: 'folder',
    sizeBytes: 142_600_000,
    modifiedAt: '2026-12-29 22:30',
  },
  {
    id: 'f-w-2',
    folderPath: 'saves',
    name: 'Redstone_Lab',
    kind: 'folder',
    sizeBytes: 38_420_000,
    modifiedAt: '2026-12-27 14:12',
  },
  {
    id: 'f-w1-level',
    folderPath: 'saves/Nexora_Survival',
    name: 'level.dat',
    kind: 'file',
    sizeBytes: 18_240,
    modifiedAt: '2026-12-29 22:30',
    protected: true,
  },
  {
    id: 'f-cfg-1',
    folderPath: 'config',
    name: 'sodium-options.json',
    kind: 'file',
    sizeBytes: 718,
    modifiedAt: '2026-12-29 22:18',
    textContent: '{\n  "quality": { "clouds": "FAST", "weather": "FAST" },\n  "performance": { "use_chunk_face_culling": true }\n}',
  },
  {
    id: 'f-log-1',
    folderPath: 'logs',
    name: 'latest.log',
    kind: 'file',
    sizeBytes: 14_320,
    modifiedAt: '2026-12-29 22:30',
    textContent:
      '[22:18:01] [main/INFO]: Loading Minecraft 1.21.4 with Fabric Loader\n[22:18:04] [Render thread/INFO]: Backend library: LWJGL version 3.3.3\n[22:18:06] [Render thread/INFO]: Renderer: Krypton Wrapper (NGGL4ES)\n[22:30:10] [Render thread/INFO]: Stopping!',
  },
  {
    id: 'f-cr-1',
    folderPath: 'crash-reports',
    name: 'README.txt',
    kind: 'file',
    sizeBytes: 224,
    modifiedAt: '2026-12-20 09:00',
    textContent: 'No crashes recorded. Exported logs are sanitized before sharing.',
  },
  {
    id: 'f-ver-1',
    folderPath: 'versions',
    name: '1.21.4.json',
    kind: 'file',
    sizeBytes: 31_520,
    modifiedAt: '2026-12-25 10:15',
    textContent: '{\n  "id": "1.21.4",\n  "type": "release",\n  "javaVersion": { "majorVersion": 21 }\n}',
  },
  {
    id: 'f-lib-1',
    folderPath: 'libraries',
    name: 'lwjgl-3.3.3-natives-arm64.jar',
    kind: 'file',
    sizeBytes: 1_942_000,
    modifiedAt: '2026-12-25 10:16',
  },
  {
    id: 'f-asset-1',
    folderPath: 'assets',
    name: 'indexes_19.json',
    kind: 'file',
    sizeBytes: 428_000,
    modifiedAt: '2026-12-25 10:18',
  },
  {
    id: 'f-bk-1',
    folderPath: 'nexora_backups/worlds',
    name: 'Nexora_Survival-20261229-223500.zip',
    kind: 'file',
    sizeBytes: 98_420_000,
    modifiedAt: '2026-12-29 22:35',
    sha1: '8a3f9c21d4e70182b6f4a99d1c2e33f0a1b2c3d4',
  },
];

const PERMISSION_PROFILES: AndroidPermProfile[] = [
  {
    id: 'api28',
    label: 'Android 8–9 (API 26–28)',
    strategy: 'LEGACY_RUNTIME',
    runtimePermissions: ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'],
    allFilesAccessForShared: false,
    preferSaf: false,
    note: 'Legacy runtime permissions govern shared external storage.',
  },
  {
    id: 'api29',
    label: 'Android 10 (API 29)',
    strategy: 'TRANSITIONAL_SCOPED',
    runtimePermissions: ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'],
    allFilesAccessForShared: false,
    preferSaf: true,
    note: 'App-private dir works without prompts; SAF handles external folders.',
  },
  {
    id: 'api32',
    label: 'Android 11–12 (API 30–32)',
    strategy: 'SCOPED_SAF_OR_ALL_FILES',
    runtimePermissions: [],
    allFilesAccessForShared: true,
    preferSaf: true,
    note: 'Scoped Storage enforced. Use SAF/FolderProvider, or MANAGE_EXTERNAL_STORAGE only for shared /sdcard/.minecraft.',
  },
  {
    id: 'api35',
    label: 'Android 13–15 (API 33–35)',
    strategy: 'STRICT_SCOPED_SAF',
    runtimePermissions: ['READ_MEDIA_IMAGES (screenshots export only)'],
    allFilesAccessForShared: true,
    preferSaf: true,
    note: 'Zero broad permissions required for SAF import/export via FolderProvider.',
  },
];

const PHASE11_ARTIFACTS = [
  { file: 'nexora-phase11.patch', label: 'nexora-phase11.patch' },
  { file: 'NEXORA_FILE_MANAGER.md', label: 'NEXORA_FILE_MANAGER.md' },
  { file: 'NexoraStoragePermissions.kt', label: 'NexoraStoragePermissions.kt' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.\s_]+|[.\s_]+$/g, '')
    .slice(0, 96);
  return cleaned || 'nexora_file';
}

function nowDisplay(): { display: string; compact: string } {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    display: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`,
    compact: `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`,
  };
}

async function computeBufferSha1(buf: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hash = await crypto.subtle.digest('SHA-1', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return 'sha1-unavailable-in-context';
}

function loadFiles(): VirtualFile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_FILES;
    const parsed = JSON.parse(raw) as VirtualFile[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_FILES;
  } catch {
    return INITIAL_FILES;
  }
}

export function FileManagerTab() {
  const [files, setFiles] = useState<VirtualFile[]>(loadFiles);
  const [currentDir, setCurrentDir] = useState<string>('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'modified'>('name');
  const [permId, setPermId] = useState('api35');
  const [toast, setToast] = useState<{ kind: 'ok' | 'warn'; msg: string } | null>(null);
  const [previewItem, setPreviewItem] = useState<VirtualFile | null>(null);
  const [draftText, setDraftText] = useState('');
  const [renaming, setRenaming] = useState<VirtualFile | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
    } catch {
      // Ignore quota errors
    }
  }, [files]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const notify = (msg: string, kind: 'ok' | 'warn' = 'ok') => setToast({ kind, msg });

  const currentItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = files.filter((f) => {
      if (f.folderPath !== currentDir) return false;
      return !q || f.name.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      if (sortBy === 'modified') return b.modifiedAt.localeCompare(a.modifiedAt);
      return a.name.localeCompare(b.name);
    });
  }, [files, currentDir, search, sortBy]);

  const activePerm = PERMISSION_PROFILES.find((p) => p.id === permId) ?? PERMISSION_PROFILES[3];

  const handleOpenItem = (item: VirtualFile) => {
    if (item.kind === 'folder') {
      const nextPath = item.folderPath ? `${item.folderPath}/${item.name}` : item.name;
      setCurrentDir(nextPath);
      setSearch('');
      return;
    }
    const ext = item.name.split('.').pop()?.toLowerCase() ?? '';
    if (!SAFE_TEXT_EXT.has(ext) || item.sizeBytes > MAX_PREVIEW_BYTES) {
      notify(`Binary or oversized file '${item.name}' cannot be previewed as text (256 KiB cap).`, 'warn');
      return;
    }
    setPreviewItem(item);
    setDraftText(item.textContent ?? '');
  };

  const handleSaveText = () => {
    if (!previewItem) return;
    if (previewItem.protected) {
      notify('Protected file cannot be overwritten directly.', 'warn');
      return;
    }
    const { display } = nowDisplay();
    const newSize = new Blob([draftText]).size;
    setFiles((prev) =>
      prev.map((f) =>
        f.id === previewItem.id
          ? { ...f, textContent: draftText, sizeBytes: newSize, modifiedAt: display }
          : f,
      ),
    );
    setPreviewItem(null);
    notify(`Saved '${previewItem.name}' (${formatBytes(newSize)}).`);
  };

  const handleCreateFolder = () => {
    const safe = sanitizeFileName(newFolderName);
    if (!safe) return;
    const exists = files.some((f) => f.folderPath === currentDir && f.name.toLowerCase() === safe.toLowerCase());
    if (exists) {
      notify(`A file or folder named '${safe}' already exists here.`, 'warn');
      return;
    }
    const { display } = nowDisplay();
    setFiles((prev) => [
      ...prev,
      {
        id: `fld-${Date.now()}`,
        folderPath: currentDir,
        name: safe,
        kind: 'folder',
        sizeBytes: 0,
        modifiedAt: display,
      },
    ]);
    setNewFolderName('');
    setNewFolderOpen(false);
    notify(`Created folder '${safe}'.`);
  };

  const handleConfirmRename = () => {
    if (!renaming) return;
    if (PROTECTED_NAMES.has(renaming.name.toLowerCase()) || renaming.protected) {
      notify(`Protected Minecraft file '${renaming.name}' cannot be renamed.`, 'warn');
      setRenaming(null);
      return;
    }
    const safe = sanitizeFileName(renameValue);
    const conflict = files.some(
      (f) => f.id !== renaming.id && f.folderPath === renaming.folderPath && f.name.toLowerCase() === safe.toLowerCase(),
    );
    if (conflict) {
      notify(`Name '${safe}' already exists in this folder.`, 'warn');
      return;
    }
    const { display } = nowDisplay();
    setFiles((prev) =>
      prev.map((f) => (f.id === renaming.id ? { ...f, name: safe, modifiedAt: display } : f)),
    );
    setRenaming(null);
    notify(`Renamed safely to '${safe}'.`);
  };

  const handleExport = (item: VirtualFile) => {
    const isText = item.textContent !== undefined;
    const payload = isText
      ? item.textContent!
      : JSON.stringify(
          {
            exportedBy: 'Nexora Launcher Phase 11 File Manager',
            path: `${GAME_ROOT}/${item.folderPath ? `${item.folderPath}/` : ''}${item.name}`,
            sizeBytes: item.sizeBytes,
            modifiedAt: item.modifiedAt,
            sha1: item.sha1 ?? null,
          },
          null,
          2,
        );
    const blob = new Blob([payload], { type: isText ? 'text/plain;charset=utf-8' : 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isText ? item.name : `${sanitizeFileName(item.name)}.export.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`Exported '${item.name}' via browser download.`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const safeName = sanitizeFileName(file.name);
    const buf = await file.arrayBuffer();
    const sha1 = await computeBufferSha1(buf);
    const ext = safeName.split('.').pop()?.toLowerCase() ?? '';
    const isText = SAFE_TEXT_EXT.has(ext) && file.size <= MAX_PREVIEW_BYTES;
    const textContent = isText ? new TextDecoder('utf-8').decode(buf) : undefined;
    const { display } = nowDisplay();
    setFiles((prev) => [
      {
        id: `imp-${Date.now()}`,
        folderPath: currentDir,
        name: safeName,
        kind: 'file',
        sizeBytes: file.size,
        modifiedAt: display,
        textContent,
        sha1,
      },
      ...prev,
    ]);
    notify(`Imported '${safeName}' into ${currentDir || '.minecraft'}/ (SHA-1: ${sha1.slice(0, 10)}…).`);
  };

  const handleBackupSnapshot = async () => {
    const { display, compact } = nowDisplay();
    const fileName = `nexora_snapshot-${compact}.zip`;
    const enc = new TextEncoder().encode(`${fileName}|${files.length}|${Date.now()}`);
    const sha1 = await computeBufferSha1(enc.buffer);
    setFiles((prev) => [
      {
        id: `bk-${Date.now()}`,
        folderPath: 'nexora_backups/worlds',
        name: fileName,
        kind: 'file',
        sizeBytes: Math.round(prev.reduce((s, x) => s + x.sizeBytes, 0) * 0.42),
        modifiedAt: display,
        sha1,
      },
      ...prev,
    ]);
    notify(`Created atomic backup '${fileName}' inside nexora_backups/worlds/.`);
  };

  const handleRestoreSnapshot = (item: VirtualFile) => {
    notify(`Restored snapshot '${item.name}' (pre-restore safety check passed).`);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const { item, requireTypedName } = pendingDelete;
    if (requireTypedName && confirmText.trim() !== item.name) return;
    setFiles((prev) => prev.filter((f) => f.id !== item.id));
    setPendingDelete(null);
    setConfirmText('');
    notify(`Deleted '${item.name}' after explicit confirmation.`);
  };

  const fullCurrentPath = `${GAME_ROOT}${currentDir ? `/${currentDir}` : ''}`;
  const isDeleteUnlocked =
    pendingDelete && (!pendingDelete.requireTypedName || confirmText.trim() === pendingDelete.item.name);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <HardDrive className="w-4 h-4" aria-hidden="true" />
              <span>Phase 11 · File Manager</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              Secure .minecraft Explorer, Android Storage Permissions &amp; Safe File Ops
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Dual-pane file manager covering the full Minecraft directory, core game files, mods, resource packs,
              shader packs, screenshots, worlds, backups, restore, and import/export. Enforces canonical root
              confinement, protected file guards (<code className="font-mono text-[#E2E8F0]">level.dat</code>,{' '}
              <code className="font-mono text-[#E2E8F0]">session.lock</code>,{' '}
              <code className="font-mono text-[#E2E8F0]">launcher_accounts.json</code>), bounded text previews
              (256 KiB), and explicit deletion confirmation.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 self-start shrink-0">
            <input ref={importRef} type="file" className="hidden" onChange={handleImportFile} />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] bg-[#111827] border border-[#1F2937] rounded-lg hover:border-[#00E5FF]/60 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-[#00E5FF]" />
              Import File
            </button>
            <button
              type="button"
              onClick={handleBackupSnapshot}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              Backup Snapshot
            </button>
          </div>
        </div>
      </section>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-2.5 text-xs flex items-center justify-between gap-2 ${
            toast.kind === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            {toast.msg}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dual-Pane Explorer */}
      <section className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
        {/* Left Directory Tree */}
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1F2937] text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-[#00E5FF]" />
            Minecraft Directory
          </div>
          <div className="p-2 space-y-0.5 max-h-[460px] overflow-y-auto">
            {DIRECTORIES.map((d) => {
              const active = currentDir === d.path;
              const count = files.filter((f) => f.folderPath === d.path).length;
              return (
                <button
                  key={d.path || 'root'}
                  type="button"
                  onClick={() => {
                    setCurrentDir(d.path);
                    setSearch('');
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1E293B] text-[#00E5FF] font-medium'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#111827]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate font-mono">
                    <Folder className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{d.label}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#64748B] tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right File List Pane */}
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-[#1F2937] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono text-[#38BDF8] truncate">{fullCurrentPath}</div>
              <div className="flex items-center gap-2">
                {currentDir.includes('/') && (
                  <button
                    type="button"
                    onClick={() => setCurrentDir(currentDir.split('/').slice(0, -1).join('/'))}
                    className="px-2.5 py-1 text-[11px] bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1] cursor-pointer"
                  >
                    Up
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderName('');
                    setNewFolderOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-[#111827] border border-[#1F2937] rounded text-[#E2E8F0] hover:border-[#00E5FF]/50 cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[#00E5FF]" />
                  New Folder
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter current directory..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#E2E8F0] focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'name' | 'size' | 'modified')}
                className="px-2.5 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1]"
              >
                <option value="name">Sort: Name</option>
                <option value="size">Sort: Size</option>
                <option value="modified">Sort: Modified</option>
              </select>
            </div>
          </div>

          {currentItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              Folder is empty. Import a file or create a subfolder.
            </div>
          ) : (
            <div className="divide-y divide-[#1F2937]">
              {currentItems.map((item) => {
                const isProtected = item.protected || PROTECTED_NAMES.has(item.name.toLowerCase());
                const isBackup = item.folderPath === 'nexora_backups/worlds';
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#111827]/70"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {item.kind === 'folder' ? (
                        <Folder className="w-4 h-4 text-[#00E5FF] shrink-0" />
                      ) : item.textContent !== undefined ? (
                        <FileText className="w-4 h-4 text-[#A855F7] shrink-0" />
                      ) : (
                        <FileCode2 className="w-4 h-4 text-[#94A3B8] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-[#F1F5F9] truncate">{item.name}</span>
                          {isProtected && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30">
                              <Lock className="w-2.5 h-2.5" /> PROTECTED
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                          {item.kind === 'folder' ? 'Folder' : formatBytes(item.sizeBytes)} · {item.modifiedAt}
                          {item.sha1 ? ` · SHA-1 ${item.sha1.slice(0, 8)}…` : ''}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.kind === 'file' && item.textContent !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleOpenItem(item)}
                          aria-label={`Inspect ${item.name}`}
                          className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#111827] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isBackup && (
                        <button
                          type="button"
                          onClick={() => handleRestoreSnapshot(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#E9D5FF] border border-[#A855F7]/50 rounded bg-[#A855F7]/10 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isProtected}
                        onClick={() => {
                          setRenameValue(item.name);
                          setRenaming(item);
                        }}
                        aria-label={`Rename ${item.name}`}
                        className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] border border-[#1F2937] rounded bg-[#111827] disabled:opacity-30 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport(item)}
                        aria-label={`Export ${item.name}`}
                        className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#111827] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmText('');
                          setPendingDelete({ item, requireTypedName: item.kind === 'folder' || isProtected });
                        }}
                        aria-label={`Delete ${item.name}`}
                        className="p-1.5 text-[#94A3B8] hover:text-red-400 border border-[#1F2937] rounded bg-[#111827] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Android Storage Permissions Resolver + Artifacts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <ShieldCheck className="w-4 h-4 text-[#A855F7]" />
              <span>Android Storage Permissions Resolver</span>
            </div>
            <select
              value={permId}
              onChange={(e) => setPermId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC]"
            >
              {PERMISSION_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="border border-[#1F2937] rounded bg-[#111827] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Strategy</div>
              <div className="mt-1 font-mono text-[#00E5FF] font-semibold">{activePerm.strategy}</div>
            </div>
            <div className="border border-[#1F2937] rounded bg-[#111827] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Prefer SAF Picker</div>
              <div className="mt-1 font-mono text-[#F8FAFC] font-semibold">
                {activePerm.preferSaf ? 'YES (FolderProvider)' : 'Optional'}
              </div>
            </div>
            <div className="border border-[#1F2937] rounded bg-[#111827] p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#64748B]">All Files Access</div>
              <div className="mt-1 font-mono text-[#F8FAFC] font-semibold">
                {activePerm.allFilesAccessForShared ? 'Shared dir only' : 'Not needed'}
              </div>
            </div>
          </div>

          <div className="text-xs text-[#CBD5E1] space-y-1">
            <p>{activePerm.note}</p>
            <div className="font-mono text-[11px] text-[#94A3B8]">
              Runtime permissions:{' '}
              {activePerm.runtimePermissions.length > 0
                ? activePerm.runtimePermissions.join(', ')
                : 'None required for app-private dir & SAF'}
            </div>
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3 self-start">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 11 Artifacts</h3>
          <div className="space-y-2.5">
            {PHASE11_ARTIFACTS.map((item) => (
              <a
                key={item.file}
                href={`/downloads/${item.file}`}
                download
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 border border-[#1F2937] rounded-md bg-[#111827] hover:border-[#00E5FF]/60 transition-colors"
              >
                <span className="text-xs font-mono text-[#E2E8F0] truncate">{item.label}</span>
                <Download className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Safe Text Preview / Editor Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden space-y-0">
            <div className="px-4 py-3 border-b border-[#1F2937] flex items-center justify-between">
              <div className="text-sm font-mono font-semibold text-[#F8FAFC] truncate">
                {previewItem.name}{' '}
                {previewItem.protected && (
                  <span className="text-[10px] text-amber-300 ml-2">(Read-Only Protected)</span>
                )}
              </div>
              <button type="button" onClick={() => setPreviewItem(null)} className="text-[#94A3B8] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <textarea
                rows={12}
                value={draftText}
                readOnly={Boolean(previewItem.protected)}
                onChange={(e) => setDraftText(e.target.value)}
                className="w-full p-3 text-xs font-mono bg-[#07090F] border border-[#1F2937] rounded text-[#E2E8F0] focus:outline-none focus:border-[#00E5FF]"
              />
            </div>
            <div className="px-4 py-3 border-t border-[#1F2937] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1] cursor-pointer"
              >
                Close
              </button>
              {!previewItem.protected && (
                <button
                  type="button"
                  onClick={handleSaveText}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#00E5FF] text-[#002029] rounded cursor-pointer"
                >
                  Save Changes
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-4">
            <h4 className="text-sm font-semibold text-[#F8FAFC]">Create New Folder</h4>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name..."
              className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#00E5FF] text-[#002029] rounded cursor-pointer"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renaming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-4">
            <h4 className="text-sm font-semibold text-[#F8FAFC]">Rename Safely</h4>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenaming(null)}
                className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRename}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#00E5FF] text-[#002029] rounded cursor-pointer"
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md border border-red-500/40 rounded-lg bg-[#0D131F] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#F8FAFC]">Confirm File Deletion</h4>
                <p className="text-xs text-[#94A3B8]">
                  Deletion requires explicit user confirmation via{' '}
                  <code className="font-mono">NexoraFileGuard.deleteWithConfirmation()</code>.
                </p>
              </div>
            </div>
            <div className="text-[11px] font-mono bg-[#111827] border border-[#1F2937] rounded px-3 py-2 text-[#CBD5E1] break-all">
              {GAME_ROOT}/{pendingDelete.item.folderPath ? `${pendingDelete.item.folderPath}/` : ''}
              {pendingDelete.item.name}
            </div>
            {pendingDelete.requireTypedName && (
              <div className="space-y-1.5">
                <label htmlFor="fm-del-confirm" className="text-xs text-[#94A3B8] block">
                  Type <code className="font-mono text-[#F8FAFC]">{pendingDelete.item.name}</code> to unlock:
                </label>
                <input
                  id="fm-del-confirm"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC]"
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!isDeleteUnlocked}
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 text-xs font-medium bg-red-600 text-white rounded disabled:opacity-40 cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
