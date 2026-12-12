import { useState } from 'react';
import { Download, FileCheck2, LogOut, ShieldCheck } from 'lucide-react';
import { gameApiFetch } from './types';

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
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownloadResume = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await gameApiFetch('/api/game/resume?download=1');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Unable to download resume PDF');
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'Motheeshwaran_Kumaresan_Resume.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to download resume PDF'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      data-testid="identity-reveal-overlay"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#060913]/95 p-3 sm:p-4 text-slate-100"
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-sky-500/40 bg-[#0b1324] p-5 shadow-2xl sm:p-8">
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

          <button
            type="button"
            onClick={handleDownloadResume}
            disabled={downloading}
            data-testid="download-unlocked-resume-btn"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-emerald-400/60 bg-emerald-950/60 px-5 py-2.5 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{downloading ? 'Downloading...' : 'Download Resume PDF'}</span>
          </button>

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

        {downloadError && (
          <p className="mt-3 text-center font-mono text-xs text-rose-300">
            {downloadError}
          </p>
        )}
      </div>
    </div>
  );
}
