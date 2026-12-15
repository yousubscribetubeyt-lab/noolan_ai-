export type RobotState =
  | 'idle'
  | 'typing'
  | 'thinking'
  | 'replying'
  | 'success'
  | 'error';

export type ReasoningMode = 'auto' | 'tutor' | 'analyst' | 'report' | 'agent';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  textContent?: string;
  dataBase64?: string;
  previewUrl?: string;
  file?: File;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  error?: string;
  reasoningMode?: ReasoningMode;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  pinned: boolean;
  projectId: string | null;
  reasoningMode: ReasoningMode;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectFile {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  content: string;
  addedAt: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  instructions: string;
  files: ProjectFile[];
  createdAt: number;
  updatedAt: number;
}

export interface ArtifactItem {
  id: string;
  title: string;
  language: string;
  code: string;
  chatId: string;
  chatTitle: string;
  createdAt: number;
}

export interface ScheduledTaskRun {
  id: string;
  ranAt: number;
  status: 'success' | 'error';
  summary: string;
  durationMs: number;
}

export interface ScheduledTask {
  id: string;
  name: string;
  prompt: string;
  cadence: string;
  enabled: boolean;
  lastRunAt: number | null;
  nextRunLabel: string;
  runs: ScheduledTaskRun[];
}

export interface CodeWorkspaceFile {
  id: string;
  path: string;
  language: string;
  content: string;
  originalContent: string;
}

export interface UserProfile {
  name: string;
  email: string;
  handle: string;
  authMethod: 'demo-email' | 'demo-google' | 'guest';
  plan: 'Free' | 'Pro' | 'Max' | 'Team';
}

export interface NoolanSettings {
  customInstructions: string;
  memoryNotes: string[];
  capabilities: {
    codePreview: boolean;
    voiceInput: boolean;
    autoExtractArtifacts: boolean;
    markdownTables: boolean;
  };
  appearance: {
    showDotGrid: boolean;
    compactMode: boolean;
    reducedMotion: boolean;
    robotInChat: boolean;
  };
  usage: {
    messagesSent: number;
    tokensEstimated: number;
    filesUploaded: number;
  };
}

export interface SharedChatSnapshot {
  id: string;
  title: string;
  sharedBy: string;
  createdAt: number;
  messages: ChatMessage[];
}
