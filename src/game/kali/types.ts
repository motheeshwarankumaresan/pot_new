export type WindowAppId =
  | 'terminal'
  | 'files'
  | 'browser'
  | 'editor'
  | 'notes'
  | 'evidence'
  | 'missions'
  | 'reference'
  | 'sysinfo'
  | 'resume';

export type TaskBadge = 'Beginner' | 'Intermediate' | 'Practitioner' | 'Final';

export interface DialogueLine {
  speaker: 'Alex' | 'Maya';
  line: string;
}

export interface PublicTaskDefinition {
  number: number;
  id: string;
  title: string;
  badge: TaskBadge;
  introDialogue: DialogueLine[];
  completionDialogue: DialogueLine[];
  learningObjective: string;
  tools: string[];
  practicalObjective: string;
  evidencePrompt: string;
  evidencePlaceholder: string;
  hints: string[];
}

export interface EvidenceRecord {
  id: string;
  taskNumber: number;
  title: string;
  clue: string;
  recordedAt: string;
}

export interface InvestigationNotes {
  targetIp: string;
  openPorts: string;
  runningServices: string;
  serviceVersions: string;
  discoveredDirectories: string;
  vulnerabilities: string;
  evidenceLocations: string;
  observations: string;
  discoveredKeywords: string;
}

export interface GameSessionSnapshot {
  sessionId: string;
  unlockedUpTo: number;
  completedTasks: number[];
  evidence: EvidenceRecord[];
  notes: InvestigationNotes;
  finalFlagVerified: boolean;
  identityRevealed: boolean;
  pendingUnlockForTask: number | null;
}

export interface LabInfrastructureStatus {
  mode: 'gateway-connected' | 'local-sandbox';
  ptyAvailable: boolean;
  dockerAvailable: boolean;
  gatewayConfigured: boolean;
  targetNodeReachable: boolean;
  message: string;
  deploymentHint: string;
}

export interface WorkspaceEntry {
  name: string;
  path: string;
  type: 'dir' | 'file';
  hidden: boolean;
  size: number;
  modifiedAt: string;
}

const TOKEN_STORAGE_KEY = 'mothee_files_session_token';

export function getStoredSessionToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export async function gameApiFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const token = getStoredSessionToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });
}
