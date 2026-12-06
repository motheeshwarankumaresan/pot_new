import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileCheck2, Lock } from 'lucide-react';
import { gameApiFetch, GameSessionSnapshot } from '../types';

const RESUME_DRIVE_URL =
  'https://drive.google.com/drive/u/0/folders/1KxRl8uXs94bweC4mVhC31bYSvolw7z7p';

interface ResumeViewerAppProps {
  session: GameSessionSnapshot;
}

export function ResumeViewerApp({ session }: ResumeViewerAppProps) {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unlocked =
    session.finalFlagVerified && session.completedTasks.length >= 10;

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    let createdUrl: string | null = null;

    (async () => {
      try {
        const res = await gameApiFetch('/api/game/resume');
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Resume verification failed');
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setPdfBlobUrl(createdUrl);
          setVerified(true);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load resume');
        }
      }
    })();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [unlocked]);

  if (!unlocked) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#090d16] p-6 text-center text-slate-200">
        <Lock className="h-10 w-10 text-amber-400" />
        <h3 className="mt-3 font-mono text-base font-semibold text-white">
          Encrypted Resume Locked
        </h3>
        <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-400">
          Complete all 10 investigation tasks and verify the Final Flag in
          Mission Info to confirm MOTHEE&apos;s identity and unlock the resume
          PDF ({session.completedTasks.length}/10 completed).
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#0c121e] text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#11192a] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-emerald-300">
          <FileCheck2 className="h-4 w-4 shrink-0" />
          <span>Verified Dossier · Motheeshwaran Kumaresan</span>
        </div>
        {verified && (
          <div className="flex items-center gap-2">
            <a
              href={RESUME_DRIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="resume-open-tab-link"
              className="inline-flex items-center gap-1.5 rounded border border-slate-600 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-200 hover:border-sky-400 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open PDF</span>
            </a>
            {pdfBlobUrl && (
              <a
                href={pdfBlobUrl}
                download="Motheeshwaran_Kumaresan_Resume.pdf"
                data-testid="resume-download-link"
                className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1 font-mono text-[11px] font-medium text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </a>
            )}
          </div>
        )}
      </div>

      {error ? (
        <div className="p-4 font-mono text-xs text-rose-300">{error}</div>
      ) : verified && pdfBlobUrl ? (
        <object
          data={pdfBlobUrl}
          type="application/pdf"
          aria-label="Motheeshwaran Kumaresan Resume"
          data-testid="resume-pdf-viewer"
          className="min-h-0 w-full flex-1 bg-white"
        >
          <div className="flex h-full flex-col items-center justify-center bg-[#090d16] p-6 text-center text-slate-200">
            <FileCheck2 className="h-10 w-10 text-emerald-400" />
            <p className="mt-3 font-mono text-sm font-semibold text-white">
              Motheeshwaran Kumaresan — Resume PDF Unlocked
            </p>
            <p className="mt-1.5 max-w-sm text-xs text-slate-400">
              Inline PDF preview is unavailable on this browser. Use the buttons
              below to open or download the verified resume.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <a
                href={RESUME_DRIVE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-slate-600 px-3.5 py-2 font-mono text-xs text-slate-100 hover:border-sky-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Resume PDF</span>
              </a>
              <a
                href={pdfBlobUrl}
                download="Motheeshwaran_Kumaresan_Resume.pdf"
                className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3.5 py-2 font-mono text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </a>
            </div>
          </div>
        </object>
      ) : (
        <div className="p-6 font-mono text-xs text-slate-400">
          Decrypting verified Resume PDF...
        </div>
      )}
    </div>
  );
}
