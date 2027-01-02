import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Fishing boat on the lines of the first-century hull found at Ginosar (8.2 x 2.3 x 1.2 m):
 * rounded planked shell, fine bow, fuller stern, decks fore and aft. Bow points to -Z, keel at y = -0.45.
 */
export function createGalileeBoatGeometry(): THREE.BufferGeometry {
  const L = 8.2;
  const stations = 14;
  const ribs = 8;
  const half = (t: number) => 1.15 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.9)), 0.62);
  const sheer = (t: number) => 0.72 + 0.62 * Math.pow(Math.abs(t - 0.52) * 2, 2.4);
  const keel = (t: number) => -0.45 + 0.5 * Math.pow(Math.abs(t - 0.5) * 2, 5);
  const shell = (inset: number, flip: boolean) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let s = 0; s <= stations; s += 1) {
      const t = s / stations;
      const b = Math.max(0.03, half(t) - inset);
      const k = keel(t) + inset;
      const top = sheer(t);
      for (let r = 0; r <= ribs; r += 1) {
        const a = (r / ribs) * Math.PI;
        const c = Math.cos(a);
        pos.push(Math.sign(c) * Math.pow(Math.abs(c), 0.6) * b, top - (top - k) * Math.pow(Math.sin(a), 0.75), (t - 0.5) * (L - inset * 2));
        uv.push((t * L) / 3, r * 0.22);
      }
    }
    for (let s = 0; s < stations; s += 1) {
      for (let r = 0; r < ribs; r += 1) {
        const a = s * (ribs + 1) + r;
        const b = a + ribs + 1;
        idx.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, a + 1, b, b + 1]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const parts = [shell(0, false), shell(0.07, true)];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateX(rx);
    g.translate(x, y, z);
    parts.push(g);
  };
  for (let s = 0; s < stations; s += 1) {
    const t0 = s / stations;
    const t1 = (s + 1) / stations;
    for (const e of [-1, 1]) {
      const a = new THREE.Vector3(e * half(t0), sheer(t0), (t0 - 0.5) * L);
      const b = new THREE.Vector3(e * half(t1), sheer(t1), (t1 - 0.5) * L);
      const rail = new THREE.BoxGeometry(0.13, 0.1, a.distanceTo(b) + 0.04);
      rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()));
      rail.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      parts.push(rail);
    }
  }
  box(1.5, 0.07, 1.25, 0, 0.72, -2.85);
  box(1.95, 0.07, 1.6, 0, 0.66, 2.55);
  for (const z of [-1.5, -0.4, 0.9]) box(half(z / L + 0.5) * 2 - 0.1, 0.07, 0.3, 0, 0.5, z);
  box(0.14, 1.1, 0.16, 0, 1.15, -4.05, -0.25);
  box(0.14, 0.95, 0.16, 0, 1.05, 4.02, 0.25);
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(flat, false);
  new Set([...parts, ...flat]).forEach((p) => p.dispose());
  return merged;
}

/** Square sail bellied by the wind, hung from a yard at the origin. */
export function createSailGeometry(w = 4, h = 3.3): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 8, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) / (w / 2);
    const v = (p.getY(i) + h / 2) / h;
    p.setZ(i, -0.75 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)));
    p.setX(i, p.getX(i) * (0.9 + 0.1 * v));
  }
  g.translate(0, -h / 2, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * Roman merchantman (corbita) about 24 m long: round hull, stern cabin, main mast with yard and a
 * small raked foremast, two steering oars. Bow points to -Z, waterline near y = 0.
 */
export function createMerchantShipGeometry(): { timber: THREE.BufferGeometry; sails: THREE.BufferGeometry } {
  const hull = createGalileeBoatGeometry();
  hull.scale(3.1, 3, 2.9);
  const parts: THREE.BufferGeometry[] = [hull];
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => {
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    parts.push(g.index ? g.toNonIndexed() : g);
  };
  add(new THREE.BoxGeometry(5.4, 0.16, 15), 0, 1.72, 0.4);
  add(new THREE.BoxGeometry(3.6, 2, 3.6), 0, 3.1, 7.4);
  add(new THREE.BoxGeometry(4.3, 0.18, 4.3), 0, 4.2, 7.4);
  add(new THREE.BoxGeometry(2.2, 0.5, 2.8), 0, 2, -2.6);
  add(new THREE.CylinderGeometry(0.16, 0.28, 14, 8), 0, 8.4, -0.4);
  add(new THREE.CylinderGeometry(0.1, 0.14, 12, 6), 0, 13.2, -0.7, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.1, 0.16, 7.5, 6), 0, 5.2, -10.4, -0.6);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.07, 0.09, 6.4, 5), s * 3, 1.4, 9, 0.55);
    add(new THREE.BoxGeometry(0.1, 1.9, 0.7), s * 3, -0.7, 10.3, 0.55);
    for (const z of [-7, 5.4]) {
      const a = new THREE.Vector3(s * 2.9, 2.6, z);
      const b = new THREE.Vector3(0, 15, -0.4);
      const g = new THREE.CylinderGeometry(0.03, 0.03, a.distanceTo(b), 3, 1, true);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      add(g, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    }
  }
  const timber = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  // Sail brailed up to the yard, as in port
  const sails = createSailGeometry(11, 2.6);
  sails.scale(1, 1, 0.7);
  sails.translate(0, 13.1, -0.9);
  return { timber, sails };
}
