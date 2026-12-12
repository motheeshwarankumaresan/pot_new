import type { PanelTabId } from '../content';

export type MediaStage = 'primary' | 'attached' | 'poster' | 'gradient';

/**
 * Formats a Date in Asia/Kolkata timezone as 12-hour HH:MM:SS AM/PM plus "IST" label.
 */
export function formatISTClock(date: Date): { time: string; zone: string } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return {
    time: formatter.format(date),
    zone: 'IST',
  };
}

/**
 * Computes the next media fallback stage cleanly without leaving a broken state.
 */
export function getNextMediaStage(current: MediaStage): MediaStage {
  switch (current) {
    case 'primary':
      return 'attached';
    case 'attached':
      return 'poster';
    case 'poster':
    case 'gradient':
      return 'gradient';
  }
}

/**
 * Determines whether a downward drag gesture on the drawer header should dismiss it.
 */
export function shouldDismissOnDrag(deltaY: number, thresholdPx = 90): boolean {
  return deltaY >= thresholdPx;
}

/**
 * Returns the visual theme tone for the active reading/contact panel.
 */
export function getPanelSurfaceTone(tab: PanelTabId): 'paper' | 'dusk' {
  return tab === 'contact' ? 'dusk' : 'paper';
}

/**
 * Returns true only on mobile-width devices held in portrait orientation.
 */
export function shouldShowRotatePrompt(width: number, height: number): boolean {
  return width > 0 && height > 0 && width < 768 && height > width;
}

/**
 * Computes responsive Kali window bounds:
 * - Mobile and tablet portrait (< 1024px wide or < 560px tall): full-workspace inset so nothing clips.
 * - Desktop (>= 1024px wide and >= 560px tall): preserves floating x/y/size while clamping within viewport.
 */
export function computeKaliWindowRect(
  win: { x: number; y: number; width: number; height: number; maximized: boolean },
  viewport: { w: number; h: number }
): {
  full: boolean;
  left: number;
  top: number;
  width: number | string;
  height: number | string;
} {
  const isCompact = viewport.w < 1024 || viewport.h < 560;
  if (win.maximized || isCompact) {
    const pad = viewport.w < 640 ? 6 : 10;
    return {
      full: true,
      left: pad,
      top: pad,
      width: `calc(100% - ${pad * 2}px)`,
      height: `calc(100% - ${pad * 2}px)`,
    };
  }

  const maxW = Math.max(320, viewport.w - 24);
  const maxH = Math.max(240, viewport.h - 68);
  const width = Math.min(win.width, maxW);
  const height = Math.min(win.height, maxH);
  const left = Math.max(8, Math.min(win.x, viewport.w - width - 8));
  const top = Math.max(8, Math.min(win.y, viewport.h - 40 - height - 8));

  return {
    full: false,
    left,
    top,
    width,
    height,
  };
}

/**
 * Adjusts 3D bedroom camera vertical FOV so portrait mobile/tablet views frame the desk cleanly
 * while keeping desktop landscape at 58deg.
 */
export function getBedroomCameraFov(width: number, height: number): number {
  if (width <= 0 || height <= 0 || width >= height) return 58;
  const aspect = width / height;
  return aspect < 0.7 ? 74 : 66;
}
