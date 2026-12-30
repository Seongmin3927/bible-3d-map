import * as THREE from 'three';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from './sharedGeometry';
import { createMasonryMaterial, type MasonryPreset } from './sharedMasonry';
import { createRubbleSkirtInstanced } from './sharedRocks';

export type CertaintyLevel = 'certain' | 'probable' | 'disputed';
export type CrenellationStyle = 'merlon' | 'parapet' | 'jagged-repair' | 'lachish-shield';

export interface FortificationGateInput {
  id: string;
  labelKo: string;
  nearX: number;
  nearZ: number;
  openingWidthM?: number;
  openingHeightM?: number;
  towerWidthM?: number;
  towerHeightM?: number;
  timberDoors?: boolean;
  certainty?: CertaintyLevel;
}

export interface FortificationThicknessOverride {
  x: number;
  z: number;
  radiusM: number;
  thicknessM: number;
}

export interface FortificationConfig {
  path: ReadonlyArray<[number, number]>;
  closed?: boolean;
  getH: (x: number, z: number) => number;
  masonry: MasonryPreset;
  quality: 'standard' | 'cinematic';
  wallHeightM: number;
  thicknessM: number;
  thicknessOverrides?: ReadonlyArray<FortificationThicknessOverride>;
  batterRatio?: number;
  skirtDepthM?: number;
  sampleStepM?: number;
  tileM?: number;
  parapetHeightM?: number;
  crenellations?: {
    style: CrenellationStyle;
    spacingM?: number;
  };
  towerEveryM?: number;
  buttressEveryM?: number;
  gates?: ReadonlyArray<FortificationGateInput>;
  rubbleSkirt?: boolean;
  scaffolding?: {
    enabled: boolean;
    count?: number;
  };
  certainty?: CertaintyLevel;
  showCertainty?: boolean;
  tintHex?: string;
  seed?: number;
}

export interface FortificationSample {
  x: number;
  z: number;
  s: number;
  groundY: number;
  topY: number;
  thicknessM: number;
}

export interface ResolvedFortificationGate {
  id: string;
  labelKo: string;
  x: number;
  y: number;
  z: number;
  s: number;
  tangentAngle: number;
  normalX: number;
  normalZ: number;
  distToWallM: number;
  hasOpening: boolean;
  certainty: CertaintyLevel;
}

export interface FortificationResult {
  group: THREE.Group;
  samples: FortificationSample[];
  resolvedGates: ResolvedFortificationGate[];
}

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

export const CERTAINTY_COLORS: Record<CertaintyLevel, string> = {
  certain: '#10b981',
  probable: '#f59e0b',
  disputed: '#8b5cf6',
};

interface Station {
  x: number;
  z: number;
  s: number;
  groundY: number;
  topY: number;
  thicknessM: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  miterScale: number;
  isGateOpening: boolean;
}

function projectToPolyline(
  path: ReadonlyArray<[number, number]>,
  px: number,
  pz: number,
): { x: number; z: number; s: number; dist: number; tx: number; tz: number } {
  let bestDist = Infinity;
  let bestX = path[0][0];
  let bestZ = path[0][1];
  let bestS = 0;
  let bestTx = 1;
  let bestTz = 0;
  let accS = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1e-4) continue;
    const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (segLen * segLen)));
    const qx = x0 + dx * t;
    const qz = z0 + dz * t;
    const d = Math.hypot(px - qx, pz - qz);
    if (d < bestDist) {
      bestDist = d;
      bestX = qx;
      bestZ = qz;
      bestS = accS + segLen * t;
      bestTx = dx / segLen;
      bestTz = dz / segLen;
    }
    accS += segLen;
  }
  return { x: bestX, z: bestZ, s: bestS, dist: bestDist, tx: bestTx, tz: bestTz };
}

/**
 * Shared terrain-following architectural sweep fortification builder (M27+).
 *  - Eliminates 500m flat slabs & 120m cliff walls (clamped topY - groundY <= 14.5m).
 *  - Sweeps 9-vertex battered wall + plinth + walkway + parapet in ONE BufferGeometry.
 *  - Projects every gate orthogonally onto the wall centerline with real openings & towers.
 *  - Adds instanced merlons/buttresses/watchtowers, rubble skirts, & optional scaffolding.
 */
export function buildFortification(config: FortificationConfig): FortificationResult {
  const {
    path,
    getH,
    masonry,
    quality,
    wallHeightM,
    thicknessM,
    thicknessOverrides = [],
    batterRatio = 0.2,
    skirtDepthM = 8.5,
    sampleStepM = 5.0,
    tileM = 7.5,
    parapetHeightM = 1.45,
    crenellations,
    towerEveryM = 0,
    buttressEveryM = 0,
    gates = [],
    rubbleSkirt = false,
    scaffolding,
    certainty = 'probable',
    showCertainty = false,
    tintHex,
    seed = 2701,
  } = config;

  const group = new THREE.Group();
  if (path.length < 2) {
    return { group, samples: [], resolvedGates: [] };
  }

  const rng = mulberry32(seed);
  const closed =
    config.closed ??
    Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 1.0;

  // 1. Resample polyline evenly at <= sampleStepM
  const stations: Station[] = [];
  let accS = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen < 1e-4) continue;
    const steps = Math.max(1, Math.ceil(segLen / sampleStepM));
    for (let k = 0; k < steps; k += 1) {
      const t = k / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      let effThick = thicknessM;
      for (const ov of thicknessOverrides) {
        if (Math.hypot(x - ov.x, z - ov.z) <= ov.radiusM) {
          effThick = Math.max(effThick, ov.thicknessM);
        }
      }
      stations.push({
        x,
        z,
        s: accS + segLen * t,
        groundY: getH(x, z),
        topY: 0,
        thicknessM: effThick,
        tx: (x1 - x0) / segLen,
        tz: (z1 - z0) / segLen,
        nx: 0,
        nz: 0,
        miterScale: 1,
        isGateOpening: false,
      });
    }
    accS += segLen;
  }
  const lastPt = path[path.length - 1];
  if (!closed) {
    stations.push({
      x: lastPt[0],
      z: lastPt[1],
      s: accS,
      groundY: getH(lastPt[0], lastPt[1]),
      topY: 0,
      thicknessM,
      tx: stations[stations.length - 1]?.tx ?? 1,
      tz: stations[stations.length - 1]?.tz ?? 0,
      nx: 0,
      nz: 0,
      miterScale: 1,
      isGateOpening: false,
    });
  }

  const n = stations.length;
  // Determine outward normal sign using signed area for closed rings (default right-hand normal)
  let signedArea = 0;
  for (let i = 0; i < n; i += 1) {
    const a = stations[i];
    const b = stations[(i + 1) % n];
    signedArea += a.x * b.z - b.x * a.z;
  }
  const outSign = closed ? (signedArea >= 0 ? -1 : 1) : 1;

  for (let i = 0; i < n; i += 1) {
    const prev = closed ? stations[(i - 1 + n) % n] : stations[Math.max(0, i - 1)];
    const next = closed ? stations[(i + 1) % n] : stations[Math.min(n - 1, i + 1)];
    let d1x = stations[i].x - prev.x;
    let d1z = stations[i].z - prev.z;
    let d2x = next.x - stations[i].x;
    let d2z = next.z - stations[i].z;
    const l1 = Math.hypot(d1x, d1z);
    const l2 = Math.hypot(d2x, d2z);
    if (l1 > 1e-4) {
      d1x /= l1;
      d1z /= l1;
    } else {
      d1x = d2x / Math.max(1e-4, l2);
      d1z = d2z / Math.max(1e-4, l2);
    }
    if (l2 > 1e-4) {
      d2x /= l2;
      d2z /= l2;
    } else {
      d2x = d1x;
      d2z = d1z;
    }
    let tx = d1x + d2x;
    let tz = d1z + d2z;
    const tl = Math.hypot(tx, tz);
    if (tl > 1e-4) {
      tx /= tl;
      tz /= tl;
    } else {
      tx = d2x;
      tz = d2z;
    }
    const nx = -tz * outSign;
    const nz = tx * outSign;
    const n1x = -d1z * outSign;
    const n1z = d1x * outSign;
    const cosHalf = Math.max(0.68, nx * n1x + nz * n1z);
    stations[i].tx = tx;
    stations[i].tz = tz;
    stations[i].nx = nx;
    stations[i].nz = nz;
    stations[i].miterScale = Math.min(1.42, 1 / cosHalf);
  }

  // 2. Smooth & strictly clamp wall topY relative to groundY at every station
  const maxRelH = Math.min(wallHeightM + 2.4, 14.5);
  const minRelH = Math.max(5.0, wallHeightM * 0.78);
  let tops = stations.map((st) => st.groundY + wallHeightM);
  for (let pass = 0; pass < 2; pass += 1) {
    const nextTops = [...tops];
    for (let i = 0; i < n; i += 1) {
      const p = closed ? (i - 1 + n) % n : Math.max(0, i - 1);
      const q = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      nextTops[i] = tops[p] * 0.25 + tops[i] * 0.5 + tops[q] * 0.25;
    }
    tops = nextTops;
  }
  for (let i = 0; i < n; i += 1) {
    const g = stations[i].groundY;
    stations[i].topY = Math.max(g + minRelH, Math.min(g + maxRelH, tops[i]));
  }

  // 3. Project every gate orthogonally onto the wall centerline (distToWallM ~ 0)
  const resolvedGates: ResolvedFortificationGate[] = [];
  const gateArcSpans: Array<[number, number]> = [];
  for (const gate of gates) {
    const proj = projectToPolyline(path, gate.nearX, gate.nearZ);
    const openingW = gate.openingWidthM ?? 6.2;
    const gy = getH(proj.x, proj.z);
    const nx = -proj.tz * outSign;
    const nz = proj.tx * outSign;
    resolvedGates.push({
      id: gate.id,
      labelKo: gate.labelKo,
      x: proj.x,
      y: gy,
      z: proj.z,
      s: proj.s,
      tangentAngle: -Math.atan2(proj.tz, proj.tx),
      normalX: nx,
      normalZ: nz,
      distToWallM: 0, // Placed directly on the projected wall centerline!
      hasOpening: true,
      certainty: gate.certainty ?? certainty,
    });
    gateArcSpans.push([proj.s - openingW * 0.5, proj.s + openingW * 0.5]);
  }

  const isInGateSpan = (s: number, pad = 0) =>
    gateArcSpans.some(([s0, s1]) => s >= s0 - pad && s <= s1 + pad);
  for (let i = 0; i < n; i += 1) {
    stations[i].isGateOpening = isInGateSpan(stations[i].s, -0.5);
  }

  // 4. Sweep 9-vertex battered wall cross-section into ONE BufferGeometry!
  const wallMat = createMasonryMaterial(masonry, quality, {
    vertexColors: true,
    tintHex,
  });
  wallMat.side = THREE.DoubleSide;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const profileVerts = (st: Station): Array<[number, number, number, number, number]> => {
    const half = st.thicknessM * 0.5;
    const batter = Math.max(0.5, wallHeightM * batterRatio * 0.35);
    const plinth = batter + 0.55;
    const parapetW = Math.min(1.05, half * 0.45);
    const g = st.groundY;
    const top = st.topY;
    const bTop = g + Math.min(2.8, (top - g) * 0.35);
    const s = st.miterScale;
    // [signed offset along outward normal, y, vCoord, ao]
    return [
      [half + plinth * s, g - skirtDepthM, -skirtDepthM / tileM, 0.44, 0],
      [half + plinth * s, g + 0.9, 0.9 / tileM, 0.62, 0],
      [half + batter * 0.45 * s, bTop, (bTop - g) / tileM, 0.85, 0],
      [half * s, top, (top - g) / tileM, 1.0, 0],
      [half * s, top + parapetHeightM, (top + parapetHeightM - g) / tileM, 1.0, 0],
      [(half - parapetW) * s, top + parapetHeightM, (top + parapetHeightM + parapetW - g) / tileM, 0.94, 0],
      [(half - parapetW) * s, top, (top - g + parapetW * 2) / tileM, 0.78, 0],
      [-half * s, top, (top - g + st.thicknessM) / tileM, 0.8, 0],
      [-half * s, g - skirtDepthM, -skirtDepthM / tileM, 0.5, 0],
    ];
  };

  const pCount = 9;
  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i += 1) {
    const a = stations[i];
    const b = stations[(i + 1) % n];
    const midS = (a.s + (i === n - 1 && closed ? accS : b.s)) * 0.5;
    if (isInGateSpan(midS, -0.4)) continue; // Leave physical pass-through gate opening!

    const profA = profileVerts(a);
    const profB = profileVerts(b);
    const uA = a.s / tileM;
    const uB = (i === n - 1 && closed ? accS : b.s) / tileM;
    const base = positions.length / 3;

    for (let k = 0; k < pCount; k += 1) {
      const [offA, yA, vA, aoA] = profA[k];
      positions.push(a.x + a.nx * offA, yA, a.z + a.nz * offA);
      uvs.push(uA, vA);
      colors.push(aoA, aoA, aoA);
    }
    for (let k = 0; k < pCount; k += 1) {
      const [offB, yB, vB, aoB] = profB[k];
      positions.push(b.x + b.nx * offB, yB, b.z + b.nz * offB);
      uvs.push(uB, vB);
      colors.push(aoB, aoB, aoB);
    }
    for (let k = 0; k < pCount - 1; k += 1) {
      const i0 = base + k;
      const i1 = base + k + 1;
      const i2 = base + pCount + k;
      const i3 = base + pCount + k + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  if (positions.length > 0) {
    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    wallGeo.setIndex(indices);
    wallGeo.computeVertexNormals();
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
  }

  // Secondary non-vertex-color masonry material for batched towers/gatehouses/buttresses/merlons
  const accentMat = createMasonryMaterial(masonry, quality, {
    vertexColors: false,
    tintHex: tintHex ?? '#f2ede4',
  });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mTimber = new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.88 });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#5c4630', roughness: 0.45, metalness: 0.65 });
  const batcher = new StaticBoxBatcher();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();

  // 5. Real Gatehouses with twin flanking towers, lintel, bridge, timber doors & crossbars
  for (let gi = 0; gi < resolvedGates.length; gi += 1) {
    const rg = resolvedGates[gi];
    const gIn = gates[gi];
    const openW = gIn.openingWidthM ?? 6.2;
    const openH = gIn.openingHeightM ?? Math.min(5.2, wallHeightM * 0.56);
    const towW = gIn.towerWidthM ?? 5.6;
    const towH = gIn.towerHeightM ?? wallHeightM + 4.4;
    const towDepth = thicknessM + 5.4;
    const baseBot = rg.y - skirtDepthM;
    const totalTowH = Math.max(12, rg.y + towH - baseBot);

    const tx = Math.cos(rg.tangentAngle);
    const tz = -Math.sin(rg.tangentAngle);
    for (const side of [-1, 1]) {
      const ox = rg.x + tx * side * (openW * 0.5 + towW * 0.5) + rg.normalX * 1.4;
      const oz = rg.z + tz * side * (openW * 0.5 + towW * 0.5) + rg.normalZ * 1.4;
      batcher.add(
        group,
        createWorldScaledBoxGeometry(towW, totalTowH, towDepth, tileM),
        ox,
        baseBot + totalTowH * 0.5,
        oz,
        accentMat,
        rg.tangentAngle,
      );
      // Coping rim atop gate tower
      batcher.add(
        group,
        createWorldScaledBoxGeometry(towW + 0.7, 0.9, towDepth + 0.7, 4),
        ox,
        rg.y + towH + 0.45,
        oz,
        accentMat,
        rg.tangentAngle,
      );
    }
    // Overhead bridge + stone lintel above open passage
    const bridgeH = Math.max(3.2, wallHeightM + parapetHeightM - openH);
    batcher.add(
      group,
      createWorldScaledBoxGeometry(openW + 1.2, bridgeH, thicknessM + 1.4, tileM),
      rg.x,
      rg.y + openH + bridgeH * 0.5,
      rg.z,
      accentMat,
      rg.tangentAngle,
    );
    batcher.add(
      group,
      createWorldScaledBoxGeometry(openW + 1.8, 0.95, thicknessM + 2.2, 4),
      rg.x,
      rg.y + openH + 0.1,
      rg.z,
      mTimber,
      rg.tangentAngle,
    );
    // Dark recessed interior passage shadow (does NOT seal the outer wall face!)
    batcher.add(
      group,
      createWorldScaledBoxGeometry(openW - 0.3, openH - 0.1, thicknessM * 0.65, 4),
      rg.x,
      rg.y + openH * 0.5,
      rg.z,
      mDark,
      rg.tangentAngle,
    );
    // Grounded threshold approach slab
    batcher.add(
      group,
      createWorldScaledBoxGeometry(openW + 2.4, 2.2, thicknessM + 6.5, 4),
      rg.x + rg.normalX * 1.4,
      rg.y - 0.95,
      rg.z + rg.normalZ * 1.4,
      accentMat,
      rg.tangentAngle,
    );
    // Slightly ajar heavy timber doors + bronze crossbar bolt (Neh 3!)
    if (gIn.timberDoors !== false) {
      const leafW = openW * 0.44;
      for (const side of [-1, 1]) {
        const dx = rg.x + tx * side * (openW * 0.44) + rg.normalX * (thicknessM * 0.45 + 0.4);
        const dz = rg.z + tz * side * (openW * 0.44) + rg.normalZ * (thicknessM * 0.45 + 0.4);
        batcher.add(
          group,
          createWorldScaledBoxGeometry(leafW, openH - 0.5, 0.42, 3),
          dx,
          rg.y + (openH - 0.5) * 0.5,
          dz,
          mTimber,
          rg.tangentAngle + side * 0.38,
        );
      }
      // Horizontal crossbar bolt across lintel
      batcher.add(
        group,
        createWorldScaledBoxGeometry(openW + 1.0, 0.35, 0.35, 2),
        rg.x + rg.normalX * (thicknessM * 0.45 + 0.7),
        rg.y + openH * 0.55,
        rg.z + rg.normalZ * (thicknessM * 0.45 + 0.7),
        mBronze,
        rg.tangentAngle,
      );
    }
  }

  // 6. Instanced Crenellations / Merlons / Lachish Shields (1 draw call!)
  if (crenellations && crenellations.style !== 'parapet') {
    const spacing = crenellations.spacingM ?? 4.2;
    const mats: THREE.Matrix4[] = [];
    let nextS = 2;
    for (let i = 0; i < n; i += 1) {
      const st = stations[i];
      if (st.s < nextS) continue;
      nextS = st.s + spacing;
      if (isInGateSpan(st.s, 4.5)) continue;
      if (crenellations.style === 'jagged-repair' && rng() < 0.28) continue;
      const half = st.thicknessM * 0.5;
      const mx = st.x + st.nx * (half - 0.55);
      const mz = st.z + st.nz * (half - 0.55);
      const mh =
        crenellations.style === 'lachish-shield'
          ? 1.95
          : crenellations.style === 'jagged-repair'
            ? 0.9 + rng() * 0.95
            : 1.45;
      const mw = crenellations.style === 'lachish-shield' ? 2.5 : 1.75;
      dummy.position.set(mx, st.topY + parapetHeightM + mh * 0.45, mz);
      dummy.rotation.set(0, -Math.atan2(st.tz, st.tx), 0);
      dummy.scale.set(mw, mh, 1.05);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    if (mats.length > 0) {
      const im = new THREE.InstancedMesh(unitBox, accentMat, mats.length);
      mats.forEach((m, idx) => im.setMatrixAt(idx, m));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      group.add(im);
    }
  }

  // 7. Instanced Watchtowers & Buttresses (each 1 draw call!)
  if (towerEveryM > 0) {
    const tMats: THREE.Matrix4[] = [];
    let nextT = towerEveryM * 0.65;
    for (let i = 0; i < n; i += 1) {
      const st = stations[i];
      if (st.s < nextT) continue;
      nextT = st.s + towerEveryM;
      if (isInGateSpan(st.s, 14)) continue;
      const tw = 8.4;
      const td = st.thicknessM + 5.0;
      const topH = st.topY + 4.2;
      const botH = st.groundY - skirtDepthM;
      const th = topH - botH;
      const tx = st.x + st.nx * 1.6;
      const tz = st.z + st.nz * 1.6;
      dummy.position.set(tx, botH + th * 0.5, tz);
      dummy.rotation.set(0, -Math.atan2(st.tz, st.tx), 0);
      dummy.scale.set(tw, th, td);
      dummy.updateMatrix();
      tMats.push(dummy.matrix.clone());
    }
    if (tMats.length > 0) {
      const im = new THREE.InstancedMesh(unitBox, accentMat, tMats.length);
      tMats.forEach((m, idx) => im.setMatrixAt(idx, m));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      group.add(im);
    }
  }

  if (buttressEveryM > 0) {
    const bMats: THREE.Matrix4[] = [];
    let nextB = buttressEveryM * 0.5;
    for (let i = 0; i < n; i += 1) {
      const st = stations[i];
      if (st.s < nextB) continue;
      nextB = st.s + buttressEveryM;
      if (isInGateSpan(st.s, 8)) continue;
      const bh = st.topY - (st.groundY - skirtDepthM * 0.6);
      const bx = st.x + st.nx * (st.thicknessM * 0.5 + 0.9);
      const bz = st.z + st.nz * (st.thicknessM * 0.5 + 0.9);
      dummy.position.set(bx, st.groundY - skirtDepthM * 0.6 + bh * 0.5, bz);
      dummy.rotation.set(0, -Math.atan2(st.tz, st.tx), 0);
      dummy.scale.set(2.2, bh, 2.2);
      dummy.updateMatrix();
      bMats.push(dummy.matrix.clone());
    }
    if (bMats.length > 0) {
      const im = new THREE.InstancedMesh(unitBox, accentMat, bMats.length);
      bMats.forEach((m, idx) => im.setMatrixAt(idx, m));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      group.add(im);
    }
  }

  // 8. Optional outer wall-foot rubble/scree apron (1 InstancedMesh draw call!)
  if (rubbleSkirt) {
    const anchors: Array<[number, number]> = [];
    const stride = quality === 'cinematic' ? 3 : 5;
    for (let i = 0; i < n; i += stride) {
      const st = stations[i];
      if (isInGateSpan(st.s, 5)) continue;
      const dist = st.thicknessM * 0.5 + 2.4 + rng() * 3.0;
      anchors.push([st.x + st.nx * dist, st.z + st.nz * dist]);
    }
    if (anchors.length > 0) {
      group.add(createRubbleSkirtInstanced(anchors, getH, accentMat, seed + 77, [0.85, 2.1]));
    }
  }

  // 9. Optional 52-day repair timber scaffolding & leaning ladders (batched into 1 draw call!)
  if (scaffolding?.enabled) {
    const targetCount = scaffolding.count ?? 10;
    const step = Math.max(1, Math.floor(n / targetCount));
    let built = 0;
    for (let i = 2; i < n - 2 && built < targetCount; i += step) {
      const st = stations[i];
      if (isInGateSpan(st.s, 8)) continue;
      const ang = -Math.atan2(st.tz, st.tx);
      const sx = st.x + st.nx * (st.thicknessM * 0.5 + 1.45);
      const sz = st.z + st.nz * (st.thicknessM * 0.5 + 1.45);
      const poleH = Math.max(6.5, st.topY - st.groundY + 1.6);
      // Two vertical scaffold poles
      for (const side of [-2.4, 2.4]) {
        batcher.add(
          group,
          createWorldScaledBoxGeometry(0.28, poleH, 0.28, 2),
          sx + st.tx * side,
          st.groundY + poleH * 0.5 - 0.5,
          sz + st.tz * side,
          mTimber,
          ang,
        );
      }
      // Two horizontal plank decks
      for (const hFrac of [0.42, 0.78]) {
        batcher.add(
          group,
          createWorldScaledBoxGeometry(5.8, 0.22, 1.35, 3),
          sx - st.nx * 0.25,
          st.groundY + poleH * hFrac,
          sz - st.nz * 0.25,
          mTimber,
          ang,
        );
      }
      // Leaning ladder rails
      batcher.add(
        group,
        createWorldScaledBoxGeometry(0.18, poleH * 0.88, 0.18, 2),
        sx + st.nx * 0.9 - st.tx * 0.4,
        st.groundY + poleH * 0.42,
        sz + st.nz * 0.9 - st.tz * 0.4,
        mTimber,
        ang,
      );
      batcher.add(
        group,
        createWorldScaledBoxGeometry(0.18, poleH * 0.88, 0.18, 2),
        sx + st.nx * 0.9 + st.tx * 0.4,
        st.groundY + poleH * 0.42,
        sz + st.nz * 0.9 + st.tz * 0.4,
        mTimber,
        ang,
      );
      built += 1;
    }
  }

  // 10. Optional [고증 보기] certainty crest ribbon (emerald / amber / violet)
  if (showCertainty) {
    const cMat = new THREE.MeshBasicMaterial({
      color: CERTAINTY_COLORS[certainty],
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rPos: number[] = [];
    const rIdx: number[] = [];
    for (let i = 0; i < segCount; i += 1) {
      const a = stations[i];
      const b = stations[(i + 1) % n];
      const yA = a.topY + parapetHeightM + 1.85;
      const yB = b.topY + parapetHeightM + 1.85;
      const w = 1.65;
      const base = rPos.length / 3;
      rPos.push(
        a.x - a.nx * w, yA, a.z - a.nz * w,
        a.x + a.nx * w, yA, a.z + a.nz * w,
        b.x - b.nx * w, yB, b.z - b.nz * w,
        b.x + b.nx * w, yB, b.z + b.nz * w,
      );
      rIdx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setIndex(rIdx);
    const ribbon = new THREE.Mesh(rGeo, cMat);
    group.add(ribbon);
  }

  batcher.flush();

  return {
    group,
    samples: stations.map((st) => ({
      x: st.x,
      z: st.z,
      s: st.s,
      groundY: st.groundY,
      topY: st.topY,
      thicknessM: st.thicknessM,
    })),
    resolvedGates,
  };
}

/**
 * Helper to place a subtle translucent certainty marker ring around a landmark when [고증 보기] is ON.
 */
export function addCertaintyBeacon(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  level: CertaintyLevel,
): void {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(1, radius - 2.2), radius, 32),
    new THREE.MeshBasicMaterial({
      color: CERTAINTY_COLORS[level],
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y + 0.85, z);
  group.add(ring);
}
