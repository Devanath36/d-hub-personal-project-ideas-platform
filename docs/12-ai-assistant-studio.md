# 12 – AI Assistant Studio

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. AI Chat – General Assistant (`AiChatPanel`)](#2-ai-chat--general-assistant-aichatpanel)
  - [2.1 Context Injection Modes](#21-context-injection-modes)
  - [2.2 SSE Streaming & Conversation Persistence](#22-sse-streaming--conversation-persistence)
  - [2.3 Save Developed Idea Extraction](#23-save-developed-idea-extraction)
- [3. D Bot – Project Comparison (`ProjectComparisonPanel`)](#3-d-bot--project-comparison-projectcomparisonpanel)
- [4. AI Animation Studio (`AnimationStudioPanel`)](#4-ai-animation-studio-animationstudiopanel)
- [5. Server Security & Resilience](#5-server-security--resilience)

---

## 1. Overview

D Hub includes three independent AI workspaces under **AI Assistant Studio**, powered server-side by `@google/genai` in `server.ts` and consumed via `src/services/aiService.ts`:

1. **AI Chat** (`ai_chat` -> `AiChatPanel.tsx`)
2. **D Bot – Project Comparison** (`dbot_compare` -> `ProjectComparisonPanel.tsx`)
3. **AI Animation Studio** (`ai_animation` -> `AnimationStudioPanel.tsx`)

---

## 2. AI Chat – General Assistant (`AiChatPanel.tsx`)

Powered by `gemini-4-hydrogen` (`ThinkingLevel.LOW`) using `GENERAL_CHAT_SYSTEM_INSTRUCTION`.

### 2.1 Context Injection Modes

Users can attach structured workspace context (`AssistantContextSelection`) to any chat session via `buildContextSummary()`:
- `workspace`: Summarizes overall project/idea counts and recent entries.
- `project`: Fetches detailed metadata and attachment file listings (`formatDetailedProjectForAI`) for one selected project.
- `idea`: Attaches details for one selected idea.
- `compare_projects` / `compare_ideas`: Attaches two selected records side-by-side inside general chat.

### 2.2 SSE Streaming & Conversation Persistence

- Calls `streamGeneralChatMessage()` -> `POST /api/assistant/chat-stream` (falls back cleanly from SSE `data: {"delta": ...}` events, ending on `{"done": true}`).
- Multi-session management (`New Chat`, session switcher, rename/delete) stored per Firebase UID in `localStorage` (`dhub_dbot_sessions_{uid}`), capped cleanly on write (`saveDbotSessions`).
- Renders formatted Markdown responses with code block/copy support.

### 2.3 Save Developed Idea Extraction

Any assistant proposal (or full thread) can be converted into a persistent Firestore Idea using **Save as New Idea**, opening `SaveDevelopedIdeaModal.tsx` backed by `POST /api/assistant/extract-idea`.

---

## 3. D Bot – Project Comparison (`ProjectComparisonPanel.tsx`)

A dedicated analytical workspace for comparing **2 or more saved projects**:
- Powered by `gemini-4-hydrogen` (`ThinkingLevel.MEDIUM`) with `PROJECT_COMPARISON_SYSTEM_INSTRUCTION`.
- `fetchMultiProjectComparisonContext()` gathers full project details (problem statement, flow, methodology, stack, progress, priority, dates, links, and attachment filenames) up to `24,000` characters.
- Enforces selection of at least two projects (`projectCount >= 2`).
- Supports multi-session history (`dhub_compare_sessions_{uid}`), one-click Markdown `.md` report export, and copy-to-clipboard.

---

## 4. AI Animation Studio (`AnimationStudioPanel.tsx`)

Multimodal video animation tool backed by the `@google/genai` Interactions API (`gemini-omni-1.2-flash`):
- **Capabilities Check**: Loads `GET /api/assistant/animation-capabilities` on mount to verify API readiness (`configured`, `requiresPaidApiKey: true`, supported options).
- **Modes**:
  - **Text-to-Animation**: Generates motion graphics/UI/concept animations from text prompts (`<= 2000` chars).
  - **Image-to-Animation**: Accepts reference PNG/JPEG/WebP images (client validates `<= 4 MB`, Express payload limit `10mb`) and animates them using the user prompt.
- **Output Parameters**:
  - Aspect Ratio: `16:9` or `9:16`
  - Duration: `4s`, `6s`, `8s`, `10s`
  - Resolution: `360p` or `720p`
- **Billing Requirement**: `gemini-omni-1.2-flash` requires a billing-enabled (paid) `GEMINI_API_KEY`. Free-tier quota errors map cleanly to HTTP `403` with clear guidance.
- **Session Storage**: Generated MP4s (`videoDataUrl` or `videoUri`) live in in-memory session state with an inline HTML5 `<video>` player and `.mp4` download action.

---

## 5. Server Security & Resilience

- All `/api/assistant/*` routes require `requireFirebaseAuth` (valid RS256 Firebase ID Token with `email_verified === true`).
- `GEMINI_API_KEY` stays strictly in `process.env` on the Express server.
- `generateWithRetry()` automatically retries transient Gemini failures (`429`, `500`, `502`, `503`, `504`, `timeout`) with exponential backoff.
- History turns are bounded (`slice(-14)` for chat, `slice(-12)` for comparison) and length-capped server-side to avoid context overflow.
