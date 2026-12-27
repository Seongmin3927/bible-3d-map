# M9 완료 요약: 지형 단면도·도보 거리 계산기 & 3D 경로 오버레이

- **상태**: 완료
- **변경/생성 파일**:
  - `src/utils/terrainProfile.ts`: `POPULAR_COMPARE_PAIRS`(4대 인기 구간), `haversineDistanceKm`(` [lng, lat]` 입력), `estimateWalkingStats`(우회 계수 ×1.25 + 나이스미스 법칙), `buildKoreaComparison`(한국 거리/고도 체감 비교, 1,008m → 롯데월드타워 약 1.8배), `sampleTerrainProfile`(실시간 MapLibre DEM 조회 + 미로드 구간 선형 보간 폴백)
  - `src/utils/terrainProfile.test.ts`: 프리셋 유효성, 하버사인 거리 정확도, 도보 시간 계산, 한국 비교 문구, `map=null` 폴백 보간, 모의 `queryTerrainElevation` + 과장(exaggeration) 정규화·결측 보간 테스트(6개)
  - `src/components/map/RouteOverlayLayer.tsx`: `glyphs` 없는 스타일에서 안전한 GeoJSON `line`(글로우 `line-blur` + RAF `line-dasharray` 흐름 애니메이션 + 활성 구간 하이라이트) + `circle` 경유지 레이어 + 안전한 DOM `Marker` 번호 배지(`createElement` + `textContent`, `innerHTML` 미사용), StrictMode/언마운트 정리 및 스타일 교체(`styledata`) 시 자동 복구
  - `src/components/panel/ElevationProfileDrawer.tsx`: 다크 웜 스톤 + 앰버 글래스 테마의 4대 프리셋 칩, 출발/도착 `<select>` 및 교체(`↔`), 반응형 SVG 지형 단면 그래프(해수면 `0m` 파란 점선/라벨, 그라디언트 채움, 최고/최저 주석, DEM 반영 배지), 4칸 요약 지표, 청년·청소년 한국 체감 비교 박스, `경로 전체 3D로 보기` 버튼
  - `docs/handoffs/M9_summary.md`: 본 인수인계 요약
- **실행한 테스트 및 결과**:
  - `npm run test -- src/utils/terrainProfile.test.ts`: 통과 (1 test file, 6 tests passed)
  - `npm run typecheck`: 통과 (exit 0)
  - `npm run build`: 통과 (exit 0, `dist/assets/index-d7nn8-ff.js`)
- **관련 디버깅 내역 (메인 오케스트레이터 `docs/DEBUG_LOG.md` 병합용)**:
  - **발견**: `tsc --noEmit` 실행 시 `src/utils/terrainProfile.ts`에서 `queryTerrainElevation([lng, lat], { exaggerated: false })` 호출이 `TS2554: Expected 1 arguments, but got 2.` 오류 발생.
  - **원인 진단**: MapLibre GL JS v5.5.0의 `Map.queryTerrainElevation(lngLatLike)`는 Mapbox GL JS와 달리 **단일 인자**만 허용하며, 내부 `Terrain.getElevation()`이 `getDEMElevation(...) * this.exaggeration`을 반환함(`node_modules/maplibre-gl/dist/maplibre-gl.d.ts:9234`, `maplibre-gl-dev.js:70069, 70771`).
  - **해결**: `map.queryTerrainElevation([lng, lat])`로 수정하고, `map.getTerrain()?.exaggeration`이 유효한 양수일 때 반환값을 `exaggeration`으로 나누어 실제 해발고도(m)로 정규화하도록 변경 및 단위 테스트 검증 추가.
- **다음 모듈(`M10`)을 위한 주의사항**:
  - `RouteOverlayLayer`는 `symbol`(`text-field`) 레이어를 전혀 사용하지 않으며, `points`를 비우거나 언마운트하면 마커·RAF·레이어·소스를 안전하게 정리한다.
  - `ElevationProfileDrawer`의 `onFitRoute`는 선택된 구간(`fromPlace`, `toPlace`)의 `LngLatBounds`로 `map.fitBounds(...)`를 호출하면 된다.
