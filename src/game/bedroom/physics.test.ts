import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampPlayerPosition,
  getLidTargetAngle,
  getScreenNormalForLidAngle,
  isNearLaptop,
  isSoftwareRendererString,
  ROOM_BOUNDS,
} from './physics';

test('clampPlayerPosition blocks clipping through walls and study desk', () => {
  const outsideWall = clampPlayerPosition({ x: -5, z: 10 });
  assert.ok(outsideWall.x >= ROOM_BOUNDS.minX + ROOM_BOUNDS.playerRadius);
  assert.ok(outsideWall.z <= ROOM_BOUNDS.maxZ - ROOM_BOUNDS.playerRadius);

  // Attempting to walk inside desk footprint gets pushed cleanly outside
  const insideDesk = clampPlayerPosition({ x: 0, z: -1.78 });
  assert.ok(
    insideDesk.z > -1.36 || insideDesk.z < -2.35 || Math.abs(insideDesk.x) > 0.98
  );
});

test('isNearLaptop detects player standing directly in front of desk center', () => {
  assert.equal(isNearLaptop({ x: 0, z: -0.95 }), true);
  assert.equal(isNearLaptop({ x: 1.5, z: 1.8 }), false);
});

test('laptop lid starts closed and opens with screen normal facing +Z viewer', () => {
  const closedAngle = getLidTargetAngle(false);
  assert.equal(closedAngle, 0);
  const closedNormal = getScreenNormalForLidAngle(closedAngle);
  assert.ok(closedNormal.y < -0.99);

  const openAngle = getLidTargetAngle(true);
  assert.ok(openAngle < -1.5);
  const openNormal = getScreenNormalForLidAngle(openAngle);
  assert.ok(openNormal.z > 0.85, `Expected screen normal +Z > 0.85, got ${openNormal.z}`);
});

test('isSoftwareRendererString matches SwiftShader and llvmpipe accurately', () => {
  assert.equal(isSoftwareRendererString('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))'), true);
  assert.equal(isSoftwareRendererString('llvmpipe (LLVM 15.0.7, 256 bits)'), true);
  assert.equal(isSoftwareRendererString('ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)'), false);
});
