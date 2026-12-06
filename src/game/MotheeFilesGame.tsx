import { useState } from 'react';
import { BedroomScene } from './bedroom/BedroomScene';
import { KaliDesktop } from './kali/KaliDesktop';

interface MotheeFilesGameProps {
  onExitGame: () => void;
}

export function MotheeFilesGame({ onExitGame }: MotheeFilesGameProps) {
  const [phase, setPhase] = useState<'bedroom' | 'desktop'>('bedroom');

  return phase === 'bedroom' ? (
    <BedroomScene
      onEnterDesktop={() => setPhase('desktop')}
      onExitGame={onExitGame}
    />
  ) : (
    <KaliDesktop onExitGame={onExitGame} />
  );
}
