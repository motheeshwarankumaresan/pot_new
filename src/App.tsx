/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { Loader } from './components/Loader';
import { PinboardPanel } from './components/PinboardPanel';
import { RoomHero } from './components/RoomHero';
import { PanelTabId } from './content';
import { MotheeFilesGame } from './game/MotheeFilesGame';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const [isMediaReady, setIsMediaReady] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isGameOpen, setIsGameOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PanelTabId>('work');
  const [scrollTrigger, setScrollTrigger] = useState(0);

  const handleMediaReady = useCallback(() => {
    setIsMediaReady(true);
  }, []);

  const handleLoaderFinish = useCallback(() => {}, []);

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
      <Loader
        isMediaReady={isMediaReady}
        reducedMotion={reducedMotion}
        onFinish={handleLoaderFinish}
      />

      <RoomHero
        isPanelOpen={isPanelOpen || isGameOpen}
        activeTab={activeTab}
        reducedMotion={reducedMotion}
        onMediaReady={handleMediaReady}
        onOpenPanel={handleOpenPanel}
      />

      <PinboardPanel
        isOpen={isPanelOpen}
        activeTab={activeTab}
        scrollTrigger={scrollTrigger}
        reducedMotion={reducedMotion}
        onClose={handleClosePanel}
        onSelectTab={handleSelectTab}
      />

      {isGameOpen && <MotheeFilesGame onExitGame={handleExitGame} />}
    </div>
  );
}
