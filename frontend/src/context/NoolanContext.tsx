import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_SETTINGS,
  DEFAULT_USER,
  INITIAL_CHATS,
  INITIAL_CODE_FILES,
  INITIAL_PROJECTS,
  INITIAL_SCHEDULED_TASKS,
  INITIAL_SHARED_CHATS,
} from '../data/seedData';
import { apiUrl } from '../lib/api';
import type {
  ArtifactItem,
  Attachment,
  ChatMessage,
  ChatSession,
  CodeWorkspaceFile,
  NoolanSettings,
  Project,
  ProjectFile,
  ReasoningMode,
  RobotState,
  ScheduledTask,
  SharedChatSnapshot,
  UserProfile,
} from '../types/noolan';

const STORAGE_KEY = 'noolan_ai_state_v1';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function apiError(payload: unknown): string | null {
  const body = asRecord(payload);
  const detail = body?.detail ?? body?.error;
  if (typeof detail === 'string') return detail;
  return detail === undefined ? null : JSON.stringify(detail);
}

async function postApi(
  endpoint: string,
  init: RequestInit,
  signal: AbortSignal
): Promise<Record<string, unknown>> {
  const response = await fetch(apiUrl(endpoint), {
    ...init,
    signal,
  });
  const responseText = await response.text();
  let payload: unknown = null;

  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      payload = responseText;
    }
  }

  if (!response.ok) {
    throw new Error(
      apiError(payload) || `Backend request failed (HTTP ${response.status}).`
    );
  }

  const result = asRecord(payload);
  if (!result) {
    throw new Error('Backend returned an invalid response.');
  }
  return result;
}

async function postFile(
  endpoint: string,
  file: File,
  signal: AbortSignal
): Promise<Record<string, unknown>> {
  const formData = new FormData();
  formData.append('file', file);
  return postApi(endpoint, { method: 'POST', body: formData }, signal);
}

function formatFileAnalysis(
  file: File,
  result: Record<string, unknown>
): string {
  const analysis = asRecord(result.analysis);
  if (!analysis) {
    throw new Error('Backend returned an invalid file analysis response.');
  }

  const fileType =
    typeof analysis.file_type === 'string' ? analysis.file_type : 'Unknown';
  const mimeType =
    typeof analysis.mime_type === 'string' ? analysis.mime_type : 'Unknown';
  const fileSize =
    typeof analysis.size_bytes === 'number'
      ? `${analysis.size_bytes} bytes`
      : 'Unknown';
  const sha256 =
    typeof analysis.sha256 === 'string' ? analysis.sha256 : 'Unavailable';
  const iocs = asRecord(result.iocs) ?? {};
  const indicators = Object.entries(iocs).flatMap(([kind, values]) =>
    Array.isArray(values)
      ? values
          .filter((value): value is string => typeof value === 'string')
          .map((value) => `${kind}: ${value}`)
      : []
  );
  const yara = asRecord(result.yara);
  const yaraMatches = Array.isArray(yara?.matches)
    ? yara.matches.filter(
        (match): match is string => typeof match === 'string'
      )
    : [];
  const verdict =
    typeof result.security_verdict === 'string'
      ? result.security_verdict
      : 'Unavailable';

  return [
    `### File analysis: ${file.name}`,
    `- Detected type: ${fileType}`,
    `- MIME type: ${mimeType}`,
    `- Size: ${fileSize}`,
    `- SHA-256: ${sha256}`,
    `- Security verdict: ${verdict}`,
    `- YARA matches: ${yaraMatches.length ? yaraMatches.join(', ') : 'None'}`,
    `- Indicators: ${indicators.length ? indicators.join('; ') : 'None detected'}`,
  ].join('\n');
}

async function analyzeUploadedFile(
  file: File,
  signal: AbortSignal
): Promise<string> {
  const result = await postFile('/upload', file, signal);
  return formatFileAnalysis(file, result);
}

async function analyzePcap(file: File, signal: AbortSignal): Promise<string> {
  const result = await postFile('/pcap', file, signal);
  const analysis = asRecord(result.analysis);
  const detection = asRecord(result.detection);
  if (!analysis || !detection) {
    throw new Error('Backend returned an invalid PCAP analysis response.');
  }

  const alerts = Array.isArray(detection.alerts)
    ? detection.alerts.map(asRecord).filter(
        (alert): alert is Record<string, unknown> => alert !== null
      )
    : [];
  const alertLines = alerts.map((alert) => {
    const type = typeof alert.type === 'string' ? alert.type : 'Alert';
    const severity =
      typeof alert.severity === 'string' ? ` (${alert.severity})` : '';
    const technique =
      typeof alert.mitre_id === 'string' ? ` [${alert.mitre_id}]` : '';
    const description =
      typeof alert.description === 'string' ? `: ${alert.description}` : '';
    return `- ${type}${severity}${technique}${description}`;
  });

  return [
    `### PCAP analysis: ${file.name}`,
    `- Packets analyzed: ${String(
      detection.packets_analyzed ?? analysis.total_packets ?? 'Unavailable'
    )}`,
    `- Alerts: ${String(detection.total_alerts ?? alerts.length)}`,
    ...(alertLines.length ? alertLines : ['- No network alerts detected']),
  ].join('\n');
}

type DecodeEncoding = 'base64' | 'hex' | 'rot13' | 'url';

function requestedDecodeEncoding(prompt: string): DecodeEncoding | null {
  if (/\bbase[\s-]?64\b/i.test(prompt)) return 'base64';
  if (/\b(?:hex|hexadecimal)\b/i.test(prompt)) return 'hex';
  if (/\brot\s*13\b/i.test(prompt)) return 'rot13';
  if (/\burl(?:[\s-]?encoded)?\b/i.test(prompt)) return 'url';
  return null;
}

async function decodeUploadedFile(
  file: File,
  encoding: DecodeEncoding,
  signal: AbortSignal
): Promise<string> {
  const result = await postApi(
    '/decode',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: await file.text(), encoding }),
    },
    signal
  );
  if (typeof result.decoded !== 'string') {
    throw new Error('Backend returned an invalid decode response.');
  }

  return [
    `### Decoded file: ${file.name}`,
    `- Encoding: ${encoding}`,
    '',
    result.decoded,
  ].join('\n');
}

interface PersistedState {
  user: UserProfile;
  isAuthenticated: boolean;
  chats: ChatSession[];
  projects: Project[];
  scheduledTasks: ScheduledTask[];
  codeFiles: CodeWorkspaceFile[];
  settings: NoolanSettings;
  sharedChats: Record<string, SharedChatSnapshot>;
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        user: parsed.user ?? DEFAULT_USER,
        isAuthenticated: Boolean(parsed.isAuthenticated),
        chats: Array.isArray(parsed.chats) && parsed.chats.length > 0 ? parsed.chats : INITIAL_CHATS,
        projects: Array.isArray(parsed.projects) ? parsed.projects : INITIAL_PROJECTS,
        scheduledTasks: Array.isArray(parsed.scheduledTasks)
          ? parsed.scheduledTasks
          : INITIAL_SCHEDULED_TASKS,
        codeFiles:
          Array.isArray(parsed.codeFiles) && parsed.codeFiles.length > 0
            ? parsed.codeFiles
            : INITIAL_CODE_FILES,
        settings: parsed.settings
          ? {
              ...DEFAULT_SETTINGS,
              ...parsed.settings,
              capabilities: { ...DEFAULT_SETTINGS.capabilities, ...parsed.settings.capabilities },
              appearance: { ...DEFAULT_SETTINGS.appearance, ...parsed.settings.appearance },
              usage: { ...DEFAULT_SETTINGS.usage, ...parsed.settings.usage },
            }
          : DEFAULT_SETTINGS,
        sharedChats: { ...INITIAL_SHARED_CHATS, ...(parsed.sharedChats ?? {}) },
      };
    }
  } catch {
    // Fallback to initial seed
  }
  return {
    user: DEFAULT_USER,
    isAuthenticated: false,
    chats: INITIAL_CHATS,
    projects: INITIAL_PROJECTS,
    scheduledTasks: INITIAL_SCHEDULED_TASKS,
    codeFiles: INITIAL_CODE_FILES,
    settings: DEFAULT_SETTINGS,
    sharedChats: INITIAL_SHARED_CHATS,
  };
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function extractArtifactsFromChats(chats: ChatSession[]): ArtifactItem[] {
  const artifacts: ArtifactItem[] = [];
  const fenceRegex = /```([\w-]*)\n([\s\S]*?)```/g;

  for (const chat of chats) {
    for (const msg of chat.messages) {
      if (msg.role !== 'assistant') continue;
      let match: RegExpExecArray | null;
      let idx = 0;
      fenceRegex.lastIndex = 0;
      while ((match = fenceRegex.exec(msg.content)) !== null) {
        idx += 1;
        const lang = (match[1] || 'text').toLowerCase();
        const code = match[2].trim();
        if (code.length < 24) continue;
        artifacts.push({
          id: `${msg.id}-art-${idx}`,
          title: `${chat.title} (${lang || 'snippet'})`,
          language: lang,
          code,
          chatId: chat.id,
          chatTitle: chat.title,
          createdAt: msg.createdAt,
        });
      }
    }
  }
  return artifacts.sort((a, b) => b.createdAt - a.createdAt);
}

interface NoolanContextValue {
  user: UserProfile;
  isAuthenticated: boolean;
  chats: ChatSession[];
  projects: Project[];
  scheduledTasks: ScheduledTask[];
  codeFiles: CodeWorkspaceFile[];
  settings: NoolanSettings;
  sharedChats: Record<string, SharedChatSnapshot>;
  artifacts: ArtifactItem[];

  // Streaming & robot
  streamingChatId: string | null;
  robotState: RobotState;
  setRobotState: (s: RobotState) => void;
  pulseRobotSuccess: () => void;
  pulseRobotError: () => void;

  // Modals
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // Auth (demo / local session)
  signInDemo: (email: string, name?: string, method?: 'demo-email' | 'demo-google') => void;
  signOutDemo: () => void;
  updatePlanDemo: (plan: UserProfile['plan']) => void;

  // Chat operations
  createChat: (options?: {
    title?: string;
    projectId?: string | null;
    reasoningMode?: ReasoningMode;
  }) => ChatSession;
  sendMessageToChat: (
    chatId: string,
    text: string,
    options?: {
      attachments?: Attachment[];
      reasoningMode?: ReasoningMode;
      replaceFromMessageId?: string;
    }
  ) => Promise<void>;
  stopStreaming: () => void;
  retryLastResponse: (chatId: string, assistantMessageId?: string) => Promise<void>;
  togglePinChat: (chatId: string) => void;
  renameChat: (chatId: string, title: string) => void;
  moveChatToProject: (chatId: string, projectId: string | null) => void;
  deleteChat: (chatId: string) => void;

  // Share
  createShareLink: (chatId: string) => SharedChatSnapshot | null;
  forkSharedChat: (snapshot: SharedChatSnapshot) => ChatSession;

  // Projects
  createProject: (name: string, description: string, instructions: string) => Project;
  updateProject: (projectId: string, patch: Partial<Pick<Project, 'name' | 'description' | 'instructions'>>) => void;
  addProjectFile: (projectId: string, file: Omit<ProjectFile, 'id' | 'addedAt'>) => void;
  removeProjectFile: (projectId: string, fileId: string) => void;
  deleteProject: (projectId: string) => void;

  // Scheduled tasks (demo)
  createScheduledTask: (name: string, prompt: string, cadence: string) => void;
  toggleScheduledTask: (taskId: string) => void;
  runScheduledTaskNow: (taskId: string) => void;
  deleteScheduledTask: (taskId: string) => void;

  // Code workspace
  updateCodeFile: (fileId: string, content: string) => void;
  createCodeFile: (path: string, language: string, content: string) => CodeWorkspaceFile;
  resetCodeFileToOriginal: (fileId: string) => void;

  // Settings
  updateSettings: (updater: (prev: NoolanSettings) => NoolanSettings) => void;
  clearAllHistory: () => void;
  exportAllDataJson: () => string;
}

const NoolanContext = createContext<NoolanContextValue | null>(null);

export const NoolanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPersistedState(), []);
  const [user, setUser] = useState<UserProfile>(initial.user);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initial.isAuthenticated);
  const [chats, setChats] = useState<ChatSession[]>(initial.chats);
  const [projects, setProjects] = useState<Project[]>(initial.projects);
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>(initial.scheduledTasks);
  const [codeFiles, setCodeFiles] = useState<CodeWorkspaceFile[]>(initial.codeFiles);
  const [settings, setSettings] = useState<NoolanSettings>(initial.settings);
  const [sharedChats, setSharedChats] = useState<Record<string, SharedChatSnapshot>>(
    initial.sharedChats
  );

  const [streamingChatId, setStreamingChatId] = useState<string | null>(null);
  const [robotState, setRobotState] = useState<RobotState>('idle');
  const [searchOpen, setSearchOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const robotTimerRef = useRef<number | null>(null);

  // Persist to localStorage (strip previewUrl/huge base64 if needed)
  useEffect(() => {
    try {
      const compactChats = chats.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map(({ file: _file, ...a }) => ({
            ...a,
            // keep small previews/text, avoid overflowing quota on large images
            dataBase64: a.dataBase64 && a.dataBase64.length < 180000 ? a.dataBase64 : undefined,
            previewUrl: undefined,
          })),
        })),
      }));
      const payload: PersistedState = {
        user,
        isAuthenticated,
        chats: compactChats,
        projects,
        scheduledTasks,
        codeFiles,
        settings,
        sharedChats,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [user, isAuthenticated, chats, projects, scheduledTasks, codeFiles, settings, sharedChats]);

  // Global Ctrl+K shortcut for search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const clearRobotTimer = () => {
    if (robotTimerRef.current) {
      window.clearTimeout(robotTimerRef.current);
      robotTimerRef.current = null;
    }
  };

  const pulseRobotSuccess = useCallback(() => {
    clearRobotTimer();
    setRobotState('success');
    robotTimerRef.current = window.setTimeout(() => {
      setRobotState('idle');
    }, 1400);
  }, []);

  const pulseRobotError = useCallback(() => {
    clearRobotTimer();
    setRobotState('error');
    robotTimerRef.current = window.setTimeout(() => {
      setRobotState('idle');
    }, 1800);
  }, []);

  const artifacts = useMemo(() => extractArtifactsFromChats(chats), [chats]);

  const signInDemo = useCallback(
    (email: string, name?: string, method: 'demo-email' | 'demo-google' = 'demo-email') => {
      const cleanEmail = email.trim() || 'dev@noolan.ai';
      const derivedName =
        name?.trim() ||
        cleanEmail
          .split('@')[0]
          .replace(/[._-]/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
      const handle = '@' + cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      setUser((prev) => ({
        ...prev,
        name: derivedName,
        email: cleanEmail,
        handle: handle || '@dev',
        authMethod: method,
      }));
      setIsAuthenticated(true);
      pulseRobotSuccess();
    },
    [pulseRobotSuccess]
  );

  const signOutDemo = useCallback(() => {
    setIsAuthenticated(false);
    setUser((prev) => ({ ...prev, authMethod: 'guest' }));
  }, []);

  const updatePlanDemo = useCallback((plan: UserProfile['plan']) => {
    setUser((prev) => ({ ...prev, plan }));
  }, []);

  const createChat = useCallback(
    (options?: { title?: string; projectId?: string | null; reasoningMode?: ReasoningMode }) => {
      const now = Date.now();
      const newChat: ChatSession = {
        id: makeId('chat'),
        title: options?.title || 'New terminal session',
        messages: [],
        pinned: false,
        projectId: options?.projectId ?? null,
        reasoningMode: options?.reasoningMode ?? 'agent',
        createdAt: now,
        updatedAt: now,
      };
      // Update the ref immediately so sendMessageToChat can find the chat in the same tick.
      chatsRef.current = [newChat, ...chatsRef.current];
      setChats((prev) => [newChat, ...prev]);
      return newChat;
    },
    []
  );

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreamingChatId(null);
    setRobotState('idle');
  }, []);

  // Keep latest refs so streaming updates don't depend on stale closures
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const sendMessageToChat = useCallback(
    async (
      chatId: string,
      text: string,
      options?: {
        attachments?: Attachment[];
        reasoningMode?: ReasoningMode;
        replaceFromMessageId?: string;
      }
    ) => {
      const targetChat = chatsRef.current.find((c) => c.id === chatId);
      if (!targetChat) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const mode = options?.reasoningMode ?? targetChat.reasoningMode ?? 'auto';
      const now = Date.now();

      let baseMessages = [...targetChat.messages];
      if (options?.replaceFromMessageId) {
        const idx = baseMessages.findIndex((m) => m.id === options.replaceFromMessageId);
        if (idx !== -1) {
          baseMessages = baseMessages.slice(0, idx);
        }
      }

      const userMsg: ChatMessage = {
        id: makeId('msg'),
        role: 'user',
        content: text,
        createdAt: now,
        attachments: options?.attachments,
        reasoningMode: mode,
      };

      const assistantMsgId = makeId('msg');
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        reasoningMode: mode,
      };

      const shouldAutoTitle =
        baseMessages.length === 0 || targetChat.title === 'New terminal session';
      const nextTitle = shouldAutoTitle
        ? text.trim().slice(0, 48) + (text.trim().length > 48 ? '...' : '')
        : targetChat.title;

      const updatedMessages = [...baseMessages, userMsg, assistantPlaceholder];

      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                title: nextTitle || 'Untitled session',
                reasoningMode: mode,
                updatedAt: now,
                messages: updatedMessages,
              }
            : c
        )
      );

      setStreamingChatId(chatId);
      clearRobotTimer();
      setRobotState('thinking');

      const project = targetChat.projectId
        ? projectsRef.current.find((p) => p.id === targetChat.projectId)
        : undefined;
      const projectFilesContext = project?.files?.length
        ? `\n\nProject files:\n${project.files
            .map((f) => `--- ${f.name} ---\n${f.content.slice(0, 4000)}`)
            .join('\n\n')}`
        : '';

      const payloadMessages = [...baseMessages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          textContent: a.textContent,
          dataBase64: a.dataBase64,
        })),
      }));

      let accumulated = '';
      let switchedToReplying = false;

      try {
        const uploadedAttachments =
          options?.attachments?.filter(
            (attachment): attachment is Attachment & { file: File } =>
              Boolean(attachment.file)
          ) ?? [];

        if (uploadedAttachments.length > 0) {
          const analyses: string[] = [];
          const wantsDecode = /\bdecode\b/i.test(text);
          const encoding = requestedDecodeEncoding(text);

          for (const attachment of uploadedAttachments) {
            const isPcap = /\.pcap(?:ng)?$/i.test(attachment.file.name);
            if (isPcap) {
              const fileReport = await analyzeUploadedFile(
                attachment.file,
                controller.signal
              );
              const pcapReport = await analyzePcap(
                attachment.file,
                controller.signal
              );
              analyses.push(`${fileReport}\n\n${pcapReport}`);
            } else if (wantsDecode) {
              if (!encoding) {
                throw new Error(
                  'Specify the encoding to decode (Base64, hex, ROT13, or URL).'
                );
              }
              analyses.push(
                await decodeUploadedFile(
                  attachment.file,
                  encoding,
                  controller.signal
                )
              );
            } else {
              analyses.push(
                await analyzeUploadedFile(attachment.file, controller.signal)
              );
            }
          }

          accumulated = [
            text.trim() ? `Request: ${text.trim()}` : '',
            ...analyses,
          ]
            .filter(Boolean)
            .join('\n\n');
          // Feed the analysis to the model too — attachments should not skip the reply.
          const lastPayload = payloadMessages[payloadMessages.length - 1];
          if (lastPayload) {
            lastPayload.content = [lastPayload.content, accumulated].filter(Boolean).join('\n\n');
          }
        }
        {
          const res = await fetch(apiUrl('/api/chat/stream'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              messages: payloadMessages,
              reasoningMode: mode,
              systemInstruction: settingsRef.current.customInstructions,
              projectInstructions: project
                ? `${project.instructions}${projectFilesContext}`
                : undefined,
              memoryNotes: settingsRef.current.memoryNotes,
            }),
          });

          if (!res.ok) {
            let errMsg = `Request failed (${res.status})`;
            try {
              const errJson = (await res.json()) as { error?: string };
              if (errJson.error) errMsg = errJson.error;
            } catch {
              // ignore
            }
            throw new Error(errMsg);
          }

          const reader = res.body?.getReader();
          if (!reader) throw new Error('Streaming response body unavailable.');

          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n\n');
            buffer = lines.pop() ?? '';

            for (const block of lines) {
              const dataLine = block
                .split('\n')
                .find((l) => l.startsWith('data: '));
              if (!dataLine) continue;
              const jsonStr = dataLine.slice(6);
              try {
                const parsed = JSON.parse(jsonStr) as {
                  text?: string;
                  replace?: string;
                  agent?: string;
                  done?: boolean;
                  error?: string;
                };
                if (parsed.error) {
                  throw new Error(parsed.error);
                }
                if (parsed.text || typeof parsed.replace === 'string') {
                  if (!switchedToReplying) {
                    switchedToReplying = true;
                    setRobotState('replying');
                  }
                  if (typeof parsed.replace === 'string') {
                    accumulated = parsed.replace;
                  } else {
                    accumulated += parsed.text ?? '';
                  }
                  const snapshot = accumulated;
                  setChats((prev) =>
                    prev.map((c) =>
                      c.id === chatId
                        ? {
                            ...c,
                            updatedAt: Date.now(),
                            messages: c.messages.map((m) =>
                              m.id === assistantMsgId
                                ? { ...m, content: snapshot }
                                : m
                            ),
                          }
                        : c
                    )
                  );
                }
              } catch (parseErr) {
                if (
                  parseErr instanceof Error &&
                  parseErr.message !== 'Unexpected end of JSON input'
                ) {
                  throw parseErr;
                }
              }
            }
          }
        }

        setSettings((prev) => ({
          ...prev,
          usage: {
            messagesSent: prev.usage.messagesSent + 1,
            tokensEstimated:
              prev.usage.tokensEstimated +
              Math.max(40, Math.round((text.length + accumulated.length) / 3.5)),
            filesUploaded: prev.usage.filesUploaded + (options?.attachments?.length ?? 0),
          },
        }));

        setStreamingChatId(null);
        pulseRobotSuccess();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          setStreamingChatId(null);
          setRobotState('idle');
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Unable to reach the CyberAI backend. Is it running on port 8000?';
        setChats((prev) =>
          prev.map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: accumulated,
                          error: message,
                        }
                      : m
                  ),
                }
              : c
          )
        );
        setStreamingChatId(null);
        pulseRobotError();
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [pulseRobotError, pulseRobotSuccess]
  );

  const retryLastResponse = useCallback(
    async (chatId: string, assistantMessageId?: string) => {
      const chat = chatsRef.current.find((c) => c.id === chatId);
      if (!chat || chat.messages.length === 0) return;

      let targetAssistantIdx = chat.messages.length - 1;
      if (assistantMessageId) {
        const found = chat.messages.findIndex((m) => m.id === assistantMessageId);
        if (found !== -1) targetAssistantIdx = found;
      }

      // Find preceding user message
      let userIdx = targetAssistantIdx;
      while (userIdx >= 0 && chat.messages[userIdx].role !== 'user') {
        userIdx -= 1;
      }
      if (userIdx < 0) return;
      const userMsg = chat.messages[userIdx];
      await sendMessageToChat(chatId, userMsg.content, {
        attachments: userMsg.attachments,
        reasoningMode: userMsg.reasoningMode ?? chat.reasoningMode,
        replaceFromMessageId: userMsg.id,
      });
    },
    [sendMessageToChat]
  );

  const togglePinChat = useCallback((chatId: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c))
    );
  }, []);

  const renameChat = useCallback((chatId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, title: clean, updatedAt: Date.now() } : c))
    );
  }, []);

  const moveChatToProject = useCallback((chatId: string, projectId: string | null) => {
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, projectId, updatedAt: Date.now() } : c))
    );
  }, []);

  const deleteChat = useCallback((chatId: string) => {
    setChats((prev) => prev.filter((c) => c.id !== chatId));
  }, []);

  const createShareLink = useCallback((chatId: string): SharedChatSnapshot | null => {
    const chat = chatsRef.current.find((c) => c.id === chatId);
    if (!chat) return null;
    const shareId = makeId('share');
    const snapshot: SharedChatSnapshot = {
      id: shareId,
      title: chat.title,
      sharedBy: user.handle,
      createdAt: Date.now(),
      messages: chat.messages,
    };
    setSharedChats((prev) => ({ ...prev, [shareId]: snapshot }));
    return snapshot;
  }, [user.handle]);

  const forkSharedChat = useCallback((snapshot: SharedChatSnapshot): ChatSession => {
    const now = Date.now();
    const forked: ChatSession = {
      id: makeId('chat'),
      title: `${snapshot.title} (fork)`,
      messages: snapshot.messages.map((m) => ({ ...m, id: makeId('msg') })),
      pinned: false,
      projectId: null,
      reasoningMode: 'auto',
      createdAt: now,
      updatedAt: now,
    };
    setChats((prev) => [forked, ...prev]);
    return forked;
  }, []);

  const createProject = useCallback(
    (name: string, description: string, instructions: string): Project => {
      const now = Date.now();
      const proj: Project = {
        id: makeId('proj'),
        name: name.trim() || 'Untitled Project',
        description: description.trim(),
        instructions: instructions.trim(),
        files: [],
        createdAt: now,
        updatedAt: now,
      };
      setProjects((prev) => [proj, ...prev]);
      return proj;
    },
    []
  );

  const updateProject = useCallback(
    (projectId: string, patch: Partial<Pick<Project, 'name' | 'description' | 'instructions'>>) => {
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, ...patch, updatedAt: Date.now() } : p))
      );
    },
    []
  );

  const addProjectFile = useCallback(
    (projectId: string, file: Omit<ProjectFile, 'id' | 'addedAt'>) => {
      const newFile: ProjectFile = {
        ...file,
        id: makeId('pf'),
        addedAt: Date.now(),
      };
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, files: [...p.files, newFile], updatedAt: Date.now() }
            : p
        )
      );
    },
    []
  );

  const removeProjectFile = useCallback((projectId: string, fileId: string) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? { ...p, files: p.files.filter((f) => f.id !== fileId), updatedAt: Date.now() }
          : p
      )
    );
  }, []);

  const deleteProject = useCallback((projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setChats((prev) =>
      prev.map((c) => (c.projectId === projectId ? { ...c, projectId: null } : c))
    );
  }, []);

  const createScheduledTask = useCallback((name: string, prompt: string, cadence: string) => {
    const task: ScheduledTask = {
      id: makeId('task'),
      name: name.trim() || 'Custom Task',
      prompt: prompt.trim(),
      cadence: cadence.trim() || 'Daily · 09:00 UTC',
      enabled: true,
      lastRunAt: null,
      nextRunLabel: cadence.trim() || 'Scheduled',
      runs: [],
    };
    setScheduledTasks((prev) => [task, ...prev]);
  }, []);

  const toggleScheduledTask = useCallback((taskId: string) => {
    setScheduledTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              enabled: !t.enabled,
              nextRunLabel: !t.enabled ? t.cadence.split('·')[0].trim() : 'Paused',
            }
          : t
      )
    );
  }, []);

  const runScheduledTaskNow = useCallback((taskId: string) => {
    const runAt = Date.now();
    setScheduledTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              lastRunAt: runAt,
              runs: [
                {
                  id: makeId('run'),
                  ranAt: runAt,
                  status: 'success',
                  summary: `Demo run completed for "${t.name}". Output archived locally.`,
                  durationMs: 620 + Math.floor(Math.random() * 900),
                },
                ...t.runs,
              ],
            }
          : t
      )
    );
  }, []);

  const deleteScheduledTask = useCallback((taskId: string) => {
    setScheduledTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  const updateCodeFile = useCallback((fileId: string, content: string) => {
    setCodeFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, content } : f))
    );
  }, []);

  const createCodeFile = useCallback(
    (path: string, language: string, content: string): CodeWorkspaceFile => {
      const file: CodeWorkspaceFile = {
        id: makeId('file'),
        path: path.trim() || 'untitled.ts',
        language,
        content,
        originalContent: content,
      };
      setCodeFiles((prev) => [...prev, file]);
      return file;
    },
    []
  );

  const resetCodeFileToOriginal = useCallback((fileId: string) => {
    setCodeFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, content: f.originalContent } : f))
    );
  }, []);

  const updateSettings = useCallback((updater: (prev: NoolanSettings) => NoolanSettings) => {
    setSettings((prev) => updater(prev));
  }, []);

  const clearAllHistory = useCallback(() => {
    setChats([]);
    setSharedChats(INITIAL_SHARED_CHATS);
  }, []);

  const exportAllDataJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        user,
        chats,
        projects,
        settings,
      },
      null,
      2
    );
  }, [user, chats, projects, settings]);

  const value: NoolanContextValue = {
    user,
    isAuthenticated,
    chats,
    projects,
    scheduledTasks,
    codeFiles,
    settings,
    sharedChats,
    artifacts,
    streamingChatId,
    robotState,
    setRobotState,
    pulseRobotSuccess,
    pulseRobotError,
    searchOpen,
    setSearchOpen,
    signInDemo,
    signOutDemo,
    updatePlanDemo,
    createChat,
    sendMessageToChat,
    stopStreaming,
    retryLastResponse,
    togglePinChat,
    renameChat,
    moveChatToProject,
    deleteChat,
    createShareLink,
    forkSharedChat,
    createProject,
    updateProject,
    addProjectFile,
    removeProjectFile,
    deleteProject,
    createScheduledTask,
    toggleScheduledTask,
    runScheduledTaskNow,
    deleteScheduledTask,
    updateCodeFile,
    createCodeFile,
    resetCodeFileToOriginal,
    updateSettings,
    clearAllHistory,
    exportAllDataJson,
  };

  return <NoolanContext.Provider value={value}>{children}</NoolanContext.Provider>;
};

export function useNoolan(): NoolanContextValue {
  const ctx = useContext(NoolanContext);
  if (!ctx) throw new Error('useNoolan must be used inside NoolanProvider');
  return ctx;
}
