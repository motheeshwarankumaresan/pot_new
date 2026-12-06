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
