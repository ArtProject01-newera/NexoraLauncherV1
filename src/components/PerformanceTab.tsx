import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Gauge,
  Monitor,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Zap,
} from 'lucide-react';

type PerformancePreset = 'LOW_END' | 'BALANCED' | 'PERFORMANCE' | 'CUSTOM';
type GcProfile = 'G1GC' | 'PARALLEL' | 'SERIAL' | 'ZGC';
type BackgroundBehavior = 'KEEP_ALIVE' | 'THROTTLE_FPS' | 'SUSPEND_AUDIO' | 'FREEZE_RENDER';

interface DeviceProfile {
  id: string;
  label: string;
  totalRamMb: number;
  is32BitAbi: boolean;
  javaMajor: number;
}

interface PerformanceConfig {
  deviceId: string;
  preset: PerformancePreset;
  ramAllocationMb: number;
  resolutionWidth: number;
  resolutionHeight: number;
  renderScalePercent: number;
  fpsLimit: number; // 0 = unlimited
  vsyncEnabled: boolean;
  rendererId: string;
  customJavaArgs: string;
  gcProfile: GcProfile;
  xmsRatioPercent: number;
  maxGcPauseMs: number;
  stringDedupEnabled: boolean;
  capDirectMemory: boolean;
  backgroundBehavior: BackgroundBehavior;
}

interface RendererOption {
  id: string;
  label: string;
  library: string;
  note: string;
  maxMc?: string;
}

interface ValidationResult {
  sanitized: PerformanceConfig;
  warnings: string[];
  blockedFlags: string[];
  wasAdjusted: boolean;
  osReserveMb: number;
  safeMaxRamMb: number;
}

const STORAGE_KEY = 'nexora_phase10_performance_v1';
const MIN_RAM_MB = 512;
const ARMV7_HARD_CAP_MB = 2048;

const DEVICE_PROFILES: DeviceProfile[] = [
  { id: '3gb-armv7', label: '3 GB · ARMv7 (32-bit)', totalRamMb: 3072, is32BitAbi: true, javaMajor: 17 },
  { id: '4gb-arm64', label: '4 GB · ARM64', totalRamMb: 4096, is32BitAbi: false, javaMajor: 21 },
  { id: '6gb-arm64', label: '6 GB · ARM64', totalRamMb: 6144, is32BitAbi: false, javaMajor: 21 },
  { id: '8gb-arm64', label: '8 GB · ARM64', totalRamMb: 8192, is32BitAbi: false, javaMajor: 21 },
  { id: '12gb-arm64', label: '12 GB · ARM64', totalRamMb: 12288, is32BitAbi: false, javaMajor: 21 },
];

const RENDERER_OPTIONS: RendererOption[] = [
  { id: 'opengles3', label: 'Krypton Wrapper (NGGL4ES)', library: 'libng_gl4es.so', note: 'Balanced GLES 3 wrapper (bundled)' },
  { id: 'opengles2', label: 'GL4ES', library: 'libgl4es_114.so', note: 'Best for low-end / legacy GPUs', maxMc: '1.21.4' },
  { id: 'opengles3_desktopgl_zink_kopper', label: 'Kopper Zink', library: 'libglxshim.so + libEGL_mesa.so', note: 'Desktop OpenGL over Vulkan' },
  { id: 'gallium_panfrost', label: 'Panfrost (Mali)', library: 'libOSMesa_2300d.so', note: 'Open-source Mali driver', maxMc: '1.21.4' },
  { id: 'gallium_freedreno', label: 'Freedreno (Adreno)', library: 'libOSMesa_8.so + Turnip', note: 'Turnip Vulkan is arm64-v8a only' },
  { id: 'gallium_virgl', label: 'VirGLRenderer', library: 'libOSMesa_2121.so', note: 'Helper libs incomplete on arm64-v8a' },
  { id: 'mobileglues', label: 'MobileGlues (Plugin)', library: 'libMobileGlues.so', note: 'Requires external com.fcl.plugin.mobileglues' },
];

const RESOLUTION_PRESETS = [
  { label: '960×540', width: 960, height: 540 },
  { label: '1280×720 (HD)', width: 1280, height: 720 },
  { label: '1600×720', width: 1600, height: 720 },
  { label: '1920×1080 (FHD)', width: 1920, height: 1080 },
];

const FPS_PRESETS = [30, 45, 60, 90, 120, 144, 0];

const GC_OPTIONS: Array<{ id: GcProfile; label: string; flag: string; hint: string }> = [
  { id: 'G1GC', label: 'G1GC', flag: '-XX:+UseG1GC', hint: 'Recommended default for MC 1.17+' },
  { id: 'PARALLEL', label: 'ParallelGC', flag: '-XX:+UseParallelGC', hint: 'High throughput, longer pauses' },
  { id: 'SERIAL', label: 'SerialGC', flag: '-XX:+UseSerialGC', hint: 'Lowest overhead for 1 GB low-end' },
  { id: 'ZGC', label: 'ZGC', flag: '-XX:+UseZGC', hint: '64-bit ARM64 & Java 17+ only' },
];

const BG_OPTIONS: Array<{ id: BackgroundBehavior; label: string; desc: string }> = [
  { id: 'KEEP_ALIVE', label: 'Keep Alive', desc: 'Full speed in background (higher battery & heat)' },
  { id: 'THROTTLE_FPS', label: 'Throttle FPS (15)', desc: 'Caps loop to 15 FPS when app is hidden' },
  { id: 'SUSPEND_AUDIO', label: 'Suspend Audio', desc: 'Mutes OpenAL while preserving world tick' },
  { id: 'FREEZE_RENDER', label: 'Freeze Render', desc: 'Halts GL swap in background (lowest heat/RAM pressure)' },
];

const PRESET_META: Array<{ id: PerformancePreset; label: string; desc: string }> = [
  { id: 'LOW_END', label: 'Low End', desc: '3–4 GB / ARMv7 · minimal memory & heat' },
  { id: 'BALANCED', label: 'Balanced', desc: 'Recommended stability & smooth 60 FPS' },
  { id: 'PERFORMANCE', label: 'Performance', desc: 'Higher heap & 120 FPS for ARM64' },
  { id: 'CUSTOM', label: 'Custom', desc: 'User-tuned values (still safety-clamped)' },
];

const PHASE10_ARTIFACTS = [
  { file: 'nexora-phase10.patch', label: 'nexora-phase10.patch' },
  { file: 'NEXORA_PERFORMANCE.md', label: 'NEXORA_PERFORMANCE.md' },
  { file: 'NexoraPerformanceConfig.kt', label: 'NexoraPerformanceConfig.kt' },
];

function computeMemoryLimits(device: DeviceProfile) {
  const osReserveMb = Math.max(1280, Math.floor(device.totalRamMb * 0.35));
  const rawSafeMax = Math.max(MIN_RAM_MB, device.totalRamMb - osReserveMb);
  const safeMaxRamMb = device.is32BitAbi ? Math.min(rawSafeMax, ARMV7_HARD_CAP_MB) : rawSafeMax;
  return { osReserveMb, safeMaxRamMb };
}

function buildPresetConfig(preset: PerformancePreset, deviceId: string): PerformanceConfig {
  const device = DEVICE_PROFILES.find((d) => d.id === deviceId) ?? DEVICE_PROFILES[2];
  const { safeMaxRamMb } = computeMemoryLimits(device);
  const round64 = (n: number) => Math.max(MIN_RAM_MB, Math.round(n / 64) * 64);

  if (preset === 'LOW_END') {
    return {
      deviceId,
      preset: 'LOW_END',
      ramAllocationMb: Math.min(1024, safeMaxRamMb),
      resolutionWidth: 960,
      resolutionHeight: 540,
      renderScalePercent: 65,
      fpsLimit: 30,
      vsyncEnabled: true,
      rendererId: 'opengles2',
      customJavaArgs: '',
      gcProfile: 'SERIAL',
      xmsRatioPercent: 50,
      maxGcPauseMs: 100,
      stringDedupEnabled: false,
      capDirectMemory: true,
      backgroundBehavior: 'FREEZE_RENDER',
    };
  }
  if (preset === 'PERFORMANCE') {
    return {
      deviceId,
      preset: 'PERFORMANCE',
      ramAllocationMb: Math.min(round64(safeMaxRamMb * 0.85), safeMaxRamMb),
      resolutionWidth: 1600,
      resolutionHeight: 720,
      renderScalePercent: 100,
      fpsLimit: 120,
      vsyncEnabled: false,
      rendererId: device.is32BitAbi ? 'opengles3' : 'gallium_freedreno',
      customJavaArgs: '',
      gcProfile: 'G1GC',
      xmsRatioPercent: 75,
      maxGcPauseMs: 35,
      stringDedupEnabled: true,
      capDirectMemory: true,
      backgroundBehavior: 'SUSPEND_AUDIO',
    };
  }
  return {
    deviceId,
    preset: preset === 'CUSTOM' ? 'CUSTOM' : 'BALANCED',
    ramAllocationMb: Math.min(round64(safeMaxRamMb * 0.55), safeMaxRamMb),
    resolutionWidth: 1280,
    resolutionHeight: 720,
    renderScalePercent: 85,
    fpsLimit: 60,
    vsyncEnabled: true,
    rendererId: 'opengles3',
    customJavaArgs: '',
    gcProfile: 'G1GC',
    xmsRatioPercent: 50,
    maxGcPauseMs: 50,
    stringDedupEnabled: true,
    capDirectMemory: true,
    backgroundBehavior: 'THROTTLE_FPS',
  };
}

function validateConfig(config: PerformanceConfig): ValidationResult {
  const device = DEVICE_PROFILES.find((d) => d.id === config.deviceId) ?? DEVICE_PROFILES[2];
  const { osReserveMb, safeMaxRamMb } = computeMemoryLimits(device);
  const warnings: string[] = [];
  const blockedFlags: string[] = [];
  let wasAdjusted = false;

  const ramAllocationMb = Math.min(Math.max(config.ramAllocationMb, MIN_RAM_MB), safeMaxRamMb);
  if (ramAllocationMb !== config.ramAllocationMb) {
    wasAdjusted = true;
    warnings.push(
      `RAM allocation (${config.ramAllocationMb} MB) exceeds safe ceiling and is clamped to ${ramAllocationMb} MB for ${device.label}.`,
    );
  }

  const resolutionWidth = Math.min(Math.max(config.resolutionWidth || 1280, 320), 3840);
  const resolutionHeight = Math.min(Math.max(config.resolutionHeight || 720, 240), 2160);
  if (resolutionWidth !== config.resolutionWidth || resolutionHeight !== config.resolutionHeight) {
    wasAdjusted = true;
    warnings.push(`Resolution clamped to supported bounds (${resolutionWidth}×${resolutionHeight}).`);
  }

  const renderScalePercent = Math.min(Math.max(config.renderScalePercent, 25), 150);
  if (renderScalePercent !== config.renderScalePercent) wasAdjusted = true;

  const fpsLimit = config.fpsLimit === 0 ? 0 : Math.min(Math.max(config.fpsLimit, 15), 240);
  if (fpsLimit === 0 || fpsLimit > 120) {
    warnings.push('FPS above 120 or Unlimited increases thermal throttling and battery drain on mobile GPUs.');
  }
  if (config.vsyncEnabled && fpsLimit > 0 && fpsLimit < 45) {
    warnings.push('VSync combined with a low FPS cap may add slight input latency.');
  }

  const rendererValid = RENDERER_OPTIONS.some((r) => r.id === config.rendererId);
  const rendererId = rendererValid ? config.rendererId : 'opengles3';
  if (!rendererValid) {
    wasAdjusted = true;
    warnings.push('Unknown renderer reverted safely to Krypton Wrapper (opengles3).');
  }
  if (rendererId === 'mobileglues') {
    warnings.push('MobileGlues requires the external plugin com.fcl.plugin.mobileglues.');
  }
  if (rendererId === 'gallium_freedreno' && device.is32BitAbi) {
    warnings.push('Turnip Vulkan driver (libvulkan_freedreno.so) is arm64-v8a only; 32-bit falls back to OSMesa.');
  }
  if (rendererId === 'gallium_virgl' && !device.is32BitAbi) {
    warnings.push('VirGL helper libraries are incomplete on arm64-v8a in the upstream bundle.');
  }

  let gcProfile = config.gcProfile;
  if (gcProfile === 'ZGC' && (device.is32BitAbi || device.javaMajor < 17)) {
    gcProfile = 'G1GC';
    wasAdjusted = true;
    warnings.push('ZGC is unsupported on 32-bit ARMv7 or Java < 17; switched automatically to G1GC.');
  }

  const xmsRatioPercent = Math.min(Math.max(config.xmsRatioPercent, 25), 100);
  const maxGcPauseMs = Math.min(Math.max(config.maxGcPauseMs, 20), 200);

  const safeTokens: string[] = [];
  const rawArgs = config.customJavaArgs.trim().slice(0, 2048);
  if (rawArgs) {
    for (const token of rawArgs.split(/\s+/)) {
      const lower = token.toLowerCase();
      if (lower.startsWith('-xmx') || lower.startsWith('-xms')) {
        blockedFlags.push(token);
        wasAdjusted = true;
        warnings.push(`Blocked manual heap flag '${token}'; use RAM Allocation & Xms ratio controls.`);
      } else if (lower.startsWith('-xx:+use') && lower.endsWith('gc')) {
        blockedFlags.push(token);
        wasAdjusted = true;
        warnings.push(`Blocked conflicting GC flag '${token}'; use the JVM GC Profile selector.`);
      } else if (lower.startsWith('-javaagent:')) {
        blockedFlags.push(token);
        wasAdjusted = true;
        warnings.push(`Blocked potentially unsafe agent flag '${token}'.`);
      } else if (lower.startsWith('-dorg.lwjgl.opengl.libname=')) {
        blockedFlags.push(token);
        wasAdjusted = true;
        warnings.push(`Blocked manual renderer override '${token}'; use Renderer Selection.`);
      } else if (lower.includes('password=') || lower.includes('accesstoken')) {
        blockedFlags.push(token);
        wasAdjusted = true;
        warnings.push('Blocked sensitive credential flag inside custom Java arguments.');
      } else {
        safeTokens.push(token);
      }
    }
  }

  return {
    sanitized: {
      ...config,
      ramAllocationMb,
      resolutionWidth,
      resolutionHeight,
      renderScalePercent,
      fpsLimit,
      rendererId,
      customJavaArgs: safeTokens.join(' '),
      gcProfile,
      xmsRatioPercent,
      maxGcPauseMs,
    },
    warnings,
    blockedFlags,
    wasAdjusted,
    osReserveMb,
    safeMaxRamMb,
  };
}

function buildJvmCommand(config: PerformanceConfig): string {
  const xmsMb = Math.min(
    config.ramAllocationMb,
    Math.max(256, Math.round((config.ramAllocationMb * config.xmsRatioPercent) / 100)),
  );
  const gcFlag = GC_OPTIONS.find((g) => g.id === config.gcProfile)?.flag ?? '-XX:+UseG1GC';
  const args = [`-Xms${xmsMb}M`, `-Xmx${config.ramAllocationMb}M`, gcFlag];
  if (config.gcProfile === 'G1GC') {
    args.push(`-XX:MaxGCPauseMillis=${config.maxGcPauseMs}`);
    args.push('-XX:+UnlockExperimentalVMOptions');
    if (config.stringDedupEnabled) args.push('-XX:+UseStringDeduplication');
  }
  if (config.capDirectMemory) {
    const directCapMb = Math.min(1024, Math.max(256, Math.floor(config.ramAllocationMb / 2)));
    args.push(`-XX:MaxDirectMemorySize=${directCapMb}M`);
  }
  if (config.customJavaArgs.trim()) {
    args.push(config.customJavaArgs.trim());
  }
  return `java ${args.join(' ')}`;
}

function loadSavedState(): { config: PerformanceConfig; savedAt: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { config: buildPresetConfig('BALANCED', '6gb-arm64'), savedAt: null };
    }
    const parsed = JSON.parse(raw) as { config?: PerformanceConfig; savedAt?: string };
    if (!parsed.config || !parsed.config.deviceId) {
      return { config: buildPresetConfig('BALANCED', '6gb-arm64'), savedAt: null };
    }
    return {
      config: validateConfig(parsed.config).sanitized,
      savedAt: parsed.savedAt ?? null,
    };
  } catch {
    return { config: buildPresetConfig('BALANCED', '6gb-arm64'), savedAt: null };
  }
}

export function PerformanceTab() {
  const initial = useMemo(loadSavedState, []);
  const [config, setConfig] = useState<PerformanceConfig>(initial.config);
  const [savedAt, setSavedAt] = useState<string | null>(initial.savedAt);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const device = DEVICE_PROFILES.find((d) => d.id === config.deviceId) ?? DEVICE_PROFILES[2];
  const validation = useMemo(() => validateConfig(config), [config]);
  const sanitized = validation.sanitized;

  const effectiveWidth = Math.round((sanitized.resolutionWidth * sanitized.renderScalePercent) / 100);
  const effectiveHeight = Math.round((sanitized.resolutionHeight * sanitized.renderScalePercent) / 100);
  const freeRemainingMb = Math.max(
    0,
    device.totalRamMb - validation.osReserveMb - sanitized.ramAllocationMb,
  );
  const jvmCommand = useMemo(() => buildJvmCommand(sanitized), [sanitized]);

  const updateField = <K extends keyof PerformanceConfig>(
    key: K,
    value: PerformanceConfig[K],
    switchToCustom = true,
  ) => {
    setConfig((prev) => ({
      ...prev,
      [key]: value,
      preset: switchToCustom ? 'CUSTOM' : prev.preset,
    }));
  };

  const handleSelectDevice = (deviceId: string) => {
    setConfig((prev) => {
      const next = { ...prev, deviceId };
      return validateConfig(next).sanitized;
    });
    setToast('Device memory profile updated and RAM bounds re-validated.');
  };

  const handleSelectPreset = (preset: PerformancePreset) => {
    if (preset === 'CUSTOM') {
      setConfig((prev) => ({ ...prev, preset: 'CUSTOM' }));
      return;
    }
    const next = buildPresetConfig(preset, config.deviceId);
    setConfig(next);
    setToast(`Applied '${preset.replace('_', ' ')}' preset (validated for ${device.label}).`);
  };

  const handleSave = () => {
    const clean = validateConfig(config).sanitized;
    setConfig(clean);
    const ts = new Date().toLocaleString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ config: clean, savedAt: ts }));
      setSavedAt(ts);
      setToast('Performance settings validated and saved permanently.');
    } catch {
      setToast('Could not persist to localStorage (storage quota or private mode).');
    }
  };

  const handleExport = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedBy: 'Nexora Launcher Phase 10 Performance',
            exportedAt: new Date().toISOString(),
            deviceProfile: device,
            memoryLimits: {
              osReserveMb: validation.osReserveMb,
              safeMaxRamMb: validation.safeMaxRamMb,
            },
            config: sanitized,
            jvmCommand,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexora-performance-${sanitized.preset.toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setToast('Exported validated performance profile JSON.');
  };

  const osPct = (validation.osReserveMb / device.totalRamMb) * 100;
  const jvmPct = (sanitized.ramAllocationMb / device.totalRamMb) * 100;
  const freePct = Math.max(0, 100 - osPct - jvmPct);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Gauge className="w-4 h-4" aria-hidden="true" />
              <span>Phase 10 · Performance Settings</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              Memory Guardrails, Display Scaling, Renderer Selection &amp; JVM Tuning
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Validates every performance parameter against hardware memory limits before saving.
              Automatically reserves Android OS + GPU driver headroom, caps 32-bit ARMv7 heaps at{' '}
              <code className="font-mono text-[#E2E8F0]">2048 MB</code>, blocks conflicting or unsafe JVM flags, and
              supports <strong className="text-[#E2E8F0]">Low End</strong>,{' '}
              <strong className="text-[#E2E8F0]">Balanced</strong>,{' '}
              <strong className="text-[#E2E8F0]">Performance</strong>, and{' '}
              <strong className="text-[#E2E8F0]">Custom</strong> presets.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start shrink-0">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] bg-[#111827] border border-[#1F2937] rounded-lg hover:border-[#00E5FF]/60 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#00E5FF]" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Save Settings
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Active Preset', value: PRESET_META.find((p) => p.id === sanitized.preset)?.label ?? 'Custom' },
            { label: 'Safe RAM Ceiling', value: `${validation.safeMaxRamMb} MB` },
            { label: 'Effective Framebuffer', value: `${effectiveWidth}×${effectiveHeight}` },
            { label: 'Saved Status', value: savedAt ? 'Persisted' : 'Default' },
          ].map((stat) => (
            <div key={stat.label} className="border border-[#1F2937] rounded-md bg-[#111827] px-4 py-3">
              <div className="text-[11px] uppercase tracking-wider text-[#64748B]">{stat.label}</div>
              <div className="mt-1 text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Device Simulator + Preset Selector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <Smartphone className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
            <span>Target Device Memory Profile</span>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Simulate how <code className="font-mono">NexoraPerformanceManager.computeMemoryLimits()</code> clamps
            RAM and JVM flags per device class.
          </p>
          <div className="grid grid-cols-1 gap-2">
            {DEVICE_PROFILES.map((d) => {
              const active = d.id === device.id;
              const limits = computeMemoryLimits(d);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleSelectDevice(d.id)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-[#F8FAFC]'
                      : 'border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <span className="font-medium">{d.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#38BDF8]">
                    max {limits.safeMaxRamMb} MB
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <Zap className="w-4 h-4 text-[#A855F7]" aria-hidden="true" />
              <span>Performance Presets</span>
            </div>
            <button
              type="button"
              onClick={() => handleSelectPreset('BALANCED')}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Balanced
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PRESET_META.map((p) => {
              const active = sanitized.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'border-[#00E5FF] bg-[#00E5FF]/10'
                      : 'border-[#1F2937] bg-[#111827] hover:border-[#334155]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F8FAFC]">{p.label}</span>
                    {active && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00E5FF] text-[#002029] font-semibold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#94A3B8]">{p.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Stacked Memory Bar */}
          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#CBD5E1] font-medium">Memory Budget ({device.totalRamMb} MB total)</span>
              <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                OS {validation.osReserveMb} MB · JVM {sanitized.ramAllocationMb} MB · Free {freeRemainingMb} MB
              </span>
            </div>
            <div className="h-3.5 w-full rounded-full overflow-hidden bg-[#111827] border border-[#1F2937] flex">
              <div
                className="bg-amber-500/70 h-full transition-all"
                style={{ width: `${osPct}%` }}
                title="Android OS & GPU Driver Reserve"
              />
              <div
                className="bg-[#00E5FF] h-full transition-all"
                style={{ width: `${jvmPct}%` }}
                title="Allocated Minecraft JVM Heap"
              />
              <div
                className="bg-emerald-500/40 h-full transition-all"
                style={{ width: `${freePct}%` }}
                title="Remaining Headroom"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/70" /> OS &amp; Native Reserve
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#00E5FF]" /> JVM Heap (-Xmx)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/40" /> Safety Headroom
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Settings Grid (All 9 Settings) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Display & Rendering Card */}
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <Monitor className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
            <span>Memory, Display &amp; Renderer</span>
          </div>

          {/* 1. RAM Allocation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="ram-slider" className="text-[#CBD5E1] font-medium">
                1. RAM Allocation (-Xmx)
              </label>
              <span className="font-mono text-[#00E5FF] font-semibold tabular-nums">
                {sanitized.ramAllocationMb} MB / {validation.safeMaxRamMb} MB safe max
              </span>
            </div>
            <input
              id="ram-slider"
              type="range"
              min={MIN_RAM_MB}
              max={validation.safeMaxRamMb}
              step={64}
              value={sanitized.ramAllocationMb}
              onChange={(e) => updateField('ramAllocationMb', Number(e.target.value))}
              className="w-full accent-[#00E5FF]"
            />
            {device.is32BitAbi && (
              <div className="text-[11px] text-amber-300 font-mono">
                ARMv7 32-bit process cap enforced at 2048 MB to prevent native OOM crashes.
              </div>
            )}
          </div>

          {/* 2. Game Resolution */}
          <div className="space-y-2">
            <div className="text-xs text-[#CBD5E1] font-medium">2. Game Resolution</div>
            <div className="flex flex-wrap gap-1.5">
              {RESOLUTION_PRESETS.map((r) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => {
                    setConfig((prev) => ({
                      ...prev,
                      resolutionWidth: r.width,
                      resolutionHeight: r.height,
                      preset: 'CUSTOM',
                    }));
                  }}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    sanitized.resolutionWidth === r.width && sanitized.resolutionHeight === r.height
                      ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                      : 'border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="text-[11px] text-[#94A3B8] space-y-1">
                <span>Width (320–3840)</span>
                <input
                  type="number"
                  min={320}
                  max={3840}
                  value={config.resolutionWidth}
                  onChange={(e) => updateField('resolutionWidth', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
                />
              </label>
              <label className="text-[11px] text-[#94A3B8] space-y-1">
                <span>Height (240–2160)</span>
                <input
                  type="number"
                  min={240}
                  max={2160}
                  value={config.resolutionHeight}
                  onChange={(e) => updateField('resolutionHeight', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
                />
              </label>
            </div>
          </div>

          {/* 3. Render Scale */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="render-scale" className="text-[#CBD5E1] font-medium">
                3. Render Scale (25–150%)
              </label>
              <span className="font-mono text-[#00E5FF] tabular-nums">
                {sanitized.renderScalePercent}% → {effectiveWidth}×{effectiveHeight}
              </span>
            </div>
            <input
              id="render-scale"
              type="range"
              min={25}
              max={150}
              step={5}
              value={sanitized.renderScalePercent}
              onChange={(e) => updateField('renderScalePercent', Number(e.target.value))}
              className="w-full accent-[#00E5FF]"
            />
          </div>

          {/* 4. FPS Limit & 5. VSync */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs text-[#CBD5E1] font-medium">4. FPS Limit</div>
              <div className="flex flex-wrap gap-1.5">
                {FPS_PRESETS.map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => updateField('fpsLimit', fps)}
                    className={`px-2 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                      sanitized.fpsLimit === fps
                        ? 'border-[#A855F7] bg-[#A855F7]/15 text-[#E9D5FF]'
                        : 'border-[#1F2937] bg-[#111827] text-[#94A3B8]'
                    }`}
                  >
                    {fps === 0 ? 'MAX' : fps}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-[#CBD5E1] font-medium">5. VSync</div>
              <button
                type="button"
                role="switch"
                aria-checked={sanitized.vsyncEnabled}
                onClick={() => updateField('vsyncEnabled', !sanitized.vsyncEnabled)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-xs cursor-pointer ${
                  sanitized.vsyncEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-[#1F2937] bg-[#111827] text-[#94A3B8]'
                }`}
              >
                <span>{sanitized.vsyncEnabled ? 'Enabled (Tear-free)' : 'Disabled (Lowest latency)'}</span>
                <span className="font-mono text-[10px]">
                  {sanitized.vsyncEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* 6. Renderer Selection */}
          <div className="space-y-2">
            <label htmlFor="renderer-select" className="text-xs text-[#CBD5E1] font-medium block">
              6. Renderer Selection
            </label>
            <select
              id="renderer-select"
              value={sanitized.rendererId}
              onChange={(e) => updateField('rendererId', e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#111827] border border-[#1F2937] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
            >
              {RENDERER_OPTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} ({r.id})
                </option>
              ))}
            </select>
            {(() => {
              const r = RENDERER_OPTIONS.find((x) => x.id === sanitized.rendererId);
              return r ? (
                <div className="text-[11px] text-[#94A3B8] font-mono">
                  {r.library} · {r.note}
                  {r.maxMc ? ` · Max MC ${r.maxMc}` : ''}
                </div>
              ) : null;
            })()}
          </div>
        </div>

        {/* JVM, Java Args & Background Behavior Card */}
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <Cpu className="w-4 h-4 text-[#A855F7]" aria-hidden="true" />
            <span>Java Arguments, JVM &amp; Background Policy</span>
          </div>

          {/* 8. JVM Configuration */}
          <div className="space-y-3">
            <div className="text-xs text-[#CBD5E1] font-medium">8. JVM Garbage Collector &amp; Heap Tuning</div>
            <div className="grid grid-cols-2 gap-2">
              {GC_OPTIONS.map((g) => {
                const active = sanitized.gcProfile === g.id;
                const unsupported = g.id === 'ZGC' && (device.is32BitAbi || device.javaMajor < 17);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => updateField('gcProfile', g.id)}
                    className={`text-left px-3 py-2 rounded-md border text-xs cursor-pointer ${
                      active
                        ? 'border-[#A855F7] bg-[#A855F7]/15 text-[#F8FAFC]'
                        : 'border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-semibold">{g.label}</span>
                      {unsupported && <span className="text-[9px] font-mono text-amber-300">GUARD</span>}
                    </div>
                    <div className="text-[10px] text-[#64748B] mt-0.5">{g.hint}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">-Xms Ratio</span>
                  <span className="font-mono text-[#A855F7] tabular-nums">{sanitized.xmsRatioPercent}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  step={5}
                  value={sanitized.xmsRatioPercent}
                  onChange={(e) => updateField('xmsRatioPercent', Number(e.target.value))}
                  className="w-full accent-[#A855F7]"
                />
              </label>

              <label className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">MaxGCPauseMillis</span>
                  <span className="font-mono text-[#A855F7] tabular-nums">{sanitized.maxGcPauseMs} ms</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={200}
                  step={5}
                  value={sanitized.maxGcPauseMs}
                  onChange={(e) => updateField('maxGcPauseMs', Number(e.target.value))}
                  className="w-full accent-[#A855F7]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2 px-3 py-2 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sanitized.stringDedupEnabled}
                  onChange={(e) => updateField('stringDedupEnabled', e.target.checked)}
                  className="accent-[#00E5FF]"
                />
                <span>UseStringDeduplication</span>
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded border border-[#1F2937] bg-[#111827] text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sanitized.capDirectMemory}
                  onChange={(e) => updateField('capDirectMemory', e.target.checked)}
                  className="accent-[#00E5FF]"
                />
                <span>Cap MaxDirectMemorySize</span>
              </label>
            </div>
          </div>

          {/* 7. Custom Java Arguments */}
          <div className="space-y-2">
            <label htmlFor="java-args" className="text-xs text-[#CBD5E1] font-medium block">
              7. Custom Java Arguments (Sanitized)
            </label>
            <textarea
              id="java-args"
              rows={2}
              value={config.customJavaArgs}
              onChange={(e) => updateField('customJavaArgs', e.target.value)}
              placeholder="e.g. -Dfml.ignoreInvalidMinecraftCertificates=true"
              className="w-full p-2.5 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#E2E8F0] placeholder-[#64748B] focus:outline-none focus:border-[#00E5FF]"
            />
            <div className="text-[11px] text-[#64748B]">
              Blocks manual <code className="font-mono">-Xmx/-Xms</code>, conflicting{' '}
              <code className="font-mono">-XX:+Use*GC</code>, <code className="font-mono">-javaagent:</code>, and
              renderer overrides.
            </div>
          </div>

          {/* 9. Background Behavior */}
          <div className="space-y-2">
            <div className="text-xs text-[#CBD5E1] font-medium">9. Background Behavior</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BG_OPTIONS.map((bg) => {
                const active = sanitized.backgroundBehavior === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => updateField('backgroundBehavior', bg.id)}
                    className={`text-left px-3 py-2 rounded-md border text-xs cursor-pointer ${
                      active
                        ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-[#F8FAFC]'
                        : 'border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <div className="font-medium">{bg.label}</div>
                    <div className="text-[10px] text-[#64748B] mt-0.5">{bg.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Validation Status & Live Command Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <Terminal className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
              <span>Sanitized JVM Launch Preview</span>
            </div>
            <pre className="p-3.5 text-xs font-mono bg-[#07090F] border border-[#1F2937] rounded-md text-[#38BDF8] overflow-x-auto whitespace-pre-wrap break-all">
              {jvmCommand}
            </pre>
            {savedAt && (
              <div className="text-[11px] font-mono text-[#64748B]">
                Last saved locally: {savedAt}
              </div>
            )}
          </div>

          <div
            className={`border rounded-lg p-4 space-y-2 ${
              validation.blockedFlags.length > 0
                ? 'border-red-500/40 bg-red-500/5'
                : validation.warnings.length > 0
                  ? 'border-amber-500/30 bg-amber-500/5'
                  : 'border-emerald-500/30 bg-emerald-500/5'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              {validation.blockedFlags.length > 0 ? (
                <>
                  <ShieldAlert className="w-4 h-4 text-red-400" aria-hidden="true" />
                  <span className="text-red-200">
                    Risky JVM Flags Blocked ({validation.blockedFlags.length})
                  </span>
                </>
              ) : validation.warnings.length > 0 ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span className="text-amber-200">
                    Safety Warnings ({validation.warnings.length})
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-200">
                    Configuration Validated &amp; Safe for {device.label}
                  </span>
                </>
              )}
            </div>
            {validation.warnings.length > 0 && (
              <ul className="space-y-1 text-xs text-[#CBD5E1] list-disc pl-5">
                {validation.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3 self-start">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 10 Artifacts</h3>
          <div className="space-y-2.5">
            {PHASE10_ARTIFACTS.map((item) => (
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
          <p className="text-[11px] text-[#64748B] leading-relaxed pt-2 border-t border-[#1F2937]">
            Settings are validated on both save and load via <code className="font-mono">localStorage</code> here
            and <code className="font-mono">SharedPreferences</code> on Android.
          </p>
        </div>
      </section>
    </div>
  );
}
