import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { PanelTabId } from '../content';
import { getPanelSurfaceTone, shouldDismissOnDrag } from '../utils/roomLogic';
import { ContactPanel } from './ContactPanel';
import { GamePanel } from './GamePanel';
import { PoemsPanel } from './PoemsPanel';
import { StoryPanel } from './StoryPanel';
import { WorkPanel } from './WorkPanel';

interface PinboardPanelProps {
  isOpen: boolean;
  activeTab: PanelTabId;
  scrollTrigger: number;
  reducedMotion: boolean;
  isMusicOn: boolean;
  onClose: () => void;
  onSelectTab: (tab: PanelTabId) => void;
  onToggleMusic: () => void;
}

const TABS: ReadonlyArray<{ id: PanelTabId; label: string }> = [
  { id: 'work', label: 'Work' },
  { id: 'story', label: 'Story' },
  { id: 'game', label: 'Game' },
  { id: 'poems', label: 'Poems' },
  { id: 'contact', label: 'Contact' },
];

export function PinboardPanel({
  isOpen,
  activeTab,
  scrollTrigger,
  reducedMotion,
  isMusicOn,
  onClose,
  onSelectTab,
  onToggleMusic,
}: PinboardPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [dragY, setDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const dragStartYRef = useRef(0);

  const surfaceTone = getPanelSurfaceTone(activeTab);
  const isDusk = surfaceTone === 'dusk';

  const scrollTop = useCallback(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    scrollTop();
  }, [isOpen, activeTab, scrollTrigger, scrollTop]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
    setIsDraggingSheet(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSheet) return;
    const delta = Math.max(0, e.clientY - dragStartYRef.current);
    setDragY(delta);
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSheet) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (shouldDismissOnDrag(dragY, 90)) {
      setDragY(0);
      setIsDraggingSheet(false);
      onClose();
      return;
    }
    setDragY(0);
    setIsDraggingSheet(false);
  };

  const activeTitleId = `panel-title-${activeTab}`;

  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen ? true : undefined}
      className={`fixed inset-0 z-40 flex items-stretch justify-center ${
        isOpen
          ? 'pointer-events-auto visible'
          : 'pointer-events-none invisible transition-[visibility] delay-[380ms]'
      }`}
    >
      {/* Full-screen editorial panel */}
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={activeTitleId}
        data-testid="pinboard-panel"
        style={{
          transform: isOpen
            ? `translate3d(0, ${dragY}px, 0)`
            : 'translate3d(0, 100%, 0)',
        }}
        className={`relative z-10 flex h-[100dvh] w-full flex-col ${
          isDusk
            ? 'bg-[#17122b] text-[#f4ead8]'
            : 'bg-[#f4ead8] text-[#17122b]'
        } ${
          isDraggingSheet || reducedMotion
            ? ''
            : 'transition-[transform,background-color,color] duration-[380ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
        }`}
      >
        {/* Drag-down handle & sticky full-width header */}
        <div
          className={`shrink-0 border-b transition-colors ${
            isDusk
              ? 'border-[#f4ead8]/15 bg-[#17122b]/95'
              : 'border-[#17122b]/12 bg-[#f4ead8]/95'
          }`}
        >
          <div
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            className="flex cursor-grab items-center justify-center pt-2.5 pb-1 touch-none active:cursor-grabbing"
            title="Drag down to return to the room"
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-12 rounded-full ${
                isDusk ? 'bg-[#f4ead8]/25' : 'bg-[#17122b]/20'
              }`}
            />
          </div>

          <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-2 px-3 pb-3 pt-1 sm:gap-3 sm:px-10">
            <nav aria-label="Panel tabs" className="flex items-center gap-0.5 overflow-x-auto sm:gap-1">
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelectTab(tab.id)}
                    className={`min-h-[40px] cursor-pointer rounded-md px-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f08a4b] sm:min-h-[42px] sm:px-4 sm:text-sm ${
                      active
                        ? isDusk
                          ? 'bg-[#2a1f4a] text-[#f08a4b]'
                          : 'bg-[#17122b] text-[#f4ead8]'
                        : isDusk
                          ? 'text-[#f4ead8]/75 hover:text-[#f4ead8]'
                          : 'text-[#2a1f4a]/75 hover:text-[#17122b]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
              <button
                type="button"
                onClick={onToggleMusic}
                aria-pressed={isMusicOn}
                aria-label={isMusicOn ? 'Turn background music off' : 'Turn background music on'}
                data-testid="panel-music-toggle"
                className={`flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f08a4b] sm:h-11 sm:w-auto sm:px-3.5 ${
                  isMusicOn
                    ? isDusk
                      ? 'border-[#f08a4b]/70 bg-[#2a1f4a] text-[#f08a4b]'
                      : 'border-[#f08a4b] bg-[#17122b] text-[#f08a4b]'
                    : isDusk
                      ? 'border-[#f4ead8]/20 bg-[#2a1f4a] text-[#f4ead8] hover:border-[#f08a4b] hover:text-[#f08a4b]'
                      : 'border-[#17122b]/18 bg-[#fbf3df] text-[#17122b] hover:border-[#f08a4b] hover:text-[#2a1f4a]'
                }`}
              >
                {isMusicOn ? (
                  <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{isMusicOn ? 'Music On' : 'Music Off'}</span>
              </button>

              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close panel"
                data-testid="close-pinboard"
                onClick={onClose}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f08a4b] sm:h-11 sm:w-11 ${
                  isDusk
                    ? 'border-[#f4ead8]/20 bg-[#2a1f4a] text-[#f4ead8] hover:border-[#f08a4b] hover:text-[#f08a4b]'
                    : 'border-[#17122b]/18 bg-[#fbf3df] text-[#17122b] hover:border-[#f08a4b] hover:text-[#2a1f4a]'
                }`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>
        </div>

        {/* Scrollable Editorial Panel Body */}
        <div
          ref={scrollAreaRef}
          className={`panel-scroll flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-12 ${
            isDusk ? 'panel-scroll-dark' : ''
          }`}
          style={{ paddingBottom: 'max(3rem, env(safe-area-inset-bottom))' }}
        >
          {activeTab === 'work' && <WorkPanel />}
          {activeTab === 'story' && <StoryPanel />}
          {activeTab === 'game' && <GamePanel />}
          {activeTab === 'poems' && <PoemsPanel />}
          {activeTab === 'contact' && <ContactPanel />}
        </div>
      </section>
    </div>
  );
}
