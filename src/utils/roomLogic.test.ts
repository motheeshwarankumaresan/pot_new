import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../content';
import {
  computeKaliWindowRect,
  formatISTClock,
  getBedroomCameraFov,
  getNextMediaStage,
  getPanelSurfaceTone,
  shouldDismissOnDrag,
  shouldShowRotatePrompt,
} from './roomLogic';

test('formatISTClock converts UTC timestamp to 12-hour Asia/Kolkata HH:MM:SS AM/PM IST', () => {
  // 2026-05-01T18:30:05Z -> +05:30 = 2026-05-02 12:00:05 AM IST
  const sampleMidnight = new Date('2026-05-01T18:30:05.000Z');
  const midnightFormatted = formatISTClock(sampleMidnight);
  assert.equal(midnightFormatted.time, '12:00:05 AM');
  assert.equal(midnightFormatted.zone, 'IST');

  // 2026-05-01T08:15:22Z -> +05:30 = 2026-05-01 01:45:22 PM IST
  const sampleAfternoon = new Date('2026-05-01T08:15:22.000Z');
  const afternoonFormatted = formatISTClock(sampleAfternoon);
  assert.equal(afternoonFormatted.time, '01:45:22 PM');
  assert.equal(afternoonFormatted.zone, 'IST');
});

test('getNextMediaStage follows primary -> attached -> poster -> gradient chain', () => {
  assert.equal(getNextMediaStage('primary'), 'attached');
  assert.equal(getNextMediaStage('attached'), 'poster');
  assert.equal(getNextMediaStage('poster'), 'gradient');
  assert.equal(getNextMediaStage('gradient'), 'gradient');
});

test('shouldDismissOnDrag triggers only at or beyond threshold', () => {
  assert.equal(shouldDismissOnDrag(40), false);
  assert.equal(shouldDismissOnDrag(90), true);
  assert.equal(shouldDismissOnDrag(150), true);
});

test('getPanelSurfaceTone uses paper for reading/game panels and dusk for contact', () => {
  assert.equal(getPanelSurfaceTone('work'), 'paper');
  assert.equal(getPanelSurfaceTone('story'), 'paper');
  assert.equal(getPanelSurfaceTone('game'), 'paper');
  assert.equal(getPanelSurfaceTone('poems'), 'paper');
  assert.equal(getPanelSurfaceTone('contact'), 'dusk');
});

test('external profile links are fully wired with https URLs in links and work entries', () => {
  assert.equal(CONTENT.links.linkedin, 'https://www.linkedin.com/in/motheeshwaran-kumaresan');
  assert.equal(CONTENT.links.github, 'https://github.com/motheeshwarankumaresan');
  assert.equal(CONTENT.links.tryhackme, 'https://tryhackme.com/p/motheeshwaranmottukumaresan');
  assert.equal(
    CONTENT.links.hackthebox,
    'https://profile.hackthebox.com/profile/019c8eb3-0e53-70a4-a18f-5cd4f659ce72?utm_medium=copy_url'
  );
  assert.equal(
    CONTENT.links.offsec,
    'https://portal.offsec.com/public-profile/32ffd03f-59d2-4889-9a03-09022722afbe'
  );

  assert.equal(
    CONTENT.media.resumePdf,
    'https://drive.google.com/drive/folders/1KxRl8uXs94bweC4mVhC31bYSvolw7z7p?usp=sharing'
  );
  assert.equal(
    CONTENT.links.ctfDriveFolder,
    'https://drive.google.com/drive/folders/1tetqnWmWn8qo-wKLgaDJWRYF7J_qqOdK?usp=drive_link'
  );

  const byId = Object.fromEntries(CONTENT.work.entries.map((entry) => [entry.id, entry.href]));
  assert.equal(byId.tryhackme, CONTENT.links.tryhackme);
  assert.equal(byId.hackthebox, CONTENT.links.hackthebox);
  assert.equal(byId.offsec, CONTENT.links.offsec);
});

test('shouldShowRotatePrompt triggers only for mobile portrait screens', () => {
  assert.equal(shouldShowRotatePrompt(390, 844), true);
  assert.equal(shouldShowRotatePrompt(844, 390), false);
  assert.equal(shouldShowRotatePrompt(768, 1024), false);
  assert.equal(shouldShowRotatePrompt(1440, 900), false);
});

test('computeKaliWindowRect adapts mobile/tablet cleanly while keeping desktop floating windows intact', () => {
  const sampleWin = { x: 260, y: 28, width: 780, height: 520, maximized: false };

  // Mobile portrait -> full workspace
  const mob = computeKaliWindowRect(sampleWin, { w: 390, h: 844 });
  assert.equal(mob.full, true);

  // Mobile landscape -> full workspace (height < 560)
  const mobLand = computeKaliWindowRect(sampleWin, { w: 844, h: 390 });
  assert.equal(mobLand.full, true);

  // Tablet portrait -> full workspace (width < 1024)
  const tabPort = computeKaliWindowRect(sampleWin, { w: 768, h: 1024 });
  assert.equal(tabPort.full, true);

  // Tablet landscape 1024x768 -> floating, clamped inside viewport so right edge never clips
  const tabLand = computeKaliWindowRect(sampleWin, { w: 1024, h: 768 });
  assert.equal(tabLand.full, false);
  assert.ok(typeof tabLand.width === 'number');
  assert.ok(tabLand.left + (tabLand.width as number) <= 1016);

  // Desktop 1440x900 -> preserves exact default position and size
  const desk = computeKaliWindowRect(sampleWin, { w: 1440, h: 900 });
  assert.equal(desk.full, false);
  assert.equal(desk.left, 260);
  assert.equal(desk.top, 28);
  assert.equal(desk.width, 780);
  assert.equal(desk.height, 520);
});

test('getBedroomCameraFov widens FOV on portrait viewports and keeps 58deg on landscape/desktop', () => {
  assert.equal(getBedroomCameraFov(1440, 900), 58);
  assert.equal(getBedroomCameraFov(844, 390), 58);
  assert.equal(getBedroomCameraFov(768, 1024), 66);
  assert.equal(getBedroomCameraFov(390, 844), 74);
});
