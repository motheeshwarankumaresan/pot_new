import { Download, FileCheck2, LogOut, ShieldCheck } from 'lucide-react';

interface IdentityRevealProps {
  onOpenResume: () => void;
  onContinueDesktop: () => void;
  onExitGame: () => void;
}

export function IdentityReveal({
  onOpenResume,
  onContinueDesktop,
  onExitGame,
}: IdentityRevealProps) {
  return (
    <div
      data-testid="identity-reveal-overlay"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#060913]/95 p-4 text-slate-100"
    >
      <div className="w-full max-w-2xl rounded-xl border border-sky-500/40 bg-[#0b1324] p-6 shadow-2xl sm:p-8">
        <div className="inline-flex items-center gap-2 rounded bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
          <ShieldCheck className="h-4 w-4" />
          <span>INVESTIGATION COMPLETE · 10 / 10 VERIFIED</span>
        </div>

        <div className="mt-6 space-y-2 border-l-2 border-sky-500/60 pl-4 font-mono text-xs text-slate-300">
          <p>
            <span className="font-semibold text-sky-300">Alex:</span> All ten
            forensic signatures align cleanly. Every endpoint, log, and digest
            traces back to one operator.
          </p>
          <p>
            <span className="font-semibold text-amber-300">Maya:</span> Decryption
            seal confirmed. You found who built this lab.
          </p>
        </div>

        <div className="mt-6 rounded-lg border border-slate-800 bg-[#070c17] p-5 text-center">
          <div className="font-mono text-xs uppercase tracking-[0.28em] text-sky-400">
            VERIFIED OPERATOR ALIAS
          </div>
          <div className="mt-2 font-mono text-4xl font-bold tracking-widest text-white sm:text-5xl">
            MOTHEE
          </div>
          <div className="mt-3 font-serif text-2xl text-[#f08a4b] sm:text-3xl">
            Motheeshwaran Kumaresan
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Cybersecurity Student & Aspiring Penetration Tester · Tiruchengode,
            Tamil Nadu
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-testid="open-unlocked-resume-btn"
            onClick={onOpenResume}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md bg-emerald-600 px-5 py-2.5 font-mono text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <FileCheck2 className="h-4 w-4" />
            <span>Open Unlocked Resume</span>
          </button>

          <a
            href="https://drive.google.com/drive/u/0/folders/1KxRl8uXs94bweC4mVhC31bYSvolw7z7p"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="download-unlocked-resume-btn"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-emerald-400/60 bg-emerald-950/60 px-5 py-2.5 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70"
          >
            <Download className="h-4 w-4" />
            <span>Download Resume PDF</span>
          </a>

          <button
            type="button"
            onClick={onContinueDesktop}
            className="min-h-[44px] cursor-pointer rounded-md border border-slate-700 px-4 py-2.5 font-mono text-xs text-slate-200 hover:border-sky-400"
          >
            Stay on Desktop
          </button>

          <button
            type="button"
            onClick={onExitGame}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-[#f08a4b]/50 px-4 py-2.5 font-mono text-xs text-[#f08a4b] hover:bg-[#f08a4b] hover:text-[#14100c]"
          >
            <LogOut className="h-4 w-4" />
            <span>Exit to Portfolio</span>
          </button>
        </div>
      </div>
    </div>
  );
}
