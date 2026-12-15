import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Code2,
  Copy,
  Eye,
  FileCode2,
  Mic,
  MicOff,
  PanelRightClose,
  Paperclip,
  Pencil,
  Pin,
  RotateCcw,
  Send,
  Share2,
  Square,
  SquareTerminal,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { NooRobot } from '../components/NooRobot';
import { ShareModal } from '../components/ShareModal';
import { TerminalConsole } from '../components/TerminalConsole';
import { useNoolan } from '../context/NoolanContext';
import type { Attachment, SharedChatSnapshot } from '../types/noolan';

export const ChatPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    chats,
    projects,
    settings,
    streamingChatId,
    robotState,
    setRobotState,
    sendMessageToChat,
    stopStreaming,
    retryLastResponse,
    togglePinChat,
    deleteChat,
    createShareLink,
    createCodeFile,
  } = useNoolan();

  const chat = useMemo(() => {
    if (id) return chats.find((c) => c.id === id) ?? null;
    return chats[0] ?? null;
  }, [chats, id]);

  const [input, setInput] = useState('');
  const [showTerm, setShowTerm] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [shareSnapshot, setShareSnapshot] = useState<SharedChatSnapshot | null>(null);
  const [listening, setListening] = useState(false);

  // Side panel for Code & Preview
  const [sideArtifact, setSideArtifact] = useState<{
    language: string;
    code: string;
  } | null>(null);
  const [sideTab, setSideTab] = useState<'preview' | 'code'>('code');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isStreaming = Boolean(chat && streamingChatId === chat.id);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.messages.length, isStreaming]);

  if (!chat) {
    return (
      <AppShell title="Chat">
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <NooRobot size="md" state="idle" reducedMotion={settings.appearance.reducedMotion} />
          <h2 className="font-mono text-lg font-semibold text-[#E5E7EB]">
            Session not found
          </h2>
          <p className="text-sm text-[#9CA3AF]">
            This chat may have been deleted or cleared from local history.
          </p>
          <Link to="/new" className="btn-glow px-4 py-2 text-xs">
            &gt; new_chat
          </Link>
        </div>
      </AppShell>
    );
  }

  const project = chat.projectId
    ? projects.find((p) => p.id === chat.projectId)
    : undefined;

  const handleSend = async () => {
    const clean = input.trim();
    if ((!clean && attachments.length === 0) || isStreaming) return;
    setInput('');
    const currentAttachments = [...attachments];
    setAttachments([]);
    await sendMessageToChat(chat.id, clean || 'Analyze the attached file(s).', {
      attachments: currentAttachments,
      reasoningMode: chat.reasoningMode,
    });
  };

  const handleSaveEdit = async (msgId: string) => {
    const clean = editDraft.trim();
    if (!clean) return;
    setEditingMsgId(null);
    await sendMessageToChat(chat.id, clean, {
      replaceFromMessageId: msgId,
      reasoningMode: chat.reasoningMode,
    });
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleFileAttach = async (files: FileList | null) => {
    if (!files) return;
    const next: Attachment[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      if (file.type.startsWith('image/')) {
        next.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type,
          size: file.size,
          file,
        });
      } else {
        const isTextFile =
          file.type.startsWith('text/') ||
          /\.(csv|css|html?|js|jsx|json|log|md|py|sh|sql|ts|tsx|xml|ya?ml)$/i.test(
            file.name
          );
        const textContent = isTextFile
          ? (await file.text()).slice(0, 24000)
          : undefined;
        // Binary attachments are sent to the server so the agent can read them on disk.
        let dataBase64: string | undefined;
        if (!isTextFile && file.size <= 4_000_000) {
          dataBase64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || '');
              resolve(res.includes(',') ? res.slice(res.indexOf(',') + 1) : res);
            };
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
        }
        next.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          textContent,
          dataBase64,
          file,
        });
      }
    }
    setAttachments((prev) => [...prev, ...next]);
  };

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    if (listening) {
      setListening(false);
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec: any = new SpeechRec();
      rec.lang = 'en-US';
      rec.onresult = (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
        const txt = ev.results[0]?.[0]?.transcript || '';
        if (txt) setInput((p) => (p ? `${p} ${txt}` : txt));
        setListening(false);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const openArtifactDrawer = (language: string, code: string) => {
    setSideArtifact({ language, code });
    const canPreview = ['html', 'svg', 'xml'].includes(language.toLowerCase());
    setSideTab(canPreview ? 'preview' : 'code');
  };

  const handleOpenInCodeWorkspace = () => {
    if (!sideArtifact) return;
    const ext =
      sideArtifact.language === 'typescript'
        ? 'ts'
        : sideArtifact.language === 'javascript'
        ? 'js'
        : sideArtifact.language || 'txt';
    createCodeFile(`snippets/artifact-${Date.now().toString(36)}.${ext}`, sideArtifact.language, sideArtifact.code);
    navigate('/code');
  };

  const canHtmlPreview =
    sideArtifact && ['html', 'svg', 'xml'].includes(sideArtifact.language.toLowerCase());

  return (
    <AppShell
      title={chat.title}
      headerRight={
        <div className="flex items-center gap-2">
          {project && (
            <Link
              to={`/projects/${project.id}`}
              className="hidden sm:inline-flex items-center px-2.5 py-1 bg-[#0D2621] border border-[#00FF9C]/30 rounded-[4px] font-mono text-[11px] text-[#00FF9C]"
            >
              {project.name}
            </Link>
          )}
          <button
            type="button"
            onClick={() => togglePinChat(chat.id)}
            className={`p-1.5 rounded-[4px] border border-[#1F2937] transition-colors ${
              chat.pinned ? 'text-[#38BDF8] bg-[#111821]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
            }`}
            title={chat.pinned ? 'Unpin' : 'Pin'}
          >
            <Pin className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const snap = createShareLink(chat.id);
              if (snap) setShareSnapshot(snap);
            }}
            className="btn-terminal-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            type="button"
            onClick={() => {
              deleteChat(chat.id);
              navigate('/new');
            }}
            className="p-1.5 rounded-[4px] border border-[#1F2937] text-[#9CA3AF] hover:text-[#FF4D4D]"
            title="Delete chat"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <div className="flex-1 flex min-h-0 relative">
        {/* Main Chat Thread */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
            <div className="max-w-3xl mx-auto space-y-6 pb-8">
              {chat.messages.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <p className="font-mono text-sm text-[#00FF9C]">Session initialized</p>
                  <p className="text-xs text-[#9CA3AF]">
                    Send a message below to start streaming from CyberAI.
                  </p>
                </div>
              ) : (
                chat.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isEditing = editingMsgId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`group rounded-[4px] border p-4 sm:p-5 ${
                        isUser
                          ? 'bg-[#111821] border-[#1F2937]'
                          : 'bg-[#0A0E14] border-[#1F2937]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            isUser ? 'text-[#38BDF8]' : 'text-[#00FF9C]'
                          }`}
                        >
                          {isUser ? '> user' : '> noo'}
                        </span>

                        <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className="p-1.5 text-[#9CA3AF] hover:text-[#00FF9C] rounded-[4px]"
                            title="Copy message"
                          >
                            {copiedMsgId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-[#00FF9C]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {isUser && !isStreaming && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditDraft(msg.content);
                              }}
                              className="p-1.5 text-[#9CA3AF] hover:text-[#38BDF8] rounded-[4px]"
                              title="Edit message"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {!isUser && !isStreaming && (
                            <button
                              type="button"
                              onClick={() => void retryLastResponse(chat.id, msg.id)}
                              className="p-1.5 text-[#9CA3AF] hover:text-[#00FF9C] rounded-[4px]"
                              title="Retry response"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-3">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0D2621] border border-[#1F2937] rounded-[4px] font-mono text-xs text-[#E5E7EB]"
                            >
                              <FileCode2 className="w-3.5 h-3.5 text-[#00FF9C]" />
                              {att.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={3}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            className="w-full bg-[#0A0E14] border border-[#00FF9C]/50 rounded-[4px] p-3 text-sm text-[#E5E7EB] focus:outline-none"
                          />
                          <div className="flex items-center gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="btn-terminal-outline px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveEdit(msg.id)}
                              className="btn-glow px-3 py-1.5 text-xs"
                            >
                              Save &amp; Retry
                            </button>
                          </div>
                        </div>
                      ) : msg.error ? (
                        <div className="space-y-3">
                          {msg.content && (
                            <MarkdownRenderer
                              content={msg.content}
                              onOpenArtifact={openArtifactDrawer}
                            />
                          )}
                          <div className="p-3 bg-[#FF4D4D]/10 border border-[#FF4D4D]/40 rounded-[4px] text-xs text-[#FF4D4D] flex items-center justify-between gap-3">
                            <span>{msg.error}</span>
                            <button
                              type="button"
                              onClick={() => void retryLastResponse(chat.id, msg.id)}
                              className="px-2.5 py-1 bg-[#FF4D4D] text-[#0A0E14] font-mono font-semibold rounded-[4px] shrink-0"
                            >
                              Retry
                            </button>
                          </div>
                        </div>
                      ) : msg.content ? (
                        <MarkdownRenderer
                          content={msg.content}
                          onOpenArtifact={openArtifactDrawer}
                        />
                      ) : (
                        <span className="font-mono text-xs text-[#38BDF8]">
                          Noo is thinking...
                        </span>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer + Corner Small 3D Robot */}
          <div className="border-t border-[#1F2937] bg-[#0A0E14]/95 px-4 sm:px-6 py-4 relative">
            {/* Small 3D Robot in the chat corner */}
            {settings.appearance.robotInChat && (
              <div className="hidden md:flex flex-col items-center fixed bottom-24 right-5 z-20 bg-[#111821]/90 border border-[#1F2937] rounded-[4px] p-1.5 shadow-xl">
                <NooRobot
                  size="sm"
                  state={robotState}
                  reducedMotion={settings.appearance.reducedMotion}
                />
                <span className="font-mono text-[10px] text-[#9CA3AF]">
                  noo · {robotState}
                </span>
              </div>
            )}

            {showTerm && (
              <div className="max-w-3xl mx-auto mb-3 h-[300px] border border-[#1F2937] rounded-[4px] overflow-hidden bg-[#0B0F14]">
                <TerminalConsole compact />
              </div>
            )}

            <div className="max-w-3xl mx-auto bg-[#111821] border border-[#1F2937] focus-within:border-[#00FF9C]/60 rounded-[4px] p-3 space-y-2.5">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] font-mono text-xs text-[#E5E7EB]"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-[#00FF9C]" />
                      <span className="max-w-[140px] truncate">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="text-[#9CA3AF] hover:text-[#FF4D4D]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                rows={2}
                value={input}
                onFocus={() => {
                  if (!isStreaming) setRobotState('typing');
                }}
                onBlur={() => {
                  if (!isStreaming) setRobotState('idle');
                }}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (!isStreaming) {
                    setRobotState(e.target.value.trim().length > 0 ? 'typing' : 'idle');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Send a follow-up to Noo... (Shift+Enter for newline)"
                className="w-full bg-transparent text-sm text-[#E5E7EB] placeholder-[#9CA3AF] resize-none focus:outline-none"
              />

              <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[#1F2937]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-terminal-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTerm((v) => !v)}
                    className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 rounded-[4px] border font-mono ${
                      showTerm
                        ? 'bg-[#00FF9C]/10 border-[#00FF9C]/50 text-[#00FF9C]'
                        : 'bg-[#0A0E14] border-[#1F2937] text-[#9CA3AF] hover:text-[#E5E7EB]'
                    }`}
                    title="Toggle embedded terminal"
                  >
                    <SquareTerminal className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Terminal</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleFileAttach(e.target.files)}
                  />
                  <span className="font-mono text-[11px] text-[#9CA3AF] hidden sm:inline">
                    Agent: {chat.reasoningMode}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`p-1.5 rounded-[4px] border ${
                      listening
                        ? 'bg-[#FF4D4D]/20 border-[#FF4D4D] text-[#FF4D4D]'
                        : 'bg-[#0A0E14] border-[#1F2937] text-[#9CA3AF] hover:text-[#E5E7EB]'
                    }`}
                    title="Voice input"
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={stopStreaming}
                      className="px-3.5 py-1.5 bg-[#FF4D4D] text-[#0A0E14] font-mono font-semibold text-xs rounded-[4px] inline-flex items-center gap-1.5"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSend()}
                      disabled={!input.trim() && attachments.length === 0}
                      className="btn-glow px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>&gt; send</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Side Panel for Preview & Code */}
        {sideArtifact && (
          <aside className="w-full md:w-[420px] xl:w-[480px] border-l border-[#1F2937] bg-[#111821] flex flex-col shrink-0 fixed inset-y-0 right-0 md:static z-30">
            <div className="h-12 px-4 border-b border-[#1F2937] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-[#0A0E14] p-1 rounded-[4px] border border-[#1F2937]">
                <button
                  type="button"
                  onClick={() => setSideTab('code')}
                  className={`px-2.5 py-1 font-mono text-xs rounded-[4px] inline-flex items-center gap-1.5 ${
                    sideTab === 'code'
                      ? 'bg-[#0D2621] text-[#00FF9C]'
                      : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSideTab('preview')}
                  className={`px-2.5 py-1 font-mono text-xs rounded-[4px] inline-flex items-center gap-1.5 ${
                    sideTab === 'preview'
                      ? 'bg-[#0D2621] text-[#00FF9C]'
                      : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenInCodeWorkspace}
                  className="btn-terminal-outline px-2.5 py-1 text-[11px]"
                >
                  Open in Code
                </button>
                <button
                  type="button"
                  onClick={() => setSideArtifact(null)}
                  className="p-1 text-[#9CA3AF] hover:text-[#E5E7EB]"
                  aria-label="Close side panel"
                >
                  <PanelRightClose className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4">
              {sideTab === 'preview' ? (
                canHtmlPreview ? (
                  <iframe
                    title="Artifact live preview"
                    sandbox="allow-scripts"
                    srcDoc={sideArtifact.code}
                    className="w-full h-full min-h-[420px] bg-[#0A0E14] border border-[#1F2937] rounded-[4px]"
                  />
                ) : (
                  <div className="p-4 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] space-y-2">
                    <p className="font-mono text-xs text-[#FBBF24]">
                      Visual HTML/SVG preview applies to HTML or SVG snippets.
                    </p>
                    <p className="text-xs text-[#9CA3AF]">
                      Switch to the Code tab or open this {sideArtifact.language} snippet inside
                      the Code Workspace to edit and inspect diffs.
                    </p>
                  </div>
                )
              ) : (
                <pre className="p-3 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] font-mono text-xs text-[#E5E7EB] overflow-x-auto leading-relaxed">
                  <code>{sideArtifact.code}</code>
                </pre>
              )}
            </div>
          </aside>
        )}
      </div>

      <ShareModal snapshot={shareSnapshot} onClose={() => setShareSnapshot(null)} />
    </AppShell>
  );
};
