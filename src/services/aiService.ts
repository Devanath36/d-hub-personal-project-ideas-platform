import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  AssistantContextSelection,
  ChatMessage,
  DbotChatSession,
  Idea,
  IdeaDraft,
  Project,
} from '../types';
import {
  PRIORITY_META,
  STATUS_META,
  clampProgress,
  formatDate,
  getFriendlyErrorMessage,
  getProjectPriority,
  getTimestampMs,
} from '../utils/validation';

export const DEFAULT_ASSISTANT_CONTEXT: AssistantContextSelection = {
  mode: 'workspace',
  projectId: '',
  ideaId: '',
  compareProjectIdA: '',
  compareProjectIdB: '',
  compareIdeaIdA: '',
  compareIdeaIdB: '',
};

const AI_CHAT_SESSIONS_STORAGE_PREFIX = 'dhub_ai_chat_sessions_v1_';
const DBOT_COMPARE_SESSIONS_STORAGE_PREFIX = 'dhub_dbot_compare_sessions_v1_';
const LEGACY_DBOT_SESSIONS_STORAGE_PREFIX = 'devtrack_dbot_sessions_v1_';
const MAX_STORED_SESSIONS = 25;

export interface ProjectComparisonSession {
  id: string;
  title: string;
  projectIds: string[];
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface AnimationGenerationItem {
  id: string;
  mode: 'text' | 'image';
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: '4s' | '6s' | '8s' | '10s';
  resolution: '360p' | '720p';
  videoUrl: string;
  mimeType: string;
  model: string;
  createdAt: number;
}

export interface AnimationCapabilities {
  configured: boolean;
  model: string;
  supportsTextToAnimation: boolean;
  supportsImageToAnimation: boolean;
  requiresPaidApiKey: boolean;
  supportedAspectRatios: Array<'16:9' | '9:16'>;
  supportedDurations: Array<'4s' | '6s' | '8s' | '10s'>;
  supportedResolutions: Array<'360p' | '720p'>;
}

function truncateSnippet(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function formatDetailedProjectForAI(
  project: Project,
  label = 'Project'
): string {
  const priority = PRIORITY_META[getProjectPriority(project)].label;
  const progress = clampProgress(project.progressPercentage);
  return [
    `${label}:`,
    `- ID: ${project.id}`,
    `- Title: ${project.title}`,
    `- Status: ${STATUS_META[project.status].label}`,
    `- Priority: ${priority}`,
    `- Progress: ${progress}%`,
    project.currentMilestone ? `- Current Milestone: ${project.currentMilestone}` : '',
    project.progressDescription
      ? `- Progress Notes: ${project.progressDescription}`
      : '',
    `- Created: ${formatDate(project.createdAt)}`,
    `- Description: ${project.description || 'Not specified'}`,
    `- Problem Statement / Objective: ${project.problemStatement || 'Not specified'}`,
    project.workingFlow ? `- Working Flow / Features: ${project.workingFlow}` : '',
    project.implementationMethodology
      ? `- Implementation Methodology: ${project.implementationMethodology}`
      : '',
    `- Technologies: ${
      project.technologies.length > 0
        ? project.technologies.join(', ')
        : 'Not specified'
    }`,
    project.startDate ? `- Start Date: ${project.startDate}` : '',
    project.expectedCompletionDate
      ? `- Expected Completion Date: ${project.expectedCompletionDate}`
      : '',
    project.actualCompletionDate
      ? `- Actual Completion Date: ${project.actualCompletionDate}`
      : '',
    project.githubUrl ? `- GitHub URL: ${project.githubUrl}` : '',
    project.deploymentUrl ? `- Deployment URL: ${project.deploymentUrl}` : '',
    project.driveUrl ? `- Google Drive URL: ${project.driveUrl}` : '',
    project.notes ? `- Additional Notes: ${project.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function formatFocusedIdea(idea: Idea, label = 'Selected Idea'): string {
  return [
    `${label}:`,
    `- ID: ${idea.id}`,
    `- Title: ${idea.title}`,
    `- Converted to Project: ${idea.isConverted ? 'Yes' : 'No'}`,
    `- Created: ${formatDate(idea.createdAt)}`,
    `- Description: ${idea.description}`,
    `- Problem Statement: ${idea.problemStatement}`,
    idea.workingFlow ? `- Proposed Working Flow: ${idea.workingFlow}` : '',
    idea.implementationMethodology
      ? `- Implementation Methodology: ${idea.implementationMethodology}`
      : '',
    idea.technologiesRequired.length > 0
      ? `- Technologies Required: ${idea.technologiesRequired.join(', ')}`
      : '',
    idea.notes ? `- Additional Notes: ${idea.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function composeMultiProjectComparisonContext(
  selectedProjects: Project[]
): string {
  if (selectedProjects.length === 0) return '';
  return selectedProjects
    .map((proj, index) =>
      formatDetailedProjectForAI(proj, `Project ${index + 1}: ${proj.title}`)
    )
    .join('\n\n')
    .slice(0, 23500);
}

export async function fetchMultiProjectComparisonContext(
  ownerId: string,
  projectIds: string[],
  cachedProjects: Project[]
): Promise<{ contextText: string; resolvedProjects: Project[] }> {
  let pool = cachedProjects;
  if (ownerId) {
    try {
      const snap = await getDocs(
        query(collection(db, 'projects'), where('ownerId', '==', ownerId))
      );
      pool = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Project, 'id'>),
      }));
    } catch {
      pool = cachedProjects;
    }
  }

  const idSet = new Set(projectIds);
  const resolvedProjects = projectIds
    .map((id) => pool.find((p) => p.id === id))
    .filter((p): p is Project => Boolean(p && idSet.has(p.id)));

  return {
    resolvedProjects,
    contextText: composeMultiProjectComparisonContext(resolvedProjects),
  };
}

export function composeWorkspaceContextSummary(
  selection: AssistantContextSelection,
  projects: Project[],
  ideas: Idea[]
): string {
  if (selection.mode === 'project' && selection.projectId) {
    const project = projects.find((p) => p.id === selection.projectId);
    if (project) {
      return formatDetailedProjectForAI(project);
    }
  }

  if (selection.mode === 'idea' && selection.ideaId) {
    const idea = ideas.find((i) => i.id === selection.ideaId);
    if (idea) {
      return formatFocusedIdea(idea);
    }
  }

  return '';
}

export async function buildContextSummary(
  ownerId: string,
  selection: AssistantContextSelection,
  cachedProjects: Project[],
  cachedIdeas: Idea[]
): Promise<string> {
  if (selection.mode === 'workspace') {
    return '';
  }

  if (ownerId) {
    try {
      const [projSnap, ideaSnap] = await Promise.all([
        getDocs(query(collection(db, 'projects'), where('ownerId', '==', ownerId))),
        getDocs(query(collection(db, 'ideas'), where('ownerId', '==', ownerId))),
      ]);
      const projects = projSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Project, 'id'>),
      }));
      const ideas = ideaSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Idea, 'id'>),
      }));
      return composeWorkspaceContextSummary(selection, projects, ideas);
    } catch (err) {
      throw new Error(
        `Failed to retrieve workspace data: ${getFriendlyErrorMessage(err)}`
      );
    }
  }

  return composeWorkspaceContextSummary(selection, cachedProjects, cachedIdeas);
}

export async function streamGeneralChatMessage(params: {
  message: string;
  history: ChatMessage[];
  contextSummary?: string;
  onDelta: (chunk: string) => void;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to D Hub to use AI Chat.');
  }

  const idToken = await user.getIdToken();
  const payloadBody = JSON.stringify({
    message: params.message,
    history: params.history
      .filter((m) => !m.error)
      .slice(-14)
      .map((m) => ({ role: m.role, text: m.text })),
    contextSummary: params.contextSummary ?? '',
  });

  let resp: Response;
  try {
    resp = await fetch('/api/assistant/chat-stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: payloadBody,
    });
  } catch {
    throw new Error(
      'Network error while connecting to AI Chat. Please check your connection and try again.'
    );
  }

  const contentType = resp.headers.get('content-type') || '';
  if (!resp.ok) {
    if (contentType.includes('application/json')) {
      const errJson = (await resp.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(
        errJson.error || `AI Chat request failed (HTTP ${resp.status}).`
      );
    }
    throw new Error(`AI Chat request failed (HTTP ${resp.status}).`);
  }

  if (!contentType.includes('text/event-stream') || !resp.body) {
    // Graceful non-streaming JSON fallback if proxy strips SSE
    return sendAssistantMessage({
      message: params.message,
      history: params.history,
      contextSummary: params.contextSummary ?? '',
    });
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const dataLines = rawEvent
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim());
      if (dataLines.length === 0) continue;

      const joined = dataLines.join('\n');
      try {
        const parsed = JSON.parse(joined) as {
          delta?: string;
          error?: string;
          done?: boolean;
        };
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (typeof parsed.delta === 'string' && parsed.delta.length > 0) {
          fullText += parsed.delta;
          params.onDelta(parsed.delta);
        }
      } catch (err) {
        if (err instanceof Error && !joined.startsWith('{')) {
          continue;
        }
        if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
          throw err;
        }
      }
    }
  }

  const trimmed = fullText.trim();
  if (!trimmed) {
    throw new Error(
      'AI Chat returned an empty response. Please try rephrasing or retrying.'
    );
  }
  return trimmed;
}

export async function sendAssistantMessage(params: {
  message: string;
  history: ChatMessage[];
  contextSummary: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to chat with AI Chat.');
  }

  const idToken = await user.getIdToken();

  let resp: Response;
  try {
    resp = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        message: params.message,
        history: params.history
          .filter((m) => !m.error)
          .slice(-14)
          .map((m) => ({ role: m.role, text: m.text })),
        contextSummary: params.contextSummary,
      }),
    });
  } catch {
    throw new Error(
      'Network error while connecting to AI Chat. Please check your connection and try again.'
    );
  }

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Backend returned an unexpected non-JSON response (HTTP ${resp.status}).`
    );
  }

  const data = (await resp.json()) as { reply?: unknown; error?: unknown };
  if (!resp.ok) {
    throw new Error(
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `AI Chat request failed (HTTP ${resp.status}).`
    );
  }

  const replyText = typeof data.reply === 'string' ? data.reply.trim() : '';
  if (!replyText) {
    throw new Error(
      'AI Chat received an empty response. Please try rephrasing or retrying.'
    );
  }

  return replyText;
}

export async function sendProjectComparisonMessage(params: {
  message: string;
  history: ChatMessage[];
  projectsContext: string;
  projectCount: number;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to D Hub to use D Bot Project Comparison.');
  }

  const idToken = await user.getIdToken();
  let resp: Response;
  try {
    resp = await fetch('/api/assistant/compare-projects', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        message: params.message,
        history: params.history
          .filter((m) => !m.error)
          .slice(-12)
          .map((m) => ({ role: m.role, text: m.text })),
        projectsContext: params.projectsContext,
        projectCount: params.projectCount,
      }),
    });
  } catch {
    throw new Error(
      'Network error while reaching D Bot Project Comparison. Please try again.'
    );
  }

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `D Bot comparison backend returned an unexpected response (HTTP ${resp.status}).`
    );
  }

  const data = (await resp.json()) as { reply?: unknown; error?: unknown };
  if (!resp.ok) {
    throw new Error(
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Comparison request failed (HTTP ${resp.status}).`
    );
  }

  const replyText = typeof data.reply === 'string' ? data.reply.trim() : '';
  if (!replyText) {
    throw new Error('D Bot comparison returned an empty response. Please try again.');
  }
  return replyText;
}

export async function fetchAnimationCapabilities(): Promise<AnimationCapabilities> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to check animation capabilities.');
  }
  const idToken = await user.getIdToken();
  const resp = await fetch('/api/assistant/animation-capabilities', {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!resp.ok) {
    throw new Error(`Unable to inspect animation API status (HTTP ${resp.status}).`);
  }
  return (await resp.json()) as AnimationCapabilities;
}

export async function generateAnimationVideo(params: {
  mode: 'text' | 'image';
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
  aspectRatio: '16:9' | '9:16';
  duration: '4s' | '6s' | '8s' | '10s';
  resolution: '360p' | '720p';
}): Promise<AnimationGenerationItem> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use AI Animation Studio.');
  }
  const idToken = await user.getIdToken();

  let resp: Response;
  try {
    resp = await fetch('/api/assistant/animate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    });
  } catch {
    throw new Error(
      'Network error while connecting to AI Animation Studio. Please try again.'
    );
  }

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Animation backend returned an unexpected response (HTTP ${resp.status}).`
    );
  }

  const data = (await resp.json()) as {
    videoDataUrl?: string;
    videoUri?: string;
    mimeType?: string;
    model?: string;
    error?: string;
  };

  if (!resp.ok) {
    throw new Error(
      data.error?.trim() || `Animation generation failed (HTTP ${resp.status}).`
    );
  }

  const videoUrl = data.videoDataUrl || data.videoUri || '';
  if (!videoUrl) {
    throw new Error('No animation video output was returned by the server.');
  }

  return {
    id: `anim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode: params.mode,
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    duration: params.duration,
    resolution: params.resolution,
    videoUrl,
    mimeType: data.mimeType || 'video/mp4',
    model: data.model || 'gemini-omni-1.2-flash',
    createdAt: Date.now(),
  };
}

export async function extractDevelopedIdea(params: {
  history: ChatMessage[];
  targetMessageText?: string;
}): Promise<IdeaDraft> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to prepare an idea draft.');
  }

  const idToken = await user.getIdToken();
  let resp: Response;
  try {
    resp = await fetch('/api/assistant/extract-idea', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        history: params.history
          .filter((m) => !m.error)
          .slice(-16)
          .map((m) => ({ role: m.role, text: m.text })),
        targetMessageText: params.targetMessageText ?? '',
      }),
    });
  } catch {
    throw new Error(
      'Network error while preparing your idea draft. Please try again.'
    );
  }

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Unexpected non-JSON response while preparing idea draft (HTTP ${resp.status}).`
    );
  }

  const data = (await resp.json()) as { draft?: IdeaDraft; error?: unknown };
  if (!resp.ok || !data.draft) {
    throw new Error(
      typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : 'Unable to prepare structured idea fields from this conversation.'
    );
  }

  return data.draft;
}

export function normalizeIdeaTitleKey(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function findDuplicateIdeaByTitle(
  title: string,
  ideas: Idea[]
): Idea | null {
  const key = normalizeIdeaTitleKey(title);
  if (!key) return null;
  return (
    ideas.find((idea) => normalizeIdeaTitleKey(idea.title) === key) ?? null
  );
}

// --- General AI Chat Session Helpers (isolated key) ---
export function createNewDbotSession(
  contextSelection: AssistantContextSelection = { ...DEFAULT_ASSISTANT_CONTEXT }
): DbotChatSession {
  const now = Date.now();
  return {
    id: `chat-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    messages: [],
    contextSelection: { ...contextSelection },
    createdAt: now,
    updatedAt: now,
  };
}

export function deriveDbotSessionTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user' && m.text.trim());
  if (!firstUser) return 'New Chat';
  return truncateSnippet(firstUser.text, 48);
}

export function loadDbotSessions(uid: string): DbotChatSession[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw =
      window.localStorage.getItem(`${AI_CHAT_SESSIONS_STORAGE_PREFIX}${uid}`) ||
      window.localStorage.getItem(`${LEGACY_DBOT_SESSIONS_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is DbotChatSession =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as DbotChatSession).id === 'string' &&
          Array.isArray((item as DbotChatSession).messages)
      )
      .slice(0, MAX_STORED_SESSIONS)
      .map((item) => ({
        ...item,
        contextSelection: {
          ...DEFAULT_ASSISTANT_CONTEXT,
          ...(item.contextSelection ?? {}),
        },
      }));
  } catch {
    return [];
  }
}

export function saveDbotSessions(
  uid: string,
  sessions: DbotChatSession[]
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const trimmed = sessions
      .filter((s) => s.messages.length > 0)
      .slice(0, MAX_STORED_SESSIONS);
    window.localStorage.setItem(
      `${AI_CHAT_SESSIONS_STORAGE_PREFIX}${uid}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // ignore localStorage quota errors
  }
}

// --- D Bot Project Comparison Session Helpers (isolated key) ---
export function createNewComparisonSession(
  projectIds: string[] = []
): ProjectComparisonSession {
  const now = Date.now();
  return {
    id: `cmp-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Comparison',
    projectIds: [...projectIds],
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function deriveComparisonSessionTitle(
  selectedProjects: Project[],
  messages: ChatMessage[]
): string {
  if (selectedProjects.length >= 2) {
    const names = selectedProjects.slice(0, 3).map((p) => truncateSnippet(p.title, 20));
    return truncateSnippet(
      `${names.join(' vs ')}${selectedProjects.length > 3 ? ` +${selectedProjects.length - 3}` : ''}`,
      54
    );
  }
  return deriveDbotSessionTitle(messages);
}

export function loadComparisonSessions(uid: string): ProjectComparisonSession[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(
      `${DBOT_COMPARE_SESSIONS_STORAGE_PREFIX}${uid}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ProjectComparisonSession =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as ProjectComparisonSession).id === 'string' &&
          Array.isArray((item as ProjectComparisonSession).messages)
      )
      .slice(0, MAX_STORED_SESSIONS)
      .map((item) => ({
        ...item,
        projectIds: Array.isArray(item.projectIds) ? item.projectIds : [],
      }));
  } catch {
    return [];
  }
}

export function saveComparisonSessions(
  uid: string,
  sessions: ProjectComparisonSession[]
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const trimmed = sessions
      .filter((s) => s.messages.length > 0)
      .slice(0, MAX_STORED_SESSIONS);
    window.localStorage.setItem(
      `${DBOT_COMPARE_SESSIONS_STORAGE_PREFIX}${uid}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // ignore localStorage quota errors
  }
}
