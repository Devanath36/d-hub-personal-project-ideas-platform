# 04 – Installation and Development Setup

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Prerequisites](#1-prerequisites)
- [2. Step-by-Step Local Setup](#2-step-by-step-local-setup)
  - [2.1 Clone and Install Dependencies](#21-clone-and-install-dependencies)
  - [2.2 Configure Environment Variables](#22-configure-environment-variables)
  - [2.3 Verify Firebase Configuration](#23-verify-firebase-configuration)
  - [2.4 Run the Development Server](#24-run-the-development-server)
- [3. Available NPM Scripts](#3-available-npm-scripts)
- [4. Verifying Your Local Environment](#4-verifying-your-local-environment)
- [5. Key Technology Versions](#5-key-technology-versions)

---

## 1. Prerequisites

Ensure the following tools are available in your development environment:

- **Node.js**: v20 LTS or v22+ (required for ES modules, `node:crypto`, and `fetch` built-ins in `server.ts`).
- **npm**: v10+ (bundled with modern Node.js).
- **Git**: For cloning and version control.
- **Firebase Project**: With Cloud Firestore (named database configured in `firebase-applet-config.json`), Firebase Authentication (Email/Password and Google providers enabled), and optionally Cloud Storage / Cloud Messaging.
- **Google Gemini API Key**: Optional for core CRUD, required for AI Chat, Idea Extraction, D Bot Project Comparison, and AI Animation Studio (Animation requires a billing-enabled key).

---

## 2. Step-by-Step Local Setup

### 2.1 Clone and Install Dependencies

```bash
git clone <YOUR_REPOSITORY_URL>
cd <repository-directory>
npm install
```

This installs both frontend/backend runtime packages and dev tools (`tsx`, `typescript`, `vite-plugin-pwa`, `tailwindcss`, `@firebase/eslint-plugin-security-rules`) declared in `package.json`.

### 2.2 Configure Environment Variables

Copy `.env.example` to `.env` (which is ignored by `.gitignore`) and populate the required values:

```bash
cp .env.example .env
```

At minimum for full functionality:
- Set `GEMINI_API_KEY` if testing any AI Assistant Studio tool.
- Set `DHUB_PRIMARY_EMAIL` (and optionally `DHUB_DEMO_EMAIL` / `DHUB_USER_ID_MAP`) for username login mapping.

See [05 – Environment Variables](./05-environment-variables.md) for the complete reference.

### 2.3 Verify Firebase Configuration

D Hub reads Firebase client initialization parameters directly from `/firebase-applet-config.json` (imported in `src/firebase.ts` and read by `server.ts` for JWT audience/issuer verification and Identity Toolkit checks).

Confirm that `/firebase-applet-config.json` is present and valid, and that `localhost` (plus your deployed hostname) is listed in **Firebase Console → Authentication → Settings → Authorized domains**. See [17 – Firebase Configuration](./17-firebase-configuration.md).

### 2.4 Run the Development Server

Start the unified Express + Vite middleware server:

```bash
npm run dev
```

Under the hood, `"dev": "tsx server.ts"` starts Express on `process.env.PORT || 3000` (`0.0.0.0:3000`) and mounts Vite in `middlewareMode: true`.

Open:
```text
http://localhost:3000
```

> **Note on HMR**: `vite.config.ts` checks `DISABLE_HMR === 'true'` (used in AI Studio preview sandboxes). When `DISABLE_HMR` is unset locally, standard Vite HMR runs automatically.

---

## 3. Available NPM Scripts

Defined in `package.json`:

| Script | Command | Purpose |
|---|---|---|
| `dev` | `tsx server.ts` | Runs Express API + Vite dev server on port 3000 |
| `start` | `NODE_ENV=production node server.ts` | Serves production `/dist` bundle and `/api/*` via Node.js |
| `build` | `vite build` | Bundles client SPA and Workbox PWA service worker into `dist/` |
| `preview` | `vite preview` | Previews static Vite build (note: `/api/*` routes require `npm start`) |
| `lint` | `tsc --noEmit` | Runs strict TypeScript type-checking across frontend and server |
| `clean` | `rm -rf dist server.js` | Removes build output artifacts |

> **Security Rules Linting**: Because `eslint.config.mjs` configures `@firebase/eslint-plugin-security-rules`, you can lint Firestore rules directly with:
> ```bash
> npx eslint firestore.rules
> ```

---

## 4. Verifying Your Local Environment

1. **Type-Check**:
   ```bash
   npm run lint
   ```
   Expected result: exits with status `0` and zero TypeScript errors.
2. **Backend Health Check**:
   With `npm run dev` running, verify Express responds:
   ```bash
   curl http://localhost:3000/api/health
   ```
   Expected JSON response:
   ```json
   {
     "ok": true,
     "geminiConfigured": true,
     "model": "gemini-4-hydrogen",
     "features": {
       "smsMfaEnabled": false
     }
   }
   ```
3. **Production Build Check**:
   ```bash
   npm run build
   ```
   Confirms Vite generates `dist/index.html`, `dist/manifest.webmanifest`, `dist/sw.js`, and precached assets cleanly.

---

## 5. Key Technology Versions

From `package.json`:

- **React / React DOM**: `^19.0.1`
- **Vite**: `^8.3.0` (with `@vitejs/plugin-react` `^6.1.1` and `vite-plugin-pwa` `^2.0.0`)
- **TypeScript**: `^7.0.2`
- **Tailwind CSS / `@tailwindcss/vite`**: `^4.3.3`
- **Express**: `^4.21.2`
- **Firebase JS SDK**: `^13.4.0`
- **Google GenAI SDK (`@google/genai`)**: `^3.6.1`
- **Lucide React**: `^0.546.0`
- **Motion (`motion`)**: `^12.23.24`
- **tsx**: `^4.21.0`
