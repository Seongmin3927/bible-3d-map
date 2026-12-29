# M26 Pre-Push Audit (`0f383ca..HEAD`) — Opus 5.6 (`claude-opus-5-6`)

> Session ID: `626f8853-0e61-455c-bda8-f07fddc31405`
> Tool: `ask_opus.ps1 -Model claude-opus-5-6 -Mode read-only`
> Audited commit range: `0f383ca..3afb635` (Duration: 5m51s)

## 1. Verdict: **FAIL** (0 P0, 14 P1, 14 P2)

The code is sound on disposal, forbidden-building exclusions and static security. It fails on floating or buried geometry, a shader regression and Bible-text licensing.

**Limits of this audit**
- I had read and search tools only, so I did not run `git diff`, the tests, or a render.
- Findings are against the current source. Some may predate M26.
- Heights are hand-evaluated from the `get*Height` functions, so treat them as approximate.

## 2. Findings

Paths are relative to `src/components/scene/`.

### P1: fix before push

| ID | File:Line | Category | Issue | Concrete fix |
|---|---|---|---|---|
| P1-1 | `athens/AthensSceneViewer.tsx:29`, `sinai/SinaiSceneViewer.tsx:29`, `bethlehem/BethlehemSceneViewer.tsx:40,58,73` | Copyright | These match 개역개정 wording as I know it. Acts 17:23 and Exod 25:8 are labelled `KRV`; Luke 2:11, 2:12 and 2:14 are labelled `SUMMARY`. This contradicts the claim at `AttributionModal.tsx:42`. | Check against a 개역한글 source. Expected KRV: "너희**의** 위하는 것들을", "그들을 **시켜** 나를 위하여 짓되", "**오늘날** 다윗의 동네에", "**누인** 아기", "**기뻐하심을 입은** 사람들". Relabel as `KRV`, or paraphrase. |
| P1-2 | `jericho/jerichoWorld.ts:159`, `jerichoMath.ts:32` | Floating | Rahab's house uses a fixed Y=26, so its base is at about 27.9. Ground there is about 12.8, leaving it **~15 m in the air**. It also stands ~3 m clear of the wall's outer face. | Move it onto the ring at about (-53, -59). Derive Y from `getJerichoHeight`, add a skirt, and re-anchor the flax and cord. |
| P1-3 | `jericho/jerichoWorld.ts:198-202`, `jerichoMath.ts:31` | Buried | The spring pool's top is at 5.0 but terrain is about 7.25, so **the pool is invisible**. Most of the channel is buried too. This is the subject of a viewpoint, a hotspot and a label. | Carve a basin in `getJerichoHeight`, or set the pool and channel Y from terrain. |
| P1-4 | `athens/athensWorld.ts:256` | Transform | The Stoa Basileios is 44 (X) × 12 (Z), but its roof uses `rotY=0` with depth 45 on Z. The roof sits **crosswise and overhangs ~16.5 m on each side**. | Pass `Math.PI * 0.5`, as the other temples do. |
| P1-5 | `athens/athensWorld.ts:133-134` | Floating | The N/S Acropolis parapets sit at `acz±36`, but the wall block ends at ±34. They are detached by ~0.9 m and hang up to **~10 m** above the slope at the west end. | Move them to `acz±33`, on top of the block, and trim the length to 144. |
| P1-6 | `athens/athensWorld.ts:242-247` | Floating | The last Panathenaic Way slab (`t=5`) is a flat 18 m box on the Areopagus flank. Its downhill end hangs **~5 m** in the air, about 15 m above the previous slab. | Stop at `t<=4`, or use short segments pitched to the terrain. |
| P1-7 | `athens/athensWorld.ts:225-227` | Float/bury | Step 0 of the Areopagus stairs overhangs by ~2 m on its north edge. Steps 2–4 are mostly or fully buried. | Set each step's Y from `getAthensHeight` and add a deep skirt. |
| P1-8 | `bethlehem/bethlehemWorld.ts:186-199` | Floating | Everything uses the cave's Y (~79.7), but ground falls to ~77 at the porch. The manger floats ~1.3 m, the ox, donkey and posts ~1.8 m, and the courtyard walls up to ~2.8 m. | Add a level forecourt plinth from `mx+4` to `mx+17`, or sample terrain per object. |
| P1-9 | `ephesus/ephesusWorld.ts:146-161, 304-306` | Buried | The orchestra top is 7.25 but ground at its centre is ~11. The half-disc also faces +Z instead of the seating (+X). `Math.max(seatH, ground+3.2)` warps the first row from ~16 to ~32 m. Two riot torches are fully buried. | Cut a theater bowl in `getEphesusHeight`, rotate the orchestra 90°, and use level rows. |
| P1-10 | `jerusalem/eras/nehemiahWorld.ts:84-100` | Floating | The platform top is `courtY`, but the temple, porch columns and altar all start at `courtY+1.8`. **The whole Second Temple floats 1.8 m.** | Add a 1.8 m foundation or court slab. |
| P1-11 | `jerusalem/eras/solomonTemple.ts:77-87, 201-205` | Floating | The perimeter walls and gate towers start ~1.2 m above the plinth, because the pavement slab does not reach them. The Forest of Lebanon wing overhangs its base by 12 m, ~6 m up. Affects Solomon and Hezekiah. | Lower the walls 1.2 m and extend the towers down. Extend the palace base to at least `palZ+44`. |
| P1-12 | `jerusalem/eras/davidWorld.ts:97-99`, `hezekiahWorld.ts:88-107` | Floating | David's palace columns end ~3.5 m above ground. Hezekiah's first wall span takes its base from its endpoints only, so it bridges the Tyropoeon Valley with a gap of ~14 m before terrain noise. | Extend the columns to ground. Subdivide wall spans to ≤25 m and use the minimum sampled height. |
| P1-13 | `jerusalemShaders.ts:235, 283` | Shader regression | `strataWave` now uses `y*0.16` and a 0–1 range, but the bump term still subtracts the old `sin((y+0.2)*0.58 + macro*7.5)`. The two no longer cancel, so **zebra bands return through the normals** on all Jerusalem cliffs. | Subtract the same function at `y+0.2`: `sin((y+0.2)*0.16 + macro*5.2 + wallGrain*2.8)*0.5+0.5`. |
| P1-14 | `shared/sharedEffects.ts:344-345` | Transform | The Carmel comet trail tilts the wrong way. The fireball comes from −X, but `rotation.z=-0.12` leans the tail to +X. The bright end sits ~8 m beside a 4.4 m fireball. | Use `rotation.z = +0.12`; the existing `fx - 4` offset then lines up. |

### P2: should fix

| ID | File:Line | Category | Issue | Concrete fix |
|---|---|---|---|---|
| P2-1 | `jerusalemShaders.ts:270, 418` | GLSL | `pow(negative, 2.0)` applies everywhere west of the Kidron, and `smoothstep` has reversed edges. Both are undefined in GLSL, with NaN/black-terrain risk on some mobile GPUs. | Use `d*d` and `1.0 - smoothstep(lo, hi, x)`. |
| P2-2 | `sharedEffects.ts:141` | GLSL | `pow(1.0 - vUv.y, 1.35)` can go negative through MSAA extrapolation. | Wrap the base in `max(…, 0.0)`. |
| P2-3 | `shared/sharedShaders.ts:352-356` | Shader | Capernaum's shoreline foam (z≈86) is hardcoded in the shared water, so a foam stripe crosses the sea at Carmel and Ephesus. | Gate it with a `uShoreFoam` uniform. |
| P2-4 | `carmel/carmelWorld.ts:233-256`, `CarmelSceneViewer.tsx:36` | UX | The "지중해 폭풍 구름" viewpoint shows no clouds unless the fire is on. | Always build the clouds. |
| P2-5 | `carmel/carmelWorld.ts:192` | Placement | The campfire offset ignores tent rotation, so at least two fires burn inside tents. | Rotate the offset and push it past the tent front. |
| P2-6 | `bethlehem/bethlehemWorld.ts:176-177, 248-251` | Placement | A campfire burns on the town well, and the well's two top faces are coplanar (z-fighting). The shepherd fires start ~0.6 m underground. | Remove the well fire, offset the shaft top, and use `getBethlehemHeight`. |
| P2-7 | `bethlehem/bethlehemWorld.ts:278` | Framing | The star is out of frame from the manger and shepherds viewpoints, although the manger subtitle points to it. | Lower the star, or tilt those cameras when it is on. |
| P2-8 | `athens/athensWorld.ts:233` | Placement | The silhouette on the bema is sunk ~1.4 m into it. | Use the bema top as its height. |
| P2-9 | `jericho/jerichoWorld.ts:123-139` | Geometry | The intact wall has ~4 m gaps on both sides of the east and west towers. | Compute segment length from the chord. |
| P2-10 | `CarmelSceneViewer.tsx:111`, `JerichoSceneViewer.tsx:109` | Performance | Each replay rebuilds the whole world and closes the open hotspot. Both `replay()` methods are unused. | Call `replay()` through a ref. If you do, also reset `coreMesh.scale` in the drop branch. |
| P2-11 | `sharedEffects.ts:247, 310, 583` | Rendering | Smoke rises ~68 m beyond its culling bounds and can pop out. Finished dust keeps drawing 140 invisible sprites. | Set `frustumCulled = false` on the plumes, and hide dust after 4.2 s. |
| P2-12 | `sharedEffects.ts:381`, both replay toggles | Accessibility | The impact flash ignores `prefers-reduced-motion`. Replay buttons report `aria-pressed=true` although they are actions. | Damp the flash, and omit `aria-pressed` for actions. |
| P2-13 | `ephesus/ephesusWorld.ts:225-237` | Fidelity | The Artemis temple's gables face N/S, though the historical front faced west. It is called "dipteral" but has one column row. | Rotate it 90°, and add a second row or drop the term. |
| P2-14 | `jerusalem/jerusalemEraData.ts:86-87` | Text | The Gihon text is not a summary of the cited 1 Chr 11:6. | Cite 2 Sam 5:8 and summarize that verse. |

## 3. Checklist Summary

1. **Geometry: FAIL.**
   - P1-2 to P1-12 and P1-14 apply.
   - Carmel's altar, trench, jars and impact point align. Sinai's courtyard is grounded; I did not check each boulder.
   - `flush()` handles mixed indexed/non-indexed input and empty batches. It does not add missing attributes; a mismatch throws, and the shell catches it.
   - Lazy `seqStart` is correct, and replay works by rebuilding.
2. **Shaders: FAIL.** P1-13 is a visible regression, and P2-1 and P2-2 are NaN risks. Blending and `depthWrite` settings are right for the effects. I found no syntax errors by reading, but nothing was compiled.
3. **Disposal and performance: PASS on reading.**
   - `SceneViewerShell.tsx:763-767` and `:812-813` dispose the world group on unmount and swap. `disposeObject3D` covers Mesh, Points, InstancedMesh, materials and textures.
   - There is one renderer per viewer. I count about 31 draw calls for Carmel with fire on.
   - Tests assert `< 80` for all scenes, but `computeMeshStats` does not count `Points`.
4. **Historical fidelity: PASS, with P2-13.**
   - None of the forbidden buildings are present.
   - The Parthenon has 46 columns (8×17). The First Temple is 29×10×14.5 m with no +8° skew.
   - The required `disputed` labels and the later-name note for "엘리사의 샘" are in place.
5. **Copyright and security: FAIL on P1-1 only.** Searching `src` found no `dangerouslySetInnerHTML`, `innerHTML` assignment, `eval`, `new Function`, secrets or paid API calls. Both replay labels exist on native, keyboard-focusable buttons.

## 4. Top Residual Risks

- **Tests cannot catch these failures.** The scene tests mostly check draw calls and light state. Add a check that each landmark's base is at or below the lowest terrain under its footprint.
- **Fixed Y values are the root cause** of most P1s. `rahabHouse`, `spring`, `shepherdsField` and `theater` all hardcode heights that disagree with their own terrain functions.
- **Bible wording needs a source check.** I compared the verses from memory, so confirm all `KRV` strings and any verse-like `SUMMARY` strings against a 개역한글 text.
- **No visual confirmation.** After the fixes, check every viewpoint in the browser, and at least one mobile GPU for P2-1.
