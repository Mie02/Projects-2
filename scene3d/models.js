import * as THREE from 'three';

function createHexShape(radius) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function registerExplodable(part, explodeVec, partsList) {
  part.userData.basePos = part.position.clone();
  part.userData.explodeVec = new THREE.Vector3(...explodeVec);
  partsList.push(part);
  return part;
}

function enableShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

/**
 * Builds the 9-part Orbital Astrolabe Core hero sculpture.
 * Bottom-center pivot grounded flush at y = 0.
 */
export function buildAstrolabeCore(textures, isSoftwareGl = false) {
  const group = new THREE.Group();
  group.name = 'AstrolabeCore';
  const parts = [];

  // Shared PBR materials with distinct roughness & metalness contrast
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1a2538,
    metalness: 0.72,
    roughness: 0.48,
    bumpMap: textures.panel.bumpMap,
    bumpScale: 0.018,
    roughnessMap: textures.panel.roughnessMap,
  });

  const statorMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d68,
    metalness: 0.86,
    roughness: 0.3,
    bumpMap: textures.panel.bumpMap,
    bumpScale: 0.012,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x141923,
    metalness: 0.22,
    roughness: 0.78,
  });

  const titaniumRingMat = new THREE.MeshPhysicalMaterial({
    color: 0x8ea6c6,
    metalness: 0.9,
    roughness: 0.24,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    bumpMap: textures.panel.bumpMap,
    bumpScale: 0.008,
  });

  const goldGimbalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a857,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
  });

  const accentEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x112536,
    emissive: new THREE.Color(0x00f0ff),
    emissiveIntensity: 1.55,
    roughness: 0.25,
    metalness: 0.4,
  });

  const secondaryEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x221438,
    emissive: new THREE.Color(0xa855f7),
    emissiveIntensity: 1.35,
    roughness: 0.3,
    metalness: 0.35,
  });

  const crystalShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xbef5ff,
    metalness: 0.06,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.74,
    transparent: isSoftwareGl,
    opacity: isSoftwareGl ? 0.74 : 1.0,
    ior: 1.48,
    thickness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: new THREE.Color(0x00f0ff),
    emissiveIntensity: 0.22,
  });

  // Ground contact shadow disc (always flush right above floor deck)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.014;
  group.add(contactShadow);

  // Part 1: Beveled hexagonal plinth grounded at y = 0
  const plinthGeo = new THREE.ExtrudeGeometry(createHexShape(1.52), {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  plinthGeo.computeBoundingBox();
  const plinthMinY = plinthGeo.boundingBox.min.y;
  plinthGeo.translate(0, -plinthMinY, 0);

  const plinthGroup = new THREE.Group();
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthGroup.add(plinthMesh);

  // Part 2: Emissive plinth collar ring seated cleanly on top of plinth
  const plinthRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.032, 16, 64),
    accentEmissiveMat
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.34;
  plinthGroup.add(plinthRing);
  registerExplodable(plinthGroup, [0, -0.22, 0], parts);
  group.add(plinthGroup);

  // Part 3: Lathe stator pedestal rising from plinth
  const statorProfile = [
    new THREE.Vector2(0.01, 0.28),
    new THREE.Vector2(0.95, 0.28),
    new THREE.Vector2(0.88, 0.42),
    new THREE.Vector2(0.64, 0.56),
    new THREE.Vector2(0.52, 0.84),
    new THREE.Vector2(0.68, 0.94),
    new THREE.Vector2(0.58, 1.04),
    new THREE.Vector2(0.28, 1.08),
    new THREE.Vector2(0.01, 1.08),
  ];
  const statorGeo = new THREE.LatheGeometry(statorProfile, 36);
  const statorMesh = new THREE.Mesh(statorGeo, statorMat);
  registerExplodable(statorMesh, [0, -0.05, 0], parts);
  group.add(statorMesh);

  // Part 4: Four matte carbon-composite structural buttress ribs
  const ribShape = new THREE.Shape();
  ribShape.moveTo(0.46, 0.28);
  ribShape.lineTo(1.24, 0.28);
  ribShape.lineTo(1.14, 0.45);
  ribShape.lineTo(0.62, 1.0);
  ribShape.lineTo(0.46, 0.96);
  ribShape.closePath();

  const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  ribGeo.translate(0, 0, -0.045);

  const ribs = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ribHolder = new THREE.Group();
    ribHolder.rotation.y = angle;
    const ribMesh = new THREE.Mesh(ribGeo, carbonMat);
    ribHolder.add(ribMesh);
    registerExplodable(
      ribHolder,
      [Math.cos(angle) * 0.48, -0.04, -Math.sin(angle) * 0.48],
      parts
    );
    ribs.push(ribHolder);
    group.add(ribHolder);
  }

  // Part 5: Outer Equatorial Titanium Gimbal Ring + machined clamp nodes
  const outerGimbal = new THREE.Group();
  outerGimbal.position.set(0, 2.1, 0);
  const outerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(1.24, 0.072, 20, 72),
    titaniumRingMat
  );
  outerGimbal.add(outerTorus);

  const outerTrim = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.018, 12, 72),
    accentEmissiveMat
  );
  outerGimbal.add(outerTrim);

  const clampGeo = new THREE.BoxGeometry(0.14, 0.22, 0.18);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const clamp = new THREE.Mesh(clampGeo, statorMat);
    clamp.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0);
    clamp.rotation.z = a;
    outerGimbal.add(clamp);
  }
  registerExplodable(outerGimbal, [0.52, 0.28, 0.34], parts);
  group.add(outerGimbal);

  // Part 6: Inner Meridian Satin-Gold Gimbal Ring
  const innerGimbal = new THREE.Group();
  innerGimbal.position.set(0, 2.1, 0);
  const innerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.052, 18, 64),
    goldGimbalMat
  );
  innerTorus.rotation.y = Math.PI / 2;
  innerGimbal.add(innerTorus);

  const dialPinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.2, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pin = new THREE.Mesh(dialPinGeo, secondaryEmissiveMat);
    pin.position.set(0, Math.sin(a) * 0.92, Math.cos(a) * 0.92);
    pin.rotation.x = a;
    innerGimbal.add(pin);
  }
  registerExplodable(innerGimbal, [-0.52, 0.4, -0.28], parts);
  group.add(innerGimbal);

  // Part 7: Central Quantum Crystal Core (outer glass shell + inner glowing heart)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 2.1, 0);

  const innerHeart = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.32, 0),
    accentEmissiveMat
  );
  coreGroup.add(innerHeart);

  const crystalShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.56, 0),
    crystalShellMat
  );
  coreGroup.add(crystalShell);

  const wireCage = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62, 0),
    new THREE.MeshBasicMaterial({
      color: 0x8ef7ff,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    })
  );
  coreGroup.add(wireCage);

  registerExplodable(coreGroup, [0, 0.56, 0], parts);
  group.add(coreGroup);

  // Part 8: Three curved TubeGeometry energy conduits linking pedestal to emitter crown
  const conduitsGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 0.62, 0.88, sin * 0.62),
      new THREE.Vector3(cos * 1.46, 1.55, sin * 1.46),
      new THREE.Vector3(cos * 1.42, 2.65, sin * 1.42),
      new THREE.Vector3(cos * 0.42, 3.36, sin * 0.42),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.036, 10, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, statorMat);

    const coreTubeGeo = new THREE.TubeGeometry(curve, 24, 0.016, 8, false);
    const glowTube = new THREE.Mesh(coreTubeGeo, secondaryEmissiveMat);
    glowTube.scale.set(1.02, 1.0, 1.02);

    const singleConduit = new THREE.Group();
    singleConduit.add(tubeMesh, glowTube);
    registerExplodable(singleConduit, [cos * 0.62, 0.18, sin * 0.62], parts);
    conduitsGroup.add(singleConduit);
  }
  group.add(conduitsGroup);

  // Part 9: Polar Telemetry Spire & Crown Beacon
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 3.34, 0);

  const crownProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.46, 0),
    new THREE.Vector2(0.38, 0.14),
    new THREE.Vector2(0.18, 0.24),
    new THREE.Vector2(0.11, 0.52),
    new THREE.Vector2(0.03, 0.82),
    new THREE.Vector2(0.004, 0.92),
  ];
  const spireMesh = new THREE.Mesh(
    new THREE.LatheGeometry(crownProfile, 28),
    titaniumRingMat
  );
  crownGroup.add(spireMesh);

  const crownHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.022, 12, 48),
    goldGimbalMat
  );
  crownHalo.rotation.x = Math.PI / 2;
  crownHalo.position.y = 0.16;
  crownGroup.add(crownHalo);

  const beaconTip = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.09, 0),
    accentEmissiveMat
  );
  beaconTip.position.y = 0.96;
  crownGroup.add(beaconTip);

  registerExplodable(crownGroup, [0, 1.05, 0], parts);
  group.add(crownGroup);

  enableShadows(group, true, true);
  contactShadow.castShadow = false;
  contactShadow.receiveShadow = false;

  return {
    group,
    parts,
    materials: {
      accentEmissiveMat,
      secondaryEmissiveMat,
      crystalShellMat,
      wireCageMat: wireCage.material,
    },
    refs: {
      outerGimbal,
      innerGimbal,
      coreGroup,
      innerHeart,
      crystalShell,
      crownHalo,
      beaconTip,
    },
  };
}

/**
 * Builds the 6-part orbiting Relay Drone satellite.
 */
export function buildRelayDrone(textures) {
  const drone = new THREE.Group();
  drone.name = 'RelayDrone';
  drone.scale.setScalar(0.76);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x6f85a6,
    metalness: 0.68,
    roughness: 0.34,
    bumpMap: textures.panel.bumpMap,
    bumpScale: 0.01,
    roughnessMap: textures.panel.roughnessMap,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.32,
  });

  const opticMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    metalness: 0.18,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const solarMat = new THREE.MeshStandardMaterial({
    map: textures.solar.map,
    roughnessMap: textures.solar.roughnessMap,
    metalness: 0.55,
    roughness: 0.32,
  });

  const thrusterGlowMat = new THREE.MeshStandardMaterial({
    color: 0x102840,
    emissive: new THREE.Color(0x00f0ff),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // 1. Beveled hexagonal fuselage
  const bodyGeo = new THREE.ExtrudeGeometry(createHexShape(0.22), {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.22);
  const bodyMesh = new THREE.Mesh(bodyGeo, hullMat);
  drone.add(bodyMesh);

  // 2. Glossy forward optical sensor dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 20, 16),
    opticMat
  );
  dome.position.set(0, 0.01, 0.25);
  drone.add(dome);

  const lensRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.016, 10, 28),
    frameMat
  );
  lensRing.position.set(0, 0.01, 0.24);
  drone.add(lensRing);

  // 3. Twin articulated solar wings
  const wingGeo = new THREE.BoxGeometry(0.68, 0.022, 0.28);
  const strutGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8);
  strutGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, frameMat);
    strut.position.set(side * 0.28, 0, 0);
    drone.add(strut);

    const wing = new THREE.Mesh(wingGeo, solarMat);
    wing.position.set(side * 0.72, 0, 0);
    wing.rotation.x = 0.22;
    drone.add(wing);
  }

  // 4. Twin lathe ion thrusters
  const nozzleProfile = [
    new THREE.Vector2(0.06, 0),
    new THREE.Vector2(0.045, 0.06),
    new THREE.Vector2(0.085, 0.14),
    new THREE.Vector2(0.072, 0.14),
  ];
  const nozzleGeo = new THREE.LatheGeometry(nozzleProfile, 16);
  nozzleGeo.rotateX(-Math.PI / 2);

  const plasmaGeo = new THREE.SphereGeometry(0.042, 12, 10);
  for (const side of [-0.09, 0.09]) {
    const nozzle = new THREE.Mesh(nozzleGeo, frameMat);
    nozzle.position.set(side, 0, -0.24);
    drone.add(nozzle);

    const plasma = new THREE.Mesh(plasmaGeo, thrusterGlowMat);
    plasma.position.set(side, 0, -0.34);
    drone.add(plasma);
  }

  // 5. Dorsal parabolic comms dish
  const dishProfile = [
    new THREE.Vector2(0.005, 0),
    new THREE.Vector2(0.07, 0.012),
    new THREE.Vector2(0.14, 0.055),
    new THREE.Vector2(0.15, 0.065),
  ];
  const dish = new THREE.Mesh(
    new THREE.LatheGeometry(dishProfile, 20),
    hullMat
  );
  dish.position.set(0, 0.22, -0.02);
  dish.rotation.x = 0.25;
  drone.add(dish);

  // 6. Ventral matte stabilizer fin
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.24, -0.14);
  finShape.lineTo(-0.08, -0.16);
  finShape.lineTo(-0.16, 0);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.02,
    bevelEnabled: false,
  });
  finGeo.rotateY(Math.PI / 2);
  finGeo.translate(-0.01, -0.19, 0.02);
  const fin = new THREE.Mesh(finGeo, frameMat);
  drone.add(fin);

  enableShadows(drone, true, false);

  return { group: drone, thrusterGlowMat };
}

/**
 * Builds the grounded floor deck, InstancedMesh orbital asteroid ring, and starfield particles.
 */
export function buildOrbitalEnvironment(textures, isSoftwareGl = false) {
  const envGroup = new THREE.Group();

  // Grounded telemetry launch deck
  const deckGeo = new THREE.CircleGeometry(15.5, 64);
  deckGeo.rotateX(-Math.PI / 2);
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.deckFloor,
    metalness: 0.42,
    roughness: 0.62,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0;
  deck.receiveShadow = true;
  envGroup.add(deck);

  // Subtle floating orbital guide ring around the drone flight envelope
  const guideRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.45, 0.01, 8, 96),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
    })
  );
  guideRing.rotation.x = Math.PI / 2;
  guideRing.position.y = 3.1;
  envGroup.add(guideRing);

  // InstancedMesh orbital crystalline debris ring (outer halo, never clips camera lens)
  const count = isSoftwareGl ? 96 : 150;
  const rockGeo = new THREE.OctahedronGeometry(0.095, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.6,
    roughness: 0.34,
  });

  const asteroidRing = new THREE.InstancedMesh(rockGeo, rockMat, count);
  asteroidRing.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0x6082b6, 0x8ea6c6, 0x56b9d0, 0x9f7aea, 0x475569];
  const instanceSeeds = [];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + ((i * 37) % 100) * 0.01;
    const radius = 9.2 + ((i * 53) % 100) * 0.075;
    const baseY = 1.0 + ((i * 29) % 100) * 0.042;
    const scale = 0.65 + ((i * 19) % 100) * 0.011;
    const stretch = 0.8 + ((i * 13) % 100) * 0.008;

    instanceSeeds.push({
      angle,
      radius,
      baseY,
      scale,
      stretch,
      orbitRate: 0.032 + ((i * 11) % 20) * 0.0022,
      spinRate: 0.25 + ((i * 17) % 30) * 0.02,
      phase: (i * 0.618033) * Math.PI * 2,
    });

    dummy.position.set(
      Math.cos(angle) * radius,
      baseY,
      Math.sin(angle) * radius
    );
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    dummy.scale.set(scale, scale * stretch, scale * 0.9);
    dummy.updateMatrix();
    asteroidRing.setMatrixAt(i, dummy.matrix);

    color.setHex(palette[i % palette.length]);
    asteroidRing.setColorAt(i, color);
  }
  asteroidRing.instanceMatrix.needsUpdate = true;
  if (asteroidRing.instanceColor) asteroidRing.instanceColor.needsUpdate = true;
  asteroidRing.computeBoundingSphere();
  envGroup.add(asteroidRing);

  // Smooth circular star & energy dust field
  const starCount = isSoftwareGl ? 320 : 650;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 137.508) % 360) * (Math.PI / 180);
    const r = 10 + ((i * 41) % 100) * 0.24;
    const y = 0.4 + ((i * 71) % 100) * 0.16;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * r;

    const hex = i % 5 === 0 ? 0x67e8f9 : i % 7 === 0 ? 0xc084fc : 0xdbeafe;
    tmpColor.setHex(hex);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.26,
    map: textures.particleSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const starField = new THREE.Points(starGeo, starMat);
  envGroup.add(starField);

  return {
    envGroup,
    asteroidRing,
    instanceSeeds,
    starField,
    starMat,
    deckMat,
  };
}
