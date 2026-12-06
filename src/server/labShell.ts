import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  listWorkspaceDirectory,
  loadSession,
  readWorkspaceFile,
  resolveConfinedPath,
  writeWorkspaceFile,
} from './sessionStore';
import { handleIsolatedTargetQuery } from './targetApp';

function splitCommandSequence(
  line: string
): Array<{ op: 'start' | '&&' | ';'; cmd: string }> {
  const parts: Array<{ op: 'start' | '&&' | ';'; cmd: string }> = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  let nextOp: 'start' | '&&' | ';' = 'start';

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '&' && line[i + 1] === '&') {
      if (cur.trim()) parts.push({ op: nextOp, cmd: cur.trim() });
      cur = '';
      nextOp = '&&';
      i += 1;
      continue;
    }
    if (ch === ';') {
      if (cur.trim()) parts.push({ op: nextOp, cmd: cur.trim() });
      cur = '';
      nextOp = ';';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) {
    parts.push({ op: nextOp, cmd: cur.trim() });
  }
  return parts;
}

function splitPipelineStages(line: string): string[] {
  const stages: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '|') {
      stages.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim() || stages.length > 0) {
    stages.push(cur.trim());
  }
  return stages.filter(Boolean);
}

function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '>') {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      if (input[i + 1] === '>') {
        tokens.push('>>');
        i += 1;
      } else {
        tokens.push('>');
      }
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

function isAllowedTargetHost(raw: string): boolean {
  const clean = raw.trim().toLowerCase();
  if (clean === 'target.lab' || clean === '172.28.0.20') return true;
  try {
    const u = new URL(clean.startsWith('http') ? clean : `http://${clean}`);
    return u.hostname === 'target.lab' || u.hostname === '172.28.0.20';
  } catch {
    return false;
  }
}

export class LabShellSession {
  private readonly sessionId: string;
  private cwdRel = '';
  private prevCwdRel = '';
  private lineBuffer = '';
  private cursorPos = 0;
  private history: string[] = [];
  private historyIndex = -1;
  private readonly emitOutput: (text: string) => void;

  constructor(sessionId: string, emitOutput: (text: string) => void) {
    this.sessionId = sessionId;
    this.emitOutput = emitOutput;
  }

  private getWorkspaceRoot(): string {
    return path.resolve(process.cwd(), '.data', 'sessions', this.sessionId, 'workspace');
  }

  private resolveFromCwd(target = '.'): string {
    const root = this.getWorkspaceRoot();
    const cleaned = target.trim();
    if (!cleaned || cleaned === '.') {
      return this.cwdRel;
    }
    if (
      cleaned === '~' ||
      cleaned === '/home/student' ||
      cleaned === '/home/student/' ||
      cleaned === '/home/student/Desktop' ||
      cleaned === '/home/student/Desktop/' ||
      cleaned === '/home/student/Desktop/Investigation' ||
      cleaned === '/home/student/Desktop/Investigation/' ||
      cleaned === '~/Desktop' ||
      cleaned === '~/Desktop/' ||
      cleaned === '~/Desktop/Investigation' ||
      cleaned === '~/Desktop/Investigation/'
    ) {
      return '';
    }

    let subPath: string | null = null;
    if (cleaned.startsWith('/home/student/Desktop/Investigation/')) {
      subPath = cleaned.slice('/home/student/Desktop/Investigation/'.length);
    } else if (cleaned.startsWith('~/Desktop/Investigation/')) {
      subPath = cleaned.slice('~/Desktop/Investigation/'.length);
    } else if (cleaned.startsWith('~/')) {
      subPath = cleaned.slice(2);
    } else if (cleaned.startsWith('/')) {
      throw new Error(`Access denied: '${cleaned}' is outside ~/Desktop/Investigation`);
    }

    if (subPath !== null) {
      const abs = resolveConfinedPath(root, subPath);
      return path.relative(root, abs).replaceAll('\\', '/');
    }

    const joined = this.cwdRel ? `${this.cwdRel}/${cleaned}` : cleaned;
    const abs = resolveConfinedPath(root, joined);
    return path.relative(root, abs).replaceAll('\\', '/');
  }

  public getPrompt(): string {
    const loc = this.cwdRel
      ? `~/Desktop/Investigation/${this.cwdRel}`
      : '~/Desktop/Investigation';
    return `\x1b[1;32mstudent@kali-lab\x1b[0m:\x1b[1;34m${loc}\x1b[0m$ `;
  }

  public sendBanner(): void {
    this.emitOutput(
      [
        '\x1b[1;36mTHE MOTHEE FILES — Isolated Kali Lab Shell\x1b[0m',
        '\x1b[90mScope: ~/Desktop/Investigation & isolated node target.lab (172.28.0.20)\x1b[0m',
        '\x1b[90mType \x1b[33mhelp\x1b[90m for commands, \x1b[33mls -la Case_001\x1b[90m or \x1b[33mcat Case_001/manifest.txt\x1b[90m to start.\x1b[0m',
        '',
      ].join('\r\n') + this.getPrompt()
    );
  }

  private redrawLine(prevCursor: number, prevLen: number): void {
    // Move cursor back to start of user input, clear to end, print buffer, reposition cursor
    const moveLeft = prevCursor > 0 ? `\x1b[${prevCursor}D` : '';
    const clearRight = prevLen > 0 ? '\x1b[K' : '';
    const tailOffset = this.lineBuffer.length - this.cursorPos;
    const moveCursorBack = tailOffset > 0 ? `\x1b[${tailOffset}D` : '';
    this.emitOutput(moveLeft + clearRight + this.lineBuffer + moveCursorBack);
  }

  private setBuffer(next: string): void {
    const prevCursor = this.cursorPos;
    const prevLen = this.lineBuffer.length;
    this.lineBuffer = next;
    this.cursorPos = next.length;
    this.redrawLine(prevCursor, prevLen);
  }

  public handleInput(data: string): void {
    let i = 0;
    while (i < data.length) {
      const ch = data[i];

      // Parse ANSI escape sequences cleanly without leaking them into lineBuffer
      if (ch === '\x1b') {
        const rest = data.slice(i);
        const match = rest.match(/^\x1b\[[0-9;]*[A-Za-z~]/);
        if (match) {
          const seq = match[0];
          i += seq.length;
          if (seq === '\x1b[A') {
            if (this.history.length > 0) {
              if (this.historyIndex === -1) this.historyIndex = this.history.length - 1;
              else if (this.historyIndex > 0) this.historyIndex -= 1;
              this.setBuffer(this.history[this.historyIndex] || '');
            }
          } else if (seq === '\x1b[B') {
            if (this.historyIndex !== -1) {
              if (this.historyIndex < this.history.length - 1) {
                this.historyIndex += 1;
                this.setBuffer(this.history[this.historyIndex] || '');
              } else {
                this.historyIndex = -1;
                this.setBuffer('');
              }
            }
          } else if (seq === '\x1b[D') {
            if (this.cursorPos > 0) {
              this.cursorPos -= 1;
              this.emitOutput('\x1b[D');
            }
          } else if (seq === '\x1b[C') {
            if (this.cursorPos < this.lineBuffer.length) {
              this.cursorPos += 1;
              this.emitOutput('\x1b[C');
            }
          } else if (seq === '\x1b[H' || seq === '\x1b[1~') {
            if (this.cursorPos > 0) {
              this.emitOutput(`\x1b[${this.cursorPos}D`);
              this.cursorPos = 0;
            }
          } else if (seq === '\x1b[F' || seq === '\x1b[4~') {
            const diff = this.lineBuffer.length - this.cursorPos;
            if (diff > 0) {
              this.emitOutput(`\x1b[${diff}C`);
              this.cursorPos = this.lineBuffer.length;
            }
          } else if (seq === '\x1b[3~') {
            // Delete key
            if (this.cursorPos < this.lineBuffer.length) {
              const prevCursor = this.cursorPos;
              const prevLen = this.lineBuffer.length;
              this.lineBuffer =
                this.lineBuffer.slice(0, this.cursorPos) +
                this.lineBuffer.slice(this.cursorPos + 1);
              this.redrawLine(prevCursor, prevLen);
            }
          }
          continue;
        }
        i += 1;
        continue;
      }

      if (ch === '\x01') {
        // Ctrl+A
        if (this.cursorPos > 0) {
          this.emitOutput(`\x1b[${this.cursorPos}D`);
          this.cursorPos = 0;
        }
        i += 1;
        continue;
      }
      if (ch === '\x05') {
        // Ctrl+E
        const diff = this.lineBuffer.length - this.cursorPos;
        if (diff > 0) {
          this.emitOutput(`\x1b[${diff}C`);
          this.cursorPos = this.lineBuffer.length;
        }
        i += 1;
        continue;
      }
      if (ch === '\x03') {
        // Ctrl+C
        this.lineBuffer = '';
        this.cursorPos = 0;
        this.historyIndex = -1;
        this.emitOutput('^C\r\n' + this.getPrompt());
        i += 1;
        continue;
      }
      if (ch === '\x0c') {
        // Ctrl+L
        this.emitOutput('\x1b[2J\x1b[H' + this.getPrompt() + this.lineBuffer);
        const diff = this.lineBuffer.length - this.cursorPos;
        if (diff > 0) this.emitOutput(`\x1b[${diff}D`);
        i += 1;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && data[i + 1] === '\n') {
          i += 1;
        }
        const cmd = this.lineBuffer;
        this.lineBuffer = '';
        this.cursorPos = 0;
        this.historyIndex = -1;
        this.emitOutput('\r\n');
        if (cmd.trim()) {
          this.history.push(cmd.trim());
          const output = this.executeCommand(cmd);
          if (output === '__CLEAR__') {
            this.emitOutput('\x1b[2J\x1b[H' + this.getPrompt());
            i += 1;
            continue;
          }
          if (output) {
            this.emitOutput(output.replaceAll('\n', '\r\n') + '\r\n');
          }
        }
        this.emitOutput(this.getPrompt());
        i += 1;
        continue;
      }
      if (ch === '\x7f' || ch === '\b') {
        if (this.cursorPos > 0) {
          const prevCursor = this.cursorPos;
          const prevLen = this.lineBuffer.length;
          this.lineBuffer =
            this.lineBuffer.slice(0, this.cursorPos - 1) +
            this.lineBuffer.slice(this.cursorPos);
          this.cursorPos -= 1;
          this.redrawLine(prevCursor, prevLen);
        }
        i += 1;
        continue;
      }
      if (ch === '\t') {
        this.handleTabComplete();
        i += 1;
        continue;
      }
      if (ch >= ' ' && ch <= '~') {
        if (this.cursorPos === this.lineBuffer.length) {
          this.lineBuffer += ch;
          this.cursorPos += 1;
          this.emitOutput(ch);
        } else {
          const prevCursor = this.cursorPos;
          const prevLen = this.lineBuffer.length;
          this.lineBuffer =
            this.lineBuffer.slice(0, this.cursorPos) +
            ch +
            this.lineBuffer.slice(this.cursorPos);
          this.cursorPos += 1;
          this.redrawLine(prevCursor, prevLen);
        }
      }
      i += 1;
    }
  }

  private handleTabComplete(): void {
    const beforeCursor = this.lineBuffer.slice(0, this.cursorPos);
    const parts = beforeCursor.split(/\s+/);
    const last = parts[parts.length - 1] || '';
    const cmds = [
      'help', 'ls', 'cd', 'pwd', 'cat', 'less', 'more', 'head', 'tail', 'grep',
      'find', 'tree', 'wc', 'sort', 'uniq', 'echo', 'file', 'strings',
      'sha256sum', 'base64', 'ping', 'dig', 'nslookup', 'whois', 'nmap', 'nc',
      'curl', 'whatweb', 'gobuster', 'clear', 'whoami', 'id', 'hostname',
      'uname', 'ifconfig', 'ip', 'history', 'mkdir', 'touch', 'rm', 'cp', 'mv',
    ];
    if (parts.length <= 1) {
      const match = cmds.find((c) => c.startsWith(last));
      if (match) {
        const suffix = match.slice(last.length);
        this.setBuffer(this.lineBuffer + suffix);
      }
      return;
    }
    try {
      const slashIdx = last.lastIndexOf('/');
      const dirPart = slashIdx >= 0 ? last.slice(0, slashIdx) : '';
      const prefix = slashIdx >= 0 ? last.slice(slashIdx + 1) : last;
      const targetDir = this.resolveFromCwd(dirPart);
      const entries = listWorkspaceDirectory(this.sessionId, targetDir, true);
      const match = entries.find((e) => e.name.startsWith(prefix));
      if (match) {
        const add = match.name.slice(prefix.length) + (match.type === 'dir' ? '/' : '');
        const prevCursor = this.cursorPos;
        const prevLen = this.lineBuffer.length;
        this.lineBuffer =
          this.lineBuffer.slice(0, this.cursorPos) +
          add +
          this.lineBuffer.slice(this.cursorPos);
        this.cursorPos += add.length;
        this.redrawLine(prevCursor, prevLen);
      }
    } catch {
      // ignore autocomplete miss
    }
  }

  public executeCommand(rawLine: string): string {
    const session = loadSession(this.sessionId);
    if (!session) return 'Session error: unable to locate workspace.';

    const trimmedLine = rawLine.trim();
    if (!trimmedLine) return '';

    const segments = splitCommandSequence(trimmedLine);
    const allOutputs: string[] = [];
    let lastExitCode = 0;

    for (const seg of segments) {
      if (seg.op === '&&' && lastExitCode !== 0) {
        continue;
      }
      const res = this.executePipeline(seg.cmd);
      if (res.output === '__CLEAR__') return '__CLEAR__';
      lastExitCode = res.exitCode;
      if (res.output) {
        allOutputs.push(res.output);
      }
    }

    return allOutputs.join('\n');
  }

  private executePipeline(pipelineLine: string): { output: string; exitCode: number } {
    const stages = splitPipelineStages(pipelineLine);
    let pipeData: string | null = null;
    let lastExitCode = 0;

    for (let s = 0; s < stages.length; s++) {
      const tokens = tokenizeCommand(stages[s]);
      if (tokens.length === 0) continue;

      let redirectMode: 'overwrite' | 'append' | null = null;
      let redirectTarget: string | null = null;

      if (s === stages.length - 1) {
        const redirIdx = tokens.findIndex((t) => t === '>' || t === '>>');
        if (redirIdx !== -1) {
          if (!tokens[redirIdx + 1]) {
            return { output: 'syntax error near unexpected token `newline\'', exitCode: 2 };
          }
          redirectMode = tokens[redirIdx] === '>>' ? 'append' : 'overwrite';
          redirectTarget = tokens[redirIdx + 1];
          tokens.splice(redirIdx, 2);
        }
      }

      if (tokens.length === 0) continue;
      const stageResult = this.executeSingleStage(tokens, pipeData);
      if (stageResult.output === '__CLEAR__') {
        return { output: '__CLEAR__', exitCode: 0 };
      }
      lastExitCode = stageResult.exitCode;

      if (redirectMode && redirectTarget) {
        if (stageResult.exitCode !== 0 && stageResult.output) {
          return stageResult;
        }
        try {
          const rel = this.resolveFromCwd(redirectTarget);
          const cleanOut = stripAnsi(stageResult.output) + (stageResult.output ? '\n' : '');
          if (redirectMode === 'append') {
            let existing = '';
            try {
              existing = readWorkspaceFile(this.sessionId, rel).content;
            } catch {
              existing = '';
            }
            writeWorkspaceFile(this.sessionId, rel, existing + cleanOut);
          } else {
            writeWorkspaceFile(this.sessionId, rel, cleanOut);
          }
          pipeData = '';
        } catch (err) {
          return {
            output: `Error: ${err instanceof Error ? err.message : 'Redirection failed'}`,
            exitCode: 1,
          };
        }
      } else {
        pipeData = stageResult.output;
      }
    }

    return { output: pipeData ?? '', exitCode: lastExitCode };
  }

  private executeSingleStage(
    args: string[],
    stdin: string | null
  ): { output: string; exitCode: number } {
    if (args.length === 0) return { output: '', exitCode: 0 };
    const cmd = args[0];
    const rest = args.slice(1);
    const ok = (output = '') => ({ output, exitCode: 0 });
    const fail = (output: string, exitCode = 1) => ({ output, exitCode });

    try {
      switch (cmd) {
        case 'clear':
          return ok('__CLEAR__');

        case 'help':
        case 'man':
          return ok(
            [
              '\x1b[1;36mAvailable Investigation Commands:\x1b[0m',
              '  Files      : ls [-la], cd, pwd, cat [-n|-b|-s], less, head, tail, grep [-rni], find, tree',
              '  Edit/Pipe  : echo, touch, mkdir, rm [-rf], cp, mv, wc, sort, uniq  (supports |, >, >>, &&, ;)',
              '  Forensics  : file, strings, sha256sum, base64 [-d]',
              '  Network    : ping, dig, nslookup, whois, nmap, nc, ip, ifconfig',
              '  Web Recon  : curl [-i] [-H "K: V"], whatweb, gobuster dir -u http://target.lab',
              '  System     : whoami, id, hostname, uname, date, env, history, clear',
            ].join('\n')
          );

        case 'whoami':
          return ok('student');

        case 'id':
          return ok('uid=10001(student) gid=10001(student) groups=10001(student)');

        case 'hostname':
          return ok('kali-mothee-lab');

        case 'uname':
          return ok(
            rest.includes('-a')
              ? 'Linux kali-mothee-lab 6.11.2-amd64 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux'
              : 'Linux'
          );

        case 'date':
          return ok(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST');

        case 'history':
          return ok(
            this.history.map((h, idx) => `${String(idx + 1).padStart(4, ' ')}  ${h}`).join('\n')
          );

        case 'env':
          return ok(
            [
              'USER=student',
              'HOME=/home/student',
              'PWD=' +
                (this.cwdRel
                  ? `/home/student/Desktop/Investigation/${this.cwdRel}`
                  : '/home/student/Desktop/Investigation'),
              'SHELL=/bin/bash',
              'LAB_SCOPE=target.lab (172.28.0.20)',
            ].join('\n')
          );

        case 'echo':
          return ok(rest.join(' '));

        case 'pwd':
          return ok(
            this.cwdRel
              ? `/home/student/Desktop/Investigation/${this.cwdRel}`
              : '/home/student/Desktop/Investigation'
          );

        case 'cd': {
          const target = rest[0] || '~';
          if (target === '-') {
            const swap = this.prevCwdRel;
            this.prevCwdRel = this.cwdRel;
            this.cwdRel = swap;
            return ok(
              this.cwdRel
                ? `/home/student/Desktop/Investigation/${this.cwdRel}`
                : '/home/student/Desktop/Investigation'
            );
          }
          const nextRel = this.resolveFromCwd(target);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), nextRel);
          if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) {
            return fail(`cd: ${target}: No such file or directory`);
          }
          this.prevCwdRel = this.cwdRel;
          this.cwdRel = nextRel;
          return ok('');
        }

        case 'ls': {
          let showHidden = false;
          let longFmt = false;
          const targets: string[] = [];
          for (const a of rest) {
            if (a.startsWith('-') && a.length > 1) {
              if (a.includes('a') || a === '--all') showHidden = true;
              if (a.includes('l')) longFmt = true;
            } else {
              targets.push(a);
            }
          }
          const targetArg = targets[0] || '.';
          const relPath = this.resolveFromCwd(targetArg);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), relPath);
          if (!fs.existsSync(abs)) {
            return fail(`ls: cannot access '${targetArg}': No such file or directory`);
          }
          if (!fs.statSync(abs).isDirectory()) {
            const st = fs.statSync(abs);
            const nm = path.basename(abs);
            return ok(
              longFmt
                ? `-rw-r--r--  student student ${String(st.size).padStart(6, ' ')}  ${nm}`
                : nm
            );
          }
          const entries = listWorkspaceDirectory(this.sessionId, relPath, showHidden);
          if (entries.length === 0) return ok('');
          if (!longFmt) {
            return ok(
              entries
                .map((e) =>
                  e.type === 'dir' ? `\x1b[1;34m${e.name}/\x1b[0m` : e.name
                )
                .join('  ')
            );
          }
          return ok(
            entries
              .map((e) => {
                const perm = e.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--';
                const sz = String(e.size).padStart(6, ' ');
                const name =
                  e.type === 'dir' ? `\x1b[1;34m${e.name}/\x1b[0m` : e.name;
                return `${perm}  student student ${sz}  ${name}`;
              })
              .join('\n')
          );
        }

        case 'cat':
        case 'less':
        case 'more': {
          let numberLines = false;
          let numberNonBlank = false;
          let squeezeBlank = false;
          let stopFlags = false;
          const files: string[] = [];
          for (const a of rest) {
            if (!stopFlags && a === '--') {
              stopFlags = true;
              continue;
            }
            if (!stopFlags && a.startsWith('-') && a.length > 1) {
              if (a === '--number') {
                numberLines = true;
              } else if (a === '--number-nonblank') {
                numberNonBlank = true;
              } else if (a === '--squeeze-blank') {
                squeezeBlank = true;
              } else {
                for (const flagChar of a.slice(1)) {
                  if (flagChar === 'n') numberLines = true;
                  else if (flagChar === 'b') numberNonBlank = true;
                  else if (flagChar === 's') squeezeBlank = true;
                  else if (flagChar === 'A' || flagChar === 'E' || flagChar === 'T' || flagChar === 'v') {
                    // accepted display flags
                  } else {
                    return fail(`${cmd}: invalid option -- '${flagChar}'`);
                  }
                }
              }
            } else {
              files.push(a);
            }
          }

          const formatContent = (rawText: string, lineCounter: { value: number }): string => {
            let lines = rawText.trimEnd().split('\n');
            if (squeezeBlank) {
              const squeezed: string[] = [];
              let prevEmpty = false;
              for (const l of lines) {
                const isEmpty = l.length === 0;
                if (isEmpty && prevEmpty) continue;
                squeezed.push(l);
                prevEmpty = isEmpty;
              }
              lines = squeezed;
            }
            if (numberNonBlank) {
              return lines
                .map((l) =>
                  l.length > 0
                    ? `${String(lineCounter.value++).padStart(5, ' ')}  ${l}`
                    : ''
                )
                .join('\n');
            }
            if (numberLines) {
              return lines
                .map((l) => `${String(lineCounter.value++).padStart(5, ' ')}  ${l}`)
                .join('\n');
            }
            return lines.join('\n');
          };

          const lineCounter = { value: 1 };

          if (files.length === 0) {
            if (stdin !== null) {
              return ok(formatContent(stripAnsi(stdin), lineCounter));
            }
            return fail(`${cmd}: missing file operand (example: cat Case_001/manifest.txt)`);
          }

          const outputs: string[] = [];
          let hadError = false;
          for (const fileArg of files) {
            try {
              const rel = this.resolveFromCwd(fileArg);
              const abs = resolveConfinedPath(this.getWorkspaceRoot(), rel);
              if (!fs.existsSync(abs)) {
                outputs.push(`${cmd}: ${fileArg}: No such file or directory`);
                hadError = true;
                continue;
              }
              if (fs.statSync(abs).isDirectory()) {
                outputs.push(`${cmd}: ${fileArg}: Is a directory`);
                hadError = true;
                continue;
              }
              const f = readWorkspaceFile(this.sessionId, rel);
              outputs.push(formatContent(f.content, lineCounter));
            } catch (err) {
              outputs.push(
                `${cmd}: ${fileArg}: ${err instanceof Error ? err.message : 'Unable to read file'}`
              );
              hadError = true;
            }
          }
          return { output: outputs.join('\n'), exitCode: hadError ? 1 : 0 };
        }

        case 'head':
        case 'tail': {
          let count = 10;
          let fileArg = '';
          for (let i = 0; i < rest.length; i++) {
            if (rest[i] === '-n' && rest[i + 1]) {
              count = Math.max(1, Math.min(200, Number(rest[++i]) || 10));
            } else if (/^-\d+$/.test(rest[i])) {
              count = Math.max(1, Math.min(200, Number(rest[i].slice(1)) || 10));
            } else if (!rest[i].startsWith('-')) {
              fileArg = rest[i];
            }
          }
          const rawContent = fileArg
            ? readWorkspaceFile(this.sessionId, this.resolveFromCwd(fileArg)).content
            : stripAnsi(stdin || '');
          if (!fileArg && stdin === null) return fail(`${cmd}: missing file operand`);
          const lines = rawContent.trimEnd().split('\n');
          return ok((cmd === 'head' ? lines.slice(0, count) : lines.slice(-count)).join('\n'));
        }

        case 'wc': {
          const fileArg = rest.find((a) => !a.startsWith('-'));
          const text = fileArg
            ? readWorkspaceFile(this.sessionId, this.resolveFromCwd(fileArg)).content
            : stripAnsi(stdin || '');
          const lines = text ? text.trimEnd().split('\n').length : 0;
          const words = text.trim() ? text.trim().split(/\s+/).length : 0;
          const bytes = Buffer.byteLength(text, 'utf8');
          if (rest.includes('-l')) return ok(`${lines}`);
          if (rest.includes('-w')) return ok(`${words}`);
          if (rest.includes('-c')) return ok(`${bytes}`);
          return ok(`${lines}  ${words}  ${bytes}${fileArg ? ' ' + fileArg : ''}`);
        }

        case 'sort': {
          const fileArg = rest.find((a) => !a.startsWith('-'));
          const text = fileArg
            ? readWorkspaceFile(this.sessionId, this.resolveFromCwd(fileArg)).content
            : stripAnsi(stdin || '');
          const lines = text.trimEnd().split('\n').sort();
          if (rest.includes('-r')) lines.reverse();
          return ok(lines.join('\n'));
        }

        case 'uniq': {
          const text = stripAnsi(stdin || '');
          const out: string[] = [];
          for (const line of text.trimEnd().split('\n')) {
            if (out[out.length - 1] !== line) out.push(line);
          }
          return ok(out.join('\n'));
        }

        case 'find':
        case 'tree': {
          const startRel = this.resolveFromCwd(rest[0] || '.');
          const out: string[] = [];
          const walk = (dirRel: string, depth: number) => {
            const items = listWorkspaceDirectory(this.sessionId, dirRel, true);
            for (const item of items) {
              if (cmd === 'tree') {
                out.push(`${'  '.repeat(depth)}|-- ${item.name}${item.type === 'dir' ? '/' : ''}`);
              } else {
                const relFromStart =
                  startRel && item.path.startsWith(`${startRel}/`)
                    ? item.path.slice(startRel.length + 1)
                    : item.path;
                out.push('./' + relFromStart);
              }
              if (item.type === 'dir') walk(item.path, depth + 1);
            }
          };
          walk(startRel, 0);
          return ok(out.join('\n'));
        }

        case 'grep': {
          let ignoreCase = false;
          let invertMatch = false;
          const positional: string[] = [];
          for (const a of rest) {
            if (a.startsWith('-') && a.length > 1) {
              if (a.includes('i')) ignoreCase = true;
              if (a.includes('v')) invertMatch = true;
            } else {
              positional.push(a);
            }
          }
          const pattern = positional[0];
          const targetArg = positional[1] || (stdin === null ? '.' : '');
          if (!pattern) return fail('Usage: grep [-rni] <pattern> [path]');
          const needle = ignoreCase ? pattern.toLowerCase() : pattern;
          const matches: string[] = [];

          if (!targetArg && stdin !== null) {
            stripAnsi(stdin)
              .split('\n')
              .forEach((line) => {
                const hay = ignoreCase ? line.toLowerCase() : line;
                const hit = hay.includes(needle);
                if (invertMatch ? !hit : hit) matches.push(line);
              });
            return { output: matches.join('\n'), exitCode: matches.length > 0 ? 0 : 1 };
          }

          const scanFile = (rel: string) => {
            const f = readWorkspaceFile(this.sessionId, rel);
            f.content.split('\n').forEach((line, idx) => {
              const hay = ignoreCase ? line.toLowerCase() : line;
              const hit = hay.includes(needle);
              if (invertMatch ? !hit : hit) {
                matches.push(`\x1b[35m${rel}\x1b[0m:\x1b[32m${idx + 1}\x1b[0m:${line}`);
              }
            });
          };

          const relTarget = this.resolveFromCwd(targetArg);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), relTarget);
          if (!fs.existsSync(abs)) {
            return fail(`grep: ${targetArg}: No such file or directory`);
          }
          if (fs.statSync(abs).isDirectory()) {
            const walk = (dirRel: string) => {
              for (const item of listWorkspaceDirectory(this.sessionId, dirRel, true)) {
                if (item.type === 'dir') walk(item.path);
                else scanFile(item.path);
              }
            };
            walk(relTarget);
          } else {
            scanFile(relTarget);
          }
          return matches.length > 0 ? ok(matches.join('\n')) : fail('(no matches)');
        }

        case 'file': {
          if (!rest[0]) return fail('Usage: file <path>');
          const rel = this.resolveFromCwd(rest[0]);
          const f = readWorkspaceFile(this.sessionId, rel);
          const trimmed = f.content.trim();
          const kind = trimmed.startsWith('{')
            ? 'JSON data'
            : 'ASCII / UTF-8 text';
          return ok(`${rel}: ${kind} (${f.size} bytes)`);
        }

        case 'strings': {
          if (!rest[0]) return fail('Usage: strings <path>');
          const f = readWorkspaceFile(this.sessionId, this.resolveFromCwd(rest[0]));
          const found = f.content.match(/[\x20-\x7e]{4,}/g) || [];
          return ok(found.join('\n'));
        }

        case 'sha256sum': {
          if (!rest[0] && stdin !== null) {
            const digest = crypto.createHash('sha256').update(stripAnsi(stdin), 'utf8').digest('hex');
            return ok(`${digest}  -`);
          }
          if (!rest[0]) return fail('Usage: sha256sum <path>');
          const rel = this.resolveFromCwd(rest[0]);
          const f = readWorkspaceFile(this.sessionId, rel);
          const digest = crypto.createHash('sha256').update(f.content, 'utf8').digest('hex');
          return ok(`${digest}  ${rel}`);
        }

        case 'base64': {
          const decode = rest.includes('-d') || rest.includes('--decode');
          const fileArg = rest.find((a) => !a.startsWith('-'));
          const text = fileArg
            ? readWorkspaceFile(this.sessionId, this.resolveFromCwd(fileArg)).content.trim()
            : stripAnsi(stdin || '').trim();
          if (decode) {
            return ok(Buffer.from(text, 'base64').toString('utf8'));
          }
          return ok(Buffer.from(text, 'utf8').toString('base64'));
        }

        case 'mkdir': {
          const targets = rest.filter((a) => !a.startsWith('-'));
          if (targets.length === 0) return fail('mkdir: missing operand');
          for (const target of targets) {
            const rel = this.resolveFromCwd(target);
            const abs = resolveConfinedPath(this.getWorkspaceRoot(), rel);
            fs.mkdirSync(abs, { recursive: true });
          }
          return ok('');
        }

        case 'touch': {
          const targets = rest.filter((a) => !a.startsWith('-'));
          if (targets.length === 0) return fail('touch: missing file operand');
          for (const target of targets) {
            const rel = this.resolveFromCwd(target);
            const abs = resolveConfinedPath(this.getWorkspaceRoot(), rel);
            if (!fs.existsSync(abs)) {
              writeWorkspaceFile(this.sessionId, rel, '');
            } else {
              const now = new Date();
              fs.utimesSync(abs, now, now);
            }
          }
          return ok('');
        }

        case 'rm': {
          let recursive = false;
          let force = false;
          const targets: string[] = [];
          for (const a of rest) {
            if (a.startsWith('-') && a.length > 1) {
              if (a.includes('r') || a.includes('R')) recursive = true;
              if (a.includes('f')) force = true;
            } else {
              targets.push(a);
            }
          }
          if (targets.length === 0) return fail('rm: missing operand');
          for (const target of targets) {
            const rel = this.resolveFromCwd(target);
            if (!rel) return fail('rm: refusing to remove Investigation root');
            const abs = resolveConfinedPath(this.getWorkspaceRoot(), rel);
            if (!fs.existsSync(abs)) {
              if (force) continue;
              return fail(`rm: cannot remove '${target}': No such file or directory`);
            }
            if (fs.statSync(abs).isDirectory()) {
              if (!recursive) return fail(`rm: cannot remove '${target}': Is a directory`);
              fs.rmSync(abs, { recursive: true, force });
            } else {
              fs.unlinkSync(abs);
            }
          }
          return ok('');
        }

        case 'cp':
        case 'mv': {
          const positional = rest.filter((a) => !a.startsWith('-'));
          if (positional.length < 2) return fail(`Usage: ${cmd} <src> <dst>`);
          const srcRel = this.resolveFromCwd(positional[0]);
          let dstRel = this.resolveFromCwd(positional[1]);
          const dstAbs = resolveConfinedPath(this.getWorkspaceRoot(), dstRel);
          if (fs.existsSync(dstAbs) && fs.statSync(dstAbs).isDirectory()) {
            const base = path.posix.basename(srcRel);
            dstRel = dstRel ? `${dstRel}/${base}` : base;
          }
          const f = readWorkspaceFile(this.sessionId, srcRel);
          writeWorkspaceFile(this.sessionId, dstRel, f.content);
          if (cmd === 'mv') {
            fs.unlinkSync(resolveConfinedPath(this.getWorkspaceRoot(), srcRel));
          }
          return ok('');
        }

        case 'ip':
        case 'ifconfig':
          return ok(
            [
              'eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500',
              '        inet 172.28.0.10  netmask 255.255.255.0  broadcast 172.28.0.255',
              '        scope: lab_internal -> target.lab (172.28.0.20)',
            ].join('\n')
          );

        case 'ping': {
          const host = rest.find((a) => !a.startsWith('-')) || '';
          if (!host) return fail('Usage: ping [-c 3] target.lab');
          if (!isAllowedTargetHost(host)) {
            return fail(`ping: scope policy blocked "${host}". Only target.lab (172.28.0.20) is permitted.`);
          }
          const health = handleIsolatedTargetQuery('http://target.lab/api/health');
          return ok(
            [
              `PING target.lab (172.28.0.20) 56(84) bytes of data.`,
              `64 bytes from 172.28.0.20: icmp_seq=1 ttl=64 time=0.41 ms (HTTP status ${health.status})`,
              `64 bytes from 172.28.0.20: icmp_seq=2 ttl=64 time=0.38 ms`,
              `--- target.lab ping statistics ---`,
              `2 packets transmitted, 2 received, 0% packet loss`,
            ].join('\n')
          );
        }

        case 'dig':
        case 'nslookup': {
          const host = rest.find((a) => !a.startsWith('-')) || 'target.lab';
          if (!isAllowedTargetHost(host)) {
            return fail(`${cmd}: out-of-scope host "${host}". Use target.lab.`);
          }
          return ok(
            [
              `; <<>> ${cmd} target.lab <<>>`,
              `target.lab.             60      IN      A       172.28.0.20`,
              `;; Bridge: lab_internal (172.28.0.0/24)`,
            ].join('\n')
          );
        }

        case 'whois': {
          const host = rest[0] || 'target.lab';
          if (!isAllowedTargetHost(host)) {
            return fail(`whois: out-of-scope host "${host}". Use target.lab.`);
          }
          return ok(
            [
              'Domain Name: TARGET.LAB',
              'Network: lab_internal (172.28.0.0/24)',
              'Target IP: 172.28.0.20',
              'Service Label: mothee-staging-archive',
              'Maintainer: mothee-guest (Tiruchengode Study Node)',
            ].join('\n')
          );
        }

        case 'nmap': {
          const host = rest.find((a) => !a.startsWith('-')) || '';
          if (!host) return fail('Usage: nmap [-sV] target.lab');
          if (!isAllowedTargetHost(host)) {
            return fail(`nmap: scope restriction blocks "${host}". Target target.lab or 172.28.0.20.`);
          }
          const res = handleIsolatedTargetQuery('http://target.lab/api/health');
          const serverBanner = res.headers['X-Powered-By'] || 'MotheeNode/1.4-staging';
          return ok(
            [
              `Starting Nmap scan against ${host} (172.28.0.20)`,
              `Host is up (0.0004s latency).`,
              `PORT     STATE SERVICE VERSION`,
              `8080/tcp open  http    ${serverBanner} (${res.headers['X-Lab-Service']})`,
              `Nmap done: 1 IP address (1 host up) scanned.`,
            ].join('\n')
          );
        }

        case 'nc': {
          const host = rest.find((a) => !a.startsWith('-')) || '';
          if (!host || !isAllowedTargetHost(host)) {
            return fail('Usage: nc -nv target.lab 8080');
          }
          const res = handleIsolatedTargetQuery('http://target.lab/');
          return ok(
            [
              `Connection to ${host} (172.28.0.20) 8080 port [tcp/http-alt] succeeded!`,
              `Service Banner: ${res.headers['X-Powered-By']} | X-Lab-Service: ${res.headers['X-Lab-Service']}`,
            ].join('\n')
          );
        }

        case 'curl': {
          let includeHeaders = false;
          let headOnly = false;
          const headers: Record<string, string> = {};
          let targetUrl = '';
          for (let i = 0; i < rest.length; i++) {
            const tok = rest[i];
            if (tok === '-i') includeHeaders = true;
            else if (tok === '-I') headOnly = true;
            else if (tok === '-s' || tok === '-L') continue;
            else if (tok === '-H' && rest[i + 1]) {
              const hdr = rest[++i];
              const idx = hdr.indexOf(':');
              if (idx > 0) {
                headers[hdr.slice(0, idx).trim()] = hdr.slice(idx + 1).trim();
              }
            } else if (!tok.startsWith('-')) {
              targetUrl = tok;
            }
          }
          if (!targetUrl) return fail('Usage: curl [-i] [-H "Header: Value"] http://target.lab/');
          const res = handleIsolatedTargetQuery(targetUrl, headers);
          const hdrBlock = [
            `HTTP/1.1 ${res.status} ${res.statusText}`,
            ...Object.entries(res.headers).map(([k, v]) => `${k}: ${v}`),
          ].join('\n');
          const exitCode = res.status >= 400 ? 1 : 0;
          if (headOnly) return { output: hdrBlock, exitCode };
          return { output: includeHeaders ? `${hdrBlock}\n\n${res.body}` : res.body, exitCode };
        }

        case 'whatweb': {
          const targetUrl = rest[0] || 'http://target.lab/';
          const res = handleIsolatedTargetQuery(targetUrl);
          if (res.status === 403) return fail(res.body);
          return ok(
            `${res.url} [${res.status} ${res.statusText}] Server[${res.headers.Server}], X-Powered-By[${res.headers['X-Powered-By']}], X-Lab-Service[${res.headers['X-Lab-Service']}]`
          );
        }

        case 'gobuster': {
          let url = 'http://target.lab';
          for (let i = 0; i < rest.length; i++) {
            if ((rest[i] === '-u' || rest[i] === '--url') && rest[i + 1]) {
              url = rest[++i];
            }
          }
          if (!isAllowedTargetHost(url)) {
            return fail(`gobuster: blocked out-of-scope target "${url}". Use http://target.lab`);
          }
          const paths = [
            '/robots.txt',
            '/api/health',
            '/backup/manifest.json',
            '/api/internal/preview',
            '/admin',
            '/config',
          ];
          const base = url.replace(/\/+$/, '');
          const lines = [
            `Gobuster v3.6 (Isolated Scope: ${base})`,
            '===============================================================',
          ];
          for (const p of paths) {
            const res = handleIsolatedTargetQuery(`${base}${p}`);
            if (res.status !== 404) {
              lines.push(`${p.padEnd(24, ' ')} (Status: ${res.status}) [Size: ${res.body.length}]`);
            }
          }
          return ok(lines.join('\n'));
        }

        default:
          return fail(
            `${cmd}: command not found in confined lab shell. Type 'help' for supported commands.`,
            127
          );
      }
    } catch (err) {
      return fail(`Error: ${err instanceof Error ? err.message : 'Command failed'}`);
    }
  }
}
