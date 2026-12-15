import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Code2,
  Compass,
  FolderGit2,
  HelpCircle,
  Library,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useNoolan } from '../context/NoolanContext';

const QUICK_ROUTES = [
  { label: 'New chat', path: '/new', icon: <Plus className="w-4 h-4 text-[#00FF9C]" /> },
  { label: 'Library', path: '/library', icon: <Library className="w-4 h-4 text-[#38BDF8]" /> },
  { label: 'Projects', path: '/projects', icon: <FolderGit2 className="w-4 h-4 text-[#00FF9C]" /> },
  { label: 'Explore plugins & skills', path: '/explore', icon: <Compass className="w-4 h-4 text-[#38BDF8]" /> },
  { label: 'Scheduled tasks (demo)', path: '/scheduled', icon: <Clock className="w-4 h-4 text-[#FBBF24]" /> },
  { label: 'Code workspace', path: '/code', icon: <Code2 className="w-4 h-4 text-[#00FF9C]" /> },
  { label: 'Settings', path: '/settings', icon: <Settings className="w-4 h-4 text-[#9CA3AF]" /> },
  { label: 'Help center', path: '/help', icon: <HelpCircle className="w-4 h-4 text-[#9CA3AF]" /> },
];

export const SearchModal: React.FC = () => {
  const {
    searchOpen,
    setSearchOpen,
    chats,
    projects,
    togglePinChat,
    deleteChat,
  } = useNoolan();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
    }
  }, [searchOpen]);

  const filteredChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats.slice(0, 8);
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [chats, query]);

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects.slice(0, 4);
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [projects, query]);

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ROUTES;
    return QUICK_ROUTES.filter((r) => r.label.toLowerCase().includes(q));
  }, [query]);

  if (!searchOpen) return null;

  const go = (path: string) => {
    setSearchOpen(false);
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-[#0A0E14]/80"
      onClick={() => setSearchOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Search chats and workspace"
    >
      <div
        className="w-full max-w-2xl bg-[#111821] border border-[#1F2937] rounded-[4px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1F2937]">
          <Search className="w-4 h-4 text-[#00FF9C] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats, messages, projects, or pages..."
            className="w-full bg-transparent text-sm text-[#E5E7EB] placeholder-[#9CA3AF] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1 text-[#9CA3AF] hover:text-[#E5E7EB] rounded-[4px]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#1F2937]">
          {/* Chats */}
          <div className="p-3">
            <div className="px-2 pb-2 font-mono text-[11px] text-[#9CA3AF] flex items-center justify-between">
              <span>Chats</span>
              <span className="tabular-nums">{filteredChats.length} matches</span>
            </div>
            {filteredChats.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[#9CA3AF]">No matching chats found.</p>
            ) : (
              <div className="space-y-1">
                {filteredChats.map((chat) => (
                  <div
                    key={chat.id}
                    className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-[4px] hover:bg-[#0D2621] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => go(`/chat/${chat.id}`)}
                      className="flex-1 flex items-center gap-2.5 text-left min-w-0"
                    >
                      <MessageSquare className="w-4 h-4 text-[#00FF9C] shrink-0" />
                      <span className="text-sm text-[#E5E7EB] truncate">{chat.title}</span>
                      {chat.pinned && (
                        <Pin className="w-3 h-3 text-[#38BDF8] shrink-0" />
                      )}
                    </button>
                    <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePinChat(chat.id)}
                        className="p-1.5 text-[#9CA3AF] hover:text-[#00FF9C] rounded-[4px]"
                        title={chat.pinned ? 'Unpin' : 'Pin'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteChat(chat.id)}
                        className="p-1.5 text-[#9CA3AF] hover:text-[#FF4D4D] rounded-[4px]"
                        title="Delete chat"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Projects */}
          {filteredProjects.length > 0 && (
            <div className="p-3">
              <div className="px-2 pb-2 font-mono text-[11px] text-[#9CA3AF]">Projects</div>
              <div className="space-y-1">
                {filteredProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => go(`/projects/${proj.id}`)}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[4px] hover:bg-[#0D2621] text-left transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FolderGit2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <span className="text-sm text-[#E5E7EB] truncate">{proj.name}</span>
                    </div>
                    <span className="font-mono text-xs text-[#9CA3AF] shrink-0 tabular-nums">
                      {proj.files.length} files
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Jump */}
          {filteredRoutes.length > 0 && (
            <div className="p-3">
              <div className="px-2 pb-2 font-mono text-[11px] text-[#9CA3AF]">Navigation</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {filteredRoutes.map((route) => (
                  <button
                    key={route.path}
                    type="button"
                    onClick={() => go(route.path)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] hover:bg-[#0D2621] text-left text-sm text-[#E5E7EB] transition-colors"
                  >
                    {route.icon}
                    <span className="truncate">{route.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-[#0A0E14] border-t border-[#1F2937] flex items-center justify-between text-[11px] font-mono text-[#9CA3AF]">
          <span>Ctrl+K to toggle</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
