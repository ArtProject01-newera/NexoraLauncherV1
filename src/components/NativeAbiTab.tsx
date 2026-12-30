import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { formatBytes, type AuditData, type ElfLibInfo } from '../types/audit';

interface NativeAbiTabProps {
  data: AuditData;
}

export function NativeAbiTab({ data }: NativeAbiTabProps) {
  const [abiFilter, setAbiFilter] = useState<'all' | 'arm64-v8a' | 'armeabi-v7a'>('all');
  const [alignFilter, setAlignFilter] = useState<'all' | '16k' | '4k'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ElfLibInfo | null>(null);

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return data.elfLibs
      .filter((lib) => (abiFilter === 'all' ? true : lib.abi === abiFilter))
      .filter((lib) => {
        if (alignFilter === '16k') return lib.aligned16k;
        if (alignFilter === '4k') return !lib.aligned16k;
        return true;
      })
      .filter(
        (lib) =>
          !q ||
          lib.file.toLowerCase().includes(q) ||
          lib.source.toLowerCase().includes(q) ||
          lib.needed.some((n) => n.toLowerCase().includes(q)),
      )
      .sort((a, b) => a.file.localeCompare(b.file) || a.abi.localeCompare(b.abi));
  }, [data.elfLibs, abiFilter, alignFilter, q]);

  const arm64 = data.elfLibs.filter((e) => e.abi === 'arm64-v8a');
  const arm32 = data.elfLibs.filter((e) => e.abi === 'armeabi-v7a');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            abi: 'arm64-v8a',
            total: arm64.length,
            aligned: arm64.filter((e) => e.aligned16k).length,
            arch: 'ELF64 / AArch64',
            note: 'Includes Turnip Vulkan (libvulkan_freedreno.so) and JNA 4.4.0–5.18.0 zip',
          },
          {
            abi: 'armeabi-v7a',
            total: arm32.length,
            aligned: arm32.filter((e) => e.aligned16k).length,
            arch: 'ELF32 / ARM',
            note: 'NEON FFmpeg + VirGL libs; missing jna-arm.zip and Turnip Vulkan driver',
          },
        ].map((item) => (
          <div key={item.abi} className="border border-[#1F2937] rounded-lg bg-[#111827] p-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-mono font-semibold text-[#F8FAFC]">{item.abi}</h3>
              <span className="text-xs text-[#94A3B8]">{item.arch}</span>
            </div>
            <div className="flex items-center gap-4 text-xs tabular-nums">
              <span className="text-[#E2E8F0]">{item.total} libraries</span>
              <span className="text-emerald-400">{item.aligned} aligned (16KB)</span>
              <span className="text-amber-400">{item.total - item.aligned} aligned (4KB)</span>
            </div>
            <p className="text-xs text-[#64748B]">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-lg">
            {(['all', 'arm64-v8a', 'armeabi-v7a'] as const).map((abi) => (
              <button
                key={abi}
                type="button"
                onClick={() => setAbiFilter(abi)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  abiFilter === abi ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {abi === 'all' ? 'Both ABIs' : abi}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-lg">
            {([
              { id: 'all', label: 'All Alignments' },
              { id: '16k', label: '16KB Ready' },
              { id: '4k', label: '4KB Only' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAlignFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  alignFilter === opt.id ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="relative block w-full lg:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search .so or NEEDED lib..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#111827] border border-[#1F2937] rounded-lg text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#38BDF8]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1F2937] text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">Library</th>
                <th className="px-4 py-3 font-medium">ABI</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium text-right">Size</th>
                <th className="px-4 py-3 font-medium">LOAD Align</th>
                <th className="px-4 py-3 font-medium">16KB Ready</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {filtered.map((lib) => {
                const isSelected =
                  selected?.file === lib.file && selected?.abi === lib.abi && selected?.source === lib.source;
                const isDupOpenAl = lib.file === 'libopenal.so';
                return (
                  <tr
                    key={`${lib.abi}-${lib.source}-${lib.file}`}
                    onClick={() => setSelected(lib)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#1E293B]' : 'hover:bg-[#172033]'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-mono text-[#F1F5F9]">
                      {lib.file}
                      {isDupOpenAl && <span className="ml-2 text-red-400">duplicate</span>}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#CBD5E1] whitespace-nowrap">{lib.abi}</td>
                    <td className="px-4 py-2.5 font-mono text-[#94A3B8] whitespace-nowrap">{lib.source}</td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums text-[#CBD5E1] whitespace-nowrap">
                      {formatBytes(lib.size)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#94A3B8] whitespace-nowrap">
                      {lib.loadAlign.join(', ')}
                    </td>
                    <td
                      className={`px-4 py-2.5 whitespace-nowrap font-medium ${
                        lib.aligned16k ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {lib.aligned16k ? 'Yes' : 'No (4KB)'}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                    No native libraries match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <aside className="border border-[#1F2937] rounded-lg bg-[#111827] p-4 space-y-3 xl:sticky xl:top-6">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">ELF Dependency Inspector</h3>
          {selected ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-mono text-[#38BDF8] break-all">{selected.file}</div>
                <div className="text-[#94A3B8] mt-0.5">
                  {selected.abi} · {selected.source} · {formatBytes(selected.size)}
                </div>
              </div>
              <div className="pt-2 border-t border-[#1F2937] space-y-1">
                <div className="text-[#94A3B8]">ELF Header</div>
                <div className="font-mono text-[#E2E8F0]">
                  {selected.class} · {selected.machine}
                </div>
              </div>
              <div className="pt-2 border-t border-[#1F2937] space-y-1">
                <div className="text-[#94A3B8]">LOAD Segment Alignment</div>
                <div className="font-mono text-[#E2E8F0]">{selected.loadAlign.join(', ')}</div>
              </div>
              <div className="pt-2 border-t border-[#1F2937] space-y-1.5">
                <div className="text-[#94A3B8]">DT_NEEDED ({selected.needed.length})</div>
                {selected.needed.length > 0 ? (
                  <ul className="space-y-1 font-mono text-[#CBD5E1]">
                    {selected.needed.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-[#64748B]">No DT_NEEDED entries reported.</div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              Select any shared library row to inspect its ELF class, machine architecture, LOAD segment alignment, and
              dynamic <code className="text-[#CBD5E1]">DT_NEEDED</code> entries extracted with <code className="text-[#CBD5E1]">readelf</code>.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
