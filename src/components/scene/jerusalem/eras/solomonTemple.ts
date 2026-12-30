import * as THREE from 'three';
import {
  StaticBoxBatcher,
  createClassicalColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';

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

export interface FirstTempleMaterials {
  limestone: THREE.Material;
  limestoneDark: THREE.Material;
  cedar: THREE.Material;
  gold: THREE.Material;
  bronze: THREE.Material;
  plaster: THREE.Material;
}

export interface FirstTempleOptions {
  includeSolomonPalace?: boolean;
  includeCourtWall?: boolean;
  damagedTrim?: boolean;
  quality?: 'standard' | 'cinematic';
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
  // Inner court pavement slab
  batcher.add(
    group,
    createWorldScaledBoxGeometry(92, 1.2, 86, 10),
    cx + 4,
    courtY + 0.6,
    cz,
    mats.plaster,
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
  }

  // First Temple main house (60 x 20 x 30 cubits, East-facing porch at +X)
  const tx = cx - 18;
  const tz = cz;
  const floorY = courtY + 1.2 + 2.4;
  const { lengthM: len, widthM: wid, heightM: hgt, pillarHeightM: pilH } = FIRST_TEMPLE_DIMENSIONS;

  // Stepped stone foundation platform (solid grounded eastern steps down to courtY + 1.2!)
  batcher.add(group, createWorldScaledBoxGeometry(len + 12, 2.4, wid + 10, 6), tx + 2, courtY + 2.4, tz, mats.limestoneDark);
  for (let s = 0; s < 6; s += 1) {
    const stepTop = floorY - s * 0.38;
    const stepH = Math.max(0.42, stepTop - (courtY + 1.2));
    batcher.add(
      group,
      createWorldScaledBoxGeometry(1.1, stepH, 11.5, 4),
      tx + len * 0.5 + 8.5 + s * 1.0,
      courtY + 1.2 + stepH * 0.5,
      tz,
      mats.limestone,
    );
  }

  // Main sanctuary body (dressed ashlar with cedar trim & gold parapet/roof accent)
  batcher.add(group, createWorldScaledBoxGeometry(len, hgt, wid, 6), tx, floorY + hgt * 0.5, tz, mats.limestone);
  batcher.add(group, createWorldScaledBoxGeometry(len + 0.5, 1.2, wid + 0.5, 6), tx, floorY + hgt + 0.6, tz, mats.cedar);
  batcher.add(group, createWorldScaledBoxGeometry(len - 1.2, 0.7, wid - 1.2, 6), tx, floorY + hgt + 1.35, tz, mats.gold);

  // Eastern porch (Ulam, 10 cubits deep = ~4.8m)
  const porchX = tx + len * 0.5 + 2.4;
  batcher.add(group, createWorldScaledBoxGeometry(4.8, hgt * 0.92, wid + 1.2, 5), porchX, floorY + hgt * 0.46, tz, mats.limestone);
  batcher.add(group, createWorldScaledBoxGeometry(0.4, hgt * 0.58, 5.0, 4), porchX + 2.5, floorY + hgt * 0.29, tz, mats.gold);

  // Three-story side chambers (yatsia, 1 Kgs 6:5-6): FLUSH vertical exterior wall!
  // Horizontal cedar string-course bands separate the 3 stories on the exterior facade.
  const chDepth = 3.2;
  batcher.add(group, createWorldScaledBoxGeometry(len - 1.2, 8.7, chDepth, 6), tx - 0.6, floorY + 4.35, tz - wid * 0.5 - chDepth * 0.5, mats.limestoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(len - 1.2, 8.7, chDepth, 6), tx - 0.6, floorY + 4.35, tz + wid * 0.5 + chDepth * 0.5, mats.limestoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(chDepth, 8.7, wid + chDepth * 2, 6), tx - len * 0.5 - chDepth * 0.5, floorY + 4.35, tz, mats.limestoneDark);
  for (let band = 1; band <= 3; band += 1) {
    const by = floorY + band * 2.9;
    batcher.add(group, createWorldScaledBoxGeometry(len - 0.9, 0.35, chDepth + 0.25, 4), tx - 0.6, by, tz - wid * 0.5 - chDepth * 0.5, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(len - 0.9, 0.35, chDepth + 0.25, 4), tx - 0.6, by, tz + wid * 0.5 + chDepth * 0.5, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(chDepth + 0.25, 0.35, wid + chDepth * 2 + 0.2, 4), tx - len * 0.5 - chDepth * 0.5, by, tz, mats.cedar);
  }

  // Jachin (right/south) & Boaz (left/north) bronze pillars with REAL fluting, entasis & proto-aeolic capitals!
  const pillarGeo = createClassicalColumnGeometry('proto-aeolic', 0.92, pilH + 2.0, quality);
  const pillarX = porchX + 4.4;
  for (const pz of [tz - 3.4, tz + 3.4]) {
    const p = new THREE.Mesh(pillarGeo, mats.bronze);
    p.position.set(pillarX, floorY + (pilH + 2.0) * 0.5, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
  }

  // Great Bronze Altar (20x20x10 cubits ~= 9.6x9.6x4.8m, 2 Chr 4:1)
  const altarX = tx + len * 0.5 + 24;
  const altarY = courtY + 1.2;
  batcher.add(group, createWorldScaledBoxGeometry(10.6, 1.0, 10.6, 4), altarX, altarY + 0.5, tz, mats.limestoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(9.6, 4.2, 9.6, 4), altarX, altarY + 3.1, tz, mats.bronze);
  batcher.add(group, createWorldScaledBoxGeometry(10.0, 0.65, 10.0, 4), altarX, altarY + 5.2, tz, mats.bronze);
  for (const hx of [-4.5, 4.5]) {
    for (const hz of [-4.5, 4.5]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.75, 1.1, 0.75, 2), altarX + hx, altarY + 5.9, tz + hz, mats.bronze);
    }
  }
  batcher.add(group, createWorldScaledBoxGeometry(6.8, 1.6, 4.2, 3), altarX + 7.2, altarY + 1.1, tz, mats.limestone);

  // Brazen Sea (Yam) supported by 12 stylized bronze oxen (1 Kgs 7:23-26)
  const seaX = tx + len * 0.5 + 13;
  const seaZ = tz + 14;
  const seaBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.0, 2.3, 20), mats.bronze);
  seaBowl.position.set(seaX, altarY + 2.55, seaZ);
  seaBowl.castShadow = true;
  group.add(seaBowl);
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2;
    batcher.add(
      group,
      createWorldScaledBoxGeometry(0.7, 1.4, 1.2, 1),
      seaX + Math.cos(ang) * 1.9,
      altarY + 0.7,
      seaZ + Math.sin(ang) * 1.9,
      mats.bronze,
      -ang,
    );
  }

  // 10 Wheeled Bronze Lavers (5 North, 5 South, 1 Kgs 7:27-39)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const lx = tx - 8 + i * 6.4;
      const lz = tz + side * 14.5;
      batcher.add(group, createWorldScaledBoxGeometry(1.9, 1.8, 1.9, 2), lx, altarY + 1.1, lz, mats.bronze);
      batcher.add(group, createWorldScaledBoxGeometry(2.1, 0.35, 2.1, 2), lx, altarY + 2.2, lz, mats.gold);
    }
  }

  // Solomon's Palace complex & House of the Forest of Lebanon (south of Temple platform)
  if (opts.includeSolomonPalace) {
    const palX = cx - 4;
    const palZ = cz + 126;
    const palY = heightFn(palX, palZ);
    // Deep terrace foundation covering BOTH palace & Forest of Lebanon wing (palZ + 44!)
    batcher.add(group, createWorldScaledBoxGeometry(92, 24, 82, 12), palX - 10, palY - 6, palZ + 12, mats.limestoneDark);
    batcher.add(group, createWorldScaledBoxGeometry(50, 12, 34, 8), palX, palY + 12, palZ - 4, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(52, 1.4, 36, 8), palX, palY + 18.6, palZ - 4, mats.cedar);
    // House of the Forest of Lebanon colonnade wing (1 Kgs 7:2)
    batcher.add(group, createWorldScaledBoxGeometry(38, 10, 22, 6), palX - 24, palY + 11, palZ + 30, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(40, 1.2, 24, 6), palX - 24, palY + 16.6, palZ + 30, mats.limestone);
    const cedarColGeo = createClassicalColumnGeometry('proto-aeolic', 0.68, 9.6, quality);
    const cedarCols = new THREE.InstancedMesh(cedarColGeo, mats.cedar, 6);
    const d = new THREE.Object3D();
    for (let i = 0; i < 6; i += 1) {
      d.position.set(palX - 38 + i * 5.6, palY + 10.8, palZ + 42);
      d.updateMatrix();
      cedarCols.setMatrixAt(i, d.matrix);
    }
    cedarCols.instanceMatrix.needsUpdate = true;
    cedarCols.castShadow = true;
    group.add(cedarCols);
  }

  return {
    altarPos: [altarX, altarY + 6.4, tz],
    courtY: courtY + 1.2,
  };
}
