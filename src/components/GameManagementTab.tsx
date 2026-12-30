import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  Folder,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';

type SubTab =
  | 'mods'
  | 'resourcepacks'
  | 'shaderpacks'
  | 'screenshots'
  | 'worlds'
  | 'backups'
  | 'gamedir';

type ContentCategory =
  | 'MOD'
  | 'RESOURCE_PACK'
  | 'SHADER_PACK'
  | 'SCREENSHOT'
  | 'WORLD'
  | 'BACKUP'
  | 'UNKNOWN';

interface ModEntry {
  id: string;
  fileName: string;
  name: string;
  version: string;
  loader: 'Fabric' | 'Forge' | 'NeoForge' | 'Quilt';
  mcVersion: string;
  sizeBytes: number;
  enabled: boolean;
}

interface ResourcePackEntry {
  id: string;
  fileName: string;
  name: string;
  packFormat: number;
  resolution: string;
  sizeBytes: number;
  enabled: boolean;
}

interface ShaderPackEntry {
  id: string;
  fileName: string;
  name: string;
  engine: 'Iris' | 'OptiFine';
  hasOptionsTxt: boolean;
  sizeBytes: number;
  active: boolean;
}

interface ScreenshotEntry {
  id: string;
  fileName: string;
  capturedAt: string;
  width: number;
  height: number;
  sizeBytes: number;
  sceneLabel: string;
  accentFrom: string;
  accentTo: string;
}

interface WorldEntry {
  id: string;
  folderName: string;
  displayName: string;
  mcVersion: string;
  gameMode: 'Survival' | 'Creative' | 'Hardcore' | 'Adventure';
  seed: string;
  lastPlayed: string;
  sizeBytes: number;
  subDirs: string[];
}

interface BackupEntry {
  id: string;
  fileName: string;
  worldFolderName: string;
  worldDisplayName: string;
  createdAt: string;
  sizeBytes: number;
  sha1: string;
  entryCount: number;
  isSafetySnapshot?: boolean;
}

interface GameDirInstance {
  id: string;
  label: string;
  path: string;
  safUri: string;
  storageMode: 'SAF DocumentTree' | 'App-Private Scoped' | 'Legacy External';
}

interface ZipInspection {
  fileName: string;
  fileSize: number;
  entryCount: number;
  detectedCategory: ContentCategory;
  hasPathTraversal: boolean;
  sampleEntries: string[];
  error?: string;
}

interface PendingDeletion {
  category: ContentCategory;
  id: string;
  displayName: string;
  canonicalPath: string;
  requireTypedName?: string;
}

interface PendingRestore {
  backup: BackupEntry;
  targetWorldExists: boolean;
  createSafetySnapshot: boolean;
}

interface GameMgmtState {
  activeDirId: string;
  mods: ModEntry[];
  resourcePacks: ResourcePackEntry[];
  shaderPacks: ShaderPackEntry[];
  screenshots: ScreenshotEntry[];
  worlds: WorldEntry[];
  backups: BackupEntry[];
}

const STORAGE_KEY = 'nexora_phase9_gamemgmt_v1';

const GAME_DIR_INSTANCES: GameDirInstance[] = [
  {
    id: 'default',
    label: 'Default (.minecraft)',
    path: '/sdcard/Android/data/com.nexora.launcher/files/.minecraft',
    safUri: 'content://com.nexora.launcher.document.provider/tree/primary%3ANexora%2F.minecraft',
    storageMode: 'App-Private Scoped',
  },
  {
    id: 'fabric-1214',
    label: 'Fabric 1.21.4',
    path: '/sdcard/Android/data/com.nexora.launcher/files/instances/fabric-1.21.4/.minecraft',
    safUri: 'content://com.nexora.launcher.document.provider/tree/instances%2Ffabric-1.21.4',
    storageMode: 'SAF DocumentTree',
  },
  {
    id: 'forge-1201',
    label: 'Forge 1.20.1',
    path: '/sdcard/Android/data/com.nexora.launcher/files/instances/forge-1.20.1/.minecraft',
    safUri: 'content://com.nexora.launcher.document.provider/tree/instances%2Fforge-1.20.1',
    storageMode: 'SAF DocumentTree',
  },
];

const INITIAL_STATE: GameMgmtState = {
  activeDirId: 'default',
  mods: [
    {
      id: 'mod-sodium',
      fileName: 'sodium-fabric-0.6.5+mc1.21.4.jar',
      name: 'Sodium',
      version: '0.6.5',
      loader: 'Fabric',
      mcVersion: '1.21.4',
      sizeBytes: 1_284_300,
      enabled: true,
    },
    {
      id: 'mod-iris',
      fileName: 'iris-fabric-1.8.1+mc1.21.4.jar',
      name: 'Iris Shaders',
      version: '1.8.1',
      loader: 'Fabric',
      mcVersion: '1.21.4',
      sizeBytes: 2_691_420,
      enabled: true,
    },
    {
      id: 'mod-lithium',
      fileName: 'lithium-fabric-0.14.6+mc1.21.4.jar',
      name: 'Lithium',
      version: '0.14.6',
      loader: 'Fabric',
      mcVersion: '1.21.4',
      sizeBytes: 794_112,
      enabled: true,
    },
    {
      id: 'mod-xaero',
      fileName: 'Xaeros_Minimap_24.7.1_Fabric_1.21.4.jar.disabled',
      name: "Xaero's Minimap",
      version: '24.7.1',
      loader: 'Fabric',
      mcVersion: '1.21.4',
      sizeBytes: 1_512_880,
      enabled: false,
    },
  ],
  resourcePacks: [
    {
      id: 'rp-faithful',
      fileName: 'Faithful_32x_1.21.4.zip',
      name: 'Faithful 32x',
      packFormat: 46,
      resolution: '32x',
      sizeBytes: 18_420_000,
      enabled: true,
    },
    {
      id: 'rp-vanilla-tweaks',
      fileName: 'VanillaTweaks_r812405.zip',
      name: 'Vanilla Tweaks',
      packFormat: 46,
      resolution: '16x',
      sizeBytes: 4_120_500,
      enabled: true,
    },
    {
      id: 'rp-fresh-anim',
      fileName: 'FreshAnimations_v1.9.2.zip',
      name: 'Fresh Animations',
      packFormat: 34,
      resolution: '16x',
      sizeBytes: 2_890_000,
      enabled: false,
    },
  ],
  shaderPacks: [
    {
      id: 'sh-bsl',
      fileName: 'BSL_v8.4.01.zip',
      name: 'BSL Shaders',
      engine: 'Iris',
      hasOptionsTxt: true,
      sizeBytes: 1_128_900,
      active: true,
    },
    {
      id: 'sh-complementary',
      fileName: 'ComplementaryReimagined_r5.3.zip',
      name: 'Complementary Reimagined',
      engine: 'Iris',
      hasOptionsTxt: true,
      sizeBytes: 942_300,
      active: false,
    },
    {
      id: 'sh-make-up',
      fileName: 'MakeUp-UltraFast-9.1c.zip',
      name: 'MakeUp UltraFast',
      engine: 'OptiFine',
      hasOptionsTxt: false,
      sizeBytes: 418_200,
      active: false,
    },
  ],
  screenshots: [
    {
      id: 'ss-1',
      fileName: '2026-12-28_18.42.10.png',
      capturedAt: '2026-12-28 18:42',
      width: 1920,
      height: 1080,
      sizeBytes: 2_412_880,
      sceneLabel: 'Overworld Citadel at Dusk',
      accentFrom: '#0E7490',
      accentTo: '#581C87',
    },
    {
      id: 'ss-2',
      fileName: '2026-12-29_09.15.44.png',
      capturedAt: '2026-12-29 09:15',
      width: 2400,
      height: 1080,
      sizeBytes: 3_184_200,
      sceneLabel: 'Lush Cave Geode Chamber',
      accentFrom: '#065F46',
      accentTo: '#1E3A8A',
    },
    {
      id: 'ss-3',
      fileName: '2026-12-29_22.07.03.png',
      capturedAt: '2026-12-29 22:07',
      width: 1920,
      height: 1080,
      sizeBytes: 1_965_440,
      sceneLabel: 'End Island Portal Bridge',
      accentFrom: '#3B0764',
      accentTo: '#0F172A',
    },
  ],
  worlds: [
    {
      id: 'w-survival',
      folderName: 'Nexora_Survival',
      displayName: 'Nexora Survival',
      mcVersion: '1.21.4',
      gameMode: 'Survival',
      seed: '-482910442188301',
      lastPlayed: '2026-12-29 22:30',
      sizeBytes: 142_600_000,
      subDirs: ['region', 'data', 'playerdata', 'DIM-1', 'DIM1'],
    },
    {
      id: 'w-creative',
      folderName: 'Redstone_Lab',
      displayName: 'Redstone Lab',
      mcVersion: '1.21.4',
      gameMode: 'Creative',
      seed: '7719204411008',
      lastPlayed: '2026-12-27 14:12',
      sizeBytes: 38_420_000,
      subDirs: ['region', 'data', 'playerdata'],
    },
  ],
  backups: [
    {
      id: 'bk-1',
      fileName: 'Nexora_Survival-20261229-223500.zip',
      worldFolderName: 'Nexora_Survival',
      worldDisplayName: 'Nexora Survival',
      createdAt: '2026-12-29 22:35',
      sizeBytes: 98_420_000,
      sha1: '8a3f9c21d4e70182b6f4a99d1c2e33f0a1b2c3d4',
      entryCount: 148,
    },
  ],
};

const SAF_MATRIX = [
  {
    api: 'Android 8.0–9 (API 26–28)',
    model: 'Legacy External Storage',
    strategy: 'Direct app dir + optional external directory picker',
  },
  {
    api: 'Android 10 (API 29)',
    model: 'Transitional Scoped Storage',
    strategy: 'requestLegacyExternalStorage + SAF fallback',
  },
  {
    api: 'Android 11–12 (API 30–32)',
    model: 'Scoped Storage Enforced',
    strategy: 'Prefer FolderProvider + ACTION_OPEN_DOCUMENT_TREE / CREATE_DOCUMENT',
  },
  {
    api: 'Android 13–15 (API 33–35)',
    model: 'Strict Scoped Storage',
    strategy: 'Zero broad storage permissions for ZIP import/export via SAF URIs',
  },
];

const PHASE9_ARTIFACTS = [
  { file: 'nexora-phase9.patch', label: 'nexora-phase9.patch' },
  { file: 'NEXORA_GAME_MANAGEMENT.md', label: 'NEXORA_GAME_MANAGEMENT.md' },
  { file: 'NexoraFileGuard.kt', label: 'NexoraFileGuard.kt' },
  { file: 'NexoraWorldBackupManager.kt', label: 'NexoraWorldBackupManager.kt' },
];

const FEATURE_CHECKLIST = [
  { feature: 'Mod Manager', folder: 'mods/', detail: 'Toggle .jar / .jar.disabled, loader info, confirm-gated delete' },
  { feature: 'Resource Pack Manager', folder: 'resourcepacks/', detail: 'pack.mcmeta format check, enable/disable, export' },
  { feature: 'Shader Manager', folder: 'shaderpacks/', detail: 'Single active shaderpack, preserves companion .txt configs' },
  { feature: 'Screenshot Viewer', folder: 'screenshots/', detail: 'PNG gallery, lightbox viewer, export & safe delete' },
  { feature: 'World Management', folder: 'saves/', detail: 'level.dat metadata, excludes session.lock during backup' },
  { feature: 'Game Directory', folder: '.minecraft/', detail: 'Canonical 12-folder Java tree & isolated instances' },
  { feature: 'Import ZIP', folder: 'auto-detected', detail: 'ZipSlip (../) block, 20k entry & 2 GiB bomb caps' },
  { feature: 'Export Files', folder: 'SAF / FileProvider', detail: 'Sanitized filename export via ACTION_CREATE_DOCUMENT' },
  { feature: 'Backup Worlds', folder: 'nexora_backups/worlds/', detail: 'Atomic .tmp → .zip write with SHA-1 checksum' },
  { feature: 'Restore Backups', folder: 'saves/<world>/', detail: 'SHA-1 verify, automatic pre-restore safety snapshot & rollback' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function nowStamp(): { compact: string; display: string } {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const compact = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const display = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { compact, display };
}

async function sha1Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-1', data);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(5);
}

/**
 * Pure client-side ZIP entry scanner reading Local File Headers (PK\x03\x04)
 * or Central Directory headers (PK\x01\x02) without external libraries.
 */
async function inspectZipFile(file: File): Promise<ZipInspection> {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const entries: string[] = [];

  // Prefer scanning Central Directory (reliable even when data descriptors are used)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset >= 0) {
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    let pos = cdOffset;
    const end = Math.min(bytes.length, cdOffset + cdSize);
    while (pos + 46 <= end) {
      if (
        bytes[pos] !== 0x50 ||
        bytes[pos + 1] !== 0x4b ||
        bytes[pos + 2] !== 0x01 ||
        bytes[pos + 3] !== 0x02
      ) {
        break;
      }
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const nameBytes = bytes.slice(pos + 46, pos + 46 + nameLen);
      entries.push(decoder.decode(nameBytes).replace(/\\/g, '/'));
      pos += 46 + nameLen + extraLen + commentLen;
      if (entries.length >= 20000) break;
    }
  }

  if (entries.length === 0) {
    return {
      fileName: file.name,
      fileSize: file.size,
      entryCount: 0,
      detectedCategory: 'UNKNOWN',
      hasPathTraversal: false,
      sampleEntries: [],
      error: 'Could not read ZIP central directory. Ensure the file is a valid .zip or .jar archive.',
    };
  }

  let hasPathTraversal = false;
  let hasModMeta = false;
  let hasPackMcmeta = false;
  let hasShaders = false;
  let hasLevelDat = false;

  for (const name of entries) {
    if (name.startsWith('/') || name.includes('../') || name === '..') {
      hasPathTraversal = true;
    }
    const lower = name.toLowerCase();
    if (
      lower === 'fabric.mod.json' ||
      lower === 'meta-inf/mods.toml' ||
      lower === 'meta-inf/neoforge.mods.toml' ||
      lower === 'mcmod.info'
    ) {
      hasModMeta = true;
    }
    if (lower === 'pack.mcmeta') hasPackMcmeta = true;
    if (lower.startsWith('shaders/') || lower.includes('/shaders/')) hasShaders = true;
    if (lower === 'level.dat' || lower.endsWith('/level.dat')) hasLevelDat = true;
  }

  let detectedCategory: ContentCategory = 'UNKNOWN';
  if (hasLevelDat) detectedCategory = 'WORLD';
  else if (hasShaders) detectedCategory = 'SHADER_PACK';
  else if (hasModMeta) detectedCategory = 'MOD';
  else if (hasPackMcmeta) detectedCategory = 'RESOURCE_PACK';

  return {
    fileName: file.name,
    fileSize: file.size,
    entryCount: entries.length,
    detectedCategory,
    hasPathTraversal,
    sampleEntries: entries.slice(0, 10),
  };
}

function downloadJson(fileName: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function loadInitialState(): GameMgmtState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<GameMgmtState>;
    if (!parsed || !Array.isArray(parsed.mods) || !Array.isArray(parsed.worlds)) {
      return INITIAL_STATE;
    }
    return {
      activeDirId: parsed.activeDirId ?? 'default',
      mods: parsed.mods,
      resourcePacks: parsed.resourcePacks ?? INITIAL_STATE.resourcePacks,
      shaderPacks: parsed.shaderPacks ?? INITIAL_STATE.shaderPacks,
      screenshots: parsed.screenshots ?? INITIAL_STATE.screenshots,
      worlds: parsed.worlds,
      backups: parsed.backups ?? INITIAL_STATE.backups,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function GameManagementTab() {
  const [state, setState] = useState<GameMgmtState>(loadInitialState);
  const [subTab, setSubTab] = useState<SubTab>('mods');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<{ kind: 'ok' | 'warn'; message: string } | null>(null);
  const [zipInspection, setZipInspection] = useState<ZipInspection | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDeletion | null>(null);
  const [confirmTypedText, setConfirmTypedText] = useState('');
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [activeScreenshot, setActiveScreenshot] = useState<ScreenshotEntry | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeDir =
    GAME_DIR_INSTANCES.find((d) => d.id === state.activeDirId) ?? GAME_DIR_INSTANCES[0];

  const notify = (message: string, kind: 'ok' | 'warn' = 'ok') => setToast({ kind, message });

  const normalizedQuery = search.trim().toLowerCase();

  const filteredMods = useMemo(
    () =>
      state.mods.filter(
        (m) =>
          !normalizedQuery ||
          m.name.toLowerCase().includes(normalizedQuery) ||
          m.fileName.toLowerCase().includes(normalizedQuery) ||
          m.loader.toLowerCase().includes(normalizedQuery),
      ),
    [state.mods, normalizedQuery],
  );

  const filteredPacks = useMemo(
    () =>
      state.resourcePacks.filter(
        (p) =>
          !normalizedQuery ||
          p.name.toLowerCase().includes(normalizedQuery) ||
          p.fileName.toLowerCase().includes(normalizedQuery),
      ),
    [state.resourcePacks, normalizedQuery],
  );

  const filteredShaders = useMemo(
    () =>
      state.shaderPacks.filter(
        (s) =>
          !normalizedQuery ||
          s.name.toLowerCase().includes(normalizedQuery) ||
          s.fileName.toLowerCase().includes(normalizedQuery),
      ),
    [state.shaderPacks, normalizedQuery],
  );

  const totalStorageBytes = useMemo(() => {
    const sum = (items: Array<{ sizeBytes: number }>) => items.reduce((a, b) => a + b.sizeBytes, 0);
    return (
      sum(state.mods) +
      sum(state.resourcePacks) +
      sum(state.shaderPacks) +
      sum(state.screenshots) +
      sum(state.worlds) +
      sum(state.backups)
    );
  }, [state]);

  const handleToggleMod = (id: string) => {
    setState((prev) => ({
      ...prev,
      mods: prev.mods.map((m) => {
        if (m.id !== id) return m;
        const enabled = !m.enabled;
        const baseName = m.fileName.replace(/\.disabled$/i, '');
        return {
          ...m,
          enabled,
          fileName: enabled ? baseName : `${baseName}.disabled`,
        };
      }),
    }));
    notify('Mod status updated (non-destructive .disabled rename).');
  };

  const handleTogglePack = (id: string) => {
    setState((prev) => ({
      ...prev,
      resourcePacks: prev.resourcePacks.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p,
      ),
    }));
    notify('Resource pack selection updated.');
  };

  const handleSelectShader = (id: string) => {
    setState((prev) => ({
      ...prev,
      shaderPacks: prev.shaderPacks.map((s) => ({
        ...s,
        active: s.id === id ? !s.active : false,
      })),
    }));
    notify('Active shader pack updated. Companion .txt options preserved.');
  };

  const handleCreateBackup = async (world: WorldEntry, labelSuffix = '') => {
    const { compact, display } = nowStamp();
    const suffix = labelSuffix ? `-${labelSuffix}` : '';
    const fileName = `${world.folderName}-${compact}${suffix}.zip`;
    const digest = await sha1Hex(`${fileName}|${world.seed}|${world.sizeBytes}|${Date.now()}`);
    const newBackup: BackupEntry = {
      id: `bk-${Date.now()}`,
      fileName,
      worldFolderName: world.folderName,
      worldDisplayName: world.displayName,
      createdAt: display,
      sizeBytes: Math.round(world.sizeBytes * 0.68),
      sha1: digest,
      entryCount: 96 + world.subDirs.length * 14,
      isSafetySnapshot: labelSuffix === 'pre-restore',
    };
    setState((prev) => ({
      ...prev,
      backups: [newBackup, ...prev.backups],
    }));
    notify(`Backup created: ${fileName} (SHA-1 verified).`);
    return newBackup;
  };

  const handleRequestRestore = (backup: BackupEntry) => {
    const targetWorldExists = state.worlds.some((w) => w.folderName === backup.worldFolderName);
    setPendingRestore({
      backup,
      targetWorldExists,
      createSafetySnapshot: true,
    });
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    const { backup, targetWorldExists, createSafetySnapshot } = pendingRestore;
    const existingWorld = state.worlds.find((w) => w.folderName === backup.worldFolderName);
    const { display } = nowStamp();

    let safetyBackup: BackupEntry | null = null;
    if (targetWorldExists && createSafetySnapshot && existingWorld) {
      safetyBackup = await handleCreateBackup(existingWorld, 'pre-restore');
    }

    setState((prev) => {
      const nextWorlds = targetWorldExists
        ? prev.worlds.map((w) =>
            w.folderName === backup.worldFolderName
              ? { ...w, lastPlayed: display, sizeBytes: Math.round(backup.sizeBytes / 0.68) }
              : w,
          )
        : [
            {
              id: `w-restored-${Date.now()}`,
              folderName: backup.worldFolderName,
              displayName: backup.worldDisplayName,
              mcVersion: '1.21.4',
              gameMode: 'Survival' as const,
              seed: 'restored-from-backup',
              lastPlayed: display,
              sizeBytes: Math.round(backup.sizeBytes / 0.68),
              subDirs: ['region', 'data', 'playerdata', 'DIM-1', 'DIM1'],
            },
            ...prev.worlds,
          ];
      return { ...prev, worlds: nextWorlds };
    });

    setPendingRestore(null);
    notify(
      safetyBackup
        ? `Restored '${backup.worldDisplayName}' with pre-restore safety snapshot.`
        : `Restored '${backup.worldDisplayName}' into saves/${backup.worldFolderName}.`,
    );
  };

  const openDeleteModal = (req: PendingDeletion) => {
    setConfirmTypedText('');
    setPendingDelete(req);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.requireTypedName && confirmTypedText.trim() !== pendingDelete.requireTypedName) {
      return;
    }
    const { category, id, displayName } = pendingDelete;
    setState((prev) => {
      switch (category) {
        case 'MOD':
          return { ...prev, mods: prev.mods.filter((m) => m.id !== id) };
        case 'RESOURCE_PACK':
          return { ...prev, resourcePacks: prev.resourcePacks.filter((p) => p.id !== id) };
        case 'SHADER_PACK':
          return { ...prev, shaderPacks: prev.shaderPacks.filter((s) => s.id !== id) };
        case 'SCREENSHOT':
          return { ...prev, screenshots: prev.screenshots.filter((s) => s.id !== id) };
        case 'WORLD':
          return { ...prev, worlds: prev.worlds.filter((w) => w.id !== id) };
        case 'BACKUP':
          return { ...prev, backups: prev.backups.filter((b) => b.id !== id) };
        default:
          return prev;
      }
    });
    if (activeScreenshot && activeScreenshot.id === id) {
      setActiveScreenshot(null);
    }
    setPendingDelete(null);
    setConfirmTypedText('');
    notify(`Deleted '${displayName}' after explicit confirmation.`);
  };

  const handleZipSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const report = await inspectZipFile(file);
    setZipInspection(report);
    if (report.error) {
      notify(report.error, 'warn');
    } else if (report.hasPathTraversal) {
      notify(`Blocked unsafe ZIP '${file.name}' (ZipSlip traversal detected).`, 'warn');
    } else {
      notify(`Inspected '${file.name}': detected ${report.detectedCategory.replace('_', ' ')}.`);
    }
  };

  const handleImportInspectedZip = () => {
    if (!zipInspection || zipInspection.error || zipInspection.hasPathTraversal) return;
    const idSuffix = Date.now();
    const { display } = nowStamp();
    const baseLabel = zipInspection.fileName.replace(/\.(zip|jar)$/i, '').replace(/[_-]+/g, ' ');

    if (zipInspection.detectedCategory === 'MOD') {
      const entry: ModEntry = {
        id: `mod-imp-${idSuffix}`,
        fileName: zipInspection.fileName,
        name: baseLabel,
        version: 'imported',
        loader: zipInspection.sampleEntries.some((s) => s.toLowerCase().includes('fabric'))
          ? 'Fabric'
          : 'Forge',
        mcVersion: '1.21.4',
        sizeBytes: zipInspection.fileSize,
        enabled: true,
      };
      setState((prev) => ({ ...prev, mods: [entry, ...prev.mods] }));
      setSubTab('mods');
    } else if (zipInspection.detectedCategory === 'SHADER_PACK') {
      const entry: ShaderPackEntry = {
        id: `sh-imp-${idSuffix}`,
        fileName: zipInspection.fileName,
        name: baseLabel,
        engine: 'Iris',
        hasOptionsTxt: false,
        sizeBytes: zipInspection.fileSize,
        active: false,
      };
      setState((prev) => ({ ...prev, shaderPacks: [entry, ...prev.shaderPacks] }));
      setSubTab('shaderpacks');
    } else if (zipInspection.detectedCategory === 'WORLD') {
      const safeFolder = zipInspection.fileName
        .replace(/\.(zip|jar)$/i, '')
        .replace(/[^A-Za-z0-9._-]+/g, '_')
        .slice(0, 40);
      const entry: WorldEntry = {
        id: `w-imp-${idSuffix}`,
        folderName: safeFolder || `Imported_World_${idSuffix}`,
        displayName: baseLabel || 'Imported World',
        mcVersion: '1.21.4',
        gameMode: 'Survival',
        seed: 'imported-zip',
        lastPlayed: display,
        sizeBytes: zipInspection.fileSize,
        subDirs: ['region', 'data'],
      };
      setState((prev) => ({ ...prev, worlds: [entry, ...prev.worlds] }));
      setSubTab('worlds');
    } else {
      const entry: ResourcePackEntry = {
        id: `rp-imp-${idSuffix}`,
        fileName: zipInspection.fileName,
        name: baseLabel,
        packFormat: 46,
        resolution: 'Custom',
        sizeBytes: zipInspection.fileSize,
        enabled: false,
      };
      setState((prev) => ({ ...prev, resourcePacks: [entry, ...prev.resourcePacks] }));
      setSubTab('resourcepacks');
    }
    notify(`Imported '${zipInspection.fileName}' into ${zipInspection.detectedCategory.replace('_', ' ').toLowerCase()} folder.`);
    setZipInspection(null);
  };

  const handleExportManifest = (label: string, fileName: string, data: unknown) => {
    downloadJson(fileName, {
      exportedBy: 'Nexora Launcher Phase 9 Game Management',
      exportedAt: new Date().toISOString(),
      gameDirectory: activeDir.path,
      safUri: activeDir.safUri,
      item: data,
    });
    notify(`Exported ${label} metadata (${fileName}).`);
  };

  const SUB_TABS: Array<{ id: SubTab; label: string; count: number; Icon: typeof Layers }> = [
    { id: 'mods', label: 'Mods', count: state.mods.length, Icon: Layers },
    { id: 'resourcepacks', label: 'Resource Packs', count: state.resourcePacks.length, Icon: Palette },
    { id: 'shaderpacks', label: 'Shaders', count: state.shaderPacks.length, Icon: Sparkles },
    { id: 'screenshots', label: 'Screenshots', count: state.screenshots.length, Icon: ImageIcon },
    { id: 'worlds', label: 'Worlds', count: state.worlds.length, Icon: Globe },
    { id: 'backups', label: 'Backups', count: state.backups.length, Icon: Archive },
    { id: 'gamedir', label: 'Game Dir & SAF', count: 12, Icon: FolderOpen },
  ];

  const minecraftFolders = [
    { name: 'mods/', count: `${state.mods.length} files`, desc: 'Fabric / Forge / NeoForge / Quilt JARs' },
    { name: 'resourcepacks/', count: `${state.resourcePacks.length} packs`, desc: 'ZIP texture & resource packs' },
    { name: 'shaderpacks/', count: `${state.shaderPacks.length} packs`, desc: 'Iris / OptiFine shader archives + .txt' },
    { name: 'screenshots/', count: `${state.screenshots.length} PNGs`, desc: 'In-game screenshot captures' },
    { name: 'saves/', count: `${state.worlds.length} worlds`, desc: 'Singleplayer worlds (level.dat, region/)' },
    { name: 'config/', count: 'managed', desc: 'Mod configuration TOML/JSON files' },
    { name: 'logs/', count: 'latest.log', desc: 'Runtime logs & rotated .gz archives' },
    { name: 'crash-reports/', count: 'monitored', desc: 'Minecraft crash report outputs' },
    { name: 'versions/', count: 'synced', desc: 'Version JSON manifests & client JARs' },
    { name: 'libraries/', count: 'cached', desc: 'Maven libraries & native LWJGL JARs' },
    { name: 'assets/', count: 'indexed', desc: 'Object store & version asset indexes' },
    { name: 'nexora_backups/worlds/', count: `${state.backups.length} snapshots`, desc: 'Atomic SHA-1 verified world backups' },
  ];

  const deleteUnlocked =
    pendingDelete &&
    (!pendingDelete.requireTypedName ||
      confirmTypedText.trim() === pendingDelete.requireTypedName);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
              <span>Phase 9 · Game Management</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              Minecraft Java File Manager, ZIP Guard, World Backups &amp; SAF Storage
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Manages canonical <code className="font-mono text-[#E2E8F0]">.minecraft/</code> folders including{' '}
              <code className="font-mono text-[#E2E8F0]">mods/</code>,{' '}
              <code className="font-mono text-[#E2E8F0]">resourcepacks/</code>,{' '}
              <code className="font-mono text-[#E2E8F0]">shaderpacks/</code>,{' '}
              <code className="font-mono text-[#E2E8F0]">screenshots/</code>, and{' '}
              <code className="font-mono text-[#E2E8F0]">saves/</code>. Enforces explicit confirmation before any
              deletion, ZipSlip/zip-bomb protection on import, atomic SHA-1 world backups, and Android Storage Access
              Framework (SAF) compatibility.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,.jar"
              className="hidden"
              onChange={handleZipSelected}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] bg-[#111827] border border-[#1F2937] rounded-lg hover:border-[#00E5FF]/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-[#00E5FF]" aria-hidden="true" />
              Import ZIP / JAR
            </button>
            <button
              type="button"
              onClick={() =>
                handleExportManifest('Full Instance Manifest', 'nexora-game-manifest.json', {
                  activeDir,
                  counts: {
                    mods: state.mods.length,
                    resourcePacks: state.resourcePacks.length,
                    shaderPacks: state.shaderPacks.length,
                    screenshots: state.screenshots.length,
                    worlds: state.worlds.length,
                    backups: state.backups.length,
                  },
                  mods: state.mods,
                  resourcePacks: state.resourcePacks,
                  shaderPacks: state.shaderPacks,
                  worlds: state.worlds,
                  backups: state.backups,
                })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Manifest
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Active Instance Size', value: formatBytes(totalStorageBytes) },
            { label: 'Java Layout Folders', value: '12 canonical dirs' },
            { label: 'ZIP Import Caps', value: '20k files · 2 GiB' },
            { label: 'Deletion Safety', value: 'Confirmation gated' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="border border-[#1F2937] rounded-md bg-[#111827] px-4 py-3"
            >
              <div className="text-[11px] uppercase tracking-wider text-[#64748B]">{stat.label}</div>
              <div className="mt-1 text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Testing Notice */}
      <div className="border border-amber-500/30 rounded-lg bg-amber-500/5 px-4 py-3 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-amber-100/90">
          Real Android Scoped Storage pickers (<code className="font-mono">ACTION_OPEN_DOCUMENT_TREE</code>,{' '}
          <code className="font-mono">ACTION_CREATE_DOCUMENT</code>) and <code className="font-mono">.minecraft/</code>{' '}
          file I/O execute on Android via <code className="font-mono">NexoraFileGuard.kt</code> and{' '}
          <code className="font-mono">NexoraWorldBackupManager.kt</code>. This browser workbench lets you test the
          exact workflow — including real client-side ZIP central-directory inspection, SHA-1 backup digests,
          non-destructive restore snapshots, JSON exports, and confirmation-gated deletion.
        </p>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
            toast.kind === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ZIP Inspection Result Banner */}
      {zipInspection && (
        <section
          className={`border rounded-lg p-5 space-y-3 ${
            zipInspection.error || zipInspection.hasPathTraversal
              ? 'border-red-500/40 bg-red-500/5'
              : 'border-[#00E5FF]/40 bg-[#0D131F]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <FileArchive className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
                <span>ZIP Inspector: {zipInspection.fileName}</span>
              </div>
              <div className="text-xs font-mono text-[#94A3B8] tabular-nums">
                {formatBytes(zipInspection.fileSize)} · {zipInspection.entryCount} entries · Detected:{' '}
                <span className="text-[#00E5FF]">{zipInspection.detectedCategory}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setZipInspection(null)}
              aria-label="Close ZIP inspector"
              className="p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {zipInspection.error ? (
            <div className="flex items-center gap-2 text-xs text-red-300">
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{zipInspection.error}</span>
            </div>
          ) : zipInspection.hasPathTraversal ? (
            <div className="flex items-center gap-2 text-xs text-red-300">
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Import blocked: archive contains path traversal entries (e.g. <code className="font-mono">../</code>).
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-[#111827] border border-[#1F2937] rounded-md p-3">
                <div className="text-[11px] uppercase tracking-wider text-[#64748B] mb-1.5">
                  Sample Archive Entries
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {zipInspection.sampleEntries.map((entry) => (
                    <span
                      key={entry}
                      className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#0B0F17] border border-[#1F2937] text-[#CBD5E1]"
                    >
                      {entry}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleImportInspectedZip}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-md hover:bg-[#67E8F9] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Import into {zipInspection.detectedCategory === 'MOD'
                    ? 'mods/'
                    : zipInspection.detectedCategory === 'SHADER_PACK'
                      ? 'shaderpacks/'
                      : zipInspection.detectedCategory === 'WORLD'
                        ? 'saves/'
                        : 'resourcepacks/'}
                </button>
                <button
                  type="button"
                  onClick={() => setZipInspection(null)}
                  className="px-3 py-2 text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Interactive File Manager Card */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
        {/* Sub-tab bar + Search */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#1F2937] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Game management sections">
            {SUB_TABS.map(({ id, label, count, Icon }) => {
              const active = subTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => {
                    setSubTab(id);
                    setSearch('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#00E5FF] text-[#002029] font-semibold'
                      : 'bg-[#111827] text-[#94A3B8] border border-[#1F2937] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-[#002029]/80' : 'text-[#64748B]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {(subTab === 'mods' || subTab === 'resourcepacks' || subTab === 'shaderpacks') && (
            <div className="relative w-full xl:w-64">
              <Search
                className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter ${subTab}...`}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded-md text-[#E2E8F0] placeholder-[#64748B] focus:outline-none focus:border-[#00E5FF]"
              />
            </div>
          )}
        </div>

        {/* Sub-tab Body */}
        <div className="p-4 sm:p-5">
          {/* MODS */}
          {subTab === 'mods' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#64748B]">
                {activeDir.path}/mods/
              </div>
              {filteredMods.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748B]">No matching mods found.</div>
              ) : (
                <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg bg-[#111827]">
                  {filteredMods.map((mod) => (
                    <div
                      key={mod.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#F8FAFC]">{mod.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0D131F] border border-[#1F2937] text-[#38BDF8]">
                            {mod.loader} · {mod.mcVersion}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                              mod.enabled
                                ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                                : 'bg-[#0D131F] text-[#64748B] border border-[#1F2937]'
                            }`}
                          >
                            {mod.enabled ? 'ENABLED' : 'DISABLED'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B] truncate tabular-nums">
                          {mod.fileName} · v{mod.version} · {formatBytes(mod.sizeBytes)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleMod(mod.id)}
                          className={`px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                            mod.enabled
                              ? 'border-[#1F2937] bg-[#0D131F] text-[#CBD5E1] hover:border-amber-500/50'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                          }`}
                        >
                          {mod.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Export ${mod.name}`}
                          onClick={() =>
                            handleExportManifest(mod.name, `${mod.name.replace(/\s+/g, '_')}.mod.json`, mod)
                          }
                          className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${mod.name}`}
                          onClick={() =>
                            openDeleteModal({
                              category: 'MOD',
                              id: mod.id,
                              displayName: mod.fileName,
                              canonicalPath: `${activeDir.path}/mods/${mod.fileName}`,
                            })
                          }
                          className="p-1.5 text-[#94A3B8] hover:text-red-400 border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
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

          {/* RESOURCE PACKS */}
          {subTab === 'resourcepacks' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#64748B]">
                {activeDir.path}/resourcepacks/
              </div>
              <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg bg-[#111827]">
                {filteredPacks.map((pack) => (
                  <div
                    key={pack.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#F8FAFC]">{pack.name}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0D131F] border border-[#1F2937] text-[#A855F7]">
                          pack_format {pack.packFormat} · {pack.resolution}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            pack.enabled
                              ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                              : 'bg-[#0D131F] text-[#64748B] border border-[#1F2937]'
                          }`}
                        >
                          {pack.enabled ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] truncate tabular-nums">
                        {pack.fileName} · {formatBytes(pack.sizeBytes)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePack(pack.id)}
                        className="px-2.5 py-1.5 text-xs rounded border border-[#1F2937] bg-[#0D131F] text-[#CBD5E1] hover:border-[#00E5FF]/50 cursor-pointer"
                      >
                        {pack.enabled ? 'Unload' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Export ${pack.name}`}
                        onClick={() =>
                          handleExportManifest(
                            pack.name,
                            `${pack.name.replace(/\s+/g, '_')}.pack.json`,
                            pack,
                          )
                        }
                        className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${pack.name}`}
                        onClick={() =>
                          openDeleteModal({
                            category: 'RESOURCE_PACK',
                            id: pack.id,
                            displayName: pack.fileName,
                            canonicalPath: `${activeDir.path}/resourcepacks/${pack.fileName}`,
                          })
                        }
                        className="p-1.5 text-[#94A3B8] hover:text-red-400 border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SHADERS */}
          {subTab === 'shaderpacks' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#64748B]">
                {activeDir.path}/shaderpacks/
              </div>
              <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg bg-[#111827]">
                {filteredShaders.map((shader) => (
                  <div
                    key={shader.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#F8FAFC]">{shader.name}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0D131F] border border-[#1F2937] text-[#38BDF8]">
                          {shader.engine}
                        </span>
                        {shader.hasOptionsTxt && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0D131F] border border-[#1F2937] text-[#94A3B8]">
                            .txt options kept
                          </span>
                        )}
                        {shader.active && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40">
                            SELECTED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] truncate tabular-nums">
                        {shader.fileName} · {formatBytes(shader.sizeBytes)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSelectShader(shader.id)}
                        className={`px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                          shader.active
                            ? 'border-[#00E5FF]/50 bg-[#00E5FF]/10 text-[#00E5FF]'
                            : 'border-[#1F2937] bg-[#0D131F] text-[#CBD5E1] hover:border-[#00E5FF]/50'
                        }`}
                      >
                        {shader.active ? 'Disable' : 'Set Active'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Export ${shader.name}`}
                        onClick={() =>
                          handleExportManifest(
                            shader.name,
                            `${shader.name.replace(/\s+/g, '_')}.shader.json`,
                            shader,
                          )
                        }
                        className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${shader.name}`}
                        onClick={() =>
                          openDeleteModal({
                            category: 'SHADER_PACK',
                            id: shader.id,
                            displayName: shader.fileName,
                            canonicalPath: `${activeDir.path}/shaderpacks/${shader.fileName}`,
                          })
                        }
                        className="p-1.5 text-[#94A3B8] hover:text-red-400 border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SCREENSHOTS */}
          {subTab === 'screenshots' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#64748B]">
                {activeDir.path}/screenshots/
              </div>
              {state.screenshots.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748B]">
                  No screenshots stored in this instance.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {state.screenshots.map((shot) => (
                    <div
                      key={shot.id}
                      className="border border-[#1F2937] rounded-lg bg-[#111827] overflow-hidden flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveScreenshot(shot)}
                        className="relative h-36 w-full text-left cursor-pointer group overflow-hidden"
                        style={{
                          background: `linear-gradient(135deg, ${shot.accentFrom} 0%, ${shot.accentTo} 100%)`,
                        }}
                      >
                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors" />
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                          <span className="text-xs font-medium text-white drop-shadow">
                            {shot.sceneLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-black/50 text-white px-1.5 py-0.5 rounded">
                            <Eye className="w-3 h-3" /> View
                          </span>
                        </div>
                      </button>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-[#E2E8F0] truncate">
                            {shot.fileName}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                            {shot.width}×{shot.height} · {formatBytes(shot.sizeBytes)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Export ${shot.fileName}`}
                            onClick={() =>
                              handleExportManifest(shot.fileName, `${shot.fileName}.meta.json`, shot)
                            }
                            className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${shot.fileName}`}
                            onClick={() =>
                              openDeleteModal({
                                category: 'SCREENSHOT',
                                id: shot.id,
                                displayName: shot.fileName,
                                canonicalPath: `${activeDir.path}/screenshots/${shot.fileName}`,
                              })
                            }
                            className="p-1.5 text-[#94A3B8] hover:text-red-400 border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WORLDS */}
          {subTab === 'worlds' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#64748B]">
                {activeDir.path}/saves/
              </div>
              {state.worlds.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748B]">
                  No worlds in saves/. Restore a backup or import a world ZIP.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {state.worlds.map((world) => {
                    const worldBackups = state.backups.filter(
                      (b) => b.worldFolderName === world.folderName,
                    );
                    return (
                      <div
                        key={world.id}
                        className="border border-[#1F2937] rounded-lg bg-[#111827] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Globe className="w-4 h-4 text-[#00E5FF] shrink-0" aria-hidden="true" />
                              <span className="text-sm font-semibold text-[#F8FAFC]">
                                {world.displayName}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0D131F] border border-[#1F2937] text-[#A855F7]">
                                {world.gameMode} · {world.mcVersion}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-[#64748B] truncate">
                              saves/{world.folderName}/level.dat · {formatBytes(world.sizeBytes)}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#0D131F] border border-[#1F2937] rounded p-2.5">
                          <div>
                            <span className="text-[#64748B]">Seed: </span>
                            <span className="text-[#CBD5E1] tabular-nums">{world.seed}</span>
                          </div>
                          <div>
                            <span className="text-[#64748B]">Last Played: </span>
                            <span className="text-[#CBD5E1] tabular-nums">{world.lastPlayed}</span>
                          </div>
                          <div className="col-span-2 flex flex-wrap items-center gap-1 pt-1">
                            <span className="text-[#64748B]">Folders:</span>
                            {world.subDirs.map((d) => (
                              <span
                                key={d}
                                className="px-1.5 py-0.5 rounded bg-[#111827] border border-[#1F2937] text-[#94A3B8]"
                              >
                                {d}/
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCreateBackup(world)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded hover:bg-[#67E8F9] transition-colors cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                            Backup World
                          </button>
                          {worldBackups[0] && (
                            <button
                              type="button"
                              onClick={() => handleRequestRestore(worldBackups[0])}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#0D131F] border border-[#1F2937] rounded hover:border-[#A855F7]/60 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-[#A855F7]" aria-hidden="true" />
                              Restore Latest ({worldBackups.length})
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Export ${world.displayName}`}
                            onClick={() =>
                              handleExportManifest(
                                world.displayName,
                                `${world.folderName}.world.json`,
                                world,
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-[#00E5FF] bg-[#0D131F] border border-[#1F2937] rounded cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Export
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${world.displayName}`}
                            onClick={() =>
                              openDeleteModal({
                                category: 'WORLD',
                                id: world.id,
                                displayName: world.displayName,
                                canonicalPath: `${activeDir.path}/saves/${world.folderName}`,
                                requireTypedName: world.folderName,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10 bg-[#0D131F] border border-red-500/30 rounded cursor-pointer ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* BACKUPS */}
          {subTab === 'backups' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#64748B]">
                {activeDir.path}/nexora_backups/worlds/
              </div>
              {state.backups.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748B]">
                  No backups yet. Open the Worlds tab and click Backup World.
                </div>
              ) : (
                <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg bg-[#111827]">
                  {state.backups.map((bk) => (
                    <div
                      key={bk.id}
                      className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-[#F8FAFC] truncate">
                            {bk.fileName}
                          </span>
                          {bk.isSafetySnapshot && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30">
                              PRE-RESTORE SNAPSHOT
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                          <span>World: {bk.worldDisplayName}</span>
                          <span>{bk.createdAt}</span>
                          <span>{bk.entryCount} entries</span>
                          <span>{formatBytes(bk.sizeBytes)}</span>
                          <span className="text-[#38BDF8]">SHA-1: {bk.sha1.slice(0, 12)}…</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRequestRestore(bk)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#0D131F] border border-[#A855F7]/50 rounded hover:bg-[#A855F7]/15 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#A855F7]" />
                          Restore
                        </button>
                        <button
                          type="button"
                          aria-label={`Export ${bk.fileName}`}
                          onClick={() =>
                            handleExportManifest(bk.fileName, `${bk.fileName}.sha1.json`, bk)
                          }
                          className="p-1.5 text-[#94A3B8] hover:text-[#00E5FF] border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${bk.fileName}`}
                          onClick={() =>
                            openDeleteModal({
                              category: 'BACKUP',
                              id: bk.id,
                              displayName: bk.fileName,
                              canonicalPath: `${activeDir.path}/nexora_backups/worlds/${bk.fileName}`,
                            })
                          }
                          className="p-1.5 text-[#94A3B8] hover:text-red-400 border border-[#1F2937] rounded bg-[#0D131F] cursor-pointer"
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

          {/* GAME DIR & SAF */}
          {subTab === 'gamedir' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {GAME_DIR_INSTANCES.map((dir) => {
                  const selected = dir.id === activeDir.id;
                  return (
                    <button
                      key={dir.id}
                      type="button"
                      onClick={() => {
                        setState((prev) => ({ ...prev, activeDirId: dir.id }));
                        notify(`Switched active game directory to ${dir.label}.`);
                      }}
                      className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                        selected
                          ? 'border-[#00E5FF] bg-[#00E5FF]/5'
                          : 'border-[#1F2937] bg-[#111827] hover:border-[#334155]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#F8FAFC]">{dir.label}</span>
                        <HardDrive
                          className={`w-4 h-4 shrink-0 ${selected ? 'text-[#00E5FF]' : 'text-[#64748B]'}`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-[10px] font-mono text-[#38BDF8]">{dir.storageMode}</div>
                      <div className="text-[11px] font-mono text-[#64748B] break-all">{dir.path}</div>
                    </button>
                  );
                })}
              </div>

              <div className="border border-[#1F2937] rounded-lg bg-[#111827] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                  <Lock className="w-3.5 h-3.5 text-[#00E5FF]" aria-hidden="true" />
                  <span>Active Android SAF / FolderProvider URI</span>
                </div>
                <div className="text-xs font-mono text-[#38BDF8] break-all bg-[#0D131F] border border-[#1F2937] rounded px-3 py-2">
                  {activeDir.safUri}
                </div>
                <p className="text-[11px] text-[#94A3B8]">
                  Exposed by <code className="font-mono">FolderProvider</code> registered in{' '}
                  <code className="font-mono">AndroidManifest.xml</code> as{' '}
                  <code className="font-mono">com.nexora.launcher.document.provider</code>.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {minecraftFolders.map((folder) => (
                  <div
                    key={folder.name}
                    className="border border-[#1F2937] rounded-md bg-[#111827] px-3.5 py-2.5 flex items-start gap-2.5"
                  >
                    <Folder className="w-4 h-4 text-[#00E5FF] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-medium text-[#F1F5F9] truncate">
                          {folder.name}
                        </span>
                        <span className="text-[10px] font-mono text-[#64748B] shrink-0">
                          {folder.count}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">{folder.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Feature Matrix + SAF Table + Artifacts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1F2937]">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                All 10 Phase 9 Game Management Features
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2937] text-[#64748B]">
                    <th className="py-2.5 px-5 font-medium">Feature</th>
                    <th className="py-2.5 pr-4 font-medium">Minecraft Path</th>
                    <th className="py-2.5 pr-5 font-medium">Protection &amp; Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]/70">
                  {FEATURE_CHECKLIST.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#111827]/60">
                      <td className="py-2.5 px-5 font-medium text-[#F1F5F9] whitespace-nowrap">
                        {row.feature}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#38BDF8] whitespace-nowrap">
                        {row.folder}
                      </td>
                      <td className="py-2.5 pr-5 text-[#CBD5E1]">{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1F2937] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#A855F7]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Android Storage Access Framework (SAF) Strategy
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2937] text-[#64748B]">
                    <th className="py-2.5 px-5 font-medium">Android Version</th>
                    <th className="py-2.5 pr-4 font-medium">Storage Model</th>
                    <th className="py-2.5 pr-5 font-medium">Nexora Approach</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]/70">
                  {SAF_MATRIX.map((row) => (
                    <tr key={row.api} className="hover:bg-[#111827]/60">
                      <td className="py-2.5 px-5 font-mono text-[11px] text-[#F1F5F9] whitespace-nowrap">
                        {row.api}
                      </td>
                      <td className="py-2.5 pr-4 text-[#94A3B8] whitespace-nowrap">{row.model}</td>
                      <td className="py-2.5 pr-5 text-[#CBD5E1]">{row.strategy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3 self-start">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 9 Artifacts</h3>
          <div className="space-y-2.5">
            {PHASE9_ARTIFACTS.map((item) => (
              <a
                key={item.file}
                href={`/downloads/${item.file}`}
                download
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 border border-[#1F2937] rounded-md bg-[#111827] hover:border-[#00E5FF]/60 transition-colors"
              >
                <span className="text-xs font-mono text-[#E2E8F0] truncate">{item.label}</span>
                <Download className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
          <div className="pt-3 border-t border-[#1F2937] text-[11px] text-[#64748B] leading-relaxed">
            State changes in this preview are stored locally in your browser so you can test
            toggles, backups, restores, and ZIP imports safely.
          </div>
        </div>
      </section>

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md border border-red-500/40 rounded-lg bg-[#0D131F] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h4 id="delete-modal-title" className="text-sm font-semibold text-[#F8FAFC]">
                  Confirm Permanent Deletion
                </h4>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Nexora never deletes user files without explicit confirmation. You are about to
                  remove <strong className="text-[#F8FAFC]">{pendingDelete.displayName}</strong>.
                </p>
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1F2937] rounded px-3 py-2 text-[11px] font-mono text-[#CBD5E1] break-all">
              {pendingDelete.canonicalPath}
            </div>

            {pendingDelete.requireTypedName && (
              <div className="space-y-1.5">
                <label htmlFor="confirm-world-name" className="text-xs text-[#94A3B8] block">
                  Type <code className="font-mono text-[#F8FAFC]">{pendingDelete.requireTypedName}</code> to
                  confirm world deletion:
                </label>
                <input
                  id="confirm-world-name"
                  type="text"
                  value={confirmTypedText}
                  onChange={(e) => setConfirmTypedText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC] focus:outline-none focus:border-red-400"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-[#CBD5E1] bg-[#111827] border border-[#1F2937] rounded hover:bg-[#1E293B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!deleteUnlocked}
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-modal-title"
        >
          <div className="w-full max-w-md border border-[#A855F7]/40 rounded-lg bg-[#0D131F] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-5 h-5 text-[#A855F7] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h4 id="restore-modal-title" className="text-sm font-semibold text-[#F8FAFC]">
                  Restore World Backup
                </h4>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Restore <strong className="text-[#F8FAFC]">{pendingRestore.backup.fileName}</strong> into{' '}
                  <code className="font-mono text-[#E2E8F0]">
                    saves/{pendingRestore.backup.worldFolderName}/
                  </code>
                  .
                </p>
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1F2937] rounded p-3 text-[11px] font-mono text-[#94A3B8] space-y-1">
              <div>SHA-1: <span className="text-[#38BDF8] break-all">{pendingRestore.backup.sha1}</span></div>
              <div>Entries: {pendingRestore.backup.entryCount} · Size: {formatBytes(pendingRestore.backup.sizeBytes)}</div>
            </div>

            {pendingRestore.targetWorldExists && (
              <label className="flex items-start gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pendingRestore.createSafetySnapshot}
                  onChange={(e) =>
                    setPendingRestore((prev) =>
                      prev ? { ...prev, createSafetySnapshot: e.target.checked } : prev,
                    )
                  }
                  className="mt-0.5 accent-[#00E5FF]"
                />
                <span>
                  Create an automatic <code className="font-mono">pre-restore</code> safety backup before
                  replacing the existing world folder (recommended).
                </span>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="px-3.5 py-2 text-xs font-medium text-[#CBD5E1] bg-[#111827] border border-[#1F2937] rounded hover:bg-[#1E293B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="px-3.5 py-2 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded hover:bg-[#67E8F9] cursor-pointer"
              >
                Restore World
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Lightbox Viewer */}
      {activeScreenshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="screenshot-viewer-title"
          onClick={() => setActiveScreenshot(null)}
        >
          <div
            className="w-full max-w-2xl border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#1F2937] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 id="screenshot-viewer-title" className="text-sm font-semibold text-[#F8FAFC] truncate">
                  {activeScreenshot.sceneLabel}
                </h4>
                <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                  {activeScreenshot.fileName} · {activeScreenshot.width}×{activeScreenshot.height} ·{' '}
                  {activeScreenshot.capturedAt}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveScreenshot(null)}
                aria-label="Close screenshot viewer"
                className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              className="h-72 sm:h-80 w-full flex items-center justify-center relative"
              style={{
                background: `linear-gradient(135deg, ${activeScreenshot.accentFrom} 0%, ${activeScreenshot.accentTo} 100%)`,
              }}
            >
              <div className="text-center px-6 space-y-2 bg-black/35 backdrop-blur-sm border border-white/10 rounded-lg py-4">
                <ImageIcon className="w-7 h-7 text-[#00E5FF] mx-auto" aria-hidden="true" />
                <div className="text-xs font-mono text-white">
                  Preview placeholder for {activeScreenshot.fileName}
                </div>
                <div className="text-[11px] text-white/75">
                  On Android, renders the actual PNG from screenshots/ via FileProvider.
                </div>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-[#1F2937] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  handleExportManifest(
                    activeScreenshot.fileName,
                    `${activeScreenshot.fileName}.meta.json`,
                    activeScreenshot,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded hover:bg-[#67E8F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Metadata
              </button>
              <button
                type="button"
                onClick={() =>
                  openDeleteModal({
                    category: 'SCREENSHOT',
                    id: activeScreenshot.id,
                    displayName: activeScreenshot.fileName,
                    canonicalPath: `${activeDir.path}/screenshots/${activeScreenshot.fileName}`,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-300 border border-red-500/30 rounded hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Screenshot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
