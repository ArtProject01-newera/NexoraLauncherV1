import { useState } from 'react';
import { Check, Copy, Download, Monitor, Smartphone } from 'lucide-react';

const NEXORA_ICON_URL = '/src/assets/images/nexora_app_icon_1798647186274.jpg';
const NEXORA_BACKDROP_URL = '/src/assets/images/nexora_welcome_backdrop_1798647187057.jpg';

const PALETTE_TOKENS = [
  { role: 'Primary', name: 'Electric Cyan', hex: '#00E5FF', sampleText: 'text-[#002029]' },
  { role: 'Secondary', name: 'Neon Purple', hex: '#A855F7', sampleText: 'text-white' },
  { role: 'Background', name: 'Deep Dark', hex: '#07090F', sampleText: 'text-[#F8FAFC]' },
  { role: 'Surface', name: 'Obsidian', hex: '#0D111A', sampleText: 'text-[#F8FAFC]' },
  { role: 'Elevated', name: 'Slate Card', hex: '#131926', sampleText: 'text-[#F8FAFC]' },
  { role: 'Outline', name: 'Hairline', hex: '#2A354D', sampleText: 'text-[#F8FAFC]' },
  { role: 'Text Primary', name: 'White', hex: '#F8FAFC', sampleText: 'text-[#07090F]' },
  { role: 'Text Secondary', name: 'Gray', hex: '#94A3B8', sampleText: 'text-[#07090F]' },
];

type PreviewScreen = 'splash' | 'loading' | 'welcome' | 'about';

export function BrandingTab() {
  const [screen, setScreen] = useState<PreviewScreen>('welcome');
  const [device, setDevice] = useState<'tablet' | 'phone'>('tablet');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [simCompleted, setSimCompleted] = useState(3);
  const totalTasks = 5;

  const copyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1400);
    } catch {
      setCopiedHex(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header row with direct Phase 2 downloads */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[#F8FAFC]">Nexora Visual Identity &amp; Compose Previews</h2>
          <p className="text-xs text-[#94A3B8] max-w-2xl leading-relaxed">
            Custom launcher icons, Material Design 3 Electric Cyan / Neon Purple / Deep Dark palette, non-blocking Splash &amp;
            Loading screens, responsive Welcome screen, and About Nexora attribution implemented in the forked Kotlin/XML source.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/downloads/nexora-phase2.patch"
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Phase 2 Patch
          </a>
          <a
            href="/downloads/NEXORA_BRANDING.md"
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E2E8F0] bg-[#111827] border border-[#1F2937] rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap"
          >
            Brand Spec
          </a>
        </div>
      </div>

      {/* App Icons & Vector Adaptive Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="border border-[#1F2937] rounded-lg bg-[#0D111A] p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Launcher Icon Suite</h3>
            <span className="text-xs text-[#94A3B8]">Adaptive · Round · Monochrome · 5 DPI mipmaps</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-[22%] overflow-hidden border border-[#2A354D] bg-[#07090F]">
                <img
                  src={NEXORA_ICON_URL}
                  alt="Nexora Launcher squircle app icon"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="text-xs text-[#94A3B8]">Adaptive</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-full overflow-hidden border border-[#2A354D] bg-[#07090F]">
                <img
                  src={NEXORA_ICON_URL}
                  alt="Nexora Launcher round app icon"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="text-xs text-[#94A3B8]">Round</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-[22%] border border-[#2A354D] bg-[#07090F] flex items-center justify-center">
                <svg viewBox="0 0 108 108" className="w-16 h-16" aria-label="Vector adaptive icon preview">
                  <defs>
                    <linearGradient id="nxGrad" x1="24" y1="16" x2="84" y2="92" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#00E5FF" />
                      <stop offset="50%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#A855F7" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M54,16 L84,33 L84,75 L54,92 L24,75 L24,33 Z"
                    fill="#0D111A"
                    stroke="url(#nxGrad)"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M37,71 L37,37 L44.5,37 L63.5,60.5 L63.5,37 L71,37 L71,71 L63.5,71 L44.5,47.5 L44.5,71 Z"
                    fill="url(#nxGrad)"
                  />
                </svg>
              </div>
              <span className="text-xs text-[#94A3B8]">Vector XML</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-[22%] border border-[#2A354D] bg-[#1E293B] flex items-center justify-center">
                <svg viewBox="0 0 108 108" className="w-16 h-16" aria-label="Monochrome themed icon preview">
                  <path
                    d="M54,16 L84,33 L84,75 L54,92 L24,75 L24,33 Z M54,22 L29,36 L29,72 L54,86 L79,72 L79,36 Z"
                    fill="#FFFFFF"
                    fillRule="evenodd"
                  />
                  <path
                    d="M37,71 L37,37 L44.5,37 L63.5,60.5 L63.5,37 L71,37 L71,71 L63.5,71 L44.5,47.5 L44.5,71 Z"
                    fill="#FFFFFF"
                  />
                </svg>
              </div>
              <span className="text-xs text-[#94A3B8]">Monochrome</span>
            </div>
          </div>

          <p className="text-xs text-[#64748B] leading-relaxed">
            Installed into <code className="text-[#CBD5E1]">res/drawable/ic_launcher_foreground.xml</code>,{' '}
            <code className="text-[#CBD5E1]">ic_launcher_monochrome.xml</code>,{' '}
            <code className="text-[#CBD5E1]">img_launcher.png</code> (512×512), and all five{' '}
            <code className="text-[#CBD5E1]">mipmap-*/ic_launcher*.webp</code> densities.
          </p>
        </div>

        {/* Color System */}
        <div className="border border-[#1F2937] rounded-lg bg-[#0D111A] p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Material Design 3 Color System</h3>
            <span className="text-xs text-[#94A3B8]">Click any swatch to copy hex</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PALETTE_TOKENS.map((t) => (
              <button
                key={t.hex}
                type="button"
                onClick={() => copyHex(t.hex)}
                className="group text-left border border-[#1F2937] rounded-md overflow-hidden hover:border-[#38BDF8] transition-colors cursor-pointer"
              >
                <div className="h-12 flex items-end justify-end p-1.5" style={{ backgroundColor: t.hex }}>
                  {copiedHex === t.hex ? (
                    <Check className={`w-3.5 h-3.5 ${t.sampleText}`} />
                  ) : (
                    <Copy className={`w-3 h-3 opacity-0 group-hover:opacity-80 transition-opacity ${t.sampleText}`} />
                  )}
                </div>
                <div className="p-2 bg-[#111827]">
                  <div className="text-xs font-medium text-[#F1F5F9] truncate">{t.name}</div>
                  <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums">{t.hex}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Responsive Screen Preview */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-lg w-fit">
            {[
              { id: 'splash', label: 'Splash Screen' },
              { id: 'loading', label: 'Loading Screen' },
              { id: 'welcome', label: 'Welcome Screen' },
              { id: 'about', label: 'About Nexora' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScreen(tab.id as PreviewScreen)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  screen === tab.id ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {screen === 'loading' && (
              <label className="flex items-center gap-2 text-xs text-[#94A3B8] mr-2">
                <span>Unpack step:</span>
                <input
                  type="range"
                  min={0}
                  max={totalTasks}
                  value={simCompleted}
                  onChange={(e) => setSimCompleted(Number(e.target.value))}
                  className="accent-[#00E5FF] w-24"
                />
                <span className="font-mono text-[#00E5FF] tabular-nums">
                  {simCompleted}/{totalTasks}
                </span>
              </label>
            )}
            <div className="flex items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-lg">
              <button
                type="button"
                onClick={() => setDevice('tablet')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                  device === 'tablet' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                Tablet
              </button>
              <button
                type="button"
                onClick={() => setDevice('phone')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                  device === 'phone' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                Phone
              </button>
            </div>
          </div>
        </div>

        {/* Device Canvas */}
        <div className="flex justify-center border border-[#1F2937] rounded-xl bg-[#07090F] p-6 sm:p-10">
          <div
            className={`relative overflow-hidden border border-[#2A354D] bg-[#07090F] rounded-[24px] transition-all duration-200 ${
              device === 'tablet' ? 'w-full max-w-[820px] min-h-[420px]' : 'w-full max-w-[360px] min-h-[560px]'
            }`}
          >
            {screen === 'welcome' && (
              <div className="relative w-full h-full min-h-[inherit] flex items-center justify-center">
                <img
                  src={NEXORA_BACKDROP_URL}
                  alt="Nexora Welcome abstract background"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#07090F]/55 to-[#07090F]/85" />
                <div
                  className={`relative z-10 w-full p-6 sm:p-10 gap-8 ${
                    device === 'tablet'
                      ? 'grid grid-cols-[1.05fr_0.95fr] items-center'
                      : 'flex flex-col items-center text-center'
                  }`}
                >
                  <div className={`space-y-3 ${device === 'phone' ? 'flex flex-col items-center' : ''}`}>
                    <div className="w-16 h-16 rounded-2xl p-[2px] bg-gradient-to-br from-[#00E5FF] to-[#A855F7]">
                      <img
                        src={NEXORA_ICON_URL}
                        alt="Nexora Launcher"
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-[14px] object-cover"
                      />
                    </div>
                    <h4 className="text-2xl font-bold text-[#F8FAFC] leading-tight">Welcome to Nexora Launcher</h4>
                    <p className="text-xs leading-relaxed text-[#94A3B8]">
                      A sleek, responsive Minecraft: Java Edition launcher engineered for ARMv7 and ARM64 Android devices.
                    </p>
                    <div className="text-xs font-mono text-[#00E5FF]">v1.0.0 · Nexora Team</div>
                  </div>

                  <div className="w-full rounded-2xl border border-[#2A354D] bg-[#0D111A]/90 p-5 space-y-3.5 text-left">
                    {[
                      ['PojavLauncher Core Preserved', 'JRE 8–25, LWJGL 3.3.6, mods, and custom controls.'],
                      ['Nexora Dark Gaming Theme', 'Material Design 3 in Electric Cyan & Neon Purple.'],
                      ['Open Source & Transparent', 'GPL-3.0 with full credit to MovTery & Star1xr.'],
                    ].map(([title, desc]) => (
                      <div key={title}>
                        <div className="text-xs font-semibold text-[#F8FAFC]">{title}</div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">{desc}</div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setScreen('splash')}
                      className="w-full py-2.5 rounded-xl bg-[#00E5FF] text-[#002029] text-xs font-semibold hover:bg-[#67E8F9] transition-colors cursor-pointer"
                    >
                      Get Started
                    </button>
                  </div>
                </div>
              </div>
            )}

            {screen === 'splash' && (
              <div className="min-h-[inherit] flex flex-col bg-[#07090F]">
                <div className="h-16 px-6 flex items-center justify-center gap-3">
                  <div className="w-9 h-9 rounded-xl p-[1.5px] bg-gradient-to-br from-[#00E5FF] to-[#A855F7]">
                    <img
                      src={NEXORA_ICON_URL}
                      alt="Nexora logo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-[10px] object-cover"
                    />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#F8FAFC]">Nexora Launcher</div>
                    <div className="text-[11px] text-[#94A3B8]">v1.0.0 · Nexora Team</div>
                  </div>
                </div>
                <div className="h-px w-full bg-gradient-to-r from-transparent via-[#00E5FF]/75 to-transparent" />
                <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
                  <div className="w-24 h-24 rounded-3xl p-[2px] bg-gradient-to-br from-[#00E5FF] to-[#A855F7] transition-transform">
                    <img
                      src={NEXORA_ICON_URL}
                      alt="Animated Nexora emblem"
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-[22px] object-cover"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-semibold text-[#F8FAFC]">Non-Blocking Startup Splash</div>
                    <p className="text-xs text-[#94A3B8] max-w-sm">
                      Uses Android SplashScreen API (180ms) and GPU-only scale/alpha animations so checkTasksToMain() launches
                      immediately once runtimes are unpacked.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {screen === 'loading' && (
              <div className="min-h-[inherit] flex flex-col bg-[#07090F] p-5 gap-4">
                <div className="flex items-center justify-center gap-3 pb-2 border-b border-[#1D2638]">
                  <img
                    src={NEXORA_ICON_URL}
                    alt="Nexora logo"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-lg object-cover border border-[#00E5FF]/60"
                  />
                  <span className="text-sm font-semibold text-[#F8FAFC]">Nexora Launcher</span>
                </div>

                <div className="rounded-xl border border-[#2A354D] bg-[#131926] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#F8FAFC] font-medium">Preparing Nexora runtime components…</span>
                    <span className="font-mono text-[#00E5FF] tabular-nums">
                      {simCompleted} / {totalTasks}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#232D42] overflow-hidden">
                    <div
                      className="h-full bg-[#00E5FF] transition-all duration-200"
                      style={{ width: `${(simCompleted / totalTasks) * 100}%` }}
                    />
                  </div>
                </div>

                <div className={`flex-1 grid gap-4 ${device === 'tablet' ? 'grid-cols-[1.7fr_1fr]' : 'grid-cols-1'}`}>
                  <div className="rounded-xl border border-[#1D2638] bg-[#0D111A] divide-y divide-[#1D2638]">
                    {[
                      'Internal-8 (JRE 8)',
                      'Internal-17 (JRE 17)',
                      'Internal-21 (JRE 21)',
                      'Internal-25 (JRE 25)',
                      'JNA Native Libraries',
                    ].map((name, idx) => {
                      const done = idx < simCompleted;
                      const running = idx === simCompleted && simCompleted < totalTasks;
                      return (
                        <div key={name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                          <span className="text-[#E2E8F0]">{name}</span>
                          <span className={done ? 'text-emerald-400' : running ? 'text-[#00E5FF]' : 'text-[#64748B]'}>
                            {done ? 'Ready' : running ? 'Unpacking…' : 'Queued'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="rounded-xl border border-[#1D2638] bg-[#0D111A] p-4 flex flex-col justify-between gap-3">
                    <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                      Progress tracks real <code className="text-[#CBD5E1]">InstallableItem.State</code> unpack completion inside{' '}
                      <code className="text-[#CBD5E1]">UnpackScreen.kt</code>. No simulated percentages in production.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSimCompleted((c) => (c >= totalTasks ? 0 : c + 1))}
                      className="w-full py-2 rounded-lg bg-[#1A2233] border border-[#2A354D] text-xs text-[#F8FAFC] hover:border-[#00E5FF] transition-colors cursor-pointer"
                    >
                      {simCompleted >= totalTasks ? 'Reset Unpack Preview' : 'Advance Unpack Step'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {screen === 'about' && (
              <div className="min-h-[inherit] flex items-center justify-center p-6 bg-[#07090F]">
                <div className="w-full max-w-md rounded-3xl border border-[#2A354D] bg-[#0D111A] p-6 space-y-3 text-center">
                  <div className="mx-auto w-20 h-20 rounded-2xl p-[2px] bg-gradient-to-br from-[#00E5FF] to-[#A855F7]">
                    <img
                      src={NEXORA_ICON_URL}
                      alt="Nexora Launcher"
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-[14px] object-cover"
                    />
                  </div>
                  <div className="text-xl font-bold text-[#F8FAFC]">Nexora Launcher</div>
                  <div className="text-xs font-mono text-[#00E5FF] tabular-nums">Version 1.0.0 (Build 100000)</div>
                  <div className="text-[11px] font-mono text-[#94A3B8]">Package: com.nexora.launcher</div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Futuristic Android launcher for Minecraft: Java Edition built on Zalith Launcher 2+ and PojavLauncher.
                  </p>
                  <div className="border-t border-[#1D2638] pt-3 space-y-2 text-xs">
                    <div>
                      <div className="font-semibold text-[#F8FAFC]">Nexora Team</div>
                      <div className="text-[#94A3B8]">Developer of Nexora Launcher (GPL-3.0 fork)</div>
                    </div>
                    <div>
                      <div className="font-medium text-[#E2E8F0]">MovTery</div>
                      <div className="text-[#64748B]">Author of Zalith Launcher 2</div>
                    </div>
                    <div>
                      <div className="font-medium text-[#E2E8F0]">Star1xr</div>
                      <div className="text-[#64748B]">Author of Zalith Launcher 2+</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#A855F7]">
                    Open Source · GNU General Public License v3.0 (GPL-3.0)
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen('welcome')}
                    className="w-full py-2.5 rounded-xl bg-[#00E5FF] text-[#002029] text-xs font-semibold hover:bg-[#67E8F9] transition-colors cursor-pointer"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
