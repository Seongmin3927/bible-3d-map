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
  wallMesh: THREE.Mesh | null;
  samples: FortificationSample[];
  resolvedGates: ResolvedFortificationGate[];
  maxStationGapM: number;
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

/** Pure ray-casting point-in-polygon check (works for closed or implicit-closed rings). */
export function isPointInsidePolygon(
  x: number,
  z: number,
  poly: ReadonlyArray<[number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Pure shortest Euclidean distance from point `(x, z)` to any segment of `path`. */
export function minDistToPolyline(
  x: number,
  z: number,
  path: ReadonlyArray<[number, number]>,
): number {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-8) continue;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / lenSq));
    const d = Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
    if (d < best) best = d;
  }
  return best;
}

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

function sampleAtArcLength(
  path: ReadonlyArray<[number, number]>,
  targetS: number,
): { x: number; z: number; tx: number; tz: number } {
  let acc = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 1e-4) continue;
    if (targetS <= acc + len || i === path.length - 2) {
      const t = Math.max(0, Math.min(1, (targetS - acc) / len));
      return {
        x: x0 + (x1 - x0) * t,
        z: z0 + (z1 - z0) * t,
        tx: (x1 - x0) / len,
        tz: (z1 - z0) / len,
      };
    }
    acc += len;
  }
  const last = path[path.length - 1];
  return { x: last[0], z: last[1], tx: 1, tz: 0 };
}

/**
 * Shared terrain-following architectural sweep fortification builder (M27.5 Game-QA Edition).
 *  - ZERO stretched 0-1 UVs: watchtowers, buttresses, merlons, and gatehouses ALL use
 *    `createWorldScaledBoxGeometry(..., tileM)` merged via `StaticBoxBatcher` (1 draw call!).
 *  - Watchtowers feature projecting stone cornice rims + crenelated corner caps.
 *  - Muted earthy stone rubble skirts blended smoothly into the wall foot.
 *  - Exact `[s0, s1]` pass-through gate openings with thin dark jamb/soffit liners.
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
    return { group, wallMesh: null, samples: [], resolvedGates: [], maxStationGapM: 0 };
  }

  const endGap = Math.hypot(
    path[0][0] - path[path.length - 1][0],
    path[0][1] - path[path.length - 1][1],
  );
  if (config.closed === true && endGap > 5.0) {
    throw new Error(
      `buildFortification: closed=true requires matching endpoints, but gap is ${endGap.toFixed(1)}m`,
    );
  }
  const closed = config.closed ?? endGap < 1.0;

  const rng = mulberry32(seed);

  let totalLen = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    totalLen += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
  }

  const gateArcSpans: Array<[number, number]> = [];
  const rawGateProjs = gates.map((gate) => {
    const proj = projectToPolyline(path, gate.nearX, gate.nearZ);
    const openW = gate.openingWidthM ?? 6.2;
    const s0 = Math.max(0.2, proj.s - openW * 0.5);
    const s1 = Math.min(totalLen - 0.2, proj.s + openW * 0.5);
    gateArcSpans.push([s0, s1]);
    return { gate, proj, s0, s1, openW };
  });

  const sValues: number[] = [];
  let accS = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen < 1e-4) continue;
    const steps = Math.max(1, Math.ceil(segLen / sampleStepM));
    for (let k = 0; k < steps; k += 1) {
      sValues.push(accS + (segLen * k) / steps);
    }
    accS += segLen;
  }
  if (!closed) sValues.push(totalLen);
  for (const [s0, s1] of gateArcSpans) {
    sValues.push(s0, s1);
  }
  sValues.sort((a, b) => a - b);

  const uniqueS: number[] = [];
  for (const sv of sValues) {
    if (uniqueS.length === 0 || sv - uniqueS[uniqueS.length - 1] > 0.05) {
      uniqueS.push(sv);
    }
  }

  const getEffThickness = (x: number, z: number) => {
    let eff = thicknessM;
    for (const ov of thicknessOverrides) {
      if (Math.hypot(x - ov.x, z - ov.z) <= ov.radiusM) {
        eff = Math.max(eff, ov.thicknessM);
      }
    }
    return eff;
  };

  const stations: Station[] = uniqueS.map((sv) => {
    const pt = sampleAtArcLength(path, sv);
    return {
      x: pt.x,
      z: pt.z,
      s: sv,
      groundY: getH(pt.x, pt.z),
      topY: 0,
      thicknessM: getEffThickness(pt.x, pt.z),
      tx: pt.tx,
      tz: pt.tz,
      nx: 0,
      nz: 0,
      miterScale: 1,
    };
  });

  const n = stations.length;
  let signedArea = 0;
  for (let i = 0; i < n; i += 1) {
    const a = stations[i];
    const b = stations[(i + 1) % n];
    signedArea += a.x * b.z - b.x * a.z;
  }
  const outSign = closed ? (signedArea >= 0 ? -1 : 1) : 1;

  let maxStationGapM = 0;
  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i += 1) {
    const a = stations[i];
    const b = stations[(i + 1) % n];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d > maxStationGapM) maxStationGapM = d;
  }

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

  const isInGateSpan = (s: number, pad = 0) =>
    gateArcSpans.some(([s0, s1]) => s >= s0 - pad && s <= s1 + pad);

  const resolvedGates: ResolvedFortificationGate[] = rawGateProjs.map(({ gate, proj, s0, s1 }) => {
    const gy = getH(proj.x, proj.z);
    const nx = -proj.tz * outSign;
    const nz = proj.tx * outSign;
    const hasExactEdge =
      stations.some((st) => Math.abs(st.s - s0) < 0.08) &&
      stations.some((st) => Math.abs(st.s - s1) < 0.08);
    return {
      id: gate.id,
      labelKo: gate.labelKo,
      x: proj.x,
      y: gy,
      z: proj.z,
      s: proj.s,
      tangentAngle: -Math.atan2(proj.tz, proj.tx),
      normalX: nx,
      normalZ: nz,
      distToWallM: proj.dist,
      hasOpening: hasExactEdge,
      certainty: gate.certainty ?? certainty,
    };
  });

  // Share ONE baked PBR texture set between wallMat (vertexColors:true) & accentMat (vertexColors:false)!
  const wallMat = createMasonryMaterial(masonry, quality, {
    vertexColors: true,
    tintHex,
  });
  wallMat.side = THREE.DoubleSide;
  const accentMat = new THREE.MeshStandardMaterial({
    color: wallMat.color.clone(),
    roughness: wallMat.roughness,
    metalness: wallMat.metalness,
    ...(wallMat.map ? { map: wallMat.map } : {}),
    ...(wallMat.normalMap ? { normalMap: wallMat.normalMap, normalScale: wallMat.normalScale.clone() } : {}),
    ...(wallMat.roughnessMap ? { roughnessMap: wallMat.roughnessMap } : {}),
  });

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const profileVerts = (st: Station): Array<[number, number, number, number]> => {
    const half = st.thicknessM * 0.5;
    const batter = Math.max(0.5, wallHeightM * batterRatio * 0.35);
    const plinth = batter + 0.55;
    const parapetW = Math.min(1.05, half * 0.45);
    const g = st.groundY;
    const top = st.topY;
    const bTop = g + Math.min(2.8, (top - g) * 0.35);
    const s = st.miterScale;
    return [
      [(half + plinth) * s, g - skirtDepthM, -skirtDepthM / tileM, 0.44],
      [(half + plinth) * s, g + 0.9, 0.9 / tileM, 0.62],
      [(half + batter * 0.45) * s, bTop, (bTop - g) / tileM, 0.85],
      [half * s, top, (top - g) / tileM, 1.0],
      [half * s, top + parapetHeightM, (top + parapetHeightM - g) / tileM, 1.0],
      [(half - parapetW) * s, top + parapetHeightM, (top + parapetHeightM + parapetW - g) / tileM, 0.94],
      [(half - parapetW) * s, top, (top - g + parapetW * 2) / tileM, 0.78],
      [-half * s, top, (top - g + st.thicknessM) / tileM, 0.8],
      [-half * s, g - skirtDepthM, -skirtDepthM / tileM, 0.5],
    ];
  };

  const pCount = 9;
  for (let i = 0; i < segCount; i += 1) {
    const a = stations[i];
    const b = stations[(i + 1) % n];
    const sA = a.s;
    const sB = i === n - 1 && closed ? totalLen : b.s;
    const midS = (sA + sB) * 0.5;
    if (gateArcSpans.some(([s0, s1]) => midS > s0 + 0.02 && midS < s1 - 0.02)) {
      continue;
    }

    const profA = profileVerts(a);
    const profB = profileVerts(b);
    const uA = sA / tileM;
    const uB = sB / tileM;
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

  if (!closed && n >= 2) {
    for (const endIdx of [0, n - 1]) {
      const st = stations[endIdx];
      const half = st.thicknessM * 0.5;
      const bot = st.groundY - skirtDepthM;
      const top = st.topY + parapetHeightM;
      const base = positions.length / 3;
      positions.push(
        st.x - st.nx * half, bot, st.z - st.nz * half,
        st.x + st.nx * half, bot, st.z + st.nz * half,
        st.x + st.nx * half, top, st.z + st.nz * half,
        st.x - st.nx * half, top, st.z - st.nz * half,
      );
      uvs.push(0, 0, st.thicknessM / tileM, 0, st.thicknessM / tileM, (top - bot) / tileM, 0, (top - bot) / tileM);
      colors.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  let wallMesh: THREE.Mesh | null = null;
  if (positions.length > 0) {
    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    wallGeo.setIndex(indices);
    wallGeo.computeVertexNormals();
    wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
  }

  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mTimber = new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.88 });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#5c4630', roughness: 0.45, metalness: 0.65 });
  const mRubble = new THREE.MeshStandardMaterial({ color: '#82725b', roughness: 0.96, metalness: 0 });
  const batcher = new StaticBoxBatcher();

  // 5. Real PASS-THROUGH Gatehouses (world-scaled UVs + thin dark jamb/soffit liners!)
  for (let gi = 0; gi < resolvedGates.length; gi += 1) {
    const rg = resolvedGates[gi];
    const gIn = gates[gi];
    const openW = gIn.openingWidthM ?? 6.2;
    const openH = gIn.openingHeightM ?? Math.min(5.2, wallHeightM * 0.56);
    const towW = gIn.towerWidthM ?? 5.6;
    const towH = gIn.towerHeightM ?? wallHeightM + 4.4;
    const towDepth = thicknessM + 5.4;

    const tx = Math.cos(rg.tangentAngle);
    const tz = -Math.sin(rg.tangentAngle);
    for (const side of [-1, 1]) {
      const ox = rg.x + tx * side * (openW * 0.5 + towW * 0.5) + rg.normalX * 1.4;
      const oz = rg.z + tz * side * (openW * 0.5 + towW * 0.5) + rg.normalZ * 1.4;
      const tGround = Math.min(rg.y, getH(ox, oz));
      const baseBot = tGround - skirtDepthM;
      const totalTowH = Math.max(12, rg.y + towH - baseBot);
      batcher.add(
        group,
        createWorldScaledBoxGeometry(towW, totalTowH, towDepth, tileM),
        ox,
        baseBot + totalTowH * 0.5,
        oz,
        accentMat,
        rg.tangentAngle,
      );
      batcher.add(
        group,
        createWorldScaledBoxGeometry(towW + 0.85, 0.9, towDepth + 0.85, tileM),
        ox,
        rg.y + towH + 0.45,
        oz,
        accentMat,
        rg.tangentAngle,
      );
      batcher.add(
        group,
        createWorldScaledBoxGeometry(0.28, openH, thicknessM + 0.4, 3),
        rg.x + tx * side * (openW * 0.5 - 0.14),
        rg.y + openH * 0.5,
        rg.z + tz * side * (openW * 0.5 - 0.14),
        mDark,
        rg.tangentAngle,
      );
    }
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
    batcher.add(
      group,
      createWorldScaledBoxGeometry(openW, 0.25, thicknessM + 0.4, 3),
      rg.x,
      rg.y + openH - 0.35,
      rg.z,
      mDark,
      rg.tangentAngle,
    );
    const thD = thicknessM + 6.5;
    const thW = openW + 2.4;
    const thMinY = Math.min(
      rg.y,
      getH(rg.x + rg.normalX * (thD * 0.5), rg.z + rg.normalZ * (thD * 0.5)),
      getH(rg.x - rg.normalX * (thD * 0.5), rg.z - rg.normalZ * (thD * 0.5)),
    );
    const thH = Math.max(2.6, rg.y + 0.2 - (thMinY - 1.8));
    batcher.add(
      group,
      createWorldScaledBoxGeometry(thW, thH, thD, tileM),
      rg.x + rg.normalX * 1.4,
      rg.y + 0.15 - thH * 0.5,
      rg.z + rg.normalZ * 1.4,
      accentMat,
      rg.tangentAngle,
    );
    if (gIn.timberDoors !== false) {
      const leafW = openW * 0.44;
      const leafH = openH - 0.5;
      // Hinge each timber door leaf cleanly at its jamb pivot, swung INWARD (0.78 rad) so the doorway stays genuinely open!
      for (const side of [-1, 1]) {
        const jx = rg.x + tx * side * (openW * 0.5 - 0.28) - rg.normalX * (thicknessM * 0.36);
        const jz = rg.z + tz * side * (openW * 0.5 - 0.28) - rg.normalZ * (thicknessM * 0.36);
        const doorYaw = rg.tangentAngle - side * 0.78;
        const dcx = Math.cos(doorYaw);
        const dcz = -Math.sin(doorYaw);
        const cx = jx - dcx * side * (leafW * 0.5);
        const cz = jz - dcz * side * (leafW * 0.5);
        batcher.add(
          group,
          createWorldScaledBoxGeometry(leafW, leafH, 0.38, 3),
          cx,
          rg.y + leafH * 0.5,
          cz,
          mTimber,
          doorYaw,
        );
        // Subtle bronze boss strip mounted flush on each door leaf (never blocking the passage!)
        batcher.add(
          group,
          createWorldScaledBoxGeometry(leafW * 0.86, 0.22, 0.44, 2),
          cx,
          rg.y + leafH * 0.68,
          cz,
          mBronze,
          doorYaw,
        );
      }
    }
  }

  // 6. World-scaled Crenellations / Merlons / Lachish Shields (ZERO UV stretching, 1 batched DC!)
  if (crenellations && crenellations.style !== 'parapet') {
    const spacing = crenellations.spacingM ?? 4.2;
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
      batcher.add(
        group,
        createWorldScaledBoxGeometry(mw, mh, 1.05, tileM),
        mx,
        st.topY + parapetHeightM + mh * 0.45,
        mz,
        accentMat,
        -Math.atan2(st.tz, st.tx),
        true,
        true,
      );
    }
  }

  // 7. World-scaled Watchtowers w/ projecting cornice bands & merlon crowns (ZERO UV stretching!)
  if (towerEveryM > 0) {
    let nextT = towerEveryM * 0.65;
    for (let i = 0; i < n; i += 1) {
      const st = stations[i];
      if (st.s < nextT) continue;
      nextT = st.s + towerEveryM;
      if (isInGateSpan(st.s, 14)) continue;
      const tw = 8.4;
      const td = st.thicknessM + 5.0;
      const tx = st.x + st.nx * 1.6;
      const tz = st.z + st.nz * 1.6;
      const topH = st.topY + 4.4;
      const botH = Math.min(st.groundY, getH(tx, tz)) - skirtDepthM;
      const th = topH - botH;
      const ang = -Math.atan2(st.tz, st.tx);
      // Main shaft (world-scaled UVs!)
      batcher.add(
        group,
        createWorldScaledBoxGeometry(tw, th, td, tileM),
        tx,
        botH + th * 0.5,
        tz,
        accentMat,
        ang,
      );
      // Projecting upper cornice band
      batcher.add(
        group,
        createWorldScaledBoxGeometry(tw + 0.9, 0.9, td + 0.9, tileM),
        tx,
        topH + 0.2,
        tz,
        accentMat,
        ang,
      );
      // Corner merlon crown caps
      const cx = Math.cos(ang);
      const cz = -Math.sin(ang);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          batcher.add(
            group,
            createWorldScaledBoxGeometry(1.5, 1.35, 1.5, tileM),
            tx + cx * sx * (tw * 0.5 - 0.5) + st.nx * sz * (td * 0.5 - 0.5),
            topH + 1.3,
            tz + cz * sx * (tw * 0.5 - 0.5) + st.nz * sz * (td * 0.5 - 0.5),
            accentMat,
            ang,
          );
        }
      }
    }
  }

  // World-scaled Buttresses (merged right into accentMat batch!)
  if (buttressEveryM > 0) {
    let nextB = buttressEveryM * 0.5;
    for (let i = 0; i < n; i += 1) {
      const st = stations[i];
      if (st.s < nextB) continue;
      nextB = st.s + buttressEveryM;
      if (isInGateSpan(st.s, 8)) continue;
      const bx = st.x + st.nx * (st.thicknessM * 0.5 + 0.9);
      const bz = st.z + st.nz * (st.thicknessM * 0.5 + 0.9);
      const botH = Math.min(st.groundY, getH(bx, bz)) - skirtDepthM * 0.6;
      const bh = st.topY - botH;
      batcher.add(
        group,
        createWorldScaledBoxGeometry(2.2, bh, 2.2, tileM),
        bx,
        botH + bh * 0.5,
        bz,
        accentMat,
        -Math.atan2(st.tz, st.tx),
      );
    }
  }

  // 8. Muted earthy wall-foot rubble/scree apron (sunk slightly so zero pebbles float!)
  if (rubbleSkirt) {
    const anchors: Array<[number, number]> = [];
    const stride = quality === 'cinematic' ? 3 : 5;
    for (let i = 0; i < n; i += stride) {
      const st = stations[i];
      if (isInGateSpan(st.s, 5)) continue;
      const dist = st.thicknessM * 0.5 + 0.6 + rng() * 1.1;
      anchors.push([st.x + st.nx * dist, st.z + st.nz * dist]);
    }
    if (anchors.length > 0) {
      const rubbleIm = createRubbleSkirtInstanced(anchors, (rx, rz) => getH(rx, rz) - 0.45, mRubble, seed + 77, [0.7, 1.45]);
      group.add(rubbleIm);
    }
  }

  // 9. Grouped timber repair scaffolding at 4 legible camera-facing eastern & southern repair sites!
  if (scaffolding?.enabled) {
    const mTimberWarm = new THREE.MeshStandardMaterial({ color: '#8a562c', roughness: 0.88, metalness: 0.02 });
    const mStoneStack = new THREE.MeshStandardMaterial({ color: '#d4c8b0', roughness: 0.92 });
    const preferred = [];
    for (let i = 2; i < n - 2; i += 1) {
      const st = stations[i];
      if ((st.x > 15 || st.z > 480) && !isInGateSpan(st.s, 10)) preferred.push(i);
    }
    const pool = preferred.length >= 4 ? preferred : Array.from({ length: Math.max(0, n - 8) }, (_, k) => k + 4);
    const siteCount = Math.min(6, Math.max(3, Math.round((scaffolding.count ?? 12) / 3)));
    const siteCenters: number[] = [];
    for (let sIdx = 0; sIdx < siteCount; sIdx += 1) {
      const pIdx = Math.floor(((sIdx + 0.5) / siteCount) * pool.length);
      siteCenters.push(pool[Math.min(pool.length - 1, pIdx)]);
    }
    for (const centerI of siteCenters) {
      for (const bayOff of [-1, 0, 1, 2]) {
        const i = centerI + bayOff;
        if (i < 1 || i >= n - 1) continue;
        const st = stations[i];
        if (isInGateSpan(st.s, 7)) continue;
        const ang = -Math.atan2(st.tz, st.tx);
        const sx = st.x + st.nx * (st.thicknessM * 0.5 + 1.85);
        const sz = st.z + st.nz * (st.thicknessM * 0.5 + 1.85);
        const topTarget = st.topY + 2.4;
        for (const side of [-2.4, 2.4]) {
          const px = sx + st.tx * side;
          const pz = sz + st.tz * side;
          const pg = getH(px, pz) - 1.2;
          const poleH = Math.max(7.2, topTarget - pg);
          batcher.add(group, createWorldScaledBoxGeometry(0.46, poleH, 0.46, 2), px, pg + poleH * 0.5, pz, mTimberWarm, ang);
        }
        const deckBase = getH(sx, sz);
        const deckSpan = Math.max(5.5, topTarget - deckBase);
        for (const hFrac of [0.36, 0.70, 0.96]) {
          batcher.add(
            group,
            createWorldScaledBoxGeometry(6.4, 0.36, 1.85, 3),
            sx - st.nx * 0.25,
            deckBase + deckSpan * hFrac,
            sz - st.nz * 0.25,
            mTimberWarm,
            ang,
          );
        }
        const braceGeo = createWorldScaledBoxGeometry(5.8, 0.26, 0.26, 2);
        braceGeo.rotateZ(bayOff % 2 === 0 ? 0.56 : -0.56);
        batcher.add(
          group,
          braceGeo,
          sx + st.nx * 0.65,
          deckBase + deckSpan * 0.56,
          sz + st.nz * 0.65,
          mTimberWarm,
          ang,
        );
        if (bayOff === 0) {
          for (const lOff of [-0.45, 0.45]) {
            const lx = sx + st.nx * 1.15 + st.tx * lOff;
            const lz = sz + st.nz * 1.15 + st.tz * lOff;
            const lg = getH(lx, lz) - 1.0;
            const lH = Math.max(6.2, topTarget - 0.4 - lg);
            batcher.add(group, createWorldScaledBoxGeometry(0.3, lH, 0.3, 2), lx, lg + lH * 0.5, lz, mTimberWarm, ang);
          }
          // Pale dressed repair-stone stack at foot of each scaffolding site
          const rx = sx + st.nx * 2.4;
          const rz = sz + st.nz * 2.4;
          const ry = getH(rx, rz);
          batcher.add(group, createWorldScaledBoxGeometry(3.2, 1.35, 1.8, 2), rx, ry + 0.45, rz, mStoneStack, ang);
        }
      }
    }
  }

  // 10. Optional [고증 보기] certainty crest ribbon (per-span color support!)
  if (showCertainty) {
    const rPos: number[] = [];
    const rCol: number[] = [];
    const rIdx: number[] = [];
    const baseCol = new THREE.Color(CERTAINTY_COLORS[certainty]);
    const certCol = new THREE.Color(CERTAINTY_COLORS.certain);
    for (let i = 0; i < segCount; i += 1) {
      const a = stations[i];
      const b = stations[(i + 1) % n];
      const yA = a.topY + parapetHeightM + 1.85;
      const yB = b.topY + parapetHeightM + 1.85;
      const w = 1.65;
      const isThickOverride = a.thicknessM > thicknessM + 1.0;
      const col = isThickOverride ? certCol : baseCol;
      const base = rPos.length / 3;
      rPos.push(
        a.x - a.nx * w, yA, a.z - a.nz * w,
        a.x + a.nx * w, yA, a.z + a.nz * w,
        b.x - b.nx * w, yB, b.z - b.nz * w,
        b.x + b.nx * w, yB, b.z + b.nz * w,
      );
      for (let v = 0; v < 4; v += 1) rCol.push(col.r, col.g, col.b);
      rIdx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('color', new THREE.Float32BufferAttribute(rCol, 3));
    rGeo.setIndex(rIdx);
    group.add(
      new THREE.Mesh(
        rGeo,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
  }

  batcher.flush();

  return {
    group,
    wallMesh,
    samples: stations.map((st) => ({
      x: st.x,
      z: st.z,
      s: st.s,
      groundY: st.groundY,
      topY: st.topY,
      thicknessM: st.thicknessM,
    })),
    resolvedGates,
    maxStationGapM,
  };
}

/**
 * Terrain-draped certainty ring outline.
 */
export function addCertaintyBeacon(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  level: CertaintyLevel,
  getH?: (px: number, pz: number) => number,
): void {
  const segs = 36;
  const w = Math.max(1.8, radius * 0.055);
  const rIn = Math.max(1, radius - w);
  const rOut = radius;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x0 = x + ca * rIn;
    const z0 = z + sa * rIn;
    const x1 = x + ca * rOut;
    const z1 = z + sa * rOut;
    const y0 = (getH ? getH(x0, z0) : y) + 1.2;
    const y1 = (getH ? getH(x1, z1) : y) + 1.2;
    pos.push(x0, y0, z0, x1, y1, z1);
    if (i < segs) {
      const b = i * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  group.add(
    new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: CERTAINTY_COLORS[level],
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
}
