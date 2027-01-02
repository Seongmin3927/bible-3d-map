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


---

## Loop #2 — Build `d2d0feb` + `f331c1d` (VERDICT: FAIL · 6.56 / 10 · 0 P0 · 6 P1 · 14 P2)

`SESSION_ID: d689d8c8-4a10-4305-a41d-48da2db8fbc5`

# M27.5 Loop #2 audit: `d2d0feb` + `f331c1d`

**Result: FAIL, 6.56 / 10 (up from 5.95), with 0 P0, 6 P1 and 14 P2.** Seven of the 13 Loop #1 P1s are closed. The Temple precinct is much better. The other six P1s are only partly fixed: two of those fixes don't do what their comments claim, and the palace stair has a new gap.

**Limits of this audit**
- It is read-only. I did not run `npm run check`, so the test and telemetry figures are yours.
- My viewer downscaled the PNGs to 1024×640.
- `qa_1` and `qa_3` are from `d2d0feb`, but `f331c1d` changed the Gihon arch and house clusters that David uses. They don't show David's final build.
- Terrain heights marked "≈" are my hand calculations from `jerusalemMath.ts`, excluding noise.

## 1. Per-screenshot visual inspection log

- **`qa_1` David palace**
  - **Improved:** The white pilaster stripes are gone, and the podium is one stone family with a clear stair axis. The spine street is continuous. Olives now have separate lobes.
  - **Defects:** The stair still reads as a steep brick ramp, with no legible treads or landing. Houses are still near-white boxes on tall, dark brown crates. Pale terrace slabs jut out with thick exposed edges (left of centre). The trees are minty green.
- **`qa_2` Herod SE**
  - **Improved:** The sawtooth barrier is gone. The Kidron trail is much narrower, and few terracotta roofs remain.
  - **Defects:** Two large blank trapezoids hang below the gates, and the right one tapers to a wedge. Small loose-looking blocks sit between them. Below is a pale "bow-tie" of paving slivers. The outer wall still drops in blocks, and the trail is still cream rather than earth-toned.
- **`qa_3` David slope**
  - **Improved:** Houses now line the spine, and the ridge-city shape is strong.
  - **Defects:** Large areas inside the wall are bare sand, and the cross-lane is mostly empty. Gihon is a pale dome beside a blue rectangle.
- **`qa_4` Solomon Gihon**
  - **Improved:** The arch is now readable, with a dark opening, visible water and a deck. This is the best Gihon so far.
  - **Defects:** The "cliff" is a pair of smooth, igloo-like mounds. The spring sits **on top of a dirt knoll**, not on a valley floor. The cross-lane has no houses along it, and the southern spine is almost empty.
- **`qa_5` Hezekiah, tunnel off**
  - **Improved:** Water is clearly visible, the black rim box is gone, and the spine has a real street frontage.
  - **Defects:** The pool is still a raised masonry box with tall outer faces. Its steps blend into the deck, so the water looks like a jigsaw piece. More than half the frame is empty ground.
- **`qa_6` Hezekiah, tunnel on**
  - **Improved:** The tunnel is translucent with bright rims, and its route is clear of the wall after crossing it.
  - **Defects:** It still looks like a tube lying on the surface. The western quarter shows only a few houses.
- **`qa_7` Nehemiah**
  - **Improved:** Camouflage shimmer is reduced. The Temple court has a faint paving grid. Ruins are now L-shaped.
  - **Defects:** Siloam is still a tall block. The southern half of the spine has almost no houses. Ruins read as dark chevrons, scaffolding is not identifiable, and the court is still nearly white at this distance.
- **`qa_8` Solomon Temple**
  - **Improved:** This is the biggest gain. The paving, panelled doors, horned altar with grate, footed Sea and ten lavers all read.
  - **Defects:** The outer court is over-bright and looks like a regular brick grid. The hearth is blown out to cream. Water is flat cyan plastic. The porch steps read as a ramp.

## 2. Loop #1 P1 closure table

| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 | Blank white courts | **FIXED** | Flagstone at `solomonTemple.ts:71-88` and `nehemiahWorld.ts:148`; brightness is now P2 |
| 2 | Plain box altar | **FIXED** | Tiers, ribs, grate and horns at `solomonTemple.ts:198-252`; hearth and ramp details are P2 |
| 3 | Sea and lavers | **FIXED** | Lathed bowl, water, 12 oxen, 40 wheels at `:254-366`; bowl support is P2 |
| 4 | Palace stair | **PARTIAL** | Pilasters are clear and rises are about 0.30 m, but there is a gap after the landing |
| 5 | Street treads sink | **FIXED** | Multi-point sampling at `sharedHouseKit.ts:233-284`; continuous in `qa_4` |
| 6 | Cities not urban | **PARTIAL** | Spine frontage works, but the house cap starves the other streets |
| 7 | Boxes on crates, grounding | **PARTIAL** | Forecourt and side stairs are grounded (`:163-196`); the crate look remains, and new aprons use one height sample |
| 8 | Hulda barrier | **PARTIAL** | Sawtooth is gone; blank masses and broken paving remain |
| 9 | Gihon cliff and vault | **PARTIAL** | The arch works; the cliff and setting do not |
| 10 | Siloam pools | **PARTIAL** | Buried water and outlet box are fixed; **the pools still stand proud** |
| 11 | Western ruins | **FIXED** | Both arms are corner-sampled at `nehemiahWorld.ts:206-248` |
| 12 | Doric columns | **FIXED** | Square piers at `nehemiahWorld.ts:156-161`; code only, too small to confirm in `qa_7` |
| 13 | Triangle budgets | **FIXED** | Upper limits for all five eras at both qualities, `jerusalemEras.test.ts:46-83` |

**Loop #1 P2 items:**
- Patched wall shimmer: **PARTIAL** (softer, still speckled at distance)
- Olive foliage: **FIXED** (hue still slightly minty)
- Tunnel Fresnel and route: **FIXED**
- Gate hinge and bar: **FIXED** in code
- Kidron trail: **PARTIAL** (3.8 m wide, still pale)
- Terracotta roofs <=4%: **FIXED** (`jerusalemArchitecture.ts:1804`)
- Wellheads: **FIXED** in code; tiny on screen
- `dispose()` spy test: **PARTIAL** (real spies, loose threshold)
- `accentMat` tint: **FIXED** (`sharedFortification.ts:456`)

## 3. Scorecard

| Category | Weight | Loop #1 | Loop #2 | Key justification |
|---|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | **6.3** | Ruins, streets and annexes fixed; pools, Gihon and aprons are not |
| 2. Silhouette and massing | 15% | 5.8 | **6.8** | Strong Temple props; Hulda and house crates remain weak |
| 3. UV and materials | 15% | 6.0 | **6.9** | Good paving; bright court and harsh plaster/basement contrast |
| 4. Urban fabric and props | 15% | 5.0 | **5.6** | One good street per city, then empty ground |
| 5. Water and rock | 10% | 5.0 | **5.7** | Real arch and visible water; igloo cliff and raised pools |
| 6. Historical fidelity | 10% | 7.0 | **7.3** | Doric removed; spring on a knoll, Siloam still moves |
| 7. Polish and readability | 10% | 5.8 | **6.5** | Better tunnel and Temple; illegible stairs, empty areas |
| 8. Code, performance and tests | 10% | 7.5 | **7.7** | Budgets guarded; new geometry has no useful grounding tests |

**Weighted Overall Score: 6.56 / 10**

## 4. Remaining findings

### P0
None.

### P1
1. **The palace stair has a full-width gap** (`davidWorld.ts:204-222`): Shift landing forward by `landingExtra / 2`, add contrasting tread edges so steps read.
2. **Cities still don't read as urban** (`qa_3`–`qa_7`; `sharedHouseKit.ts:365-406`): Share quota by street length, rotate one side by π so both sides face the street, add party walls/courtyards, raise Hezekiah count well above 108.
3. **Houses still look like boxes on crates** (`qa_1`; `sharedHouseKit.ts:97-108, 389-401`): Sample 4 corners on shared terrace aprons, split floors along the slope, bring plaster and basement tones closer.
4. **The Hulda approach is still unresolved** (`qa_2`; `jerusalemArchitecture.ts:1457-1491`, `:513-551`): Sample terrain across each terrace, split the 82m span, fit flights exactly between terrace edges, give main stairs visible treads & side walls.
5. **Gihon sits on a knoll with no real cliff** (`qa_4`; `jerusalemMath.ts:196-201`, `sharedWaterFeatures.ts:55-76`): Grade Kidron floor through the spring (update Herod golden snapshot deliberately if natural height changes), replace ellipsoids with angular cut rock cliff.
6. **The Siloam pools still stand proud** (`qa_5`, `qa_7`; `sharedWaterFeatures.ts:148`, `jerusalemMath.ts:286-292`): Remove `terraceY + 0.8` (22.8) floor, derive rim from uncarved local grade, carve only inside basin, terrace downhill side.

### P2
1. Sea bowl floats ~0.2m above oxen (`solomonTemple.ts:271-303`) -> lower or add central pedestal.
2. Altar hearth above coping & ramp 0.9m low/stepped (`:221-252`) -> recess hearth & extend sloped ramp flush to ledge.
3. Temple court paving bright/regular -> darken 15–20%.
4. Flat cyan water on Sea/lavers -> subtle radial ripple/specular variation.
5. Sealed archetype-3 forecourts (`sharedHouseKit.ts:163-182`).
6. Street subdivision depth limit (`:237`).
7. Terrain grid resolution vs localized carve (`jerusalemHeightfield.ts:14-36`).
8. Siloam era location/datum (`Y=23.96`).
9. Herodian outer wall abrupt drops (`jerusalemArchitecture.ts:991-1052`).
10. Kidron trail pale / ruins dark / patched wall speckling.
11. Nehemiah scaffolding grouping (`nehemiahWorld.ts:122`).
12. Non-tautological grounding tests (`fortification.test.ts:228-231`).
13. Tighter disposal test counting created vs disposed + textures (`jerusalemEras.test.ts:103-104`).
14. Duplicate fieldstone textures & mesh-count draw-call estimate.

## 5. Verdict

**VERDICT: FAIL**



---

## Loop #3 — Build `49a2364` + `4341ad2` (VERDICT: FAIL · 6.98 / 10 · 0 P0 · 4 P1 · 14 P2)

`SESSION_ID: dcdbe14a-02d1-4820-8b20-74ee9234acb1`

# M27.5 Loop #3 audit: `49a2364` + `4341ad2`

**Result: FAIL, 6.98 / 10 (up from 6.56), with 0 P0, 4 P1 and 14 P2.** The palace stair gap, the Gihon knoll and the raised Siloam pools are fixed. Urban density, house massing and the Hulda approach are still P1. I also found one P1 that earlier loops missed: stretched texture on David's Stepped Stone Structure.

**Limits of this audit**
- It is read-only. I did not run `npm run check`, so the test and telemetry figures are yours.
- My viewer showed the PNGs at 1024×640.
- Values marked "≈" are hand calculations.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The stair is continuous, has a landing and cheek walls, and meets the podium.
   - **Defects:** It still reads as a steep brick chute. The Stepped Stone Structure (right) looks like stacked timber planks. Large areas around the palace are bare.
2. **`qa_extra` palace landing**
   - **Improved:** There is no gap, and the street reaches the stair foot.
   - **Defects:** Treads blur into the masonry pattern. Houses are blank, near-white cubes on brown or grey block plinths. The olives are mint green.
3. **`qa_3` David slope**
   - **Improved:** Houses line both streets, and the ridge-city shape is the best so far.
   - **Defects:** Houses stay detached, with sand between them. Gihon looks like a small kiosk against the wall.
4. **`qa_2` Herod SE**
   - **Improved:** The Hulda stairs now read as stairs, and the bow-tie paving is gone.
   - **Defects:** The forecourt is a sheer wall ending in a wedge. The outer wall still drops in blocks. The Kidron trail still renders as a cream line.
5. **`qa_extra` Hulda**
   - **Improved:** Treads, cheek walls and immersion pools are legible.
   - **Defects:** Sand cuts diagonally across both stair feet, and a dirt strip separates them from the terraces. The Pilgrimage Road runs into a blank retaining wall.
6. **`qa_4` Solomon Gihon**
   - **Improved:** The dirt knoll is gone. The arch is clear, and the cross-lanes have some houses.
   - **Defects:** The "cliff" is a few plain slabs and boulders beside a boxed basin, not a rock face. The middle of the city is mostly empty.
7. **`qa_8` Solomon Temple**
   - **Improved:** This is the strongest frame. The recessed hearth, sloped ramp, seated Sea and porch steps all read.
   - **Defects:** The outer court is still pale and grid-like. The ramp texture is noisy and out of scale. The Sea's water is a flat teal disc.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** Siloam is a clean, unburied rectangle set at ground level.
   - **Defects:** Most of the walled area is empty. The pool steps are hard to see.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The Siloam-to-Gihon route is clear, and the spine has good frontage.
   - **Defects:** The tunnel still looks like a surface hose and breaks up near Siloam. Away from the streets there are only scattered pairs of houses.
10. **`qa_7` Nehemiah**
    - **Improved:** Siloam is no longer a tall block, and wall speckling is much reduced.
    - **Defects:** A house touches the pool's corner. I can make out only one scaffolding site. The ruins look like dark birds, and the court is nearly white.

## 2. Loop #2 P1 closure

| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 | Palace stair gap | **FIXED** | Overlapping landing at `davidWorld.ts:240-243`; gap test at `fortification.test.ts:260`; closed in both David close-ups. Legibility is now P2. |
| 2 | Cities not urban | **PARTIAL (P1)** | Quotas and facing work (`sharedHouseKit.ts:376-407`), but density and clustering do not. |
| 3 | Boxes on crates | **PARTIAL (P1)** | Split floors and 4-corner aprons exist (`:99`, `:424-441`), but the look persists and some doors may be buried. |
| 4 | Hulda approach | **PARTIAL (P1)** | Terraces no longer overlap, but stairs, terraces and road do not connect. |
| 5 | Gihon knoll and cliff | **PARTIAL (now P2)** | Valley grading works (`jerusalemMath.ts:196-207`). The cliff is three untextured boxes (`sharedWaterFeatures.ts:65-73`). |
| 6 | Siloam pools | **FIXED** | Level pad at `jerusalemMath.ts:299-309`, rim at `sharedWaterFeatures.ts:168`; confirmed in `qa_5`–`qa_7`. |

**Key P2 status**

| Item | Status | Note |
|---|---|---|
| Brazen Sea seating and water | **FIXED** | Pedestal overlaps the bowl; the wave shader is used |
| Altar hearth and ramp | **FIXED** | New curb defect, see P2 #5 |
| Darker court | **PARTIAL** | Darker in code, still pale on screen |
| Olive palette | **PARTIAL** | Muted in code, minty on screen |
| Open forecourts | **FIXED** | 1.8 m entrance, `sharedHouseKit.ts:185-188`; code only |
| Herod SE wall | **PARTIAL** | Smoothed in code; visible steps remain |
| Kidron trail | **PARTIAL** | Brown in code, cream in `qa_2` |
| Scaffolding | **PARTIAL** | Builds 3 sites, not 4 |
| Western ruins | **PARTIAL** | L-shaped and lighter in code, dark on screen |
| Shared fieldstone | **PARTIAL** | Three tints share one set; the vertex-colour material bakes another (`davidWorld.ts:85-90`) |
| Grounding tests | **PARTIAL** | Stair and pool checks are useful; the house check still cannot fail |
| Disposal tests | **PARTIAL** | Unique materials are counted, but only as a minimum; the texture check is empty |

## 3. Scorecard

| Category | Weight | Loop #1 | Loop #2 | Loop #3 | Reason |
|---|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | **7.2** | Siloam, Gihon and stair fixed; Hulda is not |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | **7.0** | Strong Temple; houses remain cubes |
| 3. UV and materials | 15% | 6.0 | 6.9 | **7.0** | Calmer masonry; plank-like stretch and white plaster |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | **6.0** | Better frontage, empty interiors |
| 5. Water and rock | 10% | 5.0 | 5.7 | **6.8** | Good Siloam; weak cliff |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | **7.4** | Spring is in the valley; Hezekiah's city is too sparse |
| 7. Polish and readability | 10% | 5.8 | 6.5 | **6.9** | Clearer Temple and stairs; bare frames |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | **7.9** | Useful new metrics; some empty assertions |

**Weighted Overall Score: 6.98 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **Cities still do not read as urban** (`qa_3`–`qa_7`; `sharedHouseKit.ts:397-461`, `hezekiahWorld.ts:280`)
   - **Cause:** Hezekiah's wall encloses ≈31.6 ha. Its cap of 165 houses gives at most ≈5 per hectare, or about 3–4% ground coverage. Street lots are 11.5 m apart and houses are 6.6–10.6 m wide, so party walls never form.
   - **Fix:** Build merged blocks of 4–8 houses with shared walls and courtyards. Add worn-earth ground, lanes and terrace walls. Use low-detail houses for the interior to stay within budget.

2. **Houses are still boxes on crates, and some doors are probably buried** (`qa_extra` landing; `sharedHouseKit.ts:99, 104-126`, `davidWorld.ts:93`)
   - **Cause:** Plaster `#dcd2be` renders almost white against heavy block plinths. The door sill sits only 0.57 m above mid-slope, so an uphill-facing door sinks once the slope exceeds ≈15%. I estimate ≈30% beside David's spine. The screenshots do not show those fronts.
   - **Fix:** Set the floor from the grade at the door, then step the rear or lower storey down. Darken and texture the plaster, and continue wall material down to the ground.

3. **The Hulda approach does not connect** (`qa_2`, `qa_extra` Hulda; `jerusalemArchitecture.ts:526, 1497-1519`)
   - **Stair feet:** Each foot uses the lower of two ground samples, so its uphill end is buried.
   - **Terraces:** Their heights are calculated separately and never matched to the stairs.
   - **Road:** It ends at local (70, 256), inside terrace 4. That terrace has an unbroken wall and parapet across the route.
   - **Fix:** Use one shared height for each stair foot and its terrace. Fill the dirt strip with paving, and cut a road-width stair through terrace 4 and its parapet.

4. **The Stepped Stone Structure looks like timber planks** (`qa_1`, `qa_3`; `sharedRocks.ts:161-188`)
   - **Cause:** Each tread is ≈5.7 m deep but covers only one-sixth of the texture, against 8 m per tile sideways. That is a stretch of ≈4×. Risers use a fixed 0–1.1 range whatever their height.
   - **Fix:** Use metre-based UVs on both axes, break up the straight edges, and use more, shallower courses.

### P2

1. **Palace stair legibility:** risers pass, but pitch is steep and untested. Lengthen the flights and use plain treads (`davidWorld.ts:202-227`).
2. **Gihon cliff:** replace the three flat-coloured boxes with textured, fractured rock. The cave recess is only ≈0.7 m deep (`sharedWaterFeatures.ts:56-103`).
3. **Gihon basin:** the curb still stands ≈1.5 m above the spring floor (`:36`).
4. **Nehemiah pool clearance:** the 28 m exclusion measures to house centres. Include the house radius (`nehemiahWorld.ts:179`).
5. **Altar ramp:** side curbs start 0.35 m above the paving, and the ramp's UVs do not match the other masonry (`solomonTemple.ts:256-267`).
6. **Temple courts:** still pale and regular at distance.
7. **Water:** the Sea and pools need stronger highlights and depth variation.
8. **Tunnel:** it sits 1.4 m above ground and breaks up near Siloam. Render it as a true cutaway (`hezekiahWorld.ts:230`).
9. **Scaffolding:** `count: 10` yields 3 sites, although the comment says 4 (`sharedFortification.ts:823-825`).
10. **Herod outer wall and Kidron trail:** visible block drops and a cream trail remain (`jerusalemArchitecture.ts:1046-1053, 1540`).
11. **Olives and ruins:** on-screen colours do not match the intended palette. Tune them under scene lighting.
12. **House grounding test:** the base is always 3.6 m below the lowest sample, so the check cannot fail. Test door sill against front grade instead (`fortification.test.ts:228-231`).
13. **Disposal test:** `texSpy >= 0` always passes. Use mock textures and compare exact unique resources (`jerusalemEras.test.ts:116-119`).
14. **Remaining technical debt:**
    - Flagstone textures are baked twice in Hezekiah and Nehemiah.
    - The draw-call figure is a mesh count, not a renderer reading.
    - Siloam still moves ≈140 m between eras.

**Best order of work:** fix P1 #4 first because it is small and isolated, then P1 #3. Tackle P1 #1 and #2 together as one house-kit redesign. They hold back the most heavily weighted categories, and 8.5 is not realistic without them.

VERDICT: FAIL



---

## Loop #4 — Build `67cb774` + `ea1faaa` (VERDICT: FAIL · 7.27 / 10 · 0 P0 · 2 P1 · 13 P2)

`SESSION_ID: b644677e-af2c-496f-b0b0-16d405af9b77`

# M27.5 Loop #4 audit: `67cb774` + `ea1faaa`

**Result: FAIL, 7.27 / 10 (up from 6.98), with 0 P0, 2 P1 and 13 P2.** The Hulda connection and the Stepped Stone Structure stretch are fixed, and the plaster is much better. The new terrace pads cause the biggest remaining defect: they stand out of the slope as inverted stone wedges and, by my calculation, bury some doors.

**Limits of this audit**
- It is read-only. I did not run `npm run check`, so the test results are yours.
- My viewer showed the PNGs at 1024×640.
- Values marked "≈" are hand calculations from the code.
- Three HUD readings differ by one from your list: `qa_5` shows 112 dc, Hulda 46 and Temple 28. This is harmless.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The stair is longer and shallower, and the Stepped Stone Structure no longer looks like timber.
   - **Defects:** The stair now reads as a blank cream ramp. The Stepped Stone Structure looks like a tiled roof laid over the wall. House blocks sit on triangular stone wedges, with bare ground around the palace.
2. **`qa_extra` palace landing**
   - **Improved:** Plaster is warm and textured, treads are legible, and houses form real clusters.
   - **Defects:** This is the most damaging frame. At least four terraces jut out as inverted stone pyramids. Several downhill houses look sunk into their pads, with windows almost at pad level.
3. **`qa_3` David slope**
   - **Improved:** The best city silhouette so far, with a dense spine.
   - **Defects:** The wedges repeat across the slope. Gihon looks like a small masonry igloo.
4. **`qa_2` Herod SE**
   - **Improved:** Stairs, terraces and road now form one route.
   - **Defects:** The city is still a scatter of separate white cubes. The outer wall descends in large steps. The Kidron trail is a thin, pale, broken line.
5. **`qa_extra` Hulda**
   - **Improved:** The sand cuts at the stair feet are gone, and the portal opens onto a stair.
   - **Defects:** The road stair is a dark slot between two tall, flat-topped walls. Nearby houses crowd it.
6. **`qa_4` Solomon Gihon**
   - **Improved:** The rock mass has real volume, and the vault is dark and readable.
   - **Defects:** The rock is wrapped in a brick pattern. Wedge terraces are obvious mid-frame, and large gaps remain between blocks.
7. **`qa_8` Solomon Temple**
   - **Improved:** Still the strongest frame. The ramp is seated and its masonry scale matches.
   - **Defects:** The outer court is pale grey with a visibly repeating grid.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** Siloam is clean and clear of houses. There are many more houses.
   - **Defects:** They form small islands in open sand. This does not read as a crowded refugee city.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The tunnel is continuous from Gihon to Siloam.
   - **Defects:** It still looks like a blue hose lying on the ground. The empty interior is most obvious here.
10. **`qa_7` Nehemiah**
    - **Improved:** The pool has clearance, and the ruins no longer look like dark birds.
    - **Defects:** I can make out only one scaffolding site. The court is still pale, and the ruins are now barely visible specks.

## 2. Loop #3 closure

### P1 items

| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 | Urban density and merged blocks | **PARTIAL (P1)** | Rows and insulae exist (`sharedHouseKit.ts:430-538`). Hezekiah's target rose to 360 (`hezekiahWorld.ts:300`), but `qa_4`–`qa_7` still show islands in sand. |
| 2 | Boxes on crates, plaster, door sills | **PARTIAL (P1)** | Plaster is fixed, and sills clear the raw terrain (`sharedHouseKit.ts:106-107`). The pads bring back the crate look and can bury doors. |
| 3 | Hulda connection | **FIXED** | Shared heights at `jerusalemArchitecture.ts:551-554`, split parapet at `:1549-1558`, road stair at `:1575-1593`; confirmed in both Herod frames. Finish issues are P2. |
| 4 | Stepped Stone Structure stretch | **FIXED** | 6 m UVs on every face (`sharedRocks.ts:144-194`) and 12 tiers (`davidWorld.ts:132`). |

### P2 items: 6 fixed, 8 partial

| # | Item | Status | Note |
|---|---|---|---|
| 1 | Palace stair | **FIXED** | Pitch is tested; treads look blank from above |
| 2 | Gihon cliff | **PARTIAL** | Good volume, wrong surface pattern |
| 3 | Gihon curb | **FIXED** | `sharedWaterFeatures.ts:37` |
| 4 | Siloam clearance | **FIXED** | Clear in `qa_5`–`qa_7` |
| 5 | Altar ramp | **FIXED** | `solomonTemple.ts:247-288` |
| 6 | Temple court | **PARTIAL** | Darker in code, still pale on screen |
| 7 | Water highlights | **PARTIAL** | Highlight adds at most 10%; flat at distance |
| 8 | Tunnel | **PARTIAL** | Continuous, but no underground cue |
| 9 | Scaffolding | **PARTIAL** | Code allows 4 sites; one is legible |
| 10 | Herod wall and trail | **PARTIAL** | Visible steps and a pale trail remain |
| 11 | Olives and ruins | **PARTIAL** | Ruins are fixed; olives are still minty in `qa_1` |
| 12 | Tests | **PARTIAL** | Door, pitch and UV checks are useful; Hulda checks cannot fail |
| 13 | Disposal test | **FIXED** | Exact count, on a mock object only |
| 14 | Shared textures and real dc | **FIXED** | `SceneViewerShell.tsx:677` |

## 3. Scorecard

| Category | Weight | Loop #1 | Loop #2 | Loop #3 | Loop #4 | Reason |
|---|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | **7.2** | Hulda gain cancelled by the pads |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | **7.1** | Better clusters, inverted wedges |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | **7.7** | Good plaster and metre UVs; brick-patterned rock |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | 6.0 | **6.5** | Real blocks, still isolated |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | **7.1** | Better vault and cliff volume |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | **7.5** | Hulda route works; cities too sparse |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | **7.2** | Clearer Hulda, warmer houses |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | **8.1** | Real dc and door test; some checks still empty |

**Weighted Overall Score: 7.27 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **Terrace pads create inverted wedges and can bury doors** (`qa_1`, `qa_extra` landing, `qa_3`, `qa_4`; `sharedHouseKit.ts:378-397, 491-493, 534-537`)
   - **Wedges:** Each insula gets one flat, rigid 22 × 19.5 m box set near mid-slope height. The uphill half disappears into the hill and the downhill half sticks out, which leaves a triangular stone face. `ea1faaa` textured this shape but did not remove it.
   - **Buried doors:** Houses are built from raw terrain, then the pad is added at a height they never see.
     - The pad surface sits ≈0.27 m above the midpoint of its corner heights.
     - In insulae, doors on the downhill row start sinking once the slope passes ≈7%. At 30% they are ≈0.6 m under.
     - Along the ≈12% southward grade, the lowest house in a five-house row can be ≈1.3 m under.
   - **Why tests pass:** `fortification.test.ts:233-242` compares sills with raw terrain, not the pad surface.
   - **Fix:**
     - Compute pads first, and split them into 2–4 contour-following steps with ≤1.5 m of exposed wall.
     - Place houses from the pad height.
     - Test each sill against the higher of pad and terrain.

2. **Cities still do not read as urban** (`qa_2`, `qa_4`–`qa_7`; `sharedHouseKit.ts:507-538`, `hezekiahWorld.ts:300`)
   - **Hezekiah:** Even at its full target of 360 houses, ≈31.6 ha gives ≈11 houses per hectare, or ≈5–6% ground coverage. The test floor of 250 is only ≈8 per hectare.
   - **Layout:** Blocks are placed at random, with no lanes, yard walls or worn ground linking them.
   - **Herod:** `scatterHouses` forces a gap between all houses and puts each on a plinth (`jerusalemArchitecture.ts:1857, 1882-1893`). Earlier loops did not cite this era, but it has the same defect.
   - **Fix:**
     - Generate blocks from a street and lane network.
     - Fill the space between them with yard walls, terraces and a trodden-earth terrain mask.
     - Use instanced low-detail houses in the interior, and extend the system to Herod.

### P2

1. **Gihon rock:** it reuses the wall masonry texture, so boulders look bricked. Use a separate rock texture (`sharedWaterFeatures.ts:57`).
2. **Gihon vault:** the dark side panels and the jambs share the same inner plane (z ± 1.675 m), which risks flicker. Offset them (`:90-91, 105-106`).
3. **Pad overlap:** pads are never checked against streets or walls. Insula centres need only 9.5 m of street clearance, but the pad's half-depth is 9.75 m (`sharedHouseKit.ts:511, 536`).
4. **Hulda finish:** the road-stair side walls stay at terrace height for their full 12 m. Step them down with the treads (`jerusalemArchitecture.ts:1595-1599`).
5. **Hulda tests:** the portal gap is a hard-coded 11.0, and the terrace height is assigned from the stair foot, so these checks cannot fail. Measure the built geometry (`:554-555`; `fortification.test.ts:292-295`).
6. **Herod wall and trail:** break up the steps and make the trail read as worn ground (`jerusalemArchitecture.ts:1088-1101, 1629-1661`).
7. **Tunnel:** add a terrain cut, depth fade or dimmed surface (`hezekiahWorld.ts:227-280`).
8. **Temple courts:** reduce brightness and tile repetition (`sharedMasonry.ts:131-142`).
9. **Scaffolding:** place sites at chosen, camera-facing repairs (`sharedFortification.ts:823-834`).
10. **Vegetation:** olives are minty, and cypresses are plain faceted cones (`sharedEffects.ts:858, 943`).
11. **Palace and Stepped Stone Structure:** both lose their stepped look from above. Add riser contrast and broken edges (`davidWorld.ts:98, 132`).
12. **Draw-call budget:** the `<80` tests count meshes, while `qa_5` peaked at 112 real calls. Set a separate limit that includes shadows (`jerusalemEras.test.ts:55`).
13. **Siloam:** it still moves ≈140 m between the Hezekiah and Nehemiah eras (`jerusalemMath.ts:300`).

**Best order of work:** fix P1 #1 first, because it affects every BC city frame and is contained in one function. Then tackle P1 #2 as a layout change; raising house counts alone will only add more islands. The score cannot realistically reach 8.5 until both are done.

VERDICT: FAIL

---

## Loop #5 — Build 9b628c2 + f3f7fee (VERDICT: FAIL · 7.60 / 10 · 0 P0 · 1 P1 · 12 P2)

> `SESSION_ID: b7bd4c82-c346-49fc-945b-2a16a3a3027e` · `DURATION: 2m41s`

# M27.5 Loop #5 audit: `9b628c2` + `f3f7fee`

**Result: FAIL, 7.60 / 10 (up from 7.27), with 0 P0, 1 P1 and 12 P2.** The inverted wedges and buried doors are fixed. The remaining blocker is urban fabric: the wider city views still show separate boxes on open ground.

**Limits of this audit**
- It is read-only. I did not run `npm run check`, so the test results are yours.
- My viewer showed the PNGs at 1024×640.
- Values marked "≈" are hand calculations from the code.
- The `qa_6` HUD reads **70 dc**, not your 54/48. It may be the initial mesh count set at `SceneViewerShell.tsx:837`, before the GPU count replaces it. I did not confirm that.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** Large wedges are gone and the stair treads are readable.
   - **Defects:** Many roofs are covered in wall cobbles. The Stepped Stone Structure still looks like a tiled roof. The ground around the palace is bare.
2. **`qa_extra` palace landing**
   - **Improved:** The biggest gain of this loop. Houses step down the slope as real terraces.
   - **Defects:** Several doors hang above the ground with no steps. Bare sand strips separate the street from the houses.
3. **`qa_3` David slope**
   - **Improved:** The best city frame. It is dense along the spine, and the Gihon rock no longer looks bricked.
   - **Defects:** The edges break into loose cubes. Gihon's water shows as a wedge, not a full pool.
4. **`qa_2` Herod SE**
   - **Improved:** The Hulda route is clear, and the ground is slightly darker.
   - **Defects:** The city is still white cubes on stone plinths. The outer wall descends as stacked blocks. The trail is a thin pale line, and the trees are bright green blobs.
5. **`qa_extra` Hulda**
   - **Improved:** The dark slot is gone and the road stair is open.
   - **Defects:** The road stair reads as a blank ramp with a visible break where it meets the road. Pilasters cut some gate portals down to slivers. Houses press against the west terrace.
6. **`qa_4` Solomon Gihon**
   - **Improved:** The rock is organic and the wedges are gone.
   - **Defects:** Away from the streets, houses look like scattered dice. The water is again a wedge, and the foreground terrain is blurry and blotchy.
7. **`qa_8` Solomon Temple**
   - **Improved:** Still the strongest hero frame, with a darker court.
   - **Defects:** The paving grid still repeats visibly to the horizon.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** More houses, and Siloam is clean.
   - **Defects:** Open ground dominates. It reads as a sparse village, not a crowded refugee capital.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The tunnel is now easy to see.
   - **Defects:** It looks like a flat blue line drawn over the wall. No flow bands or underground cue are visible.
10. **`qa_7` Nehemiah**
    - **Improved:** All four scaffolding sites are visible, and Siloam is consistent.
    - **Defects:** Houses are sparse, the court grid repeats, and the western ruins are specks.

## 2. Loop #4 closure

### P1 items

| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 | Wedge pads and buried doors | **FIXED** | Pads are capped at 1.35 m (`sharedHouseKit.ts:464-465`). Sills use the higher of door ground and pad (`:190-192`, `:689-691`). `qa_1`, `qa_extra` landing and `qa_3` confirm it. Raised doors are now a P2. |
| 2 | Continuous urban fabric | **PARTIAL (P1)** | David's core works. `qa_2` and `qa_4`–`qa_7` do not. |

### P2 items: 6 fixed, 7 partial

| # | Item | Status | Note |
|---|---|---|---|
| 1 | Gihon rock | **FIXED** | `sharedMasonry.ts:249-269`; confirmed in `qa_3` and `qa_4` |
| 2 | Vault panels | **FIXED** | `sharedWaterFeatures.ts:101-102`; code only |
| 3 | Pad overlap | **PARTIAL** | Checks the pad centre, not its footprint |
| 4 | Road-stair curbs | **FIXED** | `jerusalemArchitecture.ts:1603-1608` |
| 5 | Hulda metrics | **PARTIAL** | Reuses the input values; see P2 #8 |
| 6 | Herod wall and trail | **PARTIAL** | Smoothed in code; steps and a pale trail remain on screen |
| 7 | Tunnel | **PARTIAL** | Vivid, but not underground |
| 8 | Courts | **PARTIAL** | Darker, still repeating |
| 9 | Scaffolding | **FIXED** | Four sites visible in `qa_7` |
| 10 | Vegetation | **PARTIAL** | BC eras fixed; Herod uses a separate tree builder |
| 11 | Stair and Stepped Stone Structure | **PARTIAL** | Stair fixed; the structure still looks tiled |
| 12 | Draw calls | **FIXED** | `SceneViewerShell.tsx:679-691`; `jerusalemEras.test.ts:63, 75` |
| 13 | Siloam position | **FIXED** | Same coordinates in both eras |

## 3. Scorecard

| Category | Weight | Loop #1 | Loop #2 | Loop #3 | Loop #4 | Loop #5 | Reason |
|---|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | **7.9** | Wedges gone; raised doors remain |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | **7.4** | Good David terraces; cubes elsewhere |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | **7.8** | Real rock; cobbled roofs, repeating courts |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | 6.0 | 6.5 | **6.9** | David improved; other cities sparse |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | **7.4** | Better cliff; broken-looking Gihon water |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | **7.7** | Siloam unified; Hezekiah too empty |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | **7.6** | Clearer stairs, scaffolding and tunnel |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | **8.3** | Shadow budget added; some checks cannot fail |

**Weighted Overall Score: 7.60 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **Cities still do not read as continuous urban fabric** (`qa_2`, `qa_4`–`qa_7`)
   - **Hezekiah is too sparse:** The caps allow at most 740 houses (`hezekiahWorld.ts:321-322`). Over ≈31.6 ha, that is ≈23 per hectare and ≈11% ground coverage. The tested floor of 500 is only ≈16 per hectare.
   - **Interior houses are isolated:** Layer C places single houses on a jittered 11.5 × 10.5 m grid (`sharedHouseKit.ts:644-668`). This fills gaps with more loose boxes.
   - **There are no alleys:** Layer B is also a jittered grid, with no lane geometry (`:588-633`). The ground mask has ≈20 m texels, too coarse to draw lanes (`:66-137`).
   - **Many yard walls are hidden:** They run from house centre to house centre (`:580`, `:629`). In street rows the houses touch, so the walls sit inside them.
   - **Herod is still a random scatter:** House positions are random (`jerusalemArchitecture.ts:1843-1877`), and each house keeps its plinth (`:1912-1923`). Yard walls only link consecutive random placements 11–28 m apart (`:1880-1892`), which gives only ≈10 walls for up to 780 houses.
   - **Fix:**
     - Generate lanes first, then divide the land between them into lots.
     - Fill each lot with attached houses and courtyard walls running edge to edge.
     - Use the same generator for Herod.
     - Test ground coverage and nearest-neighbour gaps, not house counts.

### P2

1. **Raised doors:** compact and instanced houses return before the threshold step is built (`sharedHouseKit.ts:197-217`, `:707-712`). The test allows sills up to 3.8 m above ground (`fortification.test.ts:247`).
2. **Cobbled roofs:** instanced houses have no roof mesh, so the wall-stone rim covers the whole top (`sharedHouseKit.ts:702-705, 754`).
3. **Stretched textures:** instanced houses scale a 0–1 UV box (`:744-757`). The stretch test only checks fortifications (`fortification.test.ts:267`).
4. **Street overlap:** pads need only 3.6 m and houses 4.4 m from the street centreline, less than their half-depth plus the street's 2.2 m half-width (`sharedHouseKit.ts:471, 505, 667`). Instanced yard walls have no street check (`:715-724`).
5. **Gihon water:** only a wedge is visible in `qa_3` and `qa_4`. The sheet sits just 0.18 m above the graded terrain (`sharedWaterFeatures.ts:110`; `jerusalemMath.ts:214`). I did not confirm the cause.
6. **Tunnel:** `depthTest: false` draws it over everything, with no depth fade (`hezekiahWorld.ts:255-291`). The "collars" are solid boxes (`:297-301`). The path is nearly straight, while the real tunnel winds in an S shape.
7. **Court repetition:** the weathering is baked into the repeating tile, so it repeats too (`sharedMasonry.ts:336`). Use world-space variation.
8. **Tests that cannot fail:**
   - The portal gap is always 11.0, and foot heights are derived from the terrain maximum they are compared with (`jerusalemArchitecture.ts:550-556, 1559-1563`).
   - The pad test checks a value already clamped to 1.35 against 1.55.
9. **Herod wall and trail:** the stacked-block descent and pale trail remain (`jerusalemArchitecture.ts:1095-1121, 1638-1663`).
10. **Herod trees:** bright, smooth blobs from a separate builder (`:2049-2074, 2184`). Reuse the BC olive.
11. **Hulda finish:** pilasters hide the portals, the road stair lacks tread contrast, and it breaks at the road join (`:613-616, 1597-1602`).
12. **Stepped Stone Structure:** it needs broken courses and rubble edges to stop reading as a tiled roof (`davidWorld.ts:144`; `sharedRocks.ts:152-179`).

**Best order of work:** start with the P1 as a lot-based layout change. Raising house counts again will not fix it. P2 #1–#4 are in the same file and should be done in the same pass. Urban fabric alone cannot lift the score to 8.5; materials, massing and water also need to improve.

VERDICT: FAIL


---

## Loop #6 — Local working tree (`ez-tree` GLBs + lane-and-lot urban v5) (VERDICT: FAIL · 7.86 / 10 · 0 P0 · 2 P1 · 10 P2)

> `SESSION_ID: 33dd92cc-5135-43a7-8b8f-18293c60dd5e` · `DURATION: 2m55s`

# M27.5 Loop #6 audit: local working tree

**Result: FAIL, 7.86 / 10 (up from 7.60), with 0 P0, 2 P1 and 10 P2.** The BC cities improved most this loop. Two things block a pass: the lot generator still drops houses it should attach, and Herod's Hulda road stair drops to the wrong end of the route.

**Limits of this audit**
- It is read-only. I did not run `npm run check`, so the test results are yours.
- Values marked "≈" are hand calculations from the code.
- **`qa_7` is not a 1280×800 capture.** It displays at 1024×858, while the other nine display at 1024×640. Its stats pill is also missing, and that pill only shows at ≥1280 px (`SceneViewerShell.tsx:1415`). I can't confirm your 160,738 tris / 42 dc for it.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** Roofs are clean plaster, doors sit at grade, and the stair is readable.
   - **Defects:** Houses are separate cubes with sand between them. The palace half of the city is bare, and no alleys are visible.
2. **`qa_extra` palace landing**
   - **Improved:** No hanging doors, and there is a coherent western row.
   - **Defects:** Gaps remain between most houses. Roofs are blank, pale lids.
3. **`qa_3` David slope**
   - **Improved:** The best David frame, with a dense ridge.
   - **Defects:** The Stepped Stone Structure still looks like wavy shingles. Its outcrops look like pale eggs set on sand.
4. **`qa_2` Herod SE**
   - **Improved:** Gethsemane's olives look good, and the green blobs are gone.
   - **Defects:** The city is separate strips on bare hillside. The trail is still a thin pale zigzag.
5. **`qa_extra` Hulda**
   - **Improved:** All five portals are clear, and the main stairs are readable.
   - **Defects:** The road stair plunges into the ground as a steep white chute, and the road ends beside it, unconnected. Houses are isolated, and the SE wall still descends in large blocks.
6. **`qa_4` Solomon Gihon**
   - **Improved:** The city is a compact mass.
   - **Defects:** Gihon is a speck, so this frame can't prove a "full open pool". The foreground terrain is smeared and blotchy.
7. **`qa_8` Solomon Temple**
   - **Improved:** Still the strongest hero frame, with subtler paving variation.
   - **Defects:** The paving grid still dominates. The inner court has a hard rectangular colour edge.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** The biggest gain of this loop. It finally reads as a crowded capital.
   - **Defects:** Bare strips separate the rows, and the houses look uniform.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** Real street rows, a full Gihon pool, and clear chevrons and S-curve.
   - **Defects:** The tunnel is a ribbon painted over the city wall. Its shafts float away from it, and I can't make out the portal frames.
10. **`qa_7` Nehemiah**
    - **Improved:** The ridge is densely filled.
    - **Defects:** The terrain ends in a hard corner against the sky, in a default viewpoint. Houses are identical cubes.

## 2. Loop #5 closure

### P1

| Item | Status | Code evidence | Visual evidence |
|---|---|---|---|
| Continuous urban fabric | **PARTIAL (P1)** | The lane generator exists and `scatterHouses` is gone, but lot placement is flawed (see P1 #1) | `qa_5` and `qa_6` are much better; `qa_1`, `qa_2` and the Hulda close-up are not continuous |

### P2 items and HUD: 7 fixed, 6 partial

| # | Item | Status | Note |
|---|---|---|---|
| 1 | Raised doors | **FIXED** | `sharedHouseKit.ts:351-370`, on all tiers |
| 2 | Cobbled roofs | **FIXED** | `:372-376`, `:475`; confirmed on screen |
| 3 | Stretched houses | **FIXED** | Batched world-scaled boxes; the test covers BC worlds only |
| 4 | Footprint clearance | **FIXED** | `:758-787`, for walls, primary streets and exclusions; alleys are unchecked (P1 #1) |
| 5 | Gihon water | **FIXED** | `sharedWaterFeatures.ts:31-42`; confirmed in `qa_6` |
| 6 | Tunnel | **PARTIAL** | Good curve and chevrons, no real cutaway |
| 7 | Court weathering | **PARTIAL** | Works on courts (`sharedMasonry.ts:443-472`), but is lost on cloned street paving |
| 8 | Tests that cannot fail | **PARTIAL** | Gap and coverage checks are real; pad and portal checks are not |
| 9 | Herod wall and trail | **PARTIAL** | Coping added; steps and a pale trail remain |
| 10 | Trees | **FIXED** | Shared GLBs at `jerusalemArchitecture.ts:1981-1982` |
| 11 | Hulda finish | **PARTIAL (now P1)** | Portals fixed; the road join is broken |
| 12 | Stepped Stone Structure | **PARTIAL** | Irregular in code, still shingle-like |
| 13 | HUD `dc` | **FIXED** | `SceneViewerShell.tsx:751-764, 915-917` |

## 3. Scorecard

| Category | Weight | Loop #1 | Loop #2 | Loop #3 | Loop #4 | Loop #5 | Loop #6 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | **8.0** | Doors fixed; Hulda road stair broken |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | **7.6** | Better city mass, still uniform cubes |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | **8.0** | Clean roofs; blurry terrain |
| 4. Urban fabric and props | 15% | 5.0 | 6.6 | 6.0 | 6.5 | 6.9 | **7.6** | Hezekiah much better; Herod fragmented |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | **7.8** | Gihon fixed; weak outcrops |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | **8.0** | Credible refugee capital |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | **7.8** | Better trees and portals; world edge visible |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | **8.2** | Better metrics, but tests miss both P1 causes |

**Weighted Overall Score: 7.86 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **The lot generator drops or isolates houses it should attach** (`qa_1`, `qa_2`, `qa_extra` Hulda)
   - **Rows restart every 10 m:** Alleys are sampled at 10 m (`sharedHouseKit.ts:95`), and `cursor` and `prev` reset on each segment (`:902-916`). Most segments therefore fit one house per side, so alley rows are rarely attached and rarely get yard walls.
   - **The overlap test rejects valid neighbours:** It compares centre distance with 0.68 × the summed half-diagonals (`:747-750`), not the real footprints. An average Herod pair needs ≈10.4 m but sits ≈10 m apart.
   - **Rows are too close together:** Two average Hezekiah rows need ≈22.7 m, but the spacing is 22 m (`hezekiahWorld.ts:110`). David, Solomon and Herod have the same problem. Back rows get rejected, which explains the bare strips.
   - **Infill can block alleys:** Placement never checks `alleyPaths` (`:758-787`, `:982-986`).
   - **The Pilgrimage Road has little frontage:** Segments under ≈8.1 m are skipped (`:907`), and this road is split at every 0.45 m of rise (`jerusalemMath.ts:415`).
   - **Coverage is only tested for Hezekiah:** Herod's 960-house cap gives at most ≈16% of its ≈69 ha walled area, including the Temple Mount.
   - **Fix:** Walk each lane as one continuous length, use an oriented-box overlap test, and set row spacing from lot depth. Reserve the alleys, and test coverage in all five eras.

2. **Herod's Hulda road stair targets the height at Siloam** (`qa_extra` Hulda)
   - **Cause:** `roadJoinY` uses `pilgrimPts[0]` (`jerusalemArchitecture.ts:1537-1539`). That list starts at Siloam, z = 768 (`jerusalemMath.ts:409-413`), and the filter at `:1465` keeps the order.
   - **Effect:** The stair drops to about Siloam's height (≈22 m) within 13.5 m. The landing "bridge" goes to the same wrong height (`:1564-1566`).
   - **Why it is P1:** It breaks the main pilgrim route in its own close-up, and the code comment claims "ZERO break".
   - **Fix:** Use the last point of `pilgrimPts`. Test that the last stair step and the road slab differ by ≤0.35 m in height and have no horizontal gap.

### P2

1. **Triangle budget misses the shipped trees:** The Herod HUD shows 454,112, over the 450k standard limit (`jerusalemEras.test.ts:68`). Standard is the default quality, but I can't see which was used. Node tests use the fallback olive (≈244 tris), not the GLB (324). The HUD count also doesn't update after the GLB swap (`sharedEffects.ts:1100-1108`).
2. **Tunnel:** `depthTest: false` still draws it over the wall (`hezekiahWorld.ts:270, 281`). The two shafts miss the curve by ≈21 m and ≈8 m (`:254-259` vs `:343`).
3. **Tests that still cannot fail:**
   - `rawPadExposedM` is computed from a value already capped at 1.25 (`sharedHouseKit.ts:812-817`).
   - The portal gap is always 11.0 (`jerusalemArchitecture.ts:1507-1511`).
   - Foot heights still derive from the terrain maximum (`:479-484`).
4. **Herod SE wall:** the 14.5 m minimum height overrides the smoothing, and each segment has a flat top (`:1030`, `:1042-1064`).
5. **Kidron trail:** still reads as a pale, hard-edged line (`:1596-1640`).
6. **Stepped Stone Structure:** shingle-like courses and egg-shaped outcrops (`sharedRocks.ts:147-199`; `davidWorld.ts:167-178`).
7. **Lost weathering:** `mPave = mFlagstone.clone()` does not copy `onBeforeCompile`, so the streets lose the effect (`hezekiahWorld.ts:138`, `solomonWorld.ts:109`, `nehemiahWorld.ts:158`).
8. **Alley mask:** texels are ≈6.8 m wide, close to the 9.8 m lane width, so alleys blur away (`sharedHouseKit.ts:150, 231`).
9. **Terrain presentation:** the world edge shows in `qa_7`, and the foreground in `qa_4` is smeared.
10. **House variety:** most houses use the plain `lot` tier. Hezekiah allows only 150 detailed houses out of 1,280 (`hezekiahWorld.ts:362-363`).

**Best order of work:** fix P1 #2 first, because it is a one-line index error plus a test. Then rework lot placement for P1 #1. Recapture `qa_7` at 1280×800 before Loop #7. Closing both P1s will not reach 8.5 alone; house variety, terrain and the tunnel also need to improve.

VERDICT: FAIL


---

## Loop #7 — Local working tree (arc-length lot placement + Hulda north road join + P2 fixes) (VERDICT: FAIL · 7.99 / 10 · 0 P0 · 1 P1 · 10 P2)

> `SESSION_ID: 1acc4233-f7cc-4c8f-8ae5-abdeeeefb58a` · `DURATION: 2m26s`

# M27.5 Loop #7 audit: uncommitted working tree

**Result: FAIL, 7.99 / 10 (up from 7.86), with 0 P0, 1 P1 and 10 P2.** The Hulda road index bug is fixed, and four of the five cities now read as real urban masses. Herod's city is still thin ribbons of houses on bare hillside. The new Hulda regression test also can't catch the bug it was written for.

**Limits of this audit**
- It is read-only. I did not run `npm run check`, so the test results are yours.
- Values marked "≈" are hand estimates from the code.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The western rows are tighter, the roofs are clean, and the podium has relief.
   - **Defects:** Many houses are still separate cubes with sand between them. The palace half of the city is bare. A dark, wood-grained slug sits outside the east wall, probably one of the new "limestone" ledges.
2. **`qa_extra` palace landing**
   - **Improved:** The stair, landing and matte roofs read clearly.
   - **Defects:** The treads merge into one pale ramp. The same brick pattern covers the podium, stair and wings. No stepped alley is visible.
3. **`qa_3` David slope**
   - **Improved:** The wall circuit is coherent.
   - **Defects:** This nearly repeats `qa_1`. The Stepped Stone Structure can't be identified, and Gihon isn't visible. Masonry courses look sheared on the descending east wall.
4. **`qa_2` Herod SE**
   - **Improved:** This has the best lighting of the set. Gethsemane is convincing.
   - **Defects:** The city is a lattice of thin house strips around large empty cells. The trail still reads as a thin line, lighter than the dark slope.
5. **`qa_extra` Hulda**
   - **Improved:** All five portals are open, and the rows are attached. Terracotta and domes add variety.
   - **Defects:** Large bare voids separate the single-row ribbons. The SE wall still descends in blocks. The viewpoint bar covers the foot of the road stair, so the join itself isn't shown.
6. **`qa_4` Solomon Gihon**
   - **Improved:** This is a dense, believable ridge city. The pool is open and visible beside its cliff.
   - **Defects:** Blurry, blotchy terrain fills about half the frame. The cliff is a grey lump.
7. **`qa_8` Solomon Temple**
   - **Improved:** It is still the strongest hero frame, and the hard court edge is gone.
   - **Defects:** The paving grid still dominates. The selected viewpoint label is pale grey on white and nearly unreadable.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** It is a convincing crowded capital with clear main lanes.
   - **Defects:** Several bare pockets remain, and the roofscape is uniform.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The darker sleeve, chevrons and S-curve are easy to follow, and the shafts now meet the tunnel.
   - **Defects:** The tunnel still looks like a hose laid over the city wall. I can't make out the portal frames.
10. **`qa_7` Nehemiah**
    - **Improved:** The capture is uniform, the stats pill is visible, and the world edge is hidden. The terraces are dense.
    - **Defects:** The houses are near-identical cubes. Scaffolding is one small orange patch. Both viewpoint buttons are white with unreadable labels.

## 2. Loop #6 closure

### P1 items

| Item | Status | Code evidence | Visual evidence |
|---|---|---|---|
| #1 Continuous urban fabric | **PARTIAL (P1, Herod)** | Arc-length walking (`sharedHouseKit.ts:957-1019`), the oriented-box test (`:756-796`) and the infill alley check (`:924`) are all real. Herod runs out of houses first (see P1). | Solomon, Nehemiah and Hezekiah pass. David is acceptable. Herod fails in `qa_2` and the Hulda close-up. |
| #2 Hulda road stair | **FIXED, test ineffective (P2)** | It now uses the north end of the road (`jerusalemArchitecture.ts:1545`), plus a connector plaza (`:1585-1594`). | The stair no longer plunges, but its foot is hidden. |

### P2 items: 2 fixed, 6 partial, 2 open

| # | Item | Status | Note |
|---|---|---|---|
| 1 | Triangle budget | **FIXED** | The HUD shows 442,596. The test hard-codes `* 90` and never uses the exported GLB constants. |
| 2 | Tunnel | **PARTIAL** | Shafts are aligned (`hezekiahWorld.ts:234-239`). `depthTest: false` **remains a P2 defect**. |
| 3 | Tests that cannot fail | **OPEN** | `unclampedSlopeM` is recorded but never asserted, and the portal and foot checks are still fixed by construction. |
| 4 | Herod SE wall | **PARTIAL** | The clamp was moved, but a second height floor undermines the smoothing (P2 #2). |
| 5 | Kidron trail | **PARTIAL** | Darker and narrower, but still a drawn line. |
| 6 | Stepped Stone Structure | **PARTIAL** | Ribs and ledges exist (`davidWorld.ts:168-186`), but no capture proves the result. |
| 7 | Lost weathering | **FIXED** | `cloneMasonryMaterial` is used in all three worlds. |
| 8 | Alley mask | **OPEN** | It is still 384 px over 2,600 m, or ≈6.8 m per texel. |
| 9 | Terrain presentation | **PARTIAL** | World edge and court edge are fixed. Terrain is still smeared. |
| 10 | House variety | **PARTIAL** | Good in Herod, weak in Hezekiah and Nehemiah. |

## 3. Scorecard

| Category | Weight | L1 | L2 | L3 | L4 | L5 | L6 | L7 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | 8.0 | **8.2** | Road stair fixed; terrain still blurry |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | 7.6 | **7.8** | Better rooflines; cubes persist |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | 8.0 | **8.1** | Court edge and paving improved |
| 4. Urban fabric and props | 15% | 5.0 | 6.6 | 6.0 | 6.5 | 6.9 | 7.6 | **7.9** | Strong BC cities; Herod fragmented |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | 7.8 | **7.8** | Clear pool; weak rocks |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | 8.0 | **8.0** | Herod's density not credible |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | 7.8 | **7.9** | World edge hidden; tunnel overlay remains |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | 8.2 | **8.2** | Better generator; new gates prove little |

**Weighted Overall Score: 7.99 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **Herod's city runs out of houses and leaves most lanes empty** (`qa_2`, `qa_extra` Hulda)
   - **Cause:** Standard quality stops at 1,140 houses (`jerusalemArchitecture.ts:1854`). Lanes at 26.5 m spacing (`:1820`) could hold ≈3,000 or more.
   - **Why the gaps look random:** Alleys are shuffled before filling (`sharedHouseKit.ts:1027-1037`), so whichever lanes come last stay bare. Infill only runs if the cap hasn't been reached (`:1040`), so it probably never runs here.
   - **The test misses it:** Herod has no coverage check, only a count of at least 850 and a median gap (`fortification.test.ts:358-361`). Your note says coverage is tested in all five eras, but it is tested in four. At full cap, Herod covers ≈19% of its walled area, so a 20–22% gate would fail. The median gap passes because houses touch within a ribbon.
   - **Fix:**
     - Replace the shuffle with a district-first order, working outward from the Pilgrimage Road and Temple Mount.
     - Make `lot` houses cheaper by removing hidden bottom faces and merging the trim. Only ≈7,400 triangles of budget remain.
     - Raise the cap, and treat any land left empty as deliberate orchards or terraces.
     - Test Herod's coverage and its largest empty area.

### P2

1. **The Hulda join test cannot fail:**
   - The last step is calculated to land exactly on `northSlabTopY` (`jerusalemArchitecture.ts:1562-1570`).
   - The bridge is always 2.8 m longer than the gap it spans (`:1588-1599`), so the measured gap is always 0.
   - Restoring the old wrong index would still pass.
   - The "measured" slab height samples only the centreline (`:1549-1554`), while the real slab also samples its corners (`:1449-1461`).
   - **Fix:** Read the emitted slab, and check its position against the Triple Gate.
2. **Herod's outer wall can overshoot its own coping:** `segH = Math.max(32, …)` is centred on the intended span (`:1048-1051`). Where the span is under 32 m, the wall rises up to ≈3.3 m above `wallTop`, burying the coping and recreating steps. Towers have the same problem (`:1077`).
3. **Other tests that cannot fail:**
   - The portal gap is always 11.0 (`:488`, `:1514-1518`).
   - The Triple Gate foot and deck always differ by 0.3 m (`:1510`, `:1523`).
   - The pad check still tests a value capped at 1.25 (`sharedHouseKit.ts:868-873`).
4. **Tunnel overlay:** Both layers use `depthTest: false` (`hezekiahWorld.ts:276, 287`), so the tunnel covers the wall it should pass beneath. Fade or clip the terrain and wall above it instead.
5. **Rows can block cross-alleys:** Street and alley rows skip the alley check (`sharedHouseKit.ts:1010`). Only infill uses it.
6. **Alley mask:** Texels are ≈6.8 m wide against 9.8 m lanes (`:152`, `:233`). Fit the mask to the city's bounds rather than the whole world.
7. **Terrain:** The foreground is blotchy in `qa_4` and `qa_6`. The new grit (`jerusalemShaders.ts:305-306`) is too weak to show.
8. **House variety:**
   - Hezekiah supplies no `awning` material (`hezekiahWorld.ts:376-385`), so only two of six `lot` types get a rooftop feature.
   - `lot` awnings have no posts and float 1.75 m above the roof (`sharedHouseKit.ts:409-410`).
9. **Stepped Stone Structure, ledges and trail:** The structure is unproven in these captures. The visible ledge looks like dark wood, and the trail still looks drawn on.
10. **Viewpoint labels:** They are unreadable in `qa_7` and `qa_8`. The settled style is dark on light (`index.css:83-86`), so these may be mid-transition captures. Recheck after the UI settles.

**Best order of work:** fix Herod's fill order and budget first, then the wall height floor and the Hulda test. For Loop #8, recapture `qa_3` facing the Stepped Stone Structure and Gihon, and move the Hulda camera so the stair foot is visible. Closing the P1 alone won't reach 8.5. The largest remaining gains are in terrain detail, house silhouettes and a true tunnel cutaway.

VERDICT: FAIL


---

## Loop #8 — Local working tree (`omitBottom` + district-first Herod + city-fitted mask + non-tautological Hulda + tunnel `depthTest`) (VERDICT: FAIL · 8.12 / 10 · 0 P0 · 0 P1 · 10 P2)

> `SESSION_ID: af0f60e7-58b0-4339-b4ee-288c4a7e39b8` · `DURATION: 2m36s`

# M27.5 Loop #8 audit: uncommitted working tree

**Result: FAIL, 8.12 / 10 (up from 7.99), with 0 P0, 0 P1 and 10 P2.** The Herod density P1 is closed. The score is still 0.38 short of the 8.5 bar, held back by terrain, house massing, the tunnel and rock work.

**Limits of this audit**
- I read all 10 PNGs and the current source. I had no shell, so I did not run `git diff`, tests or a build. Those results are yours.
- "≈" marks my hand estimates from the code.
- `qa_7` shows **27 dc** in the HUD, not the 31 you listed.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The stair treads are easier to read, the podium has relief, and the active pill is crisp.
   - **Defects:** The palace half of the city is bare. One brick pattern covers the podium, stair and walls. Western houses are still separate cubes.
2. **`qa_extra` palace landing**
   - **Improved:** The landing is clear, and the southern rows read as a neighbourhood.
   - **Defects:** It nearly repeats `qa_1`. The "pale limestone" ledge at bottom right is a dark brown disc with a wood-like grain.
3. **`qa_3` David slope**
   - **Improved:** This is a much better angle. The full circuit, dense ridge, Gihon pool and Stepped Stone Structure are all in frame.
   - **Defects:** The structure is a small patch ringed by loose brown slabs, and its ribs barely show. The Gihon label covers the bastion tower. Smooth terrain fills over half the frame.
4. **`qa_2` Herod SE**
   - **Improved:** The city is now continuous to the skyline. All five portals and the road join are clear.
   - **Defects:** Houses in the foreground and middle are detached cubes on bare soil, with no visible alleys. The SE wall still descends in blocks. No viewpoint pill is active.
5. **`qa_extra` Hulda**
   - **Improved:** This is the best Herod frame so far. The stair foot, plaza and road join are unobstructed, and the city reaches Herod's Palace.
   - **Defects:** House spacing is uniform, with few visible streets or districts. The Kidron slope is smeared.
6. **`qa_4` Solomon Gihon**
   - **Improved:** The ridge is dense, and the pool and grotto are readable.
   - **Defects:** The foreground is still blurry blotches, not crisp grit. The caption names a viewpoint, but no pill is active.
7. **`qa_8` Solomon Temple**
   - **Improved:** It is still the strongest hero frame, and the active pill is now readable.
   - **Defects:** The paving grid dominates, and the court is empty.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** It is a convincing crowded capital with clear main streets.
   - **Defects:** Awnings can't be made out at this distance. The roofs are uniform, the tents are cut off by the frame, and the foreground is soft.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The tunnel no longer paints over the city wall.
   - **Defects:** Only two disconnected black fragments remain, and the guide between them is almost invisible. I can't make out the portal frames or keystones.
10. **`qa_7` Nehemiah**
    - **Improved:** The ridge is dense and terraced, with readable lanes and some awnings.
    - **Defects:** Both pills are white with unreadable labels. The houses are near-identical, and the scaffolding is one small orange patch.

## 2. Loop #7 closure

### P1

| Item | Status | Code evidence | Visual evidence |
|---|---|---|---|
| #1 Herod density and fill order | **FIXED** | District-first sort (`sharedHouseKit.ts:1067-1085`), 1,560 cap and 25 m rows (`jerusalemArchitecture.ts:1800, 1834-1836`), bottom-face removal (`sharedGeometry.ts:35-47`) | The large voids are gone in `qa_2` and the Hulda view. HUD shows 440,014 triangles. Smaller gaps remain (P2 #1). |

### P2 items: 3 fixed, 7 partial

| # | Item | Status | Note |
|---|---|---|---|
| 1 | Hulda metrics | **FIXED** | The 35 m check uses the emitted slab, so it would catch the old index bug. The end-height check still can't fail (P2 #6). |
| 2 | Herod SE wall | **PARTIAL** | Anchoring is correct (`:1053-1055, 1083-1085`), but the steps are still visible. |
| 3 | Tests that cannot fail | **PARTIAL** | The tree-triangle check is useful. The slope check is not. |
| 4 | Tunnel | **PARTIAL** | Occlusion works, but the route is now hard to follow. |
| 5 | Cross-alley clearance | **PARTIAL** | The check exists but is too loose (P2 #5). |
| 6 | Alley mask | **FIXED** | Resolution is far better (below). |
| 7 | Foreground grit | **PARTIAL** | The code is there, but the result still looks blotchy. |
| 8 | Awnings | **FIXED** | Supplied in all five eras, with two posts each. |
| 9 | Stepped Stone Structure and trail | **PARTIAL** | The reframing and trail strip removal worked. The ledges still look wrong. |
| 10 | Viewpoint pills | **PARTIAL** | Fixed in most shots, but not `qa_7`. |

**Mask resolution at 256 px (x × z, metres per texel):**

| David | Solomon | Hezekiah | Nehemiah | Herod |
|---|---|---|---|---|
| 0.75 × 1.73 | 0.84 × 2.63 | 2.36 × 3.31 | 0.94 × 4.00 | ≈4.5 × 4.6 |

The comments claiming 384 px and "~1.1–2.4 m/texel" are wrong (`sharedHouseKit.ts:141`, `jerusalemArchitecture.ts:1870`).

## 3. Scorecard

| Category | Weight | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | 8.0 | 8.2 | **8.3** | Hulda join proven; terrain still soft |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | 7.6 | 7.8 | **7.9** | Better skyline; cubes persist |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | 8.0 | 8.1 | **8.1** | Grit gain not visible; ledges look like wood |
| 4. Urban fabric and props | 15% | 5.0 | 6.6 | 6.0 | 6.5 | 6.9 | 7.6 | 7.9 | **8.3** | Herod is now a city; gaps remain up close |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | 7.8 | 7.8 | **7.9** | Gihon reads well; rocks are weak |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | 8.0 | 8.0 | **8.2** | Herod's density is credible |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | 7.8 | 7.9 | **7.9** | Better framing; tunnel and pill faults |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | 8.2 | 8.2 | **8.3** | Within budget; some tests still prove little |

**Weighted Overall Score: 8.12 / 10**

## 4. Remaining findings

### P0
None.

### P1
None.

### P2

1. **Herod's rows still have gaps (`qa_2`).**
   - Two back-to-back lots need ≈25.75 m on average, but rows are 25 m apart (`sharedHouseKit.ts:1045, 1084`; `jerusalemArchitecture.ts:1800, 1841`). Only 0.56 m of overlap is allowed, so many second-side lots are probably rejected.
   - A rejected lot still advances the cursor by its full width, leaving a hole (`sharedHouseKit.ts:1057`).
   - **Fix:** Retry with a shallower lot, or cap Herod's lot depth at ≈10.5 m.
2. **Terrain blotches have a likely shader cause.**
   - `bumpGradX` subtracts `micro`, which is a different noise function, so the result is a random tilt and not a slope (`jerusalemShaders.ts:323`).
   - The real pebble bump is too weak to compete with it (`:321-322`).
   - **Fix:** Sample the same noise twice, divide by the offset, and compute X and Z separately.
3. **The tunnel view doesn't show a tunnel.**
   - No terrain is cut away. The tube mostly shows where its 3.6 m radius breaks the surface, because its control points sit only 3.0–4.0 m deep (`hezekiahWorld.ts:228-231, 271`).
   - The 0.28 guide is too faint to connect the ends (`:335`).
   - **Fix:** Clip or fade the terrain along the route, and strengthen the guide.
4. **Viewpoint selection goes stale when the era changes.**
   - `activeViewpointId` is only set at mount, by click or by number key (`SceneViewerShell.tsx:294, 959, 1559`). The caption falls back to the first viewpoint (`:363`), but the pill needs an exact match (`:1551`). This explains `qa_4` and probably `qa_2`.
   - The white pills in `qa_7` have now appeared in two loops. "Mid-transition" is unproven, because newly mounted buttons don't normally animate.
   - **Fix:** Reset the ID when the era changes, then check computed styles once the UI settles.
5. **Cross-alley clearance is too loose.** It measures from the house centre using `min(w, d) * 0.36 + 1.5` (`sharedHouseKit.ts:957`). A 13.5 × 9 m lot can cross the alley centreline by ≈2 m. Test the rotated footprint instead.
6. **Some tests still can't fail on their own.**
   - Herod's 22% coverage check is redundant: 1,400 houses at minimum lot size already give 23.7% (`fortification.test.ts:367-368`).
   - The 520,000 m² figure is also questionable. I estimate ≈626,000 m² inside the wall after removing the Temple Mount.
   - `unclampedSlopeM` is a maximum minus a minimum, so finite terrain always passes (`:253, 326`).
   - The last stair height is calculated to equal the slab height (`jerusalemArchitecture.ts:1576, 1583`), and the portal gap is always 11.0 (`:493`).
   - **Fix:** Test the largest empty area and the share of each lane that is built up.
7. **The test gate may be red.** Vitest normally exits with an error on unhandled errors, and I found no override. `npm run check` chains with `&&` (`package.json:10`), so it would stop before typecheck and build. Yield between disposal cycles and confirm exit code 0. If it exits non-zero consistently, treat it as a release blocker.
8. **Herod's SE wall still steps down in blocks.** The height floor is reapplied after smoothing (`jerusalemArchitecture.ts:1043-1045`), and each segment has a flat top. Use sloped segments or deliberate, regular steps.
9. **The Stepped Stone Structure is underwhelming.** The ledges are low-detail squashed spheres (`sharedRocks.ts:56`, `davidWorld.ts:169-175`) that read as loose brown discs. Use angular, embedded bedrock shelves and deepen the ribs.
10. **Houses and materials repeat.** Cubes dominate every era, and David's palace shares one brick pattern with its podium and walls. Lot awnings also have no underside, so they will vanish when seen from below (`sharedHouseKit.ts:423`).

**Best order of work:** start with the shader bump and Herod's lot depth, which are small changes affecting the most heavily weighted categories. Then build a true tunnel cutaway, fix the viewpoint reset, and add L-shaped and courtyard houses. Herod has only 9,986 triangles of headroom, so new house shapes must replace existing geometry.

VERDICT: FAIL


---

## Loop #9 — Local working tree (`rockMicroHeight` + terrain `discard;` tunnel + L-shaped/twin-tier lots + David palace plaster + strict EXIT 0) (VERDICT: FAIL · 8.25 / 10 · 0 P0 · 1 P1 · 9 P2)

> `SESSION_ID: 8f6e0dc4-acf8-486e-900c-b9cc7524309a` · `DURATION: 2m30s`

# M27.5 Loop #9 audit: uncommitted working tree

**Result: FAIL, 8.25 / 10 (up from 8.12), with 0 P0, 1 P1 and 9 P2.** City massing, terrain shading and the tunnel route all improved. The new David shelves are a visible regression, and the tunnel's main water mesh never reaches the screen.

**Limits of this audit**
- I read all 10 PNGs and the current source. I had no shell, so I did not run `git diff`, tests or a build. The exit-0 result is yours, not something I verified.
- "≈" marks my hand estimates from the code.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** Plaster hall walls now separate from the podium, and the roofline is more varied.
   - **Defects:** A blank white box sits outside the east wall. No pill is highlighted, although the caption names `다윗성 전경`. The cedar roofs read as flat terracotta slabs.
2. **`qa_extra` palace landing**
   - **Improved:** This is now a distinct shot, with clear treads, portico and stepped houses.
   - **Defects:** More white slabs show at right. The podium, wings and city wall still share one brick-like pattern.
3. **`qa_3` David slope**
   - **Improved:** The ridge is dense, and the full circuit and Gihon pool read well.
   - **Defects:** The shelves are the brightest objects in the frame and look like placeholders. Over half the frame is smooth terrain, and the Gihon label still covers the tower.
4. **`qa_2` Herod, Mount of Olives**
   - **Improved:** The Temple Mount composition is strong, Gethsemane is readable and the pill is correct.
   - **Defects:** Bare strips still separate the house rows. The SE wall looks faceted. The tomb tip pokes out above the pill bar.
5. **`qa_extra` Hulda**
   - **Improved:** All five portals, the stair foot and the road join are clear. The city looks continuous.
   - **Defects:** There is bare ground near Herod's Palace and below the Temple Mount. Rows are uniform and the SE wall shows staggered panels.
6. **`qa_4` Solomon Gihon**
   - **Improved:** The random dark blotches are gone, the pool is clear and the rooflines vary.
   - **Defects:** The foreground is still soft, not crisp. The caption says "First Temple view", but no temple is in frame.
7. **`qa_8` Solomon Temple**
   - **Improved:** It is still the best hero shot, with a correct pill.
   - **Defects:** The paving grid dominates a large, empty court.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** It is a convincing refugee capital with readable main streets.
   - **Defects:** The tents are cropped, the slopes are soft and the houses merge into one tone.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The route can now be followed from Gihon to Siloam, with no sky showing through.
   - **Defects:** It reads as flat black tape with a thin, dim cyan stripe. I can't see any trench depth, rim bevel or keystones.
10. **`qa_7` Nehemiah**
    - **Improved:** The ridge is dense and terraced, and both labels are readable.
    - **Defects:** The highlight is on `스룹바벨 성전` while the caption says `52일 성벽 전경`. The scaffolding is still one small orange patch.

## 2. Loop #8 P2 closure: 3 fixed, 7 partial

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Herod lot depth and retry | **PARTIAL** | The code is in (`jerusalemArchitecture.ts:1835-1840`, `sharedHouseKit.ts:1100-1115`). Gaps are smaller but still visible, and the retry has a spacing flaw (P2 #2). |
| 2 | Terrain bump | **FIXED** | Correct X/Z differences of one function (`jerusalemShaders.ts:257-259, 360-368`). Blotches are gone in `qa_4`; softness remains as P2 #3. |
| 3 | Tunnel cutaway | **PARTIAL** | The terrain discard works (`:263-272`), but the channel tube hides the water (P2 #1). |
| 4 | Pill reset and contrast | **PARTIAL** | Contrast is fixed, but `qa_1` and `qa_7` disagree with their captions. |
| 5 | Rotated cross-alley check | **FIXED** | Centre and four corners are tested at 2.15 m (`sharedHouseKit.ts:992-1013`). |
| 6 | Tests that can fail | **PARTIAL** | The area and BC slope checks improved. The void check has a hole (P2 #6). |
| 7 | Strict exit 0 | **FIXED** | The yield is present (`jerusalemEras.test.ts:150`). The exit code is as you reported it. |
| 8 | SE wall | **PARTIAL** | Smoothing and tilt are in (`jerusalemArchitecture.ts:1036-1065`), but facets remain. |
| 9 | Stepped Stone Structure | **PARTIAL** | The ribs are deeper. The shelves are now worse than the discs they replaced (P1 #1). |
| 10 | House shapes, awnings, palace | **PARTIAL** | L-shaped and two-tier houses and the plaster hall work. Herod's compact awnings still have no underside (`sharedHouseKit.ts:506`). |

## 3. Scorecard

| Category | Weight | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | 8.0 | 8.2 | 8.3 | **8.4** | Blotches gone; shelves barely embedded |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | 7.6 | 7.8 | 7.9 | **8.2** | Real gain from new house shapes |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | 8.0 | 8.1 | 8.1 | **8.2** | Better palace; blank white rock |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | 6.0 | 6.5 | 6.9 | 7.6 | 7.9 | 8.3 | **8.4** | Denser; row gaps persist |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | 7.8 | 7.8 | 7.9 | **8.0** | Tunnel gain offset by shelves |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | 8.0 | 8.0 | 8.2 | **8.3** | Tunnel route now makes sense |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | 7.8 | 7.9 | 7.9 | **8.0** | Readable pills, wrong state twice |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | 8.2 | 8.2 | 8.3 | **8.4** | Better gates; no draw-call headroom |

**Weighted Overall Score: 8.25 / 10**

The Loop #6–#8 tables list category 4 for L2 as 6.6. The original Loop #2 score was 5.6, which I use here.

## 4. Remaining findings

### P0
None.

### P1

1. **David's bedrock shelves look like missing-material boxes (`davidWorld.ts:168-179`).**
   - **Visible in:** all three David shots, including the palace hero frame. I rate this P1 because the brown discs at least blended in; these draw the eye first.
   - **Material:** it is a flat colour with no texture, and it renders near-white in sunlight.
   - **Embedding:** the slope here is ≈0.57. The outer corners drop ≈3.8–4.1 m, but the boxes reach only 3.45–3.75 m below centre. The downhill faces are almost fully exposed, and some corners may float by ≈0.3 m.
   - **Fix:** use the existing `createNaturalQuarryRockMaterial` (`jerusalemShaders.ts:529`) in a darker tone. Sink each shelf from its lowest corner and break up the box outline.

### P2

1. **The tunnel's main water stream is hidden (`hezekiahWorld.ts:277-338`).**
   - The "channel" is a closed tube of radius 4.1 m that writes depth. The water tube (radius 2.0 m) sits inside it, draws later and fails the depth test.
   - The cyan stripe in `qa_6` is therefore the 0.55 guide, not the "vivid" stream.
   - The tube is also wider than the portal frames (4.1 m against 3.25 m), which helps explain the missing keystones.
   - The cut follows straight lines while the tube follows a curve, so they drift apart by ≈2 m.
   - **Fix:** build an open U-shaped channel with lit walls, and pass sampled curve points to the shader.
2. **The lot retry causes more retries (`sharedHouseKit.ts:1102-1112`).**
   - The narrower lot stays centred on the original width, but the cursor advances only by the narrower width.
   - In Herod, the next full-size lot then overlaps by ≈0.9–1.1 m, and only 0.56 m is allowed. It usually fails and shrinks too, until a random gap breaks the chain.
   - **Fix:** centre the retry at `cursor + rw * 0.5`.
3. **Terrain is still soft in `qa_3`, `qa_4` and `qa_5`.** The shading error is fixed, but large slopes lack rocks, scrub and terrace lines. This now needs content, not more noise.
4. **Pill, caption and camera can disagree.**
   - Pill and caption use the same state, so `qa_7` is probably caught mid-transition (`SceneViewerShell.tsx:1569-1575`). A reload alone would not explain it, because newly mounted buttons don't normally animate.
   - Separately, an era change resets the pill (`:346-349`) but does not move the camera to that view (`:908-916`).
   - **Fix:** remove the colour transition, fly to the default view on era change, and recapture once the UI settles.
5. **Herod's SE wall is still faceted (`jerusalemArchitecture.ts:1050-1077`).**
   - The tilt divides a two-segment height change by ≈11.5 m when the real span is ≈12.8 m, so it over-tilts by ≈11%.
   - Boxes at least 32 m tall rotate about their centres, which shifts their tops away from the coping. The merlons stay level.
   - **Fix:** build one continuous wall strip with a shared top edge.
6. **The void test ignores the worst voids (`fortification.test.ts:383`).**
   - `best < 120` skips any point 120 m or more from a house.
   - The grid starts at x = −220, so it never checks the Upper City gap you disclosed.
   - A 42 m limit still allows open circles ≈84 m wide.
   - Herod's slope check is still only `>= 0` (`:326`).
7. **Herod has almost no performance headroom.** It sits at 79 draw calls against a limit of under 80, and 446,918 of 450,000 triangles. Any new prop must replace something.
8. **Framing problems remain.** These are the tomb tip in `qa_2`, the label over the Gihon tower in `qa_3` and the cropped tents in `qa_5`.
9. **Materials and props still repeat.** Podium, wings and walls share one stone pattern, Solomon's court is empty and Nehemiah's scaffolding is minimal.

**Best order of work:** fix the shelves, tunnel channel, retry spacing and pill transition first, since all four are small, local changes. Those alone probably won't reach 8.5. The rest has to come from slope detail, a continuous SE wall and a dressed Temple court.

VERDICT: FAIL


---

## Loop #10 — Local working tree (David outcrops & palace wings + open U-channel tunnel + Herod wall ribbon + Temple court props + Nehemiah 6-site scaffolding) (VERDICT: FAIL · 8.31 / 10 · 0 P0 · 2 P1 · 9 P2)

> `SESSION_ID: e81c0542-d469-40bc-9fb4-fb408ebfaa8f` · `DURATION: 2m37s`

# M27.5 Loop #10 audit: uncommitted working tree

**Result: FAIL, 8.31 / 10 (up from 8.25), with 0 P0, 2 P1 and 9 P2.** The tunnel, court and framing improved. However, two features added this loop don't render properly: David's field boulders never appear, and Herod's new wall ribbon ignores the time of day.

**Limits:** I read all 10 PNGs and the source. I had no shell, so I ran no `git diff`, tests or build; those results are yours. "≈" marks hand estimates.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The white box is gone, and hall, wings and podium now differ. The pill is correct.
   - **Defects:** A smooth cream lump sits outside the east wall. Nearby rubble shows a black masonry grid and looks like wire cages. The roofs are still flat red slabs.
2. **`qa_extra` palace landing**
   - **Improved:** Strong low angle, with readable stairs and portico.
   - **Defects:** Oversized blocks with black joints dominate the near wall. The left slope is bare.
3. **`qa_3` David slope**
   - **Improved:** The Gihon pool and tower are unobstructed.
   - **Defects:** The outcrops read as four pale, smooth pancakes. No field boulders are visible. Small dark patches have no object above them. The HUD is faded, as you disclosed.
4. **`qa_2` Herod sunset**
   - **Improved:** Strong composition and a crisp pill.
   - **Defects:** City wall panels at lower left are teal-grey between brown towers. The tomb tip still shows, and the centre foreground is near-black.
5. **`qa_extra` Hulda overview**
   - **Improved:** Five portals, the stair foot and the road join are clear. The Upper City is fuller.
   - **Defects:** The active pill is unreadable. The SE wall still looks like staggered slabs, and bare strips remain between rows.
6. **`qa_4` Solomon overview**
   - **Improved:** City, Temple, palace and pool are all in frame, and the caption matches.
   - **Defects:** Terrace walls look like scattered logs, and boulders like white specks.
7. **`qa_8` Solomon Temple**
   - **Improved:** The braziers and tables add life. This is still the best hero shot.
   - **Defects:** The paving grid still dominates. The portico reads as a row of stubs, and the woodpile as a brown stepped block.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** The siege camp is now legible, and the city is dense.
   - **Defects:** The leftmost tents touch the frame edge. Dark wedges stick out of the west slope, and houses merge into one tone.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The bright route is easy to follow from Gihon to Siloam.
   - **Defects:** It reads as a blue rope painted across the wall face. The trough shows only as brown slivers, and the active pill is unreadable.
10. **`qa_7` Nehemiah**
    - **Improved:** Pill and caption agree, and the ridge is dense.
    - **Defects:** Scaffolding is visible at two frame-edge spots, not six clear sites. The outer slope is empty.

## 2. Loop #9 closure

### P1

| Item | Status | Evidence |
|---|---|---|
| David bedrock shelves | **PARTIAL, now P2** | The quarry material and lowest-corner anchoring are in (`davidWorld.ts:169-195`), and the white boxes are gone. The shapes still look artificial. |
| Cedar Palace materials | **FIXED** | `davidWorld.ts:243-255`; visible in `qa_1`. |

### P2: 3 fixed, 6 partial

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Tunnel trough and water | **PARTIAL** | The open channel and 9-segment cut are in (`hezekiahWorld.ts:270-384`). The guide tube still covers the ribbon (P2 #1). |
| 2 | Lot retry and awnings | **FIXED** | `sharedHouseKit.ts:1106-1113`, `:506`. |
| 3 | Hillside content | **PARTIAL** | David's boulders are missing (P1 #1), walls don't follow the ground (P2 #2), and Nehemiah has none (P2 #3). |
| 4 | Pill and era camera | **PARTIAL** | The camera snap works (`SceneViewerShell.tsx:910-920`). A CSS transition remains (P2 #4). |
| 5 | Herod wall ribbon | **PARTIAL** | The geometry is continuous (`jerusalemArchitecture.ts:1048-1122`), but its lighting is frozen (P1 #2). |
| 6 | Void and slope tests | **FIXED** | `fortification.test.ts:336`, `:380-411`. |
| 7 | Herod headroom | **FIXED** | The HUD shows 67 dc and 439,906 tris. |
| 8 | Framing | **PARTIAL** | `qa_3` and `qa_4` are fixed. The `qa_2` tomb tip remains. |
| 9 | Court and scaffolding | **PARTIAL** | The court is better. Scaffolding is still marginal on screen. |

## 3. Scorecard

| Category | Weight | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | 8.0 | 8.2 | 8.3 | 8.4 | **8.3** | Level terrace walls on slopes |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | 7.6 | 7.8 | 7.9 | 8.2 | **8.4** | Better court and framing |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | 8.0 | 8.1 | 8.1 | 8.2 | **8.2** | Palace gain offset by ribbon |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | 6.0 | 6.5 | 6.9 | 7.6 | 7.9 | 8.3 | 8.4 | **8.5** | Fuller Upper City, dressed court |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | 7.8 | 7.8 | 7.9 | 8.0 | **8.2** | Clear route, weak outcrops |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | 8.0 | 8.0 | 8.2 | 8.3 | **8.4** | Court and siege camp |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | 7.8 | 7.9 | 7.9 | 8.0 | **8.1** | Captions agree; two unreadable pills |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | 8.2 | 8.2 | 8.3 | 8.4 | **8.3** | Real headroom; two shader defects missed |

**Weighted Overall Score: 8.31 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **David's field boulders never appear (`davidWorld.ts:418`).**
   - They are an `InstancedMesh` using `createNaturalQuarryRockMaterial`, whose vertex shader has no `USE_INSTANCING` branch (`jerusalemShaders.ts:546-565`).
   - All 58 therefore draw at the world origin, buried under Mt. Moriah. They still count in the HUD stats.
   - Three's shadow shader does apply instancing, so the shadows land in the right places. That likely explains the ownerless dark patches in `qa_3`.
   - The water in the 10 Temple lavers has the same fault (`solomonTemple.ts:397`, `sharedShaders.ts:263`), in both Solomon and Hezekiah.
   - **Fix:** add the instancing branch from `jerusalemShaders.ts:428-434` to both shaders.
2. **Herod's wall ribbon ignores atmosphere changes (`jerusalemArchitecture.ts:1116`).**
   - `mWall` is a `ShaderMaterial`, and `mWall.clone()` deep-copies its uniforms. The ribbon loses its link to the shared sun, ambient, fog, sepia and event-light values.
   - It keeps the lighting from when the world was built. This matches the teal panels in `qa_2`, and night and sepia should mismatch too.
   - **Fix:** build a second material with `createHerodianAshlarMaterial(..., shared, ...)`, or reassign the shared uniforms after cloning.

### P2

1. **The tunnel guide covers the real water (`hezekiahWorld.ts:386-391`).** The tube ignores depth and draws last, so it paints over both the ribbon and the city wall. Show it only where the ribbon is hidden, at much lower opacity.
2. **Terrace walls don't follow the ground (`davidWorld.ts:408`, `solomonWorld.ts:209`, `hezekiahWorld.ts:466`).** Each is a level box 30–44 m long, set from one centre height with only ≈1.7 m below grade. Ends bury or float, and the underside is stripped. Split them into short segments that sample the terrain.
3. **Nehemiah has no slope terraces or field boulders.** The comment at `nehemiahWorld.ts:226` promises walls, but the code only plants trees.
4. **The active pill can be unreadable.**
   - The Tailwind transition was removed, but `.btn-primary-apple` still animates `background-color` for 180 ms (`index.css:87-89`).
   - Text turns dark at once while the background lags, which matches `qa_extra_hulda` and `qa_6`.
   - Remove that transition and recapture. If it persists once settled, treat it as P1.
5. **An era change doesn't cancel a camera flight (`SceneViewerShell.tsx:913-920`).** An active `flyAnimRef` would overwrite the new position on the next frame. Set it to null there.
6. **David's outcrops and rubble look artificial (`davidWorld.ts:167-195`).** Break up the smooth discs, and stop using wall masonry on boulders.
7. **The SE wall still looks stepped.** The separate coping boxes use a ≈16.6 m span where the real one is ≈13 m, so they under-tilt by about 20% (`jerusalemArchitecture.ts:1128-1136`). Merlons stay level.
8. **The court portico roof floats (`solomonTemple.ts:136`).** Its underside is ≈1.1 m above the wall top, with no rear support and no underside face.
9. **Test and capture gaps remain.**
   - No test builds Hezekiah with the tunnel on, so the 251,028-triangle overrun passes unnoticed.
   - No test covers instanced custom shaders or cloned uniforms.
   - `qa_2` still shows the tomb tip, and Nehemiah's scaffolding needs a closer view.

**Best order of work:** fix both P1s, the pill transition and the flight cancel first, since all four are small. Next, rebuild the terrace walls and tone down the tunnel guide. Reaching 8.5 will also need better outcrops and a cleaner SE wall crest.

VERDICT: FAIL


---

## Loop #11 — Local working tree (`USE_INSTANCING`, Herod wall ribbon shared uniforms, segmented terrace walls, Nehemiah slopes, portico flush, `<= 250k` tunnel ON) (VERDICT: FAIL · 8.43 / 10 · 0 P0 · 0 P1 · 9 P2)

> `SESSION_ID: 55c11171-f563-4b80-b676-5e81ab2c8b0b` · `DURATION: 2m08s` · `COST: $1.49`

# M27.5 Loop #11 audit: uncommitted working tree

**Result: FAIL, 8.43 / 10 (up from 8.31), with 0 P0, 0 P1 and 9 P2.** Both Loop #10 P1s are closed in code and pixels. Two problems hold the score down: the new rock tint turns every slope boulder orange-brown, and the tunnel water runs uphill to Siloam.

**Limits**
- I read all 10 PNGs, the full diff and the relevant source.
- `vitest` and `tsc` needed approval and did not run, so the 95/95 and type-check results are yours, not mine.
- `dist/index.html` (22:52:05) is newer than every source file I timestamped. I couldn't check the capture times.
- "≈" marks hand estimates.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The wire-cage rubble is gone. Hall, wings and podium read separately.
   - **Defects:** The boulder at right is saturated orange-brown, like a clay lump. The roofs are flat red slabs, and one stone pattern covers podium, stairs and walls.
2. **`qa_extra` palace landing**
   - **Improved:** Strong low angle. Field boulders now render.
   - **Defects:** Two upright orange blobs flank the Stepped Stone Structure and look placed, not like bedrock. The three ribs look like loose beams.
3. **`qa_3` David slope**
   - **Improved:** Boulders and terrace walls are visible, Gihon is clear, and the HUD is at full opacity.
   - **Defects:** Rocks clash with the tan ground. The outer hills are still mostly bare.
4. **`qa_2` Herod sunset**
   - **Improved:** The wall ribbon is warm brown, with no teal panels.
   - **Defects:** A pale tomb tip still shows above the caption (≈288, 795). The Kidron foreground is near-black, and the city houses look pale and khaki against it.
5. **`qa_extra` Hulda overview**
   - **Improved:** The pill is crisp. All five portals, the stairs and the road join are clear.
   - **Defects:** The SE wall still reads as alternating upright slabs. Bare strips remain between Upper City rows.
6. **`qa_4` Solomon overview**
   - **Improved:** The whole city is framed, and terrace walls sit on the ground.
   - **Defects:** From this height the terraces look like scattered sticks and the boulders like specks.
7. **`qa_8` Solomon Temple**
   - **Improved:** Water shows in all five near-side lavers and the far-side ones in view. The portico roof meets the wall. This is the best hero shot.
   - **Defects:** The temple hides some far lavers, so I can't confirm all 10 by eye. The paving grid dominates, and the woodpile is mostly behind the caption card.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** The camp has a clean left margin. The pill is crisp.
   - **Defects:** The city is small in frame, and its houses merge into one tone.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** The thick blue rope is gone, and the route is subtler.
   - **Defects:** It now reads as a thin blue cable beside a brown picket fence. I can't make out chevrons, and the line still crosses the wall face. No viewpoint pill is active here, so this shot doesn't prove the pill fix.
10. **`qa_7` Nehemiah**
    - **Improved:** The slopes now have walls and boulders. Pill and caption agree.
    - **Defects:** I can pick out about four scaffolding sites, not six, and they read as flat orange patches.

## 2. Loop #10 closure

### P1

| Item | Status | Evidence |
|---|---|---|
| Instancing in rock and water shaders | **FIXED** | The branches are at `jerusalemShaders.ts:555-561` and `sharedShaders.ts:263-267`. Boulders show in `qa_3`, and laver water shows in `qa_8`. |
| Herod ribbon lighting | **FIXED** | Fresh shared-uniform material at `jerusalemArchitecture.ts:1117`. The ribbon matches the sunset in `qa_2`. |

### P2: 5 fixed, 4 partial

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Tunnel X-ray guide | **PARTIAL** | `GreaterDepth` is correct (`hezekiahWorld.ts:393-397`), but it also draws through the trough's own near wall. |
| 2 | Segmented terraces | **FIXED** | `sharedRocks.ts:252-297`, used in all four BC eras. |
| 3 | Nehemiah slopes | **FIXED** | `nehemiahWorld.ts:229-246`; visible but faint in `qa_7`. |
| 4 | Pill transition | **FIXED** | `index.css:87`; active pills are crisp wherever one is shown. |
| 5 | Flight cancel | **FIXED** (code only) | `SceneViewerShell.tsx:1013`. Stills can't show it. |
| 6 | David outcrops | **PARTIAL** | The wire cages and discs are gone (`davidWorld.ts:168-209`). Colour and shape are still artificial. |
| 7 | SE wall coping | **PARTIAL** | The real span is used (`jerusalemArchitecture.ts:1129-1130`), but the wall still looks slabbed. |
| 8 | Court portico roof | **FIXED** | The roof underside is at ≈4.245 m and the wall top at ≈4.25 m, so they meet (`solomonTemple.ts:116`, `:137`). |
| 9 | Tests and framing | **PARTIAL** | The new tests are in (`jerusalemEras.test.ts:54`, `:124-150`). The `qa_2` tomb tip remains. |

## 3. Scorecard

| Category | Weight | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | 8.0 | 8.2 | 8.3 | 8.4 | 8.3 | **8.5** | Terraces follow the ground |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | 7.6 | 7.8 | 7.9 | 8.2 | 8.4 | **8.4** | Portico gain; SE wall and outcrops weak |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | 8.0 | 8.1 | 8.1 | 8.2 | 8.2 | **8.3** | Ribbon fixed; rocks off-colour |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | 6.0 | 6.5 | 6.9 | 7.6 | 7.9 | 8.3 | 8.4 | 8.5 | **8.6** | Slopes populated in every BC era |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | 7.8 | 7.8 | 7.9 | 8.0 | 8.2 | **8.3** | Lavers filled; rock and tunnel weak |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | 8.0 | 8.0 | 8.2 | 8.3 | 8.4 | **8.3** | Uphill tunnel newly found |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | 7.8 | 7.9 | 7.9 | 8.0 | 8.1 | **8.4** | Pills and HUD clean |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | 8.2 | 8.2 | 8.3 | 8.4 | 8.3 | **8.6** | Useful new gates, as reported |

**Weighted Overall Score: 8.43 / 10**

## 4. Remaining findings

### P0
None.

### P1
None.

### P2

1. **The rock tint is applied on top of already-brown stone (`jerusalemShaders.ts:617`).**
   - The shader's palette is already limestone and ochre. Multiplying by `#b8a68d` (≈0.48 / 0.38 / 0.27 linear) cuts brightness by more than half and nearly doubles the red-to-blue ratio.
   - This is the likely cause of the orange rocks. It affects `davidWorld.ts:168,170`, `solomonWorld.ts:216`, `hezekiahWorld.ts:479` and `nehemiahWorld.ts:245`.
   - **Fix:** use a near-white, slightly cool tint, then match it to the terrain by eye.
2. **The tunnel water runs uphill (`hezekiahWorld.ts:227-234`).**
   - The middle control points are set 3–4 m below the local ground, not on a falling gradient.
   - By hand from `jerusalemMath.ts`, ground at (−14, 718) is ≈11 m. The curve therefore drops from 24.6 to ≈7.5, then climbs about 16 m to Siloam. Terrain noise could shrink that climb, but not remove it.
   - The caption in `qa_6` promises 24.3 → 23.96. Earlier loops missed this.
   - **Fix:** interpolate Y steadily from Gihon to Siloam, adjust the route or cutaway to suit, and add a test that Y never rises.
3. **The tunnel cutaway is hard to read (`hezekiahWorld.ts:279-320`, `:393-397`).** Trough walls 4.2 m high hide the ribbon from this camera. Lower the near lip, and limit the guide to the wall crossing.
4. **David's outcrops still look like separate lumps (`davidWorld.ts:171-209`).** Each is an 80-face distorted sphere. Use wider, lower, overlapping ledges set into the slope.
5. **The SE wall still looks slabbed (`jerusalemArchitecture.ts:1034`, `:1139-1162`).** Towers repeat every fifth segment, restart at each path corner, and crowd the crest. Merlons also tilt at only half the slope. Space towers by distance along the whole wall.
6. **Framing in `qa_2` and `qa_5`.** The tomb tip remains after the camera change (`scenes.ts:33-34`), and the Hezekiah city is too small in frame (`jerusalemEraData.ts:174-175`).
7. **The `qa_2` tonal balance is off.** The valley floor is nearly black while the houses stay pale. Lift the terrain fill light slightly at sunset, and check the house materials under the same light.
8. **Nehemiah's scaffolding reads as orange patches (`nehemiahWorld.ts:146`).** The theme of this era is the wall repair, so it needs visible poles, decks and a closer viewpoint.
9. **Materials still repeat.** David's podium, stairs and walls share one pattern, the palace roofs are untextured (`davidWorld.ts:115`), and Solomon's paving grid is too strong.

**Best order of work:** fix the rock tint first, because it is a small change that improves several shots at once. Next fix the tunnel gradient and cutaway together, then the SE tower spacing. The gap to 8.5 is only 0.07, so those three, done cleanly, could close it.

VERDICT: FAIL


---

## Loop #12 — Local working tree (`#eceae4` rock tint, flattened ledges, monotonic tunnel descent, Herod `rowSpacingM: 21` + plazas, 72m SE towers, sunset fill) (VERDICT: FAIL · 8.45 / 10 · 0 P0 · 1 P1 · 8 P2)

> `SESSION_ID: 8c8c2160-90f3-45b1-a84c-ca2b644b7a2c` · `DURATION: 2m02s` · `COST: $1.22`

# M27.5 Loop #12 audit: uncommitted working tree

**Result: FAIL, 8.45 / 10 (up from 8.43), with 0 P0, 1 P1 and 8 P2.** Rock colour, SE tower spacing, framing and chevron legibility all improved. The blocker is the tunnel: its gradient now falls, but the channel sits at or above ground for most of its route.

**Limits**
- I read all 10 PNGs, the diffs for the files you cited, and the relevant source.
- `vitest` and a terrain-sampling script needed approval and did not run. The 95/95, `tsc` and build results are yours, not mine.
- I could not compare `dist` and source timestamps.
- "≈" marks hand calculations from `jerusalemMath.ts`. They leave out fBM noise, so exact heights will shift by a few metres.

## 1. Per-screenshot visual inspection log

1. **`qa_1` David palace**
   - **Improved:** The large orange lump is gone, and the palace massing is clear.
   - **Defects:** Small brown stones remain (≈200,155 and ≈700,677). One block pattern covers podium, stairs and walls. Roofs are flat red slabs.
2. **`qa_extra` palace landing**
   - **Improved:** Ledges are lower, wider and paler.
   - **Defects:** They read as smooth pancakes on sand, not bedrock. Two boulders (≈577,687 and ≈612,791) are still mid-brown. The ribs still look like loose beams.
3. **`qa_3` David slope**
   - **Improved:** Boulders now match the ground. Gihon and the pill are clear.
   - **Defects:** Outer hills are bare, and the palace podium ends in an odd inverted wedge.
4. **`qa_2` Herod sunset**
   - **Improved:** The tomb tip no longer breaks into the view. The wall tone matches the sunset.
   - **Defects:** The valley floor is now dark brown, but still loses most detail at y≈700–790. A pale tomb sliver shows around the caption bar.
5. **`qa_extra` Hulda overview**
   - **Improved:** SE towers have an even rhythm, and the crest follows the slope. This is the clearest gain of the loop.
   - **Defects:** Bare contour strips remain between house rows. The market plaza reads only as a small pale patch (≈145,503).
6. **`qa_4` Solomon overview**
   - **Improved:** Clean court, wall and gatehouse.
   - **Defects:** Two labels cover most of the Temple, which is the subject. The foreground slope is empty.
7. **`qa_8` Solomon Temple**
   - **Improved:** Still the best hero shot. Laver water and bronze read well.
   - **Defects:** The paving grid dominates, and the caption card crops the woodpile.
8. **`qa_5` Hezekiah, tunnel off**
   - **Improved:** The city is larger, and the camp is fully in frame.
   - **Defects:** The city still spans only about 57% of the width. Houses merge into one tone, and the tents are specks.
9. **`qa_6` Hezekiah, tunnel on**
   - **Improved:** Chevrons are finally legible, and the pill is active and crisp.
   - **Defects:** The ribbon reads as a surface canal. It drops to a thin line behind houses (≈385–435, 435). This near-vertical view cannot reveal the height error in P1.
10. **`qa_7` Nehemiah**
    - **Improved:** Boulders look natural, and pill and caption agree.
    - **Defects:** I can pick out only two clear scaffold sites, both flat orange patches.

## 2. Loop #11 P2 closure: 3 fixed, 6 partial

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Rock tint | **FIXED** | `#eceae4` in all four BC eras. A few stones are still brown. |
| 2 | Uphill tunnel | **PARTIAL** | Y now falls (`hezekiahWorld.ts:228-239`), but the channel left the ground. See P1. |
| 3 | Cutaway legibility | **FIXED** | Lower lips (`:287-293`); chevrons visible in `qa_6`. |
| 4 | David outcrops | **PARTIAL** | Flatter (`davidWorld.ts:171-209`), but still separate smooth discs. |
| 5 | SE wall | **FIXED** | 72 m spacing and full merlon pitch (`jerusalemArchitecture.ts:1036-1040`, `:1152`). |
| 6 | Framing | **PARTIAL** | `qa_2` is largely solved. `qa_5` is better but still loose. |
| 7 | Sunset balance | **PARTIAL** | Fill light raised; the valley is still heavy. |
| 8 | Nehemiah scaffolding | **PARTIAL** | No scaffold or camera change in this diff. |
| 9 | Repeating materials | **PARTIAL** | Podium, roof and paving issues are unchanged. |

## 3. Scorecard

| Category | Weight | L1 | L2 | L3 | L4 | L5 | L6 | L7 | L8 | L9 | L10 | L11 | L12 | Reason |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1. Grounding and terrain | 15% | 6.0 | 6.3 | 7.2 | 7.2 | 7.9 | 8.0 | 8.2 | 8.3 | 8.4 | 8.3 | 8.5 | **8.3** | Raised tunnel, sunken plaza trees |
| 2. Silhouette and massing | 15% | 5.8 | 6.8 | 7.0 | 7.1 | 7.4 | 7.6 | 7.8 | 7.9 | 8.2 | 8.4 | 8.4 | **8.5** | SE wall rhythm |
| 3. UV and materials | 15% | 6.0 | 6.9 | 7.0 | 7.7 | 7.8 | 8.0 | 8.1 | 8.1 | 8.2 | 8.2 | 8.3 | **8.5** | Rock colour fixed |
| 4. Urban fabric and props | 15% | 5.0 | 5.6 | 6.0 | 6.5 | 6.9 | 7.6 | 7.9 | 8.3 | 8.4 | 8.5 | 8.6 | **8.5** | Denser rows; plazas badly integrated |
| 5. Water and rock | 10% | 5.0 | 5.7 | 6.8 | 7.1 | 7.4 | 7.8 | 7.8 | 7.9 | 8.0 | 8.2 | 8.3 | **8.4** | Better rock and chevrons |
| 6. Historical fidelity | 10% | 7.0 | 7.3 | 7.4 | 7.5 | 7.7 | 8.0 | 8.0 | 8.2 | 8.3 | 8.4 | 8.3 | **8.3** | Gradient right, but not a tunnel |
| 7. Polish and readability | 10% | 5.8 | 6.5 | 6.9 | 7.2 | 7.6 | 7.8 | 7.9 | 7.9 | 8.0 | 8.1 | 8.4 | **8.6** | Framing and pills |
| 8. Code, performance and tests | 10% | 7.5 | 7.7 | 7.9 | 8.1 | 8.3 | 8.2 | 8.2 | 8.3 | 8.4 | 8.3 | 8.6 | **8.5** | New test misses ground cover |

**Weighted Overall Score: 8.45 / 10**

## 4. Remaining findings

### P0
None.

### P1

1. **Hezekiah's tunnel now runs above ground (`hezekiahWorld.ts:228-239`, `:287-293`).**
   - At `(48, 646)` ground ≈22.3m vs trough floor ≈22–23m; at `(8, 672)` ground ≈19m vs ≈21–23m; at `(-14, 718)` ground ≈11m vs ≈21–23m (`≈9–12m` above ground).
   - **Fix:** Raise a City of David spur over the route in the Hezekiah heightfield, keeping the falling gradient. Assert at least 3 m of cover between portals, and add a low side-view screenshot.

### P2

1. **The new plazas are poorly integrated (`jerusalemArchitecture.ts:2048-2089`).** Trees sit below elevated plaza tops; perimeter walls rotate 8° while their offsets do not (`≈5.9m` sideways miss); market plaza is missing from `herodExclusions`.
2. **David's ledges look like smooth discs (`davidWorld.ts:171-209`).**
3. **Nehemiah's scaffolding still reads as orange patches (`nehemiahWorld.ts:146`).**
4. **Herod's Upper City still shows bare contour strips (`jerusalemArchitecture.ts:1880`).**
5. **The sunset valley is still heavy (`SceneViewerShell.tsx:170-171`).**
6. **Materials still repeat.**
7. **Labels hide the Temple in `qa_4`.**
8. **`qa_5` is still loosely framed (`jerusalemEraData.ts:174-175`).**

VERDICT: FAIL
