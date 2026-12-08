export const CAMERA_PRESETS = Object.freeze({
  hero: Object.freeze({
    id: 'hero',
    label: 'Hero',
    pos: Object.freeze([0.2, 2.75, 7.8]),
    target: Object.freeze([0, 1.9, 0]),
  }),
  orbit: Object.freeze({
    id: 'orbit',
    label: 'Orbit',
    pos: Object.freeze([6.3, 3.9, 5.6]),
    target: Object.freeze([0, 1.8, 0]),
  }),
  top: Object.freeze({
    id: 'top',
    label: 'Top',
    pos: Object.freeze([0.05, 8.9, 3.2]),
    target: Object.freeze([0, 1.5, 0]),
  }),
  closeup: Object.freeze({
    id: 'closeup',
    label: 'Close-up',
    pos: Object.freeze([2.4, 2.55, 3.35]),
    target: Object.freeze([0, 2.15, 0]),
  }),
});

export const MOOD_PALETTES = Object.freeze({
  cyan: Object.freeze({
    id: 'cyan',
    label: 'Cyan Core',
    bg: 0x050914,
    fog: 0x050914,
    fogDensity: 0.022,
    accentHex: 0x00f0ff,
    secondaryHex: 0xa855f7,
    keyColor: 0xfff1dc,
    keyIntensity: 2.35,
    hemiSky: 0x62a8ff,
    hemiGround: 0x101828,
    rimColor: 0x00f0ff,
    cssAccent: '#00f0ff',
    cssSecondary: '#a855f7',
  }),
  eclipse: Object.freeze({
    id: 'eclipse',
    label: 'Solar Eclipse',
    bg: 0x0c070a,
    fog: 0x0c070a,
    fogDensity: 0.024,
    accentHex: 0xff8a2b,
    secondaryHex: 0xf43f5e,
    keyColor: 0xffd2a6,
    keyIntensity: 2.55,
    hemiSky: 0xff9e66,
    hemiGround: 0x1a0e12,
    rimColor: 0xff6b2b,
    cssAccent: '#ff8a2b',
    cssSecondary: '#f43f5e',
  }),
  nebula: Object.freeze({
    id: 'nebula',
    label: 'Nebula Violet',
    bg: 0x080614,
    fog: 0x080614,
    fogDensity: 0.021,
    accentHex: 0xc084fc,
    secondaryHex: 0x38bdf8,
    keyColor: 0xe9ddff,
    keyIntensity: 2.3,
    hemiSky: 0x9b7cff,
    hemiGround: 0x140d24,
    rimColor: 0x38bdf8,
    cssAccent: '#c084fc',
    cssSecondary: '#38bdf8',
  }),
});

export function getCameraPreset(id) {
  return CAMERA_PRESETS[id] || CAMERA_PRESETS.hero;
}

export function getMoodPalette(id) {
  return MOOD_PALETTES[id] || MOOD_PALETTES.cyan;
}

export function clampNumber(value, min, max, fallback = min) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function damp(current, target, lambda, dt) {
  const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const safeLambda = Math.max(0, Number.isFinite(lambda) ? lambda : 0);
  return current + (target - current) * (1 - Math.exp(-safeLambda * safeDt));
}

export function computeExplodedPosition(basePos, explodeVec, amount) {
  const t = clampNumber(amount, 0, 1, 0);
  return [
    basePos[0] + explodeVec[0] * t,
    basePos[1] + explodeVec[1] * t,
    basePos[2] + explodeVec[2] * t,
  ];
}

export function computeDroneOrbitState(time, radius = 3.8, baseHeight = 2.45, speed = 0.52) {
  const angle = time * speed;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const y = baseHeight + Math.sin(angle * 2.0) * 0.34;

  const dx = -Math.sin(angle) * radius * speed;
  const dz = Math.cos(angle) * radius * speed;
  const dy = Math.cos(angle * 2.0) * 0.34 * 2.0 * speed;
  const len = Math.hypot(dx, dy, dz) || 1;

  const bankAngle = Math.sin(angle * 2.0) * 0.22 + 0.24;
  return {
    position: [x, y, z],
    tangent: [dx / len, dy / len, dz / len],
    bankAngle,
  };
}
