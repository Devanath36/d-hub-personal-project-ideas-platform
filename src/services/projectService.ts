import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Attachment,
  LIMITS,
  Project,
  ProjectFormInput,
  ProjectPriority,
  ProjectStatus,
  UploadProgressItem,
} from '../types';
import {
  PRIORITY_META,
  STATUS_META,
  clampProgress,
  formatIsoDate,
  getProjectPriority,
  getTimestampMs,
  getTodayIsoDate,
  normalizeOptionalDateInput,
  sanitizeStringList,
  sanitizeUrlInput,
} from '../utils/validation';
import {
  buildFileKey,
  deleteAttachmentRecord,
  linkExistingAttachmentToParent,
  uploadAttachment,
} from './storageService';
import { recordActivity } from './activityService';

function generateProjectId(): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `proj_${rand}`;
}

function normalizeProjectPayload(
  ownerId: string,
  input: ProjectFormInput,
  previousProject?: Project
) {
  const nextProgress = clampProgress(input.progressPercentage);
  const nextMilestone = (input.currentMilestone ?? '')
    .trim()
    .slice(0, LIMITS.MILESTONE_MAX);
  const nextProgressDesc = (input.progressDescription ?? '')
    .trim()
    .slice(0, LIMITS.PROGRESS_DESC_MAX);

  const progressChanged =
    !previousProject ||
    clampProgress(previousProject.progressPercentage) !== nextProgress ||
    (previousProject.currentMilestone ?? '') !== nextMilestone ||
    (previousProject.progressDescription ?? '') !== nextProgressDesc;

  const progressUpdatedAt = progressChanged
    ? new Date().toISOString().slice(0, LIMITS.PROGRESS_DATE_MAX)
    : (previousProject?.progressUpdatedAt ?? '');

  return {
    ownerId,
    title: input.title.trim().slice(0, LIMITS.TITLE_MAX),
    description: input.description.trim().slice(0, LIMITS.DESCRIPTION_MAX),
    problemStatement: input.problemStatement.trim().slice(0, LIMITS.PROBLEM_MAX),
    status: input.status,
    priority: (input.priority || 'medium') as ProjectPriority,
    progressPercentage: nextProgress,
    currentMilestone: nextMilestone,
    progressDescription: nextProgressDesc,
    progressUpdatedAt,
    githubUrl: sanitizeUrlInput(input.githubUrl).slice(0, LIMITS.URL_MAX),
    deploymentUrl: sanitizeUrlInput(input.deploymentUrl).slice(0, LIMITS.URL_MAX),
    driveUrl: sanitizeUrlInput(input.driveUrl).slice(0, LIMITS.URL_MAX),
    technologies: sanitizeStringList(
      input.technologies,
      LIMITS.TECH_MAX_ITEMS,
      LIMITS.TECH_ITEM_MAX
    ),
    notes: input.notes.trim().slice(0, LIMITS.NOTES_MAX),
    workingFlow: input.workingFlow.trim().slice(0, LIMITS.FLOW_MAX),
    implementationMethodology: input.implementationMethodology
      .trim()
      .slice(0, LIMITS.METHODOLOGY_MAX),
    referenceUrls: sanitizeStringList(
      input.referenceUrls.map(sanitizeUrlInput).filter(Boolean),
      LIMITS.REF_URL_MAX_ITEMS,
      LIMITS.URL_MAX
    ),
    sourceIdeaId: input.sourceIdeaId.trim().slice(0, 128),
    startDate: normalizeOptionalDateInput(input.startDate),
    expectedCompletionDate: normalizeOptionalDateInput(
      input.expectedCompletionDate
    ),
    actualCompletionDate: normalizeOptionalDateInput(input.actualCompletionDate),
  };
}

export function subscribeProjects(
  ownerId: string,
  onData: (projects: Project[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Project[] = snapshot.docs
        .map((d) => {
          const data = d.data() as Omit<Project, 'id'>;
          return {
            id: d.id,
            ...data,
            priority: getProjectPriority({ priority: data.priority }),
            progressPercentage: clampProgress(data.progressPercentage),
            currentMilestone: data.currentMilestone ?? '',
            progressDescription: data.progressDescription ?? '',
            progressUpdatedAt: data.progressUpdatedAt ?? '',
            startDate: data.startDate ?? '',
            expectedCompletionDate: data.expectedCompletionDate ?? '',
            actualCompletionDate: data.actualCompletionDate ?? '',
          };
        })
        .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function normalizeProjectDoc(
  id: string,
  data: Omit<Project, 'id'>
): Project {
  return {
    id,
    ...data,
    priority: getProjectPriority({ priority: data.priority }),
    progressPercentage: clampProgress(data.progressPercentage),
    currentMilestone: data.currentMilestone ?? '',
    progressDescription: data.progressDescription ?? '',
    progressUpdatedAt: data.progressUpdatedAt ?? '',
    startDate: data.startDate ?? '',
    expectedCompletionDate: data.expectedCompletionDate ?? '',
    actualCompletionDate: data.actualCompletionDate ?? '',
  };
}

export async function fetchLatestProject(
  projectId: string
): Promise<Project | null> {
  const path = `projects/${projectId}`;
  const ref = doc(db, 'projects', projectId);
  try {
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) return null;
    return normalizeProjectDoc(snap.id, snap.data() as Omit<Project, 'id'>);
  } catch (serverErr) {
    try {
      const cachedSnap = await getDoc(ref);
      if (!cachedSnap.exists()) return null;
      return normalizeProjectDoc(
        cachedSnap.id,
        cachedSnap.data() as Omit<Project, 'id'>
      );
    } catch {
      handleFirestoreError(serverErr, OperationType.GET, path);
    }
  }
}

export async function createProject(
  ownerId: string,
  input: ProjectFormInput,
  newFiles: File[],
  carriedAttachments: Attachment[] = [],
  convertFromIdeaId?: string,
  onUploadProgress?: (item: UploadProgressItem) => void,
  sourceIdeaTitle?: string
): Promise<string> {
  const projectId = generateProjectId();
  const payload = normalizeProjectPayload(ownerId, input);
  const projectRef = doc(db, 'projects', projectId);

  if (convertFromIdeaId) {
    const batch = writeBatch(db);
    batch.set(projectRef, {
      ...payload,
      sourceIdeaId: convertFromIdeaId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ideaRef = doc(db, 'ideas', convertFromIdeaId);
    batch.update(ideaRef, {
      isConverted: true,
      convertedProjectId: projectId,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
    }
  } else {
    try {
      await setDoc(projectRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}`);
    }
  }

  for (const att of carriedAttachments) {
    await linkExistingAttachmentToParent(ownerId, 'project', projectId, att);
  }

  for (const file of newFiles) {
    const fileKey = buildFileKey(file);
    onUploadProgress?.({
      fileKey,
      fileName: file.name,
      percent: 0,
      status: 'uploading',
    });
    try {
      await uploadAttachment(ownerId, 'project', projectId, file, [], (pct) => {
        onUploadProgress?.({
          fileKey,
          fileName: file.name,
          percent: pct,
          status: 'uploading',
        });
      });
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 100,
        status: 'done',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 0,
        status: 'error',
        error: msg,
      });
      throw err;
    }
  }

  // Record activity only after primary operations succeed
  if (convertFromIdeaId) {
    await recordActivity(ownerId, {
      activityType: 'idea_converted',
      title: 'Idea Converted into Project',
      description: sourceIdeaTitle
        ? `Converted idea "${sourceIdeaTitle}" into project "${payload.title}".`
        : `Converted saved idea into project "${payload.title}".`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: 'Saved Idea',
      newValue: STATUS_META[payload.status].label,
    });
  } else {
    await recordActivity(ownerId, {
      activityType: 'project_created',
      title: 'Project Created',
      description: `Created project "${payload.title}" (${STATUS_META[payload.status].label}).`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: '',
      newValue: STATUS_META[payload.status].label,
    });
  }

  if (payload.expectedCompletionDate) {
    await recordActivity(ownerId, {
      activityType: 'project_deadline_added',
      title: 'Project Deadline Added',
      description: `Set expected completion date for "${payload.title}" to ${formatIsoDate(payload.expectedCompletionDate)}.`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: '',
      newValue: payload.expectedCompletionDate,
    });
  }

  return projectId;
}

export async function updateProject(
  ownerId: string,
  projectId: string,
  input: ProjectFormInput,
  newFiles: File[],
  existingAttachments: Attachment[] = [],
  onUploadProgress?: (item: UploadProgressItem) => void,
  previousProject?: Project
): Promise<void> {
  const payload = normalizeProjectPayload(ownerId, input, previousProject);
  const projectRef = doc(db, 'projects', projectId);
  try {
    await updateDoc(projectRef, {
      title: payload.title,
      description: payload.description,
      problemStatement: payload.problemStatement,
      status: payload.status,
      priority: payload.priority,
      progressPercentage: payload.progressPercentage,
      currentMilestone: payload.currentMilestone,
      progressDescription: payload.progressDescription,
      progressUpdatedAt: payload.progressUpdatedAt,
      githubUrl: payload.githubUrl,
      deploymentUrl: payload.deploymentUrl,
      driveUrl: payload.driveUrl,
      technologies: payload.technologies,
      notes: payload.notes,
      workingFlow: payload.workingFlow,
      implementationMethodology: payload.implementationMethodology,
      referenceUrls: payload.referenceUrls,
      startDate: payload.startDate,
      expectedCompletionDate: payload.expectedCompletionDate,
      actualCompletionDate: payload.actualCompletionDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
  }

  const projectAtts = existingAttachments.filter(
    (a) => a.parentType === 'project' && a.parentId === projectId
  );

  for (const file of newFiles) {
    const fileKey = buildFileKey(file);
    onUploadProgress?.({
      fileKey,
      fileName: file.name,
      percent: 0,
      status: 'uploading',
    });
    try {
      await uploadAttachment(
        ownerId,
        'project',
        projectId,
        file,
        projectAtts,
        (pct) => {
          onUploadProgress?.({
            fileKey,
            fileName: file.name,
            percent: pct,
            status: 'uploading',
          });
        }
      );
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 100,
        status: 'done',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 0,
        status: 'error',
        error: msg,
      });
      throw err;
    }
  }

  // Record granular activities after update succeeds
  if (!previousProject) {
    await recordActivity(ownerId, {
      activityType: 'project_updated',
      title: 'Project Updated',
      description: `Updated details for "${payload.title}".`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
    });
    return;
  }

  const prevStatus = previousProject.status;
  const nextStatus = payload.status;
  const prevPriority = getProjectPriority(previousProject);
  const nextPriority = payload.priority;
  const prevProgress = clampProgress(previousProject.progressPercentage);
  const nextProgress = payload.progressPercentage;
  const prevDeadline = previousProject.expectedCompletionDate ?? '';
  const nextDeadline = payload.expectedCompletionDate;

  const otherFieldsChanged =
    previousProject.title !== payload.title ||
    previousProject.description !== payload.description ||
    previousProject.problemStatement !== payload.problemStatement ||
    previousProject.githubUrl !== payload.githubUrl ||
    previousProject.deploymentUrl !== payload.deploymentUrl ||
    previousProject.driveUrl !== payload.driveUrl ||
    previousProject.workingFlow !== payload.workingFlow ||
    previousProject.implementationMethodology !==
      payload.implementationMethodology ||
    previousProject.notes !== payload.notes ||
    (previousProject.startDate ?? '') !== payload.startDate ||
    (previousProject.actualCompletionDate ?? '') !==
      payload.actualCompletionDate ||
    JSON.stringify(previousProject.technologies) !==
      JSON.stringify(payload.technologies) ||
    JSON.stringify(previousProject.referenceUrls) !==
      JSON.stringify(payload.referenceUrls) ||
    newFiles.length > 0;

  if (
    otherFieldsChanged ||
    (prevStatus === nextStatus &&
      prevDeadline === nextDeadline &&
      prevPriority === nextPriority &&
      prevProgress === nextProgress)
  ) {
    await recordActivity(ownerId, {
      activityType: 'project_updated',
      title: 'Project Updated',
      description: `Updated details for "${payload.title}".`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
    });
  }

  if (prevPriority !== nextPriority) {
    await recordActivity(ownerId, {
      activityType: 'project_priority_changed',
      title: 'Project Priority Changed',
      description: `Changed priority for "${payload.title}" from ${PRIORITY_META[prevPriority].label} to ${PRIORITY_META[nextPriority].label}.`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: PRIORITY_META[prevPriority].label,
      newValue: PRIORITY_META[nextPriority].label,
    });
  }

  if (
    prevProgress !== nextProgress ||
    (previousProject.currentMilestone ?? '') !== payload.currentMilestone
  ) {
    await recordActivity(ownerId, {
      activityType: 'project_progress_updated',
      title: 'Project Progress Updated',
      description: payload.currentMilestone
        ? `Updated "${payload.title}" progress to ${nextProgress}% (${payload.currentMilestone}).`
        : `Updated "${payload.title}" progress to ${nextProgress}%.`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: `${prevProgress}%`,
      newValue: `${nextProgress}%`,
    });
  }

  if (prevStatus !== nextStatus) {
    const prevLabel = STATUS_META[prevStatus].label;
    const nextLabel = STATUS_META[nextStatus].label;
    if (nextStatus === 'completed') {
      await recordActivity(ownerId, {
        activityType: 'project_completed',
        title: 'Project Completed',
        description: `Marked "${payload.title}" as Completed.`,
        entityType: 'project',
        entityId: projectId,
        entityName: payload.title,
        previousValue: prevLabel,
        newValue: nextLabel,
      });
    } else if (nextStatus === 'dropped') {
      await recordActivity(ownerId, {
        activityType: 'project_dropped',
        title: 'Project Dropped',
        description: `Moved "${payload.title}" to Dropped.`,
        entityType: 'project',
        entityId: projectId,
        entityName: payload.title,
        previousValue: prevLabel,
        newValue: nextLabel,
      });
    } else {
      await recordActivity(ownerId, {
        activityType: 'project_status_changed',
        title: 'Project Status Changed',
        description: `Changed "${payload.title}" status from ${prevLabel} to ${nextLabel}.`,
        entityType: 'project',
        entityId: projectId,
        entityName: payload.title,
        previousValue: prevLabel,
        newValue: nextLabel,
      });
    }
  }

  if (!prevDeadline && nextDeadline) {
    await recordActivity(ownerId, {
      activityType: 'project_deadline_added',
      title: 'Project Deadline Added',
      description: `Added deadline ${formatIsoDate(nextDeadline)} for "${payload.title}".`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: '',
      newValue: nextDeadline,
    });
  } else if (prevDeadline && nextDeadline && prevDeadline !== nextDeadline) {
    await recordActivity(ownerId, {
      activityType: 'project_deadline_updated',
      title: 'Project Deadline Updated',
      description: `Updated deadline for "${payload.title}" from ${formatIsoDate(prevDeadline)} to ${formatIsoDate(nextDeadline)}.`,
      entityType: 'project',
      entityId: projectId,
      entityName: payload.title,
      previousValue: prevDeadline,
      newValue: nextDeadline,
    });
  }
}

export async function updateProjectStatus(
  ownerId: string,
  project: Project,
  status: ProjectStatus
): Promise<void> {
  const path = `projects/${project.id}`;
  const updateFields: {
    status: ProjectStatus;
    updatedAt: ReturnType<typeof serverTimestamp>;
    actualCompletionDate?: string;
  } = {
    status,
    updatedAt: serverTimestamp(),
  };

  if (status === 'completed' && !project.actualCompletionDate) {
    updateFields.actualCompletionDate = getTodayIsoDate();
  }

  try {
    await updateDoc(doc(db, 'projects', project.id), updateFields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (project.status !== status) {
    const prevLabel = STATUS_META[project.status].label;
    const nextLabel = STATUS_META[status].label;

    if (status === 'completed') {
      await recordActivity(ownerId, {
        activityType: 'project_completed',
        title: 'Project Completed',
        description: `Marked "${project.title}" as Completed.`,
        entityType: 'project',
        entityId: project.id,
        entityName: project.title,
        previousValue: prevLabel,
        newValue: nextLabel,
      });
    } else if (status === 'dropped') {
      await recordActivity(ownerId, {
        activityType: 'project_dropped',
        title: 'Project Dropped',
        description: `Moved "${project.title}" to Dropped.`,
        entityType: 'project',
        entityId: project.id,
        entityName: project.title,
        previousValue: prevLabel,
        newValue: nextLabel,
      });
    } else {
      await recordActivity(ownerId, {
        activityType: 'project_status_changed',
        title: 'Project Status Changed',
        description: `Changed "${project.title}" status from ${prevLabel} to ${nextLabel}.`,
        entityType: 'project',
        entityId: project.id,
        entityName: project.title,
        previousValue: prevLabel,
        newValue: nextLabel,
      });
    }
  }
}

export async function updateProjectPriority(
  ownerId: string,
  project: Project,
  priority: ProjectPriority
): Promise<void> {
  const prevPriority = getProjectPriority(project);
  if (prevPriority === priority) return;

  const path = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      priority,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await recordActivity(ownerId, {
    activityType: 'project_priority_changed',
    title: 'Project Priority Changed',
    description: `Changed priority for "${project.title}" from ${PRIORITY_META[prevPriority].label} to ${PRIORITY_META[priority].label}.`,
    entityType: 'project',
    entityId: project.id,
    entityName: project.title,
    previousValue: PRIORITY_META[prevPriority].label,
    newValue: PRIORITY_META[priority].label,
  });
}

export async function updateProjectProgress(
  ownerId: string,
  project: Project,
  progress: {
    progressPercentage: number;
    currentMilestone: string;
    progressDescription: string;
  }
): Promise<void> {
  const prevProgress = clampProgress(project.progressPercentage);
  const nextProgress = clampProgress(progress.progressPercentage);
  const nextMilestone = progress.currentMilestone
    .trim()
    .slice(0, LIMITS.MILESTONE_MAX);
  const nextDesc = progress.progressDescription
    .trim()
    .slice(0, LIMITS.PROGRESS_DESC_MAX);
  const progressUpdatedAt = new Date()
    .toISOString()
    .slice(0, LIMITS.PROGRESS_DATE_MAX);

  // IMPORTANT: Reaching 100% progress must NOT auto-mark status as 'completed'.
  const path = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      progressPercentage: nextProgress,
      currentMilestone: nextMilestone,
      progressDescription: nextDesc,
      progressUpdatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await recordActivity(ownerId, {
    activityType: 'project_progress_updated',
    title: 'Project Progress Updated',
    description: nextMilestone
      ? `Updated "${project.title}" progress to ${nextProgress}% (${nextMilestone}).`
      : `Updated "${project.title}" progress to ${nextProgress}%.`,
    entityType: 'project',
    entityId: project.id,
    entityName: project.title,
    previousValue: `${prevProgress}%`,
    newValue: `${nextProgress}%`,
  });
}

export async function deleteProject(
  ownerId: string,
  projectId: string,
  allAttachments: Attachment[]
): Promise<void> {
  const projectAttachments = allAttachments.filter(
    (a) => a.parentType === 'project' && a.parentId === projectId
  );

  let remaining = [...allAttachments];
  for (const att of projectAttachments) {
    await deleteAttachmentRecord(ownerId, att, remaining);
    remaining = remaining.filter((a) => a.id !== att.id);
  }

  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
