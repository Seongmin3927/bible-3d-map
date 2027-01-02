/**
 * Generates ultra-lightweight Mediterranean Olive & Cypress binary glTF (.glb) assets
 * using @dgreenheck/ez-tree's gnarled branch generator + sculpted low-poly canopy clusters.
 *
 * Output:
 *   - public/models/trees/olive.glb   (<= 450 tris, < 80 KB)
 *   - public/models/trees/cypress.glb (<= 320 tris, < 60 KB)
 *
 * Zero external textures or runtime network requests; intended for Three.js InstancedMesh.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Minimal DOM shim so @dgreenheck/ez-tree's top-level TextureLoader & Three.js GLTFExporter work in Node
globalThis.document = {
  createElementNS: () => ({
    addEventListener: () => {},
    removeEventListener: () => {},
    setAttribute: () => {},
    style: {},
    set src(_) {},
  }),
  createElement: () => ({
    getContext: () => null,
    style: {},
  }),
};
globalThis.window = { devicePixelRatio: 1 };
globalThis.self = globalThis;
globalThis.FileReader = class FileReaderShim {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      if (this.onloadend) this.onloadend({ target: this });
      if (this.onload) this.onload({ target: this });
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buf).toString('base64')}`;
      if (this.onloadend) this.onloadend({ target: this });
      if (this.onload) this.onload({ target: this });
    });
  }
};

const THREE = await import('three');
const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
const { Tree } = await import('@dgreenheck/ez-tree');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/models/trees');
fs.mkdirSync(OUT_DIR, { recursive: true });

function countTris(geo) {
  return Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
}

function stripToPosNorm(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

function normalizeScale(geo, targetHeightM) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const h = Math.max(1e-3, bb.max.y - bb.min.y);
  const s = targetHeightM / h;
  return { scale: s, minY: bb.min.y };
}

function buildOliveAssets() {
  const tree = new Tree();
  tree.options.seed = 4217;
  tree.options.branch.levels = 1;
  tree.options.branch.angle = { 1: 58, 2: 50, 3: 45 };
  tree.options.branch.children = { 0: 4, 1: 0, 2: 0 };
  tree.options.branch.force = { direction: { x: 0, y: 1, z: 0 }, strength: 0.025 };
  tree.options.branch.gnarliness = { 0: 0.28, 1: 0.34, 2: 0.2, 3: 0.05 };
  tree.options.branch.length = { 0: 3.3, 1: 2.35, 2: 1.0, 3: 0.5 };
  tree.options.branch.radius = { 0: 0.42, 1: 0.24, 2: 0.14, 3: 0.08 };
  tree.options.branch.sections = { 0: 4, 1: 2, 2: 1, 3: 1 };
  tree.options.branch.segments = { 0: 5, 1: 4, 2: 3, 3: 3 };
  tree.options.branch.start = { 1: 0.58, 2: 0.4, 3: 0.3 };
  tree.options.branch.taper = { 0: 0.72, 1: 0.65, 2: 0.65, 3: 0.65 };
  tree.options.branch.twist = { 0: 0.15, 1: 0.1, 2: 0, 3: 0 };
  tree.options.leaves.count = 0; // We sculpt solid low-poly Mediterranean canopy clusters below
  tree.generate();

  const rawBark = stripToPosNorm(tree.branchesMesh.geometry);
  const { scale, minY } = normalizeScale(rawBark, 4.6);
  rawBark.translate(0, -minY, 0);
  rawBark.scale(scale, scale, scale);
  rawBark.computeBoundingBox();

  // Sample 5 olive-crown lobe anchors around the real upper ez-tree branch tips
  const posAttr = rawBark.attributes.position;
  const upperPts = [];
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (y >= 3.2) upperPts.push([x, y, z]);
  }
  const lobeCenters = [
    [0.0, 4.9, 0.0, 2.25, 1.38, 2.05],
    [1.65, 4.45, 0.85, 1.62, 1.15, 1.52],
    [-1.55, 4.35, -0.75, 1.58, 1.1, 1.48],
    [0.45, 5.55, -1.15, 1.45, 1.05, 1.4],
    [-0.65, 5.3, 1.25, 1.38, 1.0, 1.35],
  ];
  if (upperPts.length > 4) {
    // Pull outer lobes slightly toward actual farthest ez-tree branch tips
    const pickFar = (dirX, dirZ) => {
      let best = upperPts[0];
      let bestDot = -Infinity;
      for (const p of upperPts) {
        const d = p[0] * dirX + p[2] * dirZ + p[1] * 0.25;
        if (d > bestDot) {
          bestDot = d;
          best = p;
        }
      }
      return best;
    };
    const dirs = [
      [1, 0.5],
      [-1, -0.4],
      [0.3, -1],
      [-0.4, 1],
    ];
    for (let k = 0; k < 4; k += 1) {
      const tip = pickFar(dirs[k][0], dirs[k][1]);
      lobeCenters[k + 1][0] = tip[0] * 0.82;
      lobeCenters[k + 1][1] = Math.max(4.1, tip[1] + 0.35);
      lobeCenters[k + 1][2] = tip[2] * 0.82;
    }
  }

  // Build crisp low-poly olive foliage crown (Dodecahedron detail=0 -> 36 tris/lobe × 5 = 180 tris!)
  const lobeGeos = [];
  for (let i = 0; i < lobeCenters.length; i += 1) {
    const [cx, cy, cz, sx, sy, sz] = lobeCenters[i];
    const g = new THREE.DodecahedronGeometry(1.0, 0);
    const p = g.attributes.position;
    for (let vi = 0; vi < p.count; vi += 1) {
      const vx = p.getX(vi);
      const vy = p.getY(vi);
      const vz = p.getZ(vi);
      const jitter = 0.86 + 0.22 * Math.sin(vx * 3.1 + vz * 2.3 + i) * Math.cos(vy * 2.7 - i * 0.7);
      p.setXYZ(vi, vx * sx * jitter + cx, vy * sy * jitter + cy, vz * sz * jitter + cz);
    }
    g.computeVertexNormals();
    lobeGeos.push(stripToPosNorm(g));
    g.dispose();
  }
  const foliageGeo = mergeGeometries(lobeGeos, false);
  lobeGeos.forEach((g) => g.dispose());
  // Sink trunk base 0.35m below origin so sloped terrain never exposes bottom edge
  rawBark.translate(0, -0.35, 0);
  foliageGeo.translate(0, -0.1, 0);

  return { bark: rawBark, foliage: foliageGeo };
}

function buildCypressAssets() {
  const tree = new Tree();
  tree.options.seed = 9012;
  tree.options.branch.levels = 0;
  tree.options.branch.force = { direction: { x: 0, y: 1, z: 0 }, strength: 0.04 };
  tree.options.branch.gnarliness = { 0: 0.05, 1: 0, 2: 0, 3: 0 };
  tree.options.branch.length = { 0: 4.0, 1: 0, 2: 0, 3: 0 };
  tree.options.branch.radius = { 0: 0.34, 1: 0, 2: 0, 3: 0 };
  tree.options.branch.sections = { 0: 3, 1: 1, 2: 1, 3: 1 };
  tree.options.branch.segments = { 0: 5, 1: 3, 2: 3, 3: 3 };
  tree.options.branch.taper = { 0: 0.65, 1: 0.7, 2: 0.7, 3: 0.7 };
  tree.options.leaves.count = 0;
  tree.generate();

  const rawBark = stripToPosNorm(tree.branchesMesh.geometry);
  const { scale, minY } = normalizeScale(rawBark, 3.6);
  rawBark.translate(0, -minY, 0);
  rawBark.scale(scale, scale, scale);
  rawBark.translate(0, -0.35, 0);

  // Sculpted irregular multi-tiered Mediterranean cypress spindle (<= 220 tris!)
  const spindle = new THREE.CylinderGeometry(0.18, 1.48, 11.4, 9, 7);
  const pos = spindle.attributes.position;
  for (let vi = 0; vi < pos.count; vi += 1) {
    const px = pos.getX(vi);
    const py = pos.getY(vi); // -5.7..+5.7
    const pz = pos.getZ(vi);
    const t = (py + 5.7) / 11.4;
    const baseEnv = Math.sin(Math.pow(Math.max(0.0, t), 0.72) * Math.PI * 0.94 + 0.12);
    const tier = 0.82 + 0.22 * Math.sin(t * Math.PI * 6.0);
    const ang = Math.atan2(pz, px);
    const ruffle = 0.88 + 0.2 * Math.sin(ang * 3.0 + t * 9.0);
    const rTarget = 1.42 * baseEnv * tier * ruffle;
    const curR = Math.hypot(px, pz);
    if (curR > 1e-3) {
      const s = rTarget / curR;
      pos.setXYZ(vi, px * s, py, pz * s);
    }
  }
  spindle.translate(0, 7.2, 0);
  spindle.computeVertexNormals();
  const foliageGeo = stripToPosNorm(spindle);
  spindle.dispose();

  return { bark: rawBark, foliage: foliageGeo };
}

async function exportGlb(name, { bark, foliage }) {
  const scene = new THREE.Scene();
  const barkMesh = new THREE.Mesh(
    bark,
    new THREE.MeshStandardMaterial({ name: 'bark', color: '#4f3a26', roughness: 0.94 }),
  );
  barkMesh.name = 'bark';
  const foliageMesh = new THREE.Mesh(
    foliage,
    new THREE.MeshStandardMaterial({ name: 'foliage', color: '#4e5232', roughness: 0.96 }),
  );
  foliageMesh.name = 'foliage';
  scene.add(barkMesh, foliageMesh);

  const exporter = new GLTFExporter();
  const glb = await new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true },
    );
  });

  const outPath = path.join(OUT_DIR, `${name}.glb`);
  const buf = Buffer.from(glb);
  fs.writeFileSync(outPath, buf);

  const barkTris = countTris(bark);
  const foliageTris = countTris(foliage);
  const totalTris = barkTris + foliageTris;
  const header = buf.subarray(0, 4).toString('ascii');
  console.log(
    `[ez-tree] ${name}.glb: ${(buf.length / 1024).toFixed(1)} KB | header=${header} | bark=${barkTris} tris | foliage=${foliageTris} tris | total=${totalTris} tris`,
  );

  bark.dispose();
  foliage.dispose();
  barkMesh.material.dispose();
  foliageMesh.material.dispose();
}

await exportGlb('olive', buildOliveAssets());
await exportGlb('cypress', buildCypressAssets());
