import { BookOpen } from 'lucide-react';

const SECTIONS = [
  {
    title: 'Linux Investigation Basics',
    items: [
      ['pwd / ls -la', 'Print working directory and list hidden dotfiles'],
      ['cd / cat / less', 'Traverse directories and read log or manifest files'],
      ['grep -rn "pattern" .', 'Search recursively for keywords inside logs'],
      ['find . -maxdepth 3', 'Locate artifacts across workspace subdirectories'],
    ],
  },
  {
    title: 'Networking & Recon (Inside Isolated Docker Bridge)',
    items: [
      ['ping -c 3 172.28.0.20', 'Check target reachability on lab_internal'],
      ['dig / whois target.lab', 'Inspect internal DNS and node metadata'],
      ['nmap -sV -sC 172.28.0.20', 'Discover open ports and service version banners'],
      ['nc -nv 172.28.0.20 8080', 'Grab raw service banners over TCP'],
    ],
  },
  {
    title: 'Web Enumeration & Inspection',
    items: [
      ['curl -i http://target.lab/', 'Inspect HTTP status codes and server response headers'],
      ['whatweb http://target.lab', 'Fingerprint web server stack and framework headers'],
      ['gobuster dir -u http://target.lab -w ...', 'Enumerate hidden directories and backup files'],
      ['Custom Header Inspection', 'Test authorization controls such as X-Staging-Role'],
    ],
  },
  {
    title: 'Forensics & Integrity Verification',
    items: [
      ['sha256sum file', 'Verify integrity digests against recovered manifests'],
      ['strings / file / exiftool', 'Extract ASCII markers and metadata from binary files'],
    ],
  },
];

export function ToolReferenceApp() {
  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      <div className="flex items-center gap-2 border-b border-slate-800 bg-[#11192a] px-3 py-2 font-mono text-xs text-sky-300">
        <BookOpen className="h-3.5 w-3.5" />
        <span>Ethical Pentester Field Reference</span>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {SECTIONS.map((sec) => (
          <section
            key={sec.title}
            className="rounded-lg border border-slate-800 bg-[#090d16] p-3"
          >
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-300">
              {sec.title}
            </h3>
            <div className="mt-2 divide-y divide-slate-800/80">
              {sec.items.map(([cmd, desc]) => (
                <div
                  key={cmd}
                  className="grid grid-cols-1 gap-1 py-2 font-mono text-xs sm:grid-cols-[240px_1fr]"
                >
                  <code className="text-sky-300">{cmd}</code>
                  <span className="text-slate-300">{desc}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
