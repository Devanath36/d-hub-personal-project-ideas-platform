import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { WorkspaceLandingSection, WorkspaceSettings, WorkspaceSettingsInput } from '../types';

const WORKSPACE_SETTINGS_COLLECTION = 'workspaceSettings';
const PRIMARY_SETTINGS_DOC_ID = 'primary';

const ALLOWED_LANDING_SECTIONS = new Set<WorkspaceLandingSection>([
  'dashboard',
  'projects_all',
  'ideas',
  'kanban',
  'assistant',
]);

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettingsInput = {
  workspaceName: 'D Hub Workspace',
  defaultLandingSection: 'dashboard',
  allowDemoAccess: true,
};

export function sanitizeWorkspaceSettingsInput(
  input: WorkspaceSettingsInput
): WorkspaceSettingsInput {
  const cleanName = input.workspaceName.trim().slice(0, 80) || 'D Hub Workspace';
  const landing = ALLOWED_LANDING_SECTIONS.has(input.defaultLandingSection)
    ? input.defaultLandingSection
    : 'dashboard';
  return {
    workspaceName: cleanName,
    defaultLandingSection: landing,
    allowDemoAccess: Boolean(input.allowDemoAccess),
  };
}

export async function loadPrimaryWorkspaceSettings(): Promise<WorkspaceSettings | null> {
  const path = `${WORKSPACE_SETTINGS_COLLECTION}/${PRIMARY_SETTINGS_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, WORKSPACE_SETTINGS_COLLECTION, PRIMARY_SETTINGS_DOC_ID));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ownerId: String(data.ownerId ?? ''),
      workspaceName: String(data.workspaceName ?? DEFAULT_WORKSPACE_SETTINGS.workspaceName),
      defaultLandingSection: ALLOWED_LANDING_SECTIONS.has(
        data.defaultLandingSection as WorkspaceLandingSection
      )
        ? (data.defaultLandingSection as WorkspaceLandingSection)
        : 'dashboard',
      allowDemoAccess:
        typeof data.allowDemoAccess === 'boolean' ? data.allowDemoAccess : true,
      updatedAt: data.updatedAt ?? null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function savePrimaryWorkspaceSettings(
  ownerId: string,
  input: WorkspaceSettingsInput
): Promise<void> {
  const path = `${WORKSPACE_SETTINGS_COLLECTION}/${PRIMARY_SETTINGS_DOC_ID}`;
  const clean = sanitizeWorkspaceSettingsInput(input);
  try {
    const ref = doc(db, WORKSPACE_SETTINGS_COLLECTION, PRIMARY_SETTINGS_DOC_ID);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId,
        workspaceName: clean.workspaceName,
        defaultLandingSection: clean.defaultLandingSection,
        allowDemoAccess: clean.allowDemoAccess,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        workspaceName: clean.workspaceName,
        defaultLandingSection: clean.defaultLandingSection,
        allowDemoAccess: clean.allowDemoAccess,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
