import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BackupDuplicateStrategy,
  BookmarkCategory,
  LIMITS,
  ProjectPriority,
  ProjectStatus,
  TechCategory,
} from '../types';
import {
  BOOKMARK_CATEGORIES,
  PROJECT_STATUS_OPTIONS,
  TECH_CATEGORIES,
  clampProgress,
  normalizeOptionalDateInput,
  sanitizeStringList,
  sanitizeUrlInput,
} from '../utils/validation';
import { recordActivity } from './activityService';

export interface ParsedBackupPayload {
  backupVersion: string;
  exportedAt: string;
  projects: Record<string, unknown>[];
  ideas: Record<string, unknown>[];
  technologies: Record<string, unknown>[];
  personalNotes: Record<string, unknown>[];
  bookmarks: Record<string, unknown>[];
  attachmentsCount: number;
  duplicateIds: {
    projects: number;
    ideas: number;
    technologies: number;
    personalNotes: number;
    bookmarks: number;
  };
  warnings: string[];
}

export interface RestoreSummaryResult {
  restored: {
    projects: number;
    ideas: number;
    technologies: number;
    personalNotes: number;
    bookmarks: number;
  };
  skipped: {
    projects: number;
    ideas: number;
    technologies: number;
    personalNotes: number;
    bookmarks: number;
  };
}

function isValidDocId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function makeNewId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function parseAndValidateBackupJson(
  rawText: string,
  existingIds: {
    projectIds: Set<string>;
    ideaIds: Set<string>;
    technologyIds: Set<string>;
    noteIds: Set<string>;
    bookmarkIds: Set<string>;
  }
): ParsedBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup JSON must be a valid DevTrack backup object.');
  }

  const obj = parsed as Record<string, unknown>;
  const hasAnyArray =
    Array.isArray(obj.projects) ||
    Array.isArray(obj.ideas) ||
    Array.isArray(obj.technologies) ||
    Array.isArray(obj.personalNotes) ||
    Array.isArray(obj.bookmarks);

  if (!hasAnyArray) {
    throw new Error(
      'This JSON file does not contain any DevTrack collections (projects, ideas, technologies, personalNotes, or bookmarks).'
    );
  }

  const asObjectList = (val: unknown, label: string): Record<string, unknown>[] => {
    if (val === undefined) return [];
    if (!Array.isArray(val)) {
      throw new Error(`Invalid backup format: "${label}" must be an array.`);
    }
    return val.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item)
    );
  };

  const projects = asObjectList(obj.projects, 'projects');
  const ideas = asObjectList(obj.ideas, 'ideas');
  const technologies = asObjectList(obj.technologies, 'technologies');
  const personalNotes = asObjectList(obj.personalNotes, 'personalNotes');
  const bookmarks = asObjectList(obj.bookmarks, 'bookmarks');
  const attachments = asObjectList(obj.attachments, 'attachments');

  const countDupes = (items: Record<string, unknown>[], set: Set<string>) =>
    items.filter((item) => typeof item.id === 'string' && set.has(item.id)).length;

  const warnings: string[] = [];
  if (attachments.length > 0) {
    warnings.push(
      `This backup lists ${attachments.length} attachment metadata record(s). Binary file blobs stored in Firebase Storage/chunks are not embedded in JSON backups and must be re-uploaded if missing.`
    );
  }

  return {
    backupVersion: String(obj.backupVersion ?? '1.0'),
    exportedAt: String(obj.exportedAt ?? ''),
    projects,
    ideas,
    technologies,
    personalNotes,
    bookmarks,
    attachmentsCount: attachments.length,
    duplicateIds: {
      projects: countDupes(projects, existingIds.projectIds),
      ideas: countDupes(ideas, existingIds.ideaIds),
      technologies: countDupes(technologies, existingIds.technologyIds),
      personalNotes: countDupes(personalNotes, existingIds.noteIds),
      bookmarks: countDupes(bookmarks, existingIds.bookmarkIds),
    },
    warnings,
  };
}

export async function executeBackupRestore(
  ownerId: string,
  backup: ParsedBackupPayload,
  strategy: BackupDuplicateStrategy,
  existing: {
    projectIds: Set<string>;
    ideaIds: Set<string>;
    technologyIds: Set<string>;
    technologyNamesLower: Set<string>;
    noteIds: Set<string>;
    bookmarkIds: Set<string>;
  }
): Promise<RestoreSummaryResult> {
  const result: RestoreSummaryResult = {
    restored: {
      projects: 0,
      ideas: 0,
      technologies: 0,
      personalNotes: 0,
      bookmarks: 0,
    },
    skipped: {
      projects: 0,
      ideas: 0,
      technologies: 0,
      personalNotes: 0,
      bookmarks: 0,
    },
  };

  const activeTechIds = new Set(existing.technologyIds);
  const activeTechNames = new Set(existing.technologyNamesLower);
  const activeIdeaIds = new Set(existing.ideaIds);
  const activeProjectIds = new Set(existing.projectIds);
  const activeNoteIds = new Set(existing.noteIds);
  const activeBookmarkIds = new Set(existing.bookmarkIds);

  const ideaIdMap = new Map<string, string>();
  const projectIdMap = new Map<string, string>();

  // 1. Technologies
  for (const raw of backup.technologies) {
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const name = String(raw.name ?? '').trim().slice(0, LIMITS.TECH_ITEM_MAX);
    if (!name) continue;
    if (activeTechNames.has(name.toLowerCase())) {
      result.skipped.technologies += 1;
      continue;
    }

    const hasDupeId = rawId && activeTechIds.has(rawId);
    if (hasDupeId && strategy === 'skip') {
      result.skipped.technologies += 1;
      continue;
    }
    const targetId =
      !rawId || !isValidDocId(rawId) || hasDupeId ? makeNewId('tech') : rawId;
    const rawCat = String(raw.category ?? 'Other') as TechCategory;
    const category: TechCategory = TECH_CATEGORIES.includes(rawCat)
      ? rawCat
      : 'Other';

    try {
      await setDoc(doc(db, 'technologies', targetId), {
        ownerId,
        name,
        category,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      activeTechIds.add(targetId);
      activeTechNames.add(name.toLowerCase());
      result.restored.technologies += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `technologies/${targetId}`);
    }
  }

  // 2. Plan & Restore Ideas (create unconverted first, then link projects after projects exist)
  const pendingIdeaLinks: { ideaId: string; oldProjectId: string }[] = [];
  for (const raw of backup.ideas) {
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const hasDupeId = rawId && activeIdeaIds.has(rawId);
    if (hasDupeId && strategy === 'skip') {
      if (rawId) ideaIdMap.set(rawId, rawId);
      result.skipped.ideas += 1;
      continue;
    }

    const targetId =
      !rawId || !isValidDocId(rawId) || hasDupeId ? makeNewId('idea') : rawId;
    if (rawId) ideaIdMap.set(rawId, targetId);

    const title =
      String(raw.title ?? '').trim().slice(0, LIMITS.TITLE_MAX) || 'Restored Idea';
    const description =
      String(raw.description ?? '').trim().slice(0, LIMITS.DESCRIPTION_MAX) ||
      'Restored from backup';
    const problemStatement =
      String(raw.problemStatement ?? '').trim().slice(0, LIMITS.PROBLEM_MAX) ||
      'Restored from backup';

    try {
      await setDoc(doc(db, 'ideas', targetId), {
        ownerId,
        title,
        description,
        problemStatement,
        workingFlow: String(raw.workingFlow ?? '').trim().slice(0, LIMITS.FLOW_MAX),
        implementationMethodology: String(raw.implementationMethodology ?? '')
          .trim()
          .slice(0, LIMITS.METHODOLOGY_MAX),
        technologiesRequired: sanitizeStringList(
          Array.isArray(raw.technologiesRequired)
            ? raw.technologiesRequired.map(String)
            : [],
          LIMITS.TECH_MAX_ITEMS,
          LIMITS.TECH_ITEM_MAX
        ),
        referenceUrls: sanitizeStringList(
          Array.isArray(raw.referenceUrls)
            ? raw.referenceUrls
                .map((u) => sanitizeUrlInput(String(u)))
                .filter(Boolean)
            : [],
          LIMITS.REF_URL_MAX_ITEMS,
          LIMITS.URL_MAX
        ),
        notes: String(raw.notes ?? '').trim().slice(0, LIMITS.NOTES_MAX),
        isConverted: false,
        convertedProjectId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      activeIdeaIds.add(targetId);
      result.restored.ideas += 1;

      if (raw.isConverted && typeof raw.convertedProjectId === 'string' && raw.convertedProjectId.trim()) {
        pendingIdeaLinks.push({
          ideaId: targetId,
          oldProjectId: raw.convertedProjectId.trim(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `ideas/${targetId}`);
    }
  }

  // 3. Projects
  for (const raw of backup.projects) {
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const hasDupeId = rawId && activeProjectIds.has(rawId);
    if (hasDupeId && strategy === 'skip') {
      if (rawId) projectIdMap.set(rawId, rawId);
      result.skipped.projects += 1;
      continue;
    }

    const targetId =
      !rawId || !isValidDocId(rawId) || hasDupeId ? makeNewId('proj') : rawId;
    if (rawId) projectIdMap.set(rawId, targetId);

    const rawStatus = String(raw.status ?? 'in_progress') as ProjectStatus;
    const status: ProjectStatus = PROJECT_STATUS_OPTIONS.includes(rawStatus)
      ? rawStatus
      : 'in_progress';
    const rawPriority = String(raw.priority ?? 'medium') as ProjectPriority;
    const priority: ProjectPriority =
      rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low'
        ? rawPriority
        : 'medium';

    const rawSourceIdea = String(raw.sourceIdeaId ?? '').trim().slice(0, 128);
    const mappedIdea = ideaIdMap.get(rawSourceIdea) ?? rawSourceIdea;
    const sourceIdeaId =
      mappedIdea && activeIdeaIds.has(mappedIdea) ? mappedIdea : '';

    try {
      await setDoc(doc(db, 'projects', targetId), {
        ownerId,
        title:
          String(raw.title ?? '').trim().slice(0, LIMITS.TITLE_MAX) ||
          'Restored Project',
        description:
          String(raw.description ?? '').trim().slice(0, LIMITS.DESCRIPTION_MAX) ||
          'Restored from backup',
        problemStatement:
          String(raw.problemStatement ?? '').trim().slice(0, LIMITS.PROBLEM_MAX) ||
          'Restored from backup',
        status,
        priority,
        progressPercentage: clampProgress(
          typeof raw.progressPercentage === 'number'
            ? raw.progressPercentage
            : 0
        ),
        currentMilestone: String(raw.currentMilestone ?? '')
          .trim()
          .slice(0, LIMITS.MILESTONE_MAX),
        progressDescription: String(raw.progressDescription ?? '')
          .trim()
          .slice(0, LIMITS.PROGRESS_DESC_MAX),
        progressUpdatedAt: String(raw.progressUpdatedAt ?? '')
          .trim()
          .slice(0, LIMITS.PROGRESS_DATE_MAX),
        githubUrl: sanitizeUrlInput(String(raw.githubUrl ?? '')).slice(
          0,
          LIMITS.URL_MAX
        ),
        deploymentUrl: sanitizeUrlInput(String(raw.deploymentUrl ?? '')).slice(
          0,
          LIMITS.URL_MAX
        ),
        driveUrl: sanitizeUrlInput(String(raw.driveUrl ?? '')).slice(
          0,
          LIMITS.URL_MAX
        ),
        technologies: sanitizeStringList(
          Array.isArray(raw.technologies) ? raw.technologies.map(String) : [],
          LIMITS.TECH_MAX_ITEMS,
          LIMITS.TECH_ITEM_MAX
        ),
        notes: String(raw.notes ?? '').trim().slice(0, LIMITS.NOTES_MAX),
        workingFlow: String(raw.workingFlow ?? '').trim().slice(0, LIMITS.FLOW_MAX),
        implementationMethodology: String(raw.implementationMethodology ?? '')
          .trim()
          .slice(0, LIMITS.METHODOLOGY_MAX),
        referenceUrls: sanitizeStringList(
          Array.isArray(raw.referenceUrls)
            ? raw.referenceUrls
                .map((u) => sanitizeUrlInput(String(u)))
                .filter(Boolean)
            : [],
          LIMITS.REF_URL_MAX_ITEMS,
          LIMITS.URL_MAX
        ),
        sourceIdeaId,
        startDate: normalizeOptionalDateInput(String(raw.startDate ?? '')),
        expectedCompletionDate: normalizeOptionalDateInput(
          String(raw.expectedCompletionDate ?? '')
        ),
        actualCompletionDate: normalizeOptionalDateInput(
          String(raw.actualCompletionDate ?? '')
        ),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      activeProjectIds.add(targetId);
      result.restored.projects += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${targetId}`);
    }
  }

  // Link converted ideas where target project exists
  for (const link of pendingIdeaLinks) {
    const mappedProj = projectIdMap.get(link.oldProjectId) ?? link.oldProjectId;
    if (mappedProj && activeProjectIds.has(mappedProj)) {
      try {
        await updateDoc(doc(db, 'ideas', link.ideaId), {
          isConverted: true,
          convertedProjectId: mappedProj,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal if project wasn't restored
      }
    }
  }

  // 4. Personal Notes
  for (const raw of backup.personalNotes) {
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const hasDupeId = rawId && activeNoteIds.has(rawId);
    if (hasDupeId && strategy === 'skip') {
      result.skipped.personalNotes += 1;
      continue;
    }

    const targetId =
      !rawId || !isValidDocId(rawId) || hasDupeId ? makeNewId('note') : rawId;
    const rawProjId = String(raw.relatedProjectId ?? '').trim().slice(0, 128);
    const mappedProj = projectIdMap.get(rawProjId) ?? rawProjId;
    const relatedProjectId =
      mappedProj && activeProjectIds.has(mappedProj) ? mappedProj : '';

    try {
      await setDoc(doc(db, 'personalNotes', targetId), {
        ownerId,
        title:
          String(raw.title ?? '').trim().slice(0, LIMITS.TITLE_MAX) ||
          'Restored Note',
        content:
          String(raw.content ?? '').trim().slice(0, LIMITS.NOTE_CONTENT_MAX) ||
          'Restored from backup',
        category:
          String(raw.category ?? 'General')
            .trim()
            .slice(0, LIMITS.NOTE_CATEGORY_MAX) || 'General',
        relatedProjectId,
        tags: sanitizeStringList(
          Array.isArray(raw.tags) ? raw.tags.map(String) : [],
          LIMITS.TAG_MAX_ITEMS,
          LIMITS.TAG_ITEM_MAX
        ),
        pinned: Boolean(raw.pinned),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      activeNoteIds.add(targetId);
      result.restored.personalNotes += 1;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `personalNotes/${targetId}`
      );
    }
  }

  // 5. Bookmarks
  for (const raw of backup.bookmarks) {
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const hasDupeId = rawId && activeBookmarkIds.has(rawId);
    if (hasDupeId && strategy === 'skip') {
      result.skipped.bookmarks += 1;
      continue;
    }

    const targetId =
      !rawId || !isValidDocId(rawId) || hasDupeId ? makeNewId('bm') : rawId;
    const rawProjId = String(raw.relatedProjectId ?? '').trim().slice(0, 128);
    const mappedProj = projectIdMap.get(rawProjId) ?? rawProjId;
    const relatedProjectId =
      mappedProj && activeProjectIds.has(mappedProj) ? mappedProj : '';

    const rawIdeaId = String(raw.relatedIdeaId ?? '').trim().slice(0, 128);
    const mappedIdea = ideaIdMap.get(rawIdeaId) ?? rawIdeaId;
    const relatedIdeaId =
      mappedIdea && activeIdeaIds.has(mappedIdea) ? mappedIdea : '';

    const rawCat = String(raw.category ?? 'Other') as BookmarkCategory;
    const category: BookmarkCategory = BOOKMARK_CATEGORIES.includes(rawCat)
      ? rawCat
      : 'Other';
    const cleanUrl = sanitizeUrlInput(String(raw.url ?? 'https://example.com')).slice(
      0,
      LIMITS.BOOKMARK_URL_MAX
    );

    try {
      await setDoc(doc(db, 'bookmarks', targetId), {
        ownerId,
        title:
          String(raw.title ?? '').trim().slice(0, LIMITS.TITLE_MAX) ||
          'Restored Bookmark',
        url: /^https?:\/\/.+/.test(cleanUrl)
          ? cleanUrl
          : 'https://example.com',
        description: String(raw.description ?? '')
          .trim()
          .slice(0, LIMITS.BOOKMARK_DESC_MAX),
        category,
        tags: sanitizeStringList(
          Array.isArray(raw.tags) ? raw.tags.map(String) : [],
          LIMITS.TAG_MAX_ITEMS,
          LIMITS.TAG_ITEM_MAX
        ),
        relatedProjectId,
        relatedIdeaId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      activeBookmarkIds.add(targetId);
      result.restored.bookmarks += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `bookmarks/${targetId}`);
    }
  }

  const totalRestored =
    result.restored.projects +
    result.restored.ideas +
    result.restored.technologies +
    result.restored.personalNotes +
    result.restored.bookmarks;

  if (totalRestored > 0) {
    await recordActivity(ownerId, {
      activityType: 'backup_restored',
      title: 'Workspace Backup Restored',
      description: `Restored ${result.restored.projects} project(s), ${result.restored.ideas} idea(s), ${result.restored.personalNotes} note(s), ${result.restored.bookmarks} bookmark(s), and ${result.restored.technologies} technology item(s).`,
      entityType: 'project',
      entityId: 'backup_restore',
      entityName: 'Workspace Backup',
      previousValue: strategy,
      newValue: `${totalRestored} restored`,
    });
  }

  return result;
}
