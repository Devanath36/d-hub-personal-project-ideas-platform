import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_MODEL = 'gemini-4-hydrogen';
// Keep SMS Multi-Factor Authentication disabled until full end-to-end flow is enabled and tested
const SMS_MFA_ENABLED = false;

interface FirebaseClientConfig {
  projectId: string;
  apiKey?: string;
}

function loadFirebaseClientConfig(): FirebaseClientConfig {
  try {
    const raw = fs.readFileSync(
      path.resolve(__dirname, 'firebase-applet-config.json'),
      'utf8'
    );
    const parsed = JSON.parse(raw) as FirebaseClientConfig;
    return {
      projectId: parsed.projectId || '',
      apiKey: parsed.apiKey || '',
    };
  } catch {
    return { projectId: '', apiKey: '' };
  }
}

const FIREBASE_CLIENT_CONFIG = loadFirebaseClientConfig();
const FIREBASE_PROJECT_ID = FIREBASE_CLIENT_CONFIG.projectId;
const FIREBASE_WEB_API_KEY = FIREBASE_CLIENT_CONFIG.apiKey || '';
const DEFAULT_PRIMARY_EMAIL = 'devanathdevanath36@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }

  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSeconds * 1000;
  return cachedCerts;
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

type AccountRole = 'admin' | 'demo' | 'member';

interface AccountPermissions {
  role: AccountRole;
  isAdmin: boolean;
  isDemo: boolean;
  canManageProjects: boolean;
  canManageIdeas: boolean;
  canManageWorkflowBoard: boolean;
  canUseAssistant: boolean;
  canManageAppSettings: boolean;
  canManageAccountSettings: boolean;
}

function getPrimaryAdminEmail(): string {
  const configured = process.env.DHUB_PRIMARY_EMAIL?.trim().toLowerCase();
  if (configured && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configured)) {
    return configured;
  }
  return DEFAULT_PRIMARY_EMAIL;
}

function getDemoAccountEmail(): string {
  const configured = process.env.DHUB_DEMO_EMAIL?.trim().toLowerCase();
  if (configured && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configured)) {
    return configured;
  }
  const mapLookup = resolveConfiguredUserId('deva@demoacc');
  return mapLookup || '';
}

function getAccountPermissions(email?: string): AccountPermissions {
  const normalized = (email || '').trim().toLowerCase();
  const primaryEmail = getPrimaryAdminEmail();
  const demoEmail = getDemoAccountEmail();

  if (normalized && normalized === primaryEmail) {
    return {
      role: 'admin',
      isAdmin: true,
      isDemo: false,
      canManageProjects: true,
      canManageIdeas: true,
      canManageWorkflowBoard: true,
      canUseAssistant: true,
      canManageAppSettings: true,
      canManageAccountSettings: true,
    };
  }

  if (normalized && demoEmail && normalized === demoEmail) {
    return {
      role: 'demo',
      isAdmin: false,
      isDemo: true,
      canManageProjects: true,
      canManageIdeas: true,
      canManageWorkflowBoard: true,
      canUseAssistant: true,
      canManageAppSettings: false,
      canManageAccountSettings: false,
    };
  }

  return {
    role: 'member',
    isAdmin: false,
    isDemo: false,
    canManageProjects: true,
    canManageIdeas: true,
    canManageWorkflowBoard: true,
    canUseAssistant: true,
    canManageAppSettings: false,
    canManageAccountSettings: true,
  };
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  permissions: AccountPermissions;
}

async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project configuration is missing on server.');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm.');
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Authentication certificate not found.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(sigB64);
  const validSig = verifier.verify(certPem, signature);
  if (!validSig) {
    throw new Error('Invalid authentication token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Authentication session expired. Please refresh or sign in again.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Invalid authentication token timestamp.');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch.');
  }
  if (
    payload.iss !==
    `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`
  ) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing user subject in token.');
  }
  if (payload.email_verified !== true) {
    throw new Error('Verified account email is required.');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    permissions: getAccountPermissions(payload.email),
  };
}

interface AuthedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser;
}

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to D Hub to continue.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    req.firebaseUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    res.status(401).json({
      error:
        err instanceof Error
          ? err.message
          : 'Invalid or expired authentication token.',
    });
  }
}

function requirePrimaryAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.firebaseUser?.permissions.isAdmin) {
    res.status(403).json({
      error:
        'Administrator privileges required. Demo and standard accounts cannot access primary workspace settings.',
    });
    return;
  }
  next();
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  contextSummary?: unknown;
}

class AssistantApiError extends Error {
  status: number;
  retryable: boolean;

  constructor(status: number, message: string, retryable = false) {
    super(message);
    this.name = 'AssistantApiError';
    this.status = status;
    this.retryable = retryable;
  }
}

const GENERAL_CHAT_SYSTEM_INSTRUCTION = `You are D Hub AI Chat, a versatile ChatGPT-style personal assistant built into D Hub.

How to behave:
- Converse naturally, clearly, and accurately on any topic: general knowledge, programming, debugging, software architecture, writing, learning concepts, math, productivity, and brainstorming.
- Use clean Markdown formatting (headings, code blocks with language tags, concise bullet lists) where helpful.
- When a user brainstorms a software/project concept and asks to refine it, help structure the Title, Description, Problem Statement, Working Flow, Implementation Methodology, and Technologies Required, and let them know they can click "Save as New Idea" below your message to save it into D Hub Ideas.
- Do NOT force project comparisons or pull in unrelated project data unless the user explicitly asks about something in provided context.
- Never invent saved records or pretend actions succeeded when they have not been saved.`;

const PROJECT_COMPARISON_SYSTEM_INSTRUCTION = `You are D Bot – Project Comparison, a dedicated architectural and project-planning comparison assistant inside D Hub.

Your sole mission:
- Compare two or more saved projects supplied inside [Selected Projects Data].
- Compare them thoroughly across:
  1. Executive Summary & Overall Recommendation
  2. Structured Comparison Table (Markdown table covering Status, Priority, Progress %, Objectives, Core Tech Stack, Target Completion Date)
  3. Objectives & Problem Statements
  4. Features & Scope Differences
  5. Technology Stack Analysis
  6. Strengths & Weaknesses of each project
  7. Key Differences & Next-Step Planning Advice

Strict Grounding Rules:
- Rely strictly on the facts inside [Selected Projects Data] for statuses, progress percentages, technologies, descriptions, flows, methodologies, deadlines, and links.
- NEVER invent missing technologies, dates, links, or project metrics. If a field is empty or not recorded for a project, explicitly state "Not specified" so comparisons stay accurate and trustworthy.`;

const SYSTEM_INSTRUCTION = GENERAL_CHAT_SYSTEM_INSTRUCTION;

function extractGeminiText(response: GenerateContentResponse): string {
  const promptBlockReason = response.promptFeedback?.blockReason;
  if (promptBlockReason) {
    const detail = response.promptFeedback?.blockReasonMessage
      ? ` (${response.promptFeedback.blockReasonMessage})`
      : '';
    throw new AssistantApiError(
      422,
      `Your prompt could not be processed by Gemini safety filters (${promptBlockReason})${detail}. Please rephrase your question.`,
      false
    );
  }

  const candidates = Array.isArray(response.candidates)
    ? response.candidates
    : [];

  // 1. Prefer SDK .text getter if populated
  let primaryText = '';
  try {
    if (typeof response.text === 'string') {
      primaryText = response.text.trim();
    }
  } catch (err) {
    console.warn('[DevTrack AI] response.text getter threw:', err);
  }
  if (primaryText) {
    return primaryText;
  }

  // 2. Fallback: explicitly inspect candidate content parts (including multi-part responses)
  const collectedParts: string[] = [];
  for (const candidate of candidates) {
    const parts = candidate.content?.parts ?? [];
    for (const part of parts) {
      if (
        typeof part.text === 'string' &&
        part.text.trim().length > 0 &&
        part.thought !== true
      ) {
        collectedParts.push(part.text.trim());
      }
    }
    if (collectedParts.length > 0) {
      return collectedParts.join('\n\n');
    }
  }

  // 3. No usable text found — build accurate diagnostic error
  if (candidates.length === 0) {
    console.warn('[DevTrack AI] Gemini returned 0 candidates.', {
      model: GEMINI_MODEL,
      promptFeedback: response.promptFeedback ?? null,
      usageMetadata: response.usageMetadata ?? null,
    });
    throw new AssistantApiError(
      502,
      'Gemini returned no candidate responses for this request. Please try rephrasing or retrying.',
      true
    );
  }

  const firstCandidate = candidates[0];
  const finishReason = firstCandidate.finishReason
    ? String(firstCandidate.finishReason)
    : 'UNKNOWN';

  console.warn('[DevTrack AI] Gemini returned empty content parts.', {
    model: GEMINI_MODEL,
    candidatesCount: candidates.length,
    finishReason,
    partCount: firstCandidate.content?.parts?.length ?? 0,
    usageMetadata: response.usageMetadata ?? null,
  });

  if (
    finishReason === 'SAFETY' ||
    finishReason === 'RECITATION' ||
    finishReason === 'BLOCKLIST' ||
    finishReason === 'PROHIBITED_CONTENT' ||
    finishReason === 'SPII'
  ) {
    throw new AssistantApiError(
      422,
      `Gemini blocked generating a response (${finishReason}). Please adjust your question.`,
      false
    );
  }

  if (finishReason === 'MAX_TOKENS') {
    throw new AssistantApiError(
      502,
      'Gemini reached its token limit before producing visible text. Please ask a shorter or more specific question.',
      true
    );
  }

  throw new AssistantApiError(
    502,
    `Gemini returned an empty response (finish reason: ${finishReason}). Please try again.`,
    true
  );
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof AssistantApiError) {
    return { status: err.status, message: err.message };
  }

  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key')
  ) {
    return {
      status: 503,
      message:
        'Invalid Gemini API key. Please check GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 503,
      message:
        'Gemini API permission denied. Please verify your GEMINI_API_KEY permissions in Settings > Secrets.',
    };
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota')
  ) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached right now. Please wait a moment and try again, or check your quota in Settings > Secrets.',
    };
  }
  if (
    lower.includes('not_found') ||
    lower.includes('404') ||
    lower.includes('is not found') ||
    lower.includes('not supported for generatecontent')
  ) {
    return {
      status: 502,
      message: `The configured Gemini model (${GEMINI_MODEL}) was not found or is unsupported for this API key.`,
    };
  }
  if (
    lower.includes('fetch failed') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('network') ||
    lower.includes('socket hang up')
  ) {
    return {
      status: 502,
      message:
        'Network failure while reaching the Gemini API. Please check connectivity and try again.',
    };
  }

  return {
    status: 502,
    message: 'Unable to get a response from Dbot right now. Please try again.',
  };
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  options?: {
    systemInstruction?: string;
    thinkingLevel?: ThinkingLevel;
  }
): Promise<string> {
  const maxAttempts = 2;
  let lastError: unknown;
  const systemInstruction = options?.systemInstruction ?? SYSTEM_INSTRUCTION;
  const thinkingLevel = options?.thinkingLevel ?? ThinkingLevel.LOW;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
        },
      });
      return extractGeminiText(response);
    } catch (err) {
      lastError = err;
      if (err instanceof AssistantApiError && !err.retryable) {
        throw err;
      }
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isNonRetryableClientErr =
        msg.includes('api_key_invalid') ||
        msg.includes('permission_denied') ||
        msg.includes('api key not valid') ||
        msg.includes('400') ||
        msg.includes('403') ||
        msg.includes('404');
      if (isNonRetryableClientErr || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(
    apiKey && apiKey.trim().length > 0 && apiKey.trim() !== 'MY_GEMINI_API_KEY'
  );
}

function resolveConfiguredUserId(handle: string): string | null {
  const rawMap = process.env.DHUB_USER_ID_MAP;
  if (!rawMap || !rawMap.trim()) return null;

  try {
    const parsed = JSON.parse(rawMap) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const target = handle.trim().toLowerCase();
    for (const [key, value] of Object.entries(parsed)) {
      if (
        key.trim().toLowerCase() === target &&
        typeof value === 'string' &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
      ) {
        return value.trim().toLowerCase();
      }
    }
  } catch {
    console.warn('[D Hub Auth] Invalid JSON in DHUB_USER_ID_MAP.');
  }
  return null;
}

type ResolvedLoginAccount =
  | {
      resolved: true;
      email: string;
      accountType: AccountRole;
      username: string;
    }
  | {
      resolved: false;
      status: number;
      error: string;
    };

function resolveLoginUsernameOrEmail(rawIdentifier: string): ResolvedLoginAccount {
  const trimmed = rawIdentifier.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed || trimmed.length > 160) {
    return {
      resolved: false,
      status: 400,
      error: 'Please enter a valid User ID or email address.',
    };
  }

  // 1. Primary Administrator username mapping
  if (lower === 'devanath2026') {
    return {
      resolved: true,
      email: getPrimaryAdminEmail(),
      accountType: 'admin',
      username: 'Devanath2026',
    };
  }

  // 2. Demo Account username mapping (handles non-TLD username deva@demoacc safely)
  if (lower === 'deva@demoacc') {
    const demoEmail = getDemoAccountEmail();
    if (!demoEmail) {
      return {
        resolved: false,
        status: 503,
        error:
          'Demo Account is not linked to a verified Firebase Auth email yet. Create a demo user in Firebase Console and set DHUB_DEMO_EMAIL in Settings > Secrets.',
      };
    }
    return {
      resolved: true,
      email: demoEmail,
      accountType: 'demo',
      username: 'deva@demoacc',
    };
  }

  // 3. Optional server-side handle map (DHUB_USER_ID_MAP)
  const customMapped = resolveConfiguredUserId(trimmed);
  if (customMapped) {
    return {
      resolved: true,
      email: customMapped,
      accountType: getAccountPermissions(customMapped).role,
      username: trimmed,
    };
  }

  // 4. Direct standard email address
  if (trimmed.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return {
        resolved: false,
        status: 400,
        error: 'Please enter a valid email address or User ID.',
      };
    }
    return {
      resolved: true,
      email: lower,
      accountType: getAccountPermissions(lower).role,
      username: lower,
    };
  }

  return {
    resolved: false,
    status: 404,
    error:
      'User ID not recognized. Sign in with Devanath2026, deva@demoacc, or your Firebase account email address.',
  };
}

async function verifyFirebasePasswordWithIdentityToolkit(
  email: string,
  password: string
): Promise<
  | { ok: true }
  | { ok: false; status: number; message: string }
> {
  if (!FIREBASE_WEB_API_KEY) {
    return {
      ok: false,
      status: 503,
      message: 'Firebase authentication configuration is missing on server.',
    };
  }

  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
  let resp: globalThis.Response;
  try {
    resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: false,
      }),
    });
  } catch {
    return {
      ok: false,
      status: 502,
      message:
        'Unable to reach Firebase Authentication right now. Please check connectivity and try again.',
    };
  }

  if (resp.ok) {
    return { ok: true };
  }

  const errBody = (await resp.json().catch(() => ({}))) as {
    error?: { message?: string };
  };
  const code = (errBody.error?.message || '').toUpperCase();

  if (
    code.includes('OPERATION_NOT_ALLOWED') ||
    code.includes('PASSWORD_LOGIN_DISABLED')
  ) {
    return {
      ok: false,
      status: 503,
      message:
        'Email/Password sign-in is disabled in Firebase Console for this project. Enable Email/Password under Authentication > Sign-in method, or use Continue with Google.',
    };
  }
  if (code.includes('USER_DISABLED')) {
    return {
      ok: false,
      status: 403,
      message:
        'This account has been disabled in Firebase Authentication.',
    };
  }
  if (code.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return {
      ok: false,
      status: 429,
      message:
        'Too many unsuccessful sign-in attempts. Please wait a few minutes or reset your password.',
    };
  }

  return {
    ok: false,
    status: 401,
    message:
      'Incorrect User ID or password. Please check your credentials and try again.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: isGeminiConfigured(),
      model: GEMINI_MODEL,
      features: {
        smsMfaEnabled: SMS_MFA_ENABLED,
      },
    });
  });

  app.get('/api/auth/demo-status', (_req: Request, res: Response) => {
    res.json({
      authProvider: 'firebase',
      demoAccounts: [
        {
          role: 'demo',
          label: 'Backup Demo Account',
          username: 'deva@demoacc',
          configured: Boolean(getDemoAccountEmail()),
        },
      ],
      unconfiguredRoles: ['seller', 'customer', 'operator'],
      primaryProtected: true,
    });
  });

  app.post('/api/auth/resolve-identifier', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { identifier?: unknown };
    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim() : '';

    const resolved = resolveLoginUsernameOrEmail(identifier);
    if (!resolved.resolved) {
      res.status(resolved.status).json({
        resolved: false,
        error: resolved.error,
      });
      return;
    }

    // Never expose internal mapped Firebase email addresses to unauthenticated callers
    res.json({
      resolved: true,
      accountType: resolved.accountType,
      username: resolved.username,
      configured: true,
    });
  });

  app.post(
    '/api/auth/verify-credentials',
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as {
        identifier?: unknown;
        password?: unknown;
      };
      const identifier =
        typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const password =
        typeof body.password === 'string' ? body.password : '';

      if (!identifier || identifier.length > 160) {
        res.status(400).json({
          verified: false,
          error: 'Please enter your User ID or email address.',
        });
        return;
      }
      if (!password || password.length < 6 || password.length > 256) {
        res.status(400).json({
          verified: false,
          error: 'Password must be between 6 and 256 characters.',
        });
        return;
      }

      const resolved = resolveLoginUsernameOrEmail(identifier);
      if (!resolved.resolved) {
        if (resolved.status === 503 || resolved.status === 400) {
          res.status(resolved.status).json({
            verified: false,
            error: resolved.error,
          });
          return;
        }
        res.status(401).json({
          verified: false,
          error:
            'Incorrect User ID or password. Please check your credentials and try again.',
        });
        return;
      }

      const check = await verifyFirebasePasswordWithIdentityToolkit(
        resolved.email,
        password
      );
      if (!check.ok) {
        res.status(check.status).json({
          verified: false,
          error: check.message,
        });
        return;
      }

      res.json({
        verified: true,
        email: resolved.email,
        role: resolved.accountType,
      });
    }
  );

  app.post(
    '/api/auth/request-password-reset',
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as { identifier?: unknown };
      const identifier =
        typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const resolved = resolveLoginUsernameOrEmail(identifier);

      if (!resolved.resolved) {
        if (resolved.status === 503 || resolved.status === 400) {
          res.status(resolved.status).json({
            sent: false,
            error: resolved.error,
          });
          return;
        }
        res.status(404).json({
          sent: false,
          error: resolved.error,
        });
        return;
      }

      if (resolved.accountType === 'demo') {
        res.status(403).json({
          sent: false,
          error:
            'The Demo Account is a secondary backup login managed by the workspace administrator. Use Forgot Password with your Primary User ID (Devanath2026) or Primary email to recover Primary account access.',
        });
        return;
      }

      if (!FIREBASE_WEB_API_KEY) {
        res.status(503).json({
          sent: false,
          error: 'Firebase authentication configuration is missing on server.',
        });
        return;
      }

      try {
        const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestType: 'PASSWORD_RESET',
            email: resolved.email,
          }),
        });

        if (!resp.ok) {
          const errBody = (await resp.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          const code = (errBody.error?.message || '').toUpperCase();
          if (code.includes('TOO_MANY_ATTEMPTS')) {
            res.status(429).json({
              sent: false,
              error:
                'Too many reset requests right now. Please wait a few minutes and try again.',
            });
            return;
          }
          if (
            code.includes('OPERATION_NOT_ALLOWED') ||
            code.includes('PASSWORD_LOGIN_DISABLED')
          ) {
            res.status(503).json({
              sent: false,
              error:
                'Email/Password sign-in is disabled in Firebase Console for this project.',
            });
            return;
          }
        }

        res.json({
          sent: true,
          message:
            'If an eligible account matches that User ID or email, Firebase has sent password reset instructions to its registered inbox.',
        });
      } catch {
        res.status(502).json({
          sent: false,
          error: 'Unable to send password reset email right now. Please try again.',
        });
      }
    }
  );

  app.get(
    '/api/auth/session',
    requireFirebaseAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.firebaseUser!;
      res.json({
        uid: user.uid,
        email: user.email || '',
        role: user.permissions.role,
        permissions: user.permissions,
        demoEmailConfigured: Boolean(getDemoAccountEmail()),
        features: {
          smsMfaEnabled: SMS_MFA_ENABLED,
        },
      });
    }
  );

  app.get(
    '/api/admin/workspace-status',
    requireFirebaseAuth,
    requirePrimaryAdmin,
    (req: AuthedRequest, res: Response) => {
      res.json({
        primaryUsername: 'Devanath2026',
        demoUsername: 'deva@demoacc',
        primaryEmail: getPrimaryAdminEmail(),
        demoConfigured: Boolean(getDemoAccountEmail()),
        firebaseProjectId: FIREBASE_PROJECT_ID,
        verifiedAdminUid: req.firebaseUser!.uid,
      });
    }
  );

  app.post(
    '/api/assistant/chat',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      if (!isGeminiConfigured()) {
        console.warn('[DevTrack AI] Chat requested without configured GEMINI_API_KEY.');
        res.status(503).json({
          error:
            'Gemini AI service is not configured. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const body = (req.body ?? {}) as ChatRequestBody;
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';

      if (!message) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }
      if (message.length > 4000) {
        res.status(400).json({
          error: 'Message is too long (maximum 4,000 characters).',
        });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatHistoryTurn[] = rawHistory
        .slice(-14)
        .filter(
          (t): t is ChatHistoryTurn =>
            typeof t === 'object' &&
            t !== null &&
            ((t as ChatHistoryTurn).role === 'user' ||
              (t as ChatHistoryTurn).role === 'assistant') &&
            typeof (t as ChatHistoryTurn).text === 'string' &&
            (t as ChatHistoryTurn).text.trim().length > 0
        )
        .map((t) => ({
          role: t.role,
          text: t.text.slice(0, 6000),
        }));

      const contextText =
        typeof body.contextSummary === 'string'
          ? body.contextSummary.trim().slice(0, 18000)
          : '';

      const contents: Array<{
        role: 'user' | 'model';
        parts: Array<{ text: string }>;
      }> = sanitizedHistory.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      }));

      const finalUserPrompt = contextText
        ? `[Workspace Context]\n${contextText}\n\n[User Question]\n${message}`
        : message;

      contents.push({
        role: 'user',
        parts: [{ text: finalUserPrompt }],
      });

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });
        const reply = await generateWithRetry(ai, contents, {
          systemInstruction: GENERAL_CHAT_SYSTEM_INSTRUCTION,
          thinkingLevel: ThinkingLevel.LOW,
        });
        res.json({ reply });
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : String(err);
        console.error('[AI Chat] Chat request failed:', {
          model: GEMINI_MODEL,
          error: errMessage,
        });
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  app.post(
    '/api/assistant/chat-stream',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      if (!isGeminiConfigured()) {
        res.status(503).json({
          error:
            'Gemini AI service is not configured. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const body = (req.body ?? {}) as ChatRequestBody;
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';

      if (!message) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }
      if (message.length > 4000) {
        res.status(400).json({
          error: 'Message is too long (maximum 4,000 characters).',
        });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatHistoryTurn[] = rawHistory
        .slice(-14)
        .filter(
          (t): t is ChatHistoryTurn =>
            typeof t === 'object' &&
            t !== null &&
            ((t as ChatHistoryTurn).role === 'user' ||
              (t as ChatHistoryTurn).role === 'assistant') &&
            typeof (t as ChatHistoryTurn).text === 'string' &&
            (t as ChatHistoryTurn).text.trim().length > 0
        )
        .map((t) => ({
          role: t.role,
          text: t.text.slice(0, 6000),
        }));

      const contextText =
        typeof body.contextSummary === 'string'
          ? body.contextSummary.trim().slice(0, 18000)
          : '';

      const contents: Array<{
        role: 'user' | 'model';
        parts: Array<{ text: string }>;
      }> = sanitizedHistory.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      }));

      const finalUserPrompt = contextText
        ? `[Workspace Context]\n${contextText}\n\n[User Question]\n${message}`
        : message;

      contents.push({
        role: 'user',
        parts: [{ text: finalUserPrompt }],
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const stream = await ai.models.generateContentStream({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction: GENERAL_CHAT_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        let accumulated = '';
        for await (const chunk of stream) {
          const piece = typeof chunk.text === 'string' ? chunk.text : '';
          if (piece) {
            accumulated += piece;
            res.write(`data: ${JSON.stringify({ delta: piece })}\n\n`);
          }
        }

        if (!accumulated.trim()) {
          res.write(
            `data: ${JSON.stringify({ error: 'Gemini returned an empty response. Please try rephrasing or retrying.' })}\n\n`
          );
        } else {
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        }
        res.end();
      } catch (err) {
        const mapped = mapGeminiError(err);
        console.error('[AI Chat Stream] Failed:', err);
        res.write(`data: ${JSON.stringify({ error: mapped.message })}\n\n`);
        res.end();
      }
    }
  );

  app.post(
    '/api/assistant/compare-projects',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      if (!isGeminiConfigured()) {
        res.status(503).json({
          error:
            'Gemini AI service is not configured. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const body = (req.body ?? {}) as {
        message?: unknown;
        history?: unknown;
        projectsContext?: unknown;
        projectCount?: unknown;
      };

      const projectCount =
        typeof body.projectCount === 'number' ? body.projectCount : 0;
      const projectsContext =
        typeof body.projectsContext === 'string'
          ? body.projectsContext.trim().slice(0, 24000)
          : '';
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';

      if (projectCount < 2 || !projectsContext) {
        res.status(400).json({
          error:
            'Please select at least two saved projects to compare with D Bot.',
        });
        return;
      }
      if (!message) {
        res.status(400).json({ error: 'Comparison prompt cannot be empty.' });
        return;
      }
      if (message.length > 4000) {
        res.status(400).json({
          error: 'Prompt is too long (maximum 4,000 characters).',
        });
        return;
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatHistoryTurn[] = rawHistory
        .slice(-12)
        .filter(
          (t): t is ChatHistoryTurn =>
            typeof t === 'object' &&
            t !== null &&
            ((t as ChatHistoryTurn).role === 'user' ||
              (t as ChatHistoryTurn).role === 'assistant') &&
            typeof (t as ChatHistoryTurn).text === 'string' &&
            (t as ChatHistoryTurn).text.trim().length > 0
        )
        .map((t) => ({
          role: t.role,
          text: t.text.slice(0, 6000),
        }));

      const contents: Array<{
        role: 'user' | 'model';
        parts: Array<{ text: string }>;
      }> = sanitizedHistory.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      }));

      contents.push({
        role: 'user',
        parts: [
          {
            text: `[Selected Projects Data (${projectCount} Projects)]\n${projectsContext}\n\n[Comparison Request]\n${message}`,
          },
        ],
      });

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });
        const reply = await generateWithRetry(ai, contents, {
          systemInstruction: PROJECT_COMPARISON_SYSTEM_INSTRUCTION,
          thinkingLevel: ThinkingLevel.MEDIUM,
        });
        res.json({ reply });
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : String(err);
        console.error('[D Bot Compare] Comparison request failed:', {
          model: GEMINI_MODEL,
          error: errMessage,
        });
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  app.get(
    '/api/assistant/animation-capabilities',
    requireFirebaseAuth,
    (_req: AuthedRequest, res: Response) => {
      res.json({
        configured: isGeminiConfigured(),
        model: 'gemini-omni-1.2-flash',
        supportsTextToAnimation: true,
        supportsImageToAnimation: true,
        requiresPaidApiKey: true,
        supportedAspectRatios: ['16:9', '9:16'],
        supportedDurations: ['4s', '6s', '8s', '10s'],
        supportedResolutions: ['360p', '720p'],
      });
    }
  );

  app.post(
    '/api/assistant/animate',
    express.json({ limit: '10mb' }),
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      if (!isGeminiConfigured()) {
        res.status(503).json({
          error:
            'Animation generation API is not configured. Please set a billing-enabled GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const body = (req.body ?? {}) as {
        mode?: unknown;
        prompt?: unknown;
        imageBase64?: unknown;
        imageMimeType?: unknown;
        aspectRatio?: unknown;
        duration?: unknown;
        resolution?: unknown;
      };

      const mode = body.mode === 'image' ? 'image' : 'text';
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      const aspectRatio =
        body.aspectRatio === '9:16' ? '9:16' : '16:9';
      const duration =
        typeof body.duration === 'string' &&
        ['4s', '6s', '8s', '10s'].includes(body.duration)
          ? (body.duration as '4s' | '6s' | '8s' | '10s')
          : '6s';
      const resolution =
        body.resolution === '360p' ? '360p' : '720p';

      if (!prompt) {
        res.status(400).json({ error: 'Animation prompt is required.' });
        return;
      }
      if (prompt.length > 2000) {
        res.status(400).json({
          error: 'Prompt is too long (maximum 2,000 characters).',
        });
        return;
      }

      let imageBase64 = '';
      let imageMimeType = 'image/png';
      if (mode === 'image') {
        imageBase64 =
          typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
        imageMimeType =
          typeof body.imageMimeType === 'string' &&
          /^image\/(png|jpeg|jpg|webp)$/i.test(body.imageMimeType.trim())
            ? body.imageMimeType.trim().toLowerCase()
            : 'image/png';
        if (!imageBase64) {
          res.status(400).json({
            error:
              'Please upload a reference image for Image-to-Animation mode.',
          });
          return;
        }
      }

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const interactionInput =
          mode === 'image'
            ? [
                {
                  type: 'image' as const,
                  mime_type: imageMimeType,
                  data: imageBase64,
                },
                {
                  type: 'text' as const,
                  text: prompt,
                },
              ]
            : prompt;

        const interaction = await ai.interactions.create(
          {
            model: 'gemini-omni-1.2-flash',
            input: interactionInput,
            background: false,
            store: false,
            stream: false,
            response_format: {
              type: 'video',
              aspect_ratio: aspectRatio,
              duration,
              resolution,
            },
          },
          { timeout: 300000 }
        );

        const videoPart = interaction.output_video;
        if (videoPart?.data) {
          const mime = videoPart.mime_type || 'video/mp4';
          res.json({
            videoDataUrl: `data:${mime};base64,${videoPart.data}`,
            mimeType: mime,
            model: 'gemini-omni-1.2-flash',
            interactionId: interaction.id,
          });
          return;
        }

        if (videoPart?.uri) {
          res.json({
            videoUri: videoPart.uri,
            mimeType: videoPart.mime_type || 'video/mp4',
            model: 'gemini-omni-1.2-flash',
            interactionId: interaction.id,
          });
          return;
        }

        res.status(502).json({
          error:
            'The animation API completed without returning video output. Please adjust your prompt and try again.',
        });
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        const lower = raw.toLowerCase();
        console.error('[AI Animation Studio] Generation failed:', {
          model: 'gemini-omni-1.2-flash',
          error: raw,
        });

        if (
          lower.includes('403') ||
          lower.includes('permission_denied') ||
          lower.includes('billing') ||
          lower.includes('paid') ||
          lower.includes('resource_exhausted') ||
          lower.includes('429') ||
          lower.includes('quota')
        ) {
          res.status(403).json({
            error:
              'Animation generation with gemini-omni-1.2-flash requires a billing-enabled (paid) Gemini API key configured in Settings > Secrets.',
          });
          return;
        }

        if (lower.includes('not_found') || lower.includes('404')) {
          res.status(404).json({
            error:
              'The animation model (gemini-omni-1.2-flash) is unavailable for the currently configured API key.',
          });
          return;
        }

        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  app.post(
    '/api/assistant/extract-idea',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      if (!isGeminiConfigured()) {
        res.status(503).json({
          error:
            'Gemini AI service is not configured. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const body = (req.body ?? {}) as {
        history?: unknown;
        targetMessageText?: unknown;
      };

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: ChatHistoryTurn[] = rawHistory
        .slice(-16)
        .filter(
          (t): t is ChatHistoryTurn =>
            typeof t === 'object' &&
            t !== null &&
            ((t as ChatHistoryTurn).role === 'user' ||
              (t as ChatHistoryTurn).role === 'assistant') &&
            typeof (t as ChatHistoryTurn).text === 'string' &&
            (t as ChatHistoryTurn).text.trim().length > 0
        )
        .map((t) => ({
          role: t.role,
          text: t.text.slice(0, 6000),
        }));

      const targetMessageText =
        typeof body.targetMessageText === 'string'
          ? body.targetMessageText.trim().slice(0, 8000)
          : '';

      if (sanitizedHistory.length === 0 && !targetMessageText) {
        res.status(400).json({
          error: 'No conversation content provided to extract an idea draft.',
        });
        return;
      }

      const transcript = [
        ...sanitizedHistory.map(
          (t) => `${t.role === 'user' ? 'User' : 'Dbot'}: ${t.text}`
        ),
        targetMessageText
          ? `Focused Assistant Proposal:\n${targetMessageText}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Extract a structured DevTrack Project Idea draft from the conversation below. Only mark isComplete=true if the conversation genuinely discusses a software/app/project idea with at least a clear concept/title and description. If details like workingFlow or implementationMethodology were discussed or proposed in the focused assistant proposal, synthesize them cleanly. Do not invent unrelated fields if no project idea was discussed.\n\n${transcript}`,
                },
              ],
            },
          ],
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Concise project idea title (max 140 chars)',
                },
                description: {
                  type: Type.STRING,
                  description: 'Clear overview description of the project idea',
                },
                problemStatement: {
                  type: Type.STRING,
                  description: 'Problem this project idea solves',
                },
                workingFlow: {
                  type: Type.STRING,
                  description: 'Step-by-step working flow or user workflow',
                },
                implementationMethodology: {
                  type: Type.STRING,
                  description: 'Architecture and implementation methodology',
                },
                technologiesRequired: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'List of technologies, frameworks, or tools',
                },
                isComplete: {
                  type: Type.BOOLEAN,
                  description:
                    'True if a concrete project idea with title and purpose was discussed',
                },
                missingDetails: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Short labels for any key details that are still missing or thin',
                },
              },
              required: [
                'title',
                'description',
                'problemStatement',
                'workingFlow',
                'implementationMethodology',
                'technologiesRequired',
                'isComplete',
                'missingDetails',
              ],
            },
          },
        });

        const rawJson = extractGeminiText(response);
        const parsed = JSON.parse(rawJson) as {
          title?: unknown;
          description?: unknown;
          problemStatement?: unknown;
          workingFlow?: unknown;
          implementationMethodology?: unknown;
          technologiesRequired?: unknown;
          isComplete?: unknown;
          missingDetails?: unknown;
        };

        const cleanStr = (v: unknown, max: number): string =>
          typeof v === 'string' ? v.trim().slice(0, max) : '';

        const cleanList = (v: unknown, maxItems: number, maxLen: number): string[] => {
          if (!Array.isArray(v)) return [];
          const seen = new Set<string>();
          const out: string[] = [];
          for (const item of v) {
            if (typeof item !== 'string') continue;
            const trimmed = item.trim().slice(0, maxLen);
            if (!trimmed) continue;
            const key = trimmed.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            out.push(trimmed);
            if (out.length >= maxItems) break;
          }
          return out;
        };

        res.json({
          draft: {
            title: cleanStr(parsed.title, 140),
            description: cleanStr(parsed.description, 5000),
            problemStatement: cleanStr(parsed.problemStatement, 3000),
            workingFlow: cleanStr(parsed.workingFlow, 5000),
            implementationMethodology: cleanStr(
              parsed.implementationMethodology,
              5000
            ),
            technologiesRequired: cleanList(parsed.technologiesRequired, 25, 50),
            isComplete: Boolean(parsed.isComplete),
            missingDetails: cleanList(parsed.missingDetails, 8, 80),
          },
        });
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : String(err);
        console.error('[Dbot] Idea extraction failed:', {
          model: GEMINI_MODEL,
          error: errMessage,
        });
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `DevTrack server listening on port ${port} (model=${GEMINI_MODEL}, geminiConfigured=${isGeminiConfigured()})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start DevTrack server:', err);
  process.exit(1);
});
