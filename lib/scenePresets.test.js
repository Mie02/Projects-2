import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  MOOD_PALETTES,
  getCameraPreset,
  getMoodPalette,
  clampNumber,
  damp,
  computeExplodedPosition,
  computeDroneOrbitState,
} from './scenePresets.js';

test('getCameraPreset returns known preset and falls back to hero', () => {
  assert.equal(getCameraPreset('orbit').id, 'orbit');
  assert.equal(getCameraPreset('closeup').id, 'closeup');
  assert.equal(getCameraPreset('nonexistent').id, CAMERA_PRESETS.hero.id);
});

test('getMoodPalette returns known mood and falls back to cyan', () => {
  assert.equal(getMoodPalette('eclipse').id, 'eclipse');
  assert.equal(getMoodPalette('nebula').id, 'nebula');
  assert.equal(getMoodPalette('unknown').id, MOOD_PALETTES.cyan.id);
});

test('damp converges monotonically toward target and is framerate independent', () => {
  const oneBigStep = damp(0, 10, 6, 0.2);
  let twoSmallSteps = damp(0, 10, 6, 0.1);
  twoSmallSteps = damp(twoSmallSteps, 10, 6, 0.1);
  assert.ok(Math.abs(oneBigStep - twoSmallSteps) < 1e-12);
  assert.ok(oneBigStep > 0 && oneBigStep < 10);
  assert.equal(damp(4, 10, 6, 0), 4);
});

test('computeExplodedPosition interpolates linearly and clamps amount', () => {
  assert.deepEqual(computeExplodedPosition([1, 2, 3], [0, 2, -1], 0), [1, 2, 3]);
  assert.deepEqual(computeExplodedPosition([1, 2, 3], [0, 2, -1], 0.5), [1, 3, 2.5]);
  assert.deepEqual(computeExplodedPosition([1, 2, 3], [0, 2, -1], 5), [1, 4, 2]);
  assert.deepEqual(computeExplodedPosition([1, 2, 3], [0, 2, -1], -2), [1, 2, 3]);
});

test('computeDroneOrbitState returns unit tangent and bounded orbital radius', () => {
  const s = computeDroneOrbitState(1.25, 4.0, 2.5, 0.5);
  const r = Math.hypot(s.position[0], s.position[2]);
  const tLen = Math.hypot(s.tangent[0], s.tangent[1], s.tangent[2]);
  assert.ok(Math.abs(r - 4.0) < 1e-9);
  assert.ok(Math.abs(tLen - 1.0) < 1e-9);
  assert.ok(Number.isFinite(s.bankAngle));
  assert.equal(clampNumber('bad', 0, 1, 0.5), 0.5);
});
