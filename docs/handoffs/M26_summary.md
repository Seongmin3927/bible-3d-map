# M26 Summary — AAA 3D Scene Quality Overhaul, Full-Service Debugging & Opus 5.6 Audit

> **Status**: Ready for `git push origin main` & Cloudflare Workers live deployment verification.
> **Audited & Fixed Commit Range**: `0f383ca..d17578c`

## 1. Commit Lineage
| SHA | Title |
|---|---|
| `0be17de` | `feat(M26-T1): add shared GPU effects/builders and rebuild Carmel, Bethlehem, and Athens flagships` |
| `dda58f2` | `feat(M26-T2): upgrade Sinai, Ephesus, Jericho, Capernaum, and 4 BC Jerusalem eras with AAA effects and detail` |
| `3afb635` | `fix(M26): lazy-init choreographed sequences, soften limestone strata, refine Carmel/Bethlehem/Athens/Jericho visuals` |
| `d17578c` | `fix(M26-opus): resolve all 14 P1 and 13 P2 findings from Opus 5.6 pre-push audit` |

## 2. Build & Bundle Telemetry (`npm run check` Exit 0)
- **Content validation**: `60 places (60 verified), 8 tours, 55 geo features, 0 warnings`
- **Unit & regression tests**: `16/16` files, **`68/68` tests passed** (includes lazy-init `seqStart` Carmel regression + 10-cycle 5-era Jerusalem disposal gate)
- **TypeScript**: `tsc --noEmit` — **0 errors**
- **Vite build + SEO**: `8.98s`, **60 place pages, 8 journey pages, `sitemap.xml`, `robots.txt`**
  - `index-DMyiBoTE.js`: `1,657.47 kB`
  - `SceneViewerShell-BKhbakSx.js`: `684.58 kB`
  - `JerusalemSceneEntry-B0fuZr1G.js`: `70.28 kB`
  - `CapernaumSceneViewer-DFfDL36x.js`: `15.21 kB`
  - `AthensSceneViewer-C1kQcpt3.js`: `11.89 kB`
  - `sharedShaders-DMHpPNdh.js`: `11.88 kB`
  - `EphesusSceneViewer-Dk2SFQ5X.js`: `11.71 kB`
  - `SinaiSceneViewer-DeW26kN6.js`: `10.05 kB`
  - `CarmelSceneViewer-BSvffG_l.js`: `9.58 kB`
  - `BethlehemSceneViewer-DrnTl-br.js`: `9.39 kB`
  - `JerichoSceneViewer-D7byJjm0.js`: `8.91 kB`
  - `jerusalemTextures-DKvBbbKc.js`: `5.46 kB`
  - `sharedTextures-B8lziJSK.js`: `2.11 kB`

## 3. Opus 5.6 Option A Pre-Push Audit (`docs/handoffs/M26_opus_audit_report.md`)
- **Command**: `ask_opus.ps1 -Model claude-opus-5-6 -Mode read-only` (Session `626f8853-0e61-455c-bda8-f07fddc31405`, `5m51s`)
- **Initial Verdict**: `FAIL` (**0 P0, 14 P1, 14 P2**)
- **Resolution (`d17578c`)**:
  - **14/14 P1 FIXED**: Bible copyright alignment (Acts 17:23 & Exod 25:8 verified KRV, Luke 2:11/12/14 original `SUMMARY`), Jericho Rahab house grounding & carved oasis spring basin, Athens Stoa Basileios roof/Acropolis parapets/Panathenaic Way/Areopagus steps, Bethlehem manger forecourt plinth, Ephesus carved theater bowl & leveled seating, Nehemiah 1.8m Second Temple foundation, Solomon/Hezekiah walls & Forest of Lebanon terrace, David palace columns & Hezekiah <=24m subdivided wall, `jerusalemShaders.ts` bump normal zebra-stripe regression, Carmel comet trail tilt (`rotation.z = +0.12`).
  - **13/14 P2 FIXED** (skipped optional P2-10 ref-based replay bypass since rebuild works reliably and cleanly resets effects): GLSL `pow`/`smoothstep` guards, `uShoreFoam` gated to Capernaum, always-visible opaque Carmel storm clouds (`y=112..146`), rotated Carmel campfires, Bethlehem well z-fighting & fire removal, Bethlehem star framing, Athens bema silhouette Y, Jericho chord-exact walls + overlapping towers, `frustumCulled = false` & dust hide after `4.3s`, `prefers-reduced-motion` flash damping & `isAction` prop omitting `aria-pressed`, west-facing dipteral Artemis temple, `사무엘하 5:8` Gihon hotspot citation.

## 4. Browser Visual & Responsive Verification (0 Console / WebGL / GLSL / 404 Errors)
- **Scene Telemetry (all strictly `< 80 dc`, 1 WebGL context)**:
  - Mount Carmel (fire on / calm clouds): `77,974 tris · 27 dc` / `77,472 tris · 24 dc`
  - Ephesus AD 55: `72,294 tris · 27 dc`
  - Bethlehem (star): `69,744 tris · 26 dc`
  - Athens AD 50: `69,284 tris · 20 dc`
  - Jericho (intact / dust): `43,192 tris · 13 dc` / `42,592 tris · 14 dc`
  - Mount Sinai: `39,028 tris · 23 dc`
- **Responsive Layout (`read_file` verified)**: `1280×800`, `1024×768` (iPad 3-column zero overlap), `390×844` (mobile bottom sheet, zero overflow).
- **Security & Copyright Scan**: `0` hits for `dangerouslySetInnerHTML`, `.innerHTML =`, `eval`, `new Function`, `NKRV`, or secrets.
- **Debug Log**: `docs/DEBUG_LOG.md` updated through `[DBG-025]`.
