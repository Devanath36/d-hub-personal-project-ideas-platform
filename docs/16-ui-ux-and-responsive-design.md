# 16 – UI/UX and Responsive Design

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Visual Design System & Original Light Theme](#1-visual-design-system--original-light-theme)
- [2. Typography & Custom Styles (`src/index.css`)](#2-typography--custom-styles-srcindexcss)
- [3. Brand Identity, Logo & Standardized Footer](#3-brand-identity-logo--standardized-footer)
- [4. Background Animations (`FuturisticBackdrop`) & Splash Screen](#4-background-animations-futuristicbackdrop--splash-screen)
- [5. Responsive Breakpoints & Viewport Fit (320px–1920px)](#5-responsive-breakpoints--viewport-fit-320px1920px)
- [6. Rich Markdown Editing & Safe Rendering](#6-rich-markdown-editing--safe-rendering)

---

## 1. Visual Design System & Original Light Theme

D Hub adheres strictly to its original crisp light theme:
- **Base Surfaces**: `bg-slate-50` (`#f8fafc`) page backdrop paired with `bg-white` / translucent light cards and subtle `border-slate-200` borders.
- **Accent Palette**: Indigo/blue (`indigo-600`, `blue-600`) primary CTAs, emerald/green (`emerald-600`) for `DNX` branding and completion states, amber/warm brown tones for upcoming/warning indicators, and red/rose (`rose-600`) for high priority, overdue alerts, and destructive actions.
- **No Dark Mode Toggle**: `index.html` strips `.dark` on load and `src/utils/theme.ts` locks `colorScheme = 'light'` across every screen.

---

## 2. Typography & Custom Styles (`src/index.css`)

Loaded via Google Fonts in `/index.html`:
- **`Plus Jakarta Sans`** (`400`, `500`, `600`, `700`): Primary UI font (`--font-sans`).
- **`JetBrains Mono`** (`400`, `500`): Monospace font for Live Clock digits, IDs, code snippets, and technical metadata (`--font-mono`).

`src/index.css` imports Tailwind CSS v4 (`@import "tailwindcss";`) and defines light-mode scrollbars plus custom CSS keyframes (`dhubGridDrift`, `dhubOrbFloatA`, `dhubOrbFloatB`, `dhubProgressSheen`, `dhubFadeIn`, etc.).

---

## 3. Brand Identity, Logo & Standardized Footer

- **`DHubLogo.tsx`**: Renders the geometric D Hub emblem (available in rounded badge or bare mark variants across `SplashScreen`, `WelcomeScreen`, `LoginScreen`, `VerifyEmailScreen`, mobile header, and desktop sidebar).
- **`FooterCopyright.tsx`**: Renders a unified centered rounded footer across `WelcomeScreen`, `LoginScreen`, `VerifyEmailScreen`, and `DevTrackWorkspace`:
  - `Team D Hub`
  - `DNX` (highlighted in emerald/green)
  - `Devanath Next Level Experience`
  - `Innovation • Technology • Development`
  - Horizontal divider
  - `© 2027 All Rights Reserved.`

---

## 4. Background Animations (`FuturisticBackdrop`) & Splash Screen

- **`FuturisticBackdrop.tsx`**: Renders an animated full-screen `<canvas>` particle constellation and connecting geometry mesh using warm red, blue, brown, purple, and gold particles (`ParticleTone`) over light surfaces behind `SplashScreen`, `WelcomeScreen`, `LoginScreen`, and `VerifyEmailScreen`. Accepts `variant?: 'cinematic' | 'adaptive'`, `convergeCenter?: boolean`, and `className?: string`.
- **`SplashScreen.tsx` & `startupSequence.ts`**: Executes a deterministic `requestAnimationFrame` four-stage intro (`Initializing Workspace` -> `Loading Assets` -> `Verifying Session` -> `Workspace Ready`) smoothly transitioning to Welcome or Dashboard.

---

## 5. Responsive Breakpoints & Viewport Fit (320px–1920px)

- **Welcome Screen (`WelcomeScreen.tsx`)**: Engineered to fit within one viewport (`100dvh`) from `320px` mobile screens through `1920px` desktops without vertical scrolling:
  - Features render in a compact **2×2 grid** (`grid-cols-2`).
  - Uses responsive `sm:` spacing and condensed footer padding (`compact` prop) placed cleanly below the Get Started button and tagline without overlapping content.
- **Mobile Workspace Header (`header.lg:hidden` in `App.tsx`)**:
  - `DHubLogo` container uses `mr-3` (`12px` right margin) for breathing room.
  - Title/section container uses `flex-1 min-w-0` so long workspace titles or view names truncate cleanly with ellipsis instead of overflowing on `320px–375px` viewports.
- **Navigation Adaptation**: Fixed 256px desktop sidebar (`hidden lg:flex`) converts to a touch-friendly slide-out drawer on `< lg` screens; Kanban columns stack horizontally with smooth horizontal scroll or status tabs.

---

## 6. Rich Markdown Editing & Safe Rendering

`src/components/RichNotesEditor.tsx` provides:
- **`RichNotesEditor`**: Toolbar (`Bold`, `Italic`, `Heading`, `Bullet List`, `Numbered List`, `Quote`, `Inline Code`, `Link`), Write/Preview tab toggle, and smart Enter key auto-continuation for bullet/numbered lists.
- **`RichNotesViewer`**: Custom zero-dependency Markdown renderer supporting headings, bold/italic/code, fenced code blocks, Markdown tables, blockquotes, lists, and clickable links validated strictly to `http:` / `https:` URLs to prevent `javascript:` XSS injection.
