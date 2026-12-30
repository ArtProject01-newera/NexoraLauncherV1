import { useState } from 'react';
import {
  Activity,
  Check,
  ChevronRight,
  Cpu,
  Download,
  Folder,
  Gamepad2,
  Home,
  Info,
  Maximize2,
  Play,
  Plus,
  Puzzle,
  RefreshCw,
  Settings,
  Smartphone,
  Tablet,
  Trash2,
  User,
  X,
} from 'lucide-react';

type NavTab = 'home' | 'library' | 'mods' | 'files' | 'settings';
type LayoutMode = 'phone' | 'tablet';

interface PreviewVersion {
  id: string;
  name: string;
  mcVersion: string;
  loader: string;
  lastPlayed: string;
  playTime: string;
}

const INITIAL_VERSIONS: PreviewVersion[] = [
  {
    id: '1.21.4-fabric',
    name: '1.21.4 Fabric',
    mcVersion: '1.21.4',
    loader: 'Fabric 0.16.10',
    lastPlayed: '2 hours ago',
    playTime: '14h 20m',
  },
  {
    id: '1.20.1-forge',
    name: '1.20.1 Modpack',
    mcVersion: '1.20.1',
    loader: 'Forge 47.3.12',
    lastPlayed: 'Yesterday',
    playTime: '38h 05m',
  },
  {
    id: '1.21.1-vanilla',
    name: '1.21.1 Vanilla',
    mcVersion: '1.21.1',
    loader: 'Vanilla',
    lastPlayed: '4 days ago',
    playTime: '6h 45m',
  },
];

const ADD_PRESETS = [
  { mcVersion: '1.21.5', loader: 'Vanilla' },
  { mcVersion: '1.21.4', loader: 'NeoForge 21.4' },
  { mcVersion: '1.20.4', loader: 'Fabric 0.16.9' },
  { mcVersion: '1.19.4', loader: 'Quilt 0.27' },
];

const BOTTOM_TABS: Array<{ id: NavTab; label: string; Icon: typeof Home }> = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'library', label: 'Library', Icon: Gamepad2 },
  { id: 'mods', label: 'Mods', Icon: Puzzle },
  { id: 'files', label: 'Files', Icon: Folder },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

const FILE_ENTRIES = [
  { name: 'mods/', detail: '24 files · Fabric Loader' },
  { name: 'config/', detail: '18 files · Mod configs' },
  { name: 'saves/', detail: '3 worlds · Survival & Creative' },
  { name: 'resourcepacks/', detail: '5 packs' },
  { name: 'logs/latest.log', detail: '42 KB · Last launch' },
];

const MOD_ENTRIES = [
  { name: 'Sodium', loader: 'Fabric · 1.21.4', desc: 'Modern rendering engine optimization.' },
  { name: 'Lithium', loader: 'Fabric · 1.21.4', desc: 'Server & physics tick optimization.' },
  { name: 'Iris Shaders', loader: 'Fabric · 1.21.4', desc: 'Shader pack loader compatible with Sodium.' },
];

export function MainUiTab() {
  const [layout, setLayout] = useState<LayoutMode>('tablet');
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [versions, setVersions] = useState<PreviewVersion[]>(INITIAL_VERSIONS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_VERSIONS[0].id);
  const [fullscreen, setFullscreen] = useState(true);
  const [fpsLimitEnabled, setFpsLimitEnabled] = useState(true);
  const [fpsLimit] = useState(60);
  const [ramMb, setRamMb] = useState(3072);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(64);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PreviewVersion | null>(null);
  const [lastAction, setLastAction] = useState(
    'NexoraHomeDashboard wired to AccountsManager, VersionsManager, TaskSystem, MemoryUtils & PlayTimeRepository'
  );

  const selectedVersion = versions.find((v) => v.id === selectedId) ?? versions[0] ?? null;

  const logAction = (msg: string) => setLastAction(msg);

  const handleSelectVersion = (v: PreviewVersion) => {
    setSelectedId(v.id);
    logAction(`VersionsManager.saveVersion("${v.name}")`);
  };

  const handleAddVersion = (mcVersion: string, loader: string) => {
    const id = `${mcVersion}-${loader.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
    const newVersion: PreviewVersion = {
      id,
      name: `${mcVersion} ${loader.split(' ')[0]}`,
      mcVersion,
      loader,
      lastPlayed: 'Just installed',
      playTime: '0m',
    };
    setVersions((prev) => [newVersion, ...prev]);
    setSelectedId(newVersion.id);
    setShowAddSheet(false);
    logAction(`backStackViewModel.navigateToDownload(downloadGameScreen) -> installed ${newVersion.name}`);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    setVersions((prev) => {
      const next = prev.filter((v) => v.id !== removed.id);
      if (selectedId === removed.id) {
        setSelectedId(next[0]?.id ?? '');
      }
      return next;
    });
    setDeleteTarget(null);
    logAction(`VersionsManager.deleteVersion("${removed.name}")`);
  };

  const handleLaunch = () => {
    if (selectedVersion) {
      logAction(`eventViewModel.sendEvent(Event.Launch.Game("${selectedVersion.name}"))`);
    } else {
      setShowAddSheet(true);
      logAction('No version selected -> backStackViewModel.navigateToDownload(downloadGameScreen)');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#1F2937] bg-[#0D131F] rounded-xl px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Phase 3 Main UI — Interactive Layout Preview
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Simulates the Compose navigation and state flows implemented in{' '}
            <span className="font-mono text-[#E2E8F0]">NexoraBottomNav.kt</span>,{' '}
            <span className="font-mono text-[#E2E8F0]">NexoraHomeDashboard.kt</span>, and{' '}
            <span className="font-mono text-[#E2E8F0]">VersionsManageScreen.kt</span>. Preview data is local; APK compilation requires JDK/Android SDK.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[#07090F] p-1 rounded-lg border border-[#2A354D]">
          <button
            type="button"
            onClick={() => setLayout('phone')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              layout === 'phone'
                ? 'bg-[#1A2233] text-[#00E5FF]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Phone
          </button>
          <button
            type="button"
            onClick={() => setLayout('tablet')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              layout === 'tablet'
                ? 'bg-[#1A2233] text-[#00E5FF]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Tablet className="w-3.5 h-3.5" />
            Tablet
          </button>
        </div>
      </div>

      {/* Action Inspector Strip */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-[#2A354D] bg-[#07090F] text-xs">
        <span className="text-[#94A3B8] shrink-0 font-medium">Mapped Kotlin Action</span>
        <span className="font-mono text-[#00E5FF] truncate text-right">{lastAction}</span>
      </div>

      {/* Device Preview Canvas */}
      <div className="flex justify-center">
        <div
          className={`w-full rounded-[22px] border border-[#2A354D] bg-[#07090F] overflow-hidden flex flex-col transition-all duration-200 ${
            layout === 'phone' ? 'max-w-[400px]' : 'max-w-[960px]'
          }`}
        >
          {/* Status / TopBar */}
          <div className="h-11 px-4 border-b border-[#1D2638] bg-[#0D111A] flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/src/assets/images/nexora_app_icon_1798647186274.jpg"
                alt="Nexora Launcher icon"
                className="w-6 h-6 rounded-md object-cover border border-[#2A354D]"
              />
              <span className="text-xs font-semibold text-[#F8FAFC] truncate">
                Nexora Launcher · {BOTTOM_TABS.find((t) => t.id === activeTab)?.label}
              </span>
            </div>
            <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
              {downloadProgress !== null ? `DL ${downloadProgress}%` : 'Idle'}
            </div>
          </div>

          {/* Screen Body */}
          <div className="flex-1 p-4 space-y-3 bg-[#07090F] min-h-[540px]">
            {activeTab === 'home' && (
              <>
                {/* Identity Header */}
                <div className="rounded-2xl border border-[#2A354D] bg-[#0D111A] px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src="/src/assets/images/nexora_app_icon_1798647186274.jpg"
                      alt="Nexora logo mark"
                      className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#00E5FF]/30"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#F8FAFC] truncate">
                        Welcome to Nexora
                      </div>
                      <div className="text-xs text-[#94A3B8] truncate">
                        Ready to launch as Steve_NX
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      logAction(
                        'backStackViewModel.mainScreen.navigateTo(NormalNavKey.AccountManager(FirstLoginMenu.NONE))'
                      )
                    }
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#131926] border border-[#00E5FF]/35 hover:border-[#00E5FF] transition-colors cursor-pointer shrink-0"
                  >
                    <div className="w-7 h-7 rounded-lg bg-[#003B4A] flex items-center justify-center text-[#00E5FF]">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-semibold text-[#F8FAFC] leading-tight">
                        Steve_NX
                      </div>
                      <div className="text-[10px] text-[#00E5FF] leading-tight">Microsoft</div>
                    </div>
                  </button>
                </div>

                {/* Live Download Progress */}
                {downloadProgress !== null && (
                  <div className="rounded-2xl border border-[#A855F7]/45 bg-[#131926] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                        <Download className="w-4 h-4 text-[#A855F7]" />
                        Active Downloads (1)
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDownloadProgress(null);
                          logAction('TaskSystem.cancelTask(task.id)');
                        }}
                        aria-label="Cancel download"
                        className="p-1 text-[#94A3B8] hover:text-[#F8FAFC] rounded cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="rounded-xl bg-[#0D111A] border border-[#1D2638] p-2.5 space-y-1.5">
                      <div className="text-xs text-[#E2E8F0]">Downloading fabric-api-0.114.0.jar</div>
                      <div className="h-1.5 rounded-full bg-[#1A2233] overflow-hidden">
                        <div
                          className="h-full bg-[#00E5FF] rounded-full transition-all"
                          style={{ width: `${downloadProgress}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#00E5FF]">{downloadProgress}%</span>
                        <span className="text-[#94A3B8]">4.2 MB/s</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Main Responsive Grid */}
                <div
                  className={
                    layout === 'tablet'
                      ? 'grid grid-cols-[1.35fr_1fr] gap-3 items-start'
                      : 'space-y-3'
                  }
                >
                  {/* Left Column */}
                  <div className="space-y-3">
                    {/* Hero Launch Card */}
                    <div className="rounded-2xl border border-[#00E5FF]/45 bg-[#131926] p-4 space-y-3.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider uppercase">
                        <span className="text-[#94A3B8]">Selected Version</span>
                        <span className="text-[#00E5FF]">
                          {downloadProgress !== null
                            ? 'Downloading (1)'
                            : selectedVersion
                              ? 'Ready to Play'
                              : 'No Version Selected'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-[#1A2233] border border-[#2A354D] flex items-center justify-center text-[#00E5FF] shrink-0">
                            <Gamepad2 className="w-6 h-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-lg font-bold text-[#F8FAFC] truncate">
                              {selectedVersion ? selectedVersion.name : 'No Minecraft Version'}
                            </div>
                            <div className="text-xs text-[#94A3B8] truncate">
                              {selectedVersion
                                ? `${selectedVersion.loader} · Minecraft ${selectedVersion.mcVersion}`
                                : 'Install a Java Edition version to start.'}
                            </div>
                          </div>
                        </div>
                        {selectedVersion && (
                          <button
                            type="button"
                            onClick={() =>
                              logAction(`navigateToVersions("${selectedVersion.name}")`)
                            }
                            aria-label="Version settings"
                            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1A2233] cursor-pointer"
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleLaunch}
                          className="flex-1 h-11 rounded-xl bg-[#00E5FF] hover:bg-[#67E8F9] text-[#002029] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          {selectedVersion ? (
                            <>
                              <Play className="w-4 h-4 fill-current" />
                              Play
                            </>
                          ) : (
                            <>
                              <Download className="w-4 h-4" />
                              Add Version
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('library');
                            logAction('Navigate -> NormalNavKey.VersionsManager');
                          }}
                          className="h-11 px-4 rounded-xl border border-[#2A354D] bg-[#0D111A] hover:border-[#00E5FF]/50 text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Gamepad2 className="w-4 h-4 text-[#00E5FF]" />
                          Library
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('files');
                          logAction(
                            'NormalNavKey.BuiltInFileManager(startPath = version.getGameDir().absolutePath)'
                          );
                        }}
                        className="w-full pt-2.5 border-t border-[#1D2638] flex items-center justify-between gap-2 text-left hover:opacity-90 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder className="w-4 h-4 text-[#A855F7] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[10px] text-[#94A3B8]">Game Directory</div>
                            <div className="text-[11px] font-mono text-[#E2E8F0] truncate">
                              /Android/data/com.nexora.launcher/files/.minecraft
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                      </button>
                    </div>

                    {/* Recent Versions */}
                    <div className="rounded-2xl border border-[#2A354D] bg-[#131926] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                          <Gamepad2 className="w-4 h-4 text-[#A855F7]" />
                          Recent Versions
                        </div>
                        <div className="flex items-center gap-3 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setShowAddSheet(true)}
                            className="text-[#00E5FF] font-semibold cursor-pointer"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('library')}
                            className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            View All
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {versions.slice(0, 3).map((v) => {
                          const isSelected = v.id === selectedVersion?.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => handleSelectVersion(v)}
                              className={`w-full rounded-xl p-2.5 border flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#00E5FF]/10 border-[#00E5FF]/50'
                                  : 'bg-[#0D111A] border-[#1D2638] hover:border-[#2A354D]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                                  {v.name}
                                </div>
                                <div className="text-[11px] text-[#94A3B8] truncate">
                                  {v.lastPlayed} · {v.loader}
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-[#00E5FF] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-3">
                    {/* RAM & Performance */}
                    <div className="rounded-2xl border border-[#2A354D] bg-[#131926] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                          <Cpu className="w-4 h-4 text-[#00E5FF]" />
                          RAM &amp; Performance
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            logAction('PerformanceSettingsDialog(PerformanceSettingsOperation.Fps)')
                          }
                          className="text-[11px] font-semibold text-[#00E5FF] cursor-pointer"
                        >
                          Tune
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] tabular-nums">
                          <span className="text-[#94A3B8]">Allocated RAM</span>
                          <span className="font-mono text-[#F8FAFC]">{ramMb} MB / 8192 MB</span>
                        </div>
                        <input
                          type="range"
                          min={512}
                          max={6144}
                          step={256}
                          value={ramMb}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            setRamMb(next);
                            logAction(`AllSettings.ramAllocation.save(${next})`);
                          }}
                          className="w-full accent-[#00E5FF] cursor-pointer"
                          aria-label="Preview RAM allocation"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-[#0D111A] border border-[#1D2638] px-2.5 py-2">
                          <div className="text-[10px] text-[#94A3B8]">Renderer</div>
                          <div className="text-[11px] font-mono font-semibold text-[#F8FAFC]">
                            LTW / MobileGlues
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0D111A] border border-[#1D2638] px-2.5 py-2">
                          <div className="text-[10px] text-[#94A3B8]">FPS Limit</div>
                          <div className="text-[11px] font-mono font-semibold text-[#F8FAFC] tabular-nums">
                            {fpsLimitEnabled ? `${fpsLimit} FPS` : 'Unlimited'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Quick Settings */}
                    <div className="rounded-2xl border border-[#2A354D] bg-[#131926] p-3.5 space-y-2.5">
                      <div className="text-xs font-semibold text-[#F8FAFC]">Quick Settings</div>
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFullscreen((v) => !v);
                            logAction(`AllSettings.gameFullScreen.save(${!fullscreen})`);
                          }}
                          className="w-full flex items-center justify-between text-xs py-1 cursor-pointer"
                        >
                          <span className="flex items-center gap-2 text-[#E2E8F0]">
                            <Maximize2 className="w-3.5 h-3.5 text-[#00E5FF]" />
                            Fullscreen Mode
                          </span>
                          <span
                            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex ${
                              fullscreen ? 'bg-[#00E5FF] justify-end' : 'bg-[#232D42] justify-start'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full bg-[#07090F]" />
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFpsLimitEnabled((v) => !v);
                            logAction(`AllSettings.fpsLimitEnabled.save(${!fpsLimitEnabled})`);
                          }}
                          className="w-full flex items-center justify-between text-xs py-1 cursor-pointer"
                        >
                          <span className="flex items-center gap-2 text-[#E2E8F0]">
                            <Activity className="w-3.5 h-3.5 text-[#A855F7]" />
                            Cap FPS ({fpsLimit})
                          </span>
                          <span
                            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex ${
                              fpsLimitEnabled
                                ? 'bg-[#00E5FF] justify-end'
                                : 'bg-[#232D42] justify-start'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full bg-[#07090F]" />
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1D2638]">
                        <button
                          type="button"
                          onClick={() =>
                            setDownloadProgress((p) => (p === null ? 42 : Math.min(100, p + 18)))
                          }
                          className="rounded-lg bg-[#0D111A] border border-[#1D2638] py-2 text-[10px] font-medium text-[#E2E8F0] hover:border-[#00E5FF]/50 cursor-pointer"
                        >
                          {downloadProgress === null ? 'Sim DL' : 'Step DL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('settings');
                            logAction('Navigate -> NestedNavKey.Settings');
                          }}
                          className="rounded-lg bg-[#0D111A] border border-[#1D2638] py-2 text-[10px] font-medium text-[#E2E8F0] hover:border-[#00E5FF]/50 cursor-pointer"
                        >
                          Settings
                        </button>
                        <button
                          type="button"
                          onClick={() => logAction('AboutDialog(onDismissRequest)')}
                          className="rounded-lg bg-[#0D111A] border border-[#1D2638] py-2 text-[10px] font-medium text-[#E2E8F0] hover:border-[#00E5FF]/50 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Info className="w-3 h-3 text-[#00E5FF]" />
                          About
                        </button>
                      </div>
                    </div>

                    {/* Latest Activity */}
                    <div className="rounded-2xl border border-[#2A354D] bg-[#131926] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#F8FAFC]">Latest Activity</span>
                        <span className="text-[#A855F7] font-semibold text-[11px]">
                          PlayTimeRepository
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 tabular-nums">
                        <div className="rounded-lg bg-[#0D111A] border border-[#1D2638] px-2.5 py-2">
                          <div className="text-[10px] text-[#94A3B8]">Last 7 Days</div>
                          <div className="text-xs font-mono font-semibold text-[#F8FAFC]">
                            12h 40m
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0D111A] border border-[#1D2638] px-2.5 py-2">
                          <div className="text-[10px] text-[#94A3B8]">Installed</div>
                          <div className="text-xs font-mono font-semibold text-[#F8FAFC]">
                            {versions.length}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'library' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#2A354D] bg-[#0D111A] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#F8FAFC]">
                      Installed Versions ({versions.length})
                    </div>
                    <div className="text-xs text-[#00E5FF]">
                      {selectedVersion
                        ? `Active: ${selectedVersion.name}`
                        : 'No version selected'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => logAction('VersionsManager.refresh("VersionsManageScreen")')}
                      className="h-9 px-3 rounded-lg border border-[#2A354D] bg-[#131926] text-xs text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh
                    </button>
                    {selectedVersion && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(selectedVersion)}
                        className="h-9 px-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-300 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAddSheet(true)}
                      className="h-9 px-3.5 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Version
                    </button>
                  </div>
                </div>

                {versions.length === 0 ? (
                  <div className="rounded-2xl border border-[#2A354D] bg-[#131926] p-8 text-center space-y-3">
                    <p className="text-sm text-[#94A3B8]">No Minecraft versions installed.</p>
                    <button
                      type="button"
                      onClick={() => setShowAddSheet(true)}
                      className="px-4 py-2 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold cursor-pointer"
                    >
                      Add Version
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {versions.map((v) => {
                      const active = v.id === selectedVersion?.id;
                      return (
                        <div
                          key={v.id}
                          className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                            active
                              ? 'bg-[#00E5FF]/10 border-[#00E5FF]/50'
                              : 'bg-[#131926] border-[#2A354D]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#1A2233] flex items-center justify-center text-[#00E5FF] shrink-0">
                              <Gamepad2 className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#F8FAFC] truncate">
                                {v.name}
                              </div>
                              <div className="text-xs text-[#94A3B8] truncate">
                                {v.loader} · MC {v.mcVersion} · {v.playTime}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSelectVersion(v)}
                              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                                active
                                  ? 'bg-[#00E5FF] text-[#002029]'
                                  : 'bg-[#0D111A] border border-[#2A354D] text-[#E2E8F0]'
                              }`}
                            >
                              {active ? 'Selected' : 'Select'}
                            </button>
                            <button
                              type="button"
                              onClick={() => logAction(`navigateToVersions("${v.name}")`)}
                              className="h-8 px-2.5 rounded-lg bg-[#0D111A] border border-[#2A354D] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                              aria-label={`Configure ${v.name}`}
                            >
                              <Settings className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(v)}
                              className="h-8 px-2.5 rounded-lg bg-[#0D111A] border border-red-400/30 text-red-300 hover:bg-red-500/10 cursor-pointer"
                              aria-label={`Delete ${v.name}`}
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
            )}

            {activeTab === 'mods' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#2A354D] bg-[#0D111A] p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#F8FAFC]">Mods Browser</div>
                    <div className="text-xs text-[#94A3B8]">
                      Maps to <span className="font-mono">navigateToDownload(downloadModScreen)</span>
                    </div>
                  </div>
                  <Puzzle className="w-5 h-5 text-[#A855F7]" />
                </div>
                <div className="space-y-2.5">
                  {MOD_ENTRIES.map((mod) => (
                    <div
                      key={mod.name}
                      className="rounded-2xl border border-[#2A354D] bg-[#131926] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F8FAFC]">{mod.name}</div>
                        <div className="text-xs text-[#94A3B8]">{mod.desc}</div>
                        <div className="text-[11px] font-mono text-[#00E5FF] mt-0.5">
                          {mod.loader}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDownloadProgress(25);
                          logAction(`DownloadScreen -> Mod install queued: ${mod.name}`);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold shrink-0 cursor-pointer"
                      >
                        Install
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'files' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#2A354D] bg-[#0D111A] p-3.5">
                  <div className="text-sm font-bold text-[#F8FAFC]">Built-In File Manager</div>
                  <div className="text-[11px] font-mono text-[#00E5FF] mt-1 truncate">
                    /Android/data/com.nexora.launcher/files/.minecraft
                  </div>
                </div>
                <div className="rounded-2xl border border-[#2A354D] bg-[#131926] divide-y divide-[#1D2638]">
                  {FILE_ENTRIES.map((f) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => logAction(`BuiltInFileManager -> open "${f.name}"`)}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#1A2233]/60 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Folder className="w-4 h-4 text-[#A855F7]" />
                        <div>
                          <div className="text-xs font-mono text-[#F8FAFC]">{f.name}</div>
                          <div className="text-[11px] text-[#94A3B8]">{f.detail}</div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-2.5">
                {[
                  {
                    title: 'Launcher & Appearance',
                    desc: 'Nexora Cyan/Purple theme, splash, language, home options.',
                    target: 'NestedNavKey.Settings -> LauncherSettingsScreen',
                  },
                  {
                    title: 'Game & JVM Settings',
                    desc: 'Java Runtime, RAM allocation, resolution, renderer, FPS cap.',
                    target: 'NestedNavKey.Settings -> GameSettingsScreen',
                  },
                  {
                    title: 'Controls & Input Map',
                    desc: 'On-screen controls, LayerController, mouse/gamepad mapping.',
                    target: 'NestedNavKey.Settings -> ControlSettingsScreen',
                  },
                  {
                    title: 'About Nexora Launcher',
                    desc: 'v1.0.0 · com.nexora.launcher · GPL-3.0 & upstream credits.',
                    target: 'NestedNavKey.Settings -> AboutInfoScreen',
                  },
                ].map((s) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => logAction(s.target)}
                    className="w-full rounded-2xl border border-[#2A354D] bg-[#131926] p-4 flex items-center justify-between text-left hover:border-[#00E5FF]/50 cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#F8FAFC]">{s.title}</div>
                      <div className="text-xs text-[#94A3B8] mt-0.5">{s.desc}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Persistent Nexora Bottom Navigation Bar */}
          <div className="px-3 py-2.5 bg-[#07090F] border-t border-[#1D2638] flex justify-center">
            <div className="w-full max-w-[680px] rounded-[18px] bg-[#0D111A] border border-[#2A354D] p-1.5 grid grid-cols-5 gap-1">
              {BOTTOM_TABS.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      logAction(`NexoraBottomNavBar -> tab "${label}"`);
                    }}
                    className={`rounded-xl py-1.5 px-1 flex flex-col items-center gap-0.5 transition-colors cursor-pointer relative ${
                      active
                        ? 'bg-[#00E5FF]/15 text-[#00E5FF]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-semibold leading-tight">{label}</span>
                    {active && (
                      <span className="w-6 h-0.5 rounded-full bg-gradient-to-r from-[#00E5FF] to-[#A855F7] mt-0.5" />
                    )}
                    {id === 'mods' && downloadProgress !== null && (
                      <span className="absolute top-1 right-1/4 w-1.5 h-1.5 rounded-full bg-[#A855F7]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Add Version Inline Modal */}
      {showAddSheet && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#2A354D] bg-[#0D111A] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Add Minecraft Version (Preview)</h3>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                className="p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {ADD_PRESETS.map((preset) => (
                <button
                  key={`${preset.mcVersion}-${preset.loader}`}
                  type="button"
                  onClick={() => handleAddVersion(preset.mcVersion, preset.loader)}
                  className="w-full rounded-xl border border-[#2A354D] bg-[#131926] hover:border-[#00E5FF]/60 px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#F8FAFC]">
                      Minecraft {preset.mcVersion}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">{preset.loader}</div>
                  </div>
                  <Plus className="w-4 h-4 text-[#00E5FF]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-red-400/40 bg-[#0D111A] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Delete Version?</h3>
            <p className="text-xs text-[#94A3B8]">
              Removes <span className="font-mono text-[#F8FAFC]">{deleteTarget.name}</span> from
              this preview (maps to real{' '}
              <span className="font-mono text-[#E2E8F0]">VersionsOperation.Delete</span> confirmation
              dialog).
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[#2A354D] text-xs text-[#E2E8F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
