import * as THREE from 'three';
import {
  StaticBoxBatcher,
  createClassicalColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import { addFlatRoofRange } from './davidSite';
import {
  createWaveWaterMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';

/**
 * First Temple proportions (1 Kings 6:2, 7:15):
 *  - Royal cubit ~0.483m: 60 x 20 x 30 cubits ~= 29.0 x 10.0 x 14.5m
 *  - Strictly East-facing (+X) on natural Mt. Moriah axis (NO Herod +8 deg skew!).
 *  - Jachin & Boaz pillars: 18 cubits (~8.7m) per 1 Kgs 7:15 (noting 2 Chr 3:15).
 */
export const FIRST_TEMPLE_DIMENSIONS = {
  lengthM: 29.0, // 60 cubits E-W
  widthM: 10.0, // 20 cubits N-S
  heightM: 14.5, // 30 cubits
  pillarHeightM: 8.7, // 18 cubits (1 Kgs 7:15)
  centerX: 0,
  centerZ: -25,
} as const;

/** House of the Forest of Lebanon, 100 x 50 x 30 cubits with 45 cedar pillars in rows of 15 (1 Kgs 7:2-3). */
export const FOREST_OF_LEBANON = { lengthM: 48.3, widthM: 24.2, heightM: 14.5, rows: 3, perRow: 15 } as const;

export interface FirstTempleMaterials {
  limestone: THREE.Material;
  limestoneDark: THREE.Material;
  cedar: THREE.Material;
  gold: THREE.Material;
  bronze: THREE.Material;
  plaster: THREE.Material;
  flagstone?: THREE.Material;
}

export interface FirstTempleOptions {
  includeSolomonPalace?: boolean;
  includeCourtWall?: boolean;
  damagedTrim?: boolean;
  quality?: 'standard' | 'cinematic';
  sharedUniforms?: ShaderLightingUniforms;
  /** Extra court furniture, drains and worn paving (Solomon's dedication scene). */
  courtLife?: boolean;
}

/**
 * Shared First Temple builder reused by both Solomon (BC 950) and Hezekiah (BC 701).
 * M27 upgrades:
 *  - 1 Kgs 6:36 inner court wall: 3 courses of dressed stone alternating with 1 cedar beam course!
 *  - 1 Kgs 6:5-6 yatsia side chambers: FLUSH vertical exterior wall (interior ledges step inward!).
 *  - Proto-aeolic fluted+entasis Jachin & Boaz bronze pillars (`heightSegments >= 8`).
 */
export function addFirstTempleComplex(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  heightFn: (x: number, z: number) => number,
  mats: FirstTempleMaterials,
  opts: FirstTempleOptions = {},
): { altarPos: [number, number, number]; courtY: number } {
  const quality = opts.quality ?? 'standard';
  const cx = FIRST_TEMPLE_DIMENSIONS.centerX;
  const cz = FIRST_TEMPLE_DIMENSIONS.centerZ;
  const courtY = Math.max(heightFn(cx, cz), 144.2);
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1410', roughness: 0.96 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#a8967a', roughness: 0.97 });

  // Raised Solomonic temple terrace plinth (pre-Herodian axis, NO +8 deg skew)
  const platW = 148;
  const platL = 172;
  batcher.add(
    group,
    createWorldScaledBoxGeometry(platW, 18, platL, 12),
    cx,
    courtY - 9,
    cz,
    mats.limestoneDark,
  );
  // Textured limestone flagstone inner court pavement (replaces blank white plaster sheet!)
  const courtMat = mats.flagstone ?? mats.limestone;
  batcher.add(
    group,
    createWorldScaledBoxGeometry(platW - 6, 1.2, platL - 6, 7.5),
    cx,
    courtY + 0.6,
    cz,
    courtMat,
  );
  // Subtle weathered flagstone apron framing sanctuary + altar (eliminates stark rectangular color edge!)
  batcher.add(
    group,
    createWorldScaledBoxGeometry(84, 0.14, 58, 7.5),
    cx + 4,
    courtY + 1.23,
    cz,
    courtMat,
  );

  // Inner courtyard wall: 1 Kgs 6:36 ("three courses of hewn stone and a course of cedar beams")!
  if (opts.includeCourtWall !== false) {
    const addCourtyardRun = (
      w: number,
      d: number,
      px: number,
      pz: number,
    ) => {
      // Three distinct visible courses of dressed limestone (1.15m each w/ crisp joint shadow!)
      for (let c = 0; c < 3; c += 1) {
        const inset = c === 1 ? -0.1 : 0;
        batcher.add(
          group,
          createWorldScaledBoxGeometry(w + inset, 1.12, d + inset, 6),
          px,
          courtY + 0.58 + c * 1.22,
          pz,
          c === 1 ? mats.limestoneDark : mats.limestone,
        );
      }
      // Single crowning horizontal course of cedar beams (0.58m, proud for crisp shadow!)
      batcher.add(group, createWorldScaledBoxGeometry(w + 0.34, 0.58, d + 0.34, 6), px, courtY + 3.96, pz, mats.cedar);
    };
    addCourtyardRun(platW, 2.4, cx, cz - platL * 0.5 + 1.2);
    addCourtyardRun(platW, 2.4, cx, cz + platL * 0.5 - 1.2);
    addCourtyardRun(2.4, platL, cx - platW * 0.5 + 1.2, cz);
    addCourtyardRun(2.4, 68, cx + platW * 0.5 - 1.2, cz - 52);
    addCourtyardRun(2.4, 68, cx + platW * 0.5 - 1.2, cz + 52);

    // Gatehouse flanking towers extended flush onto plinth + cedar lintel bridge
    const towerH = 10.6;
    batcher.add(group, createWorldScaledBoxGeometry(7.2, towerH, 9.2, 6), cx + platW * 0.5 - 2, courtY + towerH * 0.5 - 0.6, cz - 16, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(7.2, towerH, 9.2, 6), cx + platW * 0.5 - 2, courtY + towerH * 0.5 - 0.6, cz + 16, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(7.6, 0.9, 9.6, 4), cx + platW * 0.5 - 2, courtY + towerH - 0.15, cz - 16, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(7.6, 0.9, 9.6, 4), cx + platW * 0.5 - 2, courtY + towerH - 0.15, cz + 16, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(7.2, 2.2, 24, 6), cx + platW * 0.5 - 2, courtY + towerH - 0.2, cz, mats.cedar);

    // Inner-court N & S perimeter colonnades (1 Kgs 6–7 storeroom porticos, flush onto cedar wall top!)
    for (const side of [-1, 1]) {
      const colZ = cz + side * (platL * 0.5 - 9.2);
      const rearZ = cz + side * (platL * 0.5 - 2.2);
      const roofZ = cz + side * (platL * 0.5 - 5.3);
      batcher.add(group, createWorldScaledBoxGeometry(platW - 22, 0.55, 9.4, 6, false), cx - 2, courtY + 4.52, roofZ, mats.cedar);
      batcher.add(group, createWorldScaledBoxGeometry(platW - 24, 0.30, 8.8, 6, false), cx - 2, courtY + 4.94, roofZ, mats.limestoneDark);
      for (let px = -56; px <= 52; px += 12) {
        batcher.add(group, createWorldScaledBoxGeometry(1.15, 3.08, 1.15, 4, false), cx + px, courtY + 2.74, colZ, mats.limestone);
        batcher.add(group, createWorldScaledBoxGeometry(1.5, 0.32, 1.5, 3, false), cx + px, courtY + 4.16, colZ, mats.cedar);
        batcher.add(group, createWorldScaledBoxGeometry(0.95, 3.08, 0.95, 4, false), cx + px, courtY + 2.74, rearZ, mats.limestoneDark);
      }
    }
    // Split firewood stacked for the altar, and the tables where offerings were prepared
    for (let row = 0; row < 4; row += 1) {
      for (let i = 0; i < 9 - row; i += 1) {
        const log = new THREE.CylinderGeometry(0.19, 0.22, 3.4 - ((i * 7 + row) % 3) * 0.2, 6);
        log.rotateX(Math.PI / 2);
        batcher.add(group, log, cx + 38 + (i - (9 - row) / 2) * 0.43, courtY + 1.42 + row * 0.37, cz + 26 + ((i * 5 + row) % 3) * 0.08, mats.cedar);
      }
    }
    for (const [tbX, tbZ] of [[cx + 26, cz - 26], [cx + 38, cz - 26], [cx + 26, cz - 36], [cx + 38, cz - 36]] as const) {
      batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.28, 2.2, 3, true), tbX, courtY + 2.35, tbZ, mats.limestone);
      batcher.add(group, createWorldScaledBoxGeometry(0.42, 1.0, 1.8, 2, true), tbX - 1.5, courtY + 1.72, tbZ, mats.limestoneDark);
      batcher.add(group, createWorldScaledBoxGeometry(0.42, 1.0, 1.8, 2, true), tbX + 1.5, courtY + 1.72, tbZ, mats.limestoneDark);
    }
  }

  // First Temple main house (60 x 20 x 30 cubits, East-facing porch at +X)
  const tx = cx - 18;
  const tz = cz;
  const floorY = courtY + 1.2 + 2.4;
  const { lengthM: len, widthM: wid, heightM: hgt, pillarHeightM: pilH } = FIRST_TEMPLE_DIMENSIONS;

  // Stepped stone foundation platform (contrasting dark risers + pale overhanging treads!)
  batcher.add(group, createWorldScaledBoxGeometry(len + 12, 2.4, wid + 10, 6), tx + 2, courtY + 2.4, tz, mats.limestoneDark);
  for (let s = 0; s < 6; s += 1) {
    const stepTop = floorY - s * 0.38;
    const stepH = Math.max(0.42, stepTop - (courtY + 1.2));
    const sx = tx + len * 0.5 + 8.5 + s * 1.0;
    batcher.add(group, createWorldScaledBoxGeometry(1.05, stepH, 11.4, 4), sx, courtY + 1.2 + stepH * 0.5, tz, mats.limestoneDark);
    batcher.add(group, createWorldScaledBoxGeometry(1.16, 0.14, 11.7, 4), sx + 0.04, stepTop - 0.05, tz, mats.limestone);
  }

  // Main sanctuary body (dressed ashlar with cedar trim & gold parapet/roof accent)
  batcher.add(group, createWorldScaledBoxGeometry(len, hgt, wid, 6), tx, floorY + hgt * 0.5, tz, mats.limestone);
  // Flat roof of earth and lime on cedar beams behind a stone parapet. The gold of 1 Kgs 6:20-22
  // belongs inside the house, so none is shown on the roof.
  batcher.add(group, createWorldScaledBoxGeometry(len + 0.5, 0.6, wid + 0.5, 6), tx, floorY + hgt + 0.3, tz, mats.cedar);
  batcher.add(group, createWorldScaledBoxGeometry(len - 0.6, 0.4, wid - 0.6, 6), tx, floorY + hgt + 0.75, tz, mRoof);
  for (const e of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(len + 0.7, 1.1, 0.6, 5), tx, floorY + hgt + 1.1, tz + e * (wid / 2 + 0.05), mats.limestone);
    // High windows with narrowing frames (6:4)
    for (let i = 0; i < 6; i += 1) {
      const wx = tx - len / 2 + 3.4 + i * 4.3;
      batcher.add(group, createWorldScaledBoxGeometry(1.35, 2.1, 0.14, 2), wx, floorY + 11.6, tz + e * (wid / 2 + 0.05), mats.limestoneDark);
      batcher.add(group, createWorldScaledBoxGeometry(0.6, 1.5, 0.14, 2), wx, floorY + 11.6, tz + e * (wid / 2 + 0.12), mDark);
    }
  }
  batcher.add(group, createWorldScaledBoxGeometry(0.6, 1.1, wid, 5), tx - len / 2 - 0.05, floorY + hgt + 1.1, tz, mats.limestone);

  // Porch (Ulam), 10 cubits deep and open to the east; the gilded doors stand back in the nave wall
  const porchX = tx + len * 0.5 + 2.4;
  const porchH = hgt + 1.2;
  const openW = 6.4;
  const openH = 9.6;
  const jamb = (wid + 1.2 - openW) / 2;
  for (const e of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(4.8, porchH, jamb, 5), porchX, floorY + porchH / 2, tz + e * (openW + jamb) / 2, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(0.5, openH, 0.45, 3), porchX + 2.35, floorY + openH / 2, tz + e * (openW / 2 - 0.2), mats.cedar);
  }
  batcher.add(group, createWorldScaledBoxGeometry(4.8, porchH - openH, openW, 5), porchX, floorY + (porchH + openH) / 2, tz, mats.limestone);
  batcher.add(group, createWorldScaledBoxGeometry(5.3, 0.55, wid + 1.7, 5), porchX, floorY + porchH + 0.25, tz, mats.cedar);
  batcher.add(group, createWorldScaledBoxGeometry(5.5, 0.9, wid + 1.9, 5), porchX, floorY + porchH + 0.95, tz, mats.limestone);
  for (let b = 0; b < 2; b += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(0.5, 0.5, openW + 0.6, 3), porchX + 2.35, floorY + openH - 0.2 - b * 0.9, tz, mats.cedar);
  }
  const doorX = tx + len * 0.5 + 0.12;
  const doorH = 7.6;
  batcher.add(group, createWorldScaledBoxGeometry(0.2, openH, openW, 3), doorX - 0.05, floorY + openH / 2, tz, mats.cedar);
  for (const e of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(0.24, doorH, 2.3, 3), doorX + 0.1, floorY + doorH / 2, tz + e * 1.2, mats.gold);
    for (const ry of [0.16, 0.5, 0.84]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.3, 0.22, 2.1, 2), doorX + 0.14, floorY + doorH * ry, tz + e * 1.2, mats.bronze);
    }
  }

  // Three storeys of side chambers (yatsia, 1 Kgs 6:5-10): flush outer wall, one flat roof
  const chDepth = 3.2;
  const chambers: ReadonlyArray<[number, number, number, number]> = [
    [len - 1.2, chDepth, tx - 0.6, tz - wid * 0.5 - chDepth * 0.5],
    [len - 1.2, chDepth, tx - 0.6, tz + wid * 0.5 + chDepth * 0.5],
    [chDepth, wid + chDepth * 2, tx - len * 0.5 - chDepth * 0.5, tz],
  ];
  for (const [w, d, x, z] of chambers) {
    batcher.add(group, createWorldScaledBoxGeometry(w, 8.7, d, 6), x, floorY + 4.35, z, mats.limestoneDark);
    for (const band of [1, 2]) batcher.add(group, createWorldScaledBoxGeometry(w + 0.2, 0.26, d + 0.2, 4), x, floorY + band * 2.9, z, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.4, 0.4, d + 0.4, 4), x, floorY + 8.9, z, mRoof);
  }
  for (const e of [-1, 1]) {
    for (let st = 0; st < 3; st += 1) {
      for (let i = 0; i < 5; i += 1) {
        batcher.add(group, createWorldScaledBoxGeometry(0.5, 0.85, 0.12, 2), tx - len / 2 + 3 + i * 5.4, floorY + 1.6 + st * 2.9, tz + e * (wid / 2 + chDepth + 0.03), mDark);
      }
    }
  }
  batcher.add(group, createWorldScaledBoxGeometry(1.3, 2.3, 0.16, 2), tx + len / 2 - 2.6, floorY + 1.15, tz + wid / 2 + chDepth + 0.05, mats.cedar);

  // Jachin (right/south) & Boaz (left/north): 18-cubit bronze shafts with 5-cubit capitals
  const pillarGeo = createClassicalColumnGeometry('proto-aeolic', 0.92, pilH + 2.0, quality);
  const pillarX = porchX + 4.4;
  for (const pz of [tz - 3.4, tz + 3.4]) {
    const p = new THREE.Mesh(pillarGeo, mats.bronze);
    p.position.set(pillarX, floorY + (pilH + 2.0) * 0.5, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
  }

  // Great Bronze Altar (20x20x10 cubits ~= 9.6x9.6x4.8m, 2 Chr 4:1) — truly recessed hearth + true sloped wedge ramp!
  const altarX = tx + len * 0.5 + 24;
  const altarY = courtY + 1.2;
  const mAsh = new THREE.MeshStandardMaterial({ color: '#241810', roughness: 0.98 });
  const mEmberBed = new THREE.MeshStandardMaterial({
    color: '#c94c12',
    emissive: '#b53a08',
    emissiveIntensity: 0.95,
    roughness: 0.72,
  });
  // 2-tier stepped ashlar stone podium
  batcher.add(group, createWorldScaledBoxGeometry(11.6, 0.55, 11.6, 4.5), altarX, altarY + 0.275, tz, mats.limestoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(10.6, 0.55, 10.6, 4.5), altarX, altarY + 0.825, tz, mats.limestone);
  // Paneled bronze body stopping below coping rim so hearth sits genuinely RECESSED inside 4 parapet walls!
  batcher.add(group, createWorldScaledBoxGeometry(9.4, 3.7, 9.4, 4), altarX, altarY + 2.95, tz, mats.bronze);
  batcher.add(group, createWorldScaledBoxGeometry(9.9, 0.42, 9.9, 4), altarX, altarY + 2.8, tz, mats.bronze);
  // 4 raised perimeter bronze coping walls (top = altarY + 5.45) framing hollow recessed hearth cavity
  for (const side of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(10.2, 0.65, 1.0, 4), altarX, altarY + 5.125, tz + side * 4.5, mats.bronze);
    batcher.add(group, createWorldScaledBoxGeometry(1.0, 0.65, 8.2, 4), altarX + side * 4.5, altarY + 5.125, tz, mats.bronze);
  }
  for (const cxOff of [-4.65, 4.65]) {
    for (const czOff of [-4.65, 4.65]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.68, 4.1, 0.68, 2), altarX + cxOff, altarY + 3.1, tz + czOff, mats.bronze);
    }
  }
  for (const side of [-1, 1]) {
    for (const rib of [-2.2, 0, 2.2]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.28, 3.5, 0.22, 2), altarX + rib, altarY + 2.95, tz + side * 4.78, mats.bronze);
      batcher.add(group, createWorldScaledBoxGeometry(0.22, 3.5, 0.28, 2), altarX + side * 4.78, altarY + 2.95, tz + rib, mats.bronze);
    }
  }
  // Truly recessed hearth cavity: dark ash (4.92), controlled embers (4.98), bronze grate (5.12), cedar logs (5.28)
  batcher.add(group, createWorldScaledBoxGeometry(8.0, 0.16, 8.0, 3), altarX, altarY + 4.88, tz, mAsh);
  batcher.add(group, createWorldScaledBoxGeometry(4.8, 0.14, 4.8, 2), altarX, altarY + 4.96, tz, mEmberBed);
  for (const gi of [-2.4, -0.8, 0.8, 2.4]) {
    batcher.add(group, createWorldScaledBoxGeometry(7.6, 0.12, 0.16, 2), altarX, altarY + 5.12, tz + gi, mats.bronze);
    batcher.add(group, createWorldScaledBoxGeometry(0.16, 0.12, 7.6, 2), altarX + gi, altarY + 5.12, tz, mats.bronze);
  }
  for (let li = -1; li <= 1; li += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(3.6, 0.32, 0.36, 2), altarX, altarY + 5.28, tz + li * 0.65, mats.cedar, 0.22 * li);
  }
  // 4 tapered 2-stage corner horns seated cleanly on coping corners
  for (const hx of [-4.55, 4.55]) {
    for (const hz of [-4.55, 4.55]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.82, 0.58, 0.82, 2), altarX + hx, altarY + 5.72, tz + hz, mats.bronze);
      batcher.add(group, createWorldScaledBoxGeometry(0.46, 0.62, 0.46, 2), altarX + hx * 0.96, altarY + 6.26, tz + hz * 0.96, mats.bronze);
    }
  }
  // True smooth sloped masonry ramp wedge (flush from altarY at +14.0 up to altarY + 4.95 at +4.9!)
  const rampW = 3.8;
  const rampLen = 9.1;
  const rampH = 4.95;
  const scaleUVsToMeters = (geo: THREE.BufferGeometry, tileM = 6.0) => {
    const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
    if (!uv) return;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) / tileM, uv.getY(i) / tileM);
    }
    uv.needsUpdate = true;
  };
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(rampLen, 0);
  rampShape.lineTo(0, rampH);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: rampW, bevelEnabled: false });
  rampGeo.translate(0, 0, -rampW * 0.5);
  scaleUVsToMeters(rampGeo, 6.0);
  const rampMesh = new THREE.Mesh(rampGeo, mats.limestone);
  rampMesh.position.set(altarX + 4.9, altarY, tz);
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  group.add(rampMesh);
  // Side curbs seated FLUSH on court paving (y=altarY, rising to rampH + 0.42 along the slope — ZERO 0.35m gap!)
  const curbShape = new THREE.Shape();
  curbShape.moveTo(0, 0);
  curbShape.lineTo(rampLen, 0);
  curbShape.lineTo(rampLen, 0.42);
  curbShape.lineTo(0, rampH + 0.42);
  curbShape.closePath();
  for (const cs of [-1, 1]) {
    const curbGeo = new THREE.ExtrudeGeometry(curbShape, { depth: 0.42, bevelEnabled: false });
    curbGeo.translate(0, 0, -0.21);
    scaleUVsToMeters(curbGeo, 6.0);
    const curbMesh = new THREE.Mesh(curbGeo, mats.limestoneDark);
    curbMesh.position.set(altarX + 4.9, altarY, tz + cs * (rampW * 0.5 + 0.21));
    curbMesh.castShadow = true;
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // Brazen Sea (Yam): Lathed flared bowl SEATED flush on 12 oxen + central bronze pedestal + animated wave shader!
  const seaX = tx + len * 0.5 + 13;
  const seaZ = tz + 14;
  const seaProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.15, 0.08),
    new THREE.Vector2(1.85, 0.45),
    new THREE.Vector2(2.35, 1.1),
    new THREE.Vector2(2.58, 1.85),
    new THREE.Vector2(2.86, 2.25),
    new THREE.Vector2(2.68, 2.38),
    new THREE.Vector2(2.42, 2.08),
    new THREE.Vector2(2.05, 1.25),
    new THREE.Vector2(0.0, 0.92),
  ];
  const seaGeo = new THREE.LatheGeometry(seaProfile, 24);
  const seaBowl = new THREE.Mesh(seaGeo, mats.bronze);
  seaBowl.position.set(seaX, altarY + 1.15, seaZ); // seated directly onto oxen backs!
  seaBowl.castShadow = true;
  seaBowl.receiveShadow = true;
  group.add(seaBowl);
  // Central bronze pedestal beneath bowl center (zero floating!)
  const seaPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.28, 1.25, 16), mats.bronze);
  seaPedestal.position.set(seaX, altarY + 0.68, seaZ);
  seaPedestal.castShadow = true;
  group.add(seaPedestal);
  const mSeaWater = opts.sharedUniforms
    ? createWaveWaterMaterial(opts.sharedUniforms, { value: 0.02 }, '#248296', '#0e495c', false)
    : new THREE.MeshStandardMaterial({ color: '#1f7085', roughness: 0.14, metalness: 0.28 });
  const seaWater = new THREE.Mesh(new THREE.CircleGeometry(2.38, 24), mSeaWater);
  seaWater.rotation.x = -Math.PI / 2;
  seaWater.position.set(seaX, altarY + 3.25, seaZ);
  group.add(seaWater);
  // Circular bronze plinth pad + 12 bronze oxen in 4 cardinal clusters of 3 (facing N, E, S, W!)
  const seaBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.85, 0.35, 20), mats.limestoneDark);
  seaBase.position.set(seaX, altarY + 0.175, seaZ);
  seaBase.receiveShadow = true;
  group.add(seaBase);
  for (let card = 0; card < 4; card += 1) {
    const baseAng = card * (Math.PI * 0.5);
    for (const spread of [-0.34, 0, 0.34]) {
      const ang = baseAng + spread;
      const ox = seaX + Math.cos(ang) * 1.85;
      const oz = seaZ + Math.sin(ang) * 1.85;
      const rot = -ang;
      // Ox body, raised chest/neck, horned head facing outward, 4 legs
      batcher.add(group, createWorldScaledBoxGeometry(1.15, 0.62, 0.56, 1), ox, altarY + 1.0, oz, mats.bronze, rot);
      batcher.add(group, createWorldScaledBoxGeometry(0.42, 0.55, 0.44, 1), ox + Math.cos(ang) * 0.5, altarY + 1.25, oz + Math.sin(ang) * 0.5, mats.bronze, rot);
      batcher.add(group, createWorldScaledBoxGeometry(0.38, 0.32, 0.36, 1), ox + Math.cos(ang) * 0.78, altarY + 1.38, oz + Math.sin(ang) * 0.78, mats.bronze, rot);
      for (const lx of [-0.38, 0.36]) {
        for (const lz of [-0.18, 0.18]) {
          const wx = ox + lx * Math.cos(rot) + lz * Math.sin(rot);
          const wz = oz - lx * Math.sin(rot) + lz * Math.cos(rot);
          batcher.add(group, createWorldScaledBoxGeometry(0.14, 0.68, 0.14, 1), wx, altarY + 0.65, wz, mats.bronze, rot);
        }
      }
    }
  }

  // 10 Wheeled Bronze Lavers (5 North, 5 South, 1 Kgs 7:27-39): REAL wheels, axles, framed stands & water basins!
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.95, 6);
  axleGeo.rotateX(Math.PI / 2);
  const basinProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.08),
    new THREE.Vector2(0.92, 0.55),
    new THREE.Vector2(1.06, 0.85),
    new THREE.Vector2(0.94, 0.88),
    new THREE.Vector2(0.76, 0.48),
    new THREE.Vector2(0.0, 0.25),
  ];
  const basinGeo = new THREE.LatheGeometry(basinProfile, 14);
  const laverWaterGeo = new THREE.CircleGeometry(0.86, 14);
  laverWaterGeo.rotateX(-Math.PI / 2);

  const wheelsIm = new THREE.InstancedMesh(wheelGeo, mats.bronze, 40);
  const axlesIm = new THREE.InstancedMesh(axleGeo, mats.bronze, 20);
  const basinsIm = new THREE.InstancedMesh(basinGeo, mats.bronze, 10);
  const lWatersIm = new THREE.InstancedMesh(laverWaterGeo, mSeaWater, 10);
  wheelsIm.castShadow = true;
  basinsIm.castShadow = true;
  const ld = new THREE.Object3D();
  let wi = 0;
  let ai = 0;
  let bi = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const lx = tx - 8 + i * 6.4;
      const lz = tz + side * 14.5;
      // Framed paneled bronze carriage box seated above axles
      batcher.add(group, createWorldScaledBoxGeometry(1.72, 1.32, 1.56, 2), lx, altarY + 1.15, lz, mats.bronze);
      batcher.add(group, createWorldScaledBoxGeometry(1.88, 0.16, 1.72, 2), lx, altarY + 1.82, lz, mats.bronze);
      for (const ax of [-0.68, 0.68]) {
        ld.position.set(lx + ax, altarY + 0.42, lz);
        ld.rotation.set(0, 0, 0);
        ld.scale.set(1, 1, 1);
        ld.updateMatrix();
        axlesIm.setMatrixAt(ai++, ld.matrix);
        for (const wz of [-0.94, 0.94]) {
          ld.position.set(lx + ax, altarY + 0.42, lz + wz);
          ld.updateMatrix();
          wheelsIm.setMatrixAt(wi++, ld.matrix);
        }
      }
      ld.position.set(lx, altarY + 1.86, lz);
      ld.updateMatrix();
      basinsIm.setMatrixAt(bi, ld.matrix);
      ld.position.set(lx, altarY + 2.58, lz);
      ld.updateMatrix();
      lWatersIm.setMatrixAt(bi, ld.matrix);
      bi += 1;
    }
  }
  wheelsIm.instanceMatrix.needsUpdate = true;
  axlesIm.instanceMatrix.needsUpdate = true;
  basinsIm.instanceMatrix.needsUpdate = true;
  lWatersIm.instanceMatrix.needsUpdate = true;
  group.add(wheelsIm, axlesIm, basinsIm, lWatersIm);

  // Royal quarter south of the temple (1 Kgs 7:1-12): great court, halls and the cedar hall.
  // Measures of the Forest house come from the text; the arrangement is conjectural.
  if (opts.includeSolomonPalace) {
    const palX = cx - 4;
    const palZ = cz + 126;
    const palY = heightFn(palX, palZ);
    const topY = palY + 6.2;
    batcher.add(group, createWorldScaledBoxGeometry(92, 24, 82, 9), palX - 10, palY - 6, palZ + 12, mats.limestoneDark);
    batcher.add(group, createWorldScaledBoxGeometry(91, 0.3, 81, 7.5), palX - 10, topY - 0.05, palZ + 12, courtMat);
    const gx = palX - 10;
    const gz = palZ + 12;
    for (const e of [-1, 1]) {
      batcher.add(group, createWorldScaledBoxGeometry(92, 1.5, 0.9, 5), gx, topY + 0.7, gz + e * 40.5, mats.limestone);
      batcher.add(group, createWorldScaledBoxGeometry(0.9, 1.5, 80, 5), gx + e * 45.5, topY + 0.7, gz, mats.limestone);
    }
    const rm = { ashlar: mats.limestoneDark, ashlarLight: mats.limestone, cedar: mats.cedar, roof: mRoof, dark: mDark };
    const range = (x: number, z: number, w: number, d: number, h: number, wall: THREE.Material) =>
      addFlatRoofRange(group, batcher, rm, { x: gx + x, z: gz + z, w, d, h, y: topY, wall });
    range(20, -24, 24, 16, 9.5, mats.limestone); // hall of judgement
    range(-22, -29, 36, 9, 6.4, mats.plaster); // king's house
    range(-35.5, -12, 9, 25, 6.4, mats.plaster);
    range(36, 2, 12, 24, 6.8, mats.plaster); // house of Pharaoh's daughter
    // Porch of pillars before the hall of judgement (7:6)
    const shaft = (h: number, rad: number) => {
      const g = new THREE.CylinderGeometry(rad * 0.9, rad, h, 8);
      return g;
    };
    for (let i = 0; i < 6; i += 1) {
      const x = gx + 9.6 + i * 4.2;
      batcher.add(group, shaft(6.2, 0.42), x, topY + 3.1, gz - 11.4, mats.cedar);
      batcher.add(group, createWorldScaledBoxGeometry(1.5, 0.5, 1.2, 3), x, topY + 6.4, gz - 11.4, mats.cedar);
    }
    batcher.add(group, createWorldScaledBoxGeometry(24.4, 0.8, 5.4, 5), gx + 20, topY + 7, gz - 13.4, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(24.8, 0.4, 5.8, 5), gx + 20, topY + 7.6, gz - 13.4, mRoof);
    batcher.add(group, createWorldScaledBoxGeometry(4, 5.4, 0.3, 3), gx + 20, topY + 2.7, gz - 15.9, mats.cedar);

    // House of the Forest of Lebanon: open to the south, its pillars like a cedar wood
    const F = FOREST_OF_LEBANON;
    const fx = gx - 10;
    const fz = gz + 22;
    const fh = F.heightM - 2.2;
    batcher.add(group, createWorldScaledBoxGeometry(F.lengthM + 2, 0.5, F.widthM + 2, 6), fx, topY + 0.25, fz, mats.limestone);
    const y0 = topY + 0.5;
    batcher.add(group, createWorldScaledBoxGeometry(F.lengthM, fh, 1.3, 6), fx, y0 + fh / 2, fz - F.widthM / 2 + 0.65, mats.limestone);
    for (const e of [-1, 1]) {
      batcher.add(group, createWorldScaledBoxGeometry(1.3, fh, F.widthM - 1.3, 6), fx + e * (F.lengthM / 2 - 0.65), y0 + fh / 2, fz + 0.65, mats.limestone);
      for (let st = 0; st < 3; st += 1) for (let i = 0; i < 4; i += 1) {
        batcher.add(group, createWorldScaledBoxGeometry(0.14, 1.5, 1.1, 2), fx + e * (F.lengthM / 2 + 0.03), y0 + 2.6 + st * 3.5, fz - 7.6 + i * 5.2, mDark);
      }
    }
    const pillars = new THREE.InstancedMesh(shaft(fh, 0.5), mats.cedar, F.rows * F.perRow);
    pillars.name = 'forest-of-lebanon-pillars';
    const mx = new THREE.Matrix4();
    for (let q = 0; q < F.rows; q += 1) {
      const z = fz + F.widthM / 2 - 1 - q * 7;
      for (let i = 0; i < F.perRow; i += 1) {
        const x = fx - F.lengthM / 2 + 2.6 + (i * (F.lengthM - 5.2)) / (F.perRow - 1);
        mx.makeTranslation(x, y0 + fh / 2, z);
        pillars.setMatrixAt(q * F.perRow + i, mx);
        if (q === 0) batcher.add(group, createWorldScaledBoxGeometry(1.7, 0.55, 1.1, 3), x, y0 + fh - 0.3, z, mats.cedar);
      }
      batcher.add(group, createWorldScaledBoxGeometry(F.lengthM - 1, 0.7, 0.9, 5), fx, y0 + fh + 0.3, z, mats.cedar);
    }
    pillars.instanceMatrix.needsUpdate = true;
    pillars.castShadow = true;
    pillars.receiveShadow = true;
    group.add(pillars);
    batcher.add(group, createWorldScaledBoxGeometry(F.lengthM + 1, 0.5, F.widthM + 1, 6), fx, y0 + fh + 0.85, fz, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(F.lengthM + 1.2, 0.4, F.widthM + 1.2, 6), fx, y0 + fh + 1.3, fz, mRoof);
    for (const e of [-1, 1]) {
      batcher.add(group, createWorldScaledBoxGeometry(F.lengthM + 1.2, 0.7, 0.5, 5), fx, y0 + fh + 1.8, fz + e * (F.widthM / 2 + 0.35), mats.limestone);
      batcher.add(group, createWorldScaledBoxGeometry(0.5, 0.7, F.widthM, 5), fx + e * (F.lengthM / 2 + 0.35), y0 + fh + 1.8, fz, mats.limestone);
    }
    for (let i = 0; i < 24; i += 1) batcher.add(group, createWorldScaledBoxGeometry(0.3, 0.3, 0.7, 2), fx - 23 + i * 2, y0 + fh + 0.75, fz + F.widthM / 2 + 0.6, mats.cedar);
  }

  if (opts.courtLife) {
    // Worn paving: single slabs a little lighter, darker or sunken, and two stone drains
    let seed = 77;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const floor = courtY + 1.2;
    for (let i = 0; i < 150; i += 1) {
      const x = cx - 66 + rand() * 132;
      const z = cz - 74 + rand() * 148;
      if (Math.abs(z - tz) < 14 && x < altarX + 16 && x > tx - 24) continue;
      const w = 1.3 + Math.floor(rand() * 3) * 0.65;
      batcher.add(group, createWorldScaledBoxGeometry(w, 0.05, 1.25, 7, true), x, floor + 0.03, z, [mats.limestoneDark, mats.limestone, mRoof][i % 3]);
    }
    for (const e of [-1, 1]) {
      batcher.add(group, createWorldScaledBoxGeometry(62, 0.06, 0.55, 5, true), cx + 38, floor + 0.05, tz + e * 20, mDark);
      for (const q of [-0.5, 0.5]) batcher.add(group, createWorldScaledBoxGeometry(62, 0.16, 0.3, 5, true), cx + 38, floor + 0.08, tz + e * 20 + q * 0.9, mats.limestoneDark);
    }
    // Tethering posts for the animals near the tables
    for (let i = 0; i < 6; i += 1) {
      batcher.add(group, createWorldScaledBoxGeometry(0.22, 1.3, 0.22, 1), cx + 22 + i * 4, floor + 0.65, cz - 44, mats.cedar);
    }
  }

  return {
    altarPos: [altarX, altarY + 6.4, tz],
    courtY: courtY + 1.2,
  };
}
