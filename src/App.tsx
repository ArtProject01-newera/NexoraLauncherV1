/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Cpu,
  Download,
  FileDiff,
  FileText,
  FolderOpen,
  Gamepad2,
  Gauge,
  HardDrive,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Palette,
  Rocket,
  Settings,
  ShieldCheck,
  Smartphone,
  Store,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import rawAudit from './data/nexoraAudit.json';
import { AccountSystemTab } from './components/AccountSystemTab';
import { BrandingTab } from './components/BrandingTab';
import { CompatibilityTestingTab } from './components/CompatibilityTestingTab';
import { ContentCenterTab } from './components/ContentCenterTab';
import { ControlSystemTab } from './components/ControlSystemTab';
import { DependenciesTab } from './components/DependenciesTab';
import { DiffManifestTab } from './components/DiffManifestTab';
import { DocsDownloadsTab } from './components/DocsDownloadsTab';
import { FileManagerTab } from './components/FileManagerTab';
import { FinalReleaseTab } from './components/FinalReleaseTab';
import { GameEngineTab } from './components/GameEngineTab';
import { GameManagementTab } from './components/GameManagementTab';
import { JavaRuntimeTab } from './components/JavaRuntimeTab';
import { MainUiTab } from './components/MainUiTab';
import { NativeAbiTab } from './components/NativeAbiTab';
import { OverviewTab } from './components/OverviewTab';
import { PerformanceTab } from './components/PerformanceTab';
import { RuntimeLwjglTab } from './components/RuntimeLwjglTab';
import {
  SETTINGS_STORAGE_KEY,
  SettingsTab,
  applyThemeAndPrefs,
  loadNexoraSettings,
  type NexoraSettingsState,
} from './components/SettingsTab';
import { VersionManagerTab } from './components/VersionManagerTab';
import type { AuditData } from './types/audit';

const auditData = rawAudit as unknown as AuditData;

const NAV_ITEMS = [
  { id: 'content', label: 'Content Center', Icon: Store },
  { id: 'release', label: 'Release v1.0.0', Icon: Rocket },
  { id: 'compat', label: 'Compatibility Testing', Icon: ClipboardCheck },
  { id: 'settings', label: 'Settings', Icon: Settings },
  { id: 'filemanager', label: 'File Manager', Icon: HardDrive },
  { id: 'performance', label: 'Performance', Icon: Gauge },
  { id: 'gamemgmt', label: 'Game Management', Icon: FolderOpen },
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
  const [activeTab, setActiveTab] = useState<TabId>('versions');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [nexoraSettings, setNexoraSettings] = useState<NexoraSettingsState>(loadNexoraSettings);

  useEffect(() => {
    applyThemeAndPrefs(nexoraSettings);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq || nexoraSettings.themeMode !== 'SYSTEM') return;
    const listener = () => applyThemeAndPrefs(nexoraSettings);
    mq.addEventListener?.('change', listener);
    return () => mq.removeEventListener?.('change', listener);
  }, [nexoraSettings]);

  const handleChangeSettings = (next: NexoraSettingsState) => {
    setNexoraSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const handleQuickToggleTheme = () => {
    const isLightNow = document.documentElement.classList.contains('light');
    handleChangeSettings({ ...nexoraSettings, themeMode: isLightNow ? 'DARK' : 'LIGHT' });
  };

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
          <div className="mt-1 text-xs text-[#64748B]">v1.0.0 Release · GPL-3.0</div>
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleQuickToggleTheme}
              aria-label="Toggle dark or light mode"
              title="Toggle Dark / Light Mode"
              className="p-2 rounded-lg border border-[#1F2937] bg-[#111827] text-[#94A3B8] hover:text-[#00E5FF] transition-colors cursor-pointer"
            >
              {nexoraSettings.themeMode === 'LIGHT' ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <a
              href="/downloads/nexora-phase14.patch"
              download
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#002029] bg-[#00E5FF] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Phase 14 Patch
            </a>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-8">
          {activeTab === 'content' && <ContentCenterTab />}
          {activeTab === 'release' && <FinalReleaseTab />}
          {activeTab === 'compat' && <CompatibilityTestingTab />}
          {activeTab === 'settings' && (
            <SettingsTab
              auditData={auditData}
              onNavigate={handleNavigate}
              settings={nexoraSettings}
              onChangeSettings={handleChangeSettings}
            />
          )}
          {activeTab === 'filemanager' && <FileManagerTab />}
          {activeTab === 'performance' && <PerformanceTab />}
          {activeTab === 'gamemgmt' && <GameManagementTab />}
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
          <span>Nexora Team · v1.0.0 (Phase 1–14 Workbench)</span>
        </footer>
      </div>
    </div>
  );
}
