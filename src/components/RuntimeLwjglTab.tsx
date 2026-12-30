import { formatBytes, type AuditData } from '../types/audit';

interface RuntimeLwjglTabProps {
  data: AuditData;
}

export function RuntimeLwjglTab({ data }: RuntimeLwjglTabProps) {
  const jreRuntimes = data.runtimes.filter((r) => r.name.startsWith('jre-'));
  const jnaRuntime = data.runtimes.find((r) => r.name === 'jna');
  const lwjglJars = data.localArtifacts.filter((a) => a.path.startsWith('LWJGL/'));

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Bundled Java Runtimes (assets/runtimes)</h2>
          <span className="text-xs text-[#94A3B8]">
            arm-dual builds retain universal + bin-arm.tar.xz + bin-arm64.tar.xz
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jreRuntimes.map((rt) => {
            const hasArm64 = rt.files.some((f) => f.name === 'bin-arm64.tar.xz');
            const hasArm = rt.files.some((f) => f.name === 'bin-arm.tar.xz');
            const hasX86 = rt.files.some((f) => f.name === 'bin-x86.tar.xz');
            const hasX64 = rt.files.some((f) => f.name === 'bin-x86_64.tar.xz');
            return (
              <div key={rt.name} className="border border-[#1F2937] rounded-lg bg-[#111827] p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-mono font-semibold text-[#F8FAFC]">{rt.name}</h3>
                  <span className="text-xs font-mono text-[#64748B] truncate max-w-[160px]" title={rt.version}>
                    v{rt.version.slice(0, 10)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className={hasArm64 ? 'text-emerald-400' : 'text-red-400'}>
                    arm64: {hasArm64 ? 'present' : 'missing'}
                  </span>
                  <span className={hasArm ? 'text-emerald-400' : 'text-red-400'}>
                    arm: {hasArm ? 'present' : 'missing'}
                  </span>
                  <span className={hasX64 ? 'text-[#94A3B8]' : 'text-amber-400'}>
                    x86_64: {hasX64 ? 'present' : 'missing'}
                  </span>
                  <span className={hasX86 ? 'text-[#94A3B8]' : 'text-amber-400'}>
                    x86: {hasX86 ? 'present' : 'missing'}
                  </span>
                </div>
                <div className="divide-y divide-[#1F2937] border-t border-[#1F2937]">
                  {rt.files
                    .filter((f) => f.name !== 'version')
                    .map((f) => (
                      <div key={f.name} className="flex items-center justify-between py-1.5 text-xs">
                        <span className="font-mono text-[#CBD5E1]">{f.name}</span>
                        <span className="font-mono tabular-nums text-[#94A3B8]">{formatBytes(f.size)}</span>
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {jnaRuntime && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#F8FAFC]">JNA Native Bundle</h2>
            <span className="text-xs text-amber-400">ARMv7 gap detected</span>
          </div>
          <div className="border border-[#1F2937] rounded-lg bg-[#111827] p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span className="text-[#E2E8F0] font-mono">assets/runtimes/jna/</span>
              <span className="text-emerald-400">jna-arm64.zip: present (25 JNA versions, 4.4.0–5.18.0)</span>
              <span className="text-amber-400">jna-arm.zip: missing</span>
            </div>
            <p className="text-[#94A3B8] leading-relaxed">
              On <code className="text-[#CBD5E1]">arm64-v8a</code>, <code className="text-[#CBD5E1]">UnpackJnaTask</code> extracts versioned{' '}
              <code className="text-[#CBD5E1]">libjnidispatch.so</code> binaries matched to each Minecraft version&apos;s{' '}
              <code className="text-[#CBD5E1]">net.java.dev.jna:jna:*</code> library. On{' '}
              <code className="text-[#CBD5E1]">armeabi-v7a</code>, no zip archive is bundled, so{' '}
              <code className="text-[#CBD5E1]">GameLauncher.kt</code> falls back to{' '}
              <code className="text-[#CBD5E1]">PathManager.DIR_NATIVE_LIB/libjnidispatch.so</code> (120 KB).
            </p>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#F8FAFC]">:LWJGL Module (3.3.6)</h2>
            <span className="text-xs text-[#94A3B8]">Java 8 toolchain</span>
          </div>
          <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2937] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-medium">Artifact</th>
                  <th className="px-4 py-3 font-medium text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {lwjglJars.map((art) => (
                  <tr key={art.path} className="hover:bg-[#172033] transition-colors">
                    <td className="px-4 py-2 font-mono text-[#CBD5E1]">{art.path}</td>
                    <td className="px-4 py-2 font-mono text-right tabular-nums text-[#94A3B8]">
                      {formatBytes(art.size)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Launcher &amp; Runtime Components</h2>
          <div className="border border-[#1F2937] rounded-lg bg-[#111827] divide-y divide-[#1F2937]">
            {data.components.map((comp) => (
              <div key={comp.name} className="p-4 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-mono font-medium text-[#F1F5F9]">{comp.name}</h3>
                  <span className="text-xs font-mono text-[#64748B]">version {comp.version || '—'}</span>
                </div>
                <div className="space-y-1">
                  {comp.files.map((f) => (
                    <div key={f.name} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#94A3B8]">{f.name}</span>
                      <span className="font-mono tabular-nums text-[#64748B]">{formatBytes(f.size)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
