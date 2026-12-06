/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
import { Loader } from './components/Loader';
import { PinboardPanel } from './components/PinboardPanel';
import { RoomHero } from './components/RoomHero';
import { CONTENT, PanelTabId } from './content';
import { MotheeFilesGame } from './game/MotheeFilesGame';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isMediaReady, setIsMediaReady] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isGameOpen, setIsGameOpen] = useState(false);
  const [isMusicOn, setIsMusicOn] = useState(false);
  const [activeTab, setActiveTab] = useState<PanelTabId>('work');
  const [scrollTrigger, setScrollTrigger] = useState(0);

  const handleMediaReady = useCallback(() => {
    setIsMediaReady(true);
  }, []);

  const handleLoaderFinish = useCallback(() => {}, []);

  const handleToggleMusic = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      audio.volume = 0.45;
      try {
        await audio.play();
        setIsMusicOn(true);
      } catch {
        setIsMusicOn(false);
      }
    } else {
      audio.pause();
      setIsMusicOn(false);
    }
  }, []);

  const handleOpenPanel = useCallback((tab: PanelTabId = 'work') => {
    if (tab === 'game') {
      setIsPanelOpen(false);
      setIsGameOpen(true);
      return;
    }
    setActiveTab(tab);
    setScrollTrigger((n) => n + 1);
    setIsPanelOpen(true);
  }, []);

  const handleClosePanel = useCallback(() => {
    setIsPanelOpen(false);
  }, []);

  const handleSelectTab = useCallback((tab: PanelTabId) => {
    if (tab === 'game') {
      setIsPanelOpen(false);
      setIsGameOpen(true);
      return;
    }
    setActiveTab(tab);
    setScrollTrigger((n) => n + 1);
  }, []);

  const handleExitGame = useCallback(() => {
    setIsGameOpen(false);
  }, []);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#17122b]">
      <audio
        ref={audioRef}
        src={CONTENT.media.ambientAudio}
        loop
        preload="none"
        aria-hidden="true"
        data-testid="ambient-audio"
        onPlay={() => setIsMusicOn(true)}
        onPause={() => setIsMusicOn(false)}
        onEnded={() => setIsMusicOn(false)}
      />

      <Loader
        isMediaReady={isMediaReady}
        reducedMotion={reducedMotion}
        onFinish={handleLoaderFinish}
      />

      <RoomHero
        isPanelOpen={isPanelOpen || isGameOpen}
        activeTab={activeTab}
        reducedMotion={reducedMotion}
        isMusicOn={isMusicOn}
        onMediaReady={handleMediaReady}
        onOpenPanel={handleOpenPanel}
        onToggleMusic={handleToggleMusic}
      />

      <PinboardPanel
        isOpen={isPanelOpen}
        activeTab={activeTab}
        scrollTrigger={scrollTrigger}
        reducedMotion={reducedMotion}
        isMusicOn={isMusicOn}
        onClose={handleClosePanel}
        onSelectTab={handleSelectTab}
        onToggleMusic={handleToggleMusic}
      />

      {isGameOpen && <MotheeFilesGame onExitGame={handleExitGame} />}
    </div>
  );
}
