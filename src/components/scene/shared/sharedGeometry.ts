import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * BoxGeometry with UVs scaled in world meters (`tileM`) so stretched roofs and
 * retaining walls never smear procedural textures or mortar lines.
 */
export function createWorldScaledBoxGeometry(
  w: number,
  h: number,
  d: number,
  tileM = 8,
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

export function createFlutedColumnGeometry(
  radius = 1.15,
  height = 16,
  flutes = 7,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius * 0.88, radius, height, 14, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const py = pos.getY(i);
    const t = (py + height / 2) / height;
    const entasis = 1 + Math.sin(t * Math.PI) * 0.045;
    const ang = Math.atan2(pos.getZ(i), pos.getX(i));
    const flute = 1 - Math.abs(Math.sin(ang * flutes)) * 0.055 * Math.sin(t * Math.PI);
    pos.setX(i, pos.getX(i) * entasis * flute);
    pos.setZ(i, pos.getZ(i) * entasis * flute);
  }
  geo.computeVertexNormals();
  return geo;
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
