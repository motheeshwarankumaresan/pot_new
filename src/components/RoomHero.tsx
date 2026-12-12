import { useEffect, useRef, useState } from 'react';
import { RotateCw, Volume2, VolumeX, X } from 'lucide-react';
import { CONTENT, PanelTabId } from '../content';
import { useMobilePortraitPrompt } from '../hooks/useMobilePortraitPrompt';
import { formatISTClock, getNextMediaStage, MediaStage } from '../utils/roomLogic';

interface RoomHeroProps {
  isPanelOpen: boolean;
  activeTab: PanelTabId;
  reducedMotion: boolean;
  isMusicOn: boolean;
  onMediaReady: () => void;
  onOpenPanel: (tab: PanelTabId) => void;
  onToggleMusic: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: PanelTabId; label: string }> = [
  { id: 'work', label: 'Work' },
  { id: 'story', label: 'Story' },
  { id: 'game', label: 'Game' },
  { id: 'poems', label: 'Poems' },
  { id: 'contact', label: 'Contact' },
];

export function RoomHero({
  isPanelOpen,
  activeTab,
  reducedMotion,
  isMusicOn,
  onMediaReady,
  onOpenPanel,
  onToggleMusic,
}: RoomHeroProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mediaStage, setMediaStage] = useState<MediaStage>('primary');
  const [posterAvailable, setPosterAvailable] = useState(false);
  const [clock, setClock] = useState(() => formatISTClock(new Date()));
  const { showRotatePrompt, dismissRotatePrompt } = useMobilePortraitPrompt();

  useEffect(() => {
    const updateClock = () => setClock(formatISTClock(new Date()));
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function probeAssets() {
      const checkAssetType = async (url: string, prefix: string): Promise<boolean> => {
        try {
          const res = await fetch(url, { method: 'HEAD' });
          const type = res.headers.get('content-type') || '';
          return res.ok && type.startsWith(prefix);
        } catch {
          return false;
        }
      };

      const hasPoster = await checkAssetType(CONTENT.media.posterImage, 'image/');
      if (!cancelled) {
        setPosterAvailable(hasPoster);
      }

      const hasPrimary = await checkAssetType(CONTENT.media.primaryVideo, 'video/');
      if (cancelled) return;
      if (hasPrimary) {
        setMediaStage('primary');
        return;
      }

      const hasAttached = await checkAssetType(CONTENT.media.fallbackVideo, 'video/');
      if (cancelled) return;
      if (hasAttached) {
        setMediaStage('attached');
        return;
      }

      if (hasPoster) {
        setMediaStage('poster');
        onMediaReady();
        return;
      }

      setMediaStage('gradient');
      onMediaReady();
    }

    probeAssets();
    return () => {
      cancelled = true;
    };
  }, [onMediaReady]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (reducedMotion) {
      video.pause();
    } else if (mediaStage === 'primary' || mediaStage === 'attached') {
      video.play().catch(() => {
        // Autoplay may be blocked by browser policy; poster/frame remains visible
      });
    }
  }, [reducedMotion, mediaStage]);

  useEffect(() => {
    if (mediaStage === 'poster' || mediaStage === 'gradient') {
      onMediaReady();
    }
  }, [mediaStage, onMediaReady]);

  const activeVideoSrc =
    mediaStage === 'primary'
      ? CONTENT.media.primaryVideo
      : mediaStage === 'attached'
        ? CONTENT.media.fallbackVideo
        : null;

  const handleVideoError = () => {
    setMediaStage((prev) => getNextMediaStage(prev));
  };

  return (
    <main
      className="relative h-[100dvh] w-full overflow-hidden bg-[#17122b]"
      aria-label={CONTENT.meta.roomTitle}
    >
      {/* Background Living Room Layer */}
      <div
        className={`absolute inset-0 transition-all ${
          reducedMotion ? 'duration-0' : 'duration-500 ease-out'
        } ${isPanelOpen ? 'opacity-35 brightness-75' : 'opacity-100'}`}
      >
        <div className="room-gradient-fallback absolute inset-0" aria-hidden="true" />

        {activeVideoSrc && !(reducedMotion && posterAvailable) ? (
          <video
            ref={videoRef}
            key={activeVideoSrc}
            src={activeVideoSrc}
            poster={posterAvailable ? CONTENT.media.posterImage : undefined}
            autoPlay={!reducedMotion}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            onCanPlayThrough={onMediaReady}
            onLoadedData={onMediaReady}
            onError={handleVideoError}
            className="relative z-[1] h-full w-full object-cover object-[50%_46%] sm:object-center"
          />
        ) : posterAvailable ? (
          <img
            src={CONTENT.media.posterImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onLoad={onMediaReady}
            onError={() => setMediaStage('gradient')}
            className="relative z-[1] h-full w-full object-cover object-[50%_46%] sm:object-center"
          />
        ) : null}

        <p className="sr-only">{CONTENT.meta.sceneAltText}</p>

        {/* Measured top & bottom dusk scrims so unboxed typography stays crisp over any frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-40 bg-gradient-to-b from-[#17122b]/85 via-[#17122b]/45 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-36 bg-gradient-to-t from-[#17122b]/85 via-[#17122b]/35 to-transparent"
        />
      </div>

      {/* Unshaped feathered radial twilight washes for clear legibility without boxy borders */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[15] h-40 w-[260px] sm:h-48 sm:w-[380px]"
        style={{
          background:
            'radial-gradient(ellipse at 16% 18%, rgba(23, 18, 43, 0.9) 0%, rgba(23, 18, 43, 0.56) 46%, transparent 78%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-0 top-0 z-[15] h-44 w-[280px] sm:h-52 sm:w-[460px]"
        style={{
          background:
            'radial-gradient(ellipse at 85% 18%, rgba(23, 18, 43, 0.92) 0%, rgba(23, 18, 43, 0.58) 48%, transparent 78%)',
        }}
      />

      {/* Top-Left Unboxed Live 12h IST Clock + Scrolling Availability Note */}
      <div
        className="fixed left-4 top-4 z-20 w-[138px] sm:left-7 sm:top-6 sm:w-[228px]"
        aria-label={`Current time in Tiruchengode: ${clock.time} IST. ${CONTENT.meta.internshipBanner}`}
      >
        <div className="flex items-baseline gap-1.5 drop-shadow-[0_2px_10px_rgba(12,8,24,0.95)]">
          <span
            data-testid="ist-clock-time"
            className="text-[13px] font-semibold tracking-tight text-[#f4ead8] tabular-nums sm:text-lg"
          >
            {clock.time}
          </span>
          <span className="text-[10px] font-semibold text-[#f08a4b] sm:text-xs">
            {clock.zone}
          </span>
        </div>

        <div
          className="mt-1 overflow-hidden drop-shadow-[0_2px_8px_rgba(12,8,24,0.95)]"
          style={{
            maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
          }}
        >
          {reducedMotion ? (
            <p className="truncate text-[11px] font-medium text-[#f4ead8]/90 sm:text-xs">
              {CONTENT.meta.internshipBanner}
            </p>
          ) : (
            <div className="animate-internship-ticker text-[11px] font-medium text-[#f4ead8]/90 sm:text-[13px]">
              <span className="pr-7 whitespace-nowrap">{CONTENT.meta.internshipBanner}</span>
              <span aria-hidden="true" className="pr-7 whitespace-nowrap">
                {CONTENT.meta.internshipBanner}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMusic}
          aria-pressed={isMusicOn}
          aria-label={isMusicOn ? 'Turn background music off' : 'Turn background music on'}
          data-testid="hero-music-toggle"
          className={`mt-2.5 inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f08a4b] sm:min-h-[38px] sm:px-3 sm:text-xs ${
            isMusicOn
              ? 'border-[#f08a4b]/70 bg-[rgba(23,18,43,0.84)] text-[#f08a4b]'
              : 'border-[#f4ead8]/20 bg-[rgba(23,18,43,0.72)] text-[#f4ead8]/90 hover:border-[#f08a4b]/60 hover:text-[#f08a4b]'
          }`}
        >
          {isMusicOn ? (
            <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{isMusicOn ? 'Music On' : 'Music Off'}</span>
        </button>
      </div>

      {/* Top-Right Unboxed Handwritten Greeting & Personal Note */}
      <div className="fixed right-4 top-3.5 z-20 max-w-[184px] text-right drop-shadow-[0_2px_12px_rgba(12,8,24,0.95)] sm:right-7 sm:top-5 sm:max-w-[350px]">
        <p className="font-[family-name:var(--font-marker)] text-[26px] font-bold leading-[1.02] tracking-normal text-[#f08a4b] sm:text-[42px]">
          {CONTENT.meta.heroGreeting}
        </p>
        <p className="mt-1 text-[11px] font-medium leading-snug text-[#f4ead8] sm:text-[15px]">
          {CONTENT.meta.heroRole}
        </p>
        <p className="mt-1 font-serif italic text-[11px] font-medium text-[#6fd6d0] sm:text-sm">
          {CONTENT.meta.heroQuote}
        </p>
      </div>

      {/* Subtle Mobile Portrait Rotate Tip (hidden on tablet/desktop & landscape) */}
      {showRotatePrompt && !isPanelOpen && (
        <div
          data-testid="hero-rotate-prompt"
          className="fixed inset-x-0 z-20 flex justify-center px-4 pointer-events-none"
          style={{ bottom: 'calc(4.6rem + env(safe-area-inset-bottom))' }}
        >
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#f08a4b]/40 bg-[rgba(23,18,43,0.88)] px-3 py-1.5 text-[11px] font-medium text-[#f4ead8] shadow-lg backdrop-blur-md">
            <RotateCw className="h-3.5 w-3.5 shrink-0 text-[#f08a4b]" aria-hidden="true" />
            <span>Rotate mobile for landscape view</span>
            <button
              type="button"
              onClick={dismissRotatePrompt}
              aria-label="Dismiss rotate message"
              className="ml-0.5 cursor-pointer rounded-full p-0.5 text-[#f4ead8]/70 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Center Floating Pill Navigation */}
      <div
        className="fixed inset-x-0 bottom-0 z-20 flex justify-center px-3 pointer-events-none"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <nav
          aria-label="Portfolio sections"
          className="pointer-events-auto flex items-center rounded-full border border-[#f4ead8]/20 bg-[rgba(23,18,43,0.84)] px-1.5 py-1 backdrop-blur-md shadow-xl"
        >
          {NAV_ITEMS.map((item, idx) => {
            const isActive = isPanelOpen && activeTab === item.id;
            return (
              <div key={item.id} className="flex items-center">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-xs text-[#f4ead8]/25 select-none">
                    |
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onOpenPanel(item.id)}
                  className={`min-h-[42px] cursor-pointer rounded-full px-2.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#f08a4b] sm:px-4 sm:text-sm ${
                    isActive
                      ? 'text-[#f08a4b]'
                      : 'text-[#f4ead8] hover:text-[#f08a4b]'
                  }`}
                >
                  {item.label}
                </button>
              </div>
            );
          })}
        </nav>
      </div>
    </main>
  );
}
