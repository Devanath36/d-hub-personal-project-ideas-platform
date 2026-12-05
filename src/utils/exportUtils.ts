import {
  ActivityRecord,
  Attachment,
  BookmarkRecord,
  Idea,
  PersonalNote,
  Project,
  TechnologyRecord,
} from '../types';
import {
  PRIORITY_META,
  STATUS_META,
  formatDate,
  formatIsoDate,
  getDisplayProgress,
  getProjectPriority,
} from './validation';

function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Neutralize CSV formula injection (Excel/Sheets/Calc)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Generous revoke timeout for mobile browsers (iOS Safari / Android Chrome)
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function formatProjectReportFilename(projectTitle: string): string {
  const cleaned = projectTitle
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  const namePart = cleaned || 'Project';
  return `DevTrack_${namePart}_Project_Report.pdf`;
}

export function exportProjectsCsv(projects: Project[]): void {
  const headers = [
    'ID',
    'Title',
    'Status',
    'Priority',
    'Progress (%)',
    'Current Milestone',
    'Description',
    'Problem Statement',
    'Technologies',
    'Start Date',
    'Expected Completion Date',
    'Actual Completion Date',
    'GitHub URL',
    'Deployment URL',
    'Google Drive URL',
    'Working Flow',
    'Implementation Methodology',
    'Notes',
    'Created Date',
  ];

  const rows = projects.map((p) => [
    p.id,
    p.title,
    STATUS_META[p.status].label,
    PRIORITY_META[getProjectPriority(p)].label,
    getDisplayProgress(p),
    p.currentMilestone ?? '',
    p.description,
    p.problemStatement,
    p.technologies.join('; '),
    p.startDate ?? '',
    p.expectedCompletionDate ?? '',
    p.actualCompletionDate ?? '',
    p.githubUrl,
    p.deploymentUrl,
    p.driveUrl,
    p.workingFlow,
    p.implementationMethodology,
    p.notes,
    formatDate(p.createdAt),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(sanitizeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const datePart = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `devtrack-projects-${datePart}.csv`);
}

export function exportIdeasCsv(ideas: Idea[]): void {
  const headers = [
    'ID',
    'Title',
    'Conversion Status',
    'Converted Project ID',
    'Description',
    'Problem Statement',
    'Technologies Required',
    'Working Flow',
    'Implementation Methodology',
    'Reference URLs',
    'Notes',
    'Created Date',
  ];

  const rows = ideas.map((i) => [
    i.id,
    i.title,
    i.isConverted ? 'Converted' : 'Saved Idea',
    i.convertedProjectId,
    i.description,
    i.problemStatement,
    i.technologiesRequired.join('; '),
    i.workingFlow,
    i.implementationMethodology,
    i.referenceUrls.join('; '),
    i.notes,
    formatDate(i.createdAt),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(sanitizeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const datePart = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `devtrack-ideas-${datePart}.csv`);
}

export function exportWorkspaceBackupJson(params: {
  projects: Project[];
  ideas: Idea[];
  technologies?: TechnologyRecord[];
  personalNotes?: PersonalNote[];
  bookmarks?: BookmarkRecord[];
  activities: ActivityRecord[];
  attachments: Attachment[];
}): void {
  const technologies = params.technologies ?? [];
  const personalNotes = params.personalNotes ?? [];
  const bookmarks = params.bookmarks ?? [];

  const payload = {
    app: 'DevTrack – Personal Project & Ideas Hub',
    backupVersion: '2.0',
    exportedAt: new Date().toISOString(),
    counts: {
      projects: params.projects.length,
      ideas: params.ideas.length,
      technologies: technologies.length,
      personalNotes: personalNotes.length,
      bookmarks: bookmarks.length,
      activities: params.activities.length,
      attachments: params.attachments.length,
    },
    projects: params.projects.map((p) => ({
      ...p,
      createdAt: p.createdAt ? p.createdAt.toDate().toISOString() : null,
      updatedAt: p.updatedAt ? p.updatedAt.toDate().toISOString() : null,
    })),
    ideas: params.ideas.map((i) => ({
      ...i,
      createdAt: i.createdAt ? i.createdAt.toDate().toISOString() : null,
      updatedAt: i.updatedAt ? i.updatedAt.toDate().toISOString() : null,
    })),
    technologies: technologies.map((t) => ({
      ...t,
      createdAt: t.createdAt ? t.createdAt.toDate().toISOString() : null,
      updatedAt: t.updatedAt ? t.updatedAt.toDate().toISOString() : null,
    })),
    personalNotes: personalNotes.map((n) => ({
      ...n,
      createdAt: n.createdAt ? n.createdAt.toDate().toISOString() : null,
      updatedAt: n.updatedAt ? n.updatedAt.toDate().toISOString() : null,
    })),
    bookmarks: bookmarks.map((b) => ({
      ...b,
      createdAt: b.createdAt ? b.createdAt.toDate().toISOString() : null,
      updatedAt: b.updatedAt ? b.updatedAt.toDate().toISOString() : null,
    })),
    activities: params.activities.map((a) => ({
      ...a,
      createdAt: a.createdAt ? a.createdAt.toDate().toISOString() : null,
    })),
    attachments: params.attachments.map((att) => ({
      id: att.id,
      parentType: att.parentType,
      parentId: att.parentId,
      fileName: att.fileName,
      mimeType: att.mimeType,
      fileSize: att.fileSize,
      storageBackend: att.storageBackend ?? 'firestore_chunks',
      createdAt: att.createdAt ? att.createdAt.toDate().toISOString() : null,
    })),
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const datePart = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `devtrack-backup-${datePart}.json`);
}

// ============================================================================
// Pure TypeScript PDF 1.4 Helpers
// ============================================================================

function toAsciiSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u00B7/g, '|')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

function escapePdfString(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function approxTextWidth(
  text: string,
  fontSize: number,
  fontKey: 'F1' | 'F2' | 'F3' | 'F4'
): number {
  const factor =
    fontKey === 'F4' ? 0.6 : fontKey === 'F2' ? 0.55 : 0.51;
  return text.length * fontSize * factor;
}

function wrapTextToWidth(
  raw: string,
  maxWidthPt: number,
  fontSize: number,
  fontKey: 'F1' | 'F2' | 'F3' | 'F4' = 'F1'
): string[] {
  const cleaned = toAsciiSafe(raw).replace(/\t/g, '  ');
  if (!cleaned) return [''];
  const charUnit = fontSize * (fontKey === 'F4' ? 0.6 : fontKey === 'F2' ? 0.55 : 0.51);
  const maxChars = Math.max(14, Math.floor(maxWidthPt / charUnit));
  if (cleaned.length <= maxChars) return [cleaned];

  const out: string[] = [];
  let remaining = cleaned;
  while (remaining.length > maxChars) {
    let breakAt = remaining.lastIndexOf(' ', maxChars);
    if (breakAt < Math.floor(maxChars * 0.35)) {
      const slashBreak = remaining.lastIndexOf('/', maxChars);
      const hyphenBreak = remaining.lastIndexOf('-', maxChars);
      const bestPunct = Math.max(slashBreak, hyphenBreak);
      if (bestPunct >= Math.floor(maxChars * 0.35)) {
        breakAt = bestPunct + 1;
      } else {
        breakAt = maxChars;
      }
    }
    const piece = remaining.slice(0, breakAt).trimEnd();
    if (piece.length > 0) {
      out.push(piece);
    }
    remaining = remaining.slice(breakAt).trimStart();
  }
  if (remaining.length > 0) out.push(remaining);
  return out.length > 0 ? out : [''];
}

function formatHumanBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

// ============================================================================
// Corporate A4 Project PDF Report Generator
// ============================================================================

const A4_W = 595.28;
const A4_H = 841.89;
const MARGIN_L = 44;
const MARGIN_R = 44;
const CONTENT_W = A4_W - MARGIN_L - MARGIN_R; // 507.28 pt
const TOP_START_Y_NEXT = 780;
const BOTTOM_SAFE_Y = 58;

const PALETTE = {
  navy: '0.059 0.090 0.165', // #0F172A
  navyMid: '0.118 0.161 0.231', // #1E293B
  charcoal: '0.200 0.255 0.333', // #334155
  muted: '0.392 0.455 0.545', // #64748B
  border: '0.820 0.855 0.902', // #D1DAE6
  surface: '0.973 0.980 0.988', // #F8FAFC
  teal: '0.051 0.580 0.533', // #0D9488
  tealDark: '0.059 0.463 0.431', // #0F766E
  tealSoft: '0.941 0.992 0.980', // #F0FDFA
  amber: '0.706 0.325 0.035', // #B45309
  amberSoft: '0.996 0.953 0.780', // #FEF3C7
  violet: '0.427 0.157 0.851', // #6D28D9
  white: '1 1 1',
} as const;

interface PdfLinkAnnotation {
  rect: [number, number, number, number];
  uri: string;
}

interface ReportPage {
  commands: string[];
  annotations: PdfLinkAnnotation[];
}

function drawDevTrackLogo(
  cmds: string[],
  x: number,
  y: number,
  size: number,
  variant: 'header' | 'watermark'
): void {
  const s = size;
  if (variant === 'watermark') {
    // Subtle translucent centered geometric DevTrack emblem + DEVTRACK mark
    cmds.push('q');
    cmds.push('/GS_WM gs');
    cmds.push(`${PALETTE.navy} RG ${PALETTE.navy} rg`);
    cmds.push(`${(s * 0.038).toFixed(2)} w`);
    // Outer hexagon-chamfered frame
    const inset = s * 0.12;
    cmds.push(
      `${(x + inset).toFixed(2)} ${y.toFixed(2)} m ` +
        `${(x + s - inset).toFixed(2)} ${y.toFixed(2)} l ` +
        `${(x + s).toFixed(2)} ${(y + inset).toFixed(2)} l ` +
        `${(x + s).toFixed(2)} ${(y + s - inset).toFixed(2)} l ` +
        `${(x + s - inset).toFixed(2)} ${(y + s).toFixed(2)} l ` +
        `${(x + inset).toFixed(2)} ${(y + s).toFixed(2)} l ` +
        `${x.toFixed(2)} ${(y + s - inset).toFixed(2)} l ` +
        `${x.toFixed(2)} ${(y + inset).toFixed(2)} l h S`
    );
    // Geometric D + chevron node inside emblem
    cmds.push(`${PALETTE.teal} RG ${PALETTE.teal} rg`);
    cmds.push(`${(s * 0.05).toFixed(2)} w`);
    cmds.push(
      `${(x + s * 0.28).toFixed(2)} ${(y + s * 0.26).toFixed(2)} m ` +
        `${(x + s * 0.28).toFixed(2)} ${(y + s * 0.74).toFixed(2)} l ` +
        `${(x + s * 0.56).toFixed(2)} ${(y + s * 0.74).toFixed(2)} l ` +
        `${(x + s * 0.74).toFixed(2)} ${(y + s * 0.56).toFixed(2)} l ` +
        `${(x + s * 0.74).toFixed(2)} ${(y + s * 0.44).toFixed(2)} l ` +
        `${(x + s * 0.56).toFixed(2)} ${(y + s * 0.26).toFixed(2)} l h S`
    );
    // Rising progress node bars inside mark
    cmds.push(
      `${(x + s * 0.39).toFixed(2)} ${(y + s * 0.40).toFixed(2)} ${(s * 0.20).toFixed(2)} ${(s * 0.055).toFixed(2)} re f`
    );
    cmds.push(
      `${(x + s * 0.39).toFixed(2)} ${(y + s * 0.52).toFixed(2)} ${(s * 0.14).toFixed(2)} ${(s * 0.055).toFixed(2)} re f`
    );
    // Subtle DEVTRACK label beneath centered watermark
    cmds.push(`${PALETTE.navy} rg`);
    cmds.push(
      `BT /F2 26 Tf ${(x + s * 0.5 - 73).toFixed(2)} ${(y - 34).toFixed(2)} Td (D E V T R A C K) Tj ET`
    );
    cmds.push(
      `BT /F1 9.5 Tf ${(x + s * 0.5 - 69).toFixed(2)} ${(y - 50).toFixed(2)} Td (PROJECT ARCHITECTURE & REPORT) Tj ET`
    );
    cmds.push('/GS_FULL gs');
    cmds.push('Q');
    return;
  }

  // Crisp corporate badge icon for header
  cmds.push('q');
  cmds.push(`${PALETTE.teal} rg`);
  cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${s.toFixed(2)} ${s.toFixed(2)} re f`);
  cmds.push(`${PALETTE.white} RG ${PALETTE.white} rg`);
  cmds.push(`${Math.max(1.2, s * 0.085).toFixed(2)} w`);
  cmds.push(
    `${(x + s * 0.28).toFixed(2)} ${(y + s * 0.24).toFixed(2)} m ` +
      `${(x + s * 0.28).toFixed(2)} ${(y + s * 0.76).toFixed(2)} l ` +
      `${(x + s * 0.54).toFixed(2)} ${(y + s * 0.76).toFixed(2)} l ` +
      `${(x + s * 0.74).toFixed(2)} ${(y + s * 0.58).toFixed(2)} l ` +
      `${(x + s * 0.74).toFixed(2)} ${(y + s * 0.42).toFixed(2)} l ` +
      `${(x + s * 0.54).toFixed(2)} ${(y + s * 0.24).toFixed(2)} l h S`
  );
  cmds.push(
    `${(x + s * 0.39).toFixed(2)} ${(y + s * 0.46).toFixed(2)} ${(s * 0.18).toFixed(2)} ${(s * 0.08).toFixed(2)} re f`
  );
  cmds.push('Q');
}

function getStatusAccentRgb(status: Project['status']): string {
  switch (status) {
    case 'completed':
      return PALETTE.teal;
    case 'in_progress':
      return '0.008 0.518 0.780'; // #0284C7
    case 'upcoming':
      return PALETTE.amber;
    case 'archived':
      return PALETTE.violet;
    case 'dropped':
      return PALETTE.muted;
  }
}

export function buildProjectReportPdfBytes(
  project: Project,
  attachments: Attachment[]
): Uint8Array {
  const pages: ReportPage[] = [];
  const exportDateStr = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const shortTitle =
    project.title.length > 48
      ? `${project.title.slice(0, 45).trimEnd()}...`
      : project.title;

  let curPage!: ReportPage;
  let y = A4_H;

  const initPage = (isFirst: boolean) => {
    curPage = { commands: [], annotations: [] };
    pages.push(curPage);

    // 1. Centered subtle watermark drawn FIRST on every page
    const wmSize = 164;
    drawDevTrackLogo(
      curPage.commands,
      (A4_W - wmSize) / 2,
      (A4_H - wmSize) / 2 + 12,
      wmSize,
      'watermark'
    );

    if (isFirst) {
      // Dark Navy top corporate banner
      const bannerH = 64;
      const bannerY = A4_H - bannerH;
      curPage.commands.push(
        `${PALETTE.navy} rg 0 ${bannerY.toFixed(2)} ${A4_W.toFixed(2)} ${bannerH.toFixed(2)} re f`
      );
      // Teal bottom accent stripe
      curPage.commands.push(
        `${PALETTE.teal} rg 0 ${(bannerY - 3).toFixed(2)} ${A4_W.toFixed(2)} 3.00 re f`
      );

      drawDevTrackLogo(curPage.commands, MARGIN_L, bannerY + 16, 32, 'header');

      curPage.commands.push(
        `BT ${PALETTE.white} rg /F2 13.5 Tf ${(MARGIN_L + 42).toFixed(2)} ${(bannerY + 34).toFixed(2)} Td (DEVTRACK) Tj ET`
      );
      curPage.commands.push(
        `BT 0.749 0.827 0.898 rg /F1 8.5 Tf ${(MARGIN_L + 42).toFixed(2)} ${(bannerY + 20).toFixed(2)} Td (TECHNICAL PROJECT REPORT) Tj ET`
      );

      const dateLabel = `Generated ${toAsciiSafe(exportDateStr)}`;
      const dateWidth = approxTextWidth(dateLabel, 8.5, 'F1');
      curPage.commands.push(
        `BT 0.749 0.827 0.898 rg /F1 8.5 Tf ${(A4_W - MARGIN_R - dateWidth).toFixed(2)} ${(bannerY + 34).toFixed(2)} Td (${escapePdfString(dateLabel)}) Tj ET`
      );
      const idLabel = `Ref: ${toAsciiSafe(project.id.slice(0, 18))}`;
      const idWidth = approxTextWidth(idLabel, 8, 'F4');
      curPage.commands.push(
        `BT 0.565 0.690 0.780 rg /F4 8 Tf ${(A4_W - MARGIN_R - idWidth).toFixed(2)} ${(bannerY + 21).toFixed(2)} Td (${escapePdfString(idLabel)}) Tj ET`
      );

      y = bannerY - 24;
    } else {
      // Compact running corporate header on pages 2+
      const hdrY = A4_H - 42;
      drawDevTrackLogo(curPage.commands, MARGIN_L, hdrY + 4, 15, 'header');
      curPage.commands.push(
        `BT ${PALETTE.navy} rg /F2 8.5 Tf ${(MARGIN_L + 22).toFixed(2)} ${(hdrY + 8).toFixed(2)} Td (DEVTRACK PROJECT REPORT) Tj ET`
      );
      const rightHdr = toAsciiSafe(shortTitle);
      const rightHdrW = approxTextWidth(rightHdr, 8.5, 'F1');
      curPage.commands.push(
        `BT ${PALETTE.muted} rg /F1 8.5 Tf ${(A4_W - MARGIN_R - rightHdrW).toFixed(2)} ${(hdrY + 8).toFixed(2)} Td (${escapePdfString(rightHdr)}) Tj ET`
      );
      curPage.commands.push(
        `${PALETTE.teal} rg ${MARGIN_L} ${hdrY.toFixed(2)} 68 1.50 re f`
      );
      curPage.commands.push(
        `${PALETTE.border} rg ${(MARGIN_L + 68).toFixed(2)} ${hdrY.toFixed(2)} ${(CONTENT_W - 68).toFixed(2)} 0.75 re f`
      );
      y = TOP_START_Y_NEXT;
    }
  };

  const ensureSpace = (neededPt: number) => {
    if (y - neededPt < BOTTOM_SAFE_Y) {
      initPage(false);
    }
  };

  const drawTextLine = (
    text: string,
    x: number,
    baselineY: number,
    fontSize: number,
    fontKey: 'F1' | 'F2' | 'F3' | 'F4',
    colorRgb: string
  ) => {
    if (!text) return;
    curPage.commands.push(
      `BT ${colorRgb} rg /${fontKey} ${fontSize} Tf ${x.toFixed(2)} ${baselineY.toFixed(2)} Td (${escapePdfString(toAsciiSafe(text))}) Tj ET`
    );
  };

  initPage(true);

  // ============================================================================
  // Title Block & Status Strip
  // ============================================================================
  const titleLines = wrapTextToWidth(project.title, CONTENT_W, 18.5, 'F2');
  for (const tLine of titleLines) {
    ensureSpace(24);
    drawTextLine(tLine, MARGIN_L, y, 18.5, 'F2', PALETTE.navy);
    y -= 23;
  }
  y -= 2;

  const statusMeta = STATUS_META[project.status];
  const priorityMeta = PRIORITY_META[getProjectPriority(project)];
  const progressPct = getDisplayProgress(project);
  const statusRgb = getStatusAccentRgb(project.status);

  // Status badge + priority + progress summary strip
  ensureSpace(26);
  const badgeText = statusMeta.label.toUpperCase();
  const badgeW = Math.max(68, approxTextWidth(badgeText, 8, 'F2') + 18);
  curPage.commands.push(
    `${statusRgb} rg ${MARGIN_L} ${(y - 5).toFixed(2)} ${badgeW.toFixed(2)} 16.5 re f`
  );
  drawTextLine(badgeText, MARGIN_L + 9, y, 8, 'F2', PALETTE.white);

  const metaSub = `Priority: ${priorityMeta.label}   |   Completion: ${progressPct}%`;
  drawTextLine(metaSub, MARGIN_L + badgeW + 12, y, 9, 'F2', PALETTE.charcoal);
  y -= 18;

  curPage.commands.push(
    `${PALETTE.border} rg ${MARGIN_L} ${y.toFixed(2)} ${CONTENT_W.toFixed(2)} 0.75 re f`
  );
  y -= 16;

  // ============================================================================
  // Metadata Overview Grid (Strictly from real saved project fields)
  // ============================================================================
  interface MetaCell {
    label: string;
    value: string;
    highlight?: boolean;
  }

  const metaCells: MetaCell[] = [
    { label: 'PROJECT NAME', value: project.title },
    { label: 'PROJECT STATUS', value: statusMeta.label, highlight: true },
    { label: 'CREATED DATE', value: formatDate(project.createdAt) },
    { label: 'LAST UPDATED DATE', value: formatDate(project.updatedAt) },
    { label: 'PRIORITY', value: priorityMeta.label },
    { label: 'PROGRESS', value: `${progressPct}%` },
  ];

  if (project.startDate) {
    metaCells.push({
      label: 'START DATE',
      value: formatIsoDate(project.startDate),
    });
  }
  if (project.expectedCompletionDate) {
    metaCells.push({
      label: 'EXPECTED COMPLETION',
      value: formatIsoDate(project.expectedCompletionDate),
    });
  }
  if (project.actualCompletionDate) {
    metaCells.push({
      label: 'ACTUAL COMPLETION',
      value: formatIsoDate(project.actualCompletionDate),
      highlight: project.status === 'completed',
    });
  }

  const rowPairs: Array<[MetaCell, MetaCell | null]> = [];
  for (let i = 0; i < metaCells.length; i += 2) {
    rowPairs.push([metaCells[i], metaCells[i + 1] ?? null]);
  }

  const colW = (CONTENT_W - 14) / 2;
  const cellPadX = 10;

  for (const [leftCell, rightCell] of rowPairs) {
    const leftValLines = wrapTextToWidth(leftCell.value, colW - cellPadX * 2, 9.5, 'F2');
    const rightValLines = rightCell
      ? wrapTextToWidth(rightCell.value, colW - cellPadX * 2, 9.5, 'F2')
      : [];
    const maxLines = Math.max(leftValLines.length, rightValLines.length, 1);
    const rowH = 18 + maxLines * 12.5 + 8;

    ensureSpace(rowH + 6);

    const drawCell = (cell: MetaCell, valLines: string[], cx: number) => {
      const boxBottom = y - rowH;
      curPage.commands.push(
        `${PALETTE.surface} rg ${cx.toFixed(2)} ${boxBottom.toFixed(2)} ${colW.toFixed(2)} ${rowH.toFixed(2)} re f`
      );
      curPage.commands.push(
        `${PALETTE.border} RG 0.6 w ${cx.toFixed(2)} ${boxBottom.toFixed(2)} ${colW.toFixed(2)} ${rowH.toFixed(2)} re S`
      );
      // Subtle teal left accent strip on highlighted cells
      if (cell.highlight) {
        curPage.commands.push(
          `${PALETTE.teal} rg ${cx.toFixed(2)} ${boxBottom.toFixed(2)} 2.5 ${rowH.toFixed(2)} re f`
        );
      }
      drawTextLine(cell.label, cx + cellPadX, y - 13, 7.2, 'F2', PALETTE.muted);
      let vy = y - 26;
      for (const vl of valLines) {
        drawTextLine(
          vl,
          cx + cellPadX,
          vy,
          9.5,
          'F2',
          cell.highlight ? PALETTE.tealDark : PALETTE.navy
        );
        vy -= 12.5;
      }
    };

    drawCell(leftCell, leftValLines, MARGIN_L);
    if (rightCell) {
      drawCell(rightCell, rightValLines, MARGIN_L + colW + 14);
    }
    y -= rowH + 6;
  }
  y -= 6;

  // ============================================================================
  // Status-Adapted Executive Highlight Card
  // ============================================================================
  const drawStatusHighlightCard = () => {
    if (project.status === 'completed') {
      const hasLinks = Boolean(project.githubUrl || project.deploymentUrl);
      const completionNote = project.actualCompletionDate
        ? `Completed on ${formatIsoDate(project.actualCompletionDate)}.`
        : 'Marked as Completed (100%).';

      const cardRows = 1 + (hasLinks ? 1 : 0);
      const cardH = 30 + cardRows * 15;
      ensureSpace(cardH + 10);
      const bottomY = y - cardH;
      curPage.commands.push(
        `${PALETTE.tealSoft} rg ${MARGIN_L} ${bottomY.toFixed(2)} ${CONTENT_W.toFixed(2)} ${cardH.toFixed(2)} re f`
      );
      curPage.commands.push(
        `${PALETTE.teal} rg ${MARGIN_L} ${bottomY.toFixed(2)} 3.5 ${cardH.toFixed(2)} re f`
      );
      drawTextLine(
        'DELIVERY & COMPLETION SUMMARY',
        MARGIN_L + 12,
        y - 14,
        8,
        'F2',
        PALETTE.tealDark
      );
      drawTextLine(completionNote, MARGIN_L + 12, y - 28, 9.5, 'F1', PALETTE.navy);

      if (hasLinks) {
        let linkCursorX = MARGIN_L + 12;
        const linkY = y - 43;
        if (project.githubUrl && isSafeHttpUrl(project.githubUrl)) {
          const label = 'Open GitHub Repository ->';
          const lw = approxTextWidth(label, 9, 'F2');
          drawTextLine(label, linkCursorX, linkY, 9, 'F2', PALETTE.tealDark);
          curPage.commands.push(
            `${PALETTE.tealDark} rg ${linkCursorX.toFixed(2)} ${(linkY - 1.5).toFixed(2)} ${lw.toFixed(2)} 0.65 re f`
          );
          curPage.annotations.push({
            rect: [linkCursorX, linkY - 3, linkCursorX + lw, linkY + 10],
            uri: project.githubUrl.trim(),
          });
          linkCursorX += lw + 22;
        }
        if (project.deploymentUrl && isSafeHttpUrl(project.deploymentUrl)) {
          const label = 'Open Live Deployment ->';
          const lw = approxTextWidth(label, 9, 'F2');
          drawTextLine(label, linkCursorX, linkY, 9, 'F2', PALETTE.tealDark);
          curPage.commands.push(
            `${PALETTE.tealDark} rg ${linkCursorX.toFixed(2)} ${(linkY - 1.5).toFixed(2)} ${lw.toFixed(2)} 0.65 re f`
          );
          curPage.annotations.push({
            rect: [linkCursorX, linkY - 3, linkCursorX + lw, linkY + 10],
            uri: project.deploymentUrl.trim(),
          });
        }
      }
      y = bottomY - 14;
      return;
    }

    if (project.status === 'in_progress' || project.status === 'upcoming') {
      const milestoneLines = project.currentMilestone
        ? wrapTextToWidth(`Milestone: ${project.currentMilestone}`, CONTENT_W - 24, 9, 'F2')
        : [];
      const descLines = project.progressDescription
        ? wrapTextToWidth(project.progressDescription, CONTENT_W - 24, 9, 'F1')
        : [];
      const extraLinesH = (milestoneLines.length + descLines.length) * 12.5;
      const cardH = 44 + extraLinesH;

      ensureSpace(cardH + 10);
      const bottomY = y - cardH;
      curPage.commands.push(
        `${PALETTE.surface} rg ${MARGIN_L} ${bottomY.toFixed(2)} ${CONTENT_W.toFixed(2)} ${cardH.toFixed(2)} re f`
      );
      curPage.commands.push(
        `${statusRgb} rg ${MARGIN_L} ${bottomY.toFixed(2)} 3.5 ${cardH.toFixed(2)} re f`
      );

      const headerTxt =
        project.status === 'upcoming'
          ? 'UPCOMING SCHEDULE & READINESS'
          : 'ACTIVE DEVELOPMENT PROGRESS';
      drawTextLine(headerTxt, MARGIN_L + 12, y - 14, 8, 'F2', PALETTE.navy);

      const rightInfo = project.expectedCompletionDate
        ? `Target: ${formatIsoDate(project.expectedCompletionDate)}   |   ${progressPct}%`
        : `${progressPct}% Complete`;
      const rightW = approxTextWidth(rightInfo, 8.5, 'F2');
      drawTextLine(
        rightInfo,
        A4_W - MARGIN_R - 12 - rightW,
        y - 14,
        8.5,
        'F2',
        PALETTE.tealDark
      );

      // Visual progress bar
      const barX = MARGIN_L + 12;
      const barY = y - 28;
      const barW = CONTENT_W - 24;
      curPage.commands.push(
        `${PALETTE.border} rg ${barX.toFixed(2)} ${barY.toFixed(2)} ${barW.toFixed(2)} 6 re f`
      );
      const fillW = Math.max(0, Math.min(barW, (barW * progressPct) / 100));
      if (fillW > 0) {
        curPage.commands.push(
          `${PALETTE.teal} rg ${barX.toFixed(2)} ${barY.toFixed(2)} ${fillW.toFixed(2)} 6 re f`
        );
      }

      let py = y - 42;
      for (const ml of milestoneLines) {
        drawTextLine(ml, MARGIN_L + 12, py, 9, 'F2', PALETTE.navy);
        py -= 12.5;
      }
      for (const dl of descLines) {
        drawTextLine(dl, MARGIN_L + 12, py, 9, 'F1', PALETTE.charcoal);
        py -= 12.5;
      }

      y = bottomY - 14;
      return;
    }

    // Dropped or Archived accurate notice
    const noticeMsg =
      project.status === 'archived'
        ? 'Status Notice: This project is currently Archived (long-term inactive reference record).'
        : 'Status Notice: This project is marked Dropped (preserved historical record; not completed).';
    const noticeLines = wrapTextToWidth(noticeMsg, CONTENT_W - 24, 9, 'F3');
    const cardH = 18 + noticeLines.length * 12.5;
    ensureSpace(cardH + 10);
    const bottomY = y - cardH;
    curPage.commands.push(
      `${PALETTE.surface} rg ${MARGIN_L} ${bottomY.toFixed(2)} ${CONTENT_W.toFixed(2)} ${cardH.toFixed(2)} re f`
    );
    curPage.commands.push(
      `${statusRgb} rg ${MARGIN_L} ${bottomY.toFixed(2)} 3.5 ${cardH.toFixed(2)} re f`
    );
    let ny = y - 15;
    for (const nl of noticeLines) {
      drawTextLine(nl, MARGIN_L + 12, ny, 9, 'F3', PALETTE.charcoal);
      ny -= 12.5;
    }
    y = bottomY - 14;
  };

  drawStatusHighlightCard();

  // ============================================================================
  // Section & Rich Paragraph / List / Link Rendering Helpers
  // ============================================================================

  const startSection = (code: string, title: string) => {
    // Prevent orphaned section headings by requiring room for heading + ~2 content lines
    ensureSpace(56);
    const pillW = 22;
    curPage.commands.push(
      `${PALETTE.navy} rg ${MARGIN_L} ${(y - 4).toFixed(2)} ${pillW} 15 re f`
    );
    drawTextLine(code, MARGIN_L + 7.5, y, 9, 'F2', PALETTE.white);
    drawTextLine(title.toUpperCase(), MARGIN_L + pillW + 9, y, 10.5, 'F2', PALETTE.navy);
    y -= 8;
    curPage.commands.push(
      `${PALETTE.teal} rg ${MARGIN_L} ${y.toFixed(2)} 54 1.5 re f`
    );
    curPage.commands.push(
      `${PALETTE.border} rg ${(MARGIN_L + 54).toFixed(2)} ${y.toFixed(2)} ${(CONTENT_W - 54).toFixed(2)} 0.75 re f`
    );
    y -= 15;
  };

  const renderRichTextBody = (rawText: string) => {
    const rawLines = rawText.replace(/\r\n/g, '\n').split('\n');
    let lastWasBlank = false;

    for (const originalLine of rawLines) {
      const trimmed = originalLine.trim();

      if (!trimmed) {
        if (!lastWasBlank) {
          y -= 6;
          lastWasBlank = true;
        }
        continue;
      }
      lastWasBlank = false;

      // Markdown Heading (#, ##, ###)
      const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
      if (hMatch) {
        const headingText = stripInlineMarkdown(hMatch[2]);
        const wrapped = wrapTextToWidth(headingText, CONTENT_W, 10, 'F2');
        ensureSpace(wrapped.length * 14 + 14);
        y -= 2;
        for (const seg of wrapped) {
          drawTextLine(seg, MARGIN_L, y, 10, 'F2', PALETTE.navyMid);
          y -= 14;
        }
        y -= 2;
        continue;
      }

      // Bullet item (- or *)
      const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
      if (bulletMatch) {
        const cleanItem = stripInlineMarkdown(bulletMatch[1]);
        const indentX = MARGIN_L + 14;
        const wrapped = wrapTextToWidth(cleanItem, CONTENT_W - 14, 9.5, 'F1');
        wrapped.forEach((seg, idx) => {
          ensureSpace(14);
          if (idx === 0) {
            curPage.commands.push(
              `${PALETTE.teal} rg ${(MARGIN_L + 4).toFixed(2)} ${(y + 2).toFixed(2)} 3.2 3.2 re f`
            );
          }
          drawTextLine(seg, indentX, y, 9.5, 'F1', PALETTE.charcoal);
          y -= 13.5;
        });
        y -= 1.5;
        continue;
      }

      // Numbered list / Step item ("1. ", "2. ", etc.)
      const numMatch = /^(\d+\.)\s+(.+)$/.exec(trimmed);
      if (numMatch) {
        const marker = numMatch[1];
        const cleanItem = stripInlineMarkdown(numMatch[2]);
        const indentX = MARGIN_L + 20;
        const wrapped = wrapTextToWidth(cleanItem, CONTENT_W - 20, 9.5, 'F1');
        wrapped.forEach((seg, idx) => {
          ensureSpace(14);
          if (idx === 0) {
            drawTextLine(marker, MARGIN_L + 2, y, 9.5, 'F2', PALETTE.tealDark);
          }
          drawTextLine(seg, indentX, y, 9.5, 'F1', PALETTE.charcoal);
          y -= 13.5;
        });
        y -= 1.5;
        continue;
      }

      // Blockquote ("> ")
      if (trimmed.startsWith('> ')) {
        const cleanQuote = stripInlineMarkdown(trimmed.slice(2));
        const wrapped = wrapTextToWidth(cleanQuote, CONTENT_W - 14, 9.5, 'F3');
        for (const seg of wrapped) {
          ensureSpace(14);
          curPage.commands.push(
            `${PALETTE.teal} rg ${(MARGIN_L + 3).toFixed(2)} ${(y - 2).toFixed(2)} 2 11.5 re f`
          );
          drawTextLine(seg, MARGIN_L + 12, y, 9.5, 'F3', PALETTE.muted);
          y -= 13.5;
        }
        continue;
      }

      // Standard paragraph line (preserves indentation if user indented steps)
      const leadingSpaces = originalLine.length - originalLine.trimStart().length;
      const extraIndent = Math.min(24, Math.floor(leadingSpaces / 2) * 8);
      const cleanPara = stripInlineMarkdown(trimmed);
      const wrapped = wrapTextToWidth(
        cleanPara,
        CONTENT_W - extraIndent,
        9.5,
        'F1'
      );
      for (const seg of wrapped) {
        ensureSpace(14);
        drawTextLine(seg, MARGIN_L + extraIndent, y, 9.5, 'F1', PALETTE.charcoal);
        y -= 13.8;
      }
    }
    y -= 10;
  };

  const renderClickableLinkRow = (label: string, url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return;
    const labelColW = 128;
    const urlX = MARGIN_L + labelColW;
    const urlMaxW = CONTENT_W - labelColW;
    const wrappedUrl = wrapTextToWidth(cleanUrl, urlMaxW, 8.8, 'F4');
    const safeLink = isSafeHttpUrl(cleanUrl);

    wrappedUrl.forEach((seg, idx) => {
      ensureSpace(15);
      if (idx === 0) {
        drawTextLine(label, MARGIN_L + 4, y, 9, 'F2', PALETTE.navy);
      }
      drawTextLine(seg, urlX, y, 8.8, 'F4', safeLink ? PALETTE.tealDark : PALETTE.charcoal);
      if (safeLink) {
        const segW = Math.min(urlMaxW, approxTextWidth(seg, 8.8, 'F4'));
        curPage.commands.push(
          `${PALETTE.tealDark} rg ${urlX.toFixed(2)} ${(y - 1.5).toFixed(2)} ${segW.toFixed(2)} 0.55 re f`
        );
        curPage.annotations.push({
          rect: [urlX, y - 3, urlX + segW, y + 10],
          uri: cleanUrl,
        });
      }
      y -= 13.5;
    });
    y -= 2;
  };

  // ============================================================================
  // Structured Content Sections A through G
  // ============================================================================

  // A. Problem Statement
  if (project.problemStatement.trim()) {
    startSection('A', 'Problem Statement');
    renderRichTextBody(project.problemStatement);
  }

  // B. Project Description
  if (project.description.trim()) {
    startSection('B', 'Project Description');
    renderRichTextBody(project.description);
  }

  // C. Working Flow
  if (project.workingFlow.trim()) {
    startSection('C', 'Working Flow');
    renderRichTextBody(project.workingFlow);
  }

  // D. Methodology
  if (project.implementationMethodology.trim()) {
    startSection('D', 'Methodology');
    renderRichTextBody(project.implementationMethodology);
  }

  // E. Technologies Used
  if (project.technologies.length > 0) {
    startSection('E', 'Technologies Used');
    // Render crisp badge pills wrapped across rows
    let rx = MARGIN_L;
    let rowActive = false;
    const pillH = 17;

    for (const tech of project.technologies) {
      const label = toAsciiSafe(tech.trim());
      if (!label) continue;
      const pillW = Math.min(CONTENT_W, approxTextWidth(label, 8.5, 'F2') + 16);

      if (rx + pillW > MARGIN_L + CONTENT_W && rowActive) {
        rx = MARGIN_L;
        y -= pillH + 6;
        rowActive = false;
      }

      if (!rowActive) {
        ensureSpace(pillH + 8);
        rowActive = true;
      }

      const bottom = y - 12;
      curPage.commands.push(
        `${PALETTE.tealSoft} rg ${rx.toFixed(2)} ${bottom.toFixed(2)} ${pillW.toFixed(2)} ${pillH} re f`
      );
      curPage.commands.push(
        `${PALETTE.teal} RG 0.55 w ${rx.toFixed(2)} ${bottom.toFixed(2)} ${pillW.toFixed(2)} ${pillH} re S`
      );
      drawTextLine(label, rx + 8, y - 7, 8.5, 'F2', PALETTE.tealDark);
      rx += pillW + 6;
    }
    if (rowActive) {
      y -= pillH + 14;
    }
  }

  // F. Project Links (Clickable URI Annotations)
  const hasLinksSection = Boolean(
    project.githubUrl.trim() ||
      project.deploymentUrl.trim() ||
      project.driveUrl.trim() ||
      project.referenceUrls.length > 0
  );
  if (hasLinksSection) {
    startSection('F', 'Project Links');
    if (project.githubUrl.trim()) {
      renderClickableLinkRow('GitHub Repository:', project.githubUrl);
    }
    if (project.deploymentUrl.trim()) {
      renderClickableLinkRow('Live Demo / Deploy:', project.deploymentUrl);
    }
    if (project.driveUrl.trim()) {
      renderClickableLinkRow('Google Drive Link:', project.driveUrl);
    }
    project.referenceUrls.forEach((refUrl, idx) => {
      if (refUrl.trim()) {
        renderClickableLinkRow(
          project.referenceUrls.length === 1
            ? 'Reference Link:'
            : `Reference Link ${idx + 1}:`,
          refUrl
        );
      }
    });
    y -= 8;
  }

  // G. Additional Information (Notes, Milestone/Progress details, Attachments)
  const hasMilestoneDetails = Boolean(
    project.currentMilestone?.trim() || project.progressDescription?.trim()
  );
  const hasNotes = Boolean(project.notes.trim());
  const hasAttachments = attachments.length > 0;

  if (hasNotes || hasMilestoneDetails || hasAttachments) {
    startSection('G', 'Additional Information');

    if (hasMilestoneDetails) {
      ensureSpace(28);
      drawTextLine('Milestones & Progress Details', MARGIN_L, y, 9.8, 'F2', PALETTE.navy);
      y -= 14;
      if (project.currentMilestone?.trim()) {
        renderRichTextBody(`- Current Milestone: ${project.currentMilestone.trim()}`);
      }
      if (project.progressDescription?.trim()) {
        renderRichTextBody(`- Progress Summary: ${project.progressDescription.trim()}`);
      }
      if (project.progressUpdatedAt?.trim()) {
        const dtLabel = new Date(project.progressUpdatedAt).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
        renderRichTextBody(`- Progress Last Updated: ${dtLabel}`);
      }
    }

    if (hasNotes) {
      ensureSpace(26);
      drawTextLine('Notes', MARGIN_L, y, 9.8, 'F2', PALETTE.navy);
      y -= 14;
      renderRichTextBody(project.notes);
    }

    if (hasAttachments) {
      ensureSpace(26);
      drawTextLine(
        `Project Documents & Attachments (${attachments.length})`,
        MARGIN_L,
        y,
        9.8,
        'F2',
        PALETTE.navy
      );
      y -= 14;

      for (const att of attachments) {
        const metaStr = `${att.mimeType}, ${formatHumanBytes(att.fileSize)}`;
        const lineText = `${att.fileName} (${metaStr})`;
        const wrapped = wrapTextToWidth(lineText, CONTENT_W - 14, 9.2, 'F1');
        wrapped.forEach((seg, idx) => {
          ensureSpace(14);
          if (idx === 0) {
            curPage.commands.push(
              `${PALETTE.teal} rg ${(MARGIN_L + 4).toFixed(2)} ${(y + 2).toFixed(2)} 3.2 3.2 re f`
            );
          }
          drawTextLine(seg, MARGIN_L + 14, y, 9.2, 'F1', PALETTE.charcoal);
          y -= 13;
        });

        if (att.downloadUrl && isSafeHttpUrl(att.downloadUrl)) {
          ensureSpace(14);
          const linkLabel = 'Download Attachment File ->';
          const lw = approxTextWidth(linkLabel, 8.2, 'F2');
          drawTextLine(linkLabel, MARGIN_L + 14, y, 8.2, 'F2', PALETTE.tealDark);
          curPage.commands.push(
            `${PALETTE.tealDark} rg ${(MARGIN_L + 14).toFixed(2)} ${(y - 1.2).toFixed(2)} ${lw.toFixed(2)} 0.55 re f`
          );
          curPage.annotations.push({
            rect: [MARGIN_L + 14, y - 3, MARGIN_L + 14 + lw, y + 9],
            uri: att.downloadUrl.trim(),
          });
          y -= 13;
        }
      }
      y -= 6;
    }
  }

  // ============================================================================
  // Two-Pass Footer & Page Numbering ("Page X of Y") + PDF Serialization
  // ============================================================================
  const totalPages = pages.length;
  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    // Footer horizontal divider
    page.commands.push(
      `${PALETTE.border} rg ${MARGIN_L} 42 ${CONTENT_W.toFixed(2)} 0.75 re f`
    );
    const leftFooter = `DevTrack · Personal Project & Ideas Hub · ${toAsciiSafe(exportDateStr)}`;
    page.commands.push(
      `BT ${PALETTE.muted} rg /F1 8 Tf ${MARGIN_L} 28 Td (${escapePdfString(leftFooter)}) Tj ET`
    );
    const pageStr = `Page ${pageNum} of ${totalPages}`;
    const pageStrW = approxTextWidth(pageStr, 8, 'F2');
    page.commands.push(
      `BT ${PALETTE.navyMid} rg /F2 8 Tf ${(A4_W - MARGIN_R - pageStrW).toFixed(2)} 28 Td (${pageStr}) Tj ET`
    );
  });

  // Assemble PDF 1.4 Objects
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  objects.push(''); // 1: Catalog
  objects.push(''); // 2: Pages
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); // 3: /F1
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'); // 4: /F2
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>'); // 5: /F3
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'); // 6: /F4
  objects.push('<< /Type /ExtGState /ca 0.055 /CA 0.055 >>'); // 7: /GS_WM
  objects.push('<< /Type /ExtGState /ca 1 /CA 1 >>'); // 8: /GS_FULL

  for (const page of pages) {
    const annotObjNums: number[] = [];
    for (const annot of page.annotations) {
      const annotNum = objects.length + 1;
      annotObjNums.push(annotNum);
      const [x1, y1, x2, y2] = annot.rect;
      objects.push(
        `<< /Type /Annot /Subtype /Link /Rect [${x1.toFixed(2)} ${y1.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}] /Border [0 0 0] /A << /Type /Action /S /URI /URI (${escapePdfString(toAsciiSafe(annot.uri))}) >> >>`
      );
    }

    const pageNum = objects.length + 1;
    const contentNum = pageNum + 1;
    pageObjNums.push(pageNum);

    const streamBody = page.commands.join('\n');
    const annotsEntry =
      annotObjNums.length > 0
        ? ` /Annots [${annotObjNums.map((n) => `${n} 0 R`).join(' ')}]`
        : '';

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> /ExtGState << /GS_WM 7 0 R /GS_FULL 8 0 R >> >>${annotsEntry} /Contents ${contentNum} 0 R >>`
    );
    objects.push(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`
    );
  }

  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export function exportProjectPdf(
  project: Project,
  attachments: Attachment[]
): void {
  const pdfBytes = buildProjectReportPdfBytes(project, attachments);
  const arrayBuf = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuf], { type: 'application/pdf' });
  triggerBlobDownload(blob, formatProjectReportFilename(project.title));
}
