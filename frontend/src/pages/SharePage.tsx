import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, GitFork, Share2 } from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { useNoolan } from '../context/NoolanContext';

export const SharePage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { sharedChats, forkSharedChat } = useNoolan();

  const snapshot = id ? sharedChats[id] : Object.values(sharedChats)[0];

  if (!snapshot) {
    return (
      <div className="min-h-screen dot-grid-bg text-[#E5E7EB] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h1 className="font-mono text-2xl font-bold text-[#E5E7EB]">
          Shared snapshot not found
        </h1>
        <p className="text-sm text-[#9CA3AF] max-w-md">
          This shared link may have expired or been created in another browser session.
        </p>
        <Link to="/new" className="btn-glow px-5 py-2.5 text-xs">
          &gt; new_chat
        </Link>
      </div>
    );
  }

  const handleFork = () => {
    const forked = forkSharedChat(snapshot);
    navigate(`/chat/${forked.id}`);
  };

  return (
    <div className="min-h-screen dot-grid-bg text-[#E5E7EB] flex flex-col">
      <header className="h-16 border-b border-[#1F2937] bg-[#0A0E14]/90 px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9CA3AF] hover:text-[#00FF9C] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Noolan AI</span>
          </Link>
          <span className="text-[#1F2937]">|</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#38BDF8] truncate">
            <Share2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Shared snapshot · {snapshot.sharedBy}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleFork}
          className="btn-glow px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0"
        >
          <GitFork className="w-3.5 h-3.5" />
          <span>&gt; fork_to_chat</span>
        </button>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="border-b border-[#1F2937] pb-4 space-y-1">
          <h1 className="font-mono text-2xl font-bold text-[#E5E7EB]">
            {snapshot.title}
          </h1>
          <p className="font-mono text-xs text-[#9CA3AF]">
            Read-only transcript ·{' '}
            {new Date(snapshot.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>

        <div className="space-y-5">
          {snapshot.messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-[4px] border p-5 ${
                msg.role === 'user'
                  ? 'bg-[#111821] border-[#1F2937]'
                  : 'bg-[#0A0E14] border-[#1F2937]'
              }`}
            >
              <div
                className={`font-mono text-xs font-semibold mb-2 ${
                  msg.role === 'user' ? 'text-[#38BDF8]' : 'text-[#00FF9C]'
                }`}
              >
                {msg.role === 'user' ? '> user' : '> noo'}
              </div>
              <MarkdownRenderer content={msg.content} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};
