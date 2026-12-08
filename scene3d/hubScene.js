import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getCameraPreset,
  getMoodPalette,
  clampNumber,
  damp,
  computeExplodedPosition,
  computeDroneOrbitState,
} from '../lib/scenePresets.js';
import {
  createPanelTextures,
  createSolarArrayTextures,
  createDeckFloorTexture,
  createContactShadowTexture,
  createParticleSpriteTexture,
} from './textures.js';
import {
  buildAstrolabeCore,
  buildRelayDrone,
  buildOrbitalEnvironment,
} from './models.js';

function detectSoftwareGl() {
  try {
    const probe = document.createElement('canvas');
    const gl =
      probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      probe.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(
      gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ''
    );
    return /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
  } catch {
    return true;
  }
}

export function initHubScene(container) {
  if (!container) return null;

  const isSoftwareGl = detectSoftwareGl();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGLRenderer unavailable:', err);
    return null;
  }

  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  if (!isSoftwareGl) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  renderer.domElement.dataset.testid = 'scene-3d-canvas';
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D Orbital Astrolabe Stage');
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const initialMood = getMoodPalette('cyan');
  scene.background = new THREE.Color(initialMood.bg);
  scene.fog = new THREE.FogExp2(initialMood.fog, initialMood.fogDensity);

  // Studio IBL environment via RoomEnvironment + PMREMGenerator
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();

  // Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.1,
    120
  );
  const initialPreset = getCameraPreset('hero');
  camera.position.set(...initialPreset.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initialPreset.target);
  controls.enablePan = false;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.minDistance = 2.6;
  controls.maxDistance = 15.5;
  controls.maxPolarAngle = Math.PI * 0.492;
  controls.enabled = false; // Enabled in 3D Stage mode so Hub scroll remains fluid
  controls.update();

  // Studio 3-point + hemisphere lighting
  const hemiLight = new THREE.HemisphereLight(
    initialMood.hemiSky,
    initialMood.hemiGround,
    0.85
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    initialMood.keyColor,
    initialMood.keyIntensity
  );
  keyLight.position.set(6.5, 9.5, 6.2);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1.5;
    keyLight.shadow.camera.far = 26;
    const d = 5.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(initialMood.rimColor, 1.35);
  rimLight.position.set(-6.0, 4.8, -5.5);
  scene.add(rimLight);

  const corePointLight = new THREE.PointLight(initialMood.accentHex, 3.2, 8.5, 1.8);
  corePointLight.position.set(0, 2.1, 0);
  scene.add(corePointLight);

  // Procedural CanvasTextures
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textures = {
    panel: createPanelTextures(maxAniso),
    solar: createSolarArrayTextures(maxAniso),
    deckFloor: createDeckFloorTexture(maxAniso),
    contactShadow: createContactShadowTexture(),
    particleSprite: createParticleSpriteTexture(),
  };

  // Build composite models & orbital environment
  const astrolabe = buildAstrolabeCore(textures, isSoftwareGl);
  scene.add(astrolabe.group);

  const drone = buildRelayDrone(textures);
  scene.add(drone.group);

  const environment = buildOrbitalEnvironment(textures, isSoftwareGl);
  scene.add(environment.envGroup);

  // Runtime state
  const state = {
    viewMode: 'hub', // 'hub' | 'stage'
    presetId: 'hero',
    moodId: 'cyan',
    explodeTarget: 0,
    explodeCurrent: 0,
    speed: prefersReducedMotion ? 0.2 : 1.0,
    paused: false,
    simTime: 0,
    transitionActive: false,
    disposed: false,
  };

  // Pre-allocated scratch math objects (zero per-frame heap allocations)
  const targetCamPos = new THREE.Vector3(...initialPreset.pos);
  const targetLookAt = new THREE.Vector3(...initialPreset.target);
  const scratchDummy = new THREE.Object3D();
  const scratchLookPos = new THREE.Vector3();
  const scratchBgTarget = new THREE.Color(initialMood.bg);
  const scratchAccentTarget = new THREE.Color(initialMood.accentHex);
  const scratchSecondaryTarget = new THREE.Color(initialMood.secondaryHex);
  const scratchKeyTarget = new THREE.Color(initialMood.keyColor);
  const scratchHemiSkyTarget = new THREE.Color(initialMood.hemiSky);
  const scratchHemiGroundTarget = new THREE.Color(initialMood.hemiGround);
  const scratchRimTarget = new THREE.Color(initialMood.rimColor);
  let targetKeyIntensity = initialMood.keyIntensity;
  let targetFogDensity = initialMood.fogDensity;

  // Subtle pointer parallax in Hub mode
  const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
  function onPointerMove(e) {
    if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // User drag immediately wins over any scripted camera preset transition
  controls.addEventListener('start', () => {
    state.transitionActive = false;
  });

  function syncDataset() {
    document.body.dataset.sceneMode = state.viewMode;
    document.body.dataset.scenePreset = state.presetId;
    document.body.dataset.sceneMood = state.moodId;
    document.body.dataset.sceneExplode = state.explodeTarget.toFixed(2);
    document.body.dataset.scenePaused = String(state.paused);
  }
  syncDataset();

  function setViewMode(mode) {
    state.viewMode = mode === 'stage' ? 'stage' : 'hub';
    controls.enabled = state.viewMode === 'stage';
    container.classList.toggle('interactive', state.viewMode === 'stage');
    if (state.viewMode === 'hub') {
      // Gently pull back to the active preset framing in Hub mode
      const preset = getCameraPreset(state.presetId);
      targetCamPos.set(...preset.pos);
      targetLookAt.set(...preset.target);
      state.transitionActive = true;
    }
    syncDataset();
  }

  function setCameraPreset(presetId) {
    const preset = getCameraPreset(presetId);
    state.presetId = preset.id;
    targetCamPos.set(...preset.pos);
    targetLookAt.set(...preset.target);
    state.transitionActive = true;
    syncDataset();
  }

  function setMood(moodId) {
    const mood = getMoodPalette(moodId);
    state.moodId = mood.id;
    scratchBgTarget.setHex(mood.bg);
    scratchAccentTarget.setHex(mood.accentHex);
    scratchSecondaryTarget.setHex(mood.secondaryHex);
    scratchKeyTarget.setHex(mood.keyColor);
    scratchHemiSkyTarget.setHex(mood.hemiSky);
    scratchHemiGroundTarget.setHex(mood.hemiGround);
    scratchRimTarget.setHex(mood.rimColor);
    targetKeyIntensity = mood.keyIntensity;
    targetFogDensity = mood.fogDensity;

    document.documentElement.style.setProperty('--cyan', mood.cssAccent);
    document.documentElement.style.setProperty('--purple', mood.cssSecondary);
    syncDataset();
  }

  function setExplode(amount) {
    state.explodeTarget = clampNumber(amount, 0, 1, 0);
    syncDataset();
  }

  function setSpeed(multiplier) {
    state.speed = clampNumber(multiplier, 0, 2.5, 1.0);
    syncDataset();
  }

  function setPaused(paused) {
    state.paused = Boolean(paused);
    syncDataset();
  }

  function stepSimulation(dt) {
    if (!state.paused) {
      state.simTime += dt * state.speed;
    }
    const t = state.simTime;

    // 1. Smooth exploded-view assembly interpolation
    state.explodeCurrent = damp(state.explodeCurrent, state.explodeTarget, 6.5, dt);
    const exp = state.explodeCurrent;
    for (let i = 0; i < astrolabe.parts.length; i++) {
      const part = astrolabe.parts[i];
      const base = part.userData.basePos;
      const vec = part.userData.explodeVec;
      const pos = computeExplodedPosition(
        [base.x, base.y, base.z],
        [vec.x, vec.y, vec.z],
        exp
      );
      part.position.set(pos[0], pos[1], pos[2]);
    }

    // 2. Astrolabe gimbal & crystal choreography
    astrolabe.refs.outerGimbal.rotation.y = t * 0.42;
    astrolabe.refs.outerGimbal.rotation.x = Math.sin(t * 0.35) * 0.28 + 0.18;

    astrolabe.refs.innerGimbal.rotation.x = t * 0.65;
    astrolabe.refs.innerGimbal.rotation.z = Math.cos(t * 0.48) * 0.32;

    astrolabe.refs.crystalShell.rotation.y = -t * 0.72;
    astrolabe.refs.crystalShell.rotation.x = Math.sin(t * 0.55) * 0.25;
    astrolabe.refs.innerHeart.rotation.y = t * 1.15;
    astrolabe.refs.innerHeart.rotation.z = t * 0.85;
    const heartScale = 1 + Math.sin(t * 2.2) * 0.055;
    astrolabe.refs.innerHeart.scale.setScalar(heartScale);

    astrolabe.refs.crownHalo.rotation.z = t * 0.9;
    astrolabe.refs.beaconTip.rotation.y = t * 1.4;
    astrolabe.refs.beaconTip.position.y = 0.96 + Math.sin(t * 2.1) * 0.035;

    // 3. Relay Drone banked orbital flight (elevated framing orbit)
    const orbit = computeDroneOrbitState(t + 0.9, 4.45, 3.1, 0.42);
    drone.group.position.set(...orbit.position);
    scratchLookPos.set(
      orbit.position[0] + orbit.tangent[0],
      orbit.position[1] + orbit.tangent[1],
      orbit.position[2] + orbit.tangent[2]
    );
    drone.group.lookAt(scratchLookPos);
    drone.group.rotateZ(orbit.bankAngle);

    // 4. InstancedMesh orbital crystalline debris field
    const seeds = environment.instanceSeeds;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const ang = s.angle + t * s.orbitRate;
      const y = s.baseY + Math.sin(t * 0.7 + s.phase) * 0.14;
      scratchDummy.position.set(
        Math.cos(ang) * s.radius,
        y,
        Math.sin(ang) * s.radius
      );
      scratchDummy.rotation.set(
        t * s.spinRate + s.phase,
        t * s.spinRate * 0.8,
        s.phase
      );
      scratchDummy.scale.set(s.scale, s.scale * s.stretch, s.scale * 0.9);
      scratchDummy.updateMatrix();
      environment.asteroidRing.setMatrixAt(i, scratchDummy.matrix);
    }
    environment.asteroidRing.instanceMatrix.needsUpdate = true;

    // 5. Starfield slow celestial rotation
    environment.starField.rotation.y = t * 0.025;

    // 6. Smooth mood & lighting color interpolation
    const colorAlpha = 1 - Math.exp(-4.5 * dt);
    scene.background.lerp(scratchBgTarget, colorAlpha);
    scene.fog.color.lerp(scratchBgTarget, colorAlpha);
    scene.fog.density = damp(scene.fog.density, targetFogDensity, 4.5, dt);

    keyLight.color.lerp(scratchKeyTarget, colorAlpha);
    keyLight.intensity = damp(keyLight.intensity, targetKeyIntensity, 4.5, dt);
    hemiLight.color.lerp(scratchHemiSkyTarget, colorAlpha);
    hemiLight.groundColor.lerp(scratchHemiGroundTarget, colorAlpha);
    rimLight.color.lerp(scratchRimTarget, colorAlpha);
    corePointLight.color.lerp(scratchAccentTarget, colorAlpha);
    corePointLight.intensity = 3.1 + Math.sin(t * 2.2) * 0.35;

    astrolabe.materials.accentEmissiveMat.emissive.lerp(scratchAccentTarget, colorAlpha);
    astrolabe.materials.secondaryEmissiveMat.emissive.lerp(scratchSecondaryTarget, colorAlpha);
    astrolabe.materials.crystalShellMat.emissive.lerp(scratchAccentTarget, colorAlpha);
    astrolabe.materials.wireCageMat.color.lerp(scratchAccentTarget, colorAlpha);
    drone.thrusterGlowMat.emissive.lerp(scratchAccentTarget, colorAlpha);

    // 7. Camera preset transitions & subtle Hub pointer parallax
    pointer.smoothX = damp(pointer.smoothX, pointer.x, 4.0, dt);
    pointer.smoothY = damp(pointer.smoothY, pointer.y, 4.0, dt);

    if (state.transitionActive) {
      const camAlpha = 1 - Math.exp(-5.0 * dt);
      camera.position.lerp(targetCamPos, camAlpha);
      controls.target.lerp(targetLookAt, camAlpha);
      if (
        camera.position.distanceTo(targetCamPos) < 0.03 &&
        controls.target.distanceTo(targetLookAt) < 0.03
      ) {
        state.transitionActive = false;
      }
    } else if (state.viewMode === 'hub') {
      const preset = getCameraPreset(state.presetId);
      const px = preset.pos[0] + pointer.smoothX * 0.55;
      const py = preset.pos[1] - pointer.smoothY * 0.28;
      const pz = preset.pos[2];
      camera.position.x = damp(camera.position.x, px, 3.2, dt);
      camera.position.y = damp(camera.position.y, py, 3.2, dt);
      camera.position.z = damp(camera.position.z, pz, 3.2, dt);
      controls.target.x = damp(controls.target.x, preset.target[0], 3.2, dt);
      controls.target.y = damp(controls.target.y, preset.target[1], 3.2, dt);
      controls.target.z = damp(controls.target.z, preset.target[2], 3.2, dt);
    }

    controls.update();
  }

  function renderFrame() {
    renderer.render(scene, camera);
  }

  function captureFrameDataUrl() {
    renderFrame();
    return renderer.domElement.toDataURL('image/png');
  }

  // Paced continuous loop (afterDraw on software WebGL, rAF on hardware GPU)
  let rafId = 0;
  let timerId = 0;
  let lastNow = performance.now();

  const scheduleNext = isSoftwareGl
    ? (fn) => {
        rafId = requestAnimationFrame(() => {
          timerId = setTimeout(fn, 0);
        });
      }
    : (fn) => {
        rafId = requestAnimationFrame(fn);
      };

  function tick() {
    if (state.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;

    if (!document.hidden) {
      stepSimulation(dt);
      renderFrame();
    }
    scheduleNext(tick);
  }

  // Initial immediate draw before loop starts
  stepSimulation(0.016);
  renderFrame();
  scheduleNext(tick);

  function onResize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderFrame();
  }
  window.addEventListener('resize', onResize);

  function dispose() {
    state.disposed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(timerId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    controls.dispose();
    envTex.dispose();
    renderer.dispose();
  }

  return {
    isSoftwareGl,
    setViewMode,
    setCameraPreset,
    setMood,
    setExplode,
    setSpeed,
    setPaused,
    captureFrameDataUrl,
    getState: () => ({ ...state }),
    dispose,
  };
}
