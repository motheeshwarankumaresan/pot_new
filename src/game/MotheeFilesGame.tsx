import { useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';
import { useMobilePortraitPrompt } from '../hooks/useMobilePortraitPrompt';
import { BedroomScene } from './bedroom/BedroomScene';
import { KaliDesktop } from './kali/KaliDesktop';

interface MotheeFilesGameProps {
  onExitGame: () => void;
}

export function MotheeFilesGame({ onExitGame }: MotheeFilesGameProps) {
  const [phase, setPhase] = useState<'bedroom' | 'desktop'>('bedroom');
  const { showRotatePrompt, dismissRotatePrompt } = useMobilePortraitPrompt();

  return (
    <>
      {phase === 'bedroom' ? (
        <BedroomScene
          onEnterDesktop={() => setPhase('desktop')}
          onExitGame={onExitGame}
        />
      ) : (
        <KaliDesktop onExitGame={onExitGame} />
      )}

      {showRotatePrompt && (
        <div
          data-testid="game-rotate-prompt"
          role="dialog"
          aria-modal="false"
          aria-label="Rotate mobile suggestion"
          className="fixed inset-x-3 top-14 z-[90] mx-auto max-w-sm rounded-xl border border-[#f08a4b]/60 bg-[#0b1324]/95 p-4 text-center shadow-2xl backdrop-blur-md"
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#f08a4b]/40 bg-[#f08a4b]/15 text-[#f08a4b]">
            <Smartphone className="h-5 w-5 rotate-90" aria-hidden="true" />
          </div>
          <h2 className="mt-2.5 font-mono text-sm font-semibold text-white">
            Rotate your mobile to landscape
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Landscape mode makes the 3D bedroom, Terminal, and Kali desktop much
            easier to see and tap.
          </p>
          <p className="mt-2.5 flex items-center justify-center gap-1.5 font-mono text-[11px] text-sky-300">
            <RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Auto-switches when rotated to landscape</span>
          </p>
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              data-testid="dismiss-game-rotate-btn"
              onClick={dismissRotatePrompt}
              className="min-h-[38px] w-full cursor-pointer rounded-md bg-[#f08a4b] px-4 py-2 font-mono text-xs font-semibold text-[#14100c] hover:bg-[#f7a16d]"
            >
              Continue in Portrait
            </button>
          </div>
        </div>
      )}
    </>
  );
}
