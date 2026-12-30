import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  Download,
  FileWarning,
  RotateCcw,
  XCircle,
} from 'lucide-react';

type RuntimeStatus = 'NOT_TESTED' | 'PASSED' | 'FAILED';

interface TestRowDef {
  id: number;
  name: string;
  armv7Static: string;
  arm64Static: string;
  api26Note: string;
  staticFlag: 'ok' | 'issue';
}

interface RecordedResult {
  armv7: RuntimeStatus;
  arm64: RuntimeStatus;
  deviceNote: string;
}

const STORAGE_KEY = 'nexora_phase13_compat_results_v1';

const TEST_MATRIX: TestRowDef[] = [
  {
    id: 1,
    name: 'APK installation',
    armv7Static: 'arm-dual / arm split configured; duplicate libopenal.so risk',
    arm64Static: 'arm-dual / arm64 split configured; duplicate libopenal.so risk',
    api26Note: 'minSdk 26 / targetSdk 34 / useLegacyPackaging=true',
    staticFlag: 'issue',
  },
  {
    id: 2,
    name: 'App startup',
    armv7Static: 'SplashScreen + Hilt + Compose verified statically',
    arm64Static: 'SplashScreen + Hilt + Compose verified statically',
    api26Note: 'Splash API theme #07090F configured',
    staticFlag: 'ok',
  },
  {
    id: 3,
    name: 'Account authentication',
    armv7Static: 'Keystore AES-256-GCM vault + sanitized export',
    arm64Static: 'Keystore AES-256-GCM vault + sanitized export',
    api26Note: 'Requires live Microsoft OAuth & Keystore hardware',
    staticFlag: 'ok',
  },
  {
    id: 4,
    name: 'Minecraft version download',
    armv7Static: 'Trusted HTTPS allowlist + SHA-1 verify/repair',
    arm64Static: 'Trusted HTTPS allowlist + SHA-1 verify/repair',
    api26Note: 'Requires live network & Scoped Storage I/O',
    staticFlag: 'ok',
  },
  {
    id: 5,
    name: 'Java runtime',
    armv7Static: 'JRE 8/17/21/25 present; missing jna-arm.zip bundle',
    arm64Static: 'JRE 8/17/21/25 + jna-arm64.zip (25 versions)',
    api26Note: 'TarSlip hardened extraction in RuntimesManager.kt',
    staticFlag: 'issue',
  },
  {
    id: 6,
    name: 'Native library loading',
    armv7Static: '44 .so audited (4/44 are 16KB aligned)',
    arm64Static: '43 .so audited (9/43 are 16KB aligned)',
    api26Note: '16KB page alignment critical on Android 15+',
    staticFlag: 'issue',
  },
  {
    id: 7,
    name: 'LWJGL initialization',
    armv7Static: 'lwjgl3-natives-release.aar ELF32/ARM verified',
    arm64Static: 'lwjgl3-natives-release.aar ELF64/AArch64 verified',
    api26Note: 'Needs real JVM + JNI bridge test on device',
    staticFlag: 'ok',
  },
  {
    id: 8,
    name: 'Renderer initialization',
    armv7Static: 'VirGL bundled; no Turnip Vulkan (libvulkan_freedreno.so)',
    arm64Static: 'Turnip Vulkan bundled; missing VirGL helper libs',
    api26Note: 'MobileGlues requires external plugin on both ABIs',
    staticFlag: 'issue',
  },
  {
    id: 9,
    name: 'Game launch',
    armv7Static: '2048 MB heap cap enforced in Phase 10 guard',
    arm64Static: 'Headroom RAM formula + GC guardrails active',
    api26Note: 'Needs full :game process launch test on hardware',
    staticFlag: 'ok',
  },
  {
    id: 10,
    name: 'Touch controls',
    armv7Static: ':LayerController (55 files) + atomic save guard',
    arm64Static: ':LayerController (55 files) + atomic save guard',
    api26Note: 'Requires physical multi-touch screen test',
    staticFlag: 'ok',
  },
  {
    id: 11,
    name: 'Keyboard/mouse',
    armv7Static: ':InputMap (8 files) + LWJGL/GLFW mapping preserved',
    arm64Static: ':InputMap (8 files) + LWJGL/GLFW mapping preserved',
    api26Note: 'Requires USB/Bluetooth HID & Android IME test',
    staticFlag: 'ok',
  },
  {
    id: 12,
    name: 'Crash recovery',
    armv7Static: 'Kotlin log redaction active; native stdio_is.c caveat',
    arm64Static: 'Kotlin log redaction active; native stdio_is.c caveat',
    api26Note: 'Verify ErrorActivity share/upload on real crash',
    staticFlag: 'issue',
  },
];

const STATIC_PASSED = [
  'AndroidManifest & Gradle identity (com.nexora.launcher, minSdk 26, targetSdk 34, FolderProvider & FileProvider)',
  'Phase 1–12 Nexora Kotlin files pass raw-string-aware brace/paren/bracket balance (0/0/0)',
  'JRE 8, 17, 21, and 25 archive definitions present for both arm64-v8a and armeabi-v7a',
  'Core engine .so parity across both ABIs (libpojavexec, liblwjgl, libSDL3, ANGLE, OpenAL, GL4ES, OSMesa)',
  'Control, file, ZipSlip, atomic backup/restore, RAM clamping, and isolated prefs guards audited statically',
  'Dependency inventory complete (6 modules, 70 catalog libs, 22 local JAR/AAR files)',
];

const STATIC_BLOCKERS = [
  'Duplicate libopenal.so exists in both jniLibs/ (~15 MB, 4KB) and openal-soft-release.aar (~1.3–1.9 MB, 16KB); pickFirsts only lists **/libbytehook.so.',
  'Missing jna-arm.zip for armeabi-v7a (only jna-arm64.zip is bundled); falls back to jniLibs/libjnidispatch.so (119.4 KB).',
  'Missing libvirglrenderer_1.so and libepoxy_0.so on arm64-v8a, making VirGLRenderer incomplete on ARM64.',
];

const KNOWN_ISSUES = [
  { id: 'KI-01', severity: 'HIGH', title: 'Duplicate libopenal.so merge conflict risk (both ABIs)' },
  { id: 'KI-02', severity: 'HIGH', title: '16 KB page-size alignment: only 9/43 (arm64-v8a) and 4/44 (armeabi-v7a) aligned' },
  { id: 'KI-03', severity: 'MED', title: 'ARMv7 missing jna-arm.zip versioned extraction bundle' },
  { id: 'KI-04', severity: 'MED', title: 'ARM64 missing VirGL helper libs (libvirglrenderer_1.so, libepoxy_0.so)' },
  { id: 'KI-05', severity: 'MED', title: 'MobileGlues (libMobileGlues.so) not bundled; external plugin required' },
  { id: 'KI-06', severity: 'MED', title: 'jni/stdio_is.c sets latestlog_fd = 0 on open() failure & no C-level redaction' },
  { id: 'KI-07', severity: 'LOW', title: 'Unscanned Maven native .so deps: sqlcipher-android, bytehook, mmkv' },
  { id: 'KI-08', severity: 'LOW', title: 'Pre-release UI deps: material3 alpha20, haze alpha03, navigation3 1.1.4 + JitPack BuildKeys' },
  { id: 'KI-09', severity: 'LOW', title: 'Toolchain requires compileSdk 37, AGP 9.2.0, Gradle 9.4.1, NDK 25.2.9519653' },
];

const PHASE13_ARTIFACTS = [
  { file: 'nexora-phase13.patch', label: 'nexora-phase13.patch' },
  { file: 'NEXORA_COMPATIBILITY_REPORT.md', label: 'NEXORA_COMPATIBILITY_REPORT.md' },
  { file: 'compatibility_check.sh', label: 'compatibility_check.sh' },
  { file: 'ABI_COMPATIBILITY_REPORT.md', label: 'ABI_COMPATIBILITY_REPORT.md' },
  { file: 'DEPENDENCY_REPORT.md', label: 'DEPENDENCY_REPORT.md' },
];

function emptyResults(): Record<number, RecordedResult> {
  const out: Record<number, RecordedResult> = {};
  for (const row of TEST_MATRIX) {
    out[row.id] = { armv7: 'NOT_TESTED', arm64: 'NOT_TESTED', deviceNote: '' };
  }
  return out;
}

function loadResults(): Record<number, RecordedResult> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyResults();
    const parsed = JSON.parse(raw) as Record<number, RecordedResult>;
    return { ...emptyResults(), ...parsed };
  } catch {
    return emptyResults();
  }
}

function StatusBadge({ status }: { status: RuntimeStatus }) {
  if (status === 'PASSED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3" /> PASSED
      </span>
    );
  }
  if (status === 'FAILED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-red-500/15 text-red-300 border border-red-500/30 whitespace-nowrap">
        <XCircle className="w-3 h-3" /> FAILED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/30 whitespace-nowrap">
      <Clock className="w-3 h-3" /> NOT TESTED
    </span>
  );
}

export function CompatibilityTestingTab() {
  const [results, setResults] = useState<Record<number, RecordedResult>>(loadResults);
  const [statusFilter, setStatusFilter] = useState<'ALL' | RuntimeStatus>('ALL');
  const [abiFilter, setAbiFilter] = useState<'ALL' | 'ARMV7' | 'ARM64'>('ALL');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
    } catch {
      // ignore quota errors
    }
  }, [results]);

  const counts = useMemo(() => {
    let passed = 0;
    let failed = 0;
    let notTested = 0;
    for (const row of TEST_MATRIX) {
      const r = results[row.id] ?? { armv7: 'NOT_TESTED', arm64: 'NOT_TESTED', deviceNote: '' };
      for (const s of [r.armv7, r.arm64]) {
        if (s === 'PASSED') passed++;
        else if (s === 'FAILED') failed++;
        else notTested++;
      }
    }
    return { passed, failed, notTested };
  }, [results]);

  const filteredRows = useMemo(() => {
    return TEST_MATRIX.filter((row) => {
      if (statusFilter === 'ALL') return true;
      const r = results[row.id];
      if (!r) return statusFilter === 'NOT_TESTED';
      if (abiFilter === 'ARMV7') return r.armv7 === statusFilter;
      if (abiFilter === 'ARM64') return r.arm64 === statusFilter;
      return r.armv7 === statusFilter || r.arm64 === statusFilter;
    });
  }, [results, statusFilter, abiFilter]);

  const cycleStatus = (rowId: number, abi: 'armv7' | 'arm64') => {
    const order: RuntimeStatus[] = ['NOT_TESTED', 'PASSED', 'FAILED'];
    setResults((prev) => {
      const cur = prev[rowId] ?? { armv7: 'NOT_TESTED', arm64: 'NOT_TESTED', deviceNote: '' };
      const next = order[(order.indexOf(cur[abi]) + 1) % order.length];
      return { ...prev, [rowId]: { ...cur, [abi]: next } };
    });
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            report: 'Nexora Launcher Phase 13 Compatibility Testing',
            generatedAt: new Date().toISOString(),
            disclaimer:
              'Container audit is static-only. Any PASSED/FAILED entries reflect user-recorded device results.',
            summary: {
              staticPassedCount: STATIC_PASSED.length,
              staticBlockersCount: STATIC_BLOCKERS.length,
              runtimeSlotCounts: counts,
              knownIssuesCount: KNOWN_ISSUES.length,
            },
            tests: TEST_MATRIX.map((row) => ({
              ...row,
              recorded: results[row.id],
            })),
            knownIssues: KNOWN_ISSUES,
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
    a.download = 'nexora-compatibility-report.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>Phase 13 · Compatibility Testing</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              ABI Audit (armeabi-v7a / arm64-v8a) &amp; Android API 26+ Test Matrix
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Evidence-based compatibility audit separating static ELF/dependency inspections from real on-device
              testing. Covers all 12 runtime scenarios separately for <code className="font-mono text-[#E2E8F0]">armeabi-v7a</code>,{' '}
              <code className="font-mono text-[#E2E8F0]">arm64-v8a</code>, and Android API 26–35.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start shrink-0">
            <button
              type="button"
              onClick={() => setResults(emptyResults())}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] border border-[#1F2937] rounded-lg text-[#CBD5E1] hover:border-[#334155] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Log
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#00E5FF] text-[#002029] rounded-lg hover:bg-[#67E8F9] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Report JSON
            </button>
          </div>
        </div>

        {/* 4 Explicit Buckets */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="border border-emerald-500/30 rounded-md bg-emerald-500/5 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-emerald-300">Passed</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
              {STATIC_PASSED.length} static · {counts.passed} device
            </div>
          </div>
          <div className="border border-red-500/30 rounded-md bg-red-500/5 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-red-300">Failed / Blockers</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
              {STATIC_BLOCKERS.length} static · {counts.failed} device
            </div>
          </div>
          <div className="border border-amber-500/30 rounded-md bg-amber-500/5 px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-amber-300">Not Tested</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
              {counts.notTested} / 24 ABI slots
            </div>
          </div>
          <div className="border border-[#1F2937] rounded-md bg-[#111827] px-4 py-3">
            <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Known Issues</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#F8FAFC] tabular-nums">
              {KNOWN_ISSUES.length} documented
            </div>
          </div>
        </div>
      </section>

      {/* Honest Runtime Disclaimer */}
      <div className="border border-amber-500/40 rounded-lg bg-amber-500/10 px-4 py-3.5 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-amber-100/90 space-y-1">
          <div className="font-semibold">Runtime Verification Has NOT Been Executed Here</div>
          <p>
            No JDK, Android SDK/NDK, emulator, or physical ARMv7/ARM64 device is attached to this environment. All
            12 runtime checks default honestly to <strong>NOT TESTED</strong>. Click any status badge in the table
            below to log real results once you test using <code className="font-mono">compatibility_check.sh</code>.
          </p>
        </div>
      </div>

      {/* Separate ABI Comparison Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <Cpu className="w-4 h-4 text-[#00E5FF]" />
              <span>arm64-v8a (ELF64 / AArch64)</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#111827] border border-[#1F2937] text-[#38BDF8]">
              43 .so audited
            </span>
          </div>
          <ul className="text-xs text-[#CBD5E1] space-y-1.5 list-disc pl-5">
            <li>16 KB page-aligned: <strong>9 / 43</strong> (34 are 4 KB-only).</li>
            <li>JRE archives: JRE 8, 17, 21, 25 configured.</li>
            <li>JNA bundle: <code className="font-mono">jna-arm64.zip</code> present (25 versions: 4.4.0–5.18.0).</li>
            <li>Exclusive libs: <code className="font-mono">libvulkan_freedreno.so</code>, <code className="font-mono">libVkLayer_khronos_timeline_semaphore.so</code>.</li>
            <li className="text-amber-300">Gap: missing <code className="font-mono">libvirglrenderer_1.so</code> &amp; <code className="font-mono">libepoxy_0.so</code>.</li>
          </ul>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <Cpu className="w-4 h-4 text-[#A855F7]" />
              <span>armeabi-v7a (ELF32 / ARM)</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#111827] border border-[#1F2937] text-[#A855F7]">
              44 .so audited
            </span>
          </div>
          <ul className="text-xs text-[#CBD5E1] space-y-1.5 list-disc pl-5">
            <li>16 KB page-aligned: <strong>4 / 44</strong> (40 are 4 KB-only).</li>
            <li>JRE archives: JRE 8, 17, 21, 25 configured.</li>
            <li className="text-amber-300">Gap: <strong>missing <code className="font-mono">jna-arm.zip</code></strong> (falls back to <code className="font-mono">libjnidispatch.so</code>, 119.4 KB).</li>
            <li>Exclusive libs: NEON FFmpeg, <code className="font-mono">libtwitchsdk.so</code>, <code className="font-mono">libepoxy_0.so</code>, <code className="font-mono">libvirglrenderer_1.so</code>.</li>
            <li className="text-amber-300">No Turnip Vulkan driver; Phase 10 enforces 2048 MB heap cap.</li>
          </ul>
        </div>
      </section>

      {/* Interactive 12-Test Matrix */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2937] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">
            12-Point Compatibility Matrix (Click badges to log real device tests)
          </h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={abiFilter}
              onChange={(e) => setAbiFilter(e.target.value as 'ALL' | 'ARMV7' | 'ARM64')}
              className="px-2.5 py-1.5 bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1]"
            >
              <option value="ALL">All ABIs</option>
              <option value="ARMV7">armeabi-v7a</option>
              <option value="ARM64">arm64-v8a</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RuntimeStatus)}
              className="px-2.5 py-1.5 bg-[#111827] border border-[#1F2937] rounded text-[#CBD5E1]"
            >
              <option value="ALL">All Statuses</option>
              <option value="NOT_TESTED">Not Tested</option>
              <option value="PASSED">Passed</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F2937] text-[#64748B]">
                <th className="py-2.5 px-4 font-medium">#</th>
                <th className="py-2.5 pr-4 font-medium">Test Scenario</th>
                <th className="py-2.5 pr-4 font-medium">armeabi-v7a</th>
                <th className="py-2.5 pr-4 font-medium">arm64-v8a</th>
                <th className="py-2.5 pr-4 font-medium">Static Audit / API 26+ Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]/70">
              {filteredRows.map((row) => {
                const r = results[row.id] ?? { armv7: 'NOT_TESTED', arm64: 'NOT_TESTED', deviceNote: '' };
                return (
                  <tr key={row.id} className="hover:bg-[#111827]/60 align-top">
                    <td className="py-3 px-4 font-mono text-[#64748B] tabular-nums">{row.id}</td>
                    <td className="py-3 pr-4 font-medium text-[#F1F5F9] whitespace-nowrap">{row.name}</td>
                    <td className="py-3 pr-4 space-y-1">
                      <button type="button" onClick={() => cycleStatus(row.id, 'armv7')} className="cursor-pointer">
                        <StatusBadge status={r.armv7} />
                      </button>
                      <div className="text-[10px] text-[#94A3B8] max-w-[190px]">{row.armv7Static}</div>
                    </td>
                    <td className="py-3 pr-4 space-y-1">
                      <button type="button" onClick={() => cycleStatus(row.id, 'arm64')} className="cursor-pointer">
                        <StatusBadge status={r.arm64} />
                      </button>
                      <div className="text-[10px] text-[#94A3B8] max-w-[190px]">{row.arm64Static}</div>
                    </td>
                    <td className="py-3 pr-4 text-[#CBD5E1] text-[11px] max-w-[240px]">
                      <div>{row.api26Note}</div>
                      {row.staticFlag === 'issue' && (
                        <span className="inline-block mt-1 text-[9px] font-mono px-1.5 py-0.5 rounded bg-red-500/10 text-red-300 border border-red-500/30">
                          STATIC RISK FOUND
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Static Passed / Failed / Known Issues + Artifacts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-emerald-500/30 rounded-lg bg-[#0D131F] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Passed (Static Only)
              </h3>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1] list-disc pl-4">
                {STATIC_PASSED.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="border border-red-500/30 rounded-lg bg-[#0D131F] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-red-300 flex items-center gap-2">
                <XCircle className="w-4 h-4" /> Failed / Static Blockers
              </h3>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1] list-disc pl-4">
                {STATIC_BLOCKERS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1F2937] flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <FileWarning className="w-4 h-4 text-amber-400" />
              <span>Known Issues ({KNOWN_ISSUES.length})</span>
            </div>
            <div className="divide-y divide-[#1F2937]/70">
              {KNOWN_ISSUES.map((ki) => (
                <div key={ki.id} className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[#64748B] shrink-0">{ki.id}</span>
                    <span className="text-[#E2E8F0]">{ki.title}</span>
                  </div>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      ki.severity === 'HIGH'
                        ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                        : ki.severity === 'MED'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-[#111827] text-[#94A3B8] border border-[#1F2937]'
                    }`}
                  >
                    {ki.severity}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3 self-start">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 13 Artifacts</h3>
          <div className="space-y-2.5">
            {PHASE13_ARTIFACTS.map((item) => (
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
    </div>
  );
}
