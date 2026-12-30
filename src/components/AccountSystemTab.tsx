import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';

interface PreviewAccount {
  id: string;
  username: string;
  type: 'microsoft' | 'local';
  uuid: string;
  sessionStatus: 'encrypted' | 'refresh-needed' | 'offline';
}

const INITIAL_ACCOUNTS: PreviewAccount[] = [
  {
    id: 'ms-example',
    username: 'Player_MS (Preview)',
    type: 'microsoft',
    uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5',
    sessionStatus: 'encrypted',
  },
  {
    id: 'local-steve',
    username: 'Steve_Local',
    type: 'local',
    uuid: '8667ba71-b85a-4004-af54-457a9734eed7',
    sessionStatus: 'offline',
  },
];

const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const UUID_RE = /^([0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

function shortUuid(uuid: string): string {
  const clean = uuid.replace(/-/g, '');
  return clean.length >= 12 ? `${clean.slice(0, 8)}…${clean.slice(-4)}` : clean;
}

function derivePreviewOfflineUuid(name: string): string {
  // Deterministic preview display only; real Android app uses UUID.nameUUIDFromBytes("OfflinePlayer:$username")
  let h = 2166136261;
  const input = `OfflinePlayer:${name}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).padStart(8, '0');
  const full = `${hex}${hex}3${hex.slice(1)}8${hex.slice(1)}${hex}`.slice(0, 32);
  return `${full.slice(0, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}-${full.slice(16, 20)}-${full.slice(20, 32)}`;
}

const OAUTH_STEPS = [
  '1. POST login.microsoftonline.com/consumers/oauth2/v2.0/devicecode (public BuildKeys.OAUTH_CLIENT_ID — no client secret)',
  '2. User completes official Microsoft sign-in in browser with one-time Device Code',
  '3. Exchange token -> Xbox Live (XBL) -> XSTS -> Minecraft Services',
  '4. Verify game ownership via verifyGameOwnership() (no spoofed premium accounts)',
  '5. Encrypt accessToken, refreshToken, clientToken & xUid via Android Keystore AES-256-GCM before Room write',
];

export function AccountSystemTab() {
  const [accounts, setAccounts] = useState<PreviewAccount[]>(INITIAL_ACCOUNTS);
  const [activeId, setActiveId] = useState<string>(INITIAL_ACCOUNTS[0].id);
  const [showMicrosoftFlow, setShowMicrosoftFlow] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<PreviewAccount | null>(null);
  const [logoutTarget, setLogoutTarget] = useState<PreviewAccount | null>(null);

  const [nameInput, setNameInput] = useState('');
  const [uuidInput, setUuidInput] = useState('');
  const [lastAction, setLastAction] = useState(
    'SecureTokenVault AES-256-GCM wraps Room persistence in AccountsManager.kt'
  );

  const activeAccount = accounts.find((a) => a.id === activeId) ?? accounts[0] ?? null;

  const isNameValid = USERNAME_RE.test(nameInput.trim());
  const isUuidValid = uuidInput.trim() === '' || UUID_RE.test(uuidInput.trim());
  const canSubmitOffline = isNameValid && isUuidValid;

  const openCreateOffline = () => {
    setEditingAccount(null);
    setNameInput('');
    setUuidInput('');
    setShowOfflineModal(true);
  };

  const openEditOffline = (acc: PreviewAccount) => {
    setEditingAccount(acc);
    setNameInput(acc.username);
    setUuidInput(acc.uuid);
    setShowOfflineModal(true);
  };

  const handleSaveOffline = () => {
    if (!canSubmitOffline) return;
    const cleanName = nameInput.trim();
    const cleanUuid = uuidInput.trim() || derivePreviewOfflineUuid(cleanName);
    if (editingAccount) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === editingAccount.id ? { ...a, username: cleanName, uuid: cleanUuid } : a
        )
      );
      setLastAction(
        `AccountsManager.updateOfflineProfile("${editingAccount.username}", "${cleanName}", "${shortUuid(cleanUuid)}")`
      );
    } else {
      const id = `local-${Date.now()}`;
      setAccounts((prev) => [
        ...prev,
        { id, username: cleanName, type: 'local', uuid: cleanUuid, sessionStatus: 'offline' },
      ]);
      setActiveId(id);
      setLastAction(`localLogin("${cleanName}", "${shortUuid(cleanUuid)}") -> SecureTokenVault`);
    }
    setShowOfflineModal(false);
  };

  const handleConfirmLogout = () => {
    if (!logoutTarget) return;
    const target = logoutTarget;
    setAccounts((prev) => {
      const next = prev.filter((a) => a.id !== target.id);
      if (activeId === target.id) setActiveId(next[0]?.id ?? '');
      return next;
    });
    setLogoutTarget(null);
    setLastAction(
      `AccountsManager.logoutAccount("${target.username}") -> DB row, skin/cape & currentAccount cleared`
    );
  };

  const handleRefresh = (acc: PreviewAccount) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === acc.id ? { ...a, sessionStatus: 'encrypted' } : a))
    );
    setLastAction(`AccountsManager.refreshAccount(context, "${acc.username}") -> re-encrypted in Keystore`);
  };

  const handleCopyUuid = (acc: PreviewAccount) => {
    navigator.clipboard?.writeText(acc.uuid).catch(() => {});
    setLastAction(`Copied UUID for ${acc.username}`);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="border border-[#1F2937] bg-[#0D131F] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Phase 4 Account System &amp; Keystore Vault
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            UI preview mirroring real Kotlin authentication implemented in{' '}
            <span className="font-mono text-[#E2E8F0]">SecureTokenVault.kt</span>,{' '}
            <span className="font-mono text-[#E2E8F0]">AccountsManager.kt</span>,{' '}
            <span className="font-mono text-[#E2E8F0]">SettingsTransferUtils.kt</span>, and{' '}
            <span className="font-mono text-[#E2E8F0]">AccountManageScreen.kt</span>. Preview never creates real Microsoft tokens.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF] bg-[#07090F] border border-[#00E5FF]/35 px-3 py-2 rounded-lg shrink-0">
          <ShieldCheck className="w-4 h-4" />
          AES-256-GCM · Android Keystore
        </div>
      </div>

      {/* Mapped Action Strip */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-[#2A354D] bg-[#07090F] text-xs">
        <span className="text-[#94A3B8] shrink-0 font-medium">Mapped Kotlin Action</span>
        <span className="font-mono text-[#00E5FF] truncate text-right">{lastAction}</span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6 items-start">
        {/* Account Profile + Selector Panel */}
        <div className="rounded-2xl border border-[#2A354D] bg-[#07090F] p-4 space-y-4">
          {/* Active Profile Card */}
          <div className="rounded-2xl border border-[#00E5FF]/40 bg-[#0D111A] p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#131926] border border-[#2A354D] flex items-center justify-center text-[#00E5FF] shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-[#F8FAFC] truncate">
                    {activeAccount ? activeAccount.username : 'No Active Account'}
                  </div>
                  <div className="text-xs font-mono text-[#94A3B8] truncate">
                    {activeAccount
                      ? `${activeAccount.type === 'microsoft' ? 'Microsoft OAuth' : 'Offline Local'} · ${shortUuid(activeAccount.uuid)}`
                      : 'Sign in with Microsoft or add an offline profile'}
                  </div>
                  <div
                    className={`text-[11px] font-medium mt-0.5 ${
                      activeAccount?.sessionStatus === 'refresh-needed'
                        ? 'text-[#A855F7]'
                        : 'text-[#00E5FF]'
                    }`}
                  >
                    {!activeAccount
                      ? 'Keystore Vault Ready'
                      : activeAccount.type === 'local'
                        ? 'Offline Local Profile · No OAuth token'
                        : activeAccount.sessionStatus === 'refresh-needed'
                          ? 'Session expiring soon · Tap Refresh'
                          : 'Verified · Encrypted via Android Keystore'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                {accounts.length} accounts
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowMicrosoftFlow(true);
                  setLastAction(
                    'AccountManageIntent.UpdateMicrosoftLoginOp(MicrosoftLoginOperation.Tip)'
                  );
                }}
                className="h-10 rounded-xl bg-[#00E5FF] hover:bg-[#67E8F9] text-[#002029] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Microsoft Login
              </button>
              <button
                type="button"
                onClick={openCreateOffline}
                className="h-10 rounded-xl border border-[#2A354D] bg-[#131926] hover:border-[#00E5FF]/50 text-[#F8FAFC] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4 text-[#00E5FF]" />
                Offline Login
              </button>
            </div>

            {activeAccount && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#1D2638]">
                {activeAccount.type === 'microsoft' ? (
                  <button
                    type="button"
                    onClick={() => handleRefresh(activeAccount)}
                    className="h-9 px-3 rounded-lg border border-[#00E5FF]/40 bg-[#131926] text-xs text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#00E5FF]" />
                    Refresh Session
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openEditOffline(activeAccount)}
                    className="h-9 px-3 rounded-lg border border-[#A855F7]/45 bg-[#131926] text-xs text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#A855F7]" />
                    Edit Username &amp; UUID
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyUuid(activeAccount)}
                  className="h-9 px-3 rounded-lg border border-[#2A354D] bg-[#131926] text-xs text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                  Copy UUID
                </button>
                <button
                  type="button"
                  onClick={() => setLogoutTarget(activeAccount)}
                  className="h-9 px-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-300 inline-flex items-center gap-1.5 ml-auto cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Log Out
                </button>
              </div>
            )}
          </div>

          {/* Account Selector List */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider px-1">
              Account Selector
            </div>
            {accounts.length === 0 ? (
              <div className="rounded-xl border border-[#2A354D] bg-[#131926] p-6 text-center text-xs text-[#94A3B8]">
                No accounts saved. Add an offline profile or review the official Microsoft OAuth flow.
              </div>
            ) : (
              accounts.map((acc) => {
                const selected = acc.id === activeAccount?.id;
                return (
                  <div
                    key={acc.id}
                    className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                      selected
                        ? 'bg-[#00E5FF]/10 border-[#00E5FF]/50'
                        : 'bg-[#131926] border-[#2A354D]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(acc.id);
                        setLastAction(`AccountsManager.setCurrentAccount("${acc.username}")`);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#0D111A] border border-[#2A354D] flex items-center justify-center text-[#00E5FF] shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F8FAFC] truncate flex items-center gap-1.5">
                          <span>{acc.username}</span>
                          {selected && <Check className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />}
                        </div>
                        <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                          {acc.type === 'microsoft' ? 'Microsoft' : 'Offline Local'} · {shortUuid(acc.uuid)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {acc.type === 'local' ? (
                        <button
                          type="button"
                          onClick={() => openEditOffline(acc)}
                          className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1A2233] cursor-pointer"
                          aria-label={`Edit ${acc.username}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRefresh(acc)}
                          className="p-2 rounded-lg text-[#94A3B8] hover:text-[#00E5FF] hover:bg-[#1A2233] cursor-pointer"
                          aria-label={`Refresh ${acc.username}`}
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setLogoutTarget(acc)}
                        className="p-2 rounded-lg text-red-300 hover:bg-red-500/15 cursor-pointer"
                        aria-label={`Log out ${acc.username}`}
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Security Architecture Checklist */}
        <div className="rounded-2xl border border-[#1F2937] bg-[#0D131F] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <KeyRound className="w-4 h-4 text-[#00E5FF]" />
            Verified Source Safeguards
          </div>
          <div className="space-y-2.5 text-xs text-[#CBD5E1]">
            {[
              {
                title: 'Encrypted Room Storage',
                detail:
                  'accessToken, refreshToken, clientToken, xUid, and otherPassword are encrypted via Android Keystore AES-256-GCM (nexora_enc_v1:<iv>:<ciphertext>) before writing to SQLite.',
              },
              {
                title: 'Silent Legacy Migration',
                detail:
                  'Existing upstream plaintext rows are transparently decrypted on load and immediately migrated into the Keystore vault.',
              },
              {
                title: 'Credential-Free JSON Backups',
                detail:
                  'SettingsTransferUtils.exportAccounts() strips all tokens and auth-server passwords via sanitizeForExport() before writing backup JSON.',
              },
              {
                title: 'No Hardcoded Secrets or Fake Premium',
                detail:
                  'Official Microsoft Device Code OAuth uses BuildKeys.OAUTH_CLIENT_ID with no client secret, no stored password, and enforces verifyGameOwnership().',
              },
              {
                title: 'Fail-Closed Logout & Session Refresh',
                detail:
                  'LaunchGame refreshes expiring Microsoft tokens (5m leeway). Logging out deletes DB row, skin/cape cache files, and active session reference.',
              },
              {
                title: 'Guarded Offline Profile Editing',
                detail:
                  'Username (3–16 chars) and UUID editing is strictly blocked on Microsoft/Yggdrasil accounts.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-[#1D2638] bg-[#111827] p-3"
              >
                <div className="font-semibold text-[#F8FAFC]">{item.title}</div>
                <p className="mt-1 text-[#94A3B8] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Microsoft OAuth Device Code Flow Modal */}
      {showMicrosoftFlow && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#00E5FF]/40 bg-[#0D111A] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                Official Microsoft OAuth 2.0 Device Code Flow
              </h3>
              <button
                type="button"
                onClick={() => setShowMicrosoftFlow(false)}
                className="p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#94A3B8]">
              On Android, this button triggers upstream{' '}
              <span className="font-mono text-[#E2E8F0]">MicrosoftAuthenticator.kt</span>. No
              mocked login is created in this web preview.
            </p>
            <div className="space-y-2 text-xs font-mono text-[#CBD5E1] bg-[#07090F] border border-[#1D2638] rounded-xl p-3.5">
              {OAUTH_STEPS.map((s) => (
                <div key={s}>{s}</div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowMicrosoftFlow(false)}
                className="px-4 py-2 rounded-lg bg-[#00E5FF] text-[#002029] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Create / Edit Modal */}
      {showOfflineModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#2A354D] bg-[#0D111A] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                {editingAccount ? 'Edit Offline Profile' : 'Create Offline Account'}
              </h3>
              <button
                type="button"
                onClick={() => setShowOfflineModal(false)}
                className="p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Username (3–16 chars)</label>
                <input
                  type="text"
                  maxLength={16}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="NexoraPlayer"
                  className="w-full rounded-lg border border-[#2A354D] bg-[#131926] px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  UUID (optional — auto-generated if empty)
                </label>
                <input
                  type="text"
                  value={uuidInput}
                  onChange={(e) => setUuidInput(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="w-full rounded-lg border border-[#2A354D] bg-[#131926] px-3 py-2 text-xs font-mono text-[#F8FAFC] focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              {(!isNameValid || !isUuidValid) && nameInput.length > 0 && (
                <div className="text-xs text-red-400">
                  Enter a valid username (letters, numbers, _) and UUID format.
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowOfflineModal(false)}
                className="px-3.5 py-2 rounded-lg border border-[#2A354D] text-xs text-[#E2E8F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!canSubmitOffline}
                onClick={handleSaveOffline}
                className="px-3.5 py-2 rounded-lg bg-[#00E5FF] disabled:opacity-40 text-[#002029] text-xs font-bold cursor-pointer"
              >
                {editingAccount ? 'Save Profile' : 'Add Offline Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {logoutTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-red-400/40 bg-[#0D111A] p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Log out of account?</h3>
            <p className="text-xs text-[#94A3B8]">
              Remove <span className="font-mono text-[#F8FAFC]">{logoutTarget.username}</span> and
              clear its encrypted session tokens and cached skin/cape files from this device.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[#2A354D] text-xs text-[#E2E8F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="px-3.5 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
