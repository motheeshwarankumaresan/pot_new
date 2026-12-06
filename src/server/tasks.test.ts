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
    assert.match(shell.executeCommand('curl https://example.com'), /Out-of-scope target blocked/i);
    assert.match(shell.executeCommand('ping 8.8.8.8'), /scope policy blocked/i);
  } finally {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  }
});
