import * as THREE from 'three';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from './sharedGeometry';

function hash2(ix: number, iz: number): number {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let o = 0; o < octaves; o += 1) {
    const px = x * freq;
    const pz = z * freq;
    const ix = Math.floor(px);
    const iz = Math.floor(pz);
    const fx = px - ix;
    const fz = pz - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz);
    const b = hash2(ix + 1, iz);
    const c = hash2(ix, iz + 1);
    const d = hash2(ix + 1, iz + 1);
    value += amp * ((a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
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

/**
 * Shared sculpted stratified limestone/granite rock builder (promoted from Golgotha!).
 * Produces crisp sedimentary ledges and optional flattened top for altars/foundations.
 */
export function createQuarryRockGeometry(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  detail = 2,
  flattenCrest = true,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const n1 = fbm2D(px * 1.8 + seed, pz * 1.8 - seed * 0.7, 4);
    const n2 = fbm2D(py * 2.5 - seed * 0.3, (px + pz) * 1.6, 3);
    const strataStep = Math.sin(py * 7.5 + n1 * 2.0) * 0.065;
    const disp = 0.88 + n1 * 0.24 + n2 * 0.14 + strataStep;
    const yShape = flattenCrest && py > 0.42 ? 0.42 + (py - 0.42) * 0.46 : py;
    pos.setXYZ(i, px * rx * disp, yShape * ry * disp, pz * rz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single-draw-call instanced scree / rubble boulder skirt along fortification bases or ruin heaps.
 */
export function createRubbleSkirtInstanced(
  anchors: ReadonlyArray<[number, number]>,
  getH: (x: number, z: number) => number,
  mat: THREE.Material,
  seed: number,
  scaleRange: [number, number] = [0.7, 1.9],
): THREE.InstancedMesh {
  const rng = mulberry32(seed);
  const rockGeo = createQuarryRockGeometry(1.15, 0.72, 1.0, seed * 0.013, 1, false);
  const count = Math.max(1, anchors.length);
  const im = new THREE.InstancedMesh(rockGeo, mat, count);
  im.castShadow = true;
  im.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const [x, z] = anchors[i] ?? [0, 0];
    const gy = getH(x, z);
    const s = scaleRange[0] + rng() * (scaleRange[1] - scaleRange[0]);
    dummy.position.set(x, gy + s * 0.22, z);
    dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
    dummy.scale.set(s * (0.85 + rng() * 0.45), s * (0.65 + rng() * 0.35), s * (0.8 + rng() * 0.45));
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  }
  im.instanceMatrix.needsUpdate = true;
  return im;
}

/**
 * Builds a slope-hugging Stepped Stone Structure (Ophel eastern slope, Davidic City of David).
 * Generates stepped masonry terraces tightly contoured to `getH(x, z)` with vertex AO shading.
 */
export function createSteppedStoneTerraceMesh(
  centerZ: number,
  zSpan: number,
  xStart: number,
  xEnd: number,
  tiers: number,
  getH: (x: number, z: number) => number,
  mat: THREE.Material,
): THREE.Mesh {
  const zSegs = 8;
  const rows: number[] = [];
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const emitQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number],
    ao0: number,
    ao1: number,
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(uv0[0], uv0[1], uv1[0], uv1[1], uv2[0], uv2[1], uv3[0], uv3[1]);
    colors.push(ao0, ao0, ao0, ao0, ao0, ao0, ao1, ao1, ao1, ao1, ao1, ao1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // True 1:1 meter-based world UVs on every axis (kills ~4x horizontal plank stretching!)
  // Loop #6: irregular tier offsets, scalloped flanks, darker riser-under-lip AO & retaining ribs
  // so the Stepped Stone Structure reads as rugged Iron Age cyclopean terracing, not tiled roofs!
  const uvTile = 6.0;
  for (let t = 0; t < tiers; t += 1) {
    const f0 = t / tiers;
    const f1 = (t + 1) / tiers;
    const depthWave0 = t === 0 ? 0 : (hash2(t * 13 + 1, 5) - 0.5) * 1.15;
    const depthWave1 = t === tiers - 1 ? 0 : (hash2(t * 13 + 14, 5) - 0.5) * 1.15;
    const baseX0 = xStart + (xEnd - xStart) * f0 + depthWave0;
    const baseX1 = xStart + (xEnd - xStart) * f1 + depthWave1;
    const halfZ = zSpan * 0.5 * (1 - f0 * 0.16) + (hash2(t * 19, 11) - 0.5) * 2.6;
    rows.push(t);
    const jitterAt = (ti: number, zi: number) =>
      zi === 0 || zi === zSegs ? 0 : (hash2(ti * 17 + 3, zi * 31 + 7) - 0.5) * 1.55;
    for (let iz = 0; iz < zSegs; iz += 1) {
      const z0 = centerZ - halfZ + (iz / zSegs) * halfZ * 2;
      const z1 = centerZ - halfZ + ((iz + 1) / zSegs) * halfZ * 2;
      const x0a = t === 0 ? baseX0 : baseX0 + jitterAt(t - 1, iz);
      const x0b = t === 0 ? baseX0 : baseX0 + jitterAt(t - 1, iz + 1);
      const x1a = t === tiers - 1 ? baseX1 : baseX1 + jitterAt(t, iz);
      const x1b = t === tiers - 1 ? baseX1 : baseX1 + jitterAt(t, iz + 1);
      const gBack0 = getH(x0a, z0);
      const gBack1 = getH(x0b, z1);
      const gFront0 = getH(x1a, z0);
      const gFront1 = getH(x1b, z1);
      const courseDrop = (hash2(t * 7 + iz * 3, 29) - 0.5) * 0.42;
      const top0 = Math.max(gBack0, gFront0) + 2.8 - t * 0.1 + courseDrop;
      const top1 = Math.max(gBack1, gFront1) + 2.8 - t * 0.1 + courseDrop * 0.6;
      const bot0 = Math.min(gFront0, top0 - 2.6) - 2.8;
      const bot1 = Math.min(gFront1, top1 - 2.6) - 2.8;
      // Top terrace tread: 1:1 meter UV + strong step-shadow AO (0.48 inner back vs 0.96 outer lip!)
      emitQuad(
        [x0a, top0, z0],
        [x0b, top1, z1],
        [x1b, top1, z1],
        [x1a, top0, z0],
        [z0 / uvTile, x0a / uvTile],
        [z1 / uvTile, x0b / uvTile],
        [z1 / uvTile, x1b / uvTile],
        [z0 / uvTile, x1a / uvTile],
        0.48,
        0.96,
      );
      // Battered stone riser facing +X outward toward Kidron (CCW winding -> normal.x > 0!)
      emitQuad(
        [x1b, bot1, z1],
        [x1a, bot0, z0],
        [x1a, top0, z0],
        [x1b, top1, z1],
        [z1 / uvTile, bot1 / uvTile],
        [z0 / uvTile, bot0 / uvTile],
        [z0 / uvTile, top0 / uvTile],
        [z1 / uvTile, top1 / uvTile],
        0.42,
        0.92,
      );
    }
    // Side closure skirts (north & south) with meter-based X/Y UVs
    const zn = centerZ - halfZ;
    const zs = centerZ + halfZ;
    const gn = Math.min(getH(baseX0, zn), getH(baseX1, zn)) - 3;
    const gs = Math.min(getH(baseX0, zs), getH(baseX1, zs)) - 3;
    const tn = Math.max(getH(baseX0, zn), getH(baseX1, zn)) + 2.8 - t * 0.12;
    const ts = Math.max(getH(baseX0, zs), getH(baseX1, zs)) + 2.8 - t * 0.12;
    emitQuad(
      [baseX1, gn, zn],
      [baseX0, gn, zn],
      [baseX0, tn, zn],
      [baseX1, tn, zn],
      [baseX1 / uvTile, gn / uvTile],
      [baseX0 / uvTile, gn / uvTile],
      [baseX0 / uvTile, tn / uvTile],
      [baseX1 / uvTile, tn / uvTile],
      0.62,
      0.94,
    );
    emitQuad(
      [baseX0, gs, zs],
      [baseX1, gs, zs],
      [baseX1, ts, zs],
      [baseX0, ts, zs],
      [baseX0 / uvTile, gs / uvTile],
      [baseX1 / uvTile, gs / uvTile],
      [baseX1 / uvTile, ts / uvTile],
      [baseX0 / uvTile, ts / uvTile],
      0.62,
      0.94,
    );
  }
  void rows;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Splits a dry-stone agricultural terrace wall into short terrain-following segments
 * batched into `StaticBoxBatcher` (0 extra draw calls, zero floating/buried ends, underside preserved).
 */
export function addSegmentedTerraceWall(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  cx: number,
  cz: number,
  totalLen: number,
  angle: number,
  getH: (x: number, z: number) => number,
  mat: THREE.Material,
  segLen = 6.5,
): void {
  const count = Math.max(2, Math.ceil(totalLen / segLen));
  const pieceLen = totalLen / count;
  const dirX = Math.cos(angle);
  const dirZ = -Math.sin(angle);
  const normX = Math.sin(angle);
  const normZ = Math.cos(angle);
  for (let i = 0; i < count; i += 1) {
    const sMid = -totalLen * 0.5 + (i + 0.5) * pieceLen;
    const s0 = sMid - pieceLen * 0.5;
    const s1 = sMid + pieceLen * 0.5;
    const px = cx + dirX * sMid;
    const pz = cz + dirZ * sMid;
    const samples = [
      getH(cx + dirX * s0, cz + dirZ * s0),
      getH(px, pz),
      getH(cx + dirX * s1, cz + dirZ * s1),
      getH(px + normX * 0.6, pz + normZ * 0.6),
      getH(px - normX * 0.6, pz - normZ * 0.6),
    ];
    const minY = Math.min(...samples);
    const maxY = Math.max(...samples);
    const baseY = minY - 2.0;
    const topY = maxY + 1.35;
    const segH = Math.max(2.6, topY - baseY);
    batcher.add(
      group,
      createWorldScaledBoxGeometry(pieceLen + 0.35, segH, 1.15, 4.5, false),
      px,
      baseY + segH * 0.5,
      pz,
      mat,
      angle,
    );
  }
}
