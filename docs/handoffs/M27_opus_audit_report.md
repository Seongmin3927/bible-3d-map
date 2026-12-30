# M27 Independent Audit — Opus 5.6 (`claude-opus-5-6`)

> Session ID: `fb1d7221-8496-47d5-8fd0-eded63ffddf0`
> Tool: `ask_opus.ps1 -Model claude-opus-5-6 -Mode read-only`
> Audited commit: `17d465d` (Duration: 3m56s)

This was a static read of the source only. I didn't run tests, builds or a renderer. Measurements marked "computed" are hand-derived from the source constants and exclude terrain noise.

## 1. Verdict: **FAIL**
0 P0, 9 P1, 14 P2.

## 2. Findings

`SF` = `shared/sharedFortification.ts`

### P1

| ID | Sev | File:Line | Category | Issue | Concrete fix |
|---|---|---|---|---|---|
| 1 | P1 | `SF:513-522` | Gates | **`mDark` seals every gate.** The solid box is `openW-0.3` × `openH-0.1` × 65% of wall thickness, centred in the passage. The "real pass-through" is a black plug. | Delete the box. Use thin dark jamb and soffit liners if you want shadow. |
| 2 | P1 | `SF:397-402` | Gates | **Openings are carved by whole segments, chosen by midpoint.** Stations are not inserted at the gate edges, so wall stays inside the opening. Computed for 6.2 m Nehemiah openings: 양문 is blocked for about 2.7 m, 동문 about 2.8 m and 분문 about 1.7 m. | Insert stations at `s0` and `s1` of each gate span, then skip exactly the segments between them. |
| 3 | P1 | `SF:123-157, 336-345`; `nehemiahWorld.ts:61`; `davidWorld.ts:101`; `solomonWorld.ts:98` | Gates | **Gates placed on path vertices use only the incoming segment's tangent.** 샘문 (-12, 745) sits on a turn of about 134°. One tower juts past the apex with a gap to the outgoing wall, and the passage runs from outside to outside. The David and Solomon south gates sit on turns of about 94° and 98°. | Move these gates at least 10 m along a straight segment, or add a short straight gate segment to the path. Reject gates too close to a sharp vertex. |
| 4 | P1 | `hezekiahWorld.ts:35-48, 101`; `SF:238, 397-407` | Sweep / closure | **`closed: true` is used on a path whose ends are 152 m apart.** (76, 62) is dropped and one unsampled segment spans about 152 m from about (76, 67) to (-76, 62). This is the long-slab regression M27 set out to remove. It walls the temple off from the palace and city. Its UVs cover only about 0.67 tile, so the texture smears. | Set `closed: false`, as Solomon does. In the builder, resample the closing edge or throw if `closed` is set and the endpoints differ. |
| 5 | P1 | `sharedRocks.ts:177-188`; `davidWorld.ts:75, 111` | Winding | **Stepped Stone risers are wound backwards.** `(p1-p0)×(p2-p0)` points to −X, into the hill, and `mFieldstoneAO` is `FrontSide`. From the Kidron side and the default David camera, the risers are culled and the treads appear to float. | Swap the riser vertex order to `[z1, z0, z0, z1]` with matching UVs. Assert that riser normals have x > 0. |
| 6 | P1 | `sharedMasonry.ts:300-305` | Normal map | **The green channel is inverted.** `dy` is measured down the canvas, but `CanvasTexture` defaults to `flipY = true`, so V runs up. Three.js expects +Y, which here is `+dy`; the code writes `-dy`. Horizontal joints are lit upside down in all four BC eras. | Encode `+dy` in G, or negate `normalScale.y`. |
| 7 | P1 | `SF:681-727, 523-532` | Grounding | **Scaffolds and thresholds use the centreline height while sitting well off it.** Computed at Nehemiah station 119 (about (82, 284), slope about 0.53): poles float about 1.4 m and ladders about 2 m. The flat threshold slab reaches 6.85 m outward and can also hang on steep slopes. | Sample `getH` at each pole, ladder foot and slab corner. Extend each part to the lowest sample minus a skirt. |
| 8 | P1 | `JerusalemSceneEntry.tsx:61, 124`; `hezekiahWorld.ts:236-238` | Function | **The "앗수르 진영 강조" toggle has no immediate effect.** `eventLight` is computed once at build, and `worldKey` does not include `siegeFocus`. The button shows ON, but the light changes only after an unrelated rebuild. | Make `eventLight` a getter that calls `getSiegeHighlight()`. This avoids a rebuild. |
| 9 | P1 | `SF:348-349`; `fortification.test.ts:93-109` | Test validity | **The gate regression test cannot fail on geometry.** `distToWallM: 0` and `hasOpening: true` are hard-coded, then asserted. This hides P1-1 to P1-3. The height gate checks stations only, so it also misses P1-4. | Report the real `proj.dist`. Raycast through each passage, and assert a maximum distance between adjacent stations, including the closing edge. |

### P2

| ID | Sev | File:Line | Category | Issue | Concrete fix |
|---|---|---|---|---|---|
| 10 | P2 | `SF:384-391` | Miter | Lower offsets use `half + batter*s`, while the top uses `half*s`. At 90° corners the top overhangs the batter by about 0.46 m. | Use `(half + batter) * s` throughout. |
| 11 | P2 | `SF:396-437` | Normals / caps | Profile vertices are shared across hard edges, so the wall top and parapet shade as rounded. Open ends are uncapped, which exposes Solomon's at (±76, 62). | Duplicate vertices at hard edges and add end caps. |
| 12 | P2 | `SF:453, 590-649` | UV scale | Instanced towers, buttresses and merlons use 0–1 UVs. A tower about 24 m tall gets one texture tile, and so does a 1.45 m merlon. | Use world-scaled UVs per type, or scale UVs by instance size. |
| 13 | P2 | `sharedGeometry.ts:234` | Normals | `computeVertexNormals()` runs on non-indexed merged geometry, which replaces the smooth column normals with flat facets. | Remove the call. The parts already carry normals. |
| 14 | P2 | `sharedGeometry.ts:170-171`; `jerusalemArchitecture.ts:184, 198` | Columns | There are only about 2.3–2.9 radial segments per flute in most cases (AD 30: 32 segments for 14 flutes), giving uneven flutes. | Use `radialSegments = flutes * 4`. |
| 15 | P2 | `hezekiahWorld.ts:132-139` | Placement | Demolished house `i=0` at (-406, 273) is about 2.1 m from the centreline of a wall with a 3.5 m half-thickness, so it is embedded. Bases sit only about 0.45 m below the centre height. | Offset along the wall's inward normal and use the lowest corner height. |
| 16 | P2 | `davidWorld.ts:130-131`; `hezekiahWorld.ts:152-153`; `solomonWorld.ts:111-112`; `nehemiahWorld.ts:163-164` | Placement | House scatter rectangles extend past the tapering southern walls, so houses can land in or outside them. Hezekiah's has the largest overlap. | Reject points outside the wall polygon or within footprint radius plus wall clearance. |
| 17 | P2 | `hezekiahWorld.ts:184-186` | Placement | The Siloam water box reaches z=832 and cuts through the south wall, which is at about z=828–834 there. | Shrink or shift the pool, or move the wall south. |
| 18 | P2 | `hezekiahWorld.ts:124, 144`; `SF:733-762` | Certainty | The Broad Wall ribbon is amber (`probable`) while its ring is green (`certain`). Gate certainty is never drawn. | Support per-span ribbon colours and gate colours. |
| 19 | P2 | `nehemiahWorld.ts:210`; `SF:784-805`; `jerusalemArchitecture.ts:1085` | Certainty | Flat rings ignore terrain. The 145 m west-ruins ring is buried about 26 m on the west and floats about 31 m on the east (computed). The Herod ring overhangs the 280 m wide platform. | Drape ring vertices on `getH`. Use a rectangular outline for the Temple Mount. |
| 20 | P2 | `davidWorld.ts:110-112` | Certainty | The Stepped Stone Structure has no `disputed` marker of its own. | Add a `disputed` beacon there. |
| 21 | P2 | `solomonTemple.ts:87-92, 117-126` | Fidelity | The 1 Kgs 6:36 wall is one stone box, a cedar beam, then an extra stone coping, not three visible courses plus cedar. Porch steps are thin slabs with empty space beneath. | Model three stone courses and one cedar course, and drop the coping. Extend each step down to the pavement. |
| 22 | P2 | `nehemiahWorld.ts:47, 56-66`; `solomonWorld.ts:98` | Text | "ALL 9 Nehemiah 3 gates" omits 옛 문 (Neh 3:6). "남편 샘문" can read as "husband". | Add 옛 문 or say "9 of the gates". Use "남쪽 문". |
| 23 | P2 | `JerusalemSceneEntry.tsx:124`; `SF:362, 445` | Performance | Toggling 고증 보기 rebuilds the whole world and its textures. Each fortification also generates the same texture set twice. | Build overlays once and toggle `visible`. Share textures between `wallMat` and `accentMat`. |

## 3. Checklist summary

1. **Geometry, grounding and gates: FAIL.**
   - Outward normal signs are correct for all four BC circuits, and station heights are clamped.
   - The Broad Wall is continuous with the circuit at 7.0 m. The circuit's closing edge is the defect.
   - All 9 Nehemiah gates project onto the wall line, but their openings are not clear.
   - The three AD 30 gatehouses pass on alignment: they sit within about 1.6 m of `wallPath`, at matching angles. Their openings are dark boxes, not carved passages.
2. **PBR, disposal and performance: FAIL on normal orientation.**
   - Height-field noise and Sobel sampling wrap correctly, and every `vertexColors` material has a `color` attribute.
   - I found no disposal leak: shared `unitBox`, masonry textures, rings and `cedarCols` are all reached.
   - Existing tests assert fewer than 80 draw calls, but I did not run them. They don't cover Herod in cinematic quality or with certainty on. 60 fps on iPad A16 is unverified.
3. **Fidelity and copyright: mostly PASS, with P2 issues.**
   - There are no Herodian bossed borders on BC eras, temple proportions are correct, there is no +8° skew, and the `yatsia` is flush.
   - The code's certainty levels match the brief, but some are drawn wrongly or not at all.
   - I found no copyright concern in the strings I read.

## 4. Top 2 residual risks

1. **Gate fixes may expose new terrain problems.** Once the black plugs are gone, uphill ground may intrude into passages on the steep eastern slope. Check all 9 Nehemiah gates visually and by raycast.
2. **Masonry will look different after the normal-map fix.** `bumpStrength`, `normalScale` and baked AO were presumably tuned against inverted lighting. Recheck all four BC eras in day and night modes, and profile on a real iPad A16.
