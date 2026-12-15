import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { apiUrl } from '../lib/api';

type Line = { kind: 'cmd' | 'out' | 'err'; text: string };

const QUICK = [
  { label: 'ls', cmd: 'ls -la' },
  { label: 'tree', cmd: 'find . -maxdepth 2 -type d' },
  { label: 'file', cmd: 'file *' },
  { label: 'strings', cmd: 'strings -n 6 * | head -40' },
  { label: 'imul', cmd: 'objdump -d * | grep -n "imul" | head' },
  { label: 'pwd', cmd: 'pwd' },
];

export const TerminalConsole: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [cwd, setCwd] = useState('.');
  const [lines, setLines] = useState<Line[]>([
    {
      kind: 'out',
      text: compact
        ? 'sandbox: ~/Desktop/noolan_ai/work — type a command, Enter to run.'
        : 'Noo terminal — sandbox: ~/Desktop/noolan_ai/work\nType a command and press Enter. `cd` works, 45 s timeout.',
    },
  ]);
  const [cmd, setCmd] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState(-1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [lines, busy]);

  const run = async (raw?: string) => {
    const command = (raw ?? cmd).trim();
    if (!command || busy) return;
    setLines((l) => [...l, { kind: 'cmd', text: `${cwd} $ ${command}` }]);
    setHistory((h) => [...h, command]);
    setHIdx(-1);
    setCmd('');
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/terminal'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, cwd }),
      });
      const data = (await res.json()) as { output?: string; exit?: number; cwd?: string; error?: string };
      if (typeof data.cwd === 'string') setCwd(data.cwd);
      if (data.error) setLines((l) => [...l, { kind: 'err', text: String(data.error) }]);
      if (data.output) {
        setLines((l) => [
          ...l,
          { kind: data.exit ? 'err' : 'out', text: String(data.output).replace(/\s+$/, '') },
        ]);
      }
      if (typeof data.exit === 'number' && data.exit !== 0) {
        setLines((l) => [...l, { kind: 'err', text: `[exit ${data.exit}]` }]);
      }
    } catch (err) {
      setLines((l) => [
        ...l,
        { kind: 'err', text: `request failed: ${err instanceof Error ? err.message : 'unknown'}` },
      ]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void run();
      return;
    }
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      setLines([]);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const next = hIdx < 0 ? history.length - 1 : Math.max(0, hIdx - 1);
      setHIdx(next);
      setCmd(history[next]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hIdx < 0) return;
      const next = hIdx + 1;
      if (next >= history.length) {
        setHIdx(-1);
        setCmd('');
      } else {
        setHIdx(next);
        setCmd(history[next]);
      }
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#0B0F14]">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[#1F2937] text-[11px] text-gray-400 shrink-0">
        <span className="font-mono text-[#00FF9C] truncate">
          ~/Desktop/noolan_ai/work/{cwd === '.' ? '' : cwd}
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => setLines([])}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#1F2937] hover:border-[#00FF9C] hover:text-[#00FF9C]"
            title="Clear (Ctrl+L)"
          >
            <Trash2 className="w-3 h-3" /> clear
          </button>
          <button
            onClick={() => { setCwd('.'); setLines([]); }}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#1F2937] hover:border-[#00FF9C] hover:text-[#00FF9C]"
          >
            <RotateCcw className="w-3 h-3" /> reset
          </button>
        </span>
      </div>

      <div className="px-3 py-1.5 flex flex-wrap gap-1 border-b border-[#1F2937] shrink-0">
        {QUICK.map((q) => (
          <button
            key={q.label}
            onClick={() => { setCmd(q.cmd); inputRef.current?.focus(); }}
            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#111827] border border-[#1F2937] text-gray-300 hover:border-[#00FF9C] hover:text-[#00FF9C]"
          >
            {q.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 font-mono text-[12px] leading-snug">
        {lines.map((l, i) => (
          <pre
            key={i}
            className={`whitespace-pre-wrap break-words ${
              l.kind === 'cmd' ? 'text-[#00FF9C]' : l.kind === 'err' ? 'text-[#F87171]' : 'text-gray-300'
            }`}
          >
            {l.text}
          </pre>
        ))}
        {busy && <pre className="text-[#FBBF24]">…</pre>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-[#1F2937] px-3 py-2 flex items-center gap-2 font-mono text-[12px] shrink-0">
        <span className="text-[#00FF9C] shrink-0">{cwd} $</span>
        <input
          ref={inputRef}
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="objdump -d c2/debugger0_d | grep -A5 func1"
          spellCheck={false}
          autoFocus={!compact}
          className="flex-1 min-w-0 bg-transparent outline-none text-gray-100 placeholder:text-gray-600"
        />
        <button
          onClick={() => void run()}
          disabled={busy || !cmd.trim()}
          className="px-2 py-0.5 rounded bg-[#00FF9C]/10 border border-[#00FF9C]/40 text-[#00FF9C] disabled:opacity-40"
        >
          run
        </button>
      </div>
    </div>
  );
};
