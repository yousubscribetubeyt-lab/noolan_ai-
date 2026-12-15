import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Blocks,
  Check,
  Code2,
  Copy,
  Plug,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';
import {
  EXPLORE_CONNECTORS,
  EXPLORE_PLUGINS,
  EXPLORE_SKILLS,
} from '../data/seedData';

type ExploreTab = 'all' | 'plugins' | 'connectors' | 'skills' | 'artifacts';

export const ExplorePage: React.FC = () => {
  const { artifacts } = useNoolan();
  const navigate = useNavigate();
  const [tab, setTab] = useState<ExploreTab>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const launchPrompt = (prompt: string) => {
    navigate(`/new?prompt=${encodeURIComponent(prompt)}`);
  };

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <AppShell title="Explore">
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div>
          <h2 className="font-mono text-xl font-bold text-[#E5E7EB]">
            Explore Plugins, Connectors &amp; Skills
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Launch specialized developer skills with Noo or inspect generated artifacts. External
            connectors are marked demo.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 p-1 bg-[#111821] border border-[#1F2937] rounded-[4px]">
          {(
            [
              ['all', 'All'],
              ['plugins', 'Plugins'],
              ['connectors', 'Connectors (demo)'],
              ['skills', 'Skills'],
              ['artifacts', 'Artifact Gallery'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 font-mono text-xs rounded-[4px] transition-colors ${
                tab === key
                  ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(tab === 'all' || tab === 'plugins') && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#E5E7EB]">
              <Blocks className="w-4 h-4 text-[#00FF9C]" />
              <span>Plugins</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {EXPLORE_PLUGINS.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-[#00FF9C]">{item.category}</span>
                      <span
                        className={
                          item.badge === 'demo' ? 'text-[#FBBF24]' : 'text-[#38BDF8]'
                        }
                      >
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      {item.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchPrompt(item.prompt)}
                    className="btn-terminal-outline py-2 px-3 text-xs text-left"
                  >
                    &gt; try_in_chat
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {(tab === 'all' || tab === 'connectors') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#E5E7EB]">
                <Plug className="w-4 h-4 text-[#38BDF8]" />
                <span>Connectors</span>
              </div>
              <span className="font-mono text-xs text-[#FBBF24]">demo integrations</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {EXPLORE_CONNECTORS.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-[#38BDF8]">{item.category}</span>
                      <span className="text-[#FBBF24]">{item.status}</span>
                    </div>
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      {item.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchPrompt(item.prompt)}
                    className="btn-terminal-outline py-2 px-3 text-xs text-left"
                  >
                    &gt; simulate_workflow
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {(tab === 'all' || tab === 'skills') && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#E5E7EB]">
              <Sparkles className="w-4 h-4 text-[#00FF9C]" />
              <span>Skills</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {EXPLORE_SKILLS.map((skill) => (
                <div
                  key={skill.id}
                  className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <span className="font-mono text-[11px] text-[#00FF9C]">Skill</span>
                    <h3 className="font-mono text-sm font-semibold text-[#E5E7EB]">
                      {skill.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">
                      {skill.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchPrompt(skill.prompt)}
                    className="btn-glow py-1.5 px-3 text-xs"
                  >
                    &gt; run_skill
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {(tab === 'all' || tab === 'artifacts') && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#E5E7EB]">
              <Code2 className="w-4 h-4 text-[#38BDF8]" />
              <span>Artifact Gallery ({artifacts.length})</span>
            </div>
            {artifacts.length === 0 ? (
              <div className="p-6 bg-[#111821] border border-[#1F2937] rounded-[4px] text-xs text-[#9CA3AF]">
                Code blocks generated in your chats appear here automatically.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {artifacts.slice(0, 8).map((art) => (
                  <div
                    key={art.id}
                    className="bg-[#111821] border border-[#1F2937] rounded-[4px] overflow-hidden flex flex-col"
                  >
                    <div className="px-4 py-2.5 border-b border-[#1F2937] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs text-[#E5E7EB] truncate">
                          {art.title}
                        </div>
                        <div className="font-mono text-[11px] text-[#9CA3AF]">
                          {art.language}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void copyCode(art.id, art.code)}
                          className="p-1.5 text-[#9CA3AF] hover:text-[#00FF9C]"
                          title="Copy code"
                        >
                          {copiedId === art.id ? (
                            <Check className="w-3.5 h-3.5 text-[#00FF9C]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/chat/${art.chatId}`)}
                          className="btn-terminal-outline px-2.5 py-1 text-[11px]"
                        >
                          Open chat
                        </button>
                      </div>
                    </div>
                    <pre className="p-3.5 bg-[#0A0E14] font-mono text-xs text-[#E5E7EB] overflow-x-auto max-h-48">
                      <code>{art.code}</code>
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
};
