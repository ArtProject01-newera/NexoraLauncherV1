import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';

type AbiKey = 'arm64-v8a' | 'armeabi-v7a' | 'x86_64' | 'x86';

interface RuntimeArchive {
  id: string;
  label: string;
  major: number;
  universalMb: number;
  bins: Record<AbiKey, number | null>;
}

const BUNDLED_RUNTIMES: RuntimeArchive[] = [
  {
    id: 'jre-8',
    label: 'JRE 8 (Internal-8)',
    major: 8,
    universalMb: 9.1,
    bins: { 'arm64-v8a': 4.15, 'armeabi-v7a': 3.22, x86_64: 5.9, x86: 3.71 },
  },
  {
    id: 'jre-17',
    label: 'JRE 17 (Internal-17)',
    major: 17,
    universalMb: 16.28,
    bins: { 'arm64-v8a': 4.43, 'armeabi-v7a': 5.3, x86_64: 5.81, x86: 4.76 },
  },
  {
    id: 'jre-21',
    label: 'JRE 21 (Internal-21)',
    major: 21,
    universalMb: 18.1,
    bins: { 'arm64-v8a': 6.53, 'armeabi-v7a': 5.45, x86_64: 7.48, x86: 6.57 },
  },
  {
    id: 'jre-25',
    label: 'JRE 25 (Internal-25)',
    major: 25,
    universalMb: 31.29,
    bins: { 'arm64-v8a': 5.2, 'armeabi-v7a': 4.02, x86_64: 6.22, x86: null },
  },
];

const ABI_META: Record<
  AbiKey,
  {
    elfName: string;
    eMachine: string;
    bits: string;
    jnaMb: number | null;
    warning?: string;
  }
> = {
  'arm64-v8a': {
    elfName: 'arm64',
    eMachine: '183 (EM_AARCH64)',
    bits: '64-bit',
    jnaMb: 0.98,
  },
  'armeabi-v7a': {
    elfName: 'arm',
    eMachine: '40 (EM_ARM)',
    bits: '32-bit',
    jnaMb: null,
    warning:
      'Bundled assets/runtimes/jna/jna-arm.zip is missing in upstream ZalithLauncher2Plus. Some mods requiring JNA on 32-bit ARMv7 devices may fail.',
  },
  x86_64: {
    elfName: 'x86_64',
    eMachine: '62 (EM_X86_64)',
    bits: '64-bit',
    jnaMb: null,
  },
  x86: {
    elfName: 'x86',
    eMachine: '3 (EM_386)',
    bits: '32-bit',
    jnaMb: null,
    warning:
      'Bundled assets/runtimes/jre-25/bin-x86.tar.xz is missing upstream. Cleanroom 0.5.0-alpha+ cannot auto-provision Java 25 on 32-bit x86.',
  },
};

interface TargetProfile {
  id: string;
  label: string;
  requiredMajor: number;
  note: string;
}

const TARGET_PROFILES: TargetProfile[] = [
  {
    id: 'mc-1.8.9',
    label: 'MC 1.8.9 / 1.12.2 / 1.16.5',
    requiredMajor: 8,
    note: 'Legacy Vanilla, Forge, Fabric & OptiFine require Java 8 strictly.',
  },
  {
    id: 'mc-1.17.1',
    label: 'MC 1.17 – 1.20.4',
    requiredMajor: 17,
    note: 'Mojang manifest requires Java 16+ (1.17) / Java 17 (1.18–1.20.4).',
  },
  {
    id: 'mc-1.20.5',
    label: 'MC 1.20.5 – 1.21.x',
    requiredMajor: 21,
    note: 'Official Mojang manifest requires Java 21.',
  },
  {
    id: 'babric',
    label: 'Babric (Beta 1.7.3)',
    requiredMajor: 17,
    note: 'Upstream GameLauncher.kt rule selects Java 17.',
  },
  {
    id: 'cleanroom-old',
    label: 'Cleanroom ≤ 0.4.4-alpha',
    requiredMajor: 21,
    note: 'Upstream GameLauncher.kt rule selects Java 21.',
  },
  {
    id: 'cleanroom-new',
    label: 'Cleanroom ≥ 0.5.0-alpha',
    requiredMajor: 25,
    note: 'Upstream GameLauncher.kt rule selects Java 25.',
  },
];

function isJavaCompatible(runtimeMajor: number, requiredMajor: number): boolean {
  if (requiredMajor <= 8) return runtimeMajor === 8;
  if (requiredMajor >= 16 && requiredMajor <= 17) return runtimeMajor >= 16 && runtimeMajor <= 17;
  if (requiredMajor === 21) return runtimeMajor === 21;
  if (requiredMajor >= 25) return runtimeMajor >= 25;
  return runtimeMajor === requiredMajor;
}

const PHASE6_FILES = [
  { file: 'nexora-phase6.patch', label: 'Phase 1–6 Patch (51 files)' },
  { file: 'NEXORA_JAVA_RUNTIME.md', label: 'NEXORA_JAVA_RUNTIME.md' },
  { file: 'NexoraRuntimeManager.kt', label: 'NexoraRuntimeManager.kt' },
  { file: 'RuntimesManager.kt', label: 'RuntimesManager.kt' },
  { file: 'GameLauncher.kt', label: 'GameLauncher.kt' },
  { file: 'JavaManageScreen.kt', label: 'JavaManageScreen.kt' },
];

export function JavaRuntimeTab() {
  const [selectedAbi, setSelectedAbi] = useState<AbiKey>('arm64-v8a');
  const [selectedTarget, setSelectedTarget] = useState<string>('mc-1.8.9');
  const [candidateJava, setCandidateJava] = useState<number>(21);

  const abiInfo = ABI_META[selectedAbi];
  const target = TARGET_PROFILES.find((t) => t.id === selectedTarget) ?? TARGET_PROFILES[0];
  const compatible = isJavaCompatible(candidateJava, target.requiredMajor);

  const totalCompressedMb = BUNDLED_RUNTIMES.reduce((acc, rt) => {
    const bin = rt.bins[selectedAbi];
    return bin === null ? acc : acc + rt.universalMb + bin;
  }, abiInfo.jnaMb ?? 0);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Terminal className="w-4 h-4" aria-hidden="true" />
              <span>Phase 6 · Java Runtime Manager</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              ABI Detection, ELF Verification &amp; Version-Matched JRE Selection
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Replaces upstream&apos;s blind <code className="font-mono text-[#E2E8F0]">&lt; targetJavaVersion</code>{' '}
              check with strict Minecraft-to-Java matching, adds static 20-byte ELF header validation without executing
              untrusted binaries, hardens <code className="font-mono text-[#E2E8F0]">uncompressTarXZ</code> against
              TarSlip/symlink escapes, and surfaces per-runtime storage and validation inside{' '}
              <code className="font-mono text-[#E2E8F0]">JavaManageScreen.kt</code>.
            </p>
          </div>
          <a
            href="/downloads/nexora-phase6.patch"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Phase 6 Patch
          </a>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Bundled JREs', value: '8 · 17 · 21 · 25' },
            { label: 'ARM Targets', value: 'arm64-v8a / armv7' },
            { label: 'NEXORA_* Strings', value: '121 EN / 121 ID' },
            { label: 'Build Status', value: 'Static Verified' },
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

      {/* Honest Container Verification Notice */}
      <div className="border border-amber-500/30 rounded-lg bg-amber-500/5 px-4 py-3 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-amber-100/90">
          This container does not include a JDK, Android SDK, or NDK. Kotlin syntax/balance checks, XML parsing,
          drawable/string lookups, and <code className="font-mono">git diff --check</code> passed statically, but
          Gradle compilation, APK packaging, and live Minecraft launches on ARMv7/ARM64 devices must be executed in
          Android Studio or CI (<code className="font-mono">nexora_debug_arm.yml</code>).
        </p>
      </div>

      {/* Interactive ABI Inspector & Bundled Archives */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Bundled Runtime Archives (<code className="font-mono text-xs">assets/runtimes/</code>)
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select device ABI">
              {(['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'] as AbiKey[]).map((abi) => (
                <button
                  key={abi}
                  type="button"
                  onClick={() => setSelectedAbi(abi)}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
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

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="border border-[#1F2937] rounded bg-[#111827] p-3">
                <div className="text-[#64748B]">ELF Architecture</div>
                <div className="mt-1 font-mono text-[#F8FAFC]">{abiInfo.elfName}</div>
              </div>
              <div className="border border-[#1F2937] rounded bg-[#111827] p-3">
                <div className="text-[#64748B]">Header e_machine</div>
                <div className="mt-1 font-mono text-[#F8FAFC] tabular-nums">{abiInfo.eMachine}</div>
              </div>
              <div className="border border-[#1F2937] rounded bg-[#111827] p-3">
                <div className="text-[#64748B]">Archive Payload</div>
                <div className="mt-1 font-mono text-[#00E5FF] tabular-nums">
                  {totalCompressedMb.toFixed(2)} MB
                </div>
              </div>
            </div>

            {abiInfo.warning && (
              <div className="border border-red-500/30 rounded bg-red-500/5 px-3.5 py-2.5 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs text-red-200/90 leading-relaxed">{abiInfo.warning}</p>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2937] text-[#64748B]">
                    <th className="py-2 pr-4 font-medium">Runtime</th>
                    <th className="py-2 pr-4 font-medium text-right">universal.tar.xz</th>
                    <th className="py-2 pr-4 font-medium text-right">bin-{abiInfo.elfName}.tar.xz</th>
                    <th className="py-2 text-right">Combined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]/70">
                  {BUNDLED_RUNTIMES.map((rt) => {
                    const bin = rt.bins[selectedAbi];
                    return (
                      <tr key={rt.id} className="hover:bg-[#111827]/60">
                        <td className="py-2.5 pr-4 font-mono text-[#E2E8F0]">{rt.label}</td>
                        <td className="py-2.5 pr-4 font-mono text-right text-[#94A3B8] tabular-nums">
                          {rt.universalMb.toFixed(2)} MB
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-right tabular-nums">
                          {bin !== null ? (
                            <span className="text-[#E2E8F0]">{bin.toFixed(2)} MB</span>
                          ) : (
                            <span className="text-red-400 font-semibold">MISSING</span>
                          )}
                        </td>
                        <td className="py-2.5 font-mono text-right tabular-nums">
                          {bin !== null ? (
                            <span className="text-[#00E5FF]">
                              {(rt.universalMb + bin).toFixed(2)} MB
                            </span>
                          ) : (
                            <span className="text-[#64748B]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-[#E2E8F0]">jna/jna-{abiInfo.elfName}.zip</td>
                    <td className="py-2.5 pr-4 font-mono text-right text-[#64748B]">—</td>
                    <td className="py-2.5 pr-4 font-mono text-right tabular-nums">
                      {abiInfo.jnaMb !== null ? (
                        <span className="text-[#E2E8F0]">{abiInfo.jnaMb.toFixed(2)} MB</span>
                      ) : (
                        <span className="text-amber-400 font-semibold">NOT BUNDLED</span>
                      )}
                    </td>
                    <td className="py-2.5 font-mono text-right tabular-nums text-[#94A3B8]">
                      {abiInfo.jnaMb !== null ? `${abiInfo.jnaMb.toFixed(2)} MB` : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Interactive Minecraft ↔ Java Compatibility Simulator */}
        <div className="lg:col-span-5 border border-[#1F2937] rounded-lg bg-[#0D131F] flex flex-col">
          <div className="px-5 py-4 border-b border-[#1F2937] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#A855F7]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Java Compatibility Matcher
            </h3>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col">
            <div>
              <label
                htmlFor="mc-target-select"
                className="block text-[11px] uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                Minecraft / Loader Target
              </label>
              <select
                id="mc-target-select"
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-[#1F2937] rounded text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
              >
                {TARGET_PROFILES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} (needs Java {t.requiredMajor})
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[#94A3B8]">{target.note}</p>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#64748B] mb-1.5">
                Configured Global Runtime
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[8, 17, 21, 25].map((ver) => (
                  <button
                    key={ver}
                    type="button"
                    onClick={() => setCandidateJava(ver)}
                    className={`py-2 text-xs font-mono rounded border transition-colors cursor-pointer ${
                      candidateJava === ver
                        ? 'border-[#A855F7] bg-[#A855F7]/20 text-[#F8FAFC] font-semibold'
                        : 'border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    Java {ver}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`mt-auto rounded-md border p-4 space-y-2 ${
                compatible
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : 'border-red-500/30 bg-red-500/5'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                {compatible ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-300">Direct Match — Uses Java {candidateJava}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-red-400" aria-hidden="true" />
                    <span className="text-red-300">
                      Blocked — Auto-Fallback to Java {target.requiredMajor}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                {compatible ? (
                  <>
                    <code className="font-mono">isJavaCompatibleForTarget({candidateJava}, {target.requiredMajor})</code>{' '}
                    returned <code className="font-mono text-emerald-300">true</code>. GameLauncher proceeds with
                    the selected runtime.
                  </>
                ) : (
                  <>
                    Upstream&apos;s <code className="font-mono">&lt; targetJavaVersion</code> check previously let
                    Java {candidateJava} launch Java {target.requiredMajor} targets. Nexora flags this incompatible
                    and calls <code className="font-mono">getExactJreName({target.requiredMajor})</code> first.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Safeguards + Deliverables */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#00E5FF]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Validation &amp; Security Controls</h3>
          </div>
          <ul className="space-y-2.5 text-xs text-[#CBD5E1] leading-relaxed">
            <li>
              <strong className="text-[#F8FAFC]">Canonical archive extraction:</strong>{' '}
              <code className="font-mono text-[#94A3B8]">RuntimesManager.uncompressTarXZ</code> blocks path-traversal
              entries (TarSlip) and unsafe symlinks escaping the runtime directory.
            </li>
            <li>
              <strong className="text-[#F8FAFC]">Static ELF architecture check:</strong>{' '}
              <code className="font-mono text-[#94A3B8]">NexoraRuntimeManager.inspectElfArch</code> reads only the
              20-byte ELF header of <code className="font-mono text-[#94A3B8]">bin/java</code> or{' '}
              <code className="font-mono text-[#94A3B8]">libjvm.so</code> without executing untrusted binaries.
            </li>
            <li>
              <strong className="text-[#F8FAFC]">Executable &amp; library verification:</strong> Verifies{' '}
              <code className="font-mono text-[#94A3B8]">bin/java</code> exists and has executable permission,{' '}
              <code className="font-mono text-[#94A3B8]">libjvm.so</code> matches JDK 8 or 11+ layout, and{' '}
              <code className="font-mono text-[#94A3B8]">JAVA_VERSION</code> metadata is valid.
            </li>
            <li>
              <strong className="text-[#F8FAFC]">Storage &amp; selection UI:</strong>{' '}
              <code className="font-mono text-[#94A3B8]">JavaManageScreen</code> displays total/per-runtime disk
              usage, active default check state, tap-to-select, auto-pick toggle, and per-row Validate dialog.
            </li>
          </ul>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 6 Artifacts</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PHASE6_FILES.map((item) => (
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
