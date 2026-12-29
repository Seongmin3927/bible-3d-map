# M24 & Phase 1~4 통합 업그레이드 완료 요약

- **완료일**: 2026-12-29
- **기준선 (원격 배포본)**: `c049fbf` (`M22` + `M23`)
- **로컬 커밋 상태**: `main` 브랜치, **`origin/main` 대비 8개 기능 커밋 앞섬(미푸시 상태 — 사용자 승인 대기)**

## 1. 마일스톤별 로컬 커밋 내역

| 순서 | 단계 | 커밋 해시 | 핵심 내용 |
| --- | --- | --- | --- |
| 1 | `M24-prep` | `7892b18` | `jerusalemMath.ts` 분리(초기 번들 1,700→1,508 kB), 성전산 **`+8°`** 교정, `scenes.ts`/`tours.ts` KRV·SUMMARY 정리, 미사용 1.88MB GLB/Draco 제거, 황금 장식 `InstancedMesh` 병합(`76 → 62 dc`), `npm run check` 구축 |
| 2 | `M24a` | `e635659` | 회칠한 돌 번제단(*미돗* 3:1~4), 안토니아→성전 뜰 계단, 남쪽 미크베군 4개, 핫스팟 `certainty`/`sourceNote`, `eraLabel` 배지 및 과장 안내 |
| 3 | `M24b` | `70a5fc4` | 베데스다 못(AD 30 성벽 밖), 헤롯 궁·3망대(서성벽 확장), 기드론 무덤군(압살롬 기념비·헤지르 자손 무덤 기둥 `bhX - 5.8` 교정) |
| 4 | `Phase 1` | `4915c08` | 현대/예수님 시대/로마 속주 GeoJSON 경계 오버레이, 라벨 3단, 마커 `backdropFilter` 제거, `activeOverlay` 단일화, 독립 `CinematicSubtitleBar`, 설교 버튼 중복 제거, `event.code` 단축키 |
| 5 | `Phase 1.5` | `38ba04c` | 권역별 JSON 분리(`israel-core`, `roman-empire`, `exodus-mesopotamia`, `tours.json`), `scripts/validate-content.mjs`, `docs/CONTENT_GUIDE.md` |
| 6 | `Phase 2` | `9c87fea` | 단계별 `camera`/`exaggeration`(1회 전환), `RouteOverlayLayer` 소스 재사용·650ms 구간 애니메이션, `TourPlayerBar` 해상 `항해 약 N일`·번역본 배지·미니 고도 바, `ElevationProfileDrawer` ↔ 3D 지도 직접 `Marker` 동기화, `0m` DEM 가드, `과거↔현재` 비교 토글 |
| 7 | `Phase 3` | `8ed230c` | `로마·지중해`(22곳)·`출애굽·고대`(8곳) 활성화 → 총 **60개 검수 완료 지명 / 8개 여정**, 4탭 `RegionSwitcher`, 전체 지명 단면도 풀, 경계 로드 재시도 버튼 |
| 8 | `Phase 4` | `59adbee` | 16:9 PNG 캡처(`slideCapture.ts`, 출처 고정), No-DB `나만의 설교 동선` 빌더 + 경량 QR(**145자/300자 이하**), 클린 URL(`/place/:id`, `/journey/:id`, `?custom=`), 빌드 타임 정적 SEO(지명 60개·여정 8개 HTML·`sitemap.xml`·`robots.txt`) |

## 2. 최종 검증 결과

- **콘텐츠 검증 (`npm run validate:content`)**: `60 places (60 verified), 8 tours, 0 warnings`
- **단위 테스트 (`vitest run`)**: **7개 파일 / 52개 테스트 통과** (`urlParams`, `customJourney`, `terrainProfile`, `useFilteredPlaces`, `places`, `tours`, `scenes`)
- **타입체크 (`tsc --noEmit`)**: 오류 **0건**
- **프로덕션 빌드 (`vite build && node scripts/generate-seo.mjs`)**:
  - `dist/index.html`: `1.82 kB` (gzip `0.89 kB`)
  - `dist/assets/index-*.css`: `120.59 kB` (gzip `19.46 kB`)
  - `dist/assets/JerusalemSceneViewer-*.js`: `662.90 kB` (gzip `170.38 kB`, lazy chunk)
  - `dist/assets/index-*.js`: `1,658.75 kB` (gzip `471.96 kB`)
  - 정적 SEO: `dist/place/*/index.html` 60개, `dist/journey/*/index.html` 8개, `dist/sitemap.xml`, `dist/robots.txt` 생성 확인
- **정적 보안·저작권 스캔**: `dangerouslySetInnerHTML`, `.innerHTML =`, `eval(`, `new Function` **0건** (`개역개정` 문자열은 안내 문구/주석 및 검증기 차단 목록 외 본문 **0건**)
- **최종 브라우저 시각 검증 (`http://localhost:4173/`, `1280×800`, 9장 `read_file` 직접 검수)**:
  - 콘솔/페이지/WebGL/GLSL/404 오류 **0건**
  - 권역 배지: `전체 60` · `이스라엘 30` · `로마·지중해 22` · `출애굽·고대 8`
  - QR 길이: `145자 / 권장 300자 이하` (3개 경유지 기준)
  - 캡처 목록: `final_p1_borders.png`, `final_p1_sermon_tour.png`, `final_p2_elevation_sync.png`, `final_p2_past_present.png`, `final_p3_roman_paul.png`, `final_p3_exodus.png`, `final_p4_custom_qr.png`, `final_p4_clean_url.png`, `final_m24b_benei_hezir.png`
