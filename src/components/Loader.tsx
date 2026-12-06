import { useEffect, useState } from 'react';
import { CONTENT } from '../content';

interface LoaderProps {
  isMediaReady: boolean;
  reducedMotion: boolean;
  onFinish: () => void;
}

export function Loader({ isMediaReady, reducedMotion, onFinish }: LoaderProps) {
  const [isFading, setIsFading] = useState(false);
  const [isUnmounted, setIsUnmounted] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });

  useEffect(() => {
    if (isUnmounted) {
      onFinish();
    }
  }, [isUnmounted, onFinish]);

  useEffect(() => {
    if (isUnmounted) {
      return;
    }

    const startFade = () => {
      setIsFading(true);
    };

    if (isMediaReady) {
      const quickTimer = window.setTimeout(startFade, 250);
      return () => window.clearTimeout(quickTimer);
    }

    const maxWaitTimer = window.setTimeout(startFade, 2500);
    return () => window.clearTimeout(maxWaitTimer);
  }, [isMediaReady, isUnmounted]);

  useEffect(() => {
    if (!isFading || isUnmounted) {
      return;
    }
    const duration = reducedMotion ? 0 : 600;
    const doneTimer = window.setTimeout(() => {
      setIsUnmounted(true);
      onFinish();
    }, duration);
    return () => window.clearTimeout(doneTimer);
  }, [isFading, isUnmounted, onFinish, reducedMotion]);

  if (isUnmounted) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Motheeshwaran's room"
      data-testid="room-loader"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#17122b] transition-opacity ${
        reducedMotion ? 'duration-0' : 'duration-[600ms] ease-out'
      } ${isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <p
        className={`font-serif text-xl font-medium tracking-wide text-[#f4ead8] sm:text-2xl ${
          reducedMotion ? '' : 'animate-chai-pulse'
        }`}
      >
        {CONTENT.meta.loaderText}
      </p>
    </div>
  );
}
