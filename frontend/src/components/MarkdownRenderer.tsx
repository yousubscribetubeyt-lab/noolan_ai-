import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, ChevronDown, ChevronRight, Copy, Eye, Loader2, SquareTerminal } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  onOpenArtifact?: (language: string, code: string) => void;
}

interface ToolItem {
  id: string;
  name: string;
  cmd: string;
  out: string;
  done: boolean;
}

type Block = { type: 'md'; text: string } | { type: 'tools'; items: ToolItem[] };

const TOOL_RE = /@@TOOL:([A-Za-z0-9+/=]+)@@/g;

function decodeTool(b64: string): ToolItem | null {
  try {
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const obj = JSON.parse(new TextDecoder().decode(bytes)) as {
      id?: string; name?: string; cmd?: string; out?: string; done?: boolean;
    };
    return {
      id: obj.id || Math.random().toString(36).slice(2),
      name: obj.name || 'bash',
      cmd: obj.cmd || '',
      out: obj.out || '',
      done: obj.done !== false,
    };
  } catch {
    return null;
  }
}

function parseBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOOL_RE.lastIndex = 0;
  const pushMd = (text: string) => {
    if (text.trim()) blocks.push({ type: 'md', text });
  };
  while ((m = TOOL_RE.exec(content)) !== null) {
    pushMd(content.slice(last, m.index));
    last = m.index + m[0].length;
    const item = decodeTool(m[1]);
    if (!item) continue;
    const prev = blocks[blocks.length - 1];
    if (prev && prev.type === 'tools') {
      const existing = prev.items.find((t) => t.id === item.id);
      if (existing) {
        if (item.cmd) existing.cmd = item.cmd;
        if (item.done) { existing.out = item.out; existing.done = true; }
      } else {
        prev.items.push(item);
      }
    } else {
      blocks.push({ type: 'tools', items: [item] });
    }
  }
  pushMd(content.slice(last));
  return blocks;
}

const ToolGroup: React.FC<{ items: ToolItem[] }> = ({ items }) => {
  const [open, setOpen] = useState(true);
  const [openItem, setOpenItem] = useState<number | null>(items.length - 1);
  const prevLen = useRef(items.length);

  // auto-follow the newest command while the agent is running
  useEffect(() => {
    if (items.length > prevLen.current) setOpenItem(items.length - 1);
    prevLen.current = items.length;
  }, [items.length]);

  const running = items.some((t) => !t.done);

  return (
    <div className="my-3 rounded-[4px] border border-[#1F2937] bg-[#0B0F14] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-mono text-[#9CA3AF] hover:text-[#E5E7EB] hover:bg-[#111821] transition-colors"
      >
        {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        {running
          ? <Loader2 className="w-3.5 h-3.5 text-[#FBBF24] animate-spin" />
          : <SquareTerminal className="w-3.5 h-3.5 text-[#00FF9C]" />}
        <span>
          {running
            ? `Running command${items.length > 1 ? ` (${items.length})` : ''}…`
            : `Ran ${items.length} command${items.length === 1 ? '' : 's'}`}
        </span>
      </button>

      {open && (
        <div className="border-t border-[#1F2937]">
          {items.map((t, i) => {
            const isOpen = openItem === i;
            return (
              <div key={t.id} className={i > 0 ? 'border-t border-[#1F2937]' : ''}>
                <button
                  type="button"
                  onClick={() => setOpenItem(isOpen ? null : i)}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-mono text-[#9CA3AF] hover:text-[#E5E7EB] transition-colors"
                >
                  {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  <span>{t.done ? 'Ran a command' : 'Running a command…'}</span>
                  <span className="ml-auto truncate max-w-[55%] text-[#6B7280]">
                    {t.cmd.split('\n')[0].slice(0, 70)}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-3 pb-3 pt-1 font-mono text-xs sm:text-[12px] leading-relaxed">
                    <div className="text-[#00FF9C] whitespace-pre-wrap break-words">
                      <span className="text-[#6B7280] select-none">$ </span>
                      {t.cmd}
                    </div>
                    {!t.done ? (
                      <div className="mt-1.5 flex items-center gap-2 text-[#FBBF24]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> executing…
                      </div>
                    ) : t.out ? (
                      <pre className="mt-1.5 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[#D1D5DB] bg-[#0A0E14] border border-[#1F2937] rounded-[4px] p-2.5">
                        {t.out}
                      </pre>
                    ) : (
                      <div className="mt-1 text-[#6B7280]">(no output)</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  onOpenArtifact,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const blocks = useMemo(() => parseBlocks(content), [content]);

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard failures
    }
  };

  const renderMarkdown = (text: string, key: number) => (
    <ReactMarkdown
      key={key}
      remarkPlugins={[remarkGfm]}
      components={{
        code({ className, children, ...props }) {
          const match = /language-([\w-]+)/.exec(className || '');
          const codeText = String(children).replace(/\n$/, '');
          const isBlock = Boolean(match) || codeText.includes('\n');

          if (!isBlock) {
            return (
              <code
                className="font-mono text-[0.85em] px-1.5 py-0.5 rounded-[4px] bg-[#0D2621] text-[#00FF9C] border border-[#1F2937]"
                {...props}
              >
                {children}
              </code>
            );
          }

          const lang = match?.[1] || 'text';
          const blockId = `${lang}-${codeText.slice(0, 24)}-${codeText.length}`;
          const canPreview = ['html', 'svg', 'xml'].includes(lang.toLowerCase());

          return (
            <div className="my-3 rounded-[4px] border border-[#1F2937] bg-[#0A0E14] overflow-hidden">
              <div className="px-3 py-1.5 bg-[#111821] border-b border-[#1F2937] flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-[#9CA3AF]">{lang}</span>
                <div className="flex items-center gap-2">
                  {onOpenArtifact && (
                    <button
                      type="button"
                      onClick={() => onOpenArtifact(lang, codeText)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-[#38BDF8] hover:text-[#E5E7EB] hover:bg-[#1F2937] rounded-[4px] transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3 h-3" />
                      {canPreview ? 'Preview' : 'Inspect'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopy(codeText, blockId)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-[#9CA3AF] hover:text-[#00FF9C] hover:bg-[#1F2937] rounded-[4px] transition-colors whitespace-nowrap"
                  >
                    {copiedId === blockId ? (
                      <>
                        <Check className="w-3 h-3 text-[#00FF9C]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono text-[#E5E7EB]">
                <code>{codeText}</code>
              </pre>
            </div>
          );
        },
        a({ href, children }) {
          const safeHref =
            href && (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('/'))
              ? href
              : '#';
          return (
            <a href={safeHref} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          );
        },
      }}
    >
      {text}
    </ReactMarkdown>
  );

  return (
    <div className="noolan-prose break-words">
      {blocks.map((b, i) =>
        b.type === 'tools' ? <ToolGroup key={i} items={b.items} /> : renderMarkdown(b.text, i)
      )}
    </div>
  );
};
