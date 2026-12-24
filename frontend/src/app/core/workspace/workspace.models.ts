export interface Project {
  id: string;
  name: string;
  defaultBranch: string;
  createdAt: string;
}

export interface Variant {
  name: string;
  head: string;
  isDefault: boolean;
}

export interface Version {
  id: string;
  branch: string;
  message: string;
  createdAt: string;
  fileName: string;
  content: string;
}

export interface CompileJob {
  id: string;
  state: 'QUEUED' | 'COMPILING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'TIMED_OUT';
  message: string;
}

export interface ProjectCardData {
  project: Project;
  variantCount: number;
  versionCount: number;
  latestVersion: Version | null;
}

export interface CareerEntry {
  id: string;
  category: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider: string | null;
  model: string | null;
  createdAt: string;
}

export interface AiModelOption {
  id: string;
  displayName: string;
}

export interface AiPendingVariantAction {
  id: string;
  projectId: string;
  sourceVariant: string;
  sourceHead: string;
  targetVariant: string;
  versionMessage: string;
  content: string;
  diff: string;
  status: string;
  createdAt: string;
}

export interface AnalysisReport {
  readiness: { id: string; title: string; status: string; explanation: string }[];
  jobMatch: { matchedTerms: number; totalTerms: number; matched: string[]; missing: string[] };
}

export interface ShareLink {
  id: string;
  versionId: string;
  createdAt: string;
  expiresAt: string;
  viewCount: number;
  token: string | null;
}

