import React, { useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  Code2,
  Compass,
  CreditCard,
  FolderGit2,
  FolderInput,
  HelpCircle,
  Library,
  LogOut,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useNoolan } from '../context/NoolanContext';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  headerRight?: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  title,
  headerRight,
}) => {
  const {
    user,
    isAuthenticated,
    chats,
    projects,
    settings,
    setSearchOpen,
    togglePinChat,
    renameChat,
    moveChatToProject,
    deleteChat,
    signOutDemo,
  } = useNoolan();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuChatId, setMenuChatId] = useState<string | null>(null);
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveChatId, setMoveChatId] = useState<string | null>(null);

  const pinnedChats = useMemo(
    () => chats.filter((c) => c.pinned).sort((a, b) => b.updatedAt - a.updatedAt),
    [chats]
  );
  const recentChats = useMemo(
    () => chats.filter((c) => !c.pinned).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12),
    [chats]
  );

  const startRename = (chatId: string, currentTitle: string) => {
    setMenuChatId(null);
    setRenamingChatId(chatId);
    setRenameDraft(currentTitle);
  };

  const commitRename = (chatId: string) => {
    if (renameDraft.trim()) {
      renameChat(chatId, renameDraft.trim());
    }
    setRenamingChatId(null);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-[4px] font-mono text-xs transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/35'
        : 'text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#1F2937]/50 border border-transparent'
    }`;

  const renderChatRow = (chat: (typeof chats)[number]) => {
    const isRenaming = renamingChatId === chat.id;
    const isMenuOpen = menuChatId === chat.id;
    const isMoving = moveChatId === chat.id;

    return (
      <div key={chat.id} className="relative group">
        {isRenaming ? (
          <div className="flex items-center gap-1 px-2 py-1 bg-[#0A0E14] border border-[#00FF9C]/50 rounded-[4px]">
            <input
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename(chat.id);
                if (e.key === 'Escape') setRenamingChatId(null);
              }}
              className="w-full bg-transparent text-xs text-[#E5E7EB] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => commitRename(chat.id)}
              className="p-1 text-[#00FF9C]"
              aria-label="Save chat title"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-1">
            <NavLink
              to={`/chat/${chat.id}`}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-[4px] text-xs min-w-0 transition-colors ${
                  isActive
                    ? 'bg-[#0D2621] text-[#00FF9C]'
                    : 'text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#1F2937]/40'
                }`
              }
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="truncate">{chat.title}</span>
            </NavLink>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMoveChatId(null);
                setMenuChatId(isMenuOpen ? null : chat.id);
              }}
              className="p-1.5 text-[#9CA3AF] hover:text-[#E5E7EB] opacity-60 group-hover:opacity-100 rounded-[4px] shrink-0"
              aria-label="Chat options"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isMenuOpen && (
          <div
            className="absolute right-1 top-8 z-40 w-44 bg-[#111821] border border-[#1F2937] rounded-[4px] shadow-xl py-1 font-mono text-xs"
            onMouseLeave={() => setMenuChatId(null)}
          >
            <button
              type="button"
              onClick={() => {
                togglePinChat(chat.id);
                setMenuChatId(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[#E5E7EB] hover:bg-[#0D2621]"
            >
              <Pin className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{chat.pinned ? 'Unpin chat' : 'Pin chat'}</span>
            </button>
            <button
              type="button"
              onClick={() => startRename(chat.id, chat.title)}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[#E5E7EB] hover:bg-[#0D2621]"
            >
              <Pencil className="w-3.5 h-3.5 text-[#00FF9C]" />
              <span>Rename</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuChatId(null);
                setMoveChatId(chat.id);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[#E5E7EB] hover:bg-[#0D2621]"
            >
              <FolderInput className="w-3.5 h-3.5 text-[#FBBF24]" />
              <span>Move to project</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuChatId(null);
                deleteChat(chat.id);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[#FF4D4D] hover:bg-[#1F2937]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}

        {isMoving && (
          <div className="mt-1 p-2 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] space-y-1">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#9CA3AF]">
              <span>Select project</span>
              <button
                type="button"
                onClick={() => setMoveChatId(null)}
                className="text-[#9CA3AF] hover:text-[#E5E7EB]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                moveChatToProject(chat.id, null);
                setMoveChatId(null);
              }}
              className="w-full text-left px-2 py-1 rounded-[4px] text-xs text-[#9CA3AF] hover:bg-[#111821]"
            >
              None (Unassigned)
            </button>
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  moveChatToProject(chat.id, p.id);
                  setMoveChatId(null);
                }}
                className="w-full text-left px-2 py-1 rounded-[4px] text-xs text-[#E5E7EB] hover:bg-[#0D2621] truncate"
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111821] border-r border-[#1F2937] w-[264px]">
      {/* Brand + New Chat */}
      <div className="p-4 space-y-3 border-b border-[#1F2937]">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="font-mono text-base font-bold text-[#E5E7EB] hover:text-[#00FF9C] transition-colors"
          >
            Noolan AI
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-[#9CA3AF] hover:text-[#E5E7EB]"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate('/new');
            }}
            className="flex-1 btn-glow px-3 py-2 text-xs text-center whitespace-nowrap"
          >
            &gt; new_chat
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setSearchOpen(true);
            }}
            className="btn-terminal-outline px-2.5 py-2 text-xs flex items-center gap-1.5"
            title="Search (Ctrl+K)"
            aria-label="Search"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline font-mono text-[10px] text-[#9CA3AF]">⌘K</span>
          </button>
        </div>
      </div>

      {/* Primary Workspace Nav */}
      <div className="p-3 space-y-1 border-b border-[#1F2937]">
        <NavLink to="/projects" onClick={() => setMobileOpen(false)} className={navLinkClass}>
          <FolderGit2 className="w-4 h-4 shrink-0" />
          <span>Projects</span>
        </NavLink>
        <NavLink to="/library" onClick={() => setMobileOpen(false)} className={navLinkClass}>
          <Library className="w-4 h-4 shrink-0" />
          <span>Library</span>
        </NavLink>
        <NavLink to="/explore" onClick={() => setMobileOpen(false)} className={navLinkClass}>
          <Compass className="w-4 h-4 shrink-0" />
          <span>Explore</span>
        </NavLink>
        <NavLink to="/scheduled" onClick={() => setMobileOpen(false)} className={navLinkClass}>
          <CalendarClock className="w-4 h-4 shrink-0" />
          <span className="flex-1">Scheduled</span>
          <span className="text-[10px] text-[#FBBF24]">demo</span>
        </NavLink>
        <NavLink to="/code" onClick={() => setMobileOpen(false)} className={navLinkClass}>
          <Code2 className="w-4 h-4 shrink-0" />
          <span>Code</span>
        </NavLink>
      </div>

      {/* Pinned + Recent Chats */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {pinnedChats.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 font-mono text-[11px] text-[#9CA3AF]">Pinned</div>
            {pinnedChats.map(renderChatRow)}
          </div>
        )}

        <div className="space-y-1">
          <div className="px-2 font-mono text-[11px] text-[#9CA3AF]">Recent chats</div>
          {recentChats.length === 0 ? (
            <p className="px-2 py-2 text-xs text-[#9CA3AF]">No recent chats yet.</p>
          ) : (
            recentChats.map(renderChatRow)
          )}
        </div>
      </div>

      {/* Bottom Utility + Profile */}
      <div className="p-3 border-t border-[#1F2937] space-y-2">
        <div className="flex items-center justify-between gap-1">
          <NavLink
            to="/pricing"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] font-mono text-[11px] text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#1F2937]/40"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Pricing</span>
          </NavLink>
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] font-mono text-[11px] text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#1F2937]/40"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </NavLink>
          <NavLink
            to="/help"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] font-mono text-[11px] text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#1F2937]/40"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Help</span>
          </NavLink>
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
          <Link
            to={isAuthenticated ? '/settings' : '/login'}
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 min-w-0 flex-1"
          >
            <div className="w-7 h-7 rounded-[4px] bg-[#0D2621] border border-[#00FF9C]/40 flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5 text-[#00FF9C]" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-xs text-[#E5E7EB] truncate">
                {isAuthenticated ? user.name : 'Sign in'}
              </div>
              <div className="text-[11px] text-[#9CA3AF] truncate">
                {isAuthenticated ? `${user.plan} · demo` : 'Local session'}
              </div>
            </div>
          </Link>
          {isAuthenticated && (
            <button
              type="button"
              onClick={signOutDemo}
              className="p-1.5 text-[#9CA3AF] hover:text-[#FF4D4D] rounded-[4px]"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`min-h-screen flex bg-[#0A0E14] text-[#E5E7EB] ${
        settings.appearance.showDotGrid ? 'dot-grid-bg' : ''
      }`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0A0E14]/80"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <header className="h-14 border-b border-[#1F2937] bg-[#0A0E14]/90 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-[#9CA3AF] hover:text-[#E5E7EB] border border-[#1F2937] rounded-[4px]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-mono text-sm font-semibold text-[#E5E7EB] truncate">
              {title || 'Noolan AI'}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">{headerRight}</div>
        </header>

        <main className="flex-1 flex flex-col min-w-0">{children}</main>
      </div>
    </div>
  );
};
