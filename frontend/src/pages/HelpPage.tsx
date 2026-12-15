import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, Keyboard, Search } from 'lucide-react';
import { AppShell } from '../components/AppShell';

const SHORTCUTS = [
  { keys: 'Ctrl / Cmd + K', desc: 'Open global Search & Command Palette' },
  { keys: 'Enter', desc: 'Send chat message' },
  { keys: 'Shift + Enter', desc: 'Insert newline inside composer' },
  { keys: 'Esc', desc: 'Close search modal or dialogs' },
];

const FAQS = [
  {
    q: 'How does Noolan AI stream replies?',
    a: 'Every prompt is sent to the Node.js server (/api/chat/stream), which forwards it to the local CyberAI backend. The backend picks an agent, retrieves MITRE ATT&CK, OWASP and NIST context, runs your local model through Ollama, and streams the answer back to the browser.',
  },
  {
    q: 'What do Noo’s colors and animations mean?',
    a: 'Noo floats calmly when idle, leans in while you type, pulses a blue antenna and types on a holographic keyboard while CyberAI thinks, animates mouth bars while streaming, nods on success, and flashes red eyes on error.',
  },
  {
    q: 'Which features are marked demo?',
    a: 'Because Firebase setup was skipped for local persistence, Sign-In / Google Sign-In, Billing & Pricing checkout, External Connectors, and Scheduled Tasks run locally as demo workflows while chats, projects, and code workspace edits persist in localStorage.',
  },
  {
    q: 'How do Project Instructions and Memory work?',
    a: 'Any instructions or files saved inside a Project—along with your global Custom Instructions and Memory Notes in Settings—are automatically included in the system instruction sent to CyberAI.',
  },
];

export const HelpPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <AppShell
      title="Help Center"
      headerRight={
        <Link to="/new" className="btn-glow px-3 py-1.5 text-xs">
          &gt; new_chat
        </Link>
      }
    >
      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="space-y-3">
          <h2 className="font-mono text-2xl font-bold text-[#E5E7EB]">
            Noolan AI Help Center
          </h2>
          <p className="text-sm text-[#9CA3AF]">
            Keyboard shortcuts, 3D companion states, and CyberAI streaming reference.
          </p>
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documentation & FAQ..."
              className="w-full bg-[#111821] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] pl-10 pr-4 py-2.5 text-sm text-[#E5E7EB] placeholder-[#9CA3AF] focus:outline-none"
            />
          </div>
        </div>

        {/* Keyboard Shortcuts */}
        <section className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#00FF9C]">
            <Keyboard className="w-4 h-4" />
            <span>Keyboard Shortcuts</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SHORTCUTS.map((s) => (
              <div
                key={s.keys}
                className="flex items-center justify-between gap-3 p-3 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]"
              >
                <span className="text-xs text-[#9CA3AF]">{s.desc}</span>
                <kbd className="px-2 py-1 bg-[#111821] border border-[#1F2937] rounded-[4px] font-mono text-[11px] text-[#E5E7EB] shrink-0">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#38BDF8]">
            <BookOpen className="w-4 h-4" />
            <span>Frequently Asked Questions</span>
          </div>
          <div className="divide-y divide-[#1F2937] bg-[#111821] border border-[#1F2937] rounded-[4px]">
            {filteredFaqs.map((item, i) => {
              const isOpen = openIdx === i;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : i)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#0D2621]/40 transition-colors"
                  >
                    <span className="font-mono text-sm text-[#E5E7EB]">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#9CA3AF] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#00FF9C]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#9CA3AF] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
