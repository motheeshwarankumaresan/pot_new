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
  private lineBuffer = '';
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

  private resolveFromCwd(target = ''): string {
    const root = this.getWorkspaceRoot();
    if (!target || target === '~') return '';
    if (target.startsWith('~/Desktop/Investigation')) {
      const sub = target.slice('~/Desktop/Investigation'.length).replace(/^\/+/, '');
      const abs = resolveConfinedPath(root, sub);
      return path.relative(root, abs).replaceAll('\\', '/');
    }
    if (target.startsWith('~/')) {
      const sub = target.slice(2).replace(/^\/+/, '');
      const abs = resolveConfinedPath(root, sub);
      return path.relative(root, abs).replaceAll('\\', '/');
    }
    const joined = this.cwdRel ? `${this.cwdRel}/${target}` : target;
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
        '\x1b[90mType \x1b[33mhelp\x1b[90m to list commands, \x1b[33mls -la Case_001\x1b[90m to start.\x1b[0m',
        '',
      ].join('\r\n') + this.getPrompt()
    );
  }

  public handleInput(data: string): void {
    // Handle escape sequences (Arrow Up/Down)
    if (data === '\x1b[A') {
      if (this.history.length === 0) return;
      if (this.historyIndex === -1) this.historyIndex = this.history.length - 1;
      else if (this.historyIndex > 0) this.historyIndex -= 1;
      this.replaceCurrentLine(this.history[this.historyIndex] || '');
      return;
    }
    if (data === '\x1b[B') {
      if (this.historyIndex === -1) return;
      if (this.historyIndex < this.history.length - 1) {
        this.historyIndex += 1;
        this.replaceCurrentLine(this.history[this.historyIndex] || '');
      } else {
        this.historyIndex = -1;
        this.replaceCurrentLine('');
      }
      return;
    }

    for (let i = 0; i < data.length; i++) {
      const ch = data[i];
      if (ch === '\x03') {
        // Ctrl+C
        this.lineBuffer = '';
        this.historyIndex = -1;
        this.emitOutput('^C\r\n' + this.getPrompt());
        continue;
      }
      if (ch === '\x0c') {
        // Ctrl+L
        this.emitOutput('\x1b[2J\x1b[H' + this.getPrompt() + this.lineBuffer);
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        const cmd = this.lineBuffer;
        this.lineBuffer = '';
        this.historyIndex = -1;
        this.emitOutput('\r\n');
        if (cmd.trim()) {
          this.history.push(cmd.trim());
          const output = this.executeCommand(cmd);
          if (output === '__CLEAR__') {
            this.emitOutput('\x1b[2J\x1b[H' + this.getPrompt());
            continue;
          }
          if (output) {
            this.emitOutput(output.replaceAll('\n', '\r\n') + '\r\n');
          }
        }
        this.emitOutput(this.getPrompt());
        continue;
      }
      if (ch === '\x7f' || ch === '\b') {
        if (this.lineBuffer.length > 0) {
          this.lineBuffer = this.lineBuffer.slice(0, -1);
          this.emitOutput('\b \b');
        }
        continue;
      }
      if (ch === '\t') {
        this.handleTabComplete();
        continue;
      }
      if (ch >= ' ' && ch <= '~') {
        this.lineBuffer += ch;
        this.emitOutput(ch);
      }
    }
  }

  private replaceCurrentLine(next: string): void {
    const clearLen = this.lineBuffer.length;
    this.lineBuffer = next;
    this.emitOutput('\b \b'.repeat(clearLen) + next);
  }

  private handleTabComplete(): void {
    const parts = this.lineBuffer.split(/\s+/);
    const last = parts[parts.length - 1] || '';
    const cmds = [
      'help', 'ls', 'cd', 'pwd', 'cat', 'less', 'head', 'tail', 'grep', 'find',
      'file', 'strings', 'sha256sum', 'ping', 'dig', 'whois', 'nmap', 'nc',
      'curl', 'whatweb', 'gobuster', 'clear', 'whoami', 'mkdir', 'touch',
    ];
    if (parts.length <= 1) {
      const match = cmds.find((c) => c.startsWith(last));
      if (match) {
        const suffix = match.slice(last.length);
        this.lineBuffer += suffix;
        this.emitOutput(suffix);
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
        this.lineBuffer += add;
        this.emitOutput(add);
      }
    } catch {
      // ignore autocomplete miss
    }
  }

  public executeCommand(rawLine: string): string {
    const session = loadSession(this.sessionId);
    if (!session) return 'Session error: unable to locate workspace.';

    const args = tokenizeCommand(rawLine.trim());
    if (args.length === 0) return '';
    const cmd = args[0];
    const rest = args.slice(1);

    try {
      switch (cmd) {
        case 'clear':
          return '__CLEAR__';

        case 'help':
          return [
            '\x1b[1;36mAvailable Investigation Commands:\x1b[0m',
            '  Filesystem : ls [-la], cd, pwd, cat, less, head, tail, grep, find',
            '  Forensics  : file, strings, sha256sum',
            '  Network    : ping, dig, whois, nmap, nc  (scoped to target.lab / 172.28.0.20)',
            '  Web Recon  : curl [-i] [-H "K: V"], whatweb, gobuster dir -u http://target.lab',
            '  Utilities  : whoami, hostname, date, mkdir, touch, clear',
          ].join('\n');

        case 'whoami':
          return 'student';

        case 'id':
          return 'uid=10001(student) gid=10001(student) groups=10001(student)';

        case 'hostname':
          return 'kali-mothee-lab';

        case 'date':
          return new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

        case 'pwd':
          return this.cwdRel
            ? `/home/student/Desktop/Investigation/${this.cwdRel}`
            : '/home/student/Desktop/Investigation';

        case 'cd': {
          const target = rest[0] || '';
          const nextRel = this.resolveFromCwd(target);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), nextRel);
          if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) {
            return `cd: ${target}: No such directory`;
          }
          this.cwdRel = nextRel;
          return '';
        }

        case 'ls': {
          let showHidden = false;
          let longFmt = false;
          let targetArg = '';
          for (const a of rest) {
            if (a.startsWith('-')) {
              if (a.includes('a')) showHidden = true;
              if (a.includes('l')) longFmt = true;
            } else {
              targetArg = a;
            }
          }
          const relDir = this.resolveFromCwd(targetArg);
          const entries = listWorkspaceDirectory(this.sessionId, relDir, showHidden);
          if (entries.length === 0) return '';
          if (!longFmt) {
            return entries
              .map((e) =>
                e.type === 'dir' ? `\x1b[1;34m${e.name}/\x1b[0m` : e.name
              )
              .join('  ');
          }
          return entries
            .map((e) => {
              const perm = e.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--';
              const sz = String(e.size).padStart(6, ' ');
              const name =
                e.type === 'dir' ? `\x1b[1;34m${e.name}/\x1b[0m` : e.name;
              return `${perm}  student student ${sz}  ${name}`;
            })
            .join('\n');
        }

        case 'cat':
        case 'less': {
          if (!rest[0]) return `${cmd}: missing file operand`;
          const rel = this.resolveFromCwd(rest[0]);
          const f = readWorkspaceFile(this.sessionId, rel);
          return f.content.trimEnd();
        }

        case 'head':
        case 'tail': {
          let count = 10;
          let fileArg = '';
          for (let i = 0; i < rest.length; i++) {
            if (rest[i] === '-n' && rest[i + 1]) {
              count = Math.max(1, Math.min(200, Number(rest[++i]) || 10));
            } else if (!rest[i].startsWith('-')) {
              fileArg = rest[i];
            }
          }
          if (!fileArg) return `${cmd}: missing file operand`;
          const f = readWorkspaceFile(this.sessionId, this.resolveFromCwd(fileArg));
          const lines = f.content.split('\n');
          return (cmd === 'head' ? lines.slice(0, count) : lines.slice(-count)).join('\n');
        }

        case 'find': {
          const startRel = this.resolveFromCwd(rest[0] || '');
          const out: string[] = [];
          const walk = (dirRel: string) => {
            const items = listWorkspaceDirectory(this.sessionId, dirRel, true);
            for (const item of items) {
              out.push('./' + item.path);
              if (item.type === 'dir') walk(item.path);
            }
          };
          walk(startRel);
          return out.join('\n');
        }

        case 'grep': {
          let ignoreCase = false;
          const positional: string[] = [];
          for (const a of rest) {
            if (a.startsWith('-')) {
              if (a.includes('i')) ignoreCase = true;
            } else {
              positional.push(a);
            }
          }
          const pattern = positional[0];
          const targetArg = positional[1] || '';
          if (!pattern) return 'Usage: grep [-rn] <pattern> [path]';
          const needle = ignoreCase ? pattern.toLowerCase() : pattern;
          const matches: string[] = [];

          const scanFile = (rel: string) => {
            const f = readWorkspaceFile(this.sessionId, rel);
            f.content.split('\n').forEach((line, idx) => {
              const hay = ignoreCase ? line.toLowerCase() : line;
              if (hay.includes(needle)) {
                matches.push(`\x1b[35m${rel}\x1b[0m:\x1b[32m${idx + 1}\x1b[0m:${line}`);
              }
            });
          };

          const relTarget = this.resolveFromCwd(targetArg);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), relTarget);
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
          return matches.length > 0 ? matches.join('\n') : '(no matches)';
        }

        case 'file': {
          if (!rest[0]) return 'Usage: file <path>';
          const rel = this.resolveFromCwd(rest[0]);
          const f = readWorkspaceFile(this.sessionId, rel);
          const trimmed = f.content.trim();
          const kind = trimmed.startsWith('{')
            ? 'JSON data'
            : 'UTF-8 Unicode text';
          return `${rel}: ${kind} (${f.size} bytes)`;
        }

        case 'strings': {
          if (!rest[0]) return 'Usage: strings <path>';
          const f = readWorkspaceFile(this.sessionId, this.resolveFromCwd(rest[0]));
          const found = f.content.match(/[\x20-\x7e]{4,}/g) || [];
          return found.join('\n');
        }

        case 'sha256sum': {
          if (!rest[0]) return 'Usage: sha256sum <path>';
          const rel = this.resolveFromCwd(rest[0]);
          const f = readWorkspaceFile(this.sessionId, rel);
          const digest = crypto.createHash('sha256').update(f.content, 'utf8').digest('hex');
          return `${digest}  ${rel}`;
        }

        case 'mkdir': {
          if (!rest[0]) return 'mkdir: missing operand';
          const rel = this.resolveFromCwd(rest[0]);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), rel);
          fs.mkdirSync(abs, { recursive: true });
          return '';
        }

        case 'touch': {
          if (!rest[0]) return 'touch: missing file operand';
          const rel = this.resolveFromCwd(rest[0]);
          const abs = resolveConfinedPath(this.getWorkspaceRoot(), rel);
          if (!fs.existsSync(abs)) {
            writeWorkspaceFile(this.sessionId, rel, '');
          }
          return '';
        }

        case 'ping': {
          const host = rest.find((a) => !a.startsWith('-')) || '';
          if (!host) return 'Usage: ping [-c 3] target.lab';
          if (!isAllowedTargetHost(host)) {
            return `ping: scope policy blocked "${host}". Only target.lab (172.28.0.20) is permitted.`;
          }
          const health = handleIsolatedTargetQuery('http://target.lab/api/health');
          return [
            `PING target.lab (172.28.0.20) 56(84) bytes of data.`,
            `64 bytes from 172.28.0.20: icmp_seq=1 ttl=64 time=0.41 ms (HTTP status ${health.status})`,
            `64 bytes from 172.28.0.20: icmp_seq=2 ttl=64 time=0.38 ms`,
            `--- target.lab ping statistics ---`,
            `2 packets transmitted, 2 received, 0% packet loss`,
          ].join('\n');
        }

        case 'dig':
        case 'nslookup': {
          const host = rest.find((a) => !a.startsWith('-')) || 'target.lab';
          if (!isAllowedTargetHost(host)) {
            return `${cmd}: out-of-scope host "${host}". Use target.lab.`;
          }
          return [
            `; <<>> ${cmd} target.lab <<>>`,
            `target.lab.             60      IN      A       172.28.0.20`,
            `;; Bridge: lab_internal (172.28.0.0/24)`,
          ].join('\n');
        }

        case 'whois': {
          const host = rest[0] || 'target.lab';
          if (!isAllowedTargetHost(host)) {
            return `whois: out-of-scope host "${host}". Use target.lab.`;
          }
          return [
            'Domain Name: TARGET.LAB',
            'Network: lab_internal (172.28.0.0/24)',
            'Target IP: 172.28.0.20',
            'Service Label: mothee-staging-archive',
            'Maintainer: mothee-guest (Tiruchengode Study Node)',
          ].join('\n');
        }

        case 'nmap': {
          const host = rest.find((a) => !a.startsWith('-')) || '';
          if (!host) return 'Usage: nmap [-sV] target.lab';
          if (!isAllowedTargetHost(host)) {
            return `nmap: scope restriction blocks "${host}". Target target.lab or 172.28.0.20.`;
          }
          const res = handleIsolatedTargetQuery('http://target.lab/api/health');
          const serverBanner = res.headers['X-Powered-By'] || 'MotheeNode/1.4-staging';
          return [
            `Starting Nmap scan against ${host} (172.28.0.20)`,
            `Host is up (0.0004s latency).`,
            `PORT     STATE SERVICE VERSION`,
            `8080/tcp open  http    ${serverBanner} (${res.headers['X-Lab-Service']})`,
            `Nmap done: 1 IP address (1 host up) scanned.`,
          ].join('\n');
        }

        case 'nc': {
          const host = rest.find((a) => !a.startsWith('-')) || '';
          if (!host || !isAllowedTargetHost(host)) {
            return 'Usage: nc -nv target.lab 8080';
          }
          const res = handleIsolatedTargetQuery('http://target.lab/');
          return [
            `Connection to ${host} (172.28.0.20) 8080 port [tcp/http-alt] succeeded!`,
            `Service Banner: ${res.headers['X-Powered-By']} | X-Lab-Service: ${res.headers['X-Lab-Service']}`,
          ].join('\n');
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
          if (!targetUrl) return 'Usage: curl [-i] [-H "Header: Value"] http://target.lab/';
          const res = handleIsolatedTargetQuery(targetUrl, headers);
          const hdrBlock = [
            `HTTP/1.1 ${res.status} ${res.statusText}`,
            ...Object.entries(res.headers).map(([k, v]) => `${k}: ${v}`),
          ].join('\n');
          if (headOnly) return hdrBlock;
          return includeHeaders ? `${hdrBlock}\n\n${res.body}` : res.body;
        }

        case 'whatweb': {
          const targetUrl = rest[0] || 'http://target.lab/';
          const res = handleIsolatedTargetQuery(targetUrl);
          if (res.status === 403) return res.body;
          return `${res.url} [${res.status} ${res.statusText}] Server[${res.headers.Server}], X-Powered-By[${res.headers['X-Powered-By']}], X-Lab-Service[${res.headers['X-Lab-Service']}]`;
        }

        case 'gobuster': {
          let url = 'http://target.lab';
          for (let i = 0; i < rest.length; i++) {
            if ((rest[i] === '-u' || rest[i] === '--url') && rest[i + 1]) {
              url = rest[++i];
            }
          }
          if (!isAllowedTargetHost(url)) {
            return `gobuster: blocked out-of-scope target "${url}". Use http://target.lab`;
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
          const lines = [`Gobuster v3.6 (Isolated Scope: ${base})`, '==============================================================='];
          for (const p of paths) {
            const res = handleIsolatedTargetQuery(`${base}${p}`);
            if (res.status !== 404) {
              lines.push(`${p.padEnd(24, ' ')} (Status: ${res.status}) [Size: ${res.body.length}]`);
            }
          }
          return lines.join('\n');
        }

        default:
          return `${cmd}: command not found in confined lab shell. Type 'help' for supported commands.`;
      }
    } catch (err) {
      return `Error: ${err instanceof Error ? err.message : 'Command failed'}`;
    }
  }
}
