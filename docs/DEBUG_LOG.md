# 디버깅 로그 (`docs/DEBUG_LOG.md`)

> 프로젝트 진행 중 오류가 발생해 디버깅할 때마다 아래 형식으로 누적 기록합니다.
> 비밀 키·토큰·개인정보는 절대 기록하지 않습니다.

---

## [DBG-001] 2026-12-28 | M3 | MapLibre GL JS v5 `MapOptions.antialias` 타입 오류
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: `npm run typecheck` (`tsc --noEmit`)
  - 증상 및 핵심 에러 메시지: `src/components/map/Map3DView.tsx(202,9): error TS2353: 'antialias' does not exist in type 'MapOptions'`
  - 재현 조건: MapLibre GL JS `^5.5.0` 환경에서 `new Map({ ..., antialias: true })` 호출
- **원인 진단 (Root Cause)**:
  - MapLibre GL JS v5에서 최상위 `antialias` 옵션이 제거되고 `canvasContextAttributes.antialias`로 이동됨.
- **해결 (Resolution & Verification)**:
  - `src/components/map/Map3DView.tsx`에서 `antialias: true`를 `canvasContextAttributes: { antialias: true }`로 변경.
  - 검증 결과: `npm run typecheck` 및 `npm run build` 통과 (exit 0).
  - 재발 방지 메모: MapLibre v5 WebGL 컨텍스트 옵션은 항상 `canvasContextAttributes` 하위로 지정한다.

## [DBG-002] 2026-12-28 | M2 | 요단강 세례터(Qasr al-Yahud) 좌표 오매칭 사전 교정
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: 성경 지명 좌표 교차 검증
  - 증상: 외부 검색 스니펫에서 `Qasr al-Yahud`를 남쪽 사해 인근(Khirbet Mazin, `31.6818, 35.4425`)과 혼동함
- **원인 진단 (Root Cause)**:
  - 유사한 이름의 유적/지명이 사해 서안과 요단강 하류에 각각 존재하여 검색 요약이 오매칭됨.
- **해결 (Resolution & Verification)**:
  - 실제 요단강 세례터(`Qasr al-Yahud / Al-Maghtas`, `31.8378, 35.5467`) 좌표로 교정하여 `src/data/places/israel.ts`에 반영.
  - 검증 결과: `npm run test -- src/data/places.test.ts` (8/8 통과) 및 실제 지형 위치는 M6 브라우저 검증 시 최종 확인 예정.

## [DBG-003] 2026-12-28 | M6 | 설교 모드 툴바와 우측 상세 패널 겹침 (`1280×800`)
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M6 브라우저 시각 검증 (`step_6_shot_1.png`, `1280×800`)
  - 증상: 사이드바가 접힌 채 우측 상세 패널(`예루살렘`)이 열려 있을 때, `설교 모드` 툴바가 화면 정중앙(`left-1/2 -translate-x-1/2`) 기준으로 배치되어 우측 `종료` 버튼이 상세 패널 좌측 상단의 `예` 글자를 일부 가림
- **원인 진단 (Root Cause)**:
  - `src/App.tsx` 상단 중앙 상태바 컨테이너가 `!sidebarOpen` 분기에서 우측 상세 패널(`md:w-[356px] lg:w-[384px]`)의 존재를 고려하지 않고 전체 뷰포트 정중앙에 고정됨.
- **해결 (Resolution & Verification)**:
  - `src/App.tsx`에서 `sidebarOpen` × `showDetailPanel` × `sermonMode` 조합에 맞춰 `md:left-[152px]`/`md:left-[352px]` 및 `md:right-[388px] lg:right-[416px]` 가용 지도 영역 안으로 상태바를 제한.
  - `src/components/panel/SermonToolbar.tsx`도 `flex-wrap max-w-full` 및 컴팩트 패딩으로 개선하여 좁은 데스크톱 폭에서도 양쪽 패널을 침범하지 않도록 수정.

## [DBG-005] 2026-12-28 | M8, M9 | MapLibre GL JS v5.5.0 `queryTerrainElevation` 단일 인자 및 과장 배율 정규화
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: `tsc --noEmit` (`M8`, `M9` 병렬 실행 중 양쪽에서 동일 발견)
  - 증상 및 핵심 에러 메시지: `map.queryTerrainElevation([lng, lat], { exaggerated: false })` 호출 시 `TS2554: Expected 1 arguments, but got 2.`
- **원인 진단 (Root Cause)**:
  - `maplibre-gl@5.5.0`의 `Map.queryTerrainElevation(lngLatLike)`는 Mapbox GL JS와 달리 두 번째 옵션 인자를 받지 않으며, 내부 `Terrain.getElevation()`이 `getDEMElevation(...) * this.exaggeration`을 반환함(`maplibre-gl.d.ts`, `maplibre-gl-dev.js` 확인). 또한 미로드 DEM 타일은 `null` 대신 `0`을 반환할 수 있음.
- **해결 (Resolution & Verification)**:
  - `Map3DView.tsx`와 `src/utils/terrainProfile.ts` 모두 `map.queryTerrainElevation([lng, lat])` 단일 인자로 호출하고 `map.getTerrain()?.exaggeration`으로 나누어 실제 미터 고도로 정규화.
  - 검증 결과: `M8` `typecheck`/`build` 통과, `M9` `terrainProfile.test.ts`(6/6)/`typecheck`/`build` 통과.
  - 재발 방지 메모: `maplibre-gl` v5 DEM 고도 조회는 항상 단일 인자 호출 후 `exaggeration`으로 나눈다.

## [DBG-004] 2026-12-28 | M6 | 이스라엘 전경 줌에서 인접 마커 라벨 겹침
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M6 브라우저 시각 검증 (`step_2_shot_1.png`, `zoom ~7.6`)
  - 증상: 갈릴리(`단`/`가이사랴 빌립보`, `나사렛`/`다볼산`, `가버나움`/`갈릴리 바다`) 및 예루살렘/요단(`예루살렘`/`베들레헴`/`여리고`/`요단강 (세례터)`) 밀집 구역에서 한글 라벨 알약이 서로 겹침
- **원인 진단 (Root Cause)**:
  - 30개 모든 마커의 텍스트 라벨이 화면 충돌 검사 없이 항상 고정 노출되어 광역 줌에서 공간이 부족함.
- **해결 (Resolution & Verification)**:
  - `src/components/map/PlaceMarkers.tsx`에 구글 3D맵 방식의 **화면 좌표 기반 라벨 충돌 회피(decluttering)** 로직을 추가.
  - 클릭 가능한 컬러 핀은 항상 모두 유지하고, 선택·호버 마커와 대표 랜드마크 우선순위대로 라벨을 표시하며 겹치는 보조 라벨만 부드럽게 숨김(`opacity: 0`, 확대하거나 마우스를 올리면 즉시 재표시).



<!-- 템플릿:
## [DBG-001] YYYY-MM-DD | M{n} | 한 줄 요약
- **발견 (Symptom & Context)**:
  - 발생 단계/명령:
  - 증상 및 핵심 에러 메시지:
  - 재현 조건:
- **원인 진단 (Root Cause)**:
  - 확인한 가설과 실제 근본 원인:
- **해결 (Resolution & Verification)**:
  - 수정 내용 및 변경 파일:
  - 검증 결과(테스트 명령/확인 내용):
  - 재발 방지 메모(필요 시):
-->
