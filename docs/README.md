# D Hub – Technical Documentation Index

Welcome to the central technical documentation hub for **D Hub** (*Personal Projects & Ideas Platform* — **Plan. Build. Innovate.**). Every guide below reflects the real repository implementation across React 19, Vite, Tailwind CSS v4, Express, Firebase, and Google Gemini APIs.

---

## Quick Navigation

| Section | Document | Topics Covered |
|---|---|---|
| **Architecture & Setup** | [01 – Project Overview and Objectives](./01-project-overview.md) | Vision, active vs. legacy/prepared scope, account roles |
| | [02 – Complete System Architecture](./02-system-architecture.md) | Architecture & component hierarchy diagrams, state, API/AI layer |
| | [03 – Folder and File Structure](./03-folder-and-file-structure.md) | Complete repository tree and directory responsibilities |
| | [04 – Installation and Development Setup](./04-installation-and-setup.md) | Prerequisites, npm scripts, local run & verification |
| | [05 – Environment Variables](./05-environment-variables.md) | Server/client env reference, User ID mapping, security rules |
| **Auth & Database** | [06 – Authentication and Authorization](./06-authentication-and-authorization.md) | Two-step User ID/password flow, RBAC, email verification, MFA status |
| | [07 – Database Schema and Relationships](./07-database-schema-and-relationships.md) | ER diagram, 11 Firestore collections, Storage rules, `LIMITS` |
| **Product Features** | [08 – Navigation and Workflows](./08-navigation-and-workflows.md) | Startup gates, 19 `NavSection` routes, idea conversion, search, mobile shell |
| | [09 – Overview Dashboard](./09-overview-dashboard.md) | KPI cards, `LiveClockWidget`, deadlines, activity timeline |
| | [10 – Project Management and Planning](./10-project-management-and-planning.md) | Lists, Kanban, Timeline, Calendar, hybrid attachments, PDF/CSV export |
| | [11 – Idea Management](./11-idea-management.md) | Idea CRUD, conversion batch transaction, AI idea extraction |
| | [12 – AI Assistant Studio](./12-ai-assistant-studio.md) | AI Chat SSE streaming, D Bot Project Comparison, AI Animation Studio |
| | [13 – Notifications](./13-notifications.md) | Deadline alerts, daily digest, isolated FCM service worker |
| | [14 – Settings and User Preferences](./14-settings-and-preferences.md) | Profile, Security, Sessions, light theme lock, admin workspace settings |
| | [15 – Backup and Restore](./15-backup-and-restore.md) | Full JSON backup/restore, duplicate strategies, CSV formula hardening |
| **UI, Infra & Ops** | [16 – UI/UX and Responsive Design](./16-ui-ux-and-responsive-design.md) | Light theme, typography, DNX footer, particle canvas, 320px–1920px fit |
| | [17 – Firebase Configuration](./17-firebase-configuration.md) | Named Firestore DB, Authorized Domains, rule deployment & ESLint |
| | [18 – API Documentation](./18-api-documentation.md) | Complete `/api/health`, `/api/auth/*`, `/api/admin/*`, `/api/assistant/*` spec |
| | [19 – PWA and Mobile Installation](./19-pwa-and-mobile-installation.md) | Web App Manifest, Workbox config, icons, `PWAInstallContext` |
| | [20 – Deployment Procedures](./20-deployment-procedures.md) | Production build, `npm start`, Cloud/HTTPS verification |
| **Quality & Codebase** | [21 – Testing and Debugging](./21-testing-and-debugging.md) | Type-checking, rules audit, adversarial payloads, PWA checks |
| | [22 – Security Guidelines](./22-security-guidelines.md) | Secret isolation, RS256 verification, Firestore rules, XSS prevention |
| | [23 – Troubleshooting](./23-troubleshooting.md) | Common fixes for Firebase Auth, AI keys, uploads, PWA, and builds |
| | [24 – Developer Contribution Guide](./24-developer-contribution-guide.md) | Coding conventions, 4-layer schema sync, pre-commit checks |
| | [25 – Version History and Changelog](./25-version-history-and-changelog.md) | Feature milestones and legacy `DevTrack` compatibility notes |
| **Per-File Code Reference** | [26 – Source Code Reference: Core, Backend & Services](./26-source-code-reference-core-and-backend.md) | Root configs, `server.ts`, `public/`, `src/` core, `context/`, `services/`, `utils/` |
| | [27 – Source Code Reference: UI Components](./27-source-code-reference-components.md) | All 35 components under `src/components/` |

---

## Root Project Resources

- [Main README](../README.md)
- [Security Specification](../security_spec.md)
- [Firebase Entity Blueprint](../firebase-blueprint.json)

---

**DNX – Devanath Next Level Experience**
Innovation • Technology • Development

© 2027 All Rights Reserved.
