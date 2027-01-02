import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * BoxGeometry with UVs scaled in world meters (`tileM`) so stretched roofs and
 * retaining walls never smear procedural textures or mortar lines.
 * When `omitBottom` is true, strips the hidden `-Y` face triangles to save GPU tris on grounded houses.
 */
export function createWorldScaledBoxGeometry(
  w: number,
  h: number,
  d: number,
  tileM = 8,
  omitBottom = false,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    if (ny > 0.5) {
      uv.setXY(i, (px + w * 0.5) / tileM, (pz + d * 0.5) / tileM);
    } else if (nx > 0.5) {
      uv.setXY(i, (pz + d * 0.5) / tileM, (py + h * 0.5) / tileM);
    } else {
      uv.setXY(i, (px + w * 0.5) / tileM, (py + h * 0.5) / tileM);
    }
  }
  uv.needsUpdate = true;
  if (omitBottom && geo.index) {
    const oldIdx = geo.index;
    const kept: number[] = [];
    for (let i = 0; i < oldIdx.count; i += 3) {
      const a = oldIdx.getX(i);
      const b = oldIdx.getX(i + 1);
      const c = oldIdx.getX(i + 2);
      if (norm.getY(a) < -0.9 && norm.getY(b) < -0.9 && norm.getY(c) < -0.9) continue;
      kept.push(a, b, c);
    }
    geo.setIndex(kept);
    geo.clearGroups();
  }
  return geo;
}

/**
 * Merges static geometry chunks sharing parent, material, and shadow flags into
 * single draw calls. Throws explicitly on merge failure (never drops silently!).
 */
export class StaticBoxBatcher {
  private buckets = new Map<
    string,
    {
      parent: THREE.Object3D;
      mat: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      geos: THREE.BufferGeometry[];
    }
  >();
  private objIds = new WeakMap<object, number>();
  private nextId = 1;

  private getId(obj: object): number {
    let id = this.objIds.get(obj);
    if (id === undefined) {
      id = this.nextId++;
      this.objIds.set(obj, id);
    }
    return id;
  }

  add(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotY = 0,
    castShadow = true,
    receiveShadow = true,
  ): void {
    const m = new THREE.Matrix4();
    if (rotY !== 0) m.makeRotationY(rotY);
    m.setPosition(x, y, z);
    geo.applyMatrix4(m);
    const key = `${this.getId(parent)}:${this.getId(mat)}:${castShadow ? 1 : 0}:${receiveShadow ? 1 : 0}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { parent, mat, castShadow, receiveShadow, geos: [] };
      this.buckets.set(key, bucket);
    }
    bucket.geos.push(geo);
  }

  flush(): void {
    for (const bucket of this.buckets.values()) {
      if (bucket.geos.length === 0) continue;
      // Normalize indexed vs non-indexed geometries (e.g., BoxGeometry + ExtrudeGeometry)
      const hasIndexed = bucket.geos.some((g) => Boolean(g.index));
      const hasNonIndexed = bucket.geos.some((g) => !g.index);
      const normalized =
        hasIndexed && hasNonIndexed
          ? bucket.geos.map((g) => (g.index ? g.toNonIndexed() : g))
          : bucket.geos;
      const merged =
        normalized.length === 1
          ? normalized[0]
          : mergeGeometries(normalized, false);
      if (!merged) {
        for (const g of normalized) g.dispose();
        if (normalized !== bucket.geos) {
          for (const g of bucket.geos) g.dispose();
        }
        throw new Error(
          `StaticBoxBatcher failed to merge ${bucket.geos.length} geometries`,
        );
      }
      if (normalized.length > 1) {
        for (const g of normalized) g.dispose();
        if (normalized !== bucket.geos) {
          for (const g of bucket.geos) g.dispose();
        }
      }
      const mesh = new THREE.Mesh(merged, bucket.mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      bucket.parent.add(mesh);
    }
    this.buckets.clear();
  }
}

export type ClassicalColumnOrder = 'doric' | 'ionic' | 'corinthian' | 'proto-aeolic';

/**
 * Builds a true classical fluted column shaft with entasis curve (`heightSegments >= 8`).
 * Fixes the legacy `heightSegments = 1` bug where `sin(t * PI)` evaluated to 0 at both caps.
 */
export function createFlutedColumnGeometry(
  radius = 1.15,
  height = 16,
  flutes = 12,
  radialSegments?: number,
  heightSegments = 8,
): THREE.BufferGeometry {
  const radSegs = Math.max(32, radialSegments ?? flutes * 4);
  const hSegs = Math.max(8, heightSegments);
  const geo = new THREE.CylinderGeometry(radius * 0.87, radius, height, radSegs, hSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const r = Math.hypot(px, pz);
    if (r < 1e-4) continue;
    const t = Math.min(1, Math.max(0, (py + height * 0.5) / height));
    const entasis = 1 + Math.sin(t * Math.PI) * 0.048;
    const ang = Math.atan2(pz, px);
    const fluteMask = Math.sin(t * Math.PI);
    const flute = 1 - Math.pow(Math.abs(Math.sin(ang * flutes * 0.5)), 0.72) * 0.068 * fluteMask;
    pos.setX(i, px * entasis * flute);
    pos.setZ(i, pz * entasis * flute);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single merged classical column (plinth/base + fluted entasis shaft + order capital)
 * suitable for 1-draw-call `InstancedMesh` rendering across both `standard` and `cinematic` tiers.
 */
export function createClassicalColumnGeometry(
  order: ClassicalColumnOrder,
  radius = 1.0,
  height = 14,
  quality: 'standard' | 'cinematic' = 'standard',
): THREE.BufferGeometry {
  const flutes = order === 'doric' ? 14 : order === 'proto-aeolic' ? 10 : 12;
  const radSegs = quality === 'cinematic' ? flutes * 4 : Math.max(32, flutes * 3);
  const hSegs = quality === 'cinematic' ? 10 : 8;
  const capH = radius * (order === 'corinthian' ? 1.55 : order === 'proto-aeolic' ? 1.75 : 0.95);
  const baseH = order === 'doric' ? 0 : radius * 0.55;
  const shaftH = Math.max(1, height - capH - baseH);

  const parts: THREE.BufferGeometry[] = [];
  const shaft = createFlutedColumnGeometry(radius, shaftH, flutes, radSegs, hSegs);
  shaft.translate(0, -height * 0.5 + baseH + shaftH * 0.5, 0);
  parts.push(shaft);

  if (baseH > 0) {
    const plinth = new THREE.BoxGeometry(radius * 2.45, baseH * 0.58, radius * 2.45);
    plinth.translate(0, -height * 0.5 + baseH * 0.29, 0);
    parts.push(plinth);
    const torus = new THREE.CylinderGeometry(radius * 1.18, radius * 1.24, baseH * 0.45, 16, 1);
    torus.translate(0, -height * 0.5 + baseH * 0.78, 0);
    parts.push(torus);
  }

  const capY = height * 0.5 - capH * 0.5;
  if (order === 'doric') {
    const echinus = new THREE.CylinderGeometry(radius * 1.32, radius * 0.87, capH * 0.58, 20, 1);
    echinus.translate(0, capY - capH * 0.21, 0);
    parts.push(echinus);
    const abacus = new THREE.BoxGeometry(radius * 2.75, capH * 0.42, radius * 2.75);
    abacus.translate(0, capY + capH * 0.29, 0);
    parts.push(abacus);
  } else if (order === 'proto-aeolic') {
    const neck = new THREE.CylinderGeometry(radius * 1.22, radius * 0.88, capH * 0.32, 16, 1);
    neck.translate(0, capY - capH * 0.34, 0);
    parts.push(neck);
    const volute = new THREE.BoxGeometry(radius * 3.1, capH * 0.5, radius * 1.55);
    volute.translate(0, capY + capH * 0.06, 0);
    parts.push(volute);
    const crown = new THREE.BoxGeometry(radius * 2.3, capH * 0.22, radius * 1.9);
    crown.translate(0, capY + capH * 0.4, 0);
    parts.push(crown);
  } else if (order === 'ionic') {
    const bell = new THREE.CylinderGeometry(radius * 1.18, radius * 0.88, capH * 0.55, 16, 1);
    bell.translate(0, capY - capH * 0.18, 0);
    parts.push(bell);
    const volutes = new THREE.BoxGeometry(radius * 2.85, capH * 0.48, radius * 2.05);
    volutes.translate(0, capY + capH * 0.22, 0);
    parts.push(volutes);
  } else {
    const bell = new THREE.CylinderGeometry(radius * 1.48, radius * 0.87, capH * 0.78, 20, 1);
    bell.translate(0, capY - capH * 0.11, 0);
    parts.push(bell);
    const abacus = new THREE.BoxGeometry(radius * 2.85, capH * 0.24, radius * 2.85);
    abacus.translate(0, capY + capH * 0.38, 0);
    parts.push(abacus);
  }

  const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(nonIndexed, false);
  for (const g of nonIndexed) g.dispose();
  for (const g of parts) {
    if (!nonIndexed.includes(g)) g.dispose();
  }
  if (!merged) {
    throw new Error(`createClassicalColumnGeometry failed to merge order "${order}"`);
  }
  return merged;
}

export function disposeObject3D(
  root: THREE.Object3D,
  skipMaterials?: ReadonlySet<THREE.Material>,
): void {
  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry && !geoms.has(obj.geometry)) {
        geoms.add(obj.geometry);
        obj.geometry.dispose();
      }
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!m || mats.has(m) || skipMaterials?.has(m)) continue;
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const v of Object.values(rec)) {
          if (v instanceof THREE.Texture && !texs.has(v)) {
            texs.add(v);
            v.dispose();
          }
        }
        if (m instanceof THREE.ShaderMaterial && m.uniforms) {
          for (const u of Object.values(m.uniforms)) {
            if (u && u.value instanceof THREE.Texture && !texs.has(u.value)) {
              texs.add(u.value);
              u.value.dispose();
            }
          }
        }
        m.dispose();
      }
    }
  });
}

export function computeMeshStats(root: THREE.Object3D): {
  triangles: number;
  drawCalls: number;
} {
  let triangles = 0;
  let drawCalls = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      const tri = obj.geometry.index
        ? obj.geometry.index.count / 3
        : (obj.geometry.attributes.position?.count ?? 0) / 3;
      triangles += tri * obj.count;
      drawCalls += 1;
    } else if (obj instanceof THREE.Mesh) {
      const tri = obj.geometry.index
        ? obj.geometry.index.count / 3
        : (obj.geometry.attributes.position?.count ?? 0) / 3;
      triangles += tri;
      drawCalls += 1;
    }
  });
  return { triangles: Math.round(triangles), drawCalls };
}
