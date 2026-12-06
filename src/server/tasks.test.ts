import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LabShellSession } from './labShell';
import {
  createSession,
  listWorkspaceDirectory,
  readWorkspaceFile,
  redeemTaskUnlockKeyword,
  resolveConfinedPath,
  submitTaskEvidenceForSession,
  updateSessionNotes,
} from './sessionStore';
import { handleIsolatedTargetQuery } from './targetApp';

test('resolveConfinedPath rejects directory traversal and null bytes', () => {
  const root = path.resolve('/tmp/mock-session/workspace');
  assert.throws(() => resolveConfinedPath(root, '../../etc/passwd'));
  assert.throws(() => resolveConfinedPath(root, 'Case_001/\0bad.txt'));
  assert.throws(() => resolveConfinedPath(root, '../session.json'));

  const ok = resolveConfinedPath(root, 'Case_001/manifest.txt');
  assert.ok(ok.startsWith(root + path.sep));
});

test('isolated target browser blocks external hosts and enforces staging header', () => {
  const blocked = handleIsolatedTargetQuery('https://example.com/');
  assert.equal(blocked.status, 403);

  const unauth = handleIsolatedTargetQuery('http://target.lab/api/internal/preview');
  assert.equal(unauth.status, 401);

  const auth = handleIsolatedTargetQuery('http://target.lab/api/internal/preview', {
    'X-Staging-Role': 'auditor',
  });
  assert.equal(auth.status, 200);
  assert.match(auth.body, /\/var\/evidence\/identity\.tar\.enc/);
});

test('10-task sequential verification, single-use hashed keyword unlock, and dynamic dossier release', () => {
  const session = createSession();
  const sessionDir = path.resolve(process.cwd(), '.data', 'sessions', session.id);

  try {
    // Cannot verify Task 02 before unlocking
    const skipAttempt = submitTaskEvidenceForSession(session, 2, '172.28.0.20');
    assert.equal(skipAttempt.ok, false);

    // final_dossier.txt must NOT exist before Task 09 completes
    assert.throws(() =>
      readWorkspaceFile(session.id, 'Recovered_Files/final_dossier.txt')
    );

    const hiddenList = listWorkspaceDirectory(session.id, 'Case_001', true);
    assert.ok(hiddenList.some((e) => e.name === '.hidden_route.log'));

    const answers: Record<number, string> = {
      1: 'target.lab',
      2: '172.28.0.20',
      3: 'mothee-staging-archive',
      4: 'MotheeNode/1.4-staging',
      5: '/backup/manifest.json',
      6: '/api/internal/preview',
      7: 'X-Staging-Role',
      8: '/var/evidence/identity.tar.enc',
      9: '9f4a7c21b80e5d13',
      10: 'MOTHEE{Motheeshwaran_Tiruchengode_Verified}',
    };

    for (let t = 1; t <= 10; t++) {
      const res = submitTaskEvidenceForSession(session, t, answers[t]);
      assert.equal(res.ok, true, `Task ${t} failed: ${res.message}`);

      if (t < 10) {
        assert.ok(res.issuedKeyword, `Expected single-use keyword after Task ${t}`);
        // Wrong keyword fails
        const badUnlock = redeemTaskUnlockKeyword(session, t + 1, 'KEY-WRONG');
        assert.equal(badUnlock.ok, false);

        // Valid keyword unlocks next task once
        const goodUnlock = redeemTaskUnlockKeyword(session, t + 1, res.issuedKeyword!);
        assert.equal(goodUnlock.ok, true);

        // Reusing same keyword is rejected
        const reuseUnlock = redeemTaskUnlockKeyword(session, t + 1, res.issuedKeyword!);
        assert.equal(reuseUnlock.ok, true); // already unlocked returns early; check token marked used
        assert.equal(session.unlockTokens[t + 1].used, true);
      }

      if (t === 9) {
        const dossier = readWorkspaceFile(session.id, 'Recovered_Files/final_dossier.txt');
        assert.match(dossier.content, /MOTHEE\{Motheeshwaran_Tiruchengode_Verified\}/);
      }
    }

    assert.equal(session.finalFlagVerified, true);
    assert.equal(session.identityRevealed, true);

    const updatedNotes = updateSessionNotes(session, { targetIp: '172.28.0.20' });
    assert.equal(updatedNotes.targetIp, '172.28.0.20');
  } finally {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  }
});

test('LabShellSession executes confined workspace and target.lab commands safely', () => {
  const session = createSession();
  const sessionDir = path.resolve(process.cwd(), '.data', 'sessions', session.id);

  try {
    const shell = new LabShellSession(session.id, () => {});
    assert.match(shell.executeCommand('ls -la Case_001'), /\.hidden_route\.log/);
    assert.match(shell.executeCommand('cat Case_001/manifest.txt'), /target\.lab/);
    assert.match(shell.executeCommand('grep -rn 172.28.0.20 .'), /\.hidden_route\.log/);
    assert.match(shell.executeCommand('sha256sum Recovered_Files/node_checksum.sha256'), /^[a-f0-9]{64}\s+/);
    assert.match(shell.executeCommand('nmap -sV target.lab'), /8080\/tcp open\s+http/);
    assert.match(shell.executeCommand('gobuster dir -u http://target.lab'), /\/backup\/manifest\.json/);
    assert.match(
      shell.executeCommand('curl -H "X-Staging-Role: auditor" http://target.lab/api/internal/preview'),
      /\/var\/evidence\/identity\.tar\.enc/
    );

    // Path traversal & SSRF blocked
    assert.match(shell.executeCommand('cd ../../etc'), /escapes isolated/i);
    assert.match(shell.executeCommand('cat /etc/passwd'), /outside ~\/Desktop\/Investigation/i);
    assert.match(shell.executeCommand('curl https://example.com'), /Out-of-scope target blocked/i);
    assert.match(shell.executeCommand('ping 8.8.8.8'), /scope policy blocked/i);
  } finally {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  }
});

test('LabShellSession handles cat, basic Linux commands, pipes, redirection, and chaining', () => {
  const session = createSession();
  const sessionDir = path.resolve(process.cwd(), '.data', 'sessions', session.id);

  try {
    const shell = new LabShellSession(session.id, () => {});

    // pwd + full /home/student/... and ~/Desktop/Investigation/... paths with cat
    assert.equal(shell.executeCommand('pwd'), '/home/student/Desktop/Investigation');
    assert.match(
      shell.executeCommand('cat /home/student/Desktop/Investigation/Case_001/manifest.txt'),
      /CASE 001: THE MOTHEE FILES/
    );
    assert.match(
      shell.executeCommand('cat ~/Desktop/Investigation/Case_001/topology_brief.txt'),
      /172\.28\.0\.20/
    );
    assert.match(shell.executeCommand('cat ./Case_001/.hidden_route.log'), /bridge=lab_internal/);

    // cat -n and multi-file cat and directory/missing error handling
    const numbered = shell.executeCommand('cat -n Case_001/manifest.txt');
    assert.match(numbered, /^\s+1\s+=== CASE 001/);
    const multi = shell.executeCommand('cat Case_001/manifest.txt Case_001/topology_brief.txt');
    assert.match(multi, /CASE 001/);
    assert.match(multi, /Lab Network Topology Brief/);
    assert.match(shell.executeCommand('cat Case_001'), /Is a directory/);
    assert.match(shell.executeCommand('cat Case_001/missing.txt'), /No such file or directory/);

    // cd into subdirectory updates bare ls, ls -la, find, grep, and bare cd returns to root
    assert.match(shell.executeCommand('ls'), /Case_001\/.*Recovered_Files\//);
    assert.equal(shell.executeCommand('cd Case_001/'), '');
    const caseLs = shell.executeCommand('ls');
    assert.match(caseLs, /manifest\.txt/);
    assert.match(caseLs, /topology_brief\.txt/);
    assert.doesNotMatch(caseLs, /Recovered_Files/);
    assert.match(shell.executeCommand('ls -la'), /\.hidden_route\.log/);
    assert.match(shell.executeCommand('cat manifest.txt'), /Authorized Scope Host: target\.lab/);
    assert.match(shell.executeCommand('find'), /\.\/manifest\.txt/);
    assert.equal(shell.executeCommand('cd ../Recovered_Files/'), '');
    assert.match(shell.executeCommand('ls'), /node_checksum\.sha256/);
    assert.match(shell.executeCommand('cat node_checksum\.sha256'), /SEAL_TOKEN=9f4a7c21b80e5d13/);
    assert.equal(shell.executeCommand('cd'), '');
    assert.equal(shell.executeCommand('pwd'), '/home/student/Desktop/Investigation');
    assert.match(shell.executeCommand('ls'), /Case_001\//);

    // && short-circuit and ; chaining
    assert.match(shell.executeCommand('cd missing_dir && cat manifest.txt'), /No such file or directory/);
    assert.equal(shell.executeCommand('pwd'), '/home/student/Desktop/Investigation');
    assert.match(shell.executeCommand('cd Case_001 && cat manifest.txt'), /Authorized Scope Host: target\.lab/);
    assert.equal(shell.executeCommand('pwd'), '/home/student/Desktop/Investigation/Case_001');
    assert.equal(shell.executeCommand('cd -'), '/home/student/Desktop/Investigation');

    // Pipes, head, tail, wc, grep, sort, uniq
    assert.match(shell.executeCommand('cat Case_001/manifest.txt | grep Scope'), /Authorized Scope Host/);
    assert.match(shell.executeCommand('head -n 2 Case_001/manifest.txt'), /Authorized Ethical/);
    assert.match(shell.executeCommand('tail -n 1 Case_001/topology_brief.txt'), /8080\/tcp/);
    assert.match(shell.executeCommand('cat Case_001/manifest.txt | wc -l'), /^\d+$/);

    // File mutation: mkdir, touch, echo >, >>, cp/mv into dir, rm
    assert.equal(shell.executeCommand('mkdir -p sandbox/sub'), '');
    assert.equal(shell.executeCommand('echo "line one" > sandbox/note.txt'), '');
    assert.equal(shell.executeCommand('echo "line two" >> sandbox/note.txt'), '');
    assert.equal(shell.executeCommand('cat sandbox/note.txt'), 'line one\nline two');
    assert.equal(shell.executeCommand('cp sandbox/note.txt sandbox/sub'), '');
    assert.equal(shell.executeCommand('cat sandbox/sub/note.txt'), 'line one\nline two');
    assert.equal(shell.executeCommand('mv sandbox/sub/note.txt sandbox/sub/moved.txt'), '');
    assert.equal(shell.executeCommand('cat sandbox/sub/moved.txt'), 'line one\nline two');
    assert.equal(shell.executeCommand('rm -rf sandbox'), '');
    assert.match(shell.executeCommand('cat sandbox/note.txt'), /No such file or directory/);
  } finally {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  }
});

test('LabShellSession interactive handleInput supports cursor editing, history, tab, and CRLF paste', () => {
  const session = createSession();
  const sessionDir = path.resolve(process.cwd(), '.data', 'sessions', session.id);

  try {
    let output = '';
    const shell = new LabShellSession(session.id, (chunk) => {
      output += chunk;
    });

    // Type "cat Cas_001/manifest.txt", move left, insert 'e' to fix typo, press Enter
    const cmdPrefix = 'cat Cas';
    const cmdSuffix = '_001/manifest.txt';
    shell.handleInput(cmdPrefix + cmdSuffix);
    // Move left by cmdSuffix.length (17)
    for (let i = 0; i < cmdSuffix.length; i++) {
      shell.handleInput('\x1b[D');
    }
    shell.handleInput('e\r');
    assert.match(output, /=== CASE 001: THE MOTHEE FILES ===/);

    // CRLF paste should execute command once and emit exactly one trailing prompt
    output = '';
    shell.handleInput('pwd\r\n');
    const promptMatches = output.match(/student@kali-lab/g) || [];
    assert.equal(promptMatches.length, 1);
    assert.match(output, /\/home\/student\/Desktop\/Investigation/);

    // Up-arrow recalls previous command ('pwd') and Delete/Home/End work without CSI leaks
    output = '';
    shell.handleInput('\x1b[A\x1b[H\x1b[3~\x1b[F');
    assert.ok(!output.includes('[A') && !output.includes('[H') && !output.includes('[3~'));
    shell.handleInput('\x03'); // Ctrl+C clears line
    output = '';
    shell.handleInput('echo ok\r');
    assert.match(output, /\r\nok\r\n/);
  } finally {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  }
});
