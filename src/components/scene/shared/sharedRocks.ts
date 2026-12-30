import * as THREE from 'three';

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
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    ao0: number,
    ao1: number,
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    colors.push(ao0, ao0, ao0, ao0, ao0, ao0, ao1, ao1, ao1, ao1, ao1, ao1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let t = 0; t < tiers; t += 1) {
    const f0 = t / tiers;
    const f1 = (t + 1) / tiers;
    const x0 = xStart + (xEnd - xStart) * f0;
    const x1 = xStart + (xEnd - xStart) * f1;
    const halfZ = zSpan * 0.5 * (1 - f0 * 0.16);
    rows.push(t);
    for (let iz = 0; iz < zSegs; iz += 1) {
      const z0 = centerZ - halfZ + (iz / zSegs) * halfZ * 2;
      const z1 = centerZ - halfZ + ((iz + 1) / zSegs) * halfZ * 2;
      const gBack0 = getH(x0, z0);
      const gBack1 = getH(x0, z1);
      const gFront0 = getH(x1, z0);
      const gFront1 = getH(x1, z1);
      const top0 = Math.max(gBack0, gFront0) + 2.8 - t * 0.2;
      const top1 = Math.max(gBack1, gFront1) + 2.8 - t * 0.2;
      const bot0 = Math.min(gFront0, top0 - 3.5) - 2.6;
      const bot1 = Math.min(gFront1, top1 - 3.5) - 2.6;
      const u0 = z0 / 8;
      const u1 = z1 / 8;
      // Top terrace tread
      emitQuad(
        [x0, top0, z0],
        [x0, top1, z1],
        [x1, top1, z1],
        [x1, top0, z0],
        u0,
        f0,
        u1,
        f1,
        0.92,
        0.98,
      );
      // Battered stone riser facing +X outward toward Kidron (CCW winding -> normal.x > 0!)
      emitQuad(
        [x1, bot1, z1],
        [x1, bot0, z0],
        [x1, top0, z0],
        [x1, top1, z1],
        u1,
        0,
        u0,
        1.1,
        0.58,
        0.96,
      );
    }
    // Side closure skirts (north & south)
    const zn = centerZ - halfZ;
    const zs = centerZ + halfZ;
    const gn = Math.min(getH(x0, zn), getH(x1, zn)) - 3;
    const gs = Math.min(getH(x0, zs), getH(x1, zs)) - 3;
    const tn = Math.max(getH(x0, zn), getH(x1, zn)) + 2.8 - t * 0.2;
    const ts = Math.max(getH(x0, zs), getH(x1, zs)) + 2.8 - t * 0.2;
    emitQuad([x1, gn, zn], [x0, gn, zn], [x0, tn, zn], [x1, tn, zn], f1, 0, f0, 1, 0.62, 0.94);
    emitQuad([x0, gs, zs], [x1, gs, zs], [x1, ts, zs], [x0, ts, zs], f0, 0, f1, 1, 0.62, 0.94);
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
