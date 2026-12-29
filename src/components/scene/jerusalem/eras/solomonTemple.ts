import * as THREE from 'three';
import {
  StaticBoxBatcher,
  createFlutedColumnGeometry,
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
}

/**
 * Shared First Temple builder reused by both Solomon (BC 950) and Hezekiah (BC 701).
 * All static boxes go through `StaticBoxBatcher` so draw calls stay ultra-low.
 */
export function addFirstTempleComplex(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  heightFn: (x: number, z: number) => number,
  mats: FirstTempleMaterials,
  opts: FirstTempleOptions = {},
): { altarPos: [number, number, number]; courtY: number } {
  const cx = FIRST_TEMPLE_DIMENSIONS.centerX;
  const cz = FIRST_TEMPLE_DIMENSIONS.centerZ;
  const courtY = Math.max(heightFn(cx, cz), 144.2);

  // Raised Solomonic temple terrace plinth (pre-Herodian axis, NO +8 deg skew)
  const platW = 148;
  const platL = 172;
  batcher.add(
    group,
    createWorldScaledBoxGeometry(platW, 18, platL, 16),
    cx,
    courtY - 9,
    cz,
    mats.limestoneDark,
  );
  // Inner court pavement slab
  batcher.add(
    group,
    createWorldScaledBoxGeometry(92, 1.2, 86, 12),
    cx + 4,
    courtY + 0.6,
    cz,
    mats.plaster,
  );

  // Low inner courtyard parapet wall seated flush on the terrace plinth (zero floating!)
  if (opts.includeCourtWall !== false) {
    const wallH = 4.6;
    const wallY = courtY + wallH * 0.5;
    batcher.add(group, createWorldScaledBoxGeometry(platW, wallH, 2.2, 12), cx, wallY, cz - platL * 0.5 + 1.1, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(platW, wallH, 2.2, 12), cx, wallY, cz + platL * 0.5 - 1.1, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(2.2, wallH, platL, 12), cx - platW * 0.5 + 1.1, wallY, cz, mats.limestone);
    // East wall split for main approach gate
    batcher.add(group, createWorldScaledBoxGeometry(2.2, wallH, 68, 10), cx + platW * 0.5 - 1.1, wallY, cz - 52, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(2.2, wallH, 68, 10), cx + platW * 0.5 - 1.1, wallY, cz + 52, mats.limestone);
    // Gatehouse flanking towers extended flush onto plinth
    const towerH = wallH + 5.7;
    batcher.add(group, createWorldScaledBoxGeometry(7, towerH, 9, 6), cx + platW * 0.5 - 2, courtY + towerH * 0.5 - 0.6, cz - 16, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(7, towerH, 9, 6), cx + platW * 0.5 - 2, courtY + towerH * 0.5 - 0.6, cz + 16, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(7, 2.2, 24, 6), cx + platW * 0.5 - 2, courtY + towerH - 0.2, cz, mats.cedar);
  }

  // First Temple main house (60 x 20 x 30 cubits, East-facing porch at +X)
  const tx = cx - 18;
  const tz = cz;
  const floorY = courtY + 1.2 + 2.4;
  const { lengthM: len, widthM: wid, heightM: hgt, pillarHeightM: pilH } = FIRST_TEMPLE_DIMENSIONS;

  // Stepped stone foundation platform (10 eastern steps)
  batcher.add(group, createWorldScaledBoxGeometry(len + 12, 2.4, wid + 10, 6), tx + 2, courtY + 2.4, tz, mats.limestoneDark);
  for (let s = 0; s < 6; s += 1) {
    batcher.add(
      group,
      createWorldScaledBoxGeometry(1.1, 0.42, 11.5, 4),
      tx + len * 0.5 + 8.5 + s * 1.0,
      floorY - 0.2 - s * 0.38,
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

  // Three-story side chambers (yatsia) flanking N, S, and W walls (1 Kgs 6:5-6)
  for (let tier = 0; tier < 3; tier += 1) {
    const chDepth = 2.6 + tier * 0.55;
    const chY = floorY + tier * 2.9 + 1.4;
    batcher.add(group, createWorldScaledBoxGeometry(len - 1.5, 2.7, chDepth, 5), tx - 0.6, chY, tz - wid * 0.5 - chDepth * 0.5, mats.limestoneDark);
    batcher.add(group, createWorldScaledBoxGeometry(len - 1.5, 2.7, chDepth, 5), tx - 0.6, chY, tz + wid * 0.5 + chDepth * 0.5, mats.limestoneDark);
    batcher.add(group, createWorldScaledBoxGeometry(chDepth, 2.7, wid + chDepth * 2, 5), tx - len * 0.5 - chDepth * 0.5, chY, tz, mats.limestoneDark);
  }

  // Jachin (right/south) & Boaz (left/north) bronze pillars (18 cubits ~8.7m, 1 Kgs 7:15)
  const pillarGeo = createFlutedColumnGeometry(0.88, pilH, 10);
  const pillarX = porchX + 4.4;
  const pSouth = new THREE.Mesh(pillarGeo, mats.bronze);
  pSouth.position.set(pillarX, floorY + pilH * 0.5, tz + 3.4);
  pSouth.castShadow = true;
  group.add(pSouth);
  const pNorth = new THREE.Mesh(pillarGeo, mats.bronze);
  pNorth.position.set(pillarX, floorY + pilH * 0.5, tz - 3.4);
  pNorth.castShadow = true;
  group.add(pNorth);
  // Decorative capitals (5 cubits ~2.4m)
  for (const pz of [tz - 3.4, tz + 3.4]) {
    batcher.add(group, createWorldScaledBoxGeometry(2.1, 1.9, 2.1, 2), pillarX, floorY + pilH + 0.9, pz, mats.bronze);
    batcher.add(group, createWorldScaledBoxGeometry(2.4, 0.45, 2.4, 2), pillarX, floorY + pilH + 2.0, pz, mats.gold);
  }

  // Great Bronze Altar (20x20x10 cubits ~= 9.6x9.6x4.8m, 2 Chr 4:1)
  const altarX = tx + len * 0.5 + 24;
  const altarY = courtY + 1.2;
  batcher.add(group, createWorldScaledBoxGeometry(10.6, 1.0, 10.6, 4), altarX, altarY + 0.5, tz, mats.limestoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(9.6, 4.2, 9.6, 4), altarX, altarY + 3.1, tz, mats.bronze);
  batcher.add(group, createWorldScaledBoxGeometry(10.0, 0.65, 10.0, 4), altarX, altarY + 5.2, tz, mats.bronze);
  // Four corner horns
  for (const hx of [-4.5, 4.5]) {
    for (const hz of [-4.5, 4.5]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.75, 1.1, 0.75, 2), altarX + hx, altarY + 5.9, tz + hz, mats.bronze);
    }
  }
  // West/south access ramp
  batcher.add(group, createWorldScaledBoxGeometry(6.8, 1.6, 4.2, 3), altarX + 7.2, altarY + 1.1, tz, mats.limestone);

  // Brazen Sea (Yam) supported by 12 stylized bronze oxen (SE corner of sanctuary, 1 Kgs 7:23-26)
  const seaX = tx + len * 0.5 + 13;
  const seaZ = tz + 14;
  const seaBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.1, 2.2, 14), mats.bronze);
  seaBowl.position.set(seaX, altarY + 2.5, seaZ);
  seaBowl.castShadow = true;
  group.add(seaBowl);
  // 12 stylized bronze oxen blocks arranged radially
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
    for (let i = 0; i < 6; i += 1) {
      batcher.add(group, createWorldScaledBoxGeometry(1.4, 9.5, 1.4, 3), palX - 38 + i * 5.6, palY + 10.5, palZ + 42, mats.cedar);
    }
  }

  return {
    altarPos: [altarX, altarY + 6.4, tz],
    courtY: courtY + 1.2,
  };
}
