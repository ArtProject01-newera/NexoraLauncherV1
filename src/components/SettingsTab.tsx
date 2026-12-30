import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Download,
  Gamepad2,
  Gauge,
  Globe,
  HardDrive,
  Info,
  Laptop,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Scale,
  Settings,
  ShieldCheck,
  Sliders,
  Sun,
  Terminal,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { AuditData } from '../types/audit';

export type ThemeMode = 'DARK' | 'LIGHT' | 'SYSTEM';
export type AccentColor = 'CYAN' | 'PURPLE' | 'EMERALD';
export type UiDensity = 'COMPACT' | 'COMFORTABLE' | 'SPACIOUS';

export interface NexoraSettingsState {
  themeMode: ThemeMode;
  accentColor: AccentColor;
  languageTag: string;
  uiDensity: UiDensity;
  fontScalePercent: number;
  reduceMotion: boolean;
  autoSelectJavaForMc: boolean;
  showArmv7JnaWarning: boolean;
  autoVerifySha1: boolean;
  closeLauncherOnGameStart: boolean;
  confirmBeforeDelete: boolean;
  hapticControlsFeedback: boolean;
  thermalThrottleWarning: boolean;
  preferSafPicker: boolean;
  autoBackupBeforeRestore: boolean;
  notifyDownloadComplete: boolean;
  notifyCrashReportReady: boolean;
  notifyUpdateCheck: boolean;
  silentBackgroundNotifications: boolean;
  accountExpiryCheck: boolean;
}

export const SETTINGS_STORAGE_KEY = 'nexora_phase12_settings_v1';

export const DEFAULT_NEXORA_SETTINGS: NexoraSettingsState = {
  themeMode: 'DARK',
  accentColor: 'CYAN',
  languageTag: 'en',
  uiDensity: 'COMFORTABLE',
  fontScalePercent: 100,
  reduceMotion: false,
  autoSelectJavaForMc: true,
  showArmv7JnaWarning: true,
  autoVerifySha1: true,
  closeLauncherOnGameStart: false,
  confirmBeforeDelete: true,
  hapticControlsFeedback: true,
  thermalThrottleWarning: true,
  preferSafPicker: true,
  autoBackupBeforeRestore: true,
  notifyDownloadComplete: true,
  notifyCrashReportReady: true,
  notifyUpdateCheck: false,
  silentBackgroundNotifications: false,
  accountExpiryCheck: true,
};

const ACCENT_HEX: Record<AccentColor, string> = {
  CYAN: '#00E5FF',
  PURPLE: '#A855F7',
  EMERALD: '#10B981',
};

export function loadNexoraSettings(): NexoraSettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_NEXORA_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<NexoraSettingsState>;
    const fontScale =
      typeof parsed.fontScalePercent === 'number'
        ? Math.min(Math.max(parsed.fontScalePercent, 85), 125)
        : 100;
    return {
      ...DEFAULT_NEXORA_SETTINGS,
      ...parsed,
      fontScalePercent: fontScale,
    };
  } catch {
    return DEFAULT_NEXORA_SETTINGS;
  }
}

export function applyThemeAndPrefs(state: NexoraSettingsState) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolvedDark =
    state.themeMode === 'DARK' || (state.themeMode === 'SYSTEM' && prefersDark);

  root.classList.toggle('dark', resolvedDark);
  root.classList.toggle('light', !resolvedDark);
  root.classList.toggle('reduce-motion', state.reduceMotion);
  root.style.setProperty('--nexora-accent', ACCENT_HEX[state.accentColor] ?? '#00E5FF');
  root.style.fontSize = `${state.fontScalePercent}%`;
}

type SettingsSection =
  | 'appearance'
  | 'theme'
  | 'language'
  | 'account'
  | 'java'
  | 'game'
  | 'controls'
  | 'performance'
  | 'storage'
  | 'notifications'
  | 'about'
  | 'licenses';

const SECTIONS: Array<{ id: SettingsSection; label: string; Icon: typeof Settings }> = [
  { id: 'appearance', label: 'Appearance', Icon: Sliders },
  { id: 'theme', label: 'Theme', Icon: Palette },
  { id: 'language', label: 'Language', Icon: Globe },
  { id: 'account', label: 'Account', Icon: UserCheck },
  { id: 'java', label: 'Java Runtime', Icon: Terminal },
  { id: 'game', label: 'Game Settings', Icon: ShieldCheck },
  { id: 'controls', label: 'Controls', Icon: Gamepad2 },
  { id: 'performance', label: 'Performance', Icon: Gauge },
  { id: 'storage', label: 'Storage', Icon: HardDrive },
  { id: 'notifications', label: 'Notifications', Icon: Bell },
  { id: 'about', label: 'About', Icon: Info },
  { id: 'licenses', label: 'Open-source licenses', Icon: Scale },
];

const LANGUAGES = [
  { tag: 'en', label: 'English', native: 'English' },
  { tag: 'id', label: 'Indonesian', native: 'Bahasa Indonesia' },
  { tag: 'ja', label: 'Japanese', native: '日本語' },
  { tag: 'es', label: 'Spanish', native: 'Español' },
  { tag: 'de', label: 'German', native: 'Deutsch' },
  { tag: 'zh', label: 'Chinese', native: '简体中文' },
];

const LICENSES = [
  { name: 'Nexora Launcher', license: 'GPL-3.0', author: 'Nexora Team (2026)', role: 'Fork & Phase 1–12 enhancements' },
  { name: 'ZalithLauncher2Plus', license: 'GPL-3.0', author: 'Star1xr', role: 'Upstream fork base' },
  { name: 'ZalithLauncher 2', license: 'GPL-3.0', author: 'MovTery (2025)', role: 'Core Android launcher & UI modules' },
  { name: 'PojavLauncher', license: 'LGPL-3.0', author: 'PojavLauncherTeam', role: 'JVM launch bridge & EGL/input layer' },
  { name: 'LWJGL 3', license: 'BSD-3-Clause', author: 'LWJGL Team', role: 'OpenGL / OpenAL / GLFW bindings' },
  { name: 'OpenAL Soft', license: 'LGPL-2.0+', author: 'Chris Robinson', role: '3D audio backend' },
  { name: 'GL4ES / NGGL4ES', license: 'MIT', author: 'ptitSeb / Krypton', role: 'OpenGL-to-GLES translation wrappers' },
  { name: 'Mesa (Freedreno / Panfrost / Zink)', license: 'MIT', author: 'Mesa 3D', role: 'Vulkan & Gallium drivers' },
  { name: 'Lucide Icons', license: 'ISC', author: 'Lucide Contributors', role: 'UI iconography' },
];

const PHASE12_ARTIFACTS = [
  { file: 'nexora-phase12.patch', label: 'nexora-phase12.patch' },
  { file: 'NEXORA_SETTINGS.md', label: 'NEXORA_SETTINGS.md' },
  { file: 'NexoraPreferences.kt', label: 'NexoraPreferences.kt' },
];

interface ToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

function ToggleRow({ label, desc, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-[#1F2937]/70 last:border-b-0">
      <div className="space-y-0.5">
        <div className="text-sm font-medium text-[#F8FAFC]">{label}</div>
        <div className="text-xs text-[#94A3B8]">{desc}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`shrink-0 px-3 py-1.5 text-[11px] font-mono rounded-md border transition-colors cursor-pointer ${
          checked
            ? 'border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF]'
            : 'border-[#1F2937] bg-[#111827] text-[#94A3B8]'
        }`}
      >
        {checked ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}

interface SettingsTabProps {
  auditData: AuditData;
  onNavigate: (tab: string) => void;
  settings: NexoraSettingsState;
  onChangeSettings: (next: NexoraSettingsState) => void;
}

export function SettingsTab({
  auditData,
  onNavigate,
  settings,
  onChangeSettings,
}: SettingsTabProps) {
  const [section, setSection] = useState<SettingsSection>('theme');
  const [toast, setToast] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const update = <K extends keyof NexoraSettingsState>(key: K, value: NexoraSettingsState[K]) => {
    const next = { ...settings, [key]: value };
    onChangeSettings(next);
  };

  const handleSave = () => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      setToast('Nexora preferences saved permanently (upstream config untouched).');
    } catch {
      setToast('Could not save preferences in this browser context.');
    }
  };

  const handleExport = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            namespace: 'nexora_app_preferences',
            exportedAt: new Date().toISOString(),
            settings,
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
    a.download = 'nexora-preferences.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setToast('Exported nexora-preferences.json.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { settings?: Partial<NexoraSettingsState> } & Partial<NexoraSettingsState>;
      const incoming = parsed.settings ?? parsed;
      const merged: NexoraSettingsState = {
        ...DEFAULT_NEXORA_SETTINGS,
        ...settings,
        ...incoming,
        fontScalePercent: Math.min(Math.max(Number(incoming.fontScalePercent ?? settings.fontScalePercent), 85), 125),
      };
      onChangeSettings(merged);
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
      setToast(`Imported preferences from '${file.name}'.`);
    } catch {
      setToast('Invalid preferences JSON file.');
    }
  };

  const handleConfirmReset = () => {
    onChangeSettings(DEFAULT_NEXORA_SETTINGS);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_NEXORA_SETTINGS));
    } catch {
      // ignore
    }
    setResetOpen(false);
    setToast('Reset only Nexora preferences. Upstream Zalith settings remain intact.');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Settings className="w-4 h-4" aria-hidden="true" />
              <span>Phase 12 · Settings</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              Nexora Launcher Preferences, Dark/Light Theme &amp; Licenses
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Stores preferences in an isolated namespace (
              <code className="font-mono text-[#E2E8F0]">nexora_app_preferences</code> on Android,{' '}
              <code className="font-mono text-[#E2E8F0]">localStorage</code> here) so upstream Zalith{' '}
              <code className="font-mono text-[#E2E8F0]">AllSettings</code> keys, profiles, and worlds are never
              overwritten. Switch smoothly between <strong className="text-[#E2E8F0]">Dark Mode</strong> and{' '}
              <strong className="text-[#E2E8F0]">Light Mode</strong> below.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 self-start shrink-0">
            <input ref={importRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] border border-[#1F2937] rounded-lg text-[#E2E8F0] hover:border-[#00E5FF]/50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#00E5FF]" />
              Import
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] border border-[#1F2937] rounded-lg text-[#E2E8F0] hover:border-[#00E5FF]/50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#00E5FF]" />
              Export
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#00E5FF] text-[#002029] rounded-lg hover:bg-[#67E8F9] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 12-Menu Settings Layout */}
      <section className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-2 space-y-0.5">
          {SECTIONS.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E293B] text-[#00E5FF] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#111827]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-[#1F2937]">
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Nexora Prefs
            </button>
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6 space-y-5">
          {/* 1. Appearance */}
          {section === 'appearance' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#F8FAFC]">Appearance</h3>
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#CBD5E1]">UI Density</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['COMPACT', 'COMFORTABLE', 'SPACIOUS'] as UiDensity[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => update('uiDensity', d)}
                      className={`px-3 py-2.5 text-xs rounded-md border cursor-pointer ${
                        settings.uiDensity === d
                          ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF] font-semibold'
                          : 'border-[#1F2937] bg-[#111827] text-[#94A3B8]'
                      }`}
                    >
                      {d.charAt(0) + d.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#CBD5E1] font-medium">Font Scale (85%–125%)</span>
                  <span className="font-mono text-[#00E5FF] tabular-nums">
                    {settings.fontScalePercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={85}
                  max={125}
                  step={5}
                  value={settings.fontScalePercent}
                  onChange={(e) => update('fontScalePercent', Number(e.target.value))}
                  className="w-full accent-[#00E5FF]"
                />
              </label>

              <ToggleRow
                label="Reduce Motion"
                desc="Minimizes UI transitions and animations across launcher screens."
                checked={settings.reduceMotion}
                onChange={(v) => update('reduceMotion', v)}
              />
            </div>
          )}

          {/* 2. Theme */}
          {section === 'theme' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-semibold text-[#F8FAFC]">Theme</h3>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Changes apply immediately across the entire Nexora Launcher workbench and persist on reload.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'DARK' as ThemeMode, label: 'Dark Mode', desc: 'Deep dark launcher palette', Icon: Moon },
                  { id: 'LIGHT' as ThemeMode, label: 'Light Mode', desc: 'Crisp high-contrast daylight UI', Icon: Sun },
                  { id: 'SYSTEM' as ThemeMode, label: 'System Default', desc: 'Follows device preference', Icon: Laptop },
                ].map(({ id, label, desc, Icon }) => {
                  const active = settings.themeMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => update('themeMode', id)}
                      className={`text-left p-4 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? 'border-[#00E5FF] bg-[#00E5FF]/10'
                          : 'border-[#1F2937] bg-[#111827] hover:border-[#334155]'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? 'text-[#00E5FF]' : 'text-[#94A3B8]'}`} />
                      <div className="text-sm font-semibold text-[#F8FAFC]">{label}</div>
                      <div className="text-[11px] text-[#94A3B8]">{desc}</div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-[#CBD5E1]">Accent Color</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'CYAN' as AccentColor, label: 'Electric Cyan', hex: '#00E5FF' },
                    { id: 'PURPLE' as AccentColor, label: 'Neon Purple', hex: '#A855F7' },
                    { id: 'EMERALD' as AccentColor, label: 'Emerald', hex: '#10B981' },
                  ].map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => update('accentColor', a.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs rounded-md border cursor-pointer ${
                        settings.accentColor === a.id
                          ? 'border-[#00E5FF] bg-[#111827] text-[#F8FAFC] font-semibold'
                          : 'border-[#1F2937] bg-[#111827] text-[#94A3B8]'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: a.hex }} />
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. Language */}
          {section === 'language' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#F8FAFC]">Language</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.tag}
                    type="button"
                    onClick={() => update('languageTag', lang.tag)}
                    className={`flex items-center justify-between px-4 py-3 rounded-md border text-xs cursor-pointer ${
                      settings.languageTag === lang.tag
                        ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-[#F8FAFC]'
                        : 'border-[#1F2937] bg-[#111827] text-[#94A3B8]'
                    }`}
                  >
                    <span className="font-medium">{lang.native}</span>
                    <span className="font-mono text-[10px] uppercase">{lang.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4. Account */}
          {section === 'account' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F8FAFC]">Account</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('accounts')}
                  className="inline-flex items-center gap-1 text-xs text-[#00E5FF] cursor-pointer"
                >
                  Open Account System <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <ToggleRow
                label="Check Token Expiry Before Launch"
                desc="Prompts Microsoft OAuth refresh before entering online servers."
                checked={settings.accountExpiryCheck}
                onChange={(v) => update('accountExpiryCheck', v)}
              />
            </div>
          )}

          {/* 5. Java Runtime */}
          {section === 'java' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F8FAFC]">Java Runtime</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('javaruntime')}
                  className="inline-flex items-center gap-1 text-xs text-[#00E5FF] cursor-pointer"
                >
                  Open Java Runtime <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <ToggleRow
                label="Auto-Select Compatible Java"
                desc="Matches Minecraft version to JRE 8 / 17 / 21 / 25 automatically."
                checked={settings.autoSelectJavaForMc}
                onChange={(v) => update('autoSelectJavaForMc', v)}
              />
              <ToggleRow
                label="Show ARMv7 JNA Warning"
                desc="Warns when 32-bit ARMv7 runtimes may hit native compatibility limits."
                checked={settings.showArmv7JnaWarning}
                onChange={(v) => update('showArmv7JnaWarning', v)}
              />
            </div>
          )}

          {/* 6. Game Settings */}
          {section === 'game' && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-[#F8FAFC]">Game Settings</h3>
              <ToggleRow
                label="Auto-Verify SHA-1 Integrity"
                desc="Verifies downloaded JARs and libraries against official Mojang metadata."
                checked={settings.autoVerifySha1}
                onChange={(v) => update('autoVerifySha1', v)}
              />
              <ToggleRow
                label="Close Launcher on Game Start"
                desc="Frees launcher UI memory on low-RAM Android devices after launching."
                checked={settings.closeLauncherOnGameStart}
                onChange={(v) => update('closeLauncherOnGameStart', v)}
              />
              <ToggleRow
                label="Confirm Before Deleting Files"
                desc="Keeps explicit confirmation dialogs enabled for mods, packs, and worlds."
                checked={settings.confirmBeforeDelete}
                onChange={(v) => update('confirmBeforeDelete', v)}
              />
            </div>
          )}

          {/* 7. Controls */}
          {section === 'controls' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F8FAFC]">Controls</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('controls')}
                  className="inline-flex items-center gap-1 text-xs text-[#00E5FF] cursor-pointer"
                >
                  Open Control System <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <ToggleRow
                label="Haptic Button Feedback"
                desc="Subtle vibration when tapping virtual on-screen control buttons."
                checked={settings.hapticControlsFeedback}
                onChange={(v) => update('hapticControlsFeedback', v)}
              />
            </div>
          )}

          {/* 8. Performance */}
          {section === 'performance' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F8FAFC]">Performance</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('performance')}
                  className="inline-flex items-center gap-1 text-xs text-[#00E5FF] cursor-pointer"
                >
                  Open Performance <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <ToggleRow
                label="Thermal Throttling Warning"
                desc="Alerts when FPS limit exceeds 120 or Unlimited on mobile GPUs."
                checked={settings.thermalThrottleWarning}
                onChange={(v) => update('thermalThrottleWarning', v)}
              />
            </div>
          )}

          {/* 9. Storage */}
          {section === 'storage' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#F8FAFC]">Storage</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('filemanager')}
                  className="inline-flex items-center gap-1 text-xs text-[#00E5FF] cursor-pointer"
                >
                  Open File Manager <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <ToggleRow
                label="Prefer Storage Access Framework (SAF)"
                desc="Uses FolderProvider & system pickers instead of broad storage permissions."
                checked={settings.preferSafPicker}
                onChange={(v) => update('preferSafPicker', v)}
              />
              <ToggleRow
                label="Auto-Backup Before World Restore"
                desc="Creates a pre-restore safety snapshot before overwriting any world."
                checked={settings.autoBackupBeforeRestore}
                onChange={(v) => update('autoBackupBeforeRestore', v)}
              />
            </div>
          )}

          {/* 10. Notifications */}
          {section === 'notifications' && (
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-[#F8FAFC]">Notifications</h3>
              <ToggleRow
                label="Download Complete"
                desc="Notify when versions, mods, or runtime archives finish installing."
                checked={settings.notifyDownloadComplete}
                onChange={(v) => update('notifyDownloadComplete', v)}
              />
              <ToggleRow
                label="Crash Report Ready"
                desc="Notify when a sanitized crash log copy is ready to inspect or share."
                checked={settings.notifyCrashReportReady}
                onChange={(v) => update('notifyCrashReportReady', v)}
              />
              <ToggleRow
                label="Update Check Reminder"
                desc="Periodically check for new Nexora Launcher releases."
                checked={settings.notifyUpdateCheck}
                onChange={(v) => update('notifyUpdateCheck', v)}
              />
              <ToggleRow
                label="Silent Background Alerts"
                desc="Suppress notification sound and vibration during background tasks."
                checked={settings.silentBackgroundNotifications}
                onChange={(v) => update('silentBackgroundNotifications', v)}
              />
            </div>
          )}

          {/* 11. About */}
          {section === 'about' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#F8FAFC]">About Nexora Launcher</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  { label: 'Application Name', value: 'Nexora Launcher' },
                  { label: 'Application ID', value: auditData.nexora.applicationId },
                  { label: 'Workbench Phase', value: 'Phase 1–12 Complete' },
                  { label: 'License', value: 'GNU GPL v3.0' },
                  { label: 'Upstream Base', value: 'Star1xr/ZalithLauncher2Plus' },
                  { label: 'Commit SHA', value: auditData.upstream.commitSha.slice(0, 12) },
                ].map((item) => (
                  <div key={item.label} className="border border-[#1F2937] rounded-md bg-[#111827] px-3.5 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#64748B]">{item.label}</div>
                    <div className="mt-1 font-mono text-[#F8FAFC]">{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. Open-source licenses */}
          {section === 'licenses' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#F8FAFC]">Open-source Licenses</h3>
              <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-lg bg-[#111827]">
                {LICENSES.map((lic) => (
                  <div key={lic.name} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-[#F8FAFC]">{lic.name}</div>
                      <div className="text-xs text-[#94A3B8]">
                        {lic.author} · {lic.role}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-[#1F2937] bg-[#0D131F] text-[#38BDF8] self-start sm:self-center">
                      {lic.license}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Phase 12 Artifacts */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 12 Artifacts</h3>
          <span className="text-[11px] font-mono text-[#64748B]">Isolated nexora_app_preferences</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {PHASE12_ARTIFACTS.map((item) => (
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
      </section>

      {/* Reset Confirmation Modal */}
      {resetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md border border-red-500/40 rounded-lg bg-[#0D131F] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#F8FAFC]">Reset Nexora Preferences?</h4>
                <p className="text-xs text-[#94A3B8]">
                  Only Nexora UI, theme, language, and notification settings will be reset. Upstream Zalith
                  configuration, control profiles, accounts, and worlds stay untouched.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetOpen(false)}
                className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-3.5 py-1.5 text-xs font-medium bg-red-600 text-white rounded cursor-pointer"
              >
                Reset Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
