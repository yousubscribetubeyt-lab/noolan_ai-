import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Brain,
  Check,
  CreditCard,
  Download,
  Palette,
  Plus,
  Shield,
  Sliders,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';

const TABS = [
  { id: 'account', label: 'Account', icon: <User className="w-3.5 h-3.5" /> },
  { id: 'instructions', label: 'Instructions', icon: <Sliders className="w-3.5 h-3.5" /> },
  { id: 'memory', label: 'Memory', icon: <Brain className="w-3.5 h-3.5" /> },
  { id: 'capabilities', label: 'Capabilities', icon: <Wrench className="w-3.5 h-3.5" /> },
  { id: 'privacy', label: 'Privacy', icon: <Shield className="w-3.5 h-3.5" /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette className="w-3.5 h-3.5" /> },
  { id: 'billing', label: 'Billing', icon: <CreditCard className="w-3.5 h-3.5" /> },
  { id: 'usage', label: 'Usage', icon: <Activity className="w-3.5 h-3.5" /> },
] as const;

type SettingsTabId = (typeof TABS)[number]['id'];

export const SettingsPage: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    settings,
    chats,
    updateSettings,
    signOutDemo,
    clearAllHistory,
    exportAllDataJson,
  } = useNoolan();

  const activeTab: SettingsTabId = TABS.some((t) => t.id === tab)
    ? (tab as SettingsTabId)
    : 'account';

  const [instrDraft, setInstrDraft] = useState(settings.customInstructions);
  const [savedFlag, setSavedFlag] = useState(false);
  const [newMemory, setNewMemory] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSaveInstructions = () => {
    updateSettings((prev) => ({ ...prev, customInstructions: instrDraft }));
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1500);
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.trim()) return;
    updateSettings((prev) => ({
      ...prev,
      memoryNotes: [...prev.memoryNotes, newMemory.trim()],
    }));
    setNewMemory('');
  };

  const handleExport = () => {
    const json = exportAllDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noolan-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleCap = (key: keyof typeof settings.capabilities) => {
    updateSettings((prev) => ({
      ...prev,
      capabilities: {
        ...prev.capabilities,
        [key]: !prev.capabilities[key],
      },
    }));
  };

  const toggleApp = (key: keyof typeof settings.appearance) => {
    updateSettings((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        [key]: !prev.appearance[key],
      },
    }));
  };

  return (
    <AppShell title="Settings">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h2 className="font-mono text-xl font-bold text-[#E5E7EB]">
            Workspace Settings
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Configure Noo&apos;s instructions, memory, capabilities, privacy, and appearance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Tabs */}
          <nav className="md:col-span-3 flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(`/settings/${t.id}`)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-[4px] font-mono text-xs whitespace-nowrap transition-colors text-left ${
                  activeTab === t.id
                    ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                    : 'text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#111821] border border-transparent'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </nav>

          {/* Content */}
          <div className="md:col-span-9 bg-[#111821] border border-[#1F2937] rounded-[4px] p-6 space-y-6">
            {activeTab === 'account' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#1F2937] pb-4">
                  <div>
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      Account Profile
                    </h3>
                    <p className="text-xs text-[#9CA3AF]">
                      Local browser session ({isAuthenticated ? 'signed in' : 'guest'}) · demo
                    </p>
                  </div>
                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={signOutDemo}
                      className="btn-terminal-outline px-3 py-1.5 text-xs text-[#FF4D4D]"
                    >
                      Sign out
                    </button>
                  ) : (
                    <Link to="/login" className="btn-glow px-3.5 py-1.5 text-xs">
                      &gt; sign_in
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-[#9CA3AF]">Display Name</div>
                    <div className="text-sm text-[#E5E7EB] mt-1">{user.name}</div>
                  </div>
                  <div className="p-3.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-[#9CA3AF]">Email</div>
                    <div className="text-sm text-[#E5E7EB] mt-1">{user.email}</div>
                  </div>
                  <div className="p-3.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-[#9CA3AF]">Handle</div>
                    <div className="font-mono text-sm text-[#00FF9C] mt-1">{user.handle}</div>
                  </div>
                  <div className="p-3.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-[#9CA3AF]">Active Plan (demo)</div>
                    <div className="font-mono text-sm text-[#38BDF8] mt-1">{user.plan}</div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'instructions' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      Custom Instructions
                    </h3>
                    <p className="text-xs text-[#9CA3AF]">
                      Appended to CyberAI&apos;s system instruction on every chat message.
                    </p>
                  </div>
                  {savedFlag && (
                    <span className="font-mono text-xs text-[#00FF9C] inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Saved
                    </span>
                  )}
                </div>

                <textarea
                  rows={6}
                  value={instrDraft}
                  onChange={(e) => setInstrDraft(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] p-3.5 font-mono text-xs text-[#E5E7EB] focus:outline-none leading-relaxed"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveInstructions}
                    className="btn-glow px-4 py-2 text-xs"
                  >
                    Save instructions
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'memory' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                    Persistent Memory
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Facts Noo keeps in mind across your conversations.
                  </p>
                </div>

                <form onSubmit={handleAddMemory} className="flex gap-2">
                  <input
                    value={newMemory}
                    onChange={(e) => setNewMemory(e.target.value)}
                    placeholder="e.g., Always use pnpm and strict ESM imports"
                    className="flex-1 bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-3 py-2 text-xs text-[#E5E7EB] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-glow px-3.5 py-2 text-xs inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>

                <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-[4px] bg-[#0A0E14]">
                  {settings.memoryNotes.length === 0 ? (
                    <p className="p-4 text-xs text-[#9CA3AF]">No saved memories yet.</p>
                  ) : (
                    settings.memoryNotes.map((note, idx) => (
                      <div
                        key={idx}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#E5E7EB]">{note}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSettings((prev) => ({
                              ...prev,
                              memoryNotes: prev.memoryNotes.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-[#9CA3AF] hover:text-[#FF4D4D]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'capabilities' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                    Capabilities
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Toggle built-in workspace features.
                  </p>
                </div>

                <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-[4px] bg-[#0A0E14]">
                  {(
                    [
                      ['codePreview', 'HTML & SVG Side Preview', 'Render generated HTML/SVG snippets in a sandboxed side panel.'],
                      ['voiceInput', 'Voice Dictation', 'Enable microphone speech-to-text inside the chat composer.'],
                      ['autoExtractArtifacts', 'Auto-Extract Artifacts', 'Index assistant code blocks into the Library & Artifact Gallery.'],
                      ['markdownTables', 'GitHub-Flavored Tables', 'Format structured markdown comparison tables in chat replies.'],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <div key={key} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#E5E7EB]">
                          {title}
                        </div>
                        <div className="text-xs text-[#9CA3AF] mt-0.5">{desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCap(key)}
                        className={`px-3 py-1 font-mono text-xs rounded-[4px] border ${
                          settings.capabilities[key]
                            ? 'bg-[#0D2621] border-[#00FF9C]/50 text-[#00FF9C]'
                            : 'bg-[#111821] border-[#1F2937] text-[#9CA3AF]'
                        }`}
                      >
                        {settings.capabilities[key] ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'privacy' && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                    Privacy &amp; Data Controls
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    All chat history and project files are stored locally in your browser.
                    Requests are proxied through the Node.js server to your local CyberAI backend.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <a
                    href="/api/export-zip"
                    download="noolan-ai.zip"
                    className="btn-glow px-4 py-2 text-xs inline-flex items-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Source (.zip)</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleExport}
                    className="btn-terminal-outline px-4 py-2 text-xs inline-flex items-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export workspace JSON</span>
                  </button>

                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="px-4 py-2 border border-[#FF4D4D]/40 text-[#FF4D4D] font-mono text-xs rounded-[4px] hover:bg-[#FF4D4D]/10"
                    >
                      Clear chat history
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          clearAllHistory();
                          setConfirmClear(false);
                        }}
                        className="px-3 py-2 bg-[#FF4D4D] text-[#0A0E14] font-mono font-semibold text-xs rounded-[4px]"
                      >
                        Confirm delete all ({chats.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="btn-terminal-outline px-3 py-2 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                    Appearance &amp; 3D Motion
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Customize visual density and Three.js animation preferences.
                  </p>
                </div>

                <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-[4px] bg-[#0A0E14]">
                  {(
                    [
                      ['showDotGrid', 'Terminal Dot Grid', 'Display the subtle 24px radial dot grid across workspace backgrounds.'],
                      ['robotInChat', '3D Noo in Chat Corner', 'Keep the compact 3D robot companion visible in active chat threads.'],
                      ['reducedMotion', 'Reduced Motion', 'Minimize continuous floating, cursor tracking, and particle movement.'],
                      ['compactMode', 'Compact Spacing', 'Tighter padding in workspace lists and terminal panels.'],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <div key={key} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#E5E7EB]">
                          {title}
                        </div>
                        <div className="text-xs text-[#9CA3AF] mt-0.5">{desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleApp(key)}
                        className={`px-3 py-1 font-mono text-xs rounded-[4px] border ${
                          settings.appearance[key]
                            ? 'bg-[#0D2621] border-[#00FF9C]/50 text-[#00FF9C]'
                            : 'bg-[#111821] border-[#1F2937] text-[#9CA3AF]'
                        }`}
                      >
                        {settings.appearance[key] ? 'On' : 'Off'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'billing' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      Billing &amp; Plan
                    </h3>
                    <p className="text-xs text-[#9CA3AF]">
                      Simulated billing workspace · demo
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#FBBF24]">demo</span>
                </div>

                <div className="p-4 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="font-mono text-sm font-semibold text-[#00FF9C]">
                      Current tier: {user.plan}
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-1">
                      Includes streaming CyberAI (local), Projects, and Code Workspace.
                    </p>
                  </div>
                  <Link to="/pricing" className="btn-glow px-4 py-2 text-xs shrink-0">
                    Compare plans
                  </Link>
                </div>
              </div>
            )}

            {activeTab === 'usage' && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                    Usage Metrics
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Tracked locally across your Noolan AI sessions.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-xs text-[#9CA3AF]">Messages Sent</div>
                    <div className="font-mono text-2xl font-bold text-[#00FF9C] mt-1 tabular-nums">
                      {settings.usage.messagesSent}
                    </div>
                  </div>
                  <div className="p-4 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-xs text-[#9CA3AF]">Estimated Tokens</div>
                    <div className="font-mono text-2xl font-bold text-[#38BDF8] mt-1 tabular-nums">
                      {settings.usage.tokensEstimated.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-4 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                    <div className="font-mono text-xs text-[#9CA3AF]">Files Uploaded</div>
                    <div className="font-mono text-2xl font-bold text-[#E5E7EB] mt-1 tabular-nums">
                      {settings.usage.filesUploaded}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
