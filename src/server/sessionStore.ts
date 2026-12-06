import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  generateSingleUseKeyword,
  hashUnlockKeyword,
  timingSafeHexMatch,
  verifyTaskEvidence,
} from './tasks';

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

export interface EvidenceRecord {
  id: string;
  taskNumber: number;
  title: string;
  clue: string;
  recordedAt: string;
}

export interface UnlockTokenEntry {
  hash: string;
  used: boolean;
}

export interface GameSession {
  id: string;
  salt: string;
  createdAt: string;
  updatedAt: string;
  unlockedUpTo: number;
  completedTasks: number[];
  unlockTokens: Record<number, UnlockTokenEntry>;
  evidence: EvidenceRecord[];
  notes: InvestigationNotes;
  finalFlagVerified: boolean;
  identityRevealed: boolean;
}

export interface WorkspaceEntry {
  name: string;
  path: string;
  type: 'dir' | 'file';
  hidden: boolean;
  size: number;
  modifiedAt: string;
}

const DATA_ROOT = path.resolve(process.cwd(), '.data', 'sessions');
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_NOTES: InvestigationNotes = {
  targetIp: '',
  openPorts: '',
  runningServices: '',
  serviceVersions: '',
  discoveredDirectories: '',
  vulnerabilities: '',
  evidenceLocations: '',
  observations: '',
  discoveredKeywords: '',
};

const SEED_FILES: Record<string, string> = {
  'Case_001/manifest.txt': [
    '=== CASE 001: THE MOTHEE FILES ===',
    'Classification: Authorized Ethical Security Assessment',
    'Lead Analysts: Alex & Maya',
    'Authorized Scope Host: target.lab',
    'Case Code: MOTHEE-2026-01',
    '',
    'Rules of Engagement:',
    '1. Strictly confine all probes to target.lab inside lab_internal.',
    '2. Record all observed ports, banners, and evidence clues in Investigation Notes.',
    '3. Never scan or browse external public hosts from this lab.',
    '',
  ].join('\n'),
  'Case_001/.hidden_route.log': [
    '# Isolated Docker Bridge Mapping (lab_internal)',
    '2026-11-28T21:04:11Z  bridge=lab_internal  subnet=172.28.0.0/24',
    '2026-11-28T21:04:12Z  host=target.lab  ipv4=172.28.0.20  port=8080  proto=http',
    '2026-11-28T21:04:15Z  note=staging node online in isolated container',
    '',
  ].join('\n'),
  'Case_001/topology_brief.txt': [
    'Lab Network Topology Brief',
    '--------------------------',
    'Workstation: kali-student (172.28.0.10)',
    'Target Node: target.lab (172.28.0.20)',
    'Browser Route: http://target.lab (isolated local proxy)',
    'Primary HTTP Port: 8080/tcp',
    '',
  ].join('\n'),
  'Evidence/README.txt': [
    'Evidence Collection Protocol',
    '----------------------------',
    'Store recovered hashes, response snippets, and forensic findings here.',
    'Each validated task clue is automatically archived in the Evidence Board.',
    '',
  ].join('\n'),
  'Notes/onboarding.txt': [
    'Alex & Maya Welcome Note:',
    '- Take your time inspecting Case_001 files and target.lab HTTP endpoints.',
    '- Submit evidence in Mission Info to earn each single-use unlock keyword.',
    '',
  ].join('\n'),
  'Reports/template_report.md': [
    '# Penetration Test Field Report',
    '- Target: target.lab',
    '- Findings: Pending',
    '',
  ].join('\n'),
  'Recovered_Files/node_checksum.sha256': [
    '# Recovered Archive Integrity Ledger',
    'ARCHIVE_PATH=/var/evidence/identity.tar.enc',
    'SHA256=e7b49c01f68a23d409c12ab771e8f9a1034d892fe0a11b2c3d4e5f60718293a4',
    'SEAL_TOKEN=9f4a7c21b80e5d13',
    'OPERATOR_ALIAS=MOTHEE',
    'ORIGIN=Tiruchengode, Tamil Nadu',
    '',
  ].join('\n'),
};

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getSessionDir(sessionId: string): string {
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    throw new Error('Invalid session identifier');
  }
  return path.resolve(DATA_ROOT, sessionId);
}

function getWorkspaceRoot(sessionId: string): string {
  return path.resolve(getSessionDir(sessionId), 'workspace');
}

function getSessionMetaPath(sessionId: string): string {
  return path.resolve(getSessionDir(sessionId), 'session.json');
}

export function resolveConfinedPath(workspaceRoot: string, relPath = ''): string {
  if (relPath.includes('\0')) {
    throw new Error('Invalid null byte in path');
  }
  const normalizedRel = relPath
    .replace(/^~\/Desktop\/Investigation\/?/, '')
    .replace(/^\/+/, '');
  const resolvedRoot = path.resolve(workspaceRoot);
  const resolvedTarget = normalizedRel
    ? path.resolve(resolvedRoot, normalizedRel)
    : resolvedRoot;

  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error('Access denied: path escapes isolated Investigation workspace');
  }
  return resolvedTarget;
}

export function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('hex');
  return `${sessionId}.${sig}`;
}

export function verifySignedSessionToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!/^[a-f0-9]{24,64}$/.test(sessionId) || !/^[a-f0-9]{64}$/.test(sig)) {
    return null;
  }
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('hex');
  if (!timingSafeHexMatch(sig, expected)) return null;
  return sessionId;
}

function seedWorkspace(sessionId: string): void {
  const root = getWorkspaceRoot(sessionId);
  for (const dir of [
    'Case_001',
    'Evidence',
    'Reports',
    'Notes',
    'Recovered_Files',
  ]) {
    ensureDir(path.resolve(root, dir));
  }
  for (const [rel, content] of Object.entries(SEED_FILES)) {
    const full = resolveConfinedPath(root, rel);
    if (!fs.existsSync(full)) {
      fs.writeFileSync(full, content, 'utf8');
    }
  }
}

export function createSession(): GameSession {
  ensureDir(DATA_ROOT);
  const id = crypto.randomBytes(24).toString('hex');
  const salt = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();

  const session: GameSession = {
    id,
    salt,
    createdAt: now,
    updatedAt: now,
    unlockedUpTo: 1,
    completedTasks: [],
    unlockTokens: {},
    evidence: [],
    notes: { ...DEFAULT_NOTES },
    finalFlagVerified: false,
    identityRevealed: false,
  };

  ensureDir(getSessionDir(id));
  seedWorkspace(id);
  saveSession(session);
  return session;
}

export function loadSession(sessionId: string): GameSession | null {
  try {
    const metaPath = getSessionMetaPath(sessionId);
    if (!fs.existsSync(metaPath)) return null;
    const raw = fs.readFileSync(metaPath, 'utf8');
    const parsed = JSON.parse(raw) as GameSession;
    seedWorkspace(sessionId);
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: GameSession): void {
  session.updatedAt = new Date().toISOString();
  const metaPath = getSessionMetaPath(session.id);
  ensureDir(path.dirname(metaPath));
  fs.writeFileSync(metaPath, JSON.stringify(session, null, 2), 'utf8');
}

export function getPublicSessionSnapshot(session: GameSession) {
  return {
    sessionId: session.id.slice(0, 12),
    unlockedUpTo: session.unlockedUpTo,
    completedTasks: session.completedTasks,
    evidence: session.evidence,
    notes: session.notes,
    finalFlagVerified: session.finalFlagVerified,
    identityRevealed: session.identityRevealed,
    pendingUnlockForTask:
      session.completedTasks.includes(session.unlockedUpTo) &&
      session.unlockedUpTo < 10
        ? session.unlockedUpTo + 1
        : null,
  };
}

export function listWorkspaceDirectory(
  sessionId: string,
  relPath = '',
  includeHidden = false
): WorkspaceEntry[] {
  const root = getWorkspaceRoot(sessionId);
  const targetDir = resolveConfinedPath(root, relPath);
  if (!fs.existsSync(targetDir)) {
    throw new Error('Directory not found');
  }
  const stat = fs.statSync(targetDir);
  if (!stat.isDirectory()) {
    throw new Error('Target is not a directory');
  }

  const names = fs.readdirSync(targetDir);
  const entries: WorkspaceEntry[] = [];
  for (const name of names) {
    const hidden = name.startsWith('.');
    if (hidden && !includeHidden) continue;
    const childAbs = path.resolve(targetDir, name);
    const childStat = fs.statSync(childAbs);
    const childRel = path.relative(root, childAbs).replaceAll('\\', '/');
    entries.push({
      name,
      path: childRel,
      type: childStat.isDirectory() ? 'dir' : 'file',
      hidden,
      size: childStat.size,
      modifiedAt: childStat.mtime.toISOString(),
    });
  }

  entries.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return entries;
}

export function readWorkspaceFile(sessionId: string, relPath: string): {
  path: string;
  content: string;
  size: number;
  modifiedAt: string;
} {
  const root = getWorkspaceRoot(sessionId);
  const targetFile = resolveConfinedPath(root, relPath);
  if (!fs.existsSync(targetFile)) {
    throw new Error('File not found');
  }
  const stat = fs.statSync(targetFile);
  if (stat.isDirectory()) {
    throw new Error('Cannot read a directory as text');
  }
  if (stat.size > 128 * 1024) {
    throw new Error('File too large to inspect');
  }
  return {
    path: path.relative(root, targetFile).replaceAll('\\', '/'),
    content: fs.readFileSync(targetFile, 'utf8'),
    size: stat.size,
    modifiedAt: stat.mtime.toISOString(),
  };
}

export function writeWorkspaceFile(
  sessionId: string,
  relPath: string,
  content: string
): { path: string; size: number; modifiedAt: string } {
  if (typeof content !== 'string' || content.length > 64 * 1024) {
    throw new Error('File content exceeds 64KB limit');
  }
  const root = getWorkspaceRoot(sessionId);
  const targetFile = resolveConfinedPath(root, relPath);
  if (!path.relative(root, targetFile)) {
    throw new Error('Invalid file path');
  }
  ensureDir(path.dirname(targetFile));
  fs.writeFileSync(targetFile, content, 'utf8');
  const stat = fs.statSync(targetFile);
  return {
    path: path.relative(root, targetFile).replaceAll('\\', '/'),
    size: stat.size,
    modifiedAt: stat.mtime.toISOString(),
  };
}

export function updateSessionNotes(
  session: GameSession,
  patch: Partial<InvestigationNotes>
): InvestigationNotes {
  const keys: Array<keyof InvestigationNotes> = [
    'targetIp',
    'openPorts',
    'runningServices',
    'serviceVersions',
    'discoveredDirectories',
    'vulnerabilities',
    'evidenceLocations',
    'observations',
    'discoveredKeywords',
  ];
  for (const key of keys) {
    const val = patch[key];
    if (typeof val === 'string') {
      session.notes[key] = val.slice(0, 4000);
    }
  }
  saveSession(session);
  return session.notes;
}

export function submitTaskEvidenceForSession(
  session: GameSession,
  taskNumber: number,
  evidenceInput: string
): {
  ok: boolean;
  message: string;
  issuedKeyword?: string;
  unlockedNextHint?: string;
  snapshot: ReturnType<typeof getPublicSessionSnapshot>;
} {
  if (!Number.isInteger(taskNumber) || taskNumber < 1 || taskNumber > 10) {
    return {
      ok: false,
      message: 'Invalid task number.',
      snapshot: getPublicSessionSnapshot(session),
    };
  }
  if (taskNumber > session.unlockedUpTo) {
    return {
      ok: false,
      message: `Task ${taskNumber} is locked. Complete Task ${session.unlockedUpTo} and unlock sequentially.`,
      snapshot: getPublicSessionSnapshot(session),
    };
  }

  const verdict = verifyTaskEvidence(taskNumber, evidenceInput);
  if (!verdict.ok) {
    return {
      ok: false,
      message: verdict.message,
      snapshot: getPublicSessionSnapshot(session),
    };
  }

  if (!session.completedTasks.includes(taskNumber)) {
    session.completedTasks.push(taskNumber);
    session.completedTasks.sort((a, b) => a - b);
    session.evidence.push({
      id: `ev-${taskNumber}`,
      taskNumber,
      title: `Task ${String(taskNumber).padStart(2, '0')} Verified Clue`,
      clue: verdict.clue,
      recordedAt: new Date().toISOString(),
    });
  }

  // Write dynamic final_dossier.txt ONLY after Task 09 passes verification
  if (taskNumber === 9) {
    const dossier = [
      '=== DECRYPTED OPERATOR DOSSIER (TASK 09 VERIFIED) ===',
      'Recovered Alias: MOTHEE',
      'Full Operator Name: Motheeshwaran Kumaresan',
      'Origin Node: Tiruchengode, Tamil Nadu',
      'Integrity Seal: 9f4a7c21b80e5d13',
      '',
      'Final Verification Flag:',
      'MOTHEE{Motheeshwaran_Tiruchengode_Verified}',
      '',
    ].join('\n');
    writeWorkspaceFile(session.id, 'Recovered_Files/final_dossier.txt', dossier);
  }

  let issuedKeyword: string | undefined;
  if (taskNumber < 10) {
    const nextTask = taskNumber + 1;
    // Generate single-use keyword if next task isn't unlocked yet
    if (session.unlockedUpTo < nextTask) {
      const existing = session.unlockTokens[nextTask];
      if (!existing || !existing.used) {
        issuedKeyword = generateSingleUseKeyword(nextTask);
        session.unlockTokens[nextTask] = {
          hash: hashUnlockKeyword(issuedKeyword, session.salt),
          used: false,
        };
      }
    }
  } else {
    session.finalFlagVerified = true;
    session.identityRevealed = true;
  }

  saveSession(session);
  return {
    ok: true,
    message: verdict.message,
    issuedKeyword,
    snapshot: getPublicSessionSnapshot(session),
  };
}

export function redeemTaskUnlockKeyword(
  session: GameSession,
  taskNumber: number,
  keyword: string
): {
  ok: boolean;
  message: string;
  snapshot: ReturnType<typeof getPublicSessionSnapshot>;
} {
  if (!Number.isInteger(taskNumber) || taskNumber < 2 || taskNumber > 10) {
    return {
      ok: false,
      message: 'Invalid unlock target task.',
      snapshot: getPublicSessionSnapshot(session),
    };
  }
  if (taskNumber <= session.unlockedUpTo) {
    return {
      ok: true,
      message: `Task ${taskNumber} is already unlocked.`,
      snapshot: getPublicSessionSnapshot(session),
    };
  }
  if (taskNumber !== session.unlockedUpTo + 1) {
    return {
      ok: false,
      message: 'Tasks must be unlocked strictly in order.',
      snapshot: getPublicSessionSnapshot(session),
    };
  }
  if (!session.completedTasks.includes(taskNumber - 1)) {
    return {
      ok: false,
      message: `Complete Task ${taskNumber - 1} before unlocking Task ${taskNumber}.`,
      snapshot: getPublicSessionSnapshot(session),
    };
  }

  const entry = session.unlockTokens[taskNumber];
  if (!entry || entry.used) {
    return {
      ok: false,
      message: 'Unlock keyword is missing or already consumed.',
      snapshot: getPublicSessionSnapshot(session),
    };
  }

  const submittedHash = hashUnlockKeyword(keyword, session.salt);
  if (!timingSafeHexMatch(submittedHash, entry.hash)) {
    return {
      ok: false,
      message: 'Invalid unlock keyword. Verify the exact single-use key issued after the previous task.',
      snapshot: getPublicSessionSnapshot(session),
    };
  }

  entry.used = true;
  session.unlockedUpTo = taskNumber;
  saveSession(session);

  return {
    ok: true,
    message: `Task ${String(taskNumber).padStart(2, '0')} unlocked!`,
    snapshot: getPublicSessionSnapshot(session),
  };
}
