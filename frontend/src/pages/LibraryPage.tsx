import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Code2,
  MessageSquare,
  Pin,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';

type LibraryFilter = 'all' | 'chats' | 'artifacts' | 'pinned';

interface LibraryEntry {
  kind: 'chat' | 'artifact';
  id: string;
  title: string;
  subtitle: string;
  timestamp: number;
  pinned?: boolean;
  language?: string;
  chatId: string;
}

function getDayLabel(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startItem = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startToday - startItem) / (24 * 3600 * 1000));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const LibraryPage: React.FC = () => {
  const { chats, artifacts, togglePinChat, deleteChat } = useNoolan();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: LibraryEntry[] = [];

    if (filter === 'all' || filter === 'chats' || filter === 'pinned') {
      for (const chat of chats) {
        if (filter === 'pinned' && !chat.pinned) continue;
        if (
          q &&
          !chat.title.toLowerCase().includes(q) &&
          !chat.messages.some((m) => m.content.toLowerCase().includes(q))
        ) {
          continue;
        }
        items.push({
          kind: 'chat',
          id: chat.id,
          title: chat.title,
          subtitle: `${chat.messages.length} messages · ${chat.reasoningMode}`,
          timestamp: chat.updatedAt,
          pinned: chat.pinned,
          chatId: chat.id,
        });
      }
    }

    if (filter === 'all' || filter === 'artifacts') {
      for (const art of artifacts) {
        if (
          q &&
          !art.title.toLowerCase().includes(q) &&
          !art.code.toLowerCase().includes(q) &&
          !art.language.toLowerCase().includes(q)
        ) {
          continue;
        }
        items.push({
          kind: 'artifact',
          id: art.id,
          title: art.title,
          subtitle: `${art.language} · ${art.code.split('\n').length} lines`,
          timestamp: art.createdAt,
          language: art.language,
          chatId: art.chatId,
        });
      }
    }

    items.sort((a, b) => b.timestamp - a.timestamp);

    const groups = new Map<string, LibraryEntry[]>();
    for (const item of items) {
      const label = getDayLabel(item.timestamp);
      const list = groups.get(label) ?? [];
      list.push(item);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [chats, artifacts, filter, query]);

  return (
    <AppShell
      title="Library"
      headerRight={
        <Link to="/new" className="btn-glow px-3 py-1.5 text-xs">
          &gt; new_chat
        </Link>
      }
    >
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-mono text-xl font-bold text-[#E5E7EB]">
              Chats &amp; Artifacts Library
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Browse saved sessions and extracted code snippets organized by day.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter library..."
              className="w-full bg-[#111821] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] pl-9 pr-3 py-2 text-xs text-[#E5E7EB] placeholder-[#9CA3AF] focus:outline-none"
            />
          </div>
        </div>

        {/* Filter Bar */}
        <div className="inline-flex flex-wrap gap-1 p-1 bg-[#111821] border border-[#1F2937] rounded-[4px]">
          {(
            [
              ['all', 'All'],
              ['chats', 'Chats'],
              ['artifacts', 'Artifacts'],
              ['pinned', 'Pinned'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 font-mono text-xs rounded-[4px] transition-colors ${
                filter === key
                  ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Grouped Entries */}
        {grouped.length === 0 ? (
          <div className="p-10 bg-[#111821] border border-[#1F2937] rounded-[4px] text-center space-y-3">
            <p className="font-mono text-sm text-[#E5E7EB]">No matching entries</p>
            <p className="text-xs text-[#9CA3AF]">
              Start a new chat or clear your search filter to see items here.
            </p>
            <Link to="/new" className="inline-block btn-glow px-4 py-2 text-xs">
              &gt; new_chat
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(([day, entries]) => (
              <section key={day} className="space-y-3">
                <h3 className="font-mono text-xs text-[#00FF9C] border-b border-[#1F2937] pb-2">
                  {day}
                </h3>
                <div className="divide-y divide-[#1F2937] bg-[#111821] border border-[#1F2937] rounded-[4px]">
                  {entries.map((entry) => (
                    <div
                      key={`${entry.kind}-${entry.id}`}
                      className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#0D2621]/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/chat/${entry.chatId}`)}
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <span className="p-2 rounded-[4px] bg-[#0A0E14] border border-[#1F2937] shrink-0">
                          {entry.kind === 'chat' ? (
                            <MessageSquare className="w-4 h-4 text-[#00FF9C]" />
                          ) : (
                            <Code2 className="w-4 h-4 text-[#38BDF8]" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#E5E7EB] truncate">
                            {entry.title}
                          </div>
                          <div className="font-mono text-xs text-[#9CA3AF] truncate">
                            {entry.kind === 'chat' ? 'Chat' : 'Artifact'} · {entry.subtitle}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="hidden sm:inline font-mono text-xs text-[#9CA3AF] tabular-nums mr-2">
                          {new Date(entry.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {entry.kind === 'chat' && (
                          <>
                            <button
                              type="button"
                              onClick={() => togglePinChat(entry.id)}
                              className={`p-1.5 rounded-[4px] ${
                                entry.pinned
                                  ? 'text-[#38BDF8]'
                                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                              }`}
                              title={entry.pinned ? 'Unpin' : 'Pin'}
                            >
                              <Pin className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteChat(entry.id)}
                              className="p-1.5 text-[#9CA3AF] hover:text-[#FF4D4D] rounded-[4px]"
                              title="Delete chat"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
