import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { AuditData } from '../types/audit';

interface OverviewTabProps {
  data: AuditData;
  onNavigate: (tab: string) => void;
}

export function OverviewTab({ data, onNavigate }: OverviewTabProps) {
  const arm64 = data.elfLibs.filter((e) => e.abi === 'arm64-v8a');
  const arm32 = data.elfLibs.filter((e) => e.abi === 'armeabi-v7a');
  const arm64Aligned = arm64.filter((e) => e.aligned16k).length;
  const arm32Aligned = arm32.filter((e) => e.aligned16k).length;

  const verificationRows = [
    {
      task: 'Upstream repository cloned & audited',
      status: 'Done',
      tone: 'text-emerald-400',
      Icon: CheckCircle2,
      detail: `${data.upstream.totalFiles.toLocaleString()} tracked files at ${data.upstream.commitSha.slice(0, 12)}`,
    },
    {
      task: 'Application ID & branding patch prepared',
      status: 'Done',
      tone: 'text-emerald-400',
      Icon: CheckCircle2,
      detail: `applicationId=${data.nexora.applicationId}; internal namespace preserved (${data.jniBindingCount} JNI bindings safe)`,
    },
    {
      task: 'ELF binary audit (armeabi-v7a & arm64-v8a)',
      status: 'Done',
      tone: 'text-emerald-400',
      Icon: CheckCircle2,
      detail: `${arm64.length} arm64-v8a + ${arm32.length} armeabi-v7a libraries inspected via readelf`,
    },
    {
      task: 'GPL-3.0 license & upstream attribution',
      status: 'Done',
      tone: 'text-emerald-400',
      Icon: CheckCircle2,
      detail: 'LICENSE intact; MovTery (ZL2) & Star1xr (ZL2+) credits preserved across all locales',
    },
    {
      task: 'Gradle Sync & Kotlin compilation',
      status: 'Not run',
      tone: 'text-amber-400',
      Icon: Clock,
      detail: 'JDK 17, Gradle runtime, and Android SDK/NDK 25.2.9519653 are not installed in this container',
    },
    {
      task: 'Resource processing & assembleDebug APK',
      status: 'Not run',
      tone: 'text-amber-400',
      Icon: Clock,
      detail: 'Run locally or via included GitHub Actions workflow nexora_debug_arm.yml',
    },
    {
      task: 'ARMv7 / ARM64 device runtime verification',
      status: 'Unverified',
      tone: 'text-amber-400',
      Icon: AlertTriangle,
      detail: 'Do not claim ARMv7 or ARM64 compatibility until built APKs are tested on target hardware',
    },
  ];

  const findings = [
    {
      title: 'Duplicate libopenal.so across jniLibs and AAR',
      severity: 'High risk',
      tone: 'text-red-400',
      body: 'Both ZalithLauncher/src/main/jniLibs/ (~15.2 MB arm64 / ~14.6 MB armv7, 4KB-aligned, links libOpenSLES.so) and openal-soft-release.aar (~1.9 MB arm64 / ~1.3 MB armv7, 16KB-aligned) ship libopenal.so. pickFirsts currently only lists libbytehook.so.',
      action: () => onNavigate('native'),
      actionLabel: 'Inspect ELF audit',
    },
    {
      title: 'Missing JNA archive for armeabi-v7a',
      severity: 'Warning',
      tone: 'text-amber-400',
      body: 'assets/runtimes/jna/ only ships jna-arm64.zip (25 JNA versions, 4.4.0–5.18.0). On ARMv7, GameLauncher falls back to jniLibs/armeabi-v7a/libjnidispatch.so (120 KB) rather than version-matched binaries.',
      action: () => onNavigate('runtime'),
      actionLabel: 'Inspect runtimes',
    },
    {
      title: '16KB page-size alignment (Android 15+)',
      severity: 'Warning',
      tone: 'text-amber-400',
      body: `Only ${arm64Aligned}/${arm64.length} arm64-v8a and ${arm32Aligned}/${arm32.length} armeabi-v7a libraries are 16KB-aligned. useLegacyPackaging = true extracts libraries on install, but native 16KB device compliance requires re-linking.`,
      action: () => onNavigate('native'),
      actionLabel: 'Filter 4KB libraries',
    },
    {
      title: 'Committed debug keystore passwords upstream',
      severity: 'Security note',
      tone: 'text-amber-400',
      body: 'ZalithLauncher/gradle.properties commits default_store_password and default_key_password for zalith_launcher_debug.jks. Replace with environment variables or CI secrets before public release.',
      action: () => onNavigate('docs'),
      actionLabel: 'Open change log',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#1F2937] border border-[#1F2937] rounded-lg overflow-hidden">
        {[
          { label: 'Application ID', value: data.nexora.applicationId, note: 'Internal namespace kept' },
          { label: 'Preserved Modules', value: `${data.modules.length} / 6`, note: 'Gradle 9.4.1 · AGP 9.2.0' },
          { label: 'Native Libraries Audited', value: `${data.elfLibs.length}`, note: `${arm64.length} arm64 · ${arm32.length} armv7` },
          { label: 'Fork Patch Scope', value: `${data.diffFiles.length} files`, note: `Version ${data.nexora.versionName} · API ${data.nexora.minApi}+` },
        ].map((metric) => (
          <div key={metric.label} className="bg-[#111827] px-5 py-4">
            <div className="text-xs text-[#94A3B8]">{metric.label}</div>
            <div className="mt-1.5 text-lg font-semibold text-[#F8FAFC] tabular-nums truncate">{metric.value}</div>
            <div className="mt-1 text-xs text-[#64748B]">{metric.note}</div>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Phase 1 Build &amp; Verification Status</h2>
          <span className="text-xs text-[#94A3B8]">Honest status based on current Linux workspace capabilities</span>
        </div>
        <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1F2937] text-xs text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Check</th>
                <th className="px-4 py-3 font-medium w-32">Status</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {verificationRows.map((row) => (
                <tr key={row.task} className="hover:bg-[#172033] transition-colors">
                  <td className="px-4 py-3 text-[#E2E8F0]">{row.task}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${row.tone}`}>
                      <row.Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#94A3B8]">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Identity &amp; Upstream Base</h2>
          <dl className="border border-[#1F2937] rounded-lg bg-[#111827] divide-y divide-[#1F2937] text-sm">
            {[
              ['Application Name', data.nexora.appName],
              ['Filesystem Identifier', data.nexora.identifier],
              ['Application ID', data.nexora.applicationId],
              ['Internal Namespace', data.nexora.internalNamespace],
              ['Version / Code', `${data.nexora.versionName} (${data.nexora.versionCode})`],
              ['Developer', data.nexora.developer],
              ['Target ABIs', data.nexora.targetAbis.join(', ')],
              ['SDK / NDK', `min ${data.upstream.minSdk} · target ${data.upstream.targetSdk} · compile ${data.upstream.compileSdk} · NDK ${data.upstream.ndkVersion}`],
              ['Upstream Commit', data.upstream.commitSha.slice(0, 12) + ' · ' + data.upstream.commitDate.slice(0, 10)],
              ['License', `${data.upstream.license} (preserved verbatim)`],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 px-4 py-2.5">
                <dt className="text-xs text-[#94A3B8]">{k}</dt>
                <dd className="text-xs font-mono text-[#E2E8F0] break-all tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Critical Audit Findings</h2>
          <div className="border border-[#1F2937] rounded-lg bg-[#111827] divide-y divide-[#1F2937]">
            {findings.map((f) => (
              <div key={f.title} className="p-4 space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-medium text-[#F1F5F9]">{f.title}</h3>
                  <span className={`text-xs font-medium shrink-0 ${f.tone}`}>{f.severity}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#94A3B8]">{f.body}</p>
                <button
                  type="button"
                  onClick={f.action}
                  className="pt-1 text-xs font-medium text-[#38BDF8] hover:text-[#7DD3FC] transition-colors cursor-pointer"
                >
                  {f.actionLabel} →
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
