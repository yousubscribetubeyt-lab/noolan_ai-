import type {
  ChatSession,
  CodeWorkspaceFile,
  NoolanSettings,
  Project,
  ScheduledTask,
  SharedChatSnapshot,
  UserProfile,
} from '../types/noolan';

const now = Date.now();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export const DEFAULT_USER: UserProfile = {
  name: 'Alex Mercer',
  email: 'alex.mercer@noolan.dev',
  handle: '@amercer',
  authMethod: 'guest',
  plan: 'Pro',
};

export const DEFAULT_SETTINGS: NoolanSettings = {
  customInstructions:
    'Prefer TypeScript examples with strict types, concise explanations, and production-ready error handling.',
  memoryNotes: [
    'Primary stack: React 19, TypeScript, Node.js Express, and Three.js',
    'Prefers clean modular files and dark developer terminal UIs',
  ],
  capabilities: {
    codePreview: true,
    voiceInput: true,
    autoExtractArtifacts: true,
    markdownTables: true,
  },
  appearance: {
    showDotGrid: true,
    compactMode: false,
    reducedMotion: false,
    robotInChat: true,
  },
  usage: {
    messagesSent: 18,
    tokensEstimated: 14820,
    filesUploaded: 3,
  },
};

export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'proj-gateway',
    name: 'Edge API Gateway',
    description: 'Rate-limited Express proxy with SSE streaming and structured telemetry.',
    instructions:
      'Focus on low-latency Node.js middleware patterns, zero-copy streaming, and strict input validation.',
    files: [
      {
        id: 'pf-1',
        name: 'rate-limiter.ts',
        size: 612,
        mimeType: 'text/typescript',
        addedAt: now - 3 * DAY,
        content: `export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export function createTokenBucket(config: RateLimitConfig) {
  const buckets = new Map<string, { tokens: number; updatedAt: number }>();
  return (key: string): boolean => {
    const t = Date.now();
    const entry = buckets.get(key) ?? { tokens: config.maxRequests, updatedAt: t };
    const refill = ((t - entry.updatedAt) / config.windowMs) * config.maxRequests;
    const tokens = Math.min(config.maxRequests, entry.tokens + refill);
    if (tokens < 1) return false;
    buckets.set(key, { tokens: tokens - 1, updatedAt: t });
    return true;
  };
}`,
      },
    ],
    createdAt: now - 5 * DAY,
    updatedAt: now - DAY,
  },
  {
    id: 'proj-shaders',
    name: 'Three.js Visualizer',
    description: 'Procedural WebGL shaders, studio lighting rigs, and spring kinematics.',
    instructions:
      'Use Three.js PBR materials, exponential damping via THREE.MathUtils.damp, and zero per-frame allocations.',
    files: [
      {
        id: 'pf-2',
        name: 'damping-rig.ts',
        size: 380,
        mimeType: 'text/typescript',
        addedAt: now - 2 * DAY,
        content: `import * as THREE from 'three';

export function smoothFollow(
  object: THREE.Object3D,
  targetX: number,
  targetY: number,
  dt: number
) {
  object.rotation.y = THREE.MathUtils.damp(object.rotation.y, targetX, 8, dt);
  object.rotation.x = THREE.MathUtils.damp(object.rotation.x, targetY, 8, dt);
}`,
      },
    ],
    createdAt: now - 4 * DAY,
    updatedAt: now - 2 * DAY,
  },
];

export const INITIAL_CHATS: ChatSession[] = [
  {
    id: 'chat-sse-stream',
    title: 'Build SSE streaming proxy in Express',
    pinned: true,
    projectId: 'proj-gateway',
    reasoningMode: 'auto',
    createdAt: now - 4 * HOUR,
    updatedAt: now - 3 * HOUR,
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Show me a clean Server-Sent Events (SSE) handler in Express that aborts cleanly when the client disconnects.',
        createdAt: now - 4 * HOUR,
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: `Here is a minimal, production-safe SSE handler in Express with disconnect cleanup:

\`\`\`typescript
import type { Request, Response } from 'express';

export async function streamHandler(req: Request, res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let aborted = false;
  req.on('close', () => {
    aborted = true;
  });

  const chunks = ['Initializing pipeline...', 'Streaming payload...', 'Done.'];
  for (const text of chunks) {
    if (aborted) break;
    res.write(\`data: \${JSON.stringify({ text })}\\n\\n\`);
    await new Promise((r) => setTimeout(r, 250));
  }

  if (!aborted) {
    res.write(\`data: \${JSON.stringify({ done: true })}\\n\\n\`);
    res.end();
  }
}
\`\`\`

Notice how \`req.on('close', ...)\` prevents unnecessary work once the browser cancels the \`AbortController\`.`,
        createdAt: now - 3.9 * HOUR,
        reasoningMode: 'auto',
      },
    ],
  },
  {
    id: 'chat-html-preview',
    title: 'Interactive status dashboard card (HTML)',
    pinned: false,
    projectId: null,
    reasoningMode: 'tutor',
    createdAt: now - 1 * DAY - 2 * HOUR,
    updatedAt: now - 1 * DAY,
    messages: [
      {
        id: 'msg-3',
        role: 'user',
        content: 'Generate a compact dark terminal system card in HTML I can preview directly.',
        createdAt: now - 1 * DAY - 2 * HOUR,
      },
      {
        id: 'msg-4',
        role: 'assistant',
        content: `You can preview this standalone HTML terminal widget right in the side panel:

\`\`\`html
<!doctype html>
<html>
  <body style="margin:0;background:#0A0E14;color:#E5E7EB;font-family:monospace;padding:24px;">
    <div style="border:1px solid #1F2937;background:#111821;border-radius:4px;padding:20px;max-width:420px;">
      <div style="color:#00FF9C;font-weight:700;margin-bottom:8px;">&gt; noolan_node_01</div>
      <p style="color:#9CA3AF;font-size:13px;line-height:1.5;margin:0 0 16px;">
        Streaming worker pool ready for CyberAI requests.
      </p>
      <div style="display:flex;gap:12px;font-size:12px;">
        <span style="border:1px solid #1F2937;padding:6px 10px;border-radius:4px;color:#38BDF8;">SSE: Active</span>
        <span style="border:1px solid #1F2937;padding:6px 10px;border-radius:4px;color:#00FF9C;">Buffer: Clean</span>
      </div>
    </div>
  </body>
</html>
\`\`\`

Open the **Preview** tab in the side panel to inspect the rendered output.`,
        createdAt: now - 1 * DAY - 1.9 * HOUR,
        reasoningMode: 'tutor',
      },
    ],
  },
  {
    id: 'chat-three-ring',
    title: 'Three.js emissive ring shader tuning',
    pinned: true,
    projectId: 'proj-shaders',
    reasoningMode: 'analyst',
    createdAt: now - 2 * DAY,
    updatedAt: now - 2 * DAY + HOUR,
    messages: [
      {
        id: 'msg-5',
        role: 'user',
        content: 'What roughness and metalness pair best for a brushed dark aluminum robot chassis in Three.js?',
        createdAt: now - 2 * DAY,
      },
      {
        id: 'msg-6',
        role: 'assistant',
        content: `For dark brushed aluminum under a \`RoomEnvironment\` PMREM reflection map:

| Part | Metalness | Roughness | Notes |
| --- | --- | --- | --- |
| Primary Chassis | \`0.78\` | \`0.24\` | Clean specular highlights without looking chrome |
| Recessed Trim | \`0.62\` | \`0.48\` | Matte contrast separation (>= 0.24 roughness delta) |
| Visor Glass | \`0.12\` | \`0.08\` | Pair with \`clearcoat: 1.0\` on \`MeshPhysicalMaterial\` |

Varying roughness by at least \`0.25\` across adjacent parts makes procedural shapes read clearly under studio lights.`,
        createdAt: now - 2 * DAY + 10 * 60 * 1000,
        reasoningMode: 'analyst',
      },
    ],
  },
];

export const INITIAL_SCHEDULED_TASKS: ScheduledTask[] = [
  {
    id: 'task-dep-audit',
    name: 'Weekly Dependency Audit',
    prompt: 'Scan package.json dependencies for outdated major releases and summarize breaking migration notes.',
    cadence: 'Every Monday · 09:00 UTC',
    enabled: true,
    lastRunAt: now - 2 * DAY,
    nextRunLabel: 'Mon 09:00 UTC',
    runs: [
      {
        id: 'run-1',
        ranAt: now - 2 * DAY,
        status: 'success',
        summary: 'All 12 runtime packages verified; 0 critical advisories.',
        durationMs: 1420,
      },
      {
        id: 'run-2',
        ranAt: now - 9 * DAY,
        status: 'success',
        summary: 'Flagged a minor dependency update.',
        durationMs: 1680,
      },
    ],
  },
  {
    id: 'task-changelog',
    name: 'Release Changelog Digest',
    prompt: 'Summarize merged pull requests into user-facing release notes grouped by Features and Fixes.',
    cadence: 'Every Friday · 17:00 UTC',
    enabled: true,
    lastRunAt: now - 4 * DAY,
    nextRunLabel: 'Fri 17:00 UTC',
    runs: [
      {
        id: 'run-3',
        ranAt: now - 4 * DAY,
        status: 'success',
        summary: 'Compiled 14 commits into v1.4.0 changelog draft.',
        durationMs: 1940,
      },
    ],
  },
  {
    id: 'task-latency',
    name: 'Prompt Benchmark Suite',
    prompt: 'Evaluate response formatting consistency across 5 TypeScript refactoring prompts.',
    cadence: 'Daily · 02:00 UTC',
    enabled: false,
    lastRunAt: now - 6 * DAY,
    nextRunLabel: 'Paused',
    runs: [
      {
        id: 'run-4',
        ranAt: now - 6 * DAY,
        status: 'error',
        summary: 'Skipped: sandbox worker paused by user schedule.',
        durationMs: 310,
      },
    ],
  },
];

const SERVER_SAMPLE = `import express from 'express';\n\nconst app = express();\napp.use(express.json());\n\nconst BACKEND = process.env.CYBERAI_URL ?? 'http://127.0.0.1:8000';\n\napp.post('/api/chat', async (req, res) => {\n  const { prompt } = req.body;\n  const r = await fetch(BACKEND + '/chat', {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ mode: 'auto', messages: [{ role: 'user', content: prompt }] }),\n  });\n  res.send(await r.text());\n});\n\napp.listen(3000);`;

const AGENT_SAMPLE = `export interface AgentSkill {
  id: string;
  name: string;
  systemPrompt: string;
}

export function buildAgentContext(skills: AgentSkill[], input: string): string {
  const active = skills.map((s) => \`[\${s.name}]: \${s.systemPrompt}\`).join('\\n');
  return \`\${active}\\n\\nUser task: \${input}\`;
}`;

const SCHEMA_SAMPLE = `CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_conversations_user ON conversations(user_id, created_at DESC);`;

export const INITIAL_CODE_FILES: CodeWorkspaceFile[] = [
  {
    id: 'file-server',
    path: 'src/api/stream.ts',
    language: 'typescript',
    content: SERVER_SAMPLE,
    originalContent: SERVER_SAMPLE,
  },
  {
    id: 'file-agent',
    path: 'src/core/agent.ts',
    language: 'typescript',
    content: AGENT_SAMPLE,
    originalContent: AGENT_SAMPLE,
  },
  {
    id: 'file-schema',
    path: 'db/schema.sql',
    language: 'sql',
    content: SCHEMA_SAMPLE,
    originalContent: SCHEMA_SAMPLE,
  },
];

export const INITIAL_SHARED_CHATS: Record<string, SharedChatSnapshot> = {
  'demo-sse-guide': {
    id: 'demo-sse-guide',
    title: 'Build SSE streaming proxy in Express',
    sharedBy: '@amercer',
    createdAt: now - 3 * HOUR,
    messages: INITIAL_CHATS[0].messages,
  },
};

export const EXPLORE_PLUGINS = [
  {
    id: 'plug-code-exec',
    name: 'TypeScript Sandbox',
    category: 'Plugin',
    description: 'Type-checks and validates generated TypeScript snippets inside the Code Workspace.',
    badge: 'demo',
    prompt: 'Write a strongly typed Result<T, E> utility in TypeScript with map and flatMap helpers.',
  },
  {
    id: 'plug-svg-render',
    name: 'Live HTML & SVG Preview',
    category: 'Plugin',
    description: 'Automatically renders HTML, CSS, and SVG code blocks in the Chat side preview panel.',
    badge: 'built-in',
    prompt: 'Create a sleek dark terminal SVG architecture diagram showing Browser -> Express -> CyberAI backend -> Ollama.',
  },
  {
    id: 'plug-sql-lint',
    name: 'PostgreSQL Query Tuner',
    category: 'Plugin',
    description: 'Analyzes indexing strategies, composite keys, and EXPLAIN ANALYZE plans.',
    badge: 'demo',
    prompt: 'Optimize a slow PostgreSQL query filtering orders by status and created_at over 10M rows.',
  },
];

export const EXPLORE_CONNECTORS = [
  {
    id: 'conn-github',
    name: 'GitHub Repositories',
    category: 'Connector',
    description: 'Read pull request diffs, issues, and repository trees directly into chat context.',
    status: 'demo',
    prompt: 'Draft a thorough pull request review checklist for a Node.js + React TypeScript repository.',
  },
  {
    id: 'conn-linear',
    name: 'Linear Issue Sync',
    category: 'Connector',
    description: 'Convert architecture discussions into structured engineering tickets and acceptance criteria.',
    status: 'demo',
    prompt: 'Break down implementing WebGL fallback detection into 4 crisp engineering tickets.',
  },
  {
    id: 'conn-postgres',
    name: 'Read-Only Postgres Inspector',
    category: 'Connector',
    description: 'Inspect table schemas and foreign keys safely without mutating production data.',
    status: 'demo',
    prompt: 'Design a normalized multi-tenant workspace schema with row-level ownership.',
  },
  {
    id: 'conn-slack',
    name: 'Engineering Slack Digest',
    category: 'Connector',
    description: 'Post incident summaries and scheduled release digests to engineering channels.',
    status: 'demo',
    prompt: 'Write a concise post-incident summary template with timeline, root cause, and action items.',
  },
];

export const EXPLORE_SKILLS = [
  {
    id: 'skill-architect',
    name: 'System Architect',
    category: 'Skill',
    description: 'Designs fault-tolerant distributed APIs, queues, and clean module boundaries.',
    prompt: 'Act as a System Architect. Design an SSE streaming AI gateway with rate limiting and graceful backpressure.',
  },
  {
    id: 'skill-threejs',
    name: 'Three.js Graphics Engineer',
    category: 'Skill',
    description: 'Crafts procedural geometries, PBR lighting rigs, and 60fps spring animations.',
    prompt: 'Write a Three.js procedural floating orb shader using MeshStandardMaterial and smooth damping.',
  },
  {
    id: 'skill-security',
    name: 'Security Reviewer',
    category: 'Skill',
    description: 'Audits Express routes, validation boundaries, XSS sinks, and auth checks.',
    prompt: 'Review an Express SSE route for input validation, payload limits, and abort handling.',
  },
  {
    id: 'skill-refactor',
    name: 'Code Refactorer',
    category: 'Skill',
    description: 'Simplifies complex React hooks and eliminates redundant renders.',
    prompt: 'Refactor a React component that re-renders on mousemove to use requestAnimationFrame and refs instead.',
  },
];
