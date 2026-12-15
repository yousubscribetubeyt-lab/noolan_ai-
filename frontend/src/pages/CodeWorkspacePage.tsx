import React, { useMemo, useState } from 'react';
import {
  FileCode2,
  GitCompare,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Terminal as TerminalIcon,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';
import { apiUrl } from '../lib/api';

interface DiffLine {
  type: 'same' | 'add' | 'remove';
  text: string;
}

function computeSimpleDiff(originalText: string, currentText: string): DiffLine[] {
  const origLines = originalText.split('\n');
  const currLines = currentText.split('\n');
  const result: DiffLine[] = [];
  const maxLen = Math.max(origLines.length, currLines.length);

  for (let i = 0; i < maxLen; i++) {
    const o = origLines[i];
    const c = currLines[i];
    if (o === c) {
      if (o !== undefined) result.push({ type: 'same', text: o });
    } else {
      if (o !== undefined) result.push({ type: 'remove', text: o });
      if (c !== undefined) result.push({ type: 'add', text: c });
    }
  }
  return result;
}

export const CodeWorkspacePage: React.FC = () => {
  const {
    codeFiles,
    updateCodeFile,
    createCodeFile,
    resetCodeFileToOriginal,
    pulseRobotSuccess,
    pulseRobotError,
  } = useNoolan();

  const [activeFileId, setActiveFileId] = useState<string>(codeFiles[0]?.id ?? '');
  const [viewMode, setViewMode] = useState<'editor' | 'diff'>('editor');
  const [newFileName, setNewFileName] = useState('');
  const [showNewFile, setShowNewFile] = useState(false);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [termInput, setTermInput] = useState('');
  const [termLines, setTermLines] = useState<string[]>([
    'noolan-sh v1.0 — type "help" for available commands.',
  ]);

  const activeFile = useMemo(
    () => codeFiles.find((f) => f.id === activeFileId) ?? codeFiles[0],
    [codeFiles, activeFileId]
  );

  const diffLines = useMemo(() => {
    if (!activeFile) return [];
    return computeSimpleDiff(activeFile.originalContent, activeFile.content);
  }, [activeFile]);

  const hasChanges = Boolean(
    activeFile && activeFile.content !== activeFile.originalContent
  );

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const ext = newFileName.split('.').pop()?.toLowerCase() || 'ts';
    const lang =
      ext === 'sql'
        ? 'sql'
        : ext === 'py'
        ? 'python'
        : ext === 'html'
        ? 'html'
        : 'typescript';
    const created = createCodeFile(newFileName.trim(), lang, '// New file created in Noolan Code\n');
    setActiveFileId(created.id);
    setNewFileName('');
    setShowNewFile(false);
  };

  const handleAiEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFile || !aiPrompt.trim() || aiBusy) return;
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await fetch(apiUrl('/api/code/assist'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: activeFile.path,
          code: activeFile.content,
          prompt: aiPrompt.trim(),
        }),
      });
      const data = (await res.json()) as { updatedCode?: string; error?: string };
      if (!res.ok || data.error) {
        throw new Error(data.error || 'AI code assist failed.');
      }
      if (typeof data.updatedCode === 'string' && data.updatedCode.trim()) {
        updateCodeFile(activeFile.id, data.updatedCode);
        setAiPrompt('');
        setViewMode('diff');
        pulseRobotSuccess();
        setTermLines((prev) => [
          ...prev,
          `[noo] Updated ${activeFile.path} via CyberAI (local model).`,
        ]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to apply AI edit.';
      setAiError(msg);
      pulseRobotError();
    } finally {
      setAiBusy(false);
    }
  };

  const runTerminalCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = termInput.trim();
    if (!cmd) return;
    setTermInput('');
    const nextOut: string[] = [`$ ${cmd}`];

    if (cmd === 'help') {
      nextOut.push('Commands: help, ls, cat <path>, git status, git diff, clear');
    } else if (cmd === 'clear') {
      setTermLines([]);
      return;
    } else if (cmd === 'ls') {
      nextOut.push(codeFiles.map((f) => f.path).join('   '));
    } else if (cmd.startsWith('cat ')) {
      const target = cmd.slice(4).trim();
      const found = codeFiles.find((f) => f.path === target || f.path.endsWith(target));
      if (found) {
        nextOut.push(...found.content.split('\n').slice(0, 14));
      } else {
        nextOut.push(`cat: ${target}: No such file in workspace`);
      }
    } else if (cmd === 'git status') {
      const modified = codeFiles.filter((f) => f.content !== f.originalContent);
      if (modified.length === 0) {
        nextOut.push('nothing to commit, working tree clean');
      } else {
        modified.forEach((m) => nextOut.push(`  modified: ${m.path}`));
      }
    } else if (cmd === 'git diff') {
      if (!activeFile || !hasChanges) {
        nextOut.push('No unstaged changes in active file.');
      } else {
        setViewMode('diff');
        nextOut.push(`Opened diff view for ${activeFile.path}`);
      }
    } else {
      nextOut.push(`Command simulated: "${cmd}" (type "help" for built-ins)`);
    }

    setTermLines((prev) => [...prev, ...nextOut]);
  };

  const lineCount = activeFile ? activeFile.content.split('\n').length : 1;

  return (
    <AppShell
      title="Code Workspace"
      headerRight={
        <div className="flex items-center gap-2">
          <div className="flex bg-[#111821] border border-[#1F2937] rounded-[4px] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('editor')}
              className={`px-2.5 py-1 font-mono text-xs rounded-[4px] ${
                viewMode === 'editor'
                  ? 'bg-[#0D2621] text-[#00FF9C]'
                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              Editor
            </button>
            <button
              type="button"
              onClick={() => setViewMode('diff')}
              className={`px-2.5 py-1 font-mono text-xs rounded-[4px] inline-flex items-center gap-1 ${
                viewMode === 'diff'
                  ? 'bg-[#0D2621] text-[#00FF9C]'
                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Diff</span>
            </button>
          </div>
          {activeFile && hasChanges && (
            <button
              type="button"
              onClick={() => resetCodeFileToOriginal(activeFile.id)}
              className="btn-terminal-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
              title="Reset file to original"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      }
    >
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-3.5rem)]">
        {/* File Tree */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#1F2937] bg-[#111821] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[#9CA3AF]">
              Explorer
            </span>
            <button
              type="button"
              onClick={() => setShowNewFile((v) => !v)}
              className="p-1 text-[#9CA3AF] hover:text-[#00FF9C] rounded-[4px]"
              title="New file"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {showNewFile && (
            <form onSubmit={handleCreateFile} className="flex gap-1.5">
              <input
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="src/utils.ts"
                className="flex-1 bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-2.5 py-1.5 font-mono text-xs text-[#E5E7EB] focus:outline-none"
              />
              <button type="submit" className="btn-glow px-2.5 py-1.5 text-xs">
                Add
              </button>
            </form>
          )}

          <div className="space-y-1">
            {codeFiles.map((file) => {
              const isSelected = activeFile?.id === file.id;
              const modified = file.content !== file.originalContent;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setActiveFileId(file.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[4px] font-mono text-xs text-left transition-colors ${
                    isSelected
                      ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/35'
                      : 'text-[#E5E7EB] hover:bg-[#1F2937]/50 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />
                    <span className="truncate">{file.path}</span>
                  </span>
                  {modified && (
                    <span className="text-[10px] text-[#FBBF24] shrink-0">M</span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Editor + Diff + Terminal */}
        <div className="lg:col-span-9 flex flex-col min-w-0">
          {/* Ask Noo Inline Refactor Bar */}
          <form
            onSubmit={handleAiEdit}
            className="p-3 border-b border-[#1F2937] bg-[#111821]/70 flex flex-col sm:flex-row gap-2"
          >
            <div className="flex-1 flex items-center gap-2 bg-[#0A0E14] border border-[#1F2937] focus-within:border-[#00FF9C] rounded-[4px] px-3 py-1.5">
              <Sparkles className="w-4 h-4 text-[#00FF9C] shrink-0" />
              <input
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Ask Noo to refactor, add types, or document the active file..."
                className="w-full bg-transparent text-xs font-mono text-[#E5E7EB] placeholder-[#9CA3AF] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={aiBusy || !aiPrompt.trim()}
              className="btn-glow px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
            >
              <Play className="w-3 h-3" />
              <span>{aiBusy ? 'Applying...' : '> apply_edit'}</span>
            </button>
          </form>

          {aiError && (
            <div className="px-4 py-2 bg-[#FF4D4D]/10 border-b border-[#FF4D4D]/40 font-mono text-xs text-[#FF4D4D]">
              {aiError}
            </div>
          )}

          {/* Editor or Diff */}
          <div className="flex-1 bg-[#0A0E14] overflow-auto min-h-[300px]">
            {!activeFile ? (
              <div className="p-8 text-xs text-[#9CA3AF]">Select a file to begin editing.</div>
            ) : viewMode === 'editor' ? (
              <div className="flex min-h-full font-mono text-xs sm:text-[13px] leading-6">
                <div className="py-4 px-3 text-right text-[#9CA3AF]/50 select-none border-r border-[#1F2937] bg-[#0A0E14] tabular-nums">
                  {Array.from({ length: lineCount }, (_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
                <textarea
                  value={activeFile.content}
                  onChange={(e) => updateCodeFile(activeFile.id, e.target.value)}
                  spellCheck={false}
                  className="flex-1 bg-transparent p-4 text-[#E5E7EB] focus:outline-none resize-none leading-6 font-mono min-h-[300px]"
                />
              </div>
            ) : (
              <div className="p-4 font-mono text-xs leading-6 overflow-x-auto">
                <div className="mb-3 text-[#9CA3AF]">
                  Diff for <span className="text-[#E5E7EB]">{activeFile.path}</span>
                  {!hasChanges && ' (no differences from baseline)'}
                </div>
                <div className="border border-[#1F2937] rounded-[4px] overflow-hidden">
                  {diffLines.map((line, i) => (
                    <div
                      key={i}
                      className={`px-3 py-0.5 whitespace-pre ${
                        line.type === 'add'
                          ? 'bg-[#00FF9C]/10 text-[#00FF9C]'
                          : line.type === 'remove'
                          ? 'bg-[#FF4D4D]/10 text-[#FF4D4D]'
                          : 'text-[#9CA3AF]'
                      }`}
                    >
                      <span className="inline-block w-5 select-none opacity-70">
                        {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                      </span>
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Terminal Panel */}
          <div className="h-52 border-t border-[#1F2937] bg-[#111821] flex flex-col">
            <div className="px-4 py-2 border-b border-[#1F2937] flex items-center justify-between font-mono text-xs text-[#9CA3AF]">
              <span className="inline-flex items-center gap-2">
                <TerminalIcon className="w-3.5 h-3.5 text-[#00FF9C]" />
                <span>Terminal</span>
              </span>
              <span className="text-[11px]">simulated shell · demo</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1 text-[#E5E7EB]">
              {termLines.map((l, idx) => (
                <div
                  key={idx}
                  className={
                    l.startsWith('$ ')
                      ? 'text-[#00FF9C]'
                      : l.startsWith('[noo]')
                      ? 'text-[#38BDF8]'
                      : 'text-[#9CA3AF]'
                  }
                >
                  {l}
                </div>
              ))}
            </div>
            <form
              onSubmit={runTerminalCommand}
              className="px-3 py-2 border-t border-[#1F2937] bg-[#0A0E14] flex items-center gap-2 font-mono text-xs"
            >
              <span className="text-[#00FF9C]">$</span>
              <input
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
                placeholder="help | ls | git status | git diff | clear"
                className="flex-1 bg-transparent text-[#E5E7EB] placeholder-[#9CA3AF]/60 focus:outline-none"
              />
            </form>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
