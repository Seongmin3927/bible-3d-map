import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  createCampfirePoints,
  addClassicalPediment,
  addDetailedHouse,
  addDistantSilhouettes,
  addTreeGroves,
} from '../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createFlutedColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../shared/sharedGeometry';
import {
  createBiomeTerrainMaterial,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import {
  createMarbleTextureSet,
  createTerracottaTextureSet,
} from '../shared/sharedTextures';
import {
  ATHENS_HALF_EXTENT,
  ATHENS_LANDMARKS,
  ATHENS_TERRAIN_EXTENT,
  getAthensHeight,
} from './athensMath';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildAthensTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -ATHENS_HALF_EXTENT + v * ATHENS_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -ATHENS_HALF_EXTENT + u * ATHENS_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getAthensHeight(x, z);
      pos[idx * 3 + 2] = z;
      uv[idx * 2] = u;
      uv[idx * 2 + 1] = v;
    }
  }
  const indices = new Uint32Array(segments * segments * 6);
  let ptr = 0;
  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      const a = iz * n + ix;
      indices[ptr++] = a;
      indices[ptr++] = a + n;
      indices[ptr++] = a + 1;
      indices[ptr++] = a + 1;
      indices[ptr++] = a + n;
      indices[ptr++] = a + n + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * M26 Flagship AD 50 Athens — Paul on the Areopagus (Acts 17:16-34):
 *  - Authentic Classical Doric 8x17 Parthenon (3-step crepidoma, 46 fluted columns,
 *    architrave, triglyph frieze, East/West triangular pediments, pitched terracotta roof)
 *  - Propylaea, Temple of Athena Nike, Erechtheion (caryatid porch), Athena Promachos bronze
 *  - Areopagus carved rock steps, bema, unknown-god altar w/ flickering flame
 *  - Hephaisteion, 2-story Stoa of Attalos, Stoa Basileios, Tholos, Panathenaic Way
 *  - 76+ grounded terracotta-roofed Classical Athenian houses & cypress/olive groves
 *  - Strictly EXCLUDES AD 132 Hadrian's Library & AD 161 Herodes Atticus Odeon!
 */
export function buildAthensWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  apologeticsSpotlight: boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#ad9974',
    soilCool: '#7a6d54',
    cliffDark: '#6b655c',
    cliffLight: '#c8bfb2',
    vegColor: '#435b2e',
    vegMinY: 12,
    vegStrength: 0.54,
    noiseScale: 0.0055,
  });
  const terrainMesh = new THREE.Mesh(buildAthensTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const marbleTex = createMarbleTextureSet(2, 2);
  const roofTex = createTerracottaTextureSet(2, 2);
  const mMarble = new THREE.MeshStandardMaterial({ color: '#f0e8d6', roughness: 0.48, metalness: 0.05, ...marbleTex });
  const mMarbleWarm = new THREE.MeshStandardMaterial({ color: '#e2d4b8', roughness: 0.58, metalness: 0.04, ...marbleTex });
  const mStone = new THREE.MeshStandardMaterial({ color: '#b8afa0', roughness: 0.88 });
  const mStoneDark = new THREE.MeshStandardMaterial({ color: '#877f72', roughness: 0.94 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#b35c38', roughness: 0.8, ...roofTex });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#8f6938', roughness: 0.34, metalness: 0.78 });
  const mGold = new THREE.MeshStandardMaterial({ color: '#d8ab48', roughness: 0.3, metalness: 0.85 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#211c18', roughness: 0.96 });
  const mHouseWall = new THREE.MeshStandardMaterial({ color: '#dfd3bc', roughness: 0.88 });
  const mHouseWarm = new THREE.MeshStandardMaterial({ color: '#cfb999', roughness: 0.9 });

  const [acx, acy, acz] = ATHENS_LANDMARKS.acropolis;
  const colPositions: Array<[number, number, number, number]> = []; // [x, baseY, z, heightScale]

  // 1. Cliff-hugging Acropolis fortification wall & flush perimeter parapet rim (zero overhang!)
  batcher.add(group, createWorldScaledBoxGeometry(144, 56, 68, 12), acx, acy - 26, acz, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(144, 2.2, 2.2, 12), acx, acy + 2.5, acz - 33, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(144, 2.2, 2.2, 12), acx, acy + 2.5, acz + 33, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(2.2, 2.2, 68, 10), acx + 71, acy + 2.5, acz, mStoneDark);

  // 2. AUTHENTIC CLASSICAL DORIC 8x17 PARTHENON
  const px = acx + 12;
  const pz = acz + 9;
  const pLen = 64; // E-W (17 columns)
  const pWid = 29; // N-S (8 columns)
  const pBaseY = acy + 2.0;

  // 3-step crepidoma base platform
  batcher.add(group, createWorldScaledBoxGeometry(pLen + 4.4, 1.0, pWid + 4.4, 8), px, pBaseY + 0.5, pz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(pLen + 2.6, 1.0, pWid + 2.6, 8), px, pBaseY + 1.5, pz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(pLen + 0.8, 1.0, pWid + 0.8, 8), px, pBaseY + 2.5, pz, mMarble);
  const stylY = pBaseY + 3.0;

  // Inner sanctuary cella (naos) with warm Pentelic marble & recessed bronze doors
  batcher.add(group, createWorldScaledBoxGeometry(pLen - 14, 11.4, pWid - 10, 8), px, stylY + 5.7, pz, mMarbleWarm);
  batcher.add(group, createWorldScaledBoxGeometry(0.6, 7.6, 5.2, 2), px + (pLen - 14) * 0.5 + 0.1, stylY + 3.8, pz, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(0.6, 7.6, 5.2, 2), px - (pLen - 14) * 0.5 - 0.1, stylY + 3.8, pz, mBronze);

  // 8x17 Outer Doric peristyle (46 fluted columns — ONE InstancedMesh draw call!)
  const pColH = 11.6;
  for (let i = 0; i < 17; i += 1) {
    const cx = px - pLen * 0.5 + 1.6 + (i / 16) * (pLen - 3.2);
    colPositions.push([cx, stylY, pz - pWid * 0.5 + 1.6, 1.0]);
    colPositions.push([cx, stylY, pz + pWid * 0.5 - 1.6, 1.0]);
  }
  for (let j = 1; j < 7; j += 1) {
    const cz = pz - pWid * 0.5 + 1.6 + (j / 7) * (pWid - 3.2);
    colPositions.push([px - pLen * 0.5 + 1.6, stylY, cz, 1.0]);
    colPositions.push([px + pLen * 0.5 - 1.6, stylY, cz, 1.0]);
  }

  // Doric architrave + triglyph/metope frieze blocks
  const entabY = stylY + pColH;
  batcher.add(group, createWorldScaledBoxGeometry(pLen + 0.8, 1.5, pWid + 0.8, 8), px, entabY + 0.75, pz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(pLen + 0.6, 1.4, pWid + 0.6, 8), px, entabY + 2.2, pz, mMarbleWarm);
  // Subtle triglyph vertical accent blocks along N & S friezes
  for (let i = 0; i < 16; i += 1) {
    const tx = px - pLen * 0.5 + 3.2 + i * ((pLen - 6.4) / 15);
    batcher.add(group, createWorldScaledBoxGeometry(0.9, 1.35, 0.35, 1), tx, entabY + 2.2, pz + pWid * 0.5 + 0.35, mStone);
    batcher.add(group, createWorldScaledBoxGeometry(0.9, 1.35, 0.35, 1), tx, entabY + 2.2, pz - pWid * 0.5 - 0.35, mStone);
  }
  // TRUE East & West triangular pediments + pitched terracotta roof!
  addClassicalPediment(
    group,
    batcher,
    px,
    entabY + 2.9,
    pz,
    pWid + 1.4,
    4.6,
    pLen + 1.2,
    mMarble,
    mRoof,
    Math.PI * 0.5,
  );
  // Sculpted tympanum accent reliefs on East & West pediments
  for (const end of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(1.1, 2.4, 9.5, 2), px + end * (pLen * 0.5 + 0.35), entabY + 4.3, pz, mGold);
  }

  // 3. Erechtheion (north side w/ Ionic porch & Caryatid maidens porch silhouette)
  const ex = acx - 10;
  const ez = acz - 22;
  batcher.add(group, createWorldScaledBoxGeometry(24, 9.2, 13, 6), ex, pBaseY + 4.6, ez, mMarble);
  addClassicalPediment(group, batcher, ex, pBaseY + 9.2, ez, 14, 2.8, 24.5, mMarble, mRoof, Math.PI * 0.5);
  // South Caryatid porch (6 sculpted figure columns!)
  batcher.add(group, createWorldScaledBoxGeometry(8.5, 1.6, 5.2, 3), ex + 3.5, pBaseY + 0.8, ez + 8.6, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(8.8, 0.9, 5.4, 3), ex + 3.5, pBaseY + 6.4, ez + 8.6, mMarble);
  for (let i = 0; i < 4; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(0.62, 4.6, 0.62, 1), ex + 0.5 + i * 2.0, pBaseY + 3.9, ez + 10.6, mMarbleWarm);
  }

  // 4. Propylaea Monumental Gateway + Temple of Athena Nike (SW bastion)
  const prX = acx - 58;
  const prZ = acz + 2;
  batcher.add(group, createWorldScaledBoxGeometry(15, 12.2, 30, 6), prX, pBaseY + 6.1, prZ, mMarble);
  addClassicalPediment(group, batcher, prX, pBaseY + 12.2, prZ, 18, 3.2, 16, mMarble, mRoof, Math.PI * 0.5);
  // Temple of Athena Nike perched beside western ramp
  batcher.add(group, createWorldScaledBoxGeometry(8.5, 5.2, 6.2, 3), prX - 9, pBaseY + 2.6, prZ + 21, mMarble);
  addClassicalPediment(group, batcher, prX - 9, pBaseY + 5.2, prZ + 21, 7.0, 2.0, 9.0, mMarble, mRoof, Math.PI * 0.5);

  // 5. Athena Promachos colossal bronze statue + gilded spear tip (gleaming landmark!)
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 4.5, 4.2, 2), acx - 34, pBaseY + 2.2, acz + 2, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(2.1, 9.8, 1.8, 2), acx - 34, pBaseY + 9.2, acz + 2, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(0.28, 14.2, 0.28, 1), acx - 32.8, pBaseY + 12.2, acz + 3.0, mGold);

  // 6. Areopagus rocky hill (Acts 17) — grounded carved rock steps, bema & Unknown God Altar w/ FLAME!
  const [arx, ary, arz] = ATHENS_LANDMARKS.areopagus;
  for (let s = 0; s < 5; s += 1) {
    const sx = arx + 10 + s * 1.6;
    const sz = arz - 12 + s * 1.4;
    const sy = getAthensHeight(sx, sz);
    batcher.add(group, createWorldScaledBoxGeometry(4.2, 6.0, 7.5, 2), sx, sy - 2.1, sz, mStone);
  }
  batcher.add(group, createWorldScaledBoxGeometry(10, 4.0, 8, 3), arx - 4, ary - 0.6, arz + 2, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(3.2, 3.8, 3.2, 2), arx - 4, ary + 2.4, arz + 2, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(3.8, 0.7, 3.8, 2), arx - 4, ary + 4.6, arz + 2, mBronze);
  addDistantSilhouettes(
    group,
    [[arx - 1, arz + 1], [arx - 10, arz + 5], [arx - 9, arz - 2], [arx - 7, arz + 8], [arx - 2, arz - 6]],
    (sx, sz) => (Math.hypot(sx - (arx - 4), sz - (arz + 2)) < 5.5 ? ary + 1.4 : getAthensHeight(sx, sz)),
    '#3e332c',
  );

  // 7. Classical Agora: 2-story Stoa of Attalos, Stoa Basileios, Tholos & Hephaisteion!
  const [agx, agy, agz] = ATHENS_LANDMARKS.agora;
  batcher.add(group, createWorldScaledBoxGeometry(96, 1.0, 96, 12), agx, agy + 0.3, agz, mStone);
  // Panathenaic Way paved diagonal ribbon linking Agora to base of Areopagus (stop before steep cliff!)
  for (let t = 0; t <= 4; t += 1) {
    const k = t / 8;
    const wx = agx + (prX - 12 - agx) * k;
    const wz = agz + (prZ - agz) * k;
    batcher.add(group, createWorldScaledBoxGeometry(9.0, 6.0, 15.0, 5), wx, getAthensHeight(wx, wz) - 2.6, wz, mMarbleWarm, -0.35);
  }
  // 2-story Stoa of Attalos (east side of Agora)
  batcher.add(group, createWorldScaledBoxGeometry(15, 13.5, 88, 8), agx + 44, agy + 7.0, agz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(17, 1.8, 90, 8), agx + 44, agy + 14.5, agz, mRoof);
  for (let i = -4; i <= 4; i += 1) {
    colPositions.push([agx + 36, agy + 0.8, agz + i * 9.5, 0.96]);
  }
  // Stoa Basileios (north-west council hall — alternative Areopagus location!)
  batcher.add(group, createWorldScaledBoxGeometry(44, 8.8, 12, 6), agx - 16, agy + 4.7, agz - 42, mMarble);
  addClassicalPediment(group, batcher, agx - 16, agy + 9.1, agz - 42, 13.5, 2.8, 45, mMarble, mRoof, Math.PI * 0.5);
  // Round Tholos (prytaneion civic council house)
  const tholos = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 7.6, 16), mMarbleWarm);
  tholos.position.set(agx - 36, agy + 4.2, agz + 18);
  tholos.castShadow = true;
  group.add(tholos);
  const tholosRoof = new THREE.Mesh(new THREE.ConeGeometry(9.5, 4.2, 16), mRoof);
  tholosRoof.position.set(agx - 36, agy + 10.1, agz + 18);
  group.add(tholosRoof);
  // Hephaisteion Temple on west ridge overlooking Agora
  const hx = agx - 76;
  const hz = agz - 12;
  const hy = getAthensHeight(hx, hz);
  batcher.add(group, createWorldScaledBoxGeometry(28, 11.5, 14, 6), hx, hy + 4.5, hz, mMarbleWarm);
  addClassicalPediment(group, batcher, hx, hy + 10.2, hz, 15.6, 3.2, 29, mMarble, mRoof, Math.PI * 0.5);

  // Batch ALL fluted marble columns (Parthenon + Stoa of Attalos = 55 columns in ONE draw call!)
  const doricGeo = createFlutedColumnGeometry(0.86, pColH, 8);
  const allCols = new THREE.InstancedMesh(doricGeo, mMarble, colPositions.length);
  allCols.castShadow = true;
  allCols.receiveShadow = true;
  const dummy = new THREE.Object3D();
  colPositions.forEach(([x, baseY, z, sc], i) => {
    dummy.position.set(x, baseY + (pColH * sc) * 0.5, z);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    allCols.setMatrixAt(i, dummy.matrix);
  });
  allCols.instanceMatrix.needsUpdate = true;
  group.add(allCols);

  // 8. DENSE CLASSICAL ATHENIAN CITYSCAPE (76 grounded terracotta-roofed houses + groves!)
  const rng = mulberry32(50);
  const placed: Array<[number, number]> = [];
  let houses = 0;
  for (let tries = 0; tries < 600 && houses < 76; tries += 1) {
    const cx = -340 + rng() * 680;
    const cz = -290 + rng() * 640;
    // Exclude Acropolis mesa, Areopagus rock, and Agora plaza!
    if (Math.hypot((cx - acx) / 118, (cz - acz) / 80) < 1.15) continue;
    if (Math.hypot((cx - arx) / 62, (cz - arz) / 48) < 1.05) continue;
    if (Math.abs(cx - agx) < 62 && Math.abs(cz - agz) < 62) continue;
    if (Math.hypot(cx - hx, cz - hz) < 28) continue;
    if (placed.some(([px2, pz2]) => Math.hypot(cx - px2, cz - pz2) < 18)) continue;
    placed.push([cx, cz]);
    const cy = getAthensHeight(cx, cz);
    addDetailedHouse(
      group,
      batcher,
      cx,
      cy,
      cz,
      11 + rng() * 9,
      9 + rng() * 7,
      5.0 + rng() * 3.8,
      (rng() - 0.5) * 0.7,
      houses % 2 === 0 ? mHouseWall : mHouseWarm,
      mRoof,
      mStoneDark,
      mDark,
      { pitchedRoof: true, skirtDepth: 11 },
    );
    houses += 1;
  }

  // Lush Attic Cypress & Olive groves weaving between houses and rocky flanks
  const cypressCoords: Array<[number, number, number]> = [];
  const oliveCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 280; i += 1) {
    const tx = -420 + rng() * 840;
    const tz = -340 + rng() * 740;
    if (Math.hypot((tx - acx) / 112, (tz - acz) / 72) < 1.05) continue;
    if (Math.hypot((tx - arx) / 46, (tz - arz) / 36) < 0.95) continue;
    if (Math.abs(tx - agx) < 52 && Math.abs(tz - agz) < 52) continue;
    if (placed.some(([px2, pz2]) => Math.hypot(tx - px2, tz - pz2) < 13)) continue;
    const sc = 0.8 + rng() * 0.65;
    if (i % 3 === 0 && cypressCoords.length < 52) cypressCoords.push([tx, tz, sc]);
    else if (oliveCoords.length < 76) oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getAthensHeight, 'olive');
  addTreeGroves(group, cypressCoords, getAthensHeight, 'cypress');

  // Flickering flame on the Altar to an Unknown God (+ subtle torch glow!)
  const altarFlames = createCampfirePoints([[arx - 4, ary + 5.1, arz + 2]], 0.72);
  group.add(altarFlames.points);

  // Volumetric soft spotlight beam over Areopagus when apologetics toggle ON
  let beamMat: THREE.ShaderMaterial | null = null;
  if (apologeticsSpotlight) {
    beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 2.0);
          float pulse = 0.9 + 0.1 * sin(uTime * 1.9);
          float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          gl_FragColor = vec4(vec3(1.5, 1.25, 0.65), edge * fade * 0.28 * pulse);
        }
      `,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 16, 130, 18, 1, true), beamMat);
    beam.position.set(arx - 4, ary + 65, arz + 2);
    group.add(beam);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getAthensHeight,
    eventLight: apologeticsSpotlight
      ? { position: [arx - 4, ary + 28, arz + 2], color: '#ffe099', radius: 220, intensity: 2.8 }
      : { position: [arx - 4, ary + 7, arz + 2], color: '#ffaa44', radius: 42, intensity: 0.7 },
    onFrame: (elapsedSec) => {
      altarFlames.update(elapsedSec);
      if (beamMat) beamMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
