import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileCode2,
  FolderGit2,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { NooRobot } from '../components/NooRobot';
import { useNoolan } from '../context/NoolanContext';
import type { Attachment, ReasoningMode, RobotState } from '../types/noolan';

const SUGGESTIONS = [
  {
    title: 'Express SSE Proxy',
    prompt: 'Write a clean TypeScript Express endpoint that streams model responses over SSE and cleans up on client abort.',
  },
  {
    title: 'Three.js Shader Card',
    prompt: 'Create a self-contained HTML + CSS animated terminal dashboard widget I can preview immediately.',
  },
  {
    title: 'React Ref Animation',
    prompt: 'Explain how to update card 3D tilt and cursor spotlight at 60fps using refs and requestAnimationFrame without React re-renders.',
  },
  {
    title: 'SQL Index Strategy',
    prompt: 'Show how to design composite indexes in PostgreSQL for multi-tenant chat threads ordered by updated_at.',
  },
];

export const NewChatPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, projects, settings, createChat, sendMessageToChat } = useNoolan();

  const initialPrompt = searchParams.get('prompt') || '';
  const initialProjectId = searchParams.get('projectId') || '';

  const [input, setInput] = useState(initialPrompt);
  const [reasoningMode, setReasoningMode] = useState<ReasoningMode>('auto');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [robotState, setRobotState] = useState<RobotState>('idle');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
    if (initialProjectId) setSelectedProjectId(initialProjectId);
  }, [initialPrompt, initialProjectId]);

  const handleFilePick = async (files: FileList | null, asImage: boolean) => {
    setAttachMenuOpen(false);
    if (!files || files.length === 0) return;

    const added: Attachment[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      if (asImage || file.type.startsWith('image/')) {
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'image/png',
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
        added.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          textContent,
          file,
        });
      }
    }
    setAttachments((prev) => [...prev, ...added]);
  };

  const toggleVoice = () => {
    setVoiceNotice(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice('Voice dictation is not supported in this browser.');
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec: any = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
        const transcript = event.results[0]?.[0]?.transcript || '';
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
        setListening(false);
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNotice('Microphone permission unavailable or canceled.');
      };
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNotice('Could not start voice capture.');
    }
  };

  const handleSubmit = async (promptText?: string) => {
    const clean = (promptText ?? input).trim();
    if (!clean && attachments.length === 0) return;

    const chat = createChat({
      projectId: selectedProjectId || null,
      reasoningMode,
    });
    navigate(`/chat/${chat.id}`);
    void sendMessageToChat(chat.id, clean || 'Analyze the attached file(s).', {
      attachments,
      reasoningMode,
    });
  };

  return (
    <AppShell title="New chat">
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full max-w-3xl space-y-6">
          {/* Large 3D Robot Noo + Greeting */}
          <div className="flex flex-col items-center text-center">
            <NooRobot
              size="lg"
              state={robotState}
              reducedMotion={settings.appearance.reducedMotion}
              waveOnNear={true}
            />
            <h2 className="font-mono text-2xl sm:text-3xl font-bold text-[#E5E7EB] mt-1">
              Ready when you are, {user.name.split(' ')[0]}.
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1.5">
              Ask Noo anything — powered by your local CyberAI model, grounded in MITRE ATT&CK, OWASP and NIST.
            </p>
          </div>

          {/* Composer Card */}
          <div className="bg-[#111821] border border-[#1F2937] focus-within:border-[#00FF9C]/60 rounded-[4px] p-4 space-y-3 shadow-xl transition-colors">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] font-mono text-xs text-[#E5E7EB]"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-[#00FF9C]" />
                    <span className="max-w-[160px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      className="text-[#9CA3AF] hover:text-[#FF4D4D]"
                      aria-label="Remove attachment"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              rows={3}
              value={input}
              onFocus={() => setRobotState('typing')}
              onBlur={() => setRobotState('idle')}
              onChange={(e) => {
                setInput(e.target.value);
                setRobotState(e.target.value.trim().length > 0 ? 'typing' : 'idle');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Ask a technical question, paste code, or attach a file..."
              className="w-full bg-transparent text-sm sm:text-[15px] text-[#E5E7EB] placeholder-[#9CA3AF] resize-none focus:outline-none leading-relaxed"
            />

            {voiceNotice && (
              <p className="font-mono text-xs text-[#FBBF24]">{voiceNotice}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1F2937]">
              <div className="flex flex-wrap items-center gap-2">
                {/* Attach Menu */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAttachMenuOpen((prev) => !prev)}
                    className="btn-terminal-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                    title="Attach file or image"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Attach</span>
                  </button>

                  {attachMenuOpen && (
                    <div className="absolute left-0 bottom-10 z-30 w-48 bg-[#111821] border border-[#1F2937] rounded-[4px] shadow-2xl py-1 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left text-[#E5E7EB] hover:bg-[#0D2621]"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-[#00FF9C]" />
                        <span>Analyze any file</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left text-[#E5E7EB] hover:bg-[#0D2621]"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span>Image upload</span>
                      </button>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleFilePick(e.target.files, false)}
                  />
                  <input
                    ref={imageInputRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => void handleFilePick(e.target.files, true)}
                  />
                </div>

                {/* Model / Reasoning Picker */}
                <div className="inline-flex items-center gap-1.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] px-2.5 py-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#00FF9C]" />
                  <select
                    value={reasoningMode}
                    onChange={(e) => setReasoningMode(e.target.value as ReasoningMode)}
                    className="bg-transparent font-mono text-xs text-[#E5E7EB] focus:outline-none cursor-pointer"
                    aria-label="Select CyberAI agent"
                  >
                    <option value="auto" className="bg-[#111821]">
                      CyberAI · Auto
                    </option>
                    <option value="tutor" className="bg-[#111821]">
                      CyberAI · Tutor
                    </option>
                    <option value="analyst" className="bg-[#111821]">
                      CyberAI · Analyst
                    </option>
                    <option value="report" className="bg-[#111821]">
                      CyberAI · Report
                    </option>
                    <option value="agent" className="bg-[#111821]">
                      CyberAI · Agent (tools)
                    </option>
                  </select>
                </div>

                {/* Optional Project Scope */}
                <div className="inline-flex items-center gap-1.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] px-2.5 py-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="bg-transparent font-mono text-xs text-[#9CA3AF] focus:outline-none cursor-pointer max-w-[140px]"
                    aria-label="Scope to project"
                  >
                    <option value="" className="bg-[#111821]">
                      No project
                    </option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#111821]">
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`p-2 rounded-[4px] border transition-colors ${
                    listening
                      ? 'bg-[#FF4D4D]/20 border-[#FF4D4D] text-[#FF4D4D]'
                      : 'bg-[#0A0E14] border-[#1F2937] text-[#9CA3AF] hover:text-[#E5E7EB]'
                  }`}
                  title={listening ? 'Stop voice input' : 'Voice input'}
                  aria-label="Voice input"
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={!input.trim() && attachments.length === 0}
                  className="btn-glow px-4 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>&gt; send</span>
                </button>
              </div>
            </div>
          </div>

          {/* Prompt Suggestions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SUGGESTIONS.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => void handleSubmit(item.prompt)}
                className="text-left p-3.5 bg-[#111821] hover:bg-[#0D2621] border border-[#1F2937] hover:border-[#00FF9C]/40 rounded-[4px] transition-colors space-y-1"
              >
                <div className="font-mono text-xs font-semibold text-[#00FF9C]">
                  {item.title}
                </div>
                <p className="text-xs text-[#9CA3AF] line-clamp-2">{item.prompt}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
