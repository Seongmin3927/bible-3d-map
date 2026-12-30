# M27.5 Opus 5.6 Multimodal Game-QA Audit Report

## Loop #1 — Build `7caff22` (VERDICT: FAIL · 5.95 / 10 · 0 P0 · 13 P1 · 14 P2)

`SESSION_ID: 9680dad3-eb3f-42a7-82db-6e44d889e32c`

# M27.5 art and QA audit: `7caff22`

**Result: FAIL, 5.95 / 10, with 0 P0 and 13 P1.** The engineering is sound, and gross floating is largely fixed. The visuals are still a clean low-poly prototype, not *Manor Lords*-class.

**Limits of this audit**
- It is read-only. I did not run `npm run check` or the live build, so the test and telemetry figures are yours.
- My viewer showed the PNGs downscaled to 1024 px wide, so I may have missed very fine detail.
- `qa_1` has an aspect ratio of about 1.19, not 1.6, and shows no tris/dc readout. It is not a like-for-like 1280×800 capture.

## 1. Per-screenshot visual inspection log

- **`qa_1` David palace**
  - **Good:** The palace has a readable hierarchy: podium, red-brown colonnade, flanking wings and clerestory. The crenellated wall follows the ridge well.
  - **Flaws:** The grand stair reads as a near-vertical brick ramp with no usable treads. Pale pilasters look like white stripes pasted on dark brown brick. Houses are white boxes on dark brick crates with pointed downhill bottoms. The spine street looks like a ladder of tilted slabs. The olive canopy is smooth, saturated green discs.
- **`qa_2` Herod SE**
  - **Good:** The bastion closes the wall junction, the gate portals are visible, and housing density is the best of the five eras.
  - **Flaws:** The Hulda forecourt is a pale sawtooth barrier with sheer faces, ending in a wedge. The stair masses below the gates read as blank trapezoids. The outer wall drops in abrupt blocks. The Kidron path is a flat white ribbon with a serrated edge at far right.
- **`qa_3` David slope**
  - **Good:** The narrow ridge-city silhouette is clear, and the palace is a strong focal point.
  - **Flaws:** About 36 isolated houses sit on bare sand, with no courtyards, terraces or lanes between them. The Gihon rock is a pale dome beside a blue rectangle. Trees are green dots.
- **`qa_4` Solomon Gihon**
  - **Good:** The pale ashlar differs clearly from David's fieldstone, and the wall and buttress rhythm is good.
  - **Flaws:** The "cliff alcove" is three or four grey boulders on a square deck. The cave mouth is a thin dark slit with no vault. The cross-lane breaks into separate stone cubes with sand between them.
- **`qa_5` Hezekiah, tunnel off**
  - **Good:** The pool is inside the wall, has a coping and visible steps, and houses clear the wall.
  - **Flaws:** The pool is a raised box with a tall exposed downhill face. A small black block sits on its rim. The wellheads are specks, and I could not make out the windlass beams. Housing is very sparse for a refugee-swollen city.
- **`qa_6` Hezekiah, tunnel on**
  - **Good:** The Gihon-to-Siloam route is instantly understandable.
  - **Flaws:** It is a flat, opaque cyan hose on the ground, with no glow or sense of depth. It merges with the wall near Gihon.
- **`qa_7` Nehemiah**
  - **Good:** The long circuit, gatehouses and empty western hill tell the right story.
  - **Flaws:** The patched masonry shimmers like black-and-white camouflage. The Siloam Pool is a tall masonry block. Western ruins are dark floating-looking dashes. Scaffolding is not identifiable. The Temple court is a white sheet.
- **`qa_8` Solomon Temple**
  - **Good:** This is the best architectural composition. Pillar fluting, the three-storey side chambers and the stone/cedar court wall all read.
  - **Flaws:** A blank white court fills much of the frame. The altar is a plain brown box. The Sea is a waterless tub on a polygonal drum. The lavers are orange cubes without wheels. The portal is a featureless gold rectangle.

## 2. Scorecard

| Category | Weight | Score | Key justification |
|---|---:|---:|---|
| 1. Grounding and terrain | 15% | **6.0** | Main foundations are grounded, but there are exposed plinths, a forecourt barrier and under-supported parts |
| 2. Silhouette and massing | 15% | **5.8** | Palace and Temple masses work; hero props are primitives |
| 3. UV and materials | 15% | **6.0** | BC wall UVs are fixed; courts are blank and patched stone is noisy |
| 4. Urban fabric and props | 15% | **5.0** | Scattered houses, broken lanes, weak foliage |
| 5. Water and rock | 10% | **5.0** | No real cliff or vault; the "sunken" pools stand proud |
| 6. Historical fidelity | 10% | **7.0** | Good proportions and `disputed` labels; Doric columns and a moving Siloam hurt |
| 7. Polish and readability | 10% | **5.8** | Clear UI; harsh contrast and large empty areas |
| 8. Code, performance and tests | 10% | **7.5** | Clean batching and disposal; weak budget and grounding tests |

**Weighted Overall Score: 5.95 / 10**

## 3. Findings

### P0 (Blocker)
None. I saw no corrupt geometry or fully detached building, and found no confirmed leak.

### P1 (Major)

1. **Blank white courts** (`qa_8`, `qa_7`; `solomonTemple.ts:70-77`, `nehemiahWorld.ts:148`)
   - **Cause:** Both slabs use untextured plaster.
   - **Fix:** Use a dedicated flagstone material with 1–2 m slabs, joints, tonal variation and dirt near walls and the altar.

2. **The altar is a plain box** (`qa_8`; `solomonTemple.ts:172-183`)
   - **Fix:** Add stepped tiers, a recessed hearth and grate, tapered horns, bronze panel seams, wood and ash. Replace the single ramp block with a sloped ramp.

3. **The Molten Sea and lavers do not match their description** (`qa_8`; `solomonTemple.ts:185-213`)
   - **Cause:** The oxen are 12 boxes, the bowl is a capped cylinder with no water, and the "wheeled" lavers have **no wheel geometry**.
   - **Fix:** Use a lathed bowl with a flared rim and water disc, instanced ox meshes in four groups of three, and lavers with four wheels, axles and basins.

4. **The palace stair is not climbable** (`qa_1`; `davidWorld.ts:196-204`)
   - **Cause:** Five fixed treads each drop `(hallBaseY - g) / 5.5`, so about 27% of the height remains below the last tread. The stair also overlaps the ±6 m pilasters by about 0.55 m.
   - **Fix:** Derive the step count from a rise of 0.30 m or less, add landings and cheek walls, and move the pilasters to about ±8.5 m.

5. **Street treads sink into the slope** (`qa_4`, `qa_1`; `sharedHouseKit.ts:220-243`)
   - **Cause:** Height is sampled only across the tread's centre, not at its ends. On long treads, the uphill end gets buried.
   - **Fix:** Sample all corners and subdivide to a rise of 0.35 m or less, or build a continuous terrain-following strip with risers.

6. **The BC cities do not read as urban** (`qa_3`, `qa_5`, `qa_7`; `sharedHouseKit.ts:314-340`)
   - **Cause:** Random placement with 13.5–16.5 m spacing gives isolated houses.
   - **Fix:** Place street-aligned clusters of 3–7 houses with party walls, shared courtyards, terrace walls and worn-earth ground. Prioritise Hezekiah.

7. **Houses look like boxes on crates, and some parts lack support** (`qa_1`; `sharedHouseKit.ts:96-104, 155-172`)
   - **Cause:** Floors sit at the highest corner, exposing tall dark basements. In code, archetype 3's forecourt walls end only about 0.55 m below floor level, so they can float downhill. Side stairs also overhang the podium by about 0.58 m.
   - **Fix:** Split floors along the slope, add shared terraces, extend these parts to sampled ground, and bring basement and plaster tones closer together.

8. **The Hulda forecourt is still a barrier** (`qa_2`; `jerusalemArchitecture.ts:1457-1473`)
   - **Cause:** Twelve slabs, each 12 m wide, are raised to their highest corner. This produces the sawtooth.
   - **Fix:** Build level terraces with stair flights between them, plus textured retaining walls and a proper end return.

9. **Gihon has no convincing cliff or vault** (`qa_3`, `qa_4`; `sharedWaterFeatures.ts:55-84`)
   - **Cause:** The brow boulder encloses most of the lintel, and the "vault" is a dark box.
   - **Fix:** Build one rock face blended into the slope, with an arched recess and an unobstructed opening at least 3 m wide.

10. **The Siloam pools stand above ground** (`qa_5`, `qa_7`; `sharedWaterFeatures.ts:136-165`)
    - **Cause:** The rim is set above the highest sampled corner, exposing the downhill side. The outlet box also rises about 0.37 m above the coping.
    - **Fix:** Carve the terrain at each pool, set the rim near local grade, terrace the downhill side, and replace the box with a recessed arch.

11. **Western ruins are poorly grounded** (`qa_7`; `nehemiahWorld.ts:210-222`)
    - **Cause:** Blocks up to 14 m wide use one centre height and extend only 0.6–1.7 m below it. Downhill edges can lift clear.
    - **Fix:** Sample four corners and use broken L-shaped wall stubs with rubble.

12. **Doric columns on the BC 445 Temple** (`nehemiahWorld.ts:156-163`)
    - **Why it matters:** Doric is stylistically out of place for a modest Persian-period Judean temple. I rate it P1, not P0, because the reconstruction is conjectural.
    - **Fix:** Use plain square piers or simple timber posts, labelled as conjectural.

13. **Triangle budgets are not fully guarded** (`fortification.test.ts:137`, `scenes.test.ts:282-284`, `jerusalemEras.test.ts:58-65`)
    - **Cause:** The 250k BC limit is tested only at standard quality. Herod, at 413,508 tris, has only a *minimum* triangle assertion.
    - **Fix:** Add upper limits for all five eras at both quality levels.

### P2 (Polish)

1. **Patched wall shimmer** (`qa_7`; `sharedMasonry.ts:248-261`): reduce fresh/dark contrast by about 40% and use larger repair zones.
2. **Foliage** (`qa_1`; `sharedEffects.ts:917-947`): use 5–7 irregular lobes, a forked trunk, and varied grey-green tones.
3. **Tunnel overlay** (`qa_6`; `hezekiahWorld.ts:206-222`): it starts outside the wall, and its straight-line route enters the wall thickness near z≈590. Correct the "strictly inside" claim, route it clear after the crossing, and add a fresnel or pulse effect.
4. **Siloam position and level** (`hezekiahWorld.ts:40-41`, `nehemiahWorld.ts:243-249`): the pool moves about 140 m between eras. Its water level follows terrain corners, not the documented Y=23.96. Share one position and datum, or document two separate pools.
5. **Gates** (`sharedFortification.ts:659-683`): a bronze bar crosses each "open" passage, and the doors rotate around their centres. Remove the bar and hinge the doors at the jambs.
6. **Kidron path** (`qa_2`; `jerusalemArchitecture.ts:1475-1481`): narrow it to 3–4 m, use an earth tone, and add broken edges.
7. **Herodian outer wall** (`qa_2`; `jerusalemArchitecture.ts:991-1052`): reuse `buildFortification` or smooth the tops between segments.
8. **Herodian roofs** (`qa_2`; `jerusalemArchitecture.ts:1770-1774`): about 26% of houses get terracotta slabs. Cut this to 5% or less and favour flat plaster roofs.
9. **Scaffolding and wellheads** (`qa_5`, `qa_7`; `sharedFortification.ts:815-856`, `hezekiahWorld.ts:191-204`): group scaffolding at 3–4 repair sites and add rope, a bucket and worn paving to the wells.
10. **Self-fulfilling grounding test** (`fortification.test.ts:228-231`): the base is always built 3.6 m below the lowest sample, so the assertion cannot fail. Test annexes, forecourts, stairs, ruins and pools against terrain.
11. **Weak disposal test** (`jerusalemEras.test.ts:75-91`): it never checks that resources were released. Count geometry, material and texture `dispose` events.
12. **Draw-call readout is an estimate** (`sharedGeometry.ts:283-304`): it counts meshes, not `Points` or shadow passes. Herod's 77 therefore has less headroom than it suggests. Report `renderer.info.render.calls` too.
13. **Duplicate masonry textures** (`davidWorld.ts:83-87`): the same fieldstone maps are generated repeatedly. Share one texture set per world.
14. **Tint ignored on accents** (`sharedFortification.ts:455-462`): towers and merlons would not receive `tintHex`. No current caller uses it, but copy `wallMat.color` to prevent a future mismatch.

**Best order of work:** fix the Temple court and props first (P1 1–3), then streets and housing (5–7), then water and the forecourt (8–10). Those groups account for most of the visual shortfall.

## 4. Verdict

**VERDICT: FAIL**
