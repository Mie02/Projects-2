import * as THREE from 'three';

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

export function createPanelTextures(maxAnisotropy = 4) {
  const size = 512;

  // Bump map: machined aerospace panel seams + micro brushed grain
  const bumpCanvas = makeCanvas(size);
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fine brushed streaks
  for (let y = 0; y < size; y += 2) {
    const v = 122 + ((y * 17) % 15);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(0, y, size, 1);
  }

  // Panel seams & rivets
  bCtx.strokeStyle = '#3c3c3c';
  bCtx.lineWidth = 3;
  const step = 128;
  for (let i = 0; i <= size; i += step) {
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, size);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(size, i);
    bCtx.stroke();
  }

  bCtx.fillStyle = '#b4b4b4';
  for (let x = 14; x < size; x += step) {
    for (let y = 14; y < size; y += step) {
      bCtx.beginPath();
      bCtx.arc(x, y, 2.5, 0, Math.PI * 2);
      bCtx.arc(x + step - 28, y, 2.5, 0, Math.PI * 2);
      bCtx.arc(x, y + step - 28, 2.5, 0, Math.PI * 2);
      bCtx.arc(x + step - 28, y + step - 28, 2.5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  // Roughness map: smoother panel interiors, rougher seams & wear edges
  const roughCanvas = makeCanvas(size);
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const w = 18 + (i % 46);
    const v = 96 + (i % 38);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(x, y, w, 2);
  }

  rCtx.strokeStyle = '#d4d4d4';
  rCtx.lineWidth = 4;
  for (let i = 0; i <= size; i += step) {
    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, i);
    rCtx.lineTo(size, i);
    rCtx.stroke();
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

export function createSolarArrayTextures(maxAnisotropy = 4) {
  const size = 256;
  const albedoCanvas = makeCanvas(size);
  const aCtx = albedoCanvas.getContext('2d');

  // Deep photovoltaic indigo-blue substrate
  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#0a1d42');
  grad.addColorStop(0.5, '#112f66');
  grad.addColorStop(1, '#081736');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Silver micro-busbars
  aCtx.strokeStyle = 'rgba(182, 224, 255, 0.55)';
  aCtx.lineWidth = 2;
  for (let x = 0; x <= size; x += 32) {
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, size);
    aCtx.stroke();
  }
  aCtx.strokeStyle = 'rgba(148, 198, 255, 0.35)';
  aCtx.lineWidth = 1.5;
  for (let y = 0; y <= size; y += 16) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.stroke();
  }

  // Gold collector frame border
  aCtx.strokeStyle = '#c89b4b';
  aCtx.lineWidth = 8;
  aCtx.strokeRect(4, 4, size - 8, size - 8);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughCanvas = makeCanvas(size);
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#303030'; // glossy silicon cells
  rCtx.fillRect(0, 0, size, size);
  rCtx.strokeStyle = '#a8a8a8'; // rougher metal busbars
  rCtx.lineWidth = 2;
  for (let x = 0; x <= size; x += 32) {
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x, size);
    rCtx.stroke();
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createDeckFloorTexture(maxAnisotropy = 4) {
  const size = 1024;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#091120';
  ctx.fillRect(0, 0, size, size);

  // Subtle radial surface falloff
  const bgGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, size * 0.49);
  bgGrad.addColorStop(0, '#132038');
  bgGrad.addColorStop(0.45, '#0c1527');
  bgGrad.addColorStop(1, '#050914');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Precision concentric telemetry rings
  const radii = [92, 165, 245, 335, 430];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx % 2 === 0
        ? 'rgba(120, 210, 255, 0.22)'
        : 'rgba(130, 160, 210, 0.12)';
    ctx.lineWidth = idx === 1 ? 2.5 : 1.5;
    ctx.stroke();
  });

  // Radial degree ticks
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 4 === 0;
    const r0 = major ? 92 : 155;
    const r1 = major ? 440 : 175;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = major
      ? 'rgba(120, 200, 255, 0.14)'
      : 'rgba(140, 175, 225, 0.09)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture() {
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 10, cx, cx, cx);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createParticleSpriteTexture() {
  const size = 64;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.3, 'rgba(220, 245, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(140, 210, 255, 0.25)');
  grad.addColorStop(1, 'rgba(140, 210, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
