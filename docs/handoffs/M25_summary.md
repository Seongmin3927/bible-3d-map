# M25+ 완료 요약 (`docs/handoffs/M25_summary.md`)

> **작성일**: 2026-12-29
> **기준 원격 커밋**: `562ced6` (`origin/main` 라이브 배포본)
> **로컬 커밋 범위**: `e5aa5a3` ~ `f4fdffd` + Wave 3 시각 교정 + 본 문서 커밋 (**원격 `git push` 미실행 — 사용자 승인 대기**)

## 1. 핵심 산출물 총괄
1. **성경 지형·수계·도로·지파 오버레이 (Wave 0A)**
   - 5개 GeoJSON 파일, 총 **55개 피처**: `landforms.geojson`(15), `waterways.geojson`(15), `ancient-roads.geojson`(5), `twelve-tribes.geojson`(13), `divided-kingdom.geojson`(7)
   - MapLibre GL JS v5.24.2 로컬 TinySDF 한글 `symbol` 라벨 + 설교 원클릭 프리셋 4종(`구약 지형·도로` / `12지파·수계` / `신약 로마 도로` / `모두 끄기`) + `FeatureInfoCard`
2. **예루살렘 5대 시대 타임라인 (Wave 1a~1c, 단일 WebGL 컨텍스트)**
   - 공유 기드론 골짜기 서측 교정(`getKidronCenterX(z)` → 기혼 샘 `80, 555`, `Y=24.30m`)
   - 실시간 전환 바: **다윗(BC 1000)** · **솔로몬(BC 950)** · **히스기야(BC 701)** · **느헤미야(BC 445)** · **헤롯(AD 30)**
   - 원자적 월드 교체(`build-new → attach → camera Y delta → dispose-old`) 및 10회 연속 순환 해제 게이트 통과
3. **주요 성경 장소 7곳 신규 3D 씬 (Wave 2a · 2b · 3)**
   - **가버나움 · 갈릴리 호수** (`capernaum`): 1세기 검은 현무암 회당, 중풍병자의 집 절개, 선착장, 목선, 광풍 파도 다중 옥타브 포말 (`50,048 tris · 25 dc`)
   - **시내산 · 광야 성막** (`mount-sinai`): 붉은 화강암 산봉우리, 성막 덮개 투시, 12지파 진영, 구름/불기둥 (`26,920 tris · 14 dc`)
   - **에베소 AD 55** (`ephesus`): 대극장(피온산 위 노출 교정), 항구로 향하는 대로, 항구·무역선, 아고라, 두란노(`disputed`), 아데미 신전(2.1km 압축 안내)
   - **갈멜산 · 무흐라카** (`mount-carmel`): 12돌 제단·물 도랑 vs 바알 제단, 하늘의 불 & 지중해 손바닥 구름 (`43,956 tris · 11 dc`)
   - **베들레헴 BC 6~4년경** (`bethlehem`): 계단식 석조 담장, 동굴 구유 전승(탄생교회 제외), 목자들의 들판, 성탄의 밤 별빛
   - **여리고 성 · 텔 에스술탄** (`jericho`, `disputed`): 온전한 성벽 ↔ 함락 직후 토글, 라합의 집 & 선명한 붉은 줄 보존, 오아시스 샘(후대 엘리사의 샘)
   - **아덴 · 아레오바고 AD 50** (`athens`): 아크로폴리스 파르테논(옹벽 안착), 아레오바고 바위 언덕 & 무명신 제단, 아고라 스토아 (`26,428 tris · 7 dc`)

## 2. 로컬 커밋 목록 (`562ced6` 이후)
| Wave | SHA | 내용 |
|---|---|---|
| `0-0` | `e5aa5a3` | Esc 우선순위, 밤 `uNightFactor`, `StaticBoxBatcher` 예외, `geoJsonLoader`, 골든 스냅샷 |
| `0A` | `231598d` | 5개 GeoJSON(55 피처), TinySDF 한글 `symbol` 라벨, `FeatureInfoCard` |
| `0B` | `13e348b` | `SceneViewerShell`, `sharedShaders`(`uEventLight*`), `sharedTextures`, `sceneManifest`, lazy `registry` |
| `1a-1` | `73d5e66` | `createJerusalemHeightfield(era)` 팩토리 |
| `1a-2` | `8b3d055` | 공유 기드론 골짜기 서측 교정(`Y=24.30m`) |
| `2a` | `3588203` | 가버나움 · 갈릴리 호수 3D 씬, AD 30 `지형명` 7개 토글, M25 기획/리뷰 문서 |
| `1b` | `859440b` | 솔로몬(BC 950) · 히스기야(BC 701) 예루살렘 3D |
| `1c` | `7726a51` | 다윗(BC 1000) · 느헤미야(BC 445) + 5대 시대 라이브 타임라인 |
| `2b` | `e533233` | 시내산 · 광야 성막, 에베소(AD 55), 지층 줄무늬 제거 |
| `3` | `f4fdffd` | 갈멜산 · 베들레헴 · 여리고 성 · 아덴(AD 50) 3D 씬 |
| `3-fix` | *(직전 커밋)* | 아덴 아크로폴리스 옹벽 안착, 베들레헴 계단식 담장 분할 접지, 여리고 붉은 줄 확대 |

## 3. 지연 청크 크기 (`vite build`)
- `BethlehemSceneViewer`: `7.05 kB` (`3.61 kB` gzip)
- `AthensSceneViewer`: `7.56 kB` (`3.70 kB` gzip)
- `JerichoSceneViewer`: `7.63 kB` (`3.85 kB` gzip)
- `CarmelSceneViewer`: `8.10 kB` (`4.10 kB` gzip)
- `SinaiSceneViewer`: `8.76 kB` (`4.26 kB` gzip)
- `EphesusSceneViewer`: `9.87 kB` (`4.77 kB` gzip)
- `CapernaumSceneViewer`: `15.07 kB` (`6.66 kB` gzip)
- `JerusalemSceneEntry` (5대 시대 통합): `70.37 kB` (`28.19 kB` gzip)
- `SceneViewerShell` (공유 Three.js 엔진): `634.77 kB` (`159.15 kB` gzip)
- `index` (초기 지도 번들, Three.js 분리 완료): `1,657.46 kB` (`469.04 kB` gzip)

## 4. 검증 결과
- `npm run validate:content`: **`60 places (60 verified), 8 tours, 55 geo features, 0 warnings`**
- `npm run test`: **`16/16` 파일, `68/68` 테스트 통과** (전 씬 `< 80 dc`, 10회 5대 시대 전환 해제, 나무-가옥 비충돌, 광풍 파고, 기혼 샘 `Y=24.3m`)
- `npm run typecheck` / `npm run build`: 오류 0건, SEO 정적 페이지 68개 생성
- **브라우저 시각 검증(`read_file` 직접 검수 완료)**: 12지파 라벨, 예루살렘 기드론 & 5대 시대(`w1c_*.png`), 가버나움 평온/광풍(`v2`), 시내산/에베소(`v2`), 갈멜산/베들레헴(`v2`)/여리고(`v2`)/아덴(`v2`) 모두 **콘솔·WebGL·GLSL·에셋 오류 0건**
