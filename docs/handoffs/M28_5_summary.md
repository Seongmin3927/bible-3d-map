# M28.5 완료 요약 — 성능 최적화 · 여정 3모드 시점(`위성`·`집중`·`1인칭`) · 가도 이동 마커

- **상태**: 로컬 체크포인트 완료 (**`git push` 미실행**, `origin/main`은 `bfe3a91` M28 운영 배포 상태)
- **통합 마스터 플랜**: [M28_5_M29_integrated_master_plan.md](./M28_5_M29_integrated_master_plan.md) *(3단계 M29 개역개정 연동: **옵션 A — BYOB 로컬 전용 로드** 확정)*
- **검증 게이트**: `npm run check` 통과 (`validate:content` 60장소 0경고 · **18/18 파일, 89/89 테스트** · `tsc --noEmit` 0오류 · Vite 빌드 4.59s + SEO 68페이지)

## 변경 요약
1. **성능 병목 제거** (`55a5d6e`): `src/index.css`(CSS `filter` 전면 제거·블러 경량화), `src/components/map/mapStyle.ts`(네이티브 GPU 래스터 색조), `src/components/map/Map3DView.tsx`(`pixelRatio <= 1.5`, `maxTileCacheSize: 160`, `refreshExpiredTiles: false`, `fadeDuration: 0`), `src/components/panel/MapControls.tsx`(`map` 직접 DOM 구독), `src/components/map/PlaceMarkers.tsx`(`110ms` 스로틀링), `src/components/map/RouteOverlayLayer.tsx`(75ms 점선 리페인트 제거).
2. **여정 3모드 시점 체계(`위성` · `집중` · `1인칭`) & 역방향 추적**:
   - **`위성` (`satellite`)**: 전체 동선 조감(`pitch: 32°`), 원본 풀컬러 위성, 다음 단계 이동 시 카메라 고정.
   - **`집중` (`focus`, 기본 시작)**: 현재 이동 구간(A↔B) 단일 경로만 표시 + 국소 스포트라이트 마스크 + A/B 2개 마커만 표시, **B 도착 후에도 A→B 2점 구도 유지**.
   - **`1인칭` (`first-person`)**: 원형 마커 위 저공 호버링 드론 추적(`pitch: 65°`, 화면 하단 ~1/3 마커 배치). `이전` 클릭 시 왔던 길을 역방향(`B→A`)으로 회전·추적.
   - **지평선 검은 띠 완전 해소**: `1인칭` 진입 시 `map.setProjection({ type: 'mercator' })` + `ZERO_PADDING` + 지리적 전방 주시 오프셋(`computeFirstPersonCameraCenter`) 적용(`위성`·`집중`·여정 종료 시 `'globe'` 자동 복원).
3. **고대 가도 이동 마커 & UI 컨트롤**: `src/utils/routePathing.ts` + `routePathing.test.ts`(12/12 통과), 상시 발광 원형 이동 마커 + `TourPlayerBar` **`위성 | 집중 | 1인칭`** 3단 세그먼트 + `0.5x / 1x / 2x` 속도 + 일시정지/다시 보기(이동 중 모드 전환 시 애니메이션 중단 없음).

## 시각 검수 결과 (`1280×800` · `390×844`, 콘솔/WebGL/GLSL/404 오류 0건)
- `집중` 기본 진입: 단일 `베들레헴 ↔ 나사렛` 경로·국소 스포트라이트·2개 마커만 표시, 도착 후 A→B 구도 유지 확인.
- `위성`: 원본 풀컬러 위성 + 전체 30개 마커 복구, 단계 이동 시 조감 카메라 고정 확인.
- `1인칭` 전진·역방향·모바일(`390×844`): **상단 지평선 검은 띠 0건**, 요단 계곡·갈릴리 호수 원경 자연 페이드, 하단 1/3 원형 마커, `TourPlayerBar` 겹침/잘림 0건 확인.
