import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FolderGit2, MessageSquare, Pin, Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';

export const SearchPage: React.FC = () => {
  const { chats, projects, togglePinChat, deleteChat } = useNoolan();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const matchingChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [chats, query]);

  const matchingProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [projects, query]);

  return (
    <AppShell title="Search">
      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-2">
          <h2 className="font-mono text-xl font-bold text-[#E5E7EB]">
            Search Workspace
          </h2>
          <p className="text-sm text-[#9CA3AF]">
            Press <kbd className="px-1.5 py-0.5 bg-[#111821] border border-[#1F2937] rounded-[4px] font-mono text-xs">Ctrl+K</kbd> anywhere to open quick search.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#00FF9C] absolute left-3.5 top-3.5" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations, code snippets, or projects..."
            className="w-full bg-[#111821] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] pl-10 pr-4 py-3 text-sm text-[#E5E7EB] placeholder-[#9CA3AF] focus:outline-none"
          />
        </div>

        <section className="space-y-3">
          <h3 className="font-mono text-xs text-[#9CA3AF]">
            Chats ({matchingChats.length})
          </h3>
          <div className="divide-y divide-[#1F2937] bg-[#111821] border border-[#1F2937] rounded-[4px]">
            {matchingChats.length === 0 ? (
              <p className="p-4 text-xs text-[#9CA3AF]">No matching chats.</p>
            ) : (
              matchingChats.map((chat) => (
                <div
                  key={chat.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#0D2621]/40"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/chat/${chat.id}`)}
                    className="flex-1 flex items-center gap-3 text-left min-w-0"
                  >
                    <MessageSquare className="w-4 h-4 text-[#00FF9C] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm text-[#E5E7EB] truncate">{chat.title}</div>
                      <div className="font-mono text-xs text-[#9CA3AF]">
                        {chat.messages.length} messages
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePinChat(chat.id)}
                      className={`p-1.5 rounded-[4px] ${
                        chat.pinned ? 'text-[#38BDF8]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteChat(chat.id)}
                      className="p-1.5 text-[#9CA3AF] hover:text-[#FF4D4D] rounded-[4px]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-mono text-xs text-[#9CA3AF]">
            Projects ({matchingProjects.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {matchingProjects.map((p) => (
              <Link
                key={p.id}
                to={`/projects/${p.id}`}
                className="p-4 bg-[#111821] hover:bg-[#0D2621]/40 border border-[#1F2937] rounded-[4px] flex items-center gap-3"
              >
                <FolderGit2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <div className="min-w-0">
                  <div className="font-mono text-sm text-[#E5E7EB] truncate">{p.name}</div>
                  <div className="text-xs text-[#9CA3AF] truncate">{p.description}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
