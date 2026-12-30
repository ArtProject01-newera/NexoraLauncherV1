import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { AuditData } from '../types/audit';

interface DiffManifestTabProps {
  data: AuditData;
}

export function DiffManifestTab({ data }: DiffManifestTabProps) {
  const [section, setSection] = useState<'diff' | 'manifest' | 'jni'>('diff');
  const [selectedDiff, setSelectedDiff] = useState(0);
  const [copied, setCopied] = useState(false);

  const activeText =
    section === 'diff'
      ? data.diffFiles[selectedDiff]?.diff ?? data.fullPatch
      : section === 'manifest'
        ? data.manifestXml
        : data.jniBindings.join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-lg w-fit">
          {[
            { id: 'diff', label: `Fork Diff (${data.diffFiles.length} files)` },
            { id: 'manifest', label: 'AndroidManifest.xml' },
            { id: 'jni', label: `JNI Bindings (${data.jniBindingCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id as 'diff' | 'manifest' | 'jni')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === tab.id ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8F0] bg-[#111827] border border-[#1F2937] rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <a
            href={section === 'manifest' ? '/downloads/AndroidManifest.xml' : '/downloads/nexora-phase1.patch'}
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B0F17] bg-[#38BDF8] rounded-lg hover:bg-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {section === 'manifest' ? 'Download Manifest' : 'Download Full Patch'}
          </a>
        </div>
      </div>

      {section === 'diff' && (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 items-start">
          <div className="border border-[#1F2937] rounded-lg bg-[#111827] divide-y divide-[#1F2937]">
            {data.diffFiles.map((file, idx) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedDiff(idx)}
                className={`w-full text-left px-3.5 py-2.5 text-xs font-mono break-all transition-colors cursor-pointer ${
                  selectedDiff === idx
                    ? 'bg-[#1E293B] text-[#38BDF8]'
                    : 'text-[#CBD5E1] hover:bg-[#172033]'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>

          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-x-auto">
            <div className="px-4 py-2.5 border-b border-[#1F2937] text-xs font-mono text-[#94A3B8]">
              {data.diffFiles[selectedDiff]?.path}
            </div>
            <pre className="p-4 text-xs leading-relaxed">
              {(data.diffFiles[selectedDiff]?.diff ?? '').split('\n').map((line, i) => {
                let cls = 'text-[#CBD5E1]';
                if (line.startsWith('+') && !line.startsWith('+++')) cls = 'text-emerald-400 bg-emerald-950/35';
                else if (line.startsWith('-') && !line.startsWith('---')) cls = 'text-red-400 bg-red-950/35';
                else if (line.startsWith('@@')) cls = 'text-[#38BDF8]';
                else if (line.startsWith('diff ') || line.startsWith('index ') || line.startsWith('---') || line.startsWith('+++'))
                  cls = 'text-[#64748B]';
                return (
                  <div key={i} className={`px-2 -mx-2 whitespace-pre ${cls}`}>
                    {line || ' '}
                  </div>
                );
              })}
            </pre>
          </div>
        </div>
      )}

      {section === 'manifest' && (
        <div className="space-y-3">
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            No edits were required in <code className="text-[#CBD5E1]">AndroidManifest.xml</code>: the app label uses{' '}
            <code className="text-[#CBD5E1]">${'{launcher_name}'}</code> (injected as{' '}
            <code className="text-[#CBD5E1]">Nexora Launcher</code> from <code className="text-[#CBD5E1]">gradle.properties</code>),
            provider authorities use <code className="text-[#CBD5E1]">${'{packageName}'}</code> (auto-resolving to{' '}
            <code className="text-[#CBD5E1]">com.nexora.launcher</code>), and activity names resolve against the preserved{' '}
            <code className="text-[#CBD5E1]">namespace</code> (<code className="text-[#CBD5E1]">com.movtery.zalithlauncher</code>).
          </p>
          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-x-auto max-h-[600px] overflow-y-auto">
            <pre className="p-4 text-xs leading-relaxed text-[#CBD5E1]">{data.manifestXml}</pre>
          </div>
        </div>
      )}

      {section === 'jni' && (
        <div className="space-y-3">
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            These {data.jniBindingCount} native C/C++ bindings in <code className="text-[#CBD5E1]">ZalithLauncher/src/main/jni/</code>{' '}
            hardcode <code className="text-[#CBD5E1]">com/movtery/zalithlauncher</code> class paths and{' '}
            <code className="text-[#CBD5E1]">Java_com_movtery_zalithlauncher_*</code> function names. Keeping the internal namespace intact
            ensures full compatibility with the Minecraft Java launching engine.
          </p>
          <div className="border border-[#1F2937] rounded-lg bg-[#0D131F] overflow-x-auto">
            <pre className="p-4 text-xs leading-relaxed text-[#E2E8F0]">{data.jniBindings.join('\n')}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
