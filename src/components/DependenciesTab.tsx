import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { formatBytes, type AuditData } from '../types/audit';

interface DependenciesTabProps {
  data: AuditData;
}

export function DependenciesTab({ data }: DependenciesTabProps) {
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'libraries' | 'artifacts' | 'plugins'>('libraries');

  const q = query.trim().toLowerCase();

  const filteredLibraries = useMemo(
    () =>
      data.libraries.filter(
        (lib) =>
          !q ||
          lib.alias.toLowerCase().includes(q) ||
          lib.group.toLowerCase().includes(q) ||
          lib.name.toLowerCase().includes(q) ||
          lib.version.toLowerCase().includes(q),
      ),
    [data.libraries, q],
  );

  const filteredArtifacts = useMemo(
    () =>
      data.localArtifacts.filter(
        (art) => !q || art.path.toLowerCase().includes(q) || art.name.toLowerCase().includes(q) || art.type.toLowerCase().includes(q),
      ),
    [data.localArtifacts, q],
  );

  const filteredPlugins = useMemo(
    () =>
      data.plugins.filter(
        (p) => !q || p.alias.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || p.version.toLowerCase().includes(q),
      ),
    [data.plugins, q],
  );

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#F8FAFC]">Gradle Modules (6/6 Preserved)</h2>
          <span className="text-xs text-[#94A3B8]">
            Gradle {data.upstream.gradleVersion} · AGP {data.upstream.agpVersion} · Kotlin {data.upstream.kotlinVersion}
          </span>
        </div>
        <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1F2937] text-xs text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Module</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Namespace</th>
                <th className="px-4 py-3 font-medium">JVM</th>
                <th className="px-4 py-3 font-medium text-right">Kotlin</th>
                <th className="px-4 py-3 font-medium text-right">Java</th>
                <th className="px-4 py-3 font-medium text-right">C/C++</th>
                <th className="px-4 py-3 font-medium text-right">.so</th>
                <th className="px-4 py-3 font-medium text-right">JAR/AAR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937] text-xs">
              {data.modules.map((m) => (
                <tr key={m.name} className="hover:bg-[#172033] transition-colors">
                  <td className="px-4 py-2.5 font-mono font-medium text-[#F1F5F9] whitespace-nowrap">{m.name}</td>
                  <td className="px-4 py-2.5 text-[#94A3B8] whitespace-nowrap">{m.type}</td>
                  <td className="px-4 py-2.5 font-mono text-[#CBD5E1] whitespace-nowrap">{m.namespace}</td>
                  <td className="px-4 py-2.5 font-mono text-[#94A3B8] whitespace-nowrap">{m.jvmTarget}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E2E8F0]">{m.ktFiles}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E2E8F0]">{m.javaFiles}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E2E8F0]">{m.nativeFiles}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E2E8F0]">{m.soFiles}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#94A3B8]">
                    {m.localJars}/{m.localAars}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-lg w-fit">
            {[
              { id: 'libraries', label: `Catalog (${data.libraries.length})` },
              { id: 'artifacts', label: `Local JAR/AAR (${data.localArtifacts.length})` },
              { id: 'plugins', label: `Plugins (${data.plugins.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id as 'libraries' | 'artifacts' | 'plugins')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === item.id ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="relative block w-full sm:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter dependencies..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#111827] border border-[#1F2937] rounded-lg text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#38BDF8]"
            />
          </label>
        </div>

        <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
          {view === 'libraries' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2937] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-medium">Catalog Alias</th>
                  <th className="px-4 py-3 font-medium">Group</th>
                  <th className="px-4 py-3 font-medium">Artifact</th>
                  <th className="px-4 py-3 font-medium text-right">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {filteredLibraries.map((lib) => (
                  <tr key={lib.alias} className="hover:bg-[#172033] transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[#E2E8F0]">{lib.alias}</td>
                    <td className="px-4 py-2.5 font-mono text-[#94A3B8]">{lib.group}</td>
                    <td className="px-4 py-2.5 font-mono text-[#CBD5E1]">{lib.name}</td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums text-[#38BDF8]">{lib.version}</td>
                  </tr>
                ))}
                {filteredLibraries.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[#64748B]">
                      No libraries match &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {view === 'artifacts' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2937] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-medium">Repository Path</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {filteredArtifacts.map((art) => (
                  <tr key={art.path} className="hover:bg-[#172033] transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[#E2E8F0]">{art.path}</td>
                    <td className="px-4 py-2.5 uppercase text-[#94A3B8]">{art.type}</td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums text-[#CBD5E1]">{formatBytes(art.size)}</td>
                  </tr>
                ))}
                {filteredArtifacts.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-[#64748B]">
                      No local JAR/AAR artifacts match &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {view === 'plugins' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2937] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-medium">Alias</th>
                  <th className="px-4 py-3 font-medium">Plugin ID</th>
                  <th className="px-4 py-3 font-medium text-right">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {filteredPlugins.map((p) => (
                  <tr key={p.alias} className="hover:bg-[#172033] transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[#E2E8F0]">{p.alias}</td>
                    <td className="px-4 py-2.5 font-mono text-[#CBD5E1]">{p.id}</td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums text-[#38BDF8]">{p.version}</td>
                  </tr>
                ))}
                {filteredPlugins.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-[#64748B]">
                      No Gradle plugins match &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
