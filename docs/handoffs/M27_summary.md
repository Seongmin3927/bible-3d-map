# M27 Summary — Shared Architectural Engine & All 5 Jerusalem Eras Complete Overhaul

> **Status**: **LOCAL CHECKPOINT ONLY** (per user Q5 milestone review policy — **NOT pushed** to `origin/main` yet; awaiting user inspection & M28 go-ahead).
> **Preview URL**: `http://localhost:4173/place/jerusalem` (`vite preview --port 4173 --strictPort`)

## 1. Commit Lineage (Ahead of `origin/main` `670e62a`)
| SHA | Title |
|---|---|
| `17d465d` | `feat(M27): add shared fortification/masonry/rocks/fluted-column engines and rebuild all 5 Jerusalem eras` |
| `1e4656f` | `fix(M27-opus): resolve all 9 P1 and 10 P2 findings from Opus 5.6 audit and harden geometry gates` |
| `c695911` | `fix(M27): replace Herod certainty rhombus with exact Temple Mount frame and fix certainty key parse` |

## 2. Key Architectural Engines Built (`src/components/scene/shared/`)
- **`sharedMasonry.ts`**: 4 era-authentic Canvas2D PBR presets (`fieldstone`, `ashlar-quoin`, `iron-age`, `patched`) with 3×3 Sobel **`+dy` normal maps**, crevice AO, and roughness maps (no Herodian bossed borders on BC eras).
- **`sharedFortification.ts`**: Terrain-following `<= 5.0m` sweep wall builder (9-vertex battered profile, plinth, walkway, parapet), strict `topY - groundY <= 14.5m` clamp, exact `[s0, s1]` pass-through gate openings with thin dark jamb/soffit liners, timber doors & bronze crossbars, instanced merlons/buttresses/watchtowers, rubble skirts, ground-sampled timber scaffolding, per-span certainty crest ribbons, and terrain-draped `addCertaintyBeacon`.
- **`sharedRocks.ts`**: Promoted `fbm2D` & `createQuarryRockGeometry`, `createRubbleSkirtInstanced`, and outward-facing (`+X`) `createSteppedStoneTerraceMesh`.
- **`sharedGeometry.ts`**: Fixed `createFlutedColumnGeometry` (`heightSegments >= 8`, `flutes * 4`, true entasis & concave flutes) and added merged `createClassicalColumnGeometry` (4 orders, smooth normals preserved).
- **`fortification.test.ts`**: 6 real, non-hardcoded geometric regression gates catching `closed: true` gaps, `>15m` wall slabs, `>1.0m` gate offsets, backwards Stepped Stone normals, and missing column fluting.

## 3. Opus 5.6 Independent Audit (`docs/handoffs/M27_opus_audit_report.md`)
- **Command**: `ask_opus.ps1 -Model claude-opus-5-6 -Mode read-only` (Session `fb1d7221-8496-47d5-8fd0-eded63ffddf0`, `3m56s`)
- **Initial Verdict**: `FAIL` (**0 P0, 9 P1, 14 P2**)
- **Resolved (`1e4656f`, `c695911`)**: All **9/9 P1** findings and **10/14 P2** findings fixed (remaining 4 P2 are low-impact enhancements noted for M28/M29: instanced tower/merlon per-size UV scaling, demolished-house polygon rejection, in-place overlay toggle without rebuild, `옛 문` Neh 3:6 addition).

## 4. Verification & Telemetry
- **`npm run check`**: `60 places (60 verified), 8 tours, 55 geo features, 0 warnings` · **`17/17` test files, `74/74` tests passed** · `tsc --noEmit` **0 errors** · `vite build` + SEO **68 pages** (`JerusalemSceneEntry-DJh5khxk.js` `93.16 kB`, `index-CpZGcyqP.js` `1,657.47 kB`)
- **Browser Visual Telemetry (`1280×800`, 0 console/WebGL/GLSL/404 errors)**:
  - `느헤미야 BC 445`: `80,316 tris · 23 dc`
  - `히스기야 BC 701`: `73,844 tris · 26 dc` (7m Broad Wall green `certain` ribbon + amber extension + draped ring verified)
  - `솔로몬 BC 950`: fluted bronze Jachin/Boaz, 1 Kgs 6:36 3-stone/1-cedar wall, flush `yatsia` verified
  - `다윗 BC 1000`: cyclopean fieldstone wall + outward `+X` Stepped Stone Structure verified
  - `헤롯 AD 30`: realistic ashlar courses, fluted columns, 3 outer gatehouses, exact emerald rectangular Temple Mount frame + draped amber Golgotha ring verified (`고화질` verified)
  - **Debug Log**: `docs/DEBUG_LOG.md` updated through `[DBG-028]`.
