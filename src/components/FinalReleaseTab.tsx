import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  GitBranch,
  KeyRound,
  Lock,
  PackageCheck,
  Rocket,
  Scale,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

interface BuildTarget {
  id: string;
  label: string;
  variant: 'Debug' | 'Release';
  abi: string;
  command: string;
  status: 'Ready in CI' | 'Conditional';
  note: string;
}

const BUILD_TARGETS: BuildTarget[] = [
  {
    id: 'debug-arm64',
    label: 'Debug APK (ARM64)',
    variant: 'Debug',
    abi: 'arm64-v8a',
    command: './gradlew :ZalithLauncher:assembleDebug -Darch=arm64',
    status: 'Ready in CI',
    note: 'Includes Turnip Vulkan & jna-arm64.zip.',
  },
  {
    id: 'debug-arm',
    label: 'Debug APK (ARMv7)',
    variant: 'Debug',
    abi: 'armeabi-v7a',
    command: './gradlew :ZalithLauncher:assembleDebug -Darch=arm',
    status: 'Ready in CI',
    note: '32-bit ARM build; lacks jna-arm.zip bundle.',
  },
  {
    id: 'release-arm64',
    label: 'Release APK (ARM64)',
    variant: 'Release',
    abi: 'arm64-v8a',
    command: './gradlew :ZalithLauncher:assembleRelease -Darch=arm64',
    status: 'Ready in CI',
    note: 'Recommended release artifact; signed via GitHub Secrets.',
  },
  {
    id: 'release-arm',
    label: 'Release APK (ARMv7)',
    variant: 'Release',
    abi: 'armeabi-v7a',
    command: './gradlew :ZalithLauncher:assembleRelease -Darch=arm',
    status: 'Ready in CI',
    note: 'Legacy 32-bit release artifact; 2048 MB heap cap enforced.',
  },
  {
    id: 'universal',
    label: 'Universal APK (arm-dual)',
    variant: 'Release',
    abi: 'armeabi-v7a + arm64-v8a',
    command: './gradlew :ZalithLauncher:assembleRelease -Darch=arm-dual',
    status: 'Conditional',
    note: 'Enable only after resolving duplicate libopenal.so & confirming both ABIs on device.',
  },
];

const CI_STAGES = [
  { step: '1. Security Gate', detail: 'Blocks committed *.jks, *.keystore, and *.p12 files' },
  { step: '2. Gradle Validation', detail: 'Validates wrapper, tasks & NDK 25.2.9519653 setup' },
  { step: '3. Kotlin Compilation', detail: 'Runs :ZalithLauncher:compileDebugKotlin with build log' },
  { step: '4. Build Matrix', detail: 'Assembles Debug/Release for arm & arm64 (optional arm-dual)' },
  { step: '5. Secret-Only Signing', detail: 'Decodes keystore in $RUNNER_TEMP, runs apksigner, shreds file' },
  { step: '6. Artifacts & Draft Release', detail: 'Uploads APKs, SHA-256 checksums, logs & draft GitHub Release' },
];

const REQUIRED_SECRETS = [
  { name: 'NEXORA_KEYSTORE_BASE64', desc: 'Base64-encoded release .jks file (never committed)' },
  { name: 'NEXORA_KEYSTORE_PASSWORD', desc: 'Keystore store password' },
  { name: 'NEXORA_KEY_ALIAS', desc: 'Release signing key alias' },
  { name: 'NEXORA_KEY_PASSWORD', desc: 'Release key password' },
];

const CHECKLIST_STORAGE_KEY = 'nexora_phase14_release_checklist_v1';

const RELEASE_CHECKLIST = [
  { id: 'no-keystore', label: 'No release keystore or password committed to repository' },
  { id: 'openal', label: 'Duplicate libopenal.so packaging conflict resolved in Gradle' },
  { id: 'ci-pass', label: 'GitHub Actions nexora_release_v1.yml completed with build logs' },
  { id: 'signed', label: 'Release APKs verified with apksigner verify --print-certs' },
  { id: 'arm64-test', label: 'Release ARM64 APK installed & tested on physical arm64-v8a device' },
  { id: 'armv7-test', label: 'Release ARMv7 APK installed & tested on physical armeabi-v7a device' },
  { id: 'docs', label: 'README, Changelog, Install Guide & Known Issues reviewed' },
  { id: 'gpl', label: 'GPL-3.0 license & upstream attribution attached to draft release' },
];

const DOC_TABS = [
  { file: 'README_v1.0.0.md', label: 'README' },
  { file: 'CHANGELOG_v1.0.0.md', label: 'Changelog' },
  { file: 'INSTALL_v1.0.0.md', label: 'Install Guide' },
  { file: 'LICENSE_GPL3.txt', label: 'GPL-3.0 & Credits' },
  { file: 'nexora_release_v1.yml', label: 'GitHub Actions YAML' },
];

const PHASE14_ARTIFACTS = [
  { file: 'nexora-phase14.patch', label: 'nexora-phase14.patch' },
  { file: 'nexora_release_v1.yml', label: 'nexora_release_v1.yml' },
  { file: 'README_v1.0.0.md', label: 'README_v1.0.0.md' },
  { file: 'CHANGELOG_v1.0.0.md', label: 'CHANGELOG_v1.0.0.md' },
  { file: 'INSTALL_v1.0.0.md', label: 'INSTALL_v1.0.0.md' },
  { file: 'LICENSE_GPL3.txt', label: 'LICENSE_GPL3.txt' },
];

function loadChecklist(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return { 'no-keystore': true, docs: true, gpl: true };
    return JSON.parse(raw) as Record<string, boolean>;
  } catch {
    return { 'no-keystore': true, docs: true, gpl: true };
  }
}

export function FinalReleaseTab() {
  const [checked, setChecked] = useState<Record<string, boolean>>(loadChecklist);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [docFile, setDocFile] = useState<string>('README_v1.0.0.md');
  const [docText, setDocText] = useState<string>('Loading release document...');

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore quota errors
    }
  }, [checked]);

  useEffect(() => {
    let active = true;
    setDocText('Loading release document...');
    fetch(`/downloads/${docFile}`)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((text) => {
        if (active) setDocText(text);
      })
      .catch(() => {
        if (active) setDocText('Could not load document preview.');
      });
    return () => {
      active = false;
    };
  }, [docFile]);

  const completedCount = RELEASE_CHECKLIST.filter((c) => checked[c.id]).length;

  const copyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
              <Rocket className="w-4 h-4" aria-hidden="true" />
              <span>Phase 14 · Final Release Candidate</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              Nexora Launcher v1.0.0 — Release Pipeline &amp; Documentation
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Prepares <strong className="text-[#E2E8F0]">Nexora Launcher v1.0.0</strong> with automated GitHub
              Actions builds (Debug, Release, ARMv7, ARM64, conditional Universal), Gradle/Kotlin validation,
              secret-only signing, SHA-256 checksums, build logs, README, Changelog, Installation Guide, and GPL-3.0
              attribution. Releases are created as <strong>drafts</strong> until verified on physical hardware.
            </p>
          </div>
          <a
            href="/downloads/nexora_release_v1.yml"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Release Workflow
          </a>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Target Version', value: 'v1.0.0 (Draft)' },
            { label: 'Signing Policy', value: 'GitHub Secrets Only' },
            { label: 'License', value: 'GPL-3.0' },
            { label: 'Pre-Publish Gate', value: `${completedCount} / ${RELEASE_CHECKLIST.length} Ready` },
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

      {/* Pre-Publish Warning */}
      <div className="border border-amber-500/40 rounded-lg bg-amber-500/10 px-4 py-3.5 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-amber-100/90">
          Do <strong>not</strong> publish Release APKs publicly until GitHub Actions compiles &amp; signs them with
          your private keystore secrets, <code className="font-mono">apksigner verify</code> succeeds, and both{' '}
          <code className="font-mono">arm64-v8a</code> and <code className="font-mono">armeabi-v7a</code> APKs pass
          real device installation and launch testing.
        </p>
      </div>

      {/* Build Matrix */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2937] flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[#00E5FF]" />
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Build Target Matrix (Debug / Release / ABI)</h3>
        </div>
        <div className="divide-y divide-[#1F2937]/70">
          {BUILD_TARGETS.map((t) => (
            <div
              key={t.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#111827]/60"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#F8FAFC]">{t.label}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#111827] border border-[#1F2937] text-[#38BDF8]">
                    {t.abi}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      t.status === 'Conditional'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    {t.status.toUpperCase()}
                  </span>
                </div>
                <div className="text-xs text-[#94A3B8]">{t.note}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <code className="px-2.5 py-1.5 text-[11px] font-mono bg-[#07090F] border border-[#1F2937] rounded text-[#CBD5E1] max-w-[360px] truncate">
                  {t.command}
                </code>
                <button
                  type="button"
                  onClick={() => copyCommand(t.id, t.command)}
                  aria-label={`Copy command for ${t.label}`}
                  className="p-1.5 rounded border border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#00E5FF] cursor-pointer"
                >
                  {copiedId === t.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CI/CD Pipeline + Required Secrets */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <GitBranch className="w-4 h-4 text-[#A855F7]" />
            <span>GitHub Actions Pipeline (nexora_release_v1.yml)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CI_STAGES.map((s) => (
              <div key={s.step} className="border border-[#1F2937] rounded-md bg-[#111827] p-3 space-y-1">
                <div className="text-xs font-mono font-semibold text-[#00E5FF]">{s.step}</div>
                <div className="text-xs text-[#CBD5E1]">{s.detail}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <KeyRound className="w-4 h-4 text-amber-400" />
            <span>Required GitHub Secrets</span>
          </div>
          <p className="text-xs text-[#94A3B8] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Zero keystores or passwords are stored in the repository.</span>
          </p>
          <div className="space-y-2">
            {REQUIRED_SECRETS.map((sec) => (
              <div key={sec.name} className="border border-[#1F2937] rounded-md bg-[#111827] px-3 py-2">
                <div className="text-[11px] font-mono text-[#38BDF8] font-semibold">{sec.name}</div>
                <div className="text-[11px] text-[#94A3B8]">{sec.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pre-Publish Checklist + Artifacts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Pre-Publication Release Gate Checklist</span>
            </div>
            <span className="text-xs font-mono text-[#00E5FF] tabular-nums">
              {completedCount}/{RELEASE_CHECKLIST.length}
            </span>
          </div>
          <div className="space-y-2">
            {RELEASE_CHECKLIST.map((item) => (
              <label
                key={item.id}
                className="flex items-start gap-2.5 px-3 py-2 rounded-md border border-[#1F2937] bg-[#111827] text-xs text-[#CBD5E1] cursor-pointer hover:border-[#334155]"
              >
                <input
                  type="checkbox"
                  checked={Boolean(checked[item.id])}
                  onChange={(e) => setChecked((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                  className="mt-0.5 accent-[#00E5FF]"
                />
                <span className={checked[item.id] ? 'line-through text-[#64748B]' : ''}>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] p-5 space-y-3 self-start">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Phase 14 Release Artifacts</h3>
          <div className="space-y-2">
            {PHASE14_ARTIFACTS.map((item) => (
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
          <div className="pt-2 border-t border-[#1F2937] text-[11px] text-[#64748B] flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span>Fork of Star1xr/ZalithLauncher2Plus · GPL-3.0</span>
          </div>
        </div>
      </section>

      {/* Live Release Docs Preview */}
      <section className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {DOC_TABS.map((d) => (
              <button
                key={d.file}
                type="button"
                onClick={() => setDocFile(d.file)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md cursor-pointer ${
                  docFile === d.file
                    ? 'bg-[#00E5FF] text-[#002029] font-semibold'
                    : 'bg-[#111827] border border-[#1F2937] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {d.file.endsWith('.yml') ? <Terminal className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                {d.label}
              </button>
            ))}
          </div>
          <a
            href={`/downloads/${docFile}`}
            download
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono text-[#38BDF8] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            {docFile}
          </a>
        </div>
        <pre className="p-4 text-xs font-mono leading-relaxed text-[#CBD5E1] bg-[#07090F] max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
          {docText}
        </pre>
      </section>

      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        <span>All Phase 1–14 workbench modules and downloadable release artifacts are ready.</span>
      </div>
    </div>
  );
}
