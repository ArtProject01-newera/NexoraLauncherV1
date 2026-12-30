import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Gamepad2,
  Keyboard,
  MousePointerClick,
  ShieldCheck,
  Sliders,
  Smartphone,
  XCircle,
} from 'lucide-react';

interface FeatureAuditItem {
  feature: string;
  source: string;
  rangeOrDetail: string;
  status: 'Preserved' | 'Hardened';
}

const FEATURE_MATRIX: FeatureAuditItem[] = [
  {
    feature: 'Touch Controls',
    source: ':LayerController (55 files)',
    rangeOrDetail: 'Layered buttons, text widgets, visibility rules',
    status: 'Preserved',
  },
  {
    feature: 'Virtual Joystick',
    source: 'JoystickWidget.kt / JoystickData.kt',
    rangeOrDetail: 'Custom direction, trigger mode & style editor',
    status: 'Preserved',
  },
  {
    feature: 'Camera Movement',
    source: 'MouseLayout.kt / TouchInput.kt',
    rangeOrDetail: 'Slide/click look, gestures & optional gyroscope',
    status: 'Preserved',
  },
  {
    feature: 'Keyboard Support',
    source: ':InputMap (8 files) / LWJGLCharSender.kt',
    rangeOrDetail: 'Physical keyboard IME, LWJGL2 & GLFW mapping',
    status: 'Preserved',
  },
  {
    feature: 'Mouse Support',
    source: 'SwitchableMouseLayout.kt',
    rangeOrDetail: 'Cursor size 5–50, custom hotspots, physical mode',
    status: 'Preserved',
  },
  {
    feature: 'Gamepad Support',
    source: 'ui/control/gamepad/* + GamepadSettingsScreen',
    rangeOrDetail: 'Dead-zone 50–200, remapper UI, dual stick modes',
    status: 'Preserved',
  },
  {
    feature: 'Custom Button Layout',
    source: 'ControlEditor.kt / default_layout.json',
    rangeOrDetail: 'Schema v10: 5 layers, 23 buttons, 8 styles',
    status: 'Preserved',
  },
  {
    feature: 'Button Size & Opacity',
    source: 'ButtonSize.kt / AllSettings.controlsOpacity',
    rangeOrDetail: 'DP (16–250) or screen-height %, opacity 0–100',
    status: 'Preserved',
  },
  {
    feature: 'Sensitivity Settings',
    source: 'AllSettings.kt',
    rangeOrDetail: 'Cursor, capture, gamepad & gyro: 25–300%',
    status: 'Preserved',
  },
  {
    feature: 'Save Control Profiles',
    source: 'ControlManager.kt + NexoraControlGuard.kt',
    rangeOrDetail: 'Atomic .tmp write prevents profile loss on error',
    status: 'Hardened',
  },
  {
    feature: 'Import / Export Profiles',
    source: 'ControlManager.importControl + shareFile',
    rangeOrDetail: '5 MiB cap, max 64 layers / 1024 widgets, path check',
    status: 'Hardened',
  },
];

const SAMPLE_PROFILE = JSON.stringify(
  {
    info: { name: { default: 'default' }, author: { default: 'MovTery' }, versionName: '1.0' },
    layers: [
      { name: 'gui', visibilityType: 'always', normalButtons: [{}], joystickButtons: [], textBoxes: [] },
      { name: 'move', visibilityType: 'in_game', normalButtons: [{}, {}, {}, {}], joystickButtons: [{}], textBoxes: [] },
    ],
    styles: [],
    editorVersion: 10,
  },
  null,
  2,
);

interface ValidationResult {
  ok: boolean;
  message: string;
  layers?: number;
  widgets?: number;
  bytes?: number;
}

function validateProfileJson(raw: string): ValidationResult {
  const bytes = new Blob([raw]).size;
  if (bytes > 5 * 1024 * 1024) {
    return { ok: false, message: 'Exceeds 5 MiB import cap (MAX_PROFILE_BYTES).' };
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    return { ok: false, message: 'Payload is not a valid JSON object.' };
  }
  try {
    const parsed = JSON.parse(trimmed) as {
      layers?: Array<{
        normalButtons?: unknown[];
        joystickButtons?: unknown[];
        textBoxes?: unknown[];
      }>;
      editorVersion?: number;
    };
    const layers = Array.isArray(parsed.layers) ? parsed.layers : [];
    if (layers.length > 64) {
      return { ok: false, message: `Too many layers (${layers.length} > 64).` };
    }
    const widgets = layers.reduce(
      (sum, l) =>
        sum +
        (Array.isArray(l.normalButtons) ? l.normalButtons.length : 0) +
        (Array.isArray(l.joystickButtons) ? l.joystickButtons.length : 0) +
        (Array.isArray(l.textBoxes) ? l.textBoxes.length : 0),
      0,
    );
    if (widgets > 1024) {
      return { ok: false, message: `Too many widgets (${widgets} > 1024).` };
    }
    return {
      ok: true,
      message: `Valid profile (editorVersion=${parsed.editorVersion ?? 'n/a'}).`,
      layers: layers.length,
      widgets,
      bytes,
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Invalid JSON syntax.' };
  }
}

const PHASE8_FILES = [
  { file: 'nexora-phase8.patch', label: 'Phase 1–8 Patch (58 files)' },
  { file: 'NEXORA_CONTROL_SYSTEM.md', label: 'NEXORA_CONTROL_SYSTEM.md' },
  { file: 'NexoraControlGuard.kt', label: 'NexoraControlGuard.kt' },
  { file: 'ControlManager.kt', label: 'ControlManager.kt' },
];

export function ControlSystemTab() {
  const [buttonScale, setButtonScale] = useState(100);
  const [opacity, setOpacity] = useState(85);
  const [cursorSens, setCursorSens] = useState(100);
  const [deadZone, setDeadZone] = useState(100);
  const [inputMode, setInputMode] = useState<'touch' | 'gamepad' | 'kbmouse'>('touch');
  const [profileJson, setProfileJson] = useState(SAMPLE_PROFILE);

  const validation = validateProfileJson(profileJson);
  const scaledPx = Math.round(44 * (buttonScale / 100));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Gamepad2 className="w-4 h-4" aria-hidden="true" />
              <span>Phase 8 · Control System</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              Touch, Virtual Joystick, Keyboard, Mouse, Gamepad &amp; Safe Profiles
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Preserves the full native <code className="font-mono text-[#E2E8F0]">:LayerController</code> and{' '}
              <code className="font-mono text-[#E2E8F0]">:InputMap</code> input pipeline without breaking Android IME
              or game engine bindings. Adds <code className="font-mono text-[#E2E8F0]">NexoraControlGuard.kt</code>{' '}
              and atomic saves in <code className="font-mono text-[#E2E8F0]">ControlManager.kt</code> to protect
              profiles during import, export, saving, and deletion.
            </p>
          </div>
          <a
            href="/downloads/nexora-phase8.patch"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Phase 8 Patch
          </a>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'LayerController / InputMap', value: '55 / 8 files' },
            { label: 'Default Schema (v10)', value: '5 layers · 23 btns' },
            { label: 'Import Safety Cap', value: '5 MiB · 1024 widgets' },
            { label: 'Save Behavior', value: 'Atomic .tmp replace' },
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

      {/* Honest Device Testing Notice */}
      <div className="border border-amber-500/30 rounded-lg bg-amber-500/5 px-4 py-3 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-amber-100/90">
          Physical touch gestures, gyroscope camera look, USB/Bluetooth keyboards, mice, and gamepads require an
          Android device built with JDK/Android SDK/NDK. The preview below illustrates the real{' '}
          <code className="font-mono">AllSettings.kt</code> ranges and{' '}
          <code className="font-mono">NexoraControlGuard</code> validation rules statically.
        </p>
      </div>

      {/* Interactive Layout & Sensitivity Workbench */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Layout &amp; Input Mode Preview</h3>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Select input mode">
              {[
                { id: 'touch', label: 'Touch', Icon: Smartphone },
                { id: 'gamepad', label: 'Gamepad', Icon: Gamepad2 },
                { id: 'kbmouse', label: 'KB / Mouse', Icon: Keyboard },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInputMode(id as 'touch' | 'gamepad' | 'kbmouse')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${
                    inputMode === id
                      ? 'bg-[#00E5FF] text-[#002029] font-semibold'
                      : 'bg-[#111827] text-[#94A3B8] border border-[#1F2937] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-5 flex-1 flex flex-col">
            {/* Simulated viewport overlay schematic */}
            <div className="relative h-56 rounded-lg border border-[#1F2937] bg-[#07090F] overflow-hidden select-none">
              <div className="absolute top-2.5 left-3 text-[10px] font-mono text-[#64748B]">
                16:9 Overlay Schematic · opacity={opacity}% · scale={buttonScale}%
              </div>
              {inputMode === 'touch' && (
                <>
                  {/* Virtual Joystick */}
                  <div
                    className="absolute bottom-5 left-6 rounded-full border border-[#00E5FF]/60 bg-[#00E5FF]/10 flex items-center justify-center"
                    style={{
                      width: `${Math.round(scaledPx * 2.1)}px`,
                      height: `${Math.round(scaledPx * 2.1)}px`,
                      opacity: opacity / 100,
                    }}
                  >
                    <div
                      className="rounded-full bg-[#00E5FF]/50 border border-[#00E5FF]"
                      style={{
                        width: `${Math.round(scaledPx * 0.75)}px`,
                        height: `${Math.round(scaledPx * 0.75)}px`,
                      }}
                    />
                  </div>
                  {/* Right Action Cluster */}
                  <div
                    className="absolute bottom-6 right-6 flex items-end gap-2"
                    style={{ opacity: opacity / 100 }}
                  >
                    {['ATK', 'USE', 'JMP'].map((lbl) => (
                      <div
                        key={lbl}
                        className="rounded-md border border-[#A855F7]/70 bg-[#A855F7]/15 flex items-center justify-center font-mono text-[10px] font-semibold text-[#F8FAFC]"
                        style={{ width: `${scaledPx}px`, height: `${scaledPx}px` }}
                      >
                        {lbl}
                      </div>
                    ))}
                  </div>
                  {/* Top GUI button */}
                  <div
                    className="absolute top-3 right-3 px-2.5 py-1 rounded border border-[#1F2937] bg-[#111827] font-mono text-[10px] text-[#E2E8F0]"
                    style={{ opacity: opacity / 100 }}
                  >
                    GUI
                  </div>
                </>
              )}
              {inputMode === 'gamepad' && (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-6">
                  <Gamepad2 className="w-8 h-8 text-[#A855F7]" aria-hidden="true" />
                  <div className="text-xs font-mono text-[#F8FAFC]">
                    Left Stick Move · Right Stick Look · Dead-Zone {deadZone}%
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Camera/Cursor sensitivity: {cursorSens}% (range 25–300%)
                  </div>
                </div>
              )}
              {inputMode === 'kbmouse' && (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-6">
                  <MousePointerClick className="w-8 h-8 text-[#00E5FF]" aria-hidden="true" />
                  <div className="text-xs font-mono text-[#F8FAFC]">
                    Physical Keyboard &amp; Mouse Capture · Sensitivity {cursorSens}%
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    Routes directly through :InputMap and LWJGL CallbackBridge
                  </div>
                </div>
              )}
            </div>

            {/* Sliders aligned to AllSettings.kt bounds */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Button Size Scale</span>
                  <span className="font-mono text-[#00E5FF] tabular-nums">{buttonScale}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={140}
                  value={buttonScale}
                  onChange={(e) => setButtonScale(Number(e.target.value))}
                  className="w-full accent-[#00E5FF]"
                />
              </label>

              <label className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Controls Opacity (0–100)</span>
                  <span className="font-mono text-[#00E5FF] tabular-nums">{opacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="w-full accent-[#00E5FF]"
                />
              </label>

              <label className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Sensitivity (25–300%)</span>
                  <span className="font-mono text-[#A855F7] tabular-nums">{cursorSens}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={300}
                  value={cursorSens}
                  onChange={(e) => setCursorSens(Number(e.target.value))}
                  className="w-full accent-[#A855F7]"
                />
              </label>

              <label className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Gamepad Dead-Zone (50–200)</span>
                  <span className="font-mono text-[#A855F7] tabular-nums">{deadZone}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={200}
                  value={deadZone}
                  onChange={(e) => setDeadZone(Number(e.target.value))}
                  className="w-full accent-[#A855F7]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Profile JSON Guard Tester */}
        <div className="lg:col-span-5 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#A855F7]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Profile Import Guard (<code className="font-mono text-xs">NexoraControlGuard</code>)
            </h3>
          </div>
          <label htmlFor="profile-json-input" className="text-xs text-[#94A3B8]">
            Paste or edit a <code className="font-mono">.json</code> control profile to verify bounds:
          </label>
          <textarea
            id="profile-json-input"
            value={profileJson}
            onChange={(e) => setProfileJson(e.target.value)}
            rows={10}
            className="w-full flex-1 p-3 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#E2E8F0] focus:outline-none focus:border-[#00E5FF]"
          />
          <div
            className={`rounded-md border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
              validation.ok
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200'
                : 'border-red-500/30 bg-red-500/5 text-red-200'
            }`}
          >
            {validation.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-0.5">
              <div className="font-medium">{validation.message}</div>
              {validation.ok && (
                <div className="font-mono text-[11px] text-emerald-300/80 tabular-nums">
                  layers={validation.layers}/64 · widgets={validation.widgets}/1024 · bytes={validation.bytes}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full Feature Matrix + Phase 8 Artifacts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1F2937]">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">All 11 Control Features Mapped to Upstream</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-[#64748B]">
                  <th className="py-2.5 px-5 font-medium">Feature</th>
                  <th className="py-2.5 pr-4 font-medium">Source Module</th>
                  <th className="py-2.5 pr-4 font-medium">Details / Bounds</th>
                  <th className="py-2.5 pr-5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70">
                {FEATURE_MATRIX.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#111827]/60">
                    <td className="py-2.5 px-5 font-medium text-[#F1F5F9] whitespace-nowrap">{row.feature}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-[#94A3B8]">{row.source}</td>
                    <td className="py-2.5 pr-4 text-[#CBD5E1]">{row.rangeOrDetail}</td>
                    <td
                      className={`py-2.5 pr-5 font-mono text-[11px] uppercase whitespace-nowrap ${
                        row.status === 'Hardened' ? 'text-[#00E5FF]' : 'text-emerald-300'
                      }`}
                    >
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3 self-start">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 8 Artifacts</h3>
          <div className="space-y-2.5">
            {PHASE8_FILES.map((item) => (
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
        </div>
      </section>
    </div>
  );
}
