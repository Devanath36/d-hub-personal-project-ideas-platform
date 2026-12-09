import { Timestamp } from 'firebase/firestore';

export type ProjectStatus =
  | 'completed'
  | 'in_progress'
  | 'upcoming'
  | 'archived'
  | 'dropped';

export type ParentType = 'project' | 'idea';

export type TechCategory =
  | 'Frontend'
  | 'Backend'
  | 'Programming Languages'
  | 'Database'
  | 'Cloud & Deployment'
  | 'Tools & Platforms'
  | 'Other';

export type BookmarkCategory =
  | 'GitHub Repositories'
  | 'Documentation'
  | 'Tutorials'
  | 'APIs'
  | 'Learning Resources'
  | 'Tools'
  | 'Other';

export type TrashRecordType = 'project' | 'idea' | 'note' | 'bookmark';

export type BackupDuplicateStrategy = 'skip' | 'create_new_id';

export type NavSection =
  | 'dashboard'
  | 'ideas'
  | 'projects_all'
  | 'kanban'
  | 'projects_timeline'
  | 'calendar'
  | 'projects_completed'
  | 'projects_in_progress'
  | 'projects_upcoming'
  | 'projects_archived'
  | 'projects_dropped'
  | 'ai_chat'
  | 'dbot_compare'
  | 'settings_profile'
  | 'settings_security'
  | 'settings_sessions'
  | 'settings_permissions'
  | 'settings_about'
  | 'backup'
  | 'trash';

export type AccountRole = 'admin' | 'member';

export interface AccountPermissions {
  role: AccountRole;
  isAdmin: boolean;
  canManageProjects: boolean;
  canManageIdeas: boolean;
  canManageWorkflowBoard: boolean;
  canUseAssistant: boolean;
  canManageAppSettings: boolean;
  canManageAccountSettings: boolean;
}

export interface MfaFeatureFlags {
  smsMfaEnabled: boolean;
}

export type MfaFactorType = 'sms';

export interface MfaChallengeHint {
  uid: string;
  factorId: string;
  phoneNumber?: string;
  displayName?: string;
}

export interface MfaEnrolledFactorSummary {
  uid: string;
  factorId: string;
  displayName: string;
  phoneNumber?: string;
  enrollmentTime?: string;
}

export interface MfaChallengeState {
  required: boolean;
  verificationId: string | null;
  hints: MfaChallengeHint[];
  selectedHintIndex: number;
  sendingCode: boolean;
  verifyingCode: boolean;
  error: string | null;
}

export interface AuthSessionInfo {
  uid: string;
  email: string;
  role: AccountRole;
  permissions: AccountPermissions;
  features?: MfaFeatureFlags;
}

export type AuthProviderId =
  | 'password'
  | 'google.com'
  | 'github.com'
  | 'oidc.linkedin'
  | 'firebase';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  photoUrl: string;
  authProvider: AuthProviderId;
  emailVerified: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  lastLoginAt: Timestamp | null;
}

export type WorkspaceLandingSection =
  | 'dashboard'
  | 'projects_all'
  | 'ideas'
  | 'kanban'
  | 'assistant';

export interface WorkspaceSettings {
  ownerId: string;
  workspaceName: string;
  defaultLandingSection: WorkspaceLandingSection;
  updatedAt: Timestamp | null;
}

export interface WorkspaceSettingsInput {
  workspaceName: string;
  defaultLandingSection: WorkspaceLandingSection;
}

export type ActivityType =
  | 'project_created'
  | 'project_updated'
  | 'project_status_changed'
  | 'project_completed'
  | 'project_dropped'
  | 'project_progress_updated'
  | 'idea_created'
  | 'idea_updated'
  | 'idea_deleted'
  | 'idea_converted'
  | 'project_deadline_added'
  | 'project_deadline_updated'
  | 'record_trashed'
  | 'record_restored'
  | 'record_deleted_permanently'
  | 'backup_restored';

export interface ActivityRecord {
  id: string;
  ownerId: string;
  activityType: ActivityType;
  title: string;
  description: string;
  entityType: ParentType;
  entityId: string;
  entityName: string;
  previousValue: string;
  newValue: string;
  createdAt: Timestamp | null;
}

export type AssistantContextMode =
  | 'workspace'
  | 'project'
  | 'idea'
  | 'compare_projects'
  | 'compare_ideas';

export interface AssistantContextSelection {
  mode: AssistantContextMode;
  projectId: string;
  ideaId: string;
  compareProjectIdA: string;
  compareProjectIdB: string;
  compareIdeaIdA: string;
  compareIdeaIdB: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  error?: boolean;
}

export interface DbotChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  contextSelection: AssistantContextSelection;
  createdAt: number;
  updatedAt: number;
}

export interface IdeaDraft {
  title: string;
  description: string;
  problemStatement: string;
  workingFlow: string;
  implementationMethodology: string;
  technologiesRequired: string[];
  isComplete: boolean;
  missingDetails: string[];
}

export const LIMITS = {
  TITLE_MAX: 140,
  DESCRIPTION_MAX: 5000,
  PROBLEM_MAX: 3000,
  FLOW_MAX: 5000,
  METHODOLOGY_MAX: 5000,
  NOTES_MAX: 8000,
  URL_MAX: 500,
  DATE_MAX: 20,
  TECH_MAX_ITEMS: 25,
  TECH_ITEM_MAX: 50,
  REF_URL_MAX_ITEMS: 20,
  FILE_NAME_MAX: 255,
  MIME_TYPE_MAX: 150,
  ACTIVITY_TITLE_MAX: 160,
  ACTIVITY_DESC_MAX: 500,
  ACTIVITY_VAL_MAX: 160,
  MILESTONE_MAX: 140,
  PROGRESS_DESC_MAX: 1000,
  PROGRESS_DATE_MAX: 40,
  NOTE_CONTENT_MAX: 15000,
  NOTE_CATEGORY_MAX: 60,
  TAG_MAX_ITEMS: 20,
  TAG_ITEM_MAX: 40,
  BOOKMARK_URL_MAX: 1000,
  BOOKMARK_DESC_MAX: 1000,
  MAX_FILE_BYTES: 4 * 1024 * 1024, // 4 MB
  CHUNK_RAW_BYTES: 500 * 1024, // 500 KB raw -> ~667 KB base64 (< 750 KB limit)
  MAX_CHUNKS: 10,
} as const;

export interface Project {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  problemStatement: string;
  status: ProjectStatus;
  progressPercentage?: number;
  currentMilestone?: string;
  progressDescription?: string;
  progressUpdatedAt?: string;
  githubUrl: string;
  deploymentUrl: string;
  driveUrl: string;
  technologies: string[];
  notes: string;
  workingFlow: string;
  implementationMethodology: string;
  referenceUrls: string[];
  sourceIdeaId: string;
  startDate?: string;
  expectedCompletionDate?: string;
  actualCompletionDate?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Idea {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  problemStatement: string;
  workingFlow: string;
  implementationMethodology: string;
  technologiesRequired: string[];
  referenceUrls: string[];
  notes: string;
  isConverted: boolean;
  convertedProjectId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TechnologyRecord {
  id: string;
  ownerId: string;
  name: string;
  category: TechCategory;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TechnologyFormInput {
  name: string;
  category: TechCategory;
}

export interface PersonalNote {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: string;
  relatedProjectId: string;
  tags: string[];
  pinned: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PersonalNoteFormInput {
  title: string;
  content: string;
  category: string;
  relatedProjectId: string;
  tags: string[];
  pinned: boolean;
}

export interface BookmarkRecord {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  description: string;
  category: BookmarkCategory;
  tags: string[];
  relatedProjectId: string;
  relatedIdeaId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BookmarkFormInput {
  title: string;
  url: string;
  description: string;
  category: BookmarkCategory;
  tags: string[];
  relatedProjectId: string;
  relatedIdeaId: string;
}

export interface TrashRecord {
  id: string;
  ownerId: string;
  recordType: TrashRecordType;
  originalId: string;
  recordName: string;
  payload: Record<string, unknown>;
  deletedAt: Timestamp | null;
}

export type StorageBackend = 'firebase_storage' | 'firestore_chunks';

export interface Attachment {
  id: string;
  ownerId: string;
  parentType: ParentType;
  parentId: string;
  storageBackend?: StorageBackend;
  storagePath?: string;
  downloadUrl?: string;
  blobId: string;
  fileKey?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  chunkCount: number;
  createdAt: Timestamp | null;
}

export interface UploadProgressItem {
  fileKey: string;
  fileName: string;
  percent: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

export interface ProjectFormInput {
  title: string;
  description: string;
  problemStatement: string;
  status: ProjectStatus;
  progressPercentage: number;
  currentMilestone: string;
  progressDescription: string;
  githubUrl: string;
  deploymentUrl: string;
  driveUrl: string;
  technologies: string[];
  notes: string;
  workingFlow: string;
  implementationMethodology: string;
  referenceUrls: string[];
  sourceIdeaId: string;
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate: string;
}

export interface IdeaFormInput {
  title: string;
  description: string;
  problemStatement: string;
  workingFlow: string;
  implementationMethodology: string;
  technologiesRequired: string[];
  referenceUrls: string[];
  notes: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
