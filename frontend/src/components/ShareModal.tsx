import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Share2, X } from 'lucide-react';
import type { SharedChatSnapshot } from '../types/noolan';

interface ShareModalProps {
  snapshot: SharedChatSnapshot | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ snapshot, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!snapshot) return null;

  const shareUrl = `${window.location.origin}/share/${snapshot.id}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-[#0A0E14]/80"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Share conversation"
    >
      <div
        className="w-full max-w-md bg-[#111821] border border-[#1F2937] rounded-[4px] p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[#E5E7EB]">
            <Share2 className="w-4 h-4 text-[#00FF9C]" />
            <span>Share conversation</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9CA3AF] hover:text-[#E5E7EB] rounded-[4px]"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#9CA3AF] leading-relaxed">
          A read-only snapshot of <span className="text-[#E5E7EB]">{snapshot.title}</span> is
          ready. Anyone in this browser session can open or fork it.
        </p>

        <div className="flex items-center gap-2">
          <input
            readOnly
            value={shareUrl}
            className="flex-1 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] px-3 py-2 font-mono text-xs text-[#E5E7EB] focus:outline-none"
          />
          <button
            type="button"
            onClick={copyLink}
            className="btn-glow px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-[#1F2937]">
          <Link
            to={`/share/${snapshot.id}`}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#38BDF8] hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open public view
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="btn-terminal-outline px-3 py-1.5 text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
