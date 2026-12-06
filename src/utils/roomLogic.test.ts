import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatISTClock,
  getNextMediaStage,
  getPanelSurfaceTone,
  shouldDismissOnDrag,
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
