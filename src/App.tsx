/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  Cpu,
  Download,
  FileDiff,
  FileText,
  Gamepad2,
  Layers,
  LayoutDashboard,
  Menu,
  Package,
  Palette,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import rawAudit from './data/nexoraAudit.json';
import { AccountSystemTab } from './components/AccountSystemTab';
import { BrandingTab } from './components/BrandingTab';
import { ControlSystemTab } from './components/ControlSystemTab';
import { DependenciesTab } from './components/DependenciesTab';
import { DiffManifestTab } from './components/DiffManifestTab';
import { DocsDownloadsTab } from './components/DocsDownloadsTab';
import { GameEngineTab } from './components/GameEngineTab';
import { JavaRuntimeTab } from './components/JavaRuntimeTab';
import { MainUiTab } from './components/MainUiTab';
import { NativeAbiTab } from './components/NativeAbiTab';
import { OverviewTab } from './components/OverviewTab';
import { RuntimeLwjglTab } from './components/RuntimeLwjglTab';
import { VersionManagerTab } from './components/VersionManagerTab';
import type { AuditData } from './types/audit';

const auditData = rawAudit as unknown as AuditData;

const NAV_ITEMS = [
  { id: 'controls', label: 'Control System', Icon: Gamepad2 },
  { id: 'engine', label: 'Game Engine', Icon: Layers },
  { id: 'javaruntime', label: 'Java Runtime', Icon: Terminal },
  { id: 'versions', label: 'Version Manager', Icon: Download },
  { id: 'accounts', label: 'Account System', Icon: ShieldCheck },
  { id: 'mainui', label: 'Main UI Studio', Icon: Smartphone },
  { id: 'branding', label: 'Branding Studio', Icon: Palette },
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'deps', label: 'Modules & Dependencies', Icon: Package },
  { id: 'native', label: 'Native ABI & ELF', Icon: Cpu },
  { id: 'runtime', label: 'JRE & LWJGL', Icon: Layers },
  { id: 'diff', label: 'Fork Diff & Manifest', Icon: FileDiff },
  { id: 'docs', label: 'Docs & Downloads', Icon: FileText },
] as const;

type TabId = (typeof NAV_ITEMS)[number]['id'];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('controls');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const handleNavigate = (tab: string) => {
    setActiveTab(tab as TabId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#1F2937] bg-[#0D131F]">
        <div className="px-5 py-5 border-b border-[#1F2937]">
          <div className="text-base font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap">
            Nexora Launcher
          </div>
          <div className="mt-1 text-xs text-[#64748B]">Phase 8 Controls · GPL-3.0</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace sections">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1E293B] text-[#F8FAFC] font-medium'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0] hover:bg-[#141D2E]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#38BDF8]' : 'text-[#64748B]'}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-[#1F2937] text-xs text-[#64748B] space-y-1">
          <div className="font-mono text-[#94A3B8] truncate">{auditData.nexora.applicationId}</div>
          <div>Base: Star1xr/ZalithLauncher2Plus</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-[#0D131F] border-r border-[#1F2937] flex flex-col">
            <div className="px-5 py-4 border-b border-[#1F2937] flex items-center justify-between">
              <span className="text-base font-semibold text-[#F8FAFC]">Nexora Launcher</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavigate(id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1E293B] text-[#F8FAFC] font-medium'
                        : 'text-[#94A3B8] hover:text-[#E2E8F0] hover:bg-[#141D2E]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#38BDF8]' : 'text-[#64748B]'}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-[#1F2937] bg-[#0B0F17]/95 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap">Nexora Launcher</span>
              <span className="text-[#475569] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#F8FAFC] truncate">{currentNav.label}</h1>
            </div>
          </div>

          <a
            href="/downloads/nexora-phase8.patch"
            download
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Phase 8 Patch
          </a>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-8">
          {activeTab === 'controls' && <ControlSystemTab />}
          {activeTab === 'engine' && <GameEngineTab />}
          {activeTab === 'javaruntime' && <JavaRuntimeTab />}
          {activeTab === 'versions' && <VersionManagerTab />}
          {activeTab === 'accounts' && <AccountSystemTab />}
          {activeTab === 'mainui' && <MainUiTab />}
          {activeTab === 'branding' && <BrandingTab />}
          {activeTab === 'overview' && <OverviewTab data={auditData} onNavigate={handleNavigate} />}
          {activeTab === 'deps' && <DependenciesTab data={auditData} />}
          {activeTab === 'native' && <NativeAbiTab data={auditData} />}
          {activeTab === 'runtime' && <RuntimeLwjglTab data={auditData} />}
          {activeTab === 'diff' && <DiffManifestTab data={auditData} />}
          {activeTab === 'docs' && <DocsDownloadsTab />}
        </main>

        <footer className="px-4 sm:px-8 py-5 border-t border-[#1F2937] text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-2">
          <span>
            Fork of Star1xr/ZalithLauncher2Plus ({auditData.upstream.commitSha.slice(0, 12)}) · Licensed under GPL-3.0
          </span>
          <span>Nexora Team · Phase 1–8 Workbench</span>
        </footer>
      </div>
    </div>
  );
}
