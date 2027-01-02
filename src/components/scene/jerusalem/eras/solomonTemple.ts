import * as THREE from 'three';
import {
  StaticBoxBatcher,
  createClassicalColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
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
    // Ritual court furniture: cedar fuel woodpile, 4 dressed-stone prep tables, 4 bronze incense braziers (0 extra dc!)
    const woodX = cx + 38;
    const woodZ = cz + 26;
    for (let row = 0; row < 3; row += 1) {
      batcher.add(group, createWorldScaledBoxGeometry(6.8 - row * 0.8, 0.85, 3.6 - row * 0.4, 3, true), woodX, courtY + 1.6 + row * 0.82, woodZ, mats.cedar);
    }
    for (const [tbX, tbZ] of [[cx + 26, cz - 26], [cx + 38, cz - 26], [cx + 26, cz - 36], [cx + 38, cz - 36]] as const) {
      batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.28, 2.2, 3, true), tbX, courtY + 2.35, tbZ, mats.limestone);
      batcher.add(group, createWorldScaledBoxGeometry(0.42, 1.0, 1.8, 2, true), tbX - 1.5, courtY + 1.72, tbZ, mats.limestoneDark);
      batcher.add(group, createWorldScaledBoxGeometry(0.42, 1.0, 1.8, 2, true), tbX + 1.5, courtY + 1.72, tbZ, mats.limestoneDark);
    }
    for (const [bzX, bzZ] of [[cx + 12, cz - 9.2], [cx + 12, cz + 9.2], [cx + 26, cz - 9.2], [cx + 26, cz + 9.2]] as const) {
      batcher.add(group, createWorldScaledBoxGeometry(0.55, 1.85, 0.55, 2, true), bzX, courtY + 2.15, bzZ, mats.bronze);
      batcher.add(group, createWorldScaledBoxGeometry(1.05, 0.42, 1.05, 2, true), bzX, courtY + 3.22, bzZ, mats.gold);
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
  batcher.add(group, createWorldScaledBoxGeometry(len + 0.5, 1.2, wid + 0.5, 6), tx, floorY + hgt + 0.6, tz, mats.cedar);
  batcher.add(group, createWorldScaledBoxGeometry(len - 1.2, 0.7, wid - 1.2, 6), tx, floorY + hgt + 1.35, tz, mats.gold);

  // Eastern porch (Ulam, 10 cubits deep = ~4.8m) with articulated double golden doors (NOT a flat gold slab!)
  const porchX = tx + len * 0.5 + 2.4;
  batcher.add(group, createWorldScaledBoxGeometry(4.8, hgt * 0.92, wid + 1.2, 5), porchX, floorY + hgt * 0.46, tz, mats.limestone);
  const doorH = hgt * 0.58;
  const doorW = 4.9;
  const mDoorReveal = new THREE.MeshStandardMaterial({ color: '#1b1410', roughness: 0.96 });
  batcher.add(group, createWorldScaledBoxGeometry(0.45, doorH + 0.4, doorW + 0.8, 3), porchX + 2.38, floorY + doorH * 0.5 + 0.2, tz, mDoorReveal);
  // Left & right golden door leaves with center dark shadow seam + raised rails
  for (const side of [-1, 1]) {
    const leafZ = tz + side * 1.18;
    batcher.add(group, createWorldScaledBoxGeometry(0.28, doorH - 0.15, 2.22, 3), porchX + 2.52, floorY + doorH * 0.5, leafZ, mats.gold);
    for (const ry of [0.2, 0.52, 0.82]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.36, 0.28, 2.08, 2), porchX + 2.56, floorY + doorH * ry, leafZ, mats.bronze);
    }
  }
  // Carved cedar doorframe jambs & lintel cornice
  batcher.add(group, createWorldScaledBoxGeometry(0.75, doorH + 0.6, 0.55, 3), porchX + 2.55, floorY + doorH * 0.5 + 0.2, tz - doorW * 0.5 - 0.25, mats.cedar);
  batcher.add(group, createWorldScaledBoxGeometry(0.75, doorH + 0.6, 0.55, 3), porchX + 2.55, floorY + doorH * 0.5 + 0.2, tz + doorW * 0.5 + 0.25, mats.cedar);
  batcher.add(group, createWorldScaledBoxGeometry(0.95, 0.65, doorW + 1.6, 3), porchX + 2.58, floorY + doorH + 0.52, tz, mats.cedar);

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
  batcher.add(group, createWorldScaledBoxGeometry(9.9, 0.42, 9.9, 4), altarX, altarY + 2.8, tz, mats.gold);
  // 4 raised perimeter bronze coping walls (top = altarY + 5.45) framing hollow recessed hearth cavity
  for (const side of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(10.2, 0.65, 1.0, 4), altarX, altarY + 5.125, tz + side * 4.5, mats.bronze);
    batcher.add(group, createWorldScaledBoxGeometry(1.0, 0.65, 8.2, 4), altarX + side * 4.5, altarY + 5.125, tz, mats.bronze);
  }
  for (const cxOff of [-4.65, 4.65]) {
    for (const czOff of [-4.65, 4.65]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.68, 4.1, 0.68, 2), altarX + cxOff, altarY + 3.1, tz + czOff, mats.gold);
    }
  }
  for (const side of [-1, 1]) {
    for (const rib of [-2.2, 0, 2.2]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.28, 3.5, 0.22, 2), altarX + rib, altarY + 2.95, tz + side * 4.78, mats.gold);
      batcher.add(group, createWorldScaledBoxGeometry(0.22, 3.5, 0.28, 2), altarX + side * 4.78, altarY + 2.95, tz + rib, mats.gold);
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
      batcher.add(group, createWorldScaledBoxGeometry(0.46, 0.62, 0.46, 2), altarX + hx * 0.96, altarY + 6.26, tz + hz * 0.96, mats.gold);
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
      batcher.add(group, createWorldScaledBoxGeometry(0.38, 0.32, 0.36, 1), ox + Math.cos(ang) * 0.78, altarY + 1.38, oz + Math.sin(ang) * 0.78, mats.gold, rot);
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
  const axlesIm = new THREE.InstancedMesh(axleGeo, mats.gold, 20);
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
      batcher.add(group, createWorldScaledBoxGeometry(1.88, 0.16, 1.72, 2), lx, altarY + 1.82, lz, mats.gold);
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
