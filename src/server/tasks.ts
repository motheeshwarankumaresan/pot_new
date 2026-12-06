import crypto from 'node:crypto';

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
  targetHost?: string;
}

interface InternalTaskRule extends PublicTaskDefinition {
  verify: (submittedEvidence: string) => { ok: boolean; message: string; clue: string };
}

function normalize(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

const TASK_RULES: readonly InternalTaskRule[] = [
  {
    number: 1,
    id: 'task-01',
    title: 'First Footprints',
    badge: 'Beginner',
    introDialogue: [
      {
        speaker: 'Alex',
        line: 'Boot looks clean. Welcome to the Tiruchengode workstation. Before touching the network, inspect our local Investigation folder.',
      },
      {
        speaker: 'Maya',
        line: 'Open File Manager or check ~/Desktop/Investigation/Case_001/manifest.txt. Confirm the internal lab target hostname and the assigned case code.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Maya',
        line: 'Solid start. You verified the scope and logged the target hostname. Never test any system outside written authorization.',
      },
    ],
    learningObjective: 'Navigate a Linux investigation workspace, verify scope boundaries, and locate initial case artifacts.',
    tools: ['File Manager', 'Text Editor', 'ls', 'cd', 'pwd', 'cat'],
    practicalObjective: 'Inspect ~/Desktop/Investigation/Case_001/manifest.txt and submit the authorized target hostname.',
    evidencePrompt: 'Enter the authorized internal target hostname from Case_001/manifest.txt:',
    evidencePlaceholder: 'e.g. hostname from manifest.txt',
    hints: [
      'Open File Manager on the desktop and navigate into Case_001.',
      'Open manifest.txt in Text Editor and look for the Authorized Scope Host line.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === 'target.lab' || val === 'http://target.lab') {
        return {
          ok: true,
          message: 'Scope verified: target.lab is the authorized internal training node.',
          clue: 'Authorized target hostname confirmed: target.lab (Case MOTHEE-2026-01).',
        };
      }
      return {
        ok: false,
        message: 'Check Case_001/manifest.txt for the exact authorized scope hostname.',
        clue: '',
      };
    },
  },
  {
    number: 2,
    id: 'task-02',
    title: 'Reading Between the Lines',
    badge: 'Beginner',
    introDialogue: [
      {
        speaker: 'Maya',
        line: 'Administrators often hide sensitive notes inside dotfiles or verbose relay logs. Something was tucked away inside Case_001.',
      },
      {
        speaker: 'Alex',
        line: 'Enable hidden files in File Manager (or inspect Case_001/.hidden_route.log) and pull out the internal subnet IP assigned to target.lab.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Alex',
        line: 'Got the IP address. Always inspect dotfiles and log fragments — half of recon is reading what others skipped.',
      },
    ],
    learningObjective: 'Inspect hidden dotfiles and filter structured log lines to extract network identifiers.',
    tools: ['File Manager (Show Hidden)', 'Text Editor', 'ls -la', 'grep', 'less'],
    practicalObjective: 'Reveal hidden files in Case_001, read .hidden_route.log, and extract the internal IPv4 address of target.lab.',
    evidencePrompt: 'Enter the internal IPv4 address found in Case_001/.hidden_route.log:',
    evidencePlaceholder: 'e.g. 172.x.x.x',
    hints: [
      'In File Manager, toggle "Show Hidden Files" to see entries starting with a dot (.).',
      'Look inside Case_001/.hidden_route.log for the lab_internal bridge IP mapped to target.lab.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === '172.28.0.20') {
        return {
          ok: true,
          message: 'Internal IPv4 172.28.0.20 verified from hidden route log.',
          clue: 'Target IPv4 mapped: 172.28.0.20 on isolated bridge lab_internal.',
        };
      }
      return {
        ok: false,
        message: 'Not quite. Toggle hidden files in Case_001 and check the IPv4 next to target.lab.',
        clue: '',
      };
    },
  },
  {
    number: 3,
    id: 'task-03',
    title: 'Who Is on the Wire',
    badge: 'Beginner',
    introDialogue: [
      {
        speaker: 'Alex',
        line: 'Now verify the target node identity and DNS/network registration details before probing any open ports.',
      },
      {
        speaker: 'Maya',
        line: 'Inspect the network topology brief in Case_001/topology_brief.txt and reach http://target.lab in the Browser (or use ping/dig/whois in Kali PTY).',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Maya',
        line: 'Confirmed. Node owner tag matches the isolated staging archive maintainer.',
      },
    ],
    learningObjective: 'Verify target reachability, DNS mapping, and node ownership metadata safely.',
    tools: ['Browser', 'ping', 'dig', 'whois', 'nc'],
    practicalObjective: 'Inspect the response header X-Lab-Service from http://target.lab (or topology brief) and submit the service identifier.',
    evidencePrompt: 'Enter the X-Lab-Service identifier exposed by target.lab:',
    evidencePlaceholder: 'Service identifier header value',
    hints: [
      'Open the isolated Browser app and visit http://target.lab.',
      'Use the Inspect Headers tab in the Browser to read the X-Lab-Service response header.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === 'mothee-staging-archive') {
        return {
          ok: true,
          message: 'Service identifier mothee-staging-archive confirmed.',
          clue: 'X-Lab-Service banner identified: mothee-staging-archive.',
        };
      }
      return {
        ok: false,
        message: 'Visit http://target.lab in the in-game Browser and check the Headers tab for X-Lab-Service.',
        clue: '',
      };
    },
  },
  {
    number: 4,
    id: 'task-04',
    title: 'The Open Doorways',
    badge: 'Intermediate',
    introDialogue: [
      {
        speaker: 'Alex',
        line: 'Time to map the listening services on 172.28.0.20. Every open port is a potential entry surface — or a distraction.',
      },
      {
        speaker: 'Maya',
        line: 'Check the service probe results (or run nmap -sV 172.28.0.20 in a deployed Kali PTY) and confirm the HTTP staging port.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Alex',
        line: 'Port 8080 and version MotheeNode/1.4-staging logged. Save those details in your Investigation Notes.',
      },
    ],
    learningObjective: 'Enumerate open TCP ports and fingerprint running software versions accurately.',
    tools: ['nmap', 'nc', 'Browser Header Inspector', 'Investigation Notes'],
    practicalObjective: 'Identify the exposed staging server software version banner (from X-Powered-By or service probe).',
    evidencePrompt: 'Enter the exact software version string from X-Powered-By:',
    evidencePlaceholder: 'e.g. ServiceName/x.x-tag',
    hints: [
      'Inspect the HTTP response headers on http://target.lab or query http://target.lab/api/health.',
      'Look at the exact X-Powered-By string.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === 'motheenode/1.4-staging') {
        return {
          ok: true,
          message: 'Service version MotheeNode/1.4-staging recorded.',
          clue: 'Fingerprinted HTTP service: MotheeNode/1.4-staging on port 8080.',
        };
      }
      return {
        ok: false,
        message: 'Check the exact X-Powered-By header value returned by http://target.lab.',
        clue: '',
      };
    },
  },
  {
    number: 5,
    id: 'task-05',
    title: 'Behind the Surface',
    badge: 'Intermediate',
    introDialogue: [
      {
        speaker: 'Maya',
        line: 'Web developers love leaving breadcrumbs in HTML source comments and robots.txt.',
      },
      {
        speaker: 'Alex',
        line: 'Open http://target.lab in the Browser, inspect the HTML Source view and robots.txt, and find the hidden staging path mentioned in the comment.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Maya',
        line: 'Nice catch — /backup/manifest.json was left commented right in the landing page HTML.',
      },
    ],
    learningObjective: 'Inspect HTML source code, comments, and robots.txt to uncover unlinked endpoints.',
    tools: ['Browser (View Source)', 'curl', 'whatweb'],
    practicalObjective: 'Check HTML source on http://target.lab and submit the unlinked backup manifest path.',
    evidencePrompt: 'Enter the unlinked backup path found in the HTML comment:',
    evidencePlaceholder: '/path/to/file',
    hints: [
      'Open http://target.lab in the Browser and click the "Source" tab.',
      'Look for the HTML comment <!-- debug note: ... -->.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === '/backup/manifest.json' || val === 'http://target.lab/backup/manifest.json') {
        return {
          ok: true,
          message: 'Unlinked endpoint /backup/manifest.json discovered.',
          clue: 'HTML source comment leaked path: /backup/manifest.json.',
        };
      }
      return {
        ok: false,
        message: 'Check the HTML Source tab for http://target.lab to locate the commented backup path.',
        clue: '',
      };
    },
  },
  {
    number: 6,
    id: 'task-06',
    title: 'Following the Trail',
    badge: 'Intermediate',
    introDialogue: [
      {
        speaker: 'Alex',
        line: 'Now fetch /backup/manifest.json and inspect robots.txt. Staging manifests often reference internal API routes.',
      },
      {
        speaker: 'Maya',
        line: 'Find the internal debug route listed inside the backup manifest.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Alex',
        line: 'Aha — /api/internal/preview is an internal diagnostic endpoint. Let us inspect how it behaves.',
      },
    ],
    learningObjective: 'Perform structured directory & manifest enumeration to map hidden application routes.',
    tools: ['Browser', 'gobuster', 'curl'],
    practicalObjective: 'Navigate to http://target.lab/backup/manifest.json and submit the internal diagnostic route path.',
    evidencePrompt: 'Enter the internal diagnostic API route listed inside /backup/manifest.json:',
    evidencePlaceholder: '/api/...',
    hints: [
      'Visit http://target.lab/backup/manifest.json in the Browser.',
      'Read the JSON field "diagnosticEndpoint".',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (
        val === '/api/internal/preview' ||
        val === 'http://target.lab/api/internal/preview'
      ) {
        return {
          ok: true,
          message: 'Internal diagnostic route /api/internal/preview mapped.',
          clue: 'Mapped internal route from backup manifest: /api/internal/preview.',
        };
      }
      return {
        ok: false,
        message: 'Inspect the JSON returned by http://target.lab/backup/manifest.json.',
        clue: '',
      };
    },
  },
  {
    number: 7,
    id: 'task-07',
    title: 'Cracks in the Glass',
    badge: 'Practitioner',
    introDialogue: [
      {
        speaker: 'Maya',
        line: 'We found /api/internal/preview, and /backup/manifest.json also mentions an authorization header check.',
      },
      {
        speaker: 'Alex',
        line: 'Analyze what happens when you visit http://target.lab/api/internal/preview. Identify the exact custom header required by the staging filter.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Maya',
        line: 'Client-controlled header trust! Trusting a static debug header on an internal endpoint is a classic broken access control flaw.',
      },
    ],
    learningObjective: 'Analyze HTTP authorization error responses and identify header-based access control weaknesses.',
    tools: ['Browser (Headers & Custom Request)', 'Burp Suite concepts', 'curl'],
    practicalObjective: 'Trigger the diagnostic endpoint and identify the required custom staging header name.',
    evidencePrompt: 'Enter the custom HTTP header name required by /api/internal/preview:',
    evidencePlaceholder: 'X-...',
    hints: [
      'Visit http://target.lab/api/internal/preview in the Browser.',
      'Read the JSON error message and check /backup/manifest.json for the staging role clue.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === 'x-staging-role') {
        return {
          ok: true,
          message: 'Weakness identified: endpoint trusts client-supplied X-Staging-Role header.',
          clue: 'Broken Access Control flaw: /api/internal/preview trusts X-Staging-Role.',
        };
      }
      return {
        ok: false,
        message: 'Visit http://target.lab/api/internal/preview and check the header name in the error response.',
        clue: '',
      };
    },
  },
  {
    number: 8,
    id: 'task-08',
    title: 'Stepping Inside',
    badge: 'Practitioner',
    introDialogue: [
      {
        speaker: 'Alex',
        line: 'Reproduce the access control flaw responsibly inside our lab Browser by sending the header X-Staging-Role: auditor to /api/internal/preview.',
      },
      {
        speaker: 'Maya',
        line: 'Watch what diagnostic file path it reveals inside the restricted mothee-guest context.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Alex',
        line: 'We are inside the restricted node diagnostic view — and it points straight to /var/evidence/identity.tar.enc.',
      },
    ],
    learningObjective: 'Safely demonstrate a header-based authorization bypass to retrieve restricted diagnostic metadata.',
    tools: ['Browser Custom Header Panel', 'curl -H'],
    practicalObjective: 'Query http://target.lab/api/internal/preview with X-Staging-Role: auditor and submit the sealed archive path.',
    evidencePrompt: 'Enter the sealed archive file path revealed by the auditor diagnostic response:',
    evidencePlaceholder: '/var/...',
    hints: [
      'In the Browser app, open the "Custom Header" drawer and set Header Name = X-Staging-Role, Value = auditor.',
      'Reload http://target.lab/api/internal/preview and check the sealedArchive field.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === '/var/evidence/identity.tar.enc') {
        return {
          ok: true,
          message: 'Restricted diagnostic access verified. Sealed archive path logged.',
          clue: 'Retrieved sealed archive reference: /var/evidence/identity.tar.enc (mothee-guest).',
        };
      }
      return {
        ok: false,
        message: 'Send X-Staging-Role: auditor to http://target.lab/api/internal/preview and copy the sealedArchive path.',
        clue: '',
      };
    },
  },
  {
    number: 9,
    id: 'task-09',
    title: 'What Remains',
    badge: 'Practitioner',
    introDialogue: [
      {
        speaker: 'Maya',
        line: 'Our local workspace already holds a mirrored copy of the recovered evidence bundle in ~/Desktop/Investigation/Recovered_Files/.',
      },
      {
        speaker: 'Alex',
        line: 'Check Recovered_Files/identity_manifest.json and Recovered_Files/node_checksum.sha256 to recover the encrypted operator alias and final verification token.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Maya',
        line: 'Hash integrity matches! The recovered operator alias is MOTHEE, linked to Tiruchengode.',
      },
    ],
    learningObjective: 'Validate file integrity with SHA-256 digests and extract forensic identity artifacts.',
    tools: ['File Manager', 'Text Editor', 'sha256sum', 'strings'],
    practicalObjective: 'Inspect ~/Desktop/Investigation/Recovered_Files/node_checksum.sha256 and submit the 16-char integrity seal.',
    evidencePrompt: 'Enter the 16-character integrity seal from Recovered_Files/node_checksum.sha256:',
    evidencePlaceholder: '16-character hex seal',
    hints: [
      'Open File Manager -> Recovered_Files -> node_checksum.sha256.',
      'Look for the SEAL_TOKEN value paired with the SHA-256 checksum.',
    ],
    verify: (raw) => {
      const val = normalize(raw);
      if (val === '9f4a7c21b80e5d13') {
        return {
          ok: true,
          message: 'SHA-256 artifact integrity verified (9f4a7c21b80e5d13).',
          clue: 'Forensic integrity seal verified: 9f4a7c21b80e5d13 · Operator alias: MOTHEE.',
        };
      }
      return {
        ok: false,
        message: 'Open Recovered_Files/node_checksum.sha256 and enter the exact 16-char SEAL_TOKEN.',
        clue: '',
      };
    },
  },
  {
    number: 10,
    id: 'task-10',
    title: 'Identity Confirmed',
    badge: 'Final',
    introDialogue: [
      {
        speaker: 'Alex',
        line: 'All nine clues point to one person. Check Recovered_Files/final_dossier.txt and combine the recovered alias with the operator full name.',
      },
      {
        speaker: 'Maya',
        line: 'Submit the Final Flag from the dossier to unlock the identity reveal and encrypted resume.',
      },
    ],
    completionDialogue: [
      {
        speaker: 'Alex',
        line: 'Case closed. Identity confirmed: MOTHEE — Motheeshwaran Kumaresan.',
      },
    ],
    learningObjective: 'Synthesize multi-stage reconnaissance, vulnerability analysis, and forensic evidence into a final verified report.',
    tools: ['Evidence Board', 'File Manager', 'Mission Info'],
    practicalObjective: 'Review your collected evidence and Recovered_Files/final_dossier.txt, then submit the Final Flag.',
    evidencePrompt: 'Submit the Final Flag:',
    evidencePlaceholder: 'MOTHEE{...}',
    hints: [
      'Open Recovered_Files/final_dossier.txt in Text Editor after completing Task 09.',
      'Combine the recovered operator identity with the flag format shown in the dossier.',
    ],
    verify: (raw) => {
      const val = raw.trim();
      if (val === 'MOTHEE{Motheeshwaran_Tiruchengode_Verified}') {
        return {
          ok: true,
          message: 'FINAL FLAG ACCEPTED. Identity confirmed: MOTHEE — Motheeshwaran.',
          clue: 'FINAL FLAG VERIFIED: MOTHEE{Motheeshwaran_Tiruchengode_Verified}.',
        };
      }
      return {
        ok: false,
        message: 'Check Recovered_Files/final_dossier.txt and submit the exact MOTHEE{...} flag.',
        clue: '',
      };
    },
  },
];

export function getPublicTaskCatalog(): PublicTaskDefinition[] {
  return TASK_RULES.map(
    ({
      number,
      id,
      title,
      badge,
      introDialogue,
      completionDialogue,
      learningObjective,
      tools,
      practicalObjective,
      evidencePrompt,
      evidencePlaceholder,
      hints,
    }) => ({
      number,
      id,
      title,
      badge,
      introDialogue,
      completionDialogue,
      learningObjective,
      tools,
      practicalObjective,
      evidencePrompt,
      evidencePlaceholder,
      hints,
    })
  );
}

export function verifyTaskEvidence(
  taskNumber: number,
  submittedEvidence: string
): { ok: boolean; message: string; clue: string } {
  const rule = TASK_RULES.find((t) => t.number === taskNumber);
  if (!rule) {
    return { ok: false, message: 'Unknown task number.', clue: '' };
  }
  return rule.verify(submittedEvidence);
}

export function hashUnlockKeyword(keyword: string, salt: string): string {
  return crypto
    .createHash('sha256')
    .update(`${salt}:${keyword.trim().toUpperCase()}`)
    .digest('hex');
}

export function generateSingleUseKeyword(nextTaskNumber: number): string {
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  const padded = String(nextTaskNumber).padStart(2, '0');
  return `KEY-${padded}-${randomHex}`;
}

export function timingSafeHexMatch(aHex: string, bHex: string): boolean {
  if (aHex.length !== bHex.length) return false;
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
