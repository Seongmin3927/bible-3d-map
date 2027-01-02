# M28.5 완료 요약 — 실시간 버벅임 제거 · 여정 스포트라이트 · 가도 이동 마커

- **상태**: 로컬 체크포인트 완료 (**`git push` 미실행**, `origin/main`은 `bfe3a91` M28 운영 배포 상태)
- **통합 마스터 플랜**: [M28_5_M29_integrated_master_plan.md](./M28_5_M29_integrated_master_plan.md) *(3단계 M29 개역개정 연동: **옵션 A — BYOB 로컬 전용 로드** 확정)*
- **검증 게이트**: `npm run check` 통과 (`validate:content` 60장소 0경고 · **18/18 파일, 83/83 테스트** · `tsc --noEmit` 0오류 · Vite 빌드 4.68s + SEO 68페이지)

## 변경 요약
1. **성능 병목 제거**: `src/index.css`(CSS `filter` 전면 제거·블러 경량화), `src/components/map/mapStyle.ts`(네이티브 GPU 래스터 색조), `src/components/map/Map3DView.tsx`(`pixelRatio <= 1.5`, `maxTileCacheSize: 160`, `refreshExpiredTiles: false`, `fadeDuration: 0`), `src/components/panel/MapControls.tsx`(`map` 직접 DOM 구독), `src/components/map/PlaceMarkers.tsx`(`110ms` 스로틀링), `src/components/map/RouteOverlayLayer.tsx`(75ms 점선 리페인트 제거).
2. **여정 스포트라이트 모드**: `집중 모드`(위성 톤다운 + 지역 링 마스크 + 여정 외 마커 숨김) ↔ `위성 원본` 1클릭 즉시 전환(`setLayoutProperty` + `map.getStyle()`).
3. **고대 가도 이동 마커 & 속도 조절**: `src/utils/routePathing.ts` + `routePathing.test.ts`, 발광 원형 이동 마커 + `0.5x / 1x / 2x` 속도 + 일시정지/다시 보기 + `App.tsx` 2단계 구간 카메라 연출.

## 시각 검수 결과 (`1280×800` · `390×844`, 콘솔/WebGL/GLSL/404 오류 0건)
- `집중 모드` ON ↔ `위성 원본` OFF 전환 시 마스크 및 전체 30개 마커가 즉시 복구됨을 `read_file`로 직접 확인.
- 잔여 메모: 급경사 눈높이(`pitch > 74°`)에서 사해·요단강 해저 음고도 DEM 타일 경계의 작은 검은 수평 슬리버는 `위성 원본`에서도 동일하게 나타나는 기존 MapLibre v5 `globe` + `raster-dem` 특성.
