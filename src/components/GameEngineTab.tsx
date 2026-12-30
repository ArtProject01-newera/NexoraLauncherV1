import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileWarning,
  Layers,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';

type ArmAbi = 'arm64-v8a' | 'armeabi-v7a';

interface RendererAuditRow {
  name: string;
  id: string;
  library: string;
  source: string;
  mcLimit: string;
  status: Record<ArmAbi, 'bundled' | 'partial' | 'missing'>;
  note: Record<ArmAbi, string>;
}

const RENDERER_MATRIX: RendererAuditRow[] = [
  {
    name: 'Krypton Wrapper (NGGL4ES)',
    id: 'opengles3',
    library: 'libng_gl4es.so',
    source: 'jniLibs',
    mcLimit: 'All',
    status: { 'arm64-v8a': 'bundled', 'armeabi-v7a': 'bundled' },
    note: {
      'arm64-v8a': 'GLES 3 wrapper bundled in jniLibs.',
      'armeabi-v7a': 'GLES 3 wrapper bundled in jniLibs.',
    },
  },
  {
    name: 'GL4ES',
    id: 'opengles2',
    library: 'libgl4es_114.so',
    source: 'jniLibs',
    mcLimit: '≤ 1.21.4',
    status: { 'arm64-v8a': 'bundled', 'armeabi-v7a': 'bundled' },
    note: {
      'arm64-v8a': 'GLES 2 wrapper bundled in jniLibs.',
      'armeabi-v7a': 'GLES 2 wrapper bundled in jniLibs.',
    },
  },
  {
    name: 'Kopper Zink',
    id: 'opengles3_desktopgl_zink_kopper',
    library: 'libglxshim.so + libEGL_mesa.so',
    source: 'kopper-zink-release.aar',
    mcLimit: 'All',
    status: { 'arm64-v8a': 'bundled', 'armeabi-v7a': 'bundled' },
    note: {
      'arm64-v8a': '5 libs bundled in kopper-zink-release.aar (20 total across 4 ABIs).',
      'armeabi-v7a': '5 libs bundled in kopper-zink-release.aar (20 total across 4 ABIs).',
    },
  },
  {
    name: 'Panfrost (Mali)',
    id: 'gallium_panfrost',
    library: 'libOSMesa_2300d.so',
    source: 'jniLibs',
    mcLimit: '≤ 1.21.4',
    status: { 'arm64-v8a': 'bundled', 'armeabi-v7a': 'bundled' },
    note: {
      'arm64-v8a': 'Bundled in jniLibs (requires Mali GPU).',
      'armeabi-v7a': 'Bundled in jniLibs (requires Mali GPU).',
    },
  },
  {
    name: 'Freedreno (Adreno)',
    id: 'gallium_freedreno',
    library: 'libOSMesa_8.so',
    source: 'jniLibs',
    mcLimit: 'All',
    status: { 'arm64-v8a': 'bundled', 'armeabi-v7a': 'partial' },
    note: {
      'arm64-v8a': 'OSMesa + libvulkan_freedreno.so & timeline semaphore layer bundled.',
      'armeabi-v7a': 'libOSMesa_8.so present, but libvulkan_freedreno.so is arm64-v8a only.',
    },
  },
  {
    name: 'VirGLRenderer',
    id: 'gallium_virgl',
    library: 'libOSMesa_2121.so + libvirgl_test_server.so',
    source: 'jniLibs',
    mcLimit: 'All',
    status: { 'arm64-v8a': 'partial', 'armeabi-v7a': 'bundled' },
    note: {
      'arm64-v8a': 'libvirglrenderer_1.so & libepoxy_0.so missing in arm64-v8a jniLibs.',
      'armeabi-v7a': 'Includes libvirglrenderer_1.so & libepoxy_0.so in jniLibs.',
    },
  },
  {
    name: 'MobileGlues',
    id: 'mobileglues',
    library: 'libMobileGlues.so',
    source: 'External Plugin',
    mcLimit: 'All',
    status: { 'arm64-v8a': 'missing', 'armeabi-v7a': 'missing' },
    note: {
      'arm64-v8a': 'Not bundled in repo; requires com.fcl.plugin.mobileglues plugin.',
      'armeabi-v7a': 'Not bundled in repo; requires com.fcl.plugin.mobileglues plugin.',
    },
  },
];

const SUBSYSTEMS = [
  {
    title: 'PojavLauncher Components',
    detail: 'PojavRendererInit, CallbackBridge, egl_bridge.c, input_bridge_v3.c, jre_launcher.c, ctxbridges/*, nsbypass.c, vulkan_checker.c',
    status: 'Preserved',
  },
  {
    title: 'LWJGL Module',
    detail: ':LWJGL (GLFW, CallbackBridge, EGL/OSMesa native stubs) + lwjgl3-natives-release.aar (32 .so across 4 ABIs)',
    status: 'Preserved',
  },
  {
    title: 'OpenGL ES & Vulkan',
    detail: 'libEGL_angle.so, libGLESv2_angle.so, libshaderconv.so, spirv-cross-natives.aar (4 .so), libvulkan_freedreno.so (arm64 only)',
    status: 'Audited',
  },
  {
    title: 'NDK / JNI Surface',
    detail: '10 Android.mk modules, 52 external/native declarations, 4 System.loadLibrary calls (pojavexec, exithook, pojavexec_awt, vulkan_check)',
    status: 'Audited',
  },
  {
    title: 'Game Launch Process',
    detail: 'GameLauncher.kt & JvmLauncher.kt now log engine preflight lines, dlopen failures, and redact sensitive launch arguments',
    status: 'Hardened',
  },
  {
    title: 'Window Management',
    detail: 'VMActivity.kt handles SurfaceView/TextureView switching, ZLBridge.setupBridgeWindow, and onResume/onPause/onDestroy lifecycle',
    status: 'Preserved',
  },
  {
    title: 'Game Logs',
    detail: 'LoggerBridge + LogMultiplexer + stdio_is.c. Note: stdio_is.c lacks C-level token censorship and assigns fd=0 on open failure',
    status: 'Caveat Noted',
  },
  {
    title: 'Crash Reporting',
    detail: 'CrashAnalyzer.kt (958 lines) + ErrorActivity.kt now upload/share sanitized cache copies via createRedactedLogCopy()',
    status: 'Hardened',
  },
];

const PHASE7_FILES = [
  { file: 'nexora-phase7.patch', label: 'Phase 1–7 Patch (55 files)' },
  { file: 'NEXORA_GAME_ENGINE.md', label: 'NEXORA_GAME_ENGINE.md' },
  { file: 'NexoraEngineDiagnostics.kt', label: 'NexoraEngineDiagnostics.kt' },
  { file: 'GameLauncher.kt', label: 'GameLauncher.kt' },
  { file: 'JvmLauncher.kt', label: 'JvmLauncher.kt' },
  { file: 'ErrorActivity.kt', label: 'ErrorActivity.kt' },
];

const REDACTION_SAMPLE =
  '--username Steve --accessToken eyJhbGciOiJFZERTQSI.demo_secret_token -Dauthlibinjector.password=mySecret123 Authorization: Bearer abc.def.ghi';

function redactSample(input: string): string {
  return input
    .replace(/(--accessToken\s+)([^\s"']+)/gi, '$1[REDACTED]')
    .replace(/(auth_access_token["']?\s*[:=]\s*["']?)([^\s"',}]+)/gi, '$1[REDACTED]')
    .replace(/(auth_session["']?\s*[:=]\s*["']?)([^\s"',}]+)/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)([A-Za-z0-9\-._~+/]+=*)/gi, '$1[REDACTED]')
    .replace(/(refresh_token["']?\s*[:=]\s*["']?)([^\s"',}]+)/gi, '$1[REDACTED]')
    .replace(/(-D[^\s]*password=)([^\s"']+)/gi, '$1[REDACTED]');
}

export function GameEngineTab() {
  const [selectedAbi, setSelectedAbi] = useState<ArmAbi>('arm64-v8a');
  const [sampleLog, setSampleLog] = useState<string>(REDACTION_SAMPLE);

  const abiUniqueCount = selectedAbi === 'arm64-v8a' ? 42 : 43;
  const readyCount = RENDERER_MATRIX.filter((r) => r.status[selectedAbi] === 'bundled').length;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>Phase 7 · Game Engine Audit &amp; Integration</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              PojavLauncher, LWJGL, OpenGL ES, Renderers &amp; Crash Pipeline
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Full audit of the native ZalithLauncher2Plus game engine with zero simulation and zero removed
              libraries. Adds non-destructive engine preflight checks inside{' '}
              <code className="font-mono text-[#E2E8F0]">GameLauncher.kt</code> and sensitive token redaction before
              writing or sharing launch and crash logs.
            </p>
          </div>
          <a
            href="/downloads/nexora-phase7.patch"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Phase 7 Patch
          </a>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Unique .so (ARM64 / ARMv7)', value: '42 / 43 libs' },
            { label: 'NDK / JNI Surface', value: '10 modules · 52 JNI' },
            { label: 'Registered Renderers', value: `${readyCount}/7 ready (${selectedAbi})` },
            { label: 'Engine Verification', value: 'Static Audit Only' },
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
          This container has no JDK, Android SDK, or NDK. Native C/C++ builds, Gradle APK packaging, OpenGL
          ES/Vulkan context creation, and live Minecraft gameplay on ARMv7/ARM64 devices were{' '}
          <strong className="text-amber-200">not</strong> executed here. Use Android Studio or{' '}
          <code className="font-mono">nexora_debug_arm.yml</code> for physical device testing before claiming
          runtime compatibility.
        </p>
      </div>

      {/* Renderer & Native ABI Matrix */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Renderer &amp; Native Library Parity ({abiUniqueCount} unique .so on {selectedAbi})
            </h3>
          </div>
          <div className="flex gap-1.5" role="group" aria-label="Filter renderer ABI">
            {(['arm64-v8a', 'armeabi-v7a'] as ArmAbi[]).map((abi) => (
              <button
                key={abi}
                type="button"
                onClick={() => setSelectedAbi(abi)}
                className={`px-3 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                  selectedAbi === abi
                    ? 'bg-[#00E5FF] text-[#002029] font-semibold'
                    : 'bg-[#111827] text-[#94A3B8] border border-[#1F2937] hover:text-[#F8FAFC]'
                }`}
              >
                {abi}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F2937] text-[#64748B]">
                <th className="py-2.5 px-5 font-medium">Renderer</th>
                <th className="py-2.5 pr-4 font-medium">Library / Source</th>
                <th className="py-2.5 pr-4 font-medium">MC Limit</th>
                <th className="py-2.5 pr-4 font-medium">{selectedAbi} Status</th>
                <th className="py-2.5 pr-5 font-medium">Audit Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]/70">
              {RENDERER_MATRIX.map((row) => {
                const st = row.status[selectedAbi];
                return (
                  <tr key={row.id} className="hover:bg-[#111827]/60">
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#F1F5F9]">{row.name}</div>
                      <div className="font-mono text-[11px] text-[#64748B]">{row.id}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-[#CBD5E1]">{row.library}</div>
                      <div className="text-[11px] text-[#64748B]">{row.source}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#94A3B8] whitespace-nowrap">{row.mcLimit}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {st === 'bundled' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Bundled
                        </span>
                      )}
                      {st === 'partial' && (
                        <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          Partial
                        </span>
                      )}
                      {st === 'missing' && (
                        <span className="inline-flex items-center gap-1.5 text-red-300 font-medium">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Plugin Only
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-5 text-[#94A3B8] leading-snug max-w-sm">
                      {row.note[selectedAbi]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Subsystem Audit Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {SUBSYSTEMS.map((sys) => (
          <div
            key={sys.title}
            className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-4 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#F8FAFC]">{sys.title}</h4>
              <span
                className={`text-[10px] font-mono uppercase tracking-wider shrink-0 ${
                  sys.status === 'Caveat Noted'
                    ? 'text-amber-300'
                    : sys.status === 'Hardened'
                      ? 'text-[#00E5FF]'
                      : 'text-emerald-300'
                }`}
              >
                {sys.status}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">{sys.detail}</p>
          </div>
        ))}
      </section>

      {/* Log Redaction Preview + Native Caveats & Downloads */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#A855F7]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Log Redaction Rule Preview (<code className="font-mono text-xs">NexoraEngineDiagnostics</code>)
            </h3>
          </div>
          <label htmlFor="log-redaction-input" className="block text-xs text-[#94A3B8]">
            Edit a sample launch or crash log line to preview what gets written/shared:
          </label>
          <textarea
            id="log-redaction-input"
            value={sampleLog}
            onChange={(e) => setSampleLog(e.target.value)}
            rows={3}
            className="w-full p-3 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#E2E8F0] focus:outline-none focus:border-[#00E5FF]"
          />
          <div className="border border-[#1F2937] rounded bg-[#07090F] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#00E5FF] mb-1.5">
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sanitized Output</span>
            </div>
            <p className="text-xs font-mono text-emerald-300 break-all leading-relaxed">
              {redactSample(sampleLog)}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Documented Upstream Native Caveats</h3>
            </div>
            <ul className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed">
              <li>
                <code className="font-mono text-[#94A3B8]">jni/stdio_is.c:97–101</code> sets{' '}
                <code className="font-mono text-[#94A3B8]">latestlog_fd = 0</code> (stdin) when log file open
                fails, and performs no C-level token redaction.
              </li>
              <li>
                <code className="font-mono text-[#94A3B8]">GameLauncher.kt:430</code> exports{' '}
                <code className="font-mono text-[#94A3B8]">MESA_LOADER_DRIVER_OVERRIDE=zink</code> for every
                renderer except GL4ES/NGGL4ES, including MobileGlues.
              </li>
              <li>
                <code className="font-mono text-[#94A3B8]">libopenal.so</code> is duplicated between{' '}
                <code className="font-mono text-[#94A3B8]">jniLibs/</code> and{' '}
                <code className="font-mono text-[#94A3B8]">openal-soft-release.aar</code> across all 4 ABIs.
              </li>
            </ul>
          </div>

          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 7 Artifacts</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PHASE7_FILES.map((item) => (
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
        </div>
      </section>
    </div>
  );
}
