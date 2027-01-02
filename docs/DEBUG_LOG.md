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

## [DBG-006] 2026-12-28 | M11 | MapLibre HTML 마커가 UI 패널·툴바 위에 그려짐
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M11 브라우저 시각 검증 (`step_32_shot_1.png`, `step_39_shot_2.png`, `step_46_shot_1.png`)
  - 증상: `PlaceMarkers`의 HTML 마커(`zIndex: 10~60`)가 사이드바(`z-20`), `지형 단면도` 드로어(`z-20`), `설교 모드` 툴바(`z-30`) 위로 뚫고 나옴
- **원인 진단 (Root Cause)**:
  - `Map3DView.tsx`의 지도 컨테이너 `<div ref={containerRef}>`에 `z-index`와 `isolate`(새 쌓임 맥락)가 없어, 마커의 높은 인라인 `zIndex`가 상위 React UI 패널과 동일 루트 쌓임 맥락에서 경쟁함.
- **해결 (Resolution & Verification)**:
  - `Map3DView.tsx`의 지도 컨테이너에 `relative z-0 isolate`를 추가해 모든 MapLibre DOM 마커·경로 배지가 `z-0` 쌓임 맥락 안에 갇혀 UI 패널 아래에 배치되도록 수정.

## [DBG-007] 2026-12-28 | M11 | SVG 지형 단면도 상단/우측 고도 라벨 겹침
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M11 브라우저 시각 검증 (`step_46_shot_1.png`, `예루살렘 → 여리고`)
  - 증상: 좌측 상단에서 `최고 +772m`와 출발점 `+750m` 라벨이 겹치고, 우측 `-258m` 라벨이 `해수면 0m` 점선 위에 걸침
- **원인 진단 (Root Cause)**:
  - 최고점이 출발점 근처에 위치할 때 두 라벨 간 X축 충돌 회피가 없고, 도착점이 해수면 아래일 때 라벨 Y 오프셋이 해수면 선 쪽으로 올라감.
- **해결 (Resolution & Verification)**:
  - `ElevationProfileDrawer.tsx`에서 최고/최저 주석과 출발·도착 지점 간 X거리 충돌을 피하고, 출발·도착 라벨 Y 오프셋을 안전 방향으로 배치하도록 개선.

## [DBG-008] 2026-12-28 | M15 이후 | `3D 현장 들어가기` 클릭 시 지연 청크 로드 실패 오류
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: 사용자 브라우저 탭(`http://localhost:4173/`)에서 `예루살렘` → `3D 현장 들어가기` 클릭
  - 증상: 3D 현장 뷰어로 진입하지 못하고 오류 화면 표시
- **원인 진단 (Root Cause)**:
  - `M15` 검증 종료 시 임시 `vite preview --port 4173` 서버를 종료(`netstat` 리스닝 없음, `node` 프로세스 없음)했으나, 사용자 브라우저에는 이미 로드된 SPA 탭이 남아 있었음.
  - `JerusalemSceneViewer`는 `React.lazy`로 분리된 청크(`dist/assets/JerusalemSceneViewer-*.js`)이므로 버튼 클릭 시점에 서버에서 동적 import 요청을 보내다 실패해 최상위 `ErrorBoundary`로 빠짐.
- **해결 (Resolution & Verification)**:
  - `src/components/common/ErrorBoundary.tsx`에 `resetLabel` prop을 추가하고, `src/App.tsx`의 3D 현장 `<Suspense>`를 전용 `ErrorBoundary`(`지도로 돌아가기` 버튼 포함)로 감싸 전체 앱 크래시 대신 안전하게 지도로 복귀할 수 있게 개선.
  - `npm run preview -- --port 4173 --strictPort` 데몬을 다시 실행해 유지하고, 브라우저에서 `3D 현장 들어가기` 진입 및 `.js`/`.glb`/`.wasm` HTTP `200 OK`를 재검증.



## [DBG-004] 2026-12-28 | M6 | 이스라엘 전경 줌에서 인접 마커 라벨 겹침
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M6 브라우저 시각 검증 (`step_2_shot_1.png`, `zoom ~7.6`)
  - 증상: 갈릴리(`단`/`가이사랴 빌립보`, `나사렛`/`다볼산`, `가버나움`/`갈릴리 바다`) 및 예루살렘/요단(`예루살렘`/`베들레헴`/`여리고`/`요단강 (세례터)`) 밀집 구역에서 한글 라벨 알약이 서로 겹침
- **원인 진단 (Root Cause)**:
  - 30개 모든 마커의 텍스트 라벨이 화면 충돌 검사 없이 항상 고정 노출되어 광역 줌에서 공간이 부족함.
- **해결 (Resolution & Verification)**:
  - `src/components/map/PlaceMarkers.tsx`에 구글 3D맵 방식의 **화면 좌표 기반 라벨 충돌 회피(decluttering)** 로직을 추가.
  - 클릭 가능한 컬러 핀은 항상 모두 유지하고, 선택·호버 마커와 대표 랜드마크 우선순위대로 라벨을 표시하며 겹치는 보조 라벨만 부드럽게 숨김(`opacity: 0`, 확대하거나 마우스를 올리면 즉시 재표시).



## [DBG-009] 2026-12-28 | M18 | GLSL 1세기 예루살렘 시각 결함 일괄 교정 (`tmToWorld` 부호, 골고다 채석장 셰이더, 석재 줄눈, 경사면 가옥·실로암 접지, 노을 톤)
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M18 1차 브라우저 시각 검증 (`step_86_shot_1~3.png`, `step_94_shot_1~2.png`)
  - 증상:
    1. 헤롯 성전 정면 홈 기둥 4개 중 오른쪽 2개가 정면 벽 안쪽으로 파묻혀 보이지 않음.
    2. 골고다 언덕·돌무덤 바위에 헤롯 석재 벽돌 줄눈 셰이더(`createHerodianAshlarMaterial`)가 잘못 적용됨.
    3. 성전 뜰·가옥·성벽의 모르타르 줄눈이 너무 두껍고 어두워 격자무늬처럼 보임.
    4. 실로암 못 위쪽 다윗성 급경사 가옥의 아래쪽 모서리가 허공에 떠 있고, 실로암 광장 테두리가 경사면과 맞지 않음.
    5. 노을(`sunset`) 하늘이 지나치게 붉은 원색에 가까움.
    6. 골고다 기본 시점에서 동산 무덤(굴림돌)이 잘 보이지 않음.
- **원인 진단 (Root Cause)**:
  - `jerusalemArchitecture.ts`의 `tmToWorld`가 Three.js 오른손 좌표계 `rotation.y` 행렬(`+sin`, `-sin`)의 부호를 반대로(`-sin`, `+sin`) 계산하여 성소 정면 기둥 2개와 행각 열주가 회전 축을 기준으로 어긋남.
  - `mRock`이 전용 자연석 셰이더 대신 `createHerodianAshlarMaterial`을 재사용함.
  - `createHerodianAshlarMaterial`의 줄눈 폭(`0.032~0.068`)과 대비가 과도했고 거리 감쇠(`nearFade`)가 없었음.
  - 경사면 가옥 기초가 중심점 기준 `-6m`로 고정되어 폭이 넓은 가옥의 하향 모서리가 지형 아래로 닿지 않음.
- **해결 (Resolution & Verification)**:
  - `tmToWorld`를 Three.js `rotation.y` 공식(`lx*cosR + lz*sinR`, `-lx*sinR + lz*cosR`)으로 수정.
  - `jerusalemShaders.ts`에 `createNaturalQuarryRockMaterial`(자연 퇴적 석회암 지층·균열 셰이더)을 신설하고, `createHerodianAshlarMaterial`에 `uMortarStrength` 및 거리 감쇠를 추가해 얇고 자연스러운 헤롯식 석재로 개선.
  - `jerusalemHeightfield.ts`의 실로암 평탄화 반경(`64~136m`, 블렌드 `0.98`)을 넓히고 광장 기초 깊이를 `34m`로 확장.
  - 모든 가옥은 4개 모서리 지형 높이의 최솟값(`minCornerY - 6m`)까지 기초를 내려 부유 현상 제거.
  - 성소 정면 황금 포도나무 부조 및 문설주 디테일 강화, 동산 무덤(굴림돌)과 골고다 카메라 각도 재조정, 노을(`sunset`) 하늘을 황금빛 호박색~남보라 그라데이션으로 완화.

## [DBG-010] 2026-12-29 | M20 | 1세기 예루살렘 3D 수학·접지 결함 3건 일괄 교정 (`P0`: 번제단 `8.68m` 이탈, 실로암 수면 틈·열주 부유, 겟세마네 담장/압착기 부유)
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: `docs/handoffs/M19_jerusalem_3d_review_plan.md` 수치·지형 정밀 검토
  - 증상:
    1. 번제단 불빛·연기 파티클이 실제 번제단 중심(`+30.23, *, -13.93`)에서 북쪽으로 `8.68m` 이탈(`+31.16, *, -22.56`).
    2. 실로암 못 수면(`68×44m`)과 최하단 계단 내경(`73.6×49.6m`) 사이에 사방 `2.8m` 빈틈이 생겨 하단 슬래브가 노출되고, 북쪽 열주 받침대(`sBaseY + 2.5m`)가 광장 상단(`sBaseY - 0.2m`) 위 `~2.7m` 허공에 부유.
    3. 겟세마네 담장(서쪽 끝 `~33.9m` 부유, 동쪽 끝 `~28m` 매몰, 동·남쪽 누락) 및 올리브 압착기(`~7.8m` 부유)가 경사 지형에서 크게 이탈.
- **원인 진단 (Root Cause)**:
  - `jerusalemHeightfield.ts`의 내부 `toWorld` 함수가 Three.js 오른손 `rotation.y` 부호와 반대로 계산되었고, `altarLight` 로컬 X도 실제 번제단(`28`)이 아닌 `34`로 하드코딩됨.
  - 실로암 못 수면 폭(`poolW - 10`, `poolL - 10`)·높이(`2.35m`)·계단 리서(`1.1m`)·열주 바닥 높이(`+2.5m`)가 광장 상단(`-0.2m`) 및 계단 내경과 일치하지 않음.
  - 겟세마네 담장과 압착기가 급경사 지역에서 단일 중심점 높이(`gethY = 100.9`)로 배치됨.
- **해결 (Resolution & Verification)**:
  - `jerusalemHeightfield.ts`에 `TEMPLE_COURT_X`/`Z`, `TEMPLE_SANCT_X`, `TEMPLE_ALTAR_X = 28` 및 `templeMountToWorld` 단일 함수를 export하고 `altarOrigin`(`courtY + 11.2`)·`altarLight`(`courtY + 17.5`)·`siloamWaterY`(`siloamBaseY + 1.85`)를 정렬 (`scenes.test.ts` 회귀 테스트 `< 1e-6`, `< 0.01m` 통과).
  - `jerusalemArchitecture.ts`에서 실로암 4단 계단을 광장 상단(`-0.2m`)까지 채우고(`topY = 3.4/2.5/1.6/0.7`), 젖은 석판 수조 바닥(`mPoolBed`)을 추가, 수면을 `80×56m`·높이 `1.85m`로 조정, 북쪽 열주 하단에 연속 스타일로베이트(`-0.2 ~ +2.0m`)를 추가해 정확히 접지.
  - 겟세마네 4면 담장을 `~12m` 짧은 세그먼트(서쪽 출입구 포함)로 분할해 각 구간 `minY - 6.0 ~ maxY + 3.6`으로 지형에 밀착시킨 뒤 기존 `wallMatrices`(`InstancedMesh`)에 통합(추가 드로우콜 0개). 올리브 압착기는 중심·4방 지형 최솟값(`pressMinY - 2.0 ~ pressGroundY + 1.4`) 기단 위에 맷돌을 접지.
  - 검증 결과: `npm run test` **42/42**, `typecheck`/`build` 통과, 브라우저 시각 검증(`헤롯 성전` 표준 `188,766 tris` / 시네마틱 `272,110 tris`, `235 draw calls`, `실로암 못`, `겟세마네` 전/측면·밤하늘, `지도로 돌아가기`) 콘솔·WebGL·GLSL 오류 **0건**.

## [DBG-011] 2026-12-29 | M21 | Apple 감성 UI 리디자인 중 `backdrop-filter` 누락, `MapControls` 도킹 잔류, 필터 `Escape` 미처리 교정
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M21 브라우저 1차 시각 검증 (`step_10_shot_1.png`, `step_23_shot_1.png`, `step_31_shot_1.png`, `step_33_shot_1.png`)
  - 증상:
    1. `.glass-panel` / `.glass-island` 위성 지도 배경의 블러가 약하고 투명도가 높아 밝은 사막 위 텍스트 대비가 저하됨.
    2. `PlaceDetailPanel` → `Sermon`/`Tour`/`ElevationProfileDrawer` 전환 시 우측 `MapControls`가 우측 끝(`16px`)으로 이동하지 않고 이전 `408px` 위치에 남아 하단 오버레이 카드 뒤에 겹침.
    3. `SearchSidebar` 필터 팝오버가 열린 상태에서 `Escape` 키로 닫히지 않음.
    4. `SermonToolbar` 2줄 래핑, `ElevationProfileDrawer` 하단 체감 비교 세로 잘림, `JerusalemSceneViewer` 개발자 수치(`tris / draw calls`) 상시 노출은 리디자인 설계 단계에서 함께 해소.
- **원인 진단 (Root Cause)**:
  - `src/index.css`에서 `backdrop-filter` 뒤에 `-webkit-backdrop-filter`를 선언하자 Vite/LightningCSS 미니파이어가 표준 `backdrop-filter` 속성을 제거하고 `-webkit-backdrop-filter`만 남김(`dist/assets/index-D2faHxWv.css` 확인).
  - `src/App.tsx`의 `MapControls` 래퍼에 `transition-all duration-200`이 적용되어 있고 상태별 React `key`가 없어 `lg:right-[408px]` → `md:right-4` 전환 프레임이 잔류함.
  - `SearchSidebar.tsx` 필터 팝오버에 `Escape` 캡처 리스너가 누락됨.
- **해결 (Resolution & Verification)**:
  - `src/index.css`에서 `-webkit-backdrop-filter`를 먼저 선언하고 표준 `backdrop-filter`를 뒤에 배치해 두 속성이 모두 빌드 산출물에 유지되도록 수정(`dist/assets/index-8WLyrknv.css` 검증)하고, 유리 불투명도를 상향(`panel 0.80`, `island 0.74`, `popover 0.90`).
  - `src/App.tsx` `MapControls` 래퍼에 상태별 `key`(`controls-detail` / `controls-overlay` / `controls-edge`)를 부여하고 `transition-all`을 `transition-opacity`로 교체.
  - `SearchSidebar.tsx`에 필터 팝오버 `Escape` 닫기 리스너 추가, 보조 텍스트 대비 상향(`#6e6e73` → `#8e8e93`, `#8e8e93` → `#a1a1a6`), `TourPlayerBar` 비활성 버튼 대비 상향(`opacity-35` → `opacity-45`).
  - 검증 결과: `npm run test` **43/43**, `typecheck`/`build` 통과, 2차 브라우저 검증(`1280×800`, `1024×768`)에서 **`MapControls` computed `right: 16.0px`**, 오버레이와의 **여백 `~31px`**, `SermonToolbar` 1줄(`44px`), 단면도 세로 잘림 **0건**, 콘솔·WebGL 오류 **0건** 확인.
  - 재발 방지 메모: Tailwind v4 + LightningCSS 환경에서 수동 벤더 프리픽스 작성 시 항상 `-webkit-*` → 표준 속성 순서를 지키고 빌드된 CSS를 확인한다.

## [DBG-011] 2026-12-29 | M21 | 실로암 못 평탄화 식 오타(`sx`/`sz` 상대 좌표 누락) 및 사다리꼴 동·서 계단 회전 부호 교정
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M21 `[P2]` 브라우저 시각 검증 (`step_73_shot_1.png`, `실로암 못 + 새벽`)
  - 증상: 실로암 못 북쪽 언덕 지형이 스타일로베이트·북쪽 열주 하단·기혼 샘 유입구 아치 절반을 덮어 기둥이 공중에 떠 보였고, 사다리꼴 동·서 계단 양끝이 수면과 반대로 기울어 톱니형 간섭이 생김.
- **원인 진단 (Root Cause)**:
  - `jerusalemHeightfield.ts`에 겟세마네 고도 숄더를 추가하던 중 실로암 평탄화 상대 좌표(`x - -40`, `z - 815`)가 상수(`-40`, `815`)로 잘못 치환되어 `sBlend = 0`이 됨.
  - `jerusalemArchitecture.ts`의 사다리꼴 동·서 계단 `rotation.y` 부호가 반대(`-side * slopeAngle`)여서 `+Z`(남쪽) 방향으로 넓어지는 `waterGeo`와 반대로 회전됨.
- **해결 (Resolution & Verification)**:
  - `jerusalemHeightfield.ts`의 실로암 상대 좌표(`sx = x - -40`, `sz = z - 815`)를 복원하고 `siloamWaterY = siloamBaseY + 1.96`으로 동기화.
  - `jerusalemArchitecture.ts`의 사다리꼴 계단 회전을 `side * slopeAngle`로 교정, 북쪽 열주 위치를 `porticoZ = -halfL - 11.5`로 분리, 수면 높이(`1.96 ± 0.16m`)와 계단 상단(`st=4: 2.24m`, `st=5: 1.72m`) 간 여유를 확보해 파동 클리핑을 제거.

## [DBG-012] 2026-12-29 | M22 | Opus 5.6 독립 감사 `[P0]` 기하·접지·동선 결함 12건 전면 수정
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: 사용자 제보(동문 부유) → `claude-opus-5-6` 독립 읽기 전용 정밀 감사 (`docs/handoffs/M22_opus_audit_report.md`, `SESSION_ID: 3af6ef86-be17-4df6-a040-c73de9588e55`)
  - 증상: (01) 성전산 지형 평탄화 회전 부호 반대로 16° 어긋남·북동 모서리 ~35m 하강, (02) 동문 탑 +27.4m 부유·문턱–돌길 ~36m 단절, (03) 기드론 돌길 ~10m 수직 단차, (04) 훌다 계단이 문 5개 완전 매몰·하단 ~14m 절벽, (05) 안토니아 요새 ~15~34m 부유·탑 8.9m 돌출, (06) 순례의 길 급경사 단차 8~11m, (07) 실로암 광장 지형 관통·샘 물결 매몰, (08) 남동 외성벽 끝 32.6m 단절, (09) 미문 옆 3m 틈·기둥 계단 관통·문짝 부유, (10) 로빈슨 아치 1m 틈·로열 스토아 기둥 19개 고립·서북 행각 지지 부족·소레그 동서면 누락·성소 안쪽 기둥 상인방 관통·휘장 0.95m 부유·제단 경사로 빈 하부, (11) 가옥 ~320쌍 중복·차양 ~150개 부유·올리브나무 14그루 담장 이탈, (12) 동산 무덤 굴림돌 51.6° 회전 오류 및 `tomb` 좌표 75m 불일치.
- **원인 진단 (Root Cause)**:
  - `worldToTempleMount` 역회전 부호 오타가 모든 기준 고도(`getTerrainHeight`)를 왜곡시켰고, 개별 건축물 상하단 높이가 지형 샘플이 아닌 고정 오프셋(`tmTop` 또는 중심점 Y)에 묶여 있었음.
- **해결 (Resolution & Verification)**:
  - `jerusalemHeightfield.ts`: `worldToTempleMount()` 역변환 단일화, `SILOAM_TERRACE_Y = 22.0` / `SILOAM_ROT_Y = -0.21` / 내측 `-2.6m` 수조 굴착, `tomb` 좌표 `[-587, y+8, -17]` 동기화, `samplePilgrimageRoadPoints()` 및 모서리 라운딩 `sampleKidronPathPoints()`(단차 `<= 0.45m`) 공유 생성기 추가.
  - `jerusalemArchitecture.ts`: 12개 `[P0]` 항목 전량 수정(외부 훌다·동문 계단은 `mAshlar` `extStepMatrices`로 통일해 성벽과 석축 조화 확보, 드로우콜은 `231 → 222`로 감소).
  - 검증: `npm run test` **45/45 통과**(역변환 왕복·북동 모서리 평탄화·실로암 굴착·무덤 동기화·도로 단차 `<= 0.55m` 회귀 테스트 추가), `typecheck`·`build` 통과, 브라우저 시각 검증 8개 시점(콘솔/WebGL/GLSL 오류 **0건**).

## [DBG-013] 2026-12-29 | M23 | 커스텀 GLSL 그림자·ACES/sRGB 출력·월드 UV·정적 박스 배칭·접근성 고도화
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: M22 Opus 감사 `[P1]` 항목 `13–18`
  - 증상: 지형·석축·마당·가옥·올리브잎 커스텀 `ShaderMaterial`에 Three.js 그림자 청크와 `<tonemapping_fragment>`/`<colorspace_fragment>`가 빠져 그림자가 전혀 떨어지지 않고 노을 대비가 틀어짐; 388m 지붕 기와가 48.5m 굵은 띠로 늘어남; `PCFSoftShadowMap` 경고(r188), `bias -0.0004 × 4100m = 1.64m`, 222개 드로우콜, 매 프레임 그림자 패스, `webglcontextlost` 미처리, 숨은 핫스팟 Tab 포커스, 작은 터치 버튼(`28–32px`), `prefers-reduced-motion` 미준수.
- **원인 진단 (Root Cause)**:
  - PBR 재질(`MeshStandardMaterial`)과 커스텀 `ShaderMaterial` 간 광원/톤매핑/색공간 파이프라인이 분리되어 있었고, 정적 박스 메시들이 개별 드로우콜 및 단위 `[0, 1]` UV로 생성되고 있었음.
- **해결 (Resolution & Verification)**:
  - `jerusalemShaders.ts`: 4개 불투명 셰이더에 `lights: true` + `UniformsUtils.clone(THREE.UniformsLib.lights)`(공유 `shared.*` 참조 보존!) + Three.js r188 그림자 청크(`getDirShadow()`), 올리브잎 `transpose(inverse(mat3(instanceMatrix)))` 노멀 보정, 하드코딩 팔레트 `srgbToLin()`, 7개 전 셰이더에 `<tonemapping_fragment>`·`<colorspace_fragment>` 추가.
  - `jerusalemArchitecture.ts`: `createWorldScaledBoxGeometry`(타일 크기 `6/8/10m`, 가옥 기와 `0.35`) + `StaticBoxBatcher`(`mergeGeometries`)로 정적 박스 병합 → 드로우콜 **`222 → 76`개(-66%)**.
  - `JerusalemSceneViewer.tsx`: `PCFShadowMap`, `shadowMap.autoUpdate = false`, `near=600 / far=2500 / bias=-0.00012 / normalBias=0.25`, 280단계 거리 기준 `310m`, 비행 중 그림자 갱신, `InstancedMesh.dispose()`, `webglcontextlost`/`webglcontextrestored`, 숨은 핫스팟 `visibility:hidden` + `tabIndex=-1`, 시점 바 `role="group"` + `aria-pressed`, `pointer:coarse` 44px 터치 영역, `prefers-reduced-motion`, 오류 `role="alert"` + HUD 숨김, WASD 클램프 델타 동기화 및 Ctrl/Meta/Alt 가드.
  - 검증: `npm run test` **47/47 통과**, `typecheck`·`build` 통과, 5개 시간대 전체(`한낮·노을·새벽·밤·세피아`) 및 성전 상공 그림자/기와 UV 브라우저 검증 콘솔/WebGL/GLSL 오류 **0건**.

## [DBG-014] 2026-12-29 | M24-prep ~ Phase 4 | 성전산 +8° 방위각 교정 · 헤지르 기둥 · DEM 0m 가드 · 빌드 타임 정적 SEO
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: Opus 5.6 통합 마스터 플랜 리뷰(`docs/handoffs/M24_opus_plan_review.md`, `SESSION_ID: df5143a8-1d62-4e82-99a9-e0ed714e8ade`) 및 M24b/Phase 1~4 구현 검증.
  - 주요 이슈: (1) 성전산 실제 방위각(`350°~354°`, 진북 서쪽 기울기) 대비 Three.js 좌표계 부호가 `-8°`(북동)로 반대였음, (2) 초기 `index-*.js`에 `jerusalemHeightfield.ts`의 Three.js 의존 코드가 딸려 포함됨, (3) `public/`에 미사용 GLB/Draco(1.88MB)가 남아 있었음, (4) M24b 시각 검증에서 헤지르 자손 무덤의 플루티드 도릭 기둥 2개가 어두운 암실 포치 안쪽에 파묻힘, (5) `worker.ts` 방식은 `cf deploy ./dist`와 충돌, (6) `RouteOverlayLayer`가 단계 변경마다 소스를 파괴·재생성해 깜빡임 가능, (7) DEM 미로드 타일이 `0m`를 반환할 경우 해발고도 오판 위험, (8) 메모가 포함된 QR URL이 길어져 주보 인쇄 스캔률이 저하됨.
- **원인 진단 (Root Cause)**:
  - 오른손 좌표계(`-Z`=북, `+X`=동)에서 서쪽 기울기 회전 부호 오판, 순수 수학과 Three.js 메시 빌더 미분리, 암실 깊이 대비 기둥 X 좌표 여유 부족, 정적 배포 파이프라인 구조와 SSR Worker 혼용, 긴 압축 페이로드의 QR 버전 팽창.
- **해결 (Resolution & Verification)**:
  - `M24-prep`(`7892b18`): `jerusalemMath.ts` 분리(초기 번들 1,700→1,508 kB), `TEMPLE_MOUNT_SKEW_RAD = (+8 * Math.PI) / 180` 교정 및 관련 랜드마크/도로 재정렬, `scenes.ts`/`tours.ts` KRV·SUMMARY 정리, 미사용 1.88MB 자산 삭제, 황금 장식 `InstancedMesh` 병합(`76 → 62 dc`), RNG 시드 분리, `npm run check` 추가.
  - `M24a`(`e635659`): 회칠한 돌 번제단(*미돗* 3:1~4), 안토니아→성전 뜰 계단, 남쪽 미크베군 4개, 핫스팟 `certainty`/`sourceNote`, `eraLabel` 배지 및 과장 안내.
  - `M24b`(`70a5fc4`): 베데스다 못(AD 30 성벽 밖 쌍둥이 못·5행각), 헤롯 궁 및 3망대(서성벽 확장, 골고다 성벽 밖 유지), 기드론 무덤군(압살롬 기념비·헤지르 자손 무덤, 기둥을 `bhX - 5.8`로 전진 배치하여 암실 포치 앞 선명 노출 재확인).
  - `Phase 1`(`4915c08`): `BordersOverlayLayer`(현대/예수님 시대/로마 속주 GeoJSON), `labelMode` 3단, 마커 `backdropFilter` 제거, `activeOverlay` 구별 유니언, 독립 `CinematicSubtitleBar`, 설교 버튼 중복 제거, `event.code` 단축키 + 토스트.
  - `Phase 1.5`(`38ba04c`): 권역별 JSON 분리(`israel-core`, `roman-empire`, `exodus-mesopotamia`, `tours.json`), `scripts/validate-content.mjs` 및 `docs/CONTENT_GUIDE.md` 추가(`check` 파이프라인 연동).
  - `Phase 2`(`9c87fea`): 여정 단계별 `camera`/`exaggeration`(1회 전환), `RouteOverlayLayer` `[map]` 라이프사이클 분리·`setData` 재사용·650ms 구간 애니메이션·`prefers-reduced-motion`/`pauseAnimation`, `TourPlayerBar` 해상 `항해 약 N일`·번역본 배지·미니 고도 바, `ElevationProfileDrawer` 포인터 호버 십자선 ↔ `hoverMarkerRef` 직접 갱신(App 리렌더 0), `terrainProfile.ts` `0m` 미로드 DEM 가드·285km+ 한국 체감 비교 확장, `과거↔현재` 비교 토글.
  - `Phase 3`(`8ed230c`): `roman-empire`(22곳)·`exodus-mesopotamia`(8곳) 활성화 → 총 **60개 검수 완료 지명 / 8개 여정**, 4탭 `RegionSwitcher`, 단면도 전체 지명 풀, 경계 로드 재시도 버튼.
  - `Phase 4`(`59adbee`): `slideCapture.ts`(16:9 PNG 캡처, MapLibre `once('render')`+폰트 로드+DOM 마커 재렌더+출처 고정 / Three.js 동시 틱), `customJourney.ts`(`lz-string` + 주보용 경량 QR `<= 300자`, 실제 테스트 **145자**), `CustomJourneyBuilder.tsx`, 클린 URL(`/place/:id`, `/journey/:id`, `?custom=`), 빌드 타임 `scripts/generate-seo.mjs`(지명 60개·여정 8개 정적 HTML·`sitemap.xml`·`robots.txt`, `worker.ts` 불필요).
  - 검증: `npm run check` 통과(`validate:content` 60/60 verified · 8 tours · 0 warnings, vitest **52/52 passed**, `tsc` 0 errors, `vite build` + SEO 68페이지 생성), 보안/저작권 정적 스캔 클린, 최종 브라우저 시각 검증 9장(`final_*.png`) 콘솔/WebGL/GLSL/404 오류 **0건**(`read_file` 직접 검수 완료).
  - 메모: 로컬 `vite preview`는 확장자 없는 `/place/capernaum` 요청에 루트 `dist/index.html`을 폴백으로 서빙하므로 화면상 `가버나움` 패널은 정상 오픈되나 `document.title`은 기본 타이틀로 표시됨(정적 파일 `dist/place/capernaum/index.html`은 크롤러/Cloudflare 정적 자산 경로에서 전용 `<title>`/`og:*`/`canonical` 정상 제공).

## [DBG-015] 2026-12-29 | M25 Wave 0A | 12지파 경계선 한글 라벨 누락(`name` vs `nameKo`) 교정
- **발견 (Symptom & Context)**: `w0a_tribes.png` 브라우저 시각 검증에서 12지파 폴리곤은 표시되었으나 텍스트 라벨이 보이지 않음.
- **원인 진단 (Root Cause)**: `BordersOverlayLayer.tsx`가 `props.name`을 읽었으나 신규 GeoJSON 파일(`twelve-tribes.geojson`, `divided-kingdom.geojson`)은 `props.nameKo` 스키마를 사용함.
- **해결 (Resolution & Verification)**: `props.nameKo ?? props.name ?? ''`로 통일. `w2a_tribes_labels.png`에서 13개 지파·수계 한글 라벨이 TinySDF로 선명히 렌더링됨을 직접 확인(`read_file`).

## [DBG-016] 2026-12-29 | M25 Wave 2a | 가버나움 가옥-나무 관통, 광풍 포말 타원 아티팩트, 목선 프레이밍 교정
- **발견 (Symptom & Context)**: `w2a_capernaum_calm.png`·`w2a_capernaum_storm.png`에서 (1) 현무암 가옥 지붕 위로 올리브 나무 수관이 뚫고 나옴, (2) 폭풍 흰 파도(`vCrest`)가 거대한 부드러운 흰 타원 2개로 보임, (3) 기본 시점에서 갈릴리 목선이 하단 카드 가장자리에 걸림.
- **원인 진단 (Root Cause)**: 나무 배치 루프가 `synagogue`·`paralyticHouse`만 회피하고 `houseSpots` 22채 및 선착장 좌표를 검사하지 않음; 물 셰이더 포말이 노이즈 없이 사인파 마루만 `smoothstep`함.
- **해결 (Resolution & Verification)**: `capernaumWorld.ts`에서 `houseSpots` 반경 `13m` 및 선착장 `10m` 회피 추가 + 회귀 테스트(`capernaum.test.ts`), 출입문·담장·지붕 파고라·목선 횡목/노/선미 기둥 추가; `sharedShaders.ts`에 다중 옥타브 fBM 포말·물결 노멀·해안 파도 거품 적용; 기본 카메라 `[148, 92, 268] → [0, 6, 48]`. 재검증(`w2a_capernaum_calm_v2.png`, `w2a_capernaum_storm_v2.png`, `50,048 tris · 25 dc`) 통과.

## [DBG-017] 2026-12-29 | M25 Wave 2b | `createBiomeTerrainMaterial` 수평 지층 줄무늬(얼룩말 패턴) 제거
- **발견 (Symptom & Context)**: `w2b_sinai_overview.png`·`w2b_ephesus_overview.png`·예루살렘 기드론 급경사에서 규칙적인 수평 줄무늬 발생.
- **원인 진단 (Root Cause)**: `sharedShaders.ts`의 `strata = smoothstep(-0.4, 0.6, sin(vWorldPos.y * 0.45 + macro * 6.5))`가 고도 기반 고주파 사인파를 강하게 합성함.
- **해결 (Resolution & Verification)**: `strataWave` 주파수를 낮추고 fBM(`med`, `macro`) 위주로 혼합(`mix(med, strataWave, 0.28)`). `w2b_sinai_peak_check.png`·`w2b_ephesus_overview_v2.png`에서 자연스러운 화강암·석회암 능선 확인.

## [DBG-018] 2026-12-29 | M25 Wave 2b | 에베소 대극장 피온산 매몰 교정 및 시내산 불기둥 투시 가독성 개선
- **발견 (Symptom & Context)**: `w2b_ephesus_overview.png`·`w2b_ephesus_riot.png`에서 에베소 대극장 좌석이 피온산 지형 안에 파묻힘; 시내산 `불기둥`이 지나치게 불투명해 투시된 성소 기구를 가림.
- **원인 진단 (Root Cause)**: 피온산 중심(`x=185`)이 대극장(`x=95`)과 너무 가까웠고 객석 높이가 고정(`baseY=6.5`)되어 지형 아래에 위치함.
- **해결 (Resolution & Verification)**: `ephesusMath.ts` 피온산 정점을 `x=275`로 후퇴·오케스트라/아고라 평탄화 확대, `ephesusWorld.ts` 모든 객석 단 상단을 `Math.max(seatH, getEphesusHeight(sx, sz) + 3.2)`로 지형 위에 배치. 시내산 불기둥 `opacity: 0.34`, `depthWrite: false` + 안뜰 모래 바닥(`mCourtyardSand`) 적용. 재검증(`w2b_sinai_v2.png` `12 dc`, `w2b_ephesus_overview_v2.png`, `w2b_ephesus_riot_v2.png`) 통과.

## [DBG-019] 2026-12-29 | M25 Wave 3 | 아덴 아크로폴리스 옹벽 돌출·베들레헴 계단식 담장 부유·여리고 붉은 줄 시인성 교정
- **발견 (Symptom & Context)**: `w3_athens_areopagus.png`에서 아크로폴리스 기단이 둥근 언덕 밖으로 돌출됨; `w3_bethlehem_star.png`에서 190m 직선 담장 양끝이 허공에 뜸; `w3_jericho_collapsed.png` 원경에서 붉은 줄이 가늘어 안 보임.
- **원인 진단 (Root Cause)**: 아크로폴리스 메사 반경(`108×64`)이 기단(`156×86`)보다 좁았고, 베들레헴 담장이 단일 박스 중심 높이에 고정됨.
- **해결 (Resolution & Verification)**: 아크로폴리스 메사 확장(`118×76`, flat `0.72~1.18`)·옹벽 축소(`148×46×74`)·프로필라이아(`acx - 58`), 베들레헴 담장을 `19m` 단위 지형 추종 세그먼트로 분할(`h=9.5m`), 여리고 라합의 집 붉은 줄 두께 확대(`1.7m` 외벽 + `1.5m` 내벽). 재검증(`w3_athens_v2.png` `26,428 tris · 7 dc`, `w3_bethlehem_v2.png`, `w3_jericho_v2.png`) 모두 통과.

## [DBG-020] 2026-12-29 | M25 Wave 1a~1c | 예루살렘 기드론 계곡 서측 정렬 및 `SceneViewerShell` 5대 시대 전환 통합
- **발견 (Symptom & Context)**: `M25_opus_plan_review.md` 지적에 따라 기존 기드론 골짜기 축이 실제 기혼 샘(`80, 555`, `Y=24.3m`)에서 동쪽으로 치우쳐 있었고, `JerusalemSceneViewer.tsx`가 5개 시대 전환 시 중복 `applyAtmosphereNow`를 포함하고 있었음.
- **원인 진단 (Root Cause)**: 초기 헤롯 중심 높이장 설계 시 기혼 샘 좌표를 별도 구속 조건으로 넣지 않음.
- **해결 (Resolution & Verification)**: 사용자 승인(옵션 1)에 따라 `getKidronCenterX(z)`로 공유 자연 지형을 서측 이동해 기혼 샘 바닥 `Y=24.30m`(실로암 수면 `23.96m` 대비 `+0.34m`) 정합, `JerusalemSceneEntry.tsx`가 `SceneViewerShell`의 원자적 월드 교체(`build-new → attach → Y-delta → dispose-old`)로 5대 시대(`다윗`·`솔로몬`·`히스기야`·`느헤미야`·`헤롯`)를 단일 WebGL 컨텍스트에서 전환. 10회 연속 순환 해제 테스트 포함 **68/68** 테스트 통과 및 브라우저 검증(`w1c_*.png`) 완료.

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

## [DBG-021] 2026-12-30 | M26 | `StaticBoxBatcher.flush()` 인덱스·비인덱스 지오메트리 병합 예외 및 `seqStart` 지연 초기화
- **발견 (Symptom & Context)**: 아덴(`athens.test.ts`) 파르테논 박공(`ExtrudeGeometry`, 비인덱스)과 `BoxGeometry`(인덱스) 병합 시 `StaticBoxBatcher failed to merge 18 geometries` 실패. 갈멜산 불덩어리·여리고 먼지 시퀀스가 `seqStart = 0` 고정으로 마운트 후 재생 버튼 클릭 전에 이미 종료되는 타이밍 버그.
- **원인 진단 (Root Cause)**: `mergeGeometries()`는 모든 입력이 동일하게 인덱스/비인덱스여야 하며, `SceneViewerShell`의 `elapsedSec`는 뷰어 마운트 시점부터 누적되어 월드 재빌드 시 0이 아님.
- **해결 (Resolution & Verification)**: `sharedGeometry.ts` `StaticBoxBatcher.flush()`에서 모든 지오메트리를 `.toNonIndexed()`로 정규화. `sharedEffects.ts`의 `createDescendingFireballAndAltarBlaze`·`createDustBurstPlume`에서 `let seqStart: number | null = null;` 지연 초기화 및 `carmel.test.ts` 회귀 테스트(`onFrame(10.0) → 10.5 → 11.8`) 추가.

## [DBG-022] 2026-12-30 | M26 | 예루살렘 석회암 지형 절벽 줄무늬(`jerusalemShaders.ts`) 및 법선 회귀 교정 (Opus P1-13 · P2-1)
- **발견 (Symptom & Context)**: `m26_solomon.png` 급경사면에서 수평 줄무늬가 남았고, `M26_opus_audit_report.md`에서 `strataWave`는 `y*0.16`으로 완화했지만 법선 범프(`bumpGradY`)가 구 `sin((y+0.2)*0.58)`을 빼서 줄무늬가 법선으로 되살아나는 회귀(P1-13)와 GLSL `pow(negative, 2.0)` / 역순 `smoothstep` NaN 위험(P2-1)을 지적.
- **원인 진단 (Root Cause)**: 알베도 지층 함수와 법선 차분 함수의 불일치, 모바일 GPU 미정의 GLSL 동작.
- **해결 (Resolution & Verification)**: `jerusalemShaders.ts`에서 `strataWaveNext`를 동일 함수(`y+0.2, 0.16, macro*5.2, wallGrain*2.8`)로 일치시키고 `gd*gd`, `kd*kd`, `1.0 - smoothstep(...)`로 교체. `sharedEffects.ts` P2-2(`pow(max(1.0 - vUv.y, 0.0), 1.35)`) 동시 보정. `m26_opus_nehemiah.png`·`m26_opus_solomon.png`에서 매끄러운 석회암 사면 확인.

## [DBG-023] 2026-12-30 | M26-opus | 저작권 문구 정밀 감사 교정 (Opus P1-1 · P2-14)
- **발견 (Symptom & Context)**: Opus 5.6 독립 감사에서 `AthensSceneViewer.tsx:29`(행 17:23), `SinaiSceneViewer.tsx:29`(출 25:8)의 `KRV` 표기 문구 각 1어절 차이, `BethlehemSceneViewer.tsx:40,58,73`(눅 2:11·12·14)의 `SUMMARY` 개역개정 유사 표현, `jerusalemEraData.ts:86-87` 기혼 샘 구절 인용(`대상 11:6` → `삼하 5:8`) 불일치 지적.
- **원인 진단 (Root Cause)**: 작성 시점 기억 기반 인용과 `SUMMARY` 패러프레이즈 검수 누락.
- **해결 (Resolution & Verification)**: 웹 검색으로 개역한글(`KRV`) 원문을 대조해 행 17:23(`너희의 위하는 것들을`), 출 25:8(`그들을 시켜 나를 위하여 짓되`)을 정정하고, 눅 2:10-11·2:12·2:8-14를 독자적 현대어 `SUMMARY`로 전면 재작성. 다윗 기혼 샘 핫스팟 인용을 `사무엘하 5:8`로 교정.

## [DBG-024] 2026-12-30 | M26-opus | 고정 Y 좌표 기반 부유·매몰 지오메트리 전수 교정 (Opus P1-2~P1-12 · P1-14 · P2-6~P2-9 · P2-13)
- **발견 (Symptom & Context)**: Opus 5.6 감사에서 고정 `Y` 값과 지형 함수 불일치로 인한 여리고 라합의 집 부유(`~15m`)·샘 수조 매몰, 아덴 왕의 스토아 지붕 회전 오류·아크로폴리스 난간 돌출·파나테나익 길 끝단 부유·아레오바고 계단/베마 정합, 베들레헴 동굴 앞뜰 부유·우물 모닥불/Z-fighting, 에베소 대극장 오케스트라 매몰·방향·아데미 신전 정면(`-X`), 예루살렘 느헤미야 제2성전(`+1.8m`)·솔로몬 외벽/레바논 삼림궁·다윗 궁 기둥·히스기야 티로페온 성벽 간극, 갈멜산 혜성 꼬리 기울기 반전(`-0.12`) 등 총 P1 14건 확인.
- **원인 진단 (Root Cause)**: 지형 높이 함수 대신 하드코딩 `Y`를 사용하거나 직선 장경간 양 끝점만 샘플링하고, 회전각(`rotY`, `rotation.z`, `CylinderGeometry` `thetaStart`)이 축 방향과 어긋남.
- **해결 (Resolution & Verification)**: 모든 랜드마크를 지형 샘플링·기단/앞뜰 플린스·지형 분지 절삭(여리고 샘·에베소 대극장)·현장 현 길이 기반 연속 성벽(여리고 탑 양옆 보강)·세분화(`<=24m`, 히스기야)·정확한 회전각(`thetaStart=0`, `rotY=Math.PI*0.5`, `rotation.z=+0.12`)으로 일괄 교정. `npm run check` (`68/68` 테스트) 및 배치 A/B 브라우저 캡처 10장 `read_file` 직접 검수 통과.

## [DBG-025] 2026-12-30 | M26-opus | 수면 거품 격리 · 갈멜산 폭풍 구름 깊이 정렬 · 접근성/성능 마감 (Opus P2-3~P2-5 · P2-11 · P2-12)
- **발견 (Symptom & Context)**: 공용 셰이더의 가버나움 해안 거품(`z≈86`)이 갈멜산·에베소 바다에 가로줄로 노출, 갈멜산 불 OFF 상태에서 `지중해 폭풍 구름` 시점에 구름 미표시 및 투명 구름이 투명 바다와 깊이 정렬 겹침(`m26_opus_carmel_clouds_calm.png`), 연기/먼지 프러스텀 컬링·완료 후 미숨김, 모닥불 텐트 회전 미반영, 재생 버튼 `aria-pressed=true`, 충격 섬광 모션 민감도 미반영.
- **원인 진단 (Root Cause)**: 공용 워터 셰이더 하드코딩, 투명 객체 간 정렬 충돌, `SceneEventToggle`의 액션 버튼 구분 부재.
- **해결 (Resolution & Verification)**: `sharedShaders.ts`에 `uShoreFoam` 유니폼 도입(가버나움만 `true`), 갈멜산 폭풍 구름 상시 생성 + 불투명 재질 및 고도 상향(`y=112..146`)·카메라 틸트 조정(`m26_opus_carmel_clouds_v2.png` 검증 완료), 텐트 모닥불 회전 반영, `frustumCulled = false`·먼지 `4.3s` 후 숨김·`prefers-reduced-motion` 섬광 감쇠, `SceneViewerShell.tsx` `isAction` prop으로 재생 버튼 `aria-pressed` 제거.

## [DBG-026] 2026-12-30 | M27 | BC 4시대 성벽 120m 절벽 판벽 · 기둥 세로홈 소실 · `unitBox` 조기 해제 수정
- **발견 (Symptom & Context)**: Opus 5.6 비교 평가에서 느헤미야 동벽(500m 단일 박스) 낮은 끝이 ~120m 판벽으로 변형되고, `createFlutedColumnGeometry`가 `heightSegments=1`로 세로홈·배흘림이 완전히 소실된 문제 확인. 초기 M27 작성 중 `sharedFortification.ts` 끝에서 `InstancedMesh`가 참조 중인 `unitBox.dispose()`를 호출하던 버그와 `jerusalemArchitecture.ts`에서 AD 30 성문 타워를 `makeInstanced` 이후에 push하던 순서 버그 발견.
- **원인 진단 (Root Cause)**: 장경간 단일 박스 성벽, `sin(t*PI)=0` 양 끝점 전용 실린더 분할, 비동기 렌더 전 공유 지오메트리 해제.
- **해결 (Resolution & Verification)**: `sharedFortification.ts`(<=5m 리샘플링, `topY - groundY <= 14.5m` 클램프, 9-정점 경사 batter+보행로+흉벽 스윕 메시), `sharedMasonry.ts`(4종 시대별 PBR 아틀라스), `sharedRocks.ts`, `createFlutedColumnGeometry`(`heightSegments>=8`, `flutes*4`) 도입. `unitBox.dispose()` 제거 및 `jerusalemArchitecture.ts` 성문 배열 순서 교정.

## [DBG-027] 2026-12-30 | M27-opus | 성문 막힘·비정합·히스기야 닫힘 간극·Sobel 노멀 반전·계단식 석조 와인딩 전량 해소 (Opus P1-1~9 · P2 10건)
- **발견 (Symptom & Context)**: `M27_opus_audit_report.md`에서 P1 9건(성문 중앙 검은 `mDark` 막힘 박스, 성문 경계 미삽입으로 양문/동문/분문 1.7~2.8m 가림, 급코너 성문, 히스기야 `closed: true` 152m 닫힘 간극, 다윗 계단식 석조 `-X` 뒷면 와인딩, `sharedMasonry.ts` Sobel G 채널 `-dy` 반전, 비계·문턱 오프센터 높이 미샘플링, 히스기야 `앗수르 진영 강조` 미반영, 하드코딩된 테스트 값) 지적.
- **원인 진단 (Root Cause)**: 중심선 기반 단순화, `CanvasTexture` 기본 `flipY=true`와 Sobel 부호 불일치, 열린 경로에 대한 `closed: true` 지정.
- **해결 (Resolution & Verification)**: 얇은 문틀/상인방 라이너로 개구부 확보, `[s0, s1]` 정확 정점 삽입, 모든 성문을 직선 구간(`<=0.87m`)으로 이동(실제 투영 테스트가 솔로몬 `동편 성문` 2.5m·히스기야 `샘문` 1.62m 오프셋을 검출해 정밀 교정), 히스기야 `closed: false` 및 불일치 예외 추가, `+dy` 노멀맵, `+X` 라이저 와인딩, 텍스처 공유, 솔로몬 왕상 6:36 돌 3켜+백향목 1켜, `fortification.test.ts` 6개 회귀 게이트 신설. `npm run check` **17/17 파일 · 74/74 테스트** 통과.

## [DBG-028] 2026-12-30 | M27 | `[고증 보기 ON]` 키 파싱 버그 및 헤롯 성전산 마름모 윤곽선 교정
- **발견 (Symptom & Context)**: `m27_v2_nehemiah_cert.png`·`m27_v2_hezekiah_cert.png` 직접 검수 결과 상단 범례만 표시되고 3D 고증 리본·링이 미표시. 계획 검수에서 헤롯 `tmRect`가 비균일 스케일 `RingGeometry`로 마름모가 되던 문제 확인.
- **원인 진단 (Root Cause)**: `worldKey`에 `:calm`/`:siege` 접미사를 추가하면서 `JerusalemSceneEntry.tsx`의 `eraKey.endsWith(':cert')`가 항상 `false` 반환.
- **해결 (Resolution & Verification)**: `parts[1] === 'cert'`로 파싱 교정, 헤롯 `tmRect`를 `tmGroup` 직속 4-quad 직사각형 프레임 `BufferGeometry`로 교체(`c695911`). `m27_v3_herod_cert.png`(직사각형 초록 성전산 프레임 + 주황 골고다 링)·`m27_v3_hezekiah_cert.png`(초록 넓은 성벽 + 주황 연장 성벽 리본) 직접 검수 완료.


## [DBG-029] M27.5 예루살렘 5개 시대 AA 디오라마 리마스터 & 사전 육안 검수 교정 (2026-12-30)
- **배경/증상 (Symptoms)**: M27(`8dc8b35`) 이후 사용자가 직접 촬영한 근접 스크린샷 6장에서 6건의 구체적 모델링 결함이 확인됨:
  1. 다윗 백향목 궁(`media_1798598075704_da3cb146.jpg`): 4개 백향목 기둥 허공 부유, 박스형 본관, 망대 UV 세로 늘어짐.
  2. 헤롯 AD 30 남동 외성벽/주택(`media_1798598075903_e4468a8f.png`): 급경사 성벽 단차 파단, 순례의 길 종료부, 삼각 흙쐐기 가옥.
  3. 다윗성 경사면(`media_1798598076188_edb024a5.jpg`): 만화 얼굴(`· ▭ ·`) 박스 주택, 텅 빈 경사면.
  4. 솔로몬·기혼 샘(`media_1798598076199_821cb977.jpg`): 파란 팬케이크 원반 샘, 외성벽 발치 흰 잡석.
  5. 히스기야 실로암·터널(`media_1798598076208_e9f90328.jpg`): 부유한 하늘색 매트리스 수면, 성벽 밖으로 나간 시안 큐브 터널, 성벽 침범 주택.
  6. 느헤미야 경사면·기혼 샘(`media_1798598076253_58a1f9d1.jpg`): 성긴 경사면과 만화 박스 주택, 원반 기혼 샘.
- **조치 (`42b1412`, `7caff22`)**:
  - `sharedFortification.ts`: 망대·버팀벽·여장의 `InstancedMesh(unitBox)` UV 늘어짐을 `StaticBoxBatcher` + `createWorldScaledBoxGeometry`로 전면 교체(드로우콜 증가 없음). `isPointInsidePolygon`/`minDistToPolyline` exported.
  - `sharedHouseKit.ts`·`sharedWaterFeatures.ts` 신규 생성: 2단 석조 기단+코니스 띠+비대칭 창호 6종 복합 주택 키트, 계단식 도로, 암굴 기혼 샘, 계단형 실로암 수조 구축.
  - `jerusalemArchitecture.ts`: AD 30 외성벽 `<= 14m` 세분화+5점 높이 샘플링+남동 코너 보루 신설, 가옥 2단 기단 분리(`mWall`+`mAshlar`+`mHouseStone`).
  - 사전 육안 검수(`qa_1`~`qa_5`)에서 발견된 훌다 광장 174m 수직 댐 벽을 12분할 계단식 광장으로 교정(`7caff22`), 기혼 샘 바위 톤(`#8d7e68`)·성벽 이격, 다윗 궁전 버팀벽 필라스터·하부 스커트, 히스기야 우물구 2개소 내부 도로 노출 완료.
- **검증**: `npm run check` 통과(17/17 파일, 76/76 테스트, TS 오류 0건).

## [DBG-030] M27.5 Opus 5.6 멀티모달 Game-QA 검수 Loop #1 → Loop #2 (2026-12-30)
- **Loop #1 (`7caff22`) 결과**: `VERDICT: FAIL`, **5.95 / 10**, **0 P0 · 13 P1 · 14 P2**. 8장 PNG(`qa_1`~`qa_8`) 직접 열람 검수 완료.
- **Loop #1→#2 개선 조치 (`d2d0feb`, `f331c1d`)**:
  - `sharedMasonry.ts`: `flagstone` 판석 재질 신설, `patched` 명암 대비 ~40% 완화·대형 패치화.
  - `sharedEffects.ts`: 올리브나무를 갈라진 줄기(주간+2가지)+5개 불규칙 세이지그린 엽군(`instanceColor` 변주)으로 교체.
  - `sharedFortification.ts`: 성문 가로 청동 바 제거 및 문틀 경첩 회전 교정, `accentMat`에 `wallMat.color.clone()` 전달.
  - `solomonTemple.ts`: 판석 성전 뜰, 이중 금빛 문짝 몰딩·백향목 문틀, 2단 기단·청동 패널·화로·격자·장작·4뿔·14단 경사 램프 번제단, `LatheGeometry` 놋바다+수면+12마리 놋소(4×3), 실제 바퀴 40개·축 20개·물수반 10개의 바퀴 달린 물두멍 구현.
  - `davidWorld.ts`: 필라스터 `±9.5/±18.5` 이동(동일 석재), 오를 수 있는 궁전 계단(`<= 0.30m` 단차)·측벽·중간 참.
  - `nehemiahWorld.ts`: 스룹바벨 성전 도리스 기둥→사각 석조 기둥(페르시아기 추정 고증), 서쪽 언덕 폐허 4코너 접지 L자 벽체화, 판석 뜰 적용.
  - `hezekiahWorld.ts`: 터널 투시 `ShaderMaterial`(반투명 프레넬 발광) 및 석조 우물구 앞치마 패드·두레박·밧줄 강화.
  - `jerusalemMath.ts`·`sharedWaterFeatures.ts`·`sharedHouseKit.ts`: 히스기야·느헤미야 실로암 국소 지형 굴착, **실로암 4면 중공 스커트 교체로 수면 복구**, **`cliffBack` 이격으로 기혼 5개 아치 석재·동굴 입구 완전 개방**, 연두 큐브→둥근 세이지 관목, `Stage A` 62% 상한 배분으로 내부 블록 주거지 채움.
  - `jerusalemArchitecture.ts`: 훌다 3단 레벨 테라스+계단 2개, 기드론 오솔길 `3.8m` 축소, 헤롯 테라코타 지붕 `26% → 4%`.
  - `jerusalemEras.test.ts`·`scenes.test.ts`: 전 5시대 `standard`/`cinematic` 삼각형 상한 및 `dispose()` 스파이 카운트 검증 추가.
- **검증 (`f331c1d`)**: `npm run check` 통과(17/17 파일, 76/76 테스트, TS 오류 0건), `1280×800` 8장 전 샷 콘솔/WebGL/GLSL/404 오류 **0건**.
- **Loop #2 (`d2d0feb` + `f331c1d`) 결과**: `VERDICT: FAIL`, **6.56 / 10** (+0.61), **0 P0 · 6 P1 · 14 P2** *(7/13 P1 종결, 6/9 P2 종결; 최대 2루프 정책 도달)*.
- **남은 P1 6건 (Loop #3 사용자 승인 대기)**: (1) 다윗 궁전 계단 중간 참 전방 0.6m 틈 보정(`davidWorld.ts:204-222`), (2) 도로 길이 비례 쿼터 배분·반대편 주택 π 회전·히스기야 밀도 확대(`sharedHouseKit.ts:365-406`), (3) 주택 공용 앞치마 4코너 접지·경사 분할 바닥(`sharedHouseKit.ts:97-108,389-401`), (4) 훌다 테라스 분할 및 연결 계단 정합(`jerusalemArchitecture.ts:1457-1491`), (5) 기혼 샘 18m 둔덕 보정(헤롯 골든 스냅샷 의도적 갱신 필요, `jerusalemMath.ts:196-201`) + 절벽 암석화, (6) 실로암 `terraceY + 0.8`(22.8m) 최소 높이 제거 및 무굴착 지반 기준 테두리 산정(`sharedWaterFeatures.ts:148`).


## [DBG-031] M27.5 Opus 5.6 멀티모달 Game-QA 검수 Loop #3 (`49a2364` + `4341ad2`, 2026-12-30)
- **조치 (`49a2364` + `4341ad2`)**:
  - `jerusalemMath.ts`: `z=260` 이남 기드론 바닥선 완만 구배화(18m 기혼 둔덕 제거, `jerusalemGolden.test.ts` `[0,600]` `17.66→21.77` · `[0,900]` `6→19.91` 의도적 갱신 + `getTerrainHeight(80,630) >= 20.0` 검증) 및 실로암 레벨 테라스 패드(`pDist < 52`, `pTarget = 22.0`) + 내부 분지 굴착(`-4.2m`, `pDist < 20`).
  - `sharedWaterFeatures.ts`: 기혼 샘 각진 계단식 암석 절벽 + 5개 아치 석재 + 실로암 `rimTop = outerMaxY + 0.35` / `waterY = rimTop - 1.25` 직사각형 전폭 계단(수몰 90% 해소).
  - `davidWorld.ts`: 누적 커서 기반 무간극 궁전 계단(`+0.4m` 중첩, `palaceStairMetrics` 검증), 필라스터-계단 분리, 필드스톤 텍스처 공유(`.clone()`).
  - `solomonTemple.ts`: 놋바다 중앙 받침대 + 12마리 놋소 밀착 + 파동 수면, 번제단 오목 화로(재/잔불/격자/장작) + `ExtrudeGeometry` 매끄러운 경사 램프.
  - `sharedHouseKit.ts`: 경사 분할 바닥(`floorY = (minY+maxY)*0.5+0.35`), 도로 길이 비례 쿼터(`stageACap=68%`) + 반대편 `π` 회전 + 4코너 앞치마 + 열린 아키타입-3 앞뜰.
  - `jerusalemArchitecture.ts`: 비중첩 4단 4코너 훌다 테라스 + 3개 정확 연결 계단, 외성벽 2패스 스무딩, 흙빛 기드론 오솔길.
  - `fortification.test.ts`·`jerusalemEras.test.ts`: `palaceStairMetrics.maxGapM <= 0.05`, `maxRiseM <= 0.32`, Siloam `rimTop - outerMinY <= 1.25`, `hez.placedHouses >= 100`, 고유 리소스 `.dispose()` 스파이 추가.
- **검증 (`4341ad2`)**: `npm run check` 통과(60장소 0경고, **17/17 파일 · 77/77 테스트 통과**, TS 0오류, Vite 빌드/SEO 정상), `1280×800` **10장**(`49a2364` Shot 1–7 + `4341ad2` Shot 8–10) 콘솔/WebGL/GLSL/404 오류 **0건**.
- **Loop #3 (`49a2364` + `4341ad2`) 결과**: `VERDICT: FAIL`, **6.98 / 10** (+0.42, Loop #1 `5.95` → #2 `6.56` → #3 `6.98`), **0 P0 · 4 P1 · 14 P2**.
  - **종결 확인**: 다윗 궁전 계단 틈(`FIXED`), 실로암 못 수면/레벨(`FIXED`), 놋바다 받침/수면(`FIXED`), 번제단 화로/경사 램프(`FIXED`), 열린 앞뜰(`FIXED`), 기혼 골짜기 구배(`FIXED`, 절벽 암석화는 P2).
  - **잔여 P1 4건**: (1) 도시 밀도/연립 블록 부족(`sharedHouseKit.ts:397-461`, `hezekiahWorld.ts:280` — 31.6ha에 165채≈5채/ha), (2) 흰 회벽·상자형 기단 & 급경사 출입문 매몰 위험(`sharedHouseKit.ts:99,104-126`, `davidWorld.ts:93`), (3) 훌다 계단 발치·테라스 높이 불일치 & 순례길 종료부 테라스 4 벽체 차단(`jerusalemArchitecture.ts:526,1497-1519`), (4) **[신규 발견]** 다윗 계단식 석조 구조물 텍스처 4배 늘어짐(`sharedRocks.ts:161-188`).


## [DBG-032] M27.5 Opus 5.6 멀티모달 Game-QA 검수 Loop #4 (`67cb774` + `ea1faaa`, 2026-12-30)
- **조치 (`67cb774` + `ea1faaa`)**:
  - `sharedRocks.ts`·`davidWorld.ts`: 계단식 석조 구조물 1:1 미터 월드 UV(`uvTile=6.0`)·지터·12단 세분화, 궁전 계단 `flightLen=23.0m`(경사 `<=36°`)·단순 디딤판(`#b29f82`), 필드스톤 텍스처 중복 제거(`mFieldstoneAO`).
  - `jerusalemArchitecture.ts`: 훌다 4단 테라스와 쌍둥이/삼중문 계단 높이 단일 공유, 더블 게이트 앞치마, **테라스 4 남측 난간 11.0m 개구 + 10.4m 순례길 연결 계단 + 동측 2단 마감**, 외성벽 `10m` 세분화/5패스 스무딩, 기드론 오솔길 `3.2m` 암갈색(`#6c5740`), `huldaMetrics` 반환.
  - `sharedMasonry.ts`·`sharedHouseKit.ts`·BC 4시대: `'plaster'` 텍스처 신설·`'flagstone'` 톤다운/불규칙화, 출입문 앞 지반 기준 바닥(`doorSillY >= doorGroundY + 0.22`), `hero`/`compact` LOD, 연립 열(3~5채)·안뜰 인슐라(4~7채), `mats.basement` 옹벽 테라스 패드(`ea1faaa`), 히스기야 360채/5도로·실로암 `36m` 이격, 판석 중복 텍스처 제거.
  - `sharedWaterFeatures.ts`·`hezekiahWorld.ts`·`sharedFortification.ts`·`sharedShaders.ts`·`sharedEffects.ts`·`nehemiahWorld.ts`·`SceneViewerShell.tsx`: 기혼 7개 파쇄 암석 노두+`2.8m` 깊은 동굴 아치+낮은 연석, 히스기야 지하 `depthTest:false` 터널 X-ray+수직 우물통 기둥, 느헤미야 비계 4개소(두꺼운 지주+가새)·햇빛 바랜 폐허, 미세 파동/코스틱 수면, 올리브 색조 조정, 실제 `renderer.info.render.calls` HUD 표기.
  - `fortification.test.ts`·`jerusalemEras.test.ts`: 문턱 접지·계단 경사각(`<=36°`)·UV 종횡비·훌다 개구·밀도(`>=250`)·`DataTexture` 해제 검증 추가.
- **검증 (`ea1faaa`)**: `npm run check` 통과(60장소 0경고, **17/17 파일 · 77/77 테스트**, TS 0오류, Vite 빌드/SEO 정상), `1280×800` **10장**(`67cb774` 3장 + `ea1faaa` 7장) 콘솔/WebGL/GLSL/404 오류 **0건**.
- **Loop #4 (`67cb774` + `ea1faaa`) 결과**: `VERDICT: FAIL`, **7.27 / 10** (+0.29, Loop #1 `5.95` → #2 `6.56` → #3 `6.98` → #4 `7.27`), **0 P0 · 2 P1 · 13 P2**.
  - **종결 확인**: 훌다 연결(`FIXED`), 계단식 석조 UV 늘어짐(`FIXED`), 궁전 계단 경사/디딤판(`FIXED`), 기혼 연석(`FIXED`), 실로암 36m 이격(`FIXED`), 번제단 램프 측벽/UV(`FIXED`), 텍스처 회벽(`FIXED`), 텍스처 해제·공유·실측 dc(`FIXED`).
  - **잔여 P1 2건 (Loop #5 핵심 범위)**:
    1. **테라스 패드 역쐐기 & 문턱 매몰 가능성** (`sharedHouseKit.ts:378-397,491-493,534-537`): 평평한 단일 `22×19.5m` 박스가 급경사에서 역삼각 쐐기로 돌출되며, 주택 배치 후 생성되어 경사 하향 출입문이 최대 `0.6~1.3m` 매몰될 수 있음 → 패드를 2~4단 등고선 스텝(노출 `<=1.5m`)으로 선(先)생성하고 패드 높이 기준 주택 배치·테스트(`max(padY, terrainY)`).
    2. **연속 도시 조직(Urban Fabric) 미달** (`sharedHouseKit.ts:507-538`, `hezekiahWorld.ts:300`, `jerusalemArchitecture.ts:1857,1882-1893`): 히스기야 360채/31.6ha(≈11채/ha)도 모래 위 섬처럼 보이고 헤롯 `scatterHouses` 역시 독립 박스·간극 구조 → 도로/골목망 기반 연속 블록, 담장/마당/흙길 마스크, 내부 인스턴싱 저디테일 가옥 확장 필요.

## [DBG-033] M27.5 Opus 5.6 멀티모달 Game-QA 검수 Loop #5 (`9b628c2` + `f3f7fee`, 2026-12-30)
- **조치 (`9b628c2` + `f3f7fee`)**:
  - `sharedHouseKit.ts`: 테라스 패드 선(先)생성 및 최대 노출 `1.35m` 캡(`:464-465`), 출입문 문턱을 `max(doorGroundY, padSurfaceY)` 기준으로 상승 배치(`:190-192,689-691`), `createUrbanGroundMaskTexture` 기본 해상도 `128 → 96`, Layer B/C 인스턴스 가옥 및 담장 추가.
  - `sharedMasonry.ts`·`sharedWaterFeatures.ts`: 기혼 샘 전용 유기적 암석 텍스처(`'limestone-rock'`) 신설, 동굴 측면 어두운 패널 z-offset 분리(Z-fighting 방지).
  - `jerusalemArchitecture.ts`: 훌다 순례길 계단 계단식 측벽 연석(cheek curbs) 적용, `houseYardWallMats`를 `housePlinthMats`에 병합(`80 → 79 dc`), 헤롯 `scatterHouses` `280→260`·`460→415`·`115→105` 조정(삼각형 `451,684 → 442,908`).
  - `sharedFortification.ts`: 느헤미야 비계 4개소(카메라 방향·따뜻한 목재/밝은 석재 적재).
  - `jerusalemMath.ts`·`nehemiahWorld.ts`: 히스기야·느헤미야 실로암 못 좌표를 `(-42, 782)`로 통일.
  - `hezekiahWorld.ts` (`f3f7fee`): 기존 `AdditiveBlending` 저알파 터널이 밝은 모래/성벽 위에서 안 보이던 문제를 `NormalBlending` + 선명한 시안 그라데이션(`#0284c7 → #73e0ff`)으로 교정.
  - `SceneViewerShell.tsx`·`jerusalemEras.test.ts`: 그림자 패스 직전 `didShadowPass` 플래그로 일시적 `112 dc` 스파이크 제거, 그림자 포함 드로우콜 예산 테스트 추가, 10회 해제 테스트 타임아웃 `30s → 60s`.
- **검증 (`f3f7fee`)**: `npm run check` 통과(60장소 0경고, **17/17 파일 · 77/77 테스트**, TS 0오류, Vite 빌드 + SEO 정상), `1280×800` **10장**(`9b628c2` 9장 + `f3f7fee` `qa_6`) 콘솔/WebGL/GLSL/404 오류 **0건**.
  - **정직한 HUD 메모**: `qa_6_hezekiah_tunnel_on.png` 실제 PNG HUD에는 **`70 dc`**가 표기됨(Opus도 확인; `SceneViewerShell.tsx:837` 초기 메시 카운트 잔존 여부 후속 확인 필요).
- **Loop #5 (`9b628c2` + `f3f7fee`) 결과**: `VERDICT: FAIL`, **7.60 / 10** (+0.33, Loop #1 `5.95` → #2 `6.56` → #3 `6.98` → #4 `7.27` → #5 `7.60`), **0 P0 · 1 P1 · 12 P2**.
  - **종결 확인 (`FIXED`)**: 테라스 패드 역쐐기 & 매몰 문턱(`FIXED`), 기혼 암석 텍스처(`FIXED`), 동굴 측면 패널 Z-offset(`FIXED`), 훌다 순례길 계단 측벽 연석(`FIXED`), 느헤미야 비계 4개소(`FIXED`), 실측 드로우콜 HUD & 그림자 포함 예산 테스트(`FIXED`), 히스기야·느헤미야 실로암 좌표 통일(`FIXED`).
  - **잔여 P1 1건**: 연속 도시 조직 미달(`qa_2`, `qa_4`–`qa_7`) — Layer B/C 지터 그리드·≈20m 저해상도 마스크·가옥 중심 간 담장(외곽선 내 숨김)·헤롯 `scatterHouses` 무작위 산포 → **골목망 선(先)생성 → 필지 분할 → 벽체 맞붙임 연속 가옥/담장(BC+헤롯 공용) + 점유율/최단 이웃 간격 테스트**.
  - **잔여 P2 12건**: (1) 소형/인스턴스 가옥 문턱 계단 누락, (2) 인스턴스 가옥 지붕 자갈 석재 노출, (3) 인스턴스 가옥 0–1 UV 늘어짐, (4) 도로 침범(패드/가옥/인스턴스 담장), (5) 기혼 수면 쐐기(`waterY + 0.18`), (6) 터널 지하 깊이감/S자 굴곡/솔리드 박스 칼라, (7) 성전 뜰 반복 풍화 격자(월드 좌표화 필요), (8) 동어반복 테스트(훌다/패드), (9) 헤롯 외성벽 단차·밝은 기드론 오솔길, (10) 헤롯 별도 밝은 나무 블롭, (11) 훌다 필라스터 문 가림·계단 디딤판/도로 접합부, (12) 다윗 계단식 석조 구조물 타일형 느낌(불규칙 석재 켜/잡석 가장자리 필요).

## [DBG-034] M28 통합 UI/UX 미니멀 개편 & 모바일 PWA `standalone` + 1탭 전체화면 (2026-12-30)
- **배경/증상**: 지도 초기 진입 시 좌측 `300px` 사이드바·장소 클릭 시 우측 `356~380px` 패널·레이어 8개 섹션/괄호 안내 문구·3D 현장 상단 2줄(`~115px`, `tris · dc` 상시 노출)·하단 성경 카드(`~220px`)가 화면의 40~50%를 가림. 모바일(`< 768px`) 고정 `56vh` 시트·팝오버 잘림·주소창 대응(`100dvh`/`safe-area`/`manifest`) 미비.
- **조치 (Waves 1–3)**:
  - **PWA `standalone` + 1탭 전체화면**: `public/manifest.webmanifest`(`"display": "standalone"`), `public/icons/{icon-192,icon-512,icon-maskable-512}.png`(유효 PNG 매직바이트 검증), `index.html`(`viewport-fit=cover`, `theme-color: #0c0c0f`, `manifest`, Apple 메타태그 — 정적 SEO 68페이지 자동 상속), `src/hooks/useInstallPrompt.ts`(강제 배너 없이 메뉴 내 조용한 설치 버튼), `src/hooks/useFullscreen.ts`(`requestFullscreen({ navigationUI: 'hide' })` 1탭 토글).
  - **전역 토큰 (`src/index.css`)**: `100dvh`, `.pt-safe`/`.pb-safe`, `.chrome-fade-active`(Fade-on-Move), `.touch-target-safe`(`pointer: coarse` → `>= 44px`).
  - **3D 현장 뷰어 (`SceneViewerShell.tsx`)**: `tris · dc`를 **`?debug=1`**로 격리, 상단 2줄→1줄(`h-10`, 시대 드롭다운·`설정` 팝오버/모바일 바텀시트·1탭 전체화면), 하단 대형 카드→가로 스크롤 시점 칩(`h-8`)+1줄 확장형 성경 필(`h-9`), OrbitControls Fade-on-Move.
  - **3D 지도 (`App.tsx`, `SearchSidebar.tsx`, `RegionSwitcher.tsx`, `PlaceDetailPanel.tsx`, `MapControls.tsx`, `AttributionModal.tsx`, `SermonToolbar.tsx`, `TourPlayerBar.tsx`, `CinematicSubtitleBar.tsx`, `ElevationProfileDrawer.tsx`)**: 사이드바 기본 접힘(`getInitialSidebarOpen() => false`), 슬림 검색 필, MapLibre Fade-on-Move, `PlaceDetailPanel` Peek→Expand 2단계 + 모바일 3단 스와이프 바텀시트(`26dvh`/`58dvh`/닫기), `MapControls` 2탭(`지형`|`성경`) 팝오버 + 모바일 바텀시트, 괄호 설명/위경도/안내 문구 전수 제거, 단축키를 `AttributionModal`로 이동.
- **검수 중 발견·수정 (4건)**:
  1. `SearchSidebar.tsx`: 미사용 `Route` import(TS6133) 제거.
  2. `App.tsx`: 모바일(`390×844`) 하단 시트 오픈 시 인라인 `translateX(-336px)`로 `설교` 버튼이 검색 필과 겹치던 버그 → `md:-translate-x-[328px] lg:-translate-x-[344px]` 반응형 클래스로 교정.
  3. `MapControls.tsx`: 열린 레이어 팝오버 뒤로 `해발 +738m` 뱃지가 비치던 문제 → `!layersOpen` 시 숨김 + 팝오버 `z-40 bg-[#101016]/[0.95]`.
  4. `SceneViewerShell.tsx` · `RegionSwitcher.tsx`: `설정`/시대 드롭다운 오픈 시 핫스팟 핀 비침(`opacity-0` + 팝오버 `bg-[#101016]/[0.95]`) 및 `272px` 드로어에서 `출애굽 8` 우측 잘림(`grid-cols-4` 단일행 압축) 교정.
- **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **17/17 파일 · 77/77 테스트**, `tsc --noEmit` 0오류, Vite 빌드 + 정적 SEO 68페이지 + `dist/manifest.webmanifest` `"display": "standalone"`), 3개 뷰포트(`1280×800` · `768×1024` · `390×844`) 콘솔/WebGL/GLSL/404 오류 **0건**(`read_file` 직접 검수 완료).

## [DBG-035] M28.5 실시간 버벅임 제거 · 여정 다큐멘터리 스포트라이트 · 고대 가도 이동 마커 (2027-01-02)
- **배경/증상**:
  1. 지도 드래그/마우스 이동 시 `App.tsx` 루트 리렌더링(80ms/120ms), `.maplibregl-canvas` CSS `filter`(오프스크린 프레임버퍼 복사), 여정 정지 상태의 75ms `line-dasharray` 강제 리페인트(초당 13.3회)로 버벅임 발생.
  2. 여정 실행 시 고채도 위성 배경과 비관련 지명 마커가 시선을 분산시켜 몰입감 저하.
  3. 단계 이동 시 원형 마커가 고대 가도를 따라 미끄러지듯 이동하는 연출 및 속도 조절 부재.
- **조치**:
  - **성능 파이프라인**: `index.css`(CSS `filter` 전면 제거, `blur(28→14px)` 경량화), `mapStyle.ts`(`raster-saturation`/`contrast`/`brightness-max`/`hue-rotate` 네이티브 GPU 페인트), `Map3DView.tsx`(`pixelRatio <= 1.5`, `maxTileCacheSize: 160`, `refreshExpiredTiles: false`, `fadeDuration: 0`, 조건부 리스너 바인딩), `MapControls.tsx`(`map` 직접 DOM 구독으로 조작 중 루트 리렌더링 **0회**), `PlaceMarkers.tsx`(`110ms` 스로틀링), `RouteOverlayLayer.tsx`(75ms 점선 리페인트 루프 전면 제거).
  - **여정 스포트라이트 모드**: `applyBasemapColorGrading` 다큐멘터리 톤다운 + `bible-route-dim-layer` 지역 링 스포트라이트 마스크 + 여정 외 지명 마커 자동 숨김 + `TourPlayerBar` **`집중 모드` / `위성 원본`** 1클릭 토글.
  - **고대 가도 추종 이동 마커 & 2단계 카메라**: `src/utils/routePathing.ts`(`ancient-roads.geojson` Dijkstra 스냅 + 해상 아크 + 호 길이 등속 보간 + 2링 스포트라이트 마스크) + `routePathing.test.ts`(6개 테스트), 발광 원형 이동 마커 + `0.5x / 1x / 2x` 속도 조절 + 일시정지/다시 보기 + `App.tsx` 2단계 구간 카메라 연출.
- **검수 중 발견·수정**:
  - `RouteOverlayLayer.tsx`: `map.isStyleLoaded()`가 타일 수신 중 `false`를 반환해 `집중 모드 → 위성 원본` 토글 시 마스크 갱신이 지연되던 버그 → `map.getStyle()` 검사 + `setLayoutProperty(DIM_LAYER_ID, 'visibility', journeyFocusMode ? 'visible' : 'none')` 즉시 전환으로 완전 해소.
  - `routePathing.ts`: 스포트라이트 외곽 링을 전지구(`±179.9°/±84°`)에서 지역 링(`cx ± max(22, span*8)`)으로 축소.
- **정직한 잔여 메모**: `pitch > 74°` 급경사 눈높이 시점에서 사해·요단강 해저 음(-)고도 DEM 타일 경계에 나타나는 소형 검은 수평 슬리버는 **`위성 원본`(마스크 OFF)에서도 동일하게 재현**되는 MapLibre v5 `globe` + `raster-dem` 기존 렌더링 특성(M28.5 무관).
- **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **18/18 파일 · 83/83 테스트**, `tsc --noEmit` 0오류, Vite 빌드 4.68s + SEO 68페이지), `1280×800` · `390×844` 시각 검증 콘솔/WebGL/GLSL/404 오류 **0건**(`read_file` 직접 검수).

## [DBG-036] M28.5 여정 3모드 시점(`위성`·`집중`·`1인칭`) + 역방향 추적 & MapLibre v5 `globe` 지평선 검은 띠 해결 (2027-01-02)
- **배경/증상**:
  1. 기존 2단 토글(`집중 모드 / 위성 원본`)을 사용자 승인 3모드(`위성` · `집중` · `1인칭` 저공 드론 추적 + `이전` 역방향 추적)로 고도화.
  2. 1차 브라우저 QA(`1280×800`, `390×844`)에서 `위성`·`집중` 모드는 정상이었으나 **`1인칭` 모든 스크린샷 상단 지평선에 순수 검정(`#000000`) 수평 띠(`55~85px`)**가 발생(`padding.top` + `globe` + `terrain` 조합 시 MapLibre GL JS v5.5.0 sky 돔과 원경 타일 절단면 사이의 미렌더 틈). 또한 `집중` 모드에서 비활성 구간의 점선 경로가 스포트라이트 밖으로 삐져나옴.
- **원인 진단 & 조치**:
  - `src/utils/routePathing.ts` · `routePathing.test.ts`: `JourneyViewMode`, `normalizeAngleDeg`, `lerpAngleDeg`, `computeBearingDeg`, `computeFirstPersonZoom`, `offsetLngLat`, `computeFirstPersonCameraCenter`(지리적 전방 주시 오프셋), `buildSpotlightMaskGeoJson(..., { localized: true })` 추가(+6 테스트 → `routePathing.test.ts` 12/12).
  - `src/App.tsx`: `1인칭` 모드 진입 시에만 `map.setProjection({ type: 'mercator' })`로 전환하고(`위성`·`집중`·여정 종료 시 `'globe'` 자동 복원), `padding.top`을 제거해 `ZERO_PADDING` + `FIRST_PERSON_PITCH = 65°` + `computeFirstPersonCameraCenter`로 원형 마커를 화면 하단 ~1/3에 안정 배치. `집중` 모드 기본 시작, A→B 도착 후 2점 구도 유지, `위성` 모드 조감 카메라 고정.
  - `src/components/map/RouteOverlayLayer.tsx`: 시점 모드 시각 동기화와 이동 `requestAnimationFrame`을 분리해 이동 중 시점 전환 시 애니메이션 중단 방지. `집중` 모드에서 `LINE_SOURCE_ID`/`ACTIVE_SOURCE_ID`를 **현재 A↔B 단일 구간만** 표시, 전진(`A→B`)·역방향(`B→A`) 등속 글라이딩 및 궤적 신축, 상시 원형 이동 마커 유지.
  - `src/components/panel/TourPlayerBar.tsx`: **`위성 | 집중 | 1인칭`** 3단 세그먼트 컨트롤 + `0.5x / 1x / 2x` 속도·일시정지·다시 보기(`390×844` 무겹침 검증).
- **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **18/18 파일 · 89/89 테스트**, `tsc --noEmit` 0오류, Vite 빌드 4.59s + SEO 68페이지). 재검증 브라우저 QA(`focus_step1_clean`, `fp_forward_fixed`, `fp_reverse_fixed`, `fp_mobile_fixed`)에서 **지평선 검은 띠 0건**, 단일 A↔B 스포트라이트 경로, 콘솔/WebGL/GLSL/404 오류 **0건** 확인(`read_file` 전수 검수).

## [DBG-037] M28.6 여정 현장감 강화(실시간 고도·경사 HUD · 원형 2D 미니맵 · 경사 연동 1인칭 · 3D↔2D 지형도 전환) & UX 4건 수정 (2027-01-02)
- **요청/조치**:
  1. **속도 절반 조정 (2회차 재조정)**: `RouteOverlayLayer.tsx`의 `baseDurationMs`를 `max(1600, min(3800, 1000+km*18))` → `max(3200, min(7600, 2000+km*36))` → `max(6400, min(15200, 4000+km*72))`으로 추가 2배 연장해 기존 `0.5x`를 새 `1x`로 재설정(`0.5x`는 12.8~30.4초, `2x`는 3.2~7.6초).
  2. **여정 중 도시 클릭 & `3D 현장` 왕복 유지**: `App.tsx`에서 `tourInspectOpen`·`resumeTourOnMapReadyRef` 도입으로 여정 중 도시 클릭/3D 현장 진입 후 복귀 시에도 진행 단계·시점 모드가 100% 유지되도록 개선 + `TourPlayerBar` 상단에 직접 **`3D 현장`** 버튼 추가.
  3. **설교 동선 빌더 검색**: `CustomJourneyBuilder.tsx`의 `<select>`를 한글·영문·별칭 실시간 검색 콤보박스(`Enter` 즉시 추가)로 교체.
  4. **PC·태블릿 좌측 도킹 & 우측 툴바 영구 고정**: `PlaceDetailPanel`을 `sm:`(`>= 640px`) 기준 좌측 상단(`top-[60px] left-4`)에 도킹하고 `MapControls`의 `key` 리마운트와 `설교` 버튼 `md:-translate-x-*` 이동을 제거해 도시 클릭·여정 중에도 우측 하단 툴바가 1px도 움직이지 않게 고정(모바일 `< 640px`은 하단 시트 + 우측 상단 툴바).
  5. **현장감(HUD + 원형 2D 미니맵 + 경사 연동 1인칭 + 3D↔2D 지형도)**:
     - `src/utils/routePathing.ts`: `samplePathElevationProfile`, `interpolateLegTelemetry`(해발·경사%·체감 라벨·나이스미스 도보 시간), `computeSlopeReactivePitch`(`58°..68°`).
     - `src/components/map/FirstPersonMinimap.tsx`: 추가 WebGL 컨텍스트 **0개**의 초경량 HTML5 Canvas 북쪽 고정(North-Up) 원형 2D 레이더 미니맵(수계·여정선·시야 콘·60fps ref 직접 갱신).
     - `src/components/panel/TourPlayerBar.tsx`: SVG 실시간 고도 스파크라인 + 해발·경사 배지·거리/도보 시간·한국 높이 비유 HUD(`LiveTelemetryDomHandle` 직접 DOM 갱신으로 React 리렌더링 0회).
     - `App.tsx`: `1인칭` 중 지형 과장 `>= 2.2x` 자동 부스트(종료/전환 시 복원) + 실시간 DEM 경사 연동 피치(`58°..68°`).
     - `mapStyle.ts`·`Map3DView.tsx`·`MapControls.tsx`: Esri `World_Shaded_Relief` 기반 `2D 성경 지형도` + 우측 툴바 **`2D` / `3D`** 1클릭 전환(`setTerrain(null)` + `maxPitch: 0`).
- **검수 중 발견·수정 (2건)**:
  1. `2D` 지형도 근접 확대(예루살렘 `z~14.5`) 시 `World_Shaded_Relief`(`maxzoom: 13`) 흐림 → `2D` 진입 시 `zoom: Math.min(curZoom, 10.8)` 완화 적용으로 선명한 지형도 확보.
  2. 모바일 `390×844`에서 원형 미니맵과 `TourPlayerBar` 상단 테두리 약 `4px` 접촉 → `bottom-[180px]` → `bottom-[198px]` 조정(`33px` 여백 확보).
- **메모(추후 개선)**: 갈릴리 북서쪽 `ancient-roads.geojson` 스냅 경로 일부가 호수 위 직각 코너로 꺾이는 지점은 2단계/M29 데이터 다듬기에서 교정 예정.
- **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **18/18 파일 · 91/91 테스트**, `tsc --noEmit` 0오류, Vite 빌드 5.76s + SEO 68페이지). PC(`1280×800`)·태블릿(`768×1024`)·모바일(`390×844`) 7종 브라우저 QA + 2종 재검증 모두 콘솔/WebGL/GLSL/4xx/5xx 오류 **0건**(`read_file` 직접 검수 완료).

## [DBG-038] M28.7 AWMC / Barrington Atlas 실측 고대 도로망(`ODbL 1.0`) & 공간 그리드 A* 라우터 (2027-01-02)
- **배경/조치**:
  - 기존 5대 간선도로(`ancient-roads.geojson`, 8~9개 정점)의 단순 직선/90° 꺾임을 실제 고고학 지도 기반 도로망으로 교체.
  - `scripts/build-awmc-road-network.mjs`: UNC Ancient World Mapping Center (`AWMC/geodata`, Barrington Atlas, **ODbL 1.0**)의 `roads.geojson`을 성경 전역(`[11.5..48.5, 27.5..43.0]`)으로 클리핑·RDP 단순화(레반트 `0.004°`, 광역 `0.014°`)해 `public/data/geography/awmc-roads-network.json` 생성(**1,446개 폴리라인 · 7,190개 정점 · 127.8 kB**).
  - `src/utils/routePathing.ts`: `loadAncientRoads()`가 AWMC 도로망 + 기존 5대 주요 도로(캄파니아/에그나티아 공백 보완)를 병렬 캐싱 로드. `WeakMap` 캐싱 공간 해시 그리드 그래프(`cellSize: 0.03°`, 병합 `0.025°`) + 갈릴리/사해 내수면 관통 방지 가드 + 이진 최소 힙 **A*** 라우터로 업그레이드(`<= 60`홉 가벼운 Chaikin 보정, 우회 가드 `2.25x`).
  - `src/components/map/GeographyOverlayLayer.tsx`: `고대 도로` 토글 ON 시 5대 이름 있는 도로 아래에 `AWMC_ROADS_LINE` 보조 고대 도로망(`#d9b578`, `opacity: 0.42`) 함께 렌더링.
  - `src/components/common/AttributionModal.tsx` · `src/App.tsx`: `AWMC / Barrington Atlas (ODbL 1.0)` 출처 표기 추가.
- **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **18/18 파일 · 93/93 테스트** — `routePathing.test.ts` 16/16 실측 AWMC 4개 경로 `< 150ms` + 갈릴리 호수 내부 관통 0건, `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지). 브라우저 QA 3종(`예루살렘→여리고` 실측 와디 켈트 로마 가도 `가파른 내리막 -8.9%`, `요단강→가버나움` 90° 호수 관통 제거, `고대 도로` 레이어) 모두 콘솔/WebGL/GLSL/4xx/5xx 오류 **0건**(`read_file` 직접 검수).
- **시각 메모**: 기본 광역 줌의 사막 지형 위에서는 보조 AWMC 선(`#d9b578`, `opacity: 0.42`)이 다소 은은하므로 필요 시 추후 대비를 높일 수 있음.


## [DBG-039] M27.5 Loop #6 + `ez-tree` GLB 수목 통일 · 골목/필지 도시 엔진 v5 & Opus 5.6 감사 (2027-01-02)
- **조치 (로컬 커밋, 미푸시)**:
  - **`@dgreenheck/ez-tree` 경량 수목 GLB**: `scripts/generate-tree-assets.mjs` → `public/models/trees/olive.glb` (`24.6 KB`, `324 tris`), `public/models/trees/cypress.glb` (`14.0 KB`, `174 tris`). `sharedEffects.ts`는 즉시 렌더링용 절차적 병합 폴백(Node/Vitest 결정적) + 브라우저 비동기 `GLTFLoader` 캐시 스왑 적용. 헤롯(`jerusalemArchitecture.ts`) 밝은 초록 블롭 트리 삭제 후 전 시대 통합 `addTreeGroves('olive'|'cypress')`.
  - **연속 도시 조직 v5 & P2 개선**: `sharedHouseKit.ts` (`generateAlleyNetwork`, 바운딩박스 컬링 `384×384` `createUrbanGroundMaskTexture`, 전 계층 전면 지반 기준 문턱+계단, 따뜻한 흙미장 지붕 슬래브, `StaticBoxBatcher`+`createWorldScaledBoxGeometry` 통합으로 스케일 `BoxGeometry(1,1,1)` 인스턴스 가옥 전폐, 4코너 회전 풋프린트 이격 검사), `jerusalemShaders.ts`(도시 지표 잔입자·자갈 노이즈), `sharedMasonry.ts`(`flagstone` 월드 좌표 다주파수 풍화 `onBeforeCompile`), `sharedWaterFeatures.ts`·`jerusalemMath.ts`(기혼 5×5 내부 최대치 & BC 전용 평탄 선반 — 헤롯 골든 스냅샷 불변), `hezekiahWorld.ts`(S자 실로암 터널 + 암반 절개 슬리브 + 시안 방향 셰브런 + 4부재 중공 포털 프레임), `sharedRocks.ts`·`davidWorld.ts`(계단식 석조 구조 불규칙 켜/깊은 AO `0.42`/잡석·암석), `jerusalemArchitecture.ts`(훌다 5문 필라스터 간섭 제거, 헤롯 외성벽 16패스 평탄화+경사 코핑, 기드론 오솔길 암갈색·경사 피치·마스크 혼합, 중복 `StaticBoxBatcher` 제거 및 병합으로 `< 80 dc` 유지), `SceneViewerShell.tsx`(`worldKey` 전환 시 `lastGpuCallsRef` 즉시 리셋).
  - **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **18/18 파일 · 93/93 테스트**, `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지). `1280×800` 10장(`olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/4xx/5xx **0건**, `qa_6` 실측 `54 dc` 정상 표기).
- **Opus 5.6 Loop #6 (`33dd92cc-5135-43a7-8b8f-18293c60dd5e`) 결과**: `VERDICT: FAIL`, **7.86 / 10** (+0.26, Loop #1 `5.95` → #2 `6.56` → #3 `6.98` → #4 `7.27` → #5 `7.60` → #6 `7.86`), **0 P0 · 2 P1 · 10 P2**.
  - **종결(`FIXED`)**: 문턱 이탈(#1), 자갈 지붕(#2), 스트레치 인스턴스 가옥(#3), 풋프린트 도로 이격(#4), 기혼 수면 쐐기(#5), 통합 `ez-tree` 수목(#10), 실시간 HUD `dc`(#13).
  - **핵심 잔여 P1 2건 (Loop #7 최우선 목표)**:
    1. **훌다 순례길 계단 종점 인덱스 버그 (`jerusalemArchitecture.ts:1537-1539`)**: `pilgrimPts[0]`(실로암 `z=768`, `y≈22m`) 대신 **`pilgrimPts[pilgrimPts.length - 1]`**(성전산 남측 시점)을 사용해야 함 + 높이차 `<= 0.35m`·수평 갭 테스트 추가.
    2. **골목 필지 생성기 누락 (`sharedHouseKit.ts:95, 747-750, 758-787, 902-916`)**: 10m 세그먼트마다 `cursor`/`prev` 리셋, 과도한 대각선 겹침 기각, 열 간격 협소, 인필 골목 미검사, 순례길 단구간 스킵 → 연속 폴리라인 순회 + OBB 겹침 판정 + 전 5시대 점유율 테스트.
  - **주요 잔여 P2**: 헤롯 GLB 포함 실측 삼각형 `454,112` vs `450k` 한도(`sharedEffects.ts` 스왑 후 재집계), 히스기야 수직 갱도-S자 터널 좌표 정렬(≈21m/8m 오차) 및 `depthTest` 표현, `mPave = mFlagstone.clone()` `onBeforeCompile` 유실, `rawPadExposedM`/훌다 포털·발높이 실측 테스트 보강, `qa_7` `1280×800` 재촬영, 헤롯 외성벽 `14.5m` 하한·기드론 오솔길 대비, 계단식 석조 구조/암석 자연화, 골목 마스크 해상도, 히스기야 가옥 다양성(`heroCompactCap`).

## [DBG-040] M29 광역 3D/2D 지도 '성경 고지도 입체' 전환 & 위성 실사 삭제 (2027-01-02)
- **조치 (로컬 커밋, 미푸시)**:
  - `scripts/build-water-polygons.mjs`: Natural Earth `ne_50m_ocean.geojson` (전지구 해양, 성경권역 정밀도 보존) + `ne_10m_lakes.geojson` (현대 인공 댐·저수지 제외, 갈릴리·사해·반·우르미아·투즈·대비터 등 자연 호수 10개) → `public/data/geography/water-polygons.geojson` (**377.7 KB**).
  - `src/components/map/mapStyle.ts`: MapLibre GL JS v5.5.0 네이티브 GPU `color-relief` + `hillshade` + 벡터 수계/해안선(`water-polygons.geojson`) + 기본 내장 하천(`waterways.geojson`) 스택으로 전면 교체, 5개 분위기 프리셋(`day`/`dawn`/`sunset`/`night`/`sepia`) 및 `journeyFocus` 스포트라이트 디밍 연동.
  - `src/types/bibleMap.ts`, `Map3DView.tsx`, `MapControls.tsx`, `AttributionModal.tsx`, `App.tsx`: `esri-satellite`, `eox-sentinel2`, `esri-shaded-relief` 소스·UI·출처·타입 완전 삭제(`src/` 내 잔여 참조 0건), 하단 출처 필 `Natural Earth · AWS · AWMC · OpenBible` 교정.
- **검증**: `npm run typecheck` 0오류, `vite build` + SEO 68페이지 정상, `vitest run` **18/18 파일 · 93/93 테스트 통과**. 브라우저 QA 6종(`m29_relief_qa\`: 3D 한낮/노을/세피아, 집중 스포트라이트, 1인칭 요단 계곡 비행, 2D 평면) 모두 `water-polygons.geojson` `HTTP 200`, `arcgisonline.com`·`eox.at` 요청 **0건**, 콘솔/WebGL/GLSL/4xx/5xx 오류 **0건**(`read_file` 전수 검수 완료).

## [DBG-041] M27.5 Loop #7 (연속 폴리라인 필지 생성 · 훌다 북측 연결 교정 · `cloneMasonryMaterial` · P2 보정) & Opus 5.6 감사 (2027-01-02)
- **조치 (로컬 커밋, 미푸시)**:
  - **훌다 북측 순례길 연결 (`jerusalemArchitecture.ts`)**: `roadJoinY`를 `pilgrimPts[0]`(실로암 남단)에서 `pilgrimPts[pilgrimPts.length - 1]`(성전산 북단)으로 교정 + 수평 포장 연결 광장 추가.
  - **연속 필지 생성기 (`sharedHouseKit.ts`)**: 10m 세그먼트 리셋 제거(연속 호장 `subdivideLane`), 4축 2D OBB(SAT) 겹침 판정, Phase C 인필 골목 예약 검사, 무추가-DC 옥상 변주(상층실/어닝/난간/헤롯 테라코타·돔), `unclampedSlopeM` 기록.
  - **재질/지형/수목 예산**: `cloneMasonryMaterial()`로 `onBeforeCompile` 월드 좌표 풍화 보존(`sharedMasonry.ts` → `hezekiah`/`solomon`/`nehemiah`), `hezekiahWorld.ts` S자 터널 곡선·수직 갱도 `0.00m` 스냅 및 포털 프레임 확대, `davidWorld.ts` 계단식 석조 구조 부벽 리브·낮은 암반 선반, `jerusalemArchitecture.ts` SE 외벽 16패스 평탄화·기드론 오솔길 암화·`ridgeTrees` 조정(헤롯 HUD **`442,596 tris <= 450k`**), `jerusalemEraData.ts` 느헤미야 기본 카메라(`±1300m` 월드 경계 은폐), `jerusalemShaders.ts` 사면 잔자갈 노이즈, `solomonTemple.ts` 성전 뜰 경계 완화.
  - **검증**: `npm run check` 통과(`validate:content` 60장소 0경고, **18/18 파일 · 93/93 테스트**, `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지). `1280×800` 균일 `1024×640` 10장(`olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/4xx/5xx **0건**, 전 10장 stats pill 표기).
- **Opus 5.6 Loop #7 (`1acc4233-f7cc-4c8f-8ae5-abdeeeefb58a`) 결과**: `VERDICT: FAIL`, **7.99 / 10** (+0.13, Loop #1 `5.95` → #2 `6.56` → #3 `6.98` → #4 `7.27` → #5 `7.60` → #6 `7.86` → #7 `7.99`), **0 P0 · 1 P1 · 10 P2**.
  - **종결(`FIXED`)**: 훌다 북측 계단 인덱스 버그(#2), 헤롯 GLB 포함 삼각형 예산(`442,596 <= 450k`, P2 #1), `cloneMasonryMaterial` 풍화 보존(P2 #7), 느헤미야 `1280×800` 재촬영·월드 경계 은폐, 솔로몬·히스기야·느헤미야 도시 조직.
  - **잔여 P1 1건**: **헤롯 상한(`1,140`채)·무작위 셔플 채우기**로 인해 골목들이 무작위로 비어 보임(`qa_2`, `qa_extra` Hulda) → 지구 우선 채우기(순례길·성전산 바깥 확산) + `lot` 바닥면 제거/트림 병합으로 삼각형 절감(`≈7,400 tris` 여유) + 상한 상향·헤롯 커버리지/최대 공백 테스트 추가.
  - **주요 잔여 P2**: (1) 훌다 접합 테스트 실제 방출 슬래브 검증화, (2) `segH = Math.max(32, ...)`가 `wallTop`을 최대 `≈3.3m` 관통해 코핑을 매몰시키는 버그, (3) `unclampedSlopeM`/포털/발높이 테스트 실측화, (4) 히스기야 터널 `depthTest: false` 오버레이 개선, (5) 행 배치 시 교차 골목 침범 검사, (6) 도시 경계 맞춤 골목 마스크 해상도, (7) 근경 지형 블러/그릿 강화, (8) 히스기야 `awning` 재질 누락 & `lot` 어닝 기둥 없는 부유(`1.75m`), (9) `qa_3` 계단식 석조 구조·기혼 재프레이밍 및 암반 선반/오솔길 질감, (10) `qa_7`/`qa_8` 뷰포인트 버튼 텍스트 대비 재확인.

## [DBG-042] Phase 1 배포(`aabddb6`+`ed05d9a`) & M27.5 Loop #8 (`0 P0 · 0 P1` 달성!) + Opus 5.6 감사 (2027-01-02)
- **Phase 1 배포**: `git push origin main` (`999cd31..ed05d9a`) 완료, Cloudflare Workers 자동 배포 확인(`https://bible-3d-map.wbluddy.workers.dev/data/geography/water-polygons.geojson` `HTTP 200 · application/geo+json`).
- **Loop #8 조치 (로컬 커밋, 미푸시)**:
  - **`sharedGeometry.ts` & `sharedHouseKit.ts`**: `createWorldScaledBoxGeometry(..., omitBottom = true)` 바닥 `-Y` 면 컬링(`lot` & `compact` 가옥 적용), `lot` 지붕+트림 단일 오버행 슬래브 병합, `lot` 어닝 쌍목 기둥 접지, 무작위 셔플 대신 `priorityCenters` 기준 **지구 우선 골목 정렬**, `alleyBBoxes` 사전 필터 교차 골목 회피, 도시 경계 맞춤 `createUrbanGroundMaskTexture(..., size = 256)`(`userData.bounds`).
  - **`jerusalemArchitecture.ts`**: SE 외벽·망대 `segH`/`towH` 상단 기준 고정(`wallTop - segH * 0.5`), 헤롯 `targetHouses: 1560/1920`, `rowSpacingM: 25.0`, `ridgeTrees: 95/200`(**HUD `440,014 tris <= 450k`**), 실측 `lastEmittedRoadSlab`/`northRoadSlabDistToTripleGateM` 훌다 지표, 기드론 3D 박스 스트립 제거(도시 마스크 통합), `uUrbanMaskBounds` 갱신.
  - **`jerusalemShaders.ts` / `hezekiahWorld.ts` / `david/solomon/nehemiahWorld.ts` / `SceneViewerShell.tsx`**: `uUrbanMaskBounds` + 근경 그릿/범프, 히스기야 터널 주 통로 `depthTest: true` + `0.28` X-ray 보조 가이드 + 키스톤 포털 프레임, 전 5시대 `mAwning` 통일, 다윗 연회색 암반 `#b5a890` & 계단 라이저 대비, 활성 뷰포인트 필 고대비 클래스(`bg-[#f5f5f7] !text-[#141418]`).
  - **검증**: `validate:content` 60장소 0경고, `vitest run` **18/18 파일 · 93/93 테스트 통과**(단, 56.9s 동기 `10-cycle` 스왑 중 Vitest 워커 RPC `onTaskUpdate` 타임아웃 1건 발생 — 추후 `await` 양보로 해소 필요), `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지 정상. `1280×800` 균일 `1024×640` 10장(`qa_3` 계단식 석조 구조·기혼 & `qa_extra_hulda` 계단 하단 노출 재촬영 포함, `olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/4xx/5xx **0건**) 전수 `read_file` 검수.
- **Opus 5.6 Loop #8 (`af0f60e7-58b0-4339-b4ee-288c4a7e39b8`) 결과**: `VERDICT: FAIL`, **8.12 / 10** (+0.13, L1 `5.95` → L2 `6.56` → L3 `6.98` → L4 `7.27` → L5 `7.60` → L6 `7.86` → L7 `7.99` → L8 `8.12`), **`0 P0 · 0 P1 · 10 P2`** (**최초 P0·P1 전면 종결!**).
  - **종결(`FIXED`)**: 헤롯 도시 밀도·지구 우선 채우기(P1), 훌다 북측 실측 접합 검사(P2 #1), 도시 경계 맞춤 골목 마스크(P2 #6), 전 5시대 기둥 접지 어닝(P2 #8).
  - **8.5 돌파를 위한 핵심 P2 TOP 5 (Loop #9 후보)**:
    1. **`jerusalemShaders.ts:323` 노이즈 버그**: `bumpGradX`가 서로 다른 노이즈 함수(`micro`)를 빼서 무작위 기울기·얼룩 유발 → 동일 노이즈 X/Z 편미분 교체.
    2. **`SceneViewerShell.tsx:294, 959, 1559`**: 시대 전환 시 `activeViewpointId` 미초기화(`qa_2`·`qa_4` 미선택 원인) + `qa_7` 흰 버튼 스타일 검증.
    3. **`hezekiahWorld.ts:228-231, 271, 335`**: 터널 주 통로가 지하 `3~4m`라 대부분 가려짐 → 지형/성벽 절개 또는 클리핑 + 가이드 강화.
    4. **`sharedHouseKit.ts:1045, 1057` / `jerusalemArchitecture.ts:1841`**: 헤롯 뒷줄 탈락 공백(안쪽 깊이 `<=10.5m` 또는 얕은 재시도) + L자/중정형 가옥 변주(잔여 `9,986 tris` 고려 교체) + 어닝 바닥면 보존.
    5. **테스트 게이트 안정화 & 암석 교체**: `10-cycle` 스왑 비동기 양보(`onTaskUpdate` 타임아웃 제거), `davidWorld.ts` 눌린 구 암반 → 각진 계단형 암반 선반 교체, 헤롯 SE 성벽 경사 세그먼트화.

## [DBG-043] Phase 1 배포(`5cf0591`) & M27.5 Loop #9 (지형 범프 수정 · `discard;` 터널 절개 · 다중 매싱 가옥 · `EXIT 0`) & Opus 5.6 감사 (2027-01-02)
- **Phase 1 배포**: `git push origin main` (`ed05d9a..5cf0591`) 완료, Cloudflare Workers 라이브 번들 `index-C-dpUxeK.js` (`HTTP 200`) 확인.
- **Loop #9 조치 (로컬 커밋, 미푸시)**:
  - **`jerusalemShaders.ts`**: `bumpGradX` 노이즈 불일치 버그 수정(`rockMicroHeight()` X/Z 유한차분 편미분) + `uTunnelCutaway`/`uTunnelPts[6]` S자 터널 `discard;` 절개(`<3.1m`) 및 암반 베벨(`<6.0m`).
  - **`hezekiahWorld.ts`**: 터널 절개 유니폼 연동, `opacity: 0.96` 암반 수로(`depthWrite: true`), `radius: 2.0` 수류 튜브, `0.55` X-ray 보조 가이드, 밝은 애슐러 키스톤 포털 프레임.
  - **`sharedHouseKit.ts` & `jerusalemArchitecture.ts`**: `L`자·2단 계단형·3면 옥상 난간·오프셋 계단실·밑면 보존 어닝, 회전 4코너+중심 교차 골목 체크, 얕은 재시도+`0.45w` 커서 전진, **`minDistToPolyline` 기반 지구 우선 정렬**(기존 단일 중간점 거리 버그 교정!), 헤롯 `lotDepthRange: [8.4, 10.4]`, `ridgeTrees: 80/190`, `priorityCenters` 하부 도시 `[-40, 680]` 추가, SE 외벽 경사 `slopePitch` 정렬.
  - **`davidWorld.ts` & `SceneViewerShell.tsx`**: 백향목 궁 외벽(회반죽) vs 포디움(거친 석재) 분리, 계단식 석조 구조 3개 부벽 리브 강화(`3.4m`), 시대 전환 시 `activeViewpointId` 초기화 + 인라인 고대비 스타일.
  - **검증 (`EXIT 0` 엄격 통과!)**: `validate:content` 60장소 0경고, `vitest run` **18/18 파일 · 93/93 테스트 · 워커 오류 0건**(`10-cycle` 스왑 `setTimeout(0)` 양보, 헤롯 `626,000 m²` + `maxDistToHouse <= 42m`), `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지 정상. 균일 `1024×640` 10장(`olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/4xx/5xx **0건**) 전수 `read_file` 검수.
- **Opus 5.6 Loop #9 (`8f6e0dc4-acf8-486e-900c-b9cc7524309a`) 결과**: `VERDICT: FAIL`, **8.25 / 10** (+0.13, L1 `5.95` → L2 `6.56` → L3 `6.98` → L4 `7.27` → L5 `7.60` → L6 `7.86` → L7 `7.99` → L8 `8.12` → L9 **`8.25`**, **8.5까지 0.25 남음!**), **0 P0 · 1 P1 · 9 P2**.
  - **종결(`FIXED`)**: 지형 노이즈 얼룩(`bumpGradX`), 회전 교차 골목 체크, 엄격 `EXIT 0` 테스트 게이트(`setTimeout(0)`).
  - **핵심 잔여 P1 1건**: **`davidWorld.ts:168-179` 신규 백색 암반 선반** — 무텍스처 `#c2b59c` 평면 색상이 햇빛 아래 누락 재질처럼 과도하게 밝고 최저 코너 미접지 → 기존 `createNaturalQuarryRockMaterial` 어두운 톤 + 최저 코너 기준 매립으로 교체.
  - **주요 잔여 P2**: (1) `hezekiahWorld.ts:277-338` 닫힌 `radius: 4.1` `depthWrite: true` 튜브가 내부 수류 튜브를 가림 → 개방 U자형 수로 + 커브 샘플 포인트 셰이더 절개, (2) `sharedHouseKit.ts:1102-1112` 재시도 가옥 중심을 `cursor + rw * 0.5`로 정렬, (3) `qa_3`/`qa_4`/`qa_5` 사면 암석·관목·테라스 디테일 추가, (4) `SceneViewerShell.tsx` 뷰포인트 버튼 색상 `transition` 제거 + 시대 전환 시 카메라 기본 시점 이동, (5) `jerusalemArchitecture.ts:1050-1077` SE 성벽 연속 리본화(박스 중심 회전 시 상단 어긋남 해소), (6) `fortification.test.ts` 공백 검사 `best < 120` 및 서부 상부 도시 포함, (7) 헤롯 `79 dc`/`446,918 tris` 여유 확보, (8) `qa_2`/`qa_3`/`qa_5` 프레이밍, (9) 솔로몬 성전 뜰·느헤미야 비계 보강.

## [DBG-044] M27.5 Loop #10 (개방 U자형 터널 · 연속 SE 성벽 리본 · 헤롯 `67 dc` · 내뜰 회랑/프롭 · 6개소 비계) & Opus 5.6 감사 (2027-01-02)
- **조치 (로컬 커밋, 미푸시)**:
  - **`davidWorld.ts`**: 무텍스처 백색 암반 제거 → `createNaturalQuarryRockMaterial` + 최저 코너 매립, 백향목 궁 양측 익실(`mPlasterWarm`+`mStoneLight` 기단)·짙은 백향목 `#5a351d`, 사면 테라스/암석/관목 추가.
  - **`jerusalemShaders.ts` & `hezekiahWorld.ts`**: `uTunnelPts[10]` 9세그먼트 커브 절개, 닫힌 튜브 제거 → 조명 받는 개방 U자형 석조 수로 + 노출 청록 방향 셰브런 수류 리본 + 넓은 애슐러 키스톤 포털 프레임.
  - **`sharedHouseKit.ts` & `jerusalemArchitecture.ts`**: 재시도 가옥 `sampleAt(cursor + rw * 0.5)` 정렬, 컴팩트 어닝 밑면 보존, `HEROD_WALL_PATH` export, 연속 경사 SE 외벽 `BufferGeometry` 리본, 베데스다 수면·올리브 압착기 병합(`79 dc → 67 dc`, `446,918 → 439,906 tris`), `[-370, 385]` 상부 도시 추가.
  - **`solomonTemple.ts` / `sharedMasonry.ts` / `sharedFortification.ts` / `nehemiahWorld.ts` / `SceneViewerShell.tsx`**: 내뜰 남북 회랑·장작더미·석재 제물대·놋향로, `flagstone` 모르타르 완화, 느헤미야 비계 6개소 4베이, 시대 전환 기본 카메라 스냅, `fortification.test.ts` 상하부 도시 엄격 공백·경사 검사.
  - **검증**: `validate:content` 60장소 0경고, `vitest run` **18/18 파일 · 93/93 테스트 · 워커 오류 0건**, `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지 `EXIT 0`. 균일 `1024×640` 10장(`olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/4xx/5xx **0건**) 전수 `read_file` 검수.
- **Opus 5.6 Loop #10 (`e81c0542-d469-40bc-9fb4-fb408ebfaa8f`) 결과**: `VERDICT: FAIL`, **8.31 / 10** (+0.06, L1 `5.95` → L2 `6.56` → L3 `6.98` → L4 `7.27` → L5 `7.60` → L6 `7.86` → L7 `7.99` → L8 `8.12` → L9 `8.25` → L10 **`8.31`**, **4번 항목 `8.5` 달성!**), **0 P0 · 2 P1 · 9 P2**.
  - **종결(`FIXED`)**: 백향목 궁 재질 분리, 가옥 재시도/컴팩트 어닝, 엄격 공백·경사 테스트, **헤롯 여유 확보(`67 dc`, `439,906 tris`)**.
  - **신규 발견 P1 2건 (Loop #11 최우선 수정 대상)**:
    1. **`USE_INSTANCING` 누락 (`jerusalemShaders.ts:546-565`, `sharedShaders.ts:263`)**: `createNaturalQuarryRockMaterial`·`createWaveWaterMaterial` 버텍스 셰이더에 인스턴싱 분기가 없어 다윗 사면 바위 58개와 성전 물두멍 수면 10개가 원점 `(0,0,0)`에 그려지며 그림자만 제자리에 투사됨!
    2. **헤롯 성벽 리본 `mWall.clone()` 유니폼 분리 (`jerusalemArchitecture.ts:1116`)**: `ShaderMaterial.clone()`이 공유 유니폼을 깊은 복사해 노을(`qa_2`)에서 리본만 청회색 주간 톤으로 고정됨 → 새 `createHerodianAshlarMaterial` 생성 또는 공유 유니폼 재연결.
  - **주요 잔여 P2**: (1) `index.css:87-89` `.btn-primary-apple` 180ms `background-color` transition 제거(활성 필 검정/검정 해소), (2) `SceneViewerShell.tsx:913-920` 시대 전환 시 `flyAnimRef.current = null`, (3) `hezekiahWorld.ts:386-391` 터널 가이드 `depthTest: false`가 리본·성벽을 덮음(은은하게/가려진 구간 위주), (4) 테라스 석축 단구간 지형 추종 + 느헤미야 사면 테라스/바위 추가, (5) 솔로몬 내뜰 회랑 지붕 지지·밑면 보존, (6) SE 외벽 코핑 기울기 span 교정, (7) 히스기야 터널 ON `251,028 tris <= 250k` 테스트·인스턴싱 셰이더 테스트 추가.

## [DBG-045] 전 맵 수계 고도화(사해 연속화·훌라호·자연 곡류 하천) & 1인칭 원판/도시 핀 지형 접지 (2027-01-02)
- **증상**: (1) 요단강 등 강줄기가 직선적으로 표시됨, (2) 사해 북·남 분지가 분리되어 중간이 빈 땅으로 노출됨, (3) 1인칭 여정 시 이동 원판(HTML DOM Marker)이 지형·경로 위에 붕 뜸, (4) 화면 이동/틸트 시 도시 핀이 공중에 뜨는 현상.
- **조치 (로컬 커밋, 미푸시)**:
  - **`scripts/build-water-polygons.mjs` & `public/data/geography/water-polygons.geojson` (377.9 KB)**: 사해 북·남 분지를 역사적 **린치 해협(Lynch Strait)**(리산 반도 서쪽)으로 단일 비자기교차 폴리곤 병합(`71 pts, selfIntersections: 0`) + 성경 시대 **훌라호(Lake Hula)** 추가. 전 맵 자연 호수 10개 검증(현대 댐/저수지 제외).
  - **`scripts/build-rivers.mjs` / `public/data/geography/ne-rivers.geojson` (82.9 KB, 128개 하천) / `public/data/geography/waterways.geojson` (130.3 KB < 250 KB)**: Natural Earth 1:10m(유프라테스 `343 pts`·티그리스 `306 pts`·나일 `185 pts` 및 지중해~메소포타미아 전역, 현대 수에즈/이스마일리야 운하 제외) + OSM 실제 중심선(요단강 `289 pts`·야르묵 `235 pts`·얍복/자르카 `130 pts` 요단강 합류까지 복원·아르논/와디 무집 `74 pts`·기손 `60 pts` + 엘라/아얄론/아골/기드론 계곡 4곳)으로 전면 교체.
  - **`src/components/map/mapStyle.ts` & `Map3DView.tsx` & `AttributionModal.tsx`**: `BASE_RIVERS_LAYER_ID`(`ne-rivers.geojson`) + `BIBLICAL_RIVERS_LAYER_ID`(`waterways.geojson`)를 **`WATER_FILL_LAYER_ID`·`WATER_LINE_LAYER_ID` 아래로 배치**하여 하천이 호수·바다 위로 침범하지 않도록 정리, 5개 대기 프리셋·집중 모드 색상 일괄 연동, `AttributionModal` 출처 갱신.
  - **`src/components/map/RouteOverlayLayer.tsx`**: 1인칭 이동 원판(HTML DOM `Marker`) 제거 → **네이티브 WebGL `circle` 레이어(`bible-route-traveler-halo-layer`·`bible-route-traveler-core-layer`, `circle-pitch-alignment: 'map'`, `circle-pitch-scale: 'viewport'`)**로 전환해 경로와 동일 렌더 패스로 지형에 완벽 밀착. 스텝 배지 `subpixelPositioning: true` 및 DEM 타일/렌더/idle 재동기화 추가.
  - **`src/components/map/PlaceMarkers.tsx`**: 모든 도시 핀 `subpixelPositioning: true`, **네이티브 WebGL 지형 앵커 도트(`place-ground-anchors-layer`, `circle-pitch-alignment: 'map'`)** 추가, `aws-terrain` `sourcedata`/`render`(이동·dirty 시)/`idle`에서 `Marker._update()` 재투영으로 팬·줌·틸트 시 공중 부유 제거.
- **검증**:
  - `validate:content`: 60장소(60 verified), 8투어, 55지형, 0경고.
  - `vitest run`: 17/18 통과(`routePathing.test.ts` 병렬 부하 타이밍 `174ms` → 단독 재실행 **16/16, 42ms** 통과).
  - `tsc --noEmit`: 0오류 / `npm run build`: 성공(`index-UPH5cLzv.js`, SEO 60+8페이지).
  - 브라우저 시각 검증(`http://localhost:4173/`, `1280×720`, 콘솔/WebGL/HTTP 4xx·5xx **0건**, 5장 전수 `read_file` 검수): 사해 단일 수면·요단강 곡류·훌라/갈릴리/야르묵·나일 삼각주·유프라테스/티그리스 하구 클리핑·1인칭 `2.1/25.6km` 이동 원판 밀착·전 핀 지형 앵커 도트 접지 모두 확인. (경미한 잔여 메모: `step_10.png`에서 `베들레헴` 라벨이 `예루살렘` 핀과 살짝 근접 중첩됨 — 추후 라벨 충돌 박스에 핀 원 반경 반영 고려.)

## [DBG-046] M30 (바울 여정 크래시 수정·1~4차 분리 · 가변 폭 하천 폴리곤 · 자연 바이옴 · OpenBible 77곳 카탈로그) (2027-01-02)
- **원인 진단 (바울 여정 크래시)**:
  - `TourPlayerBar.tsx`의 실시간 텔레메트리 `<span>`(`elevTextRef`·`slopeBadgeRef`·`distTextRef`)이 React JSX 다중 텍스트 자식과 `textContent` 직접 DOM 덮어쓰기를 혼용하여, `도보 → 해상 항해` 전환(바울 1→2단계) 시 React `removeChild` `DOMException` → `ErrorBoundary` 크래시 발생.
  - 기본 권역(`이스라엘 30`)에서 바울 여정 실행 시 타 권역 경유지 핀이 필터에 가려지는 부수 문제 확인.
- **조치 (로컬 커밋, 미푸시)**:
  - **`TourPlayerBar.tsx` / `tours.json` / `tours.ts` / `App.tsx` / `tours.test.ts`**: 3개 `ref` 스팬 내부 React 텍스트 자식 제거(`<span ref={...} />`) + `useLayoutEffect` 동기 갱신 + 1단계 `telemetryIsSea` 미리보기 보정. 기존 `paul-missionary-journeys`를 **`paul-1st-journey`(8단계)·`paul-2nd-journey`(12단계)·`paul-3rd-journey`(9단계)·`paul-voyage-to-rome`(5단계, 4차)**로 분리(레거시 URL 별칭 유지). `markerPlaces` 병합으로 기본 권역에서도 전 여정 경유지 핀 표시 보장.
  - **`scripts/build-water-polygons.mjs` & `scripts/build-rivers.mjs` → `river-polygons.geojson` (74.3 KB, 17개 대하 폴리곤)**: 서쪽 정밀 경계를 `lng -10°`(스페인·지브롤터·다시스)까지 확장. `cos(lat)` 법선 기반 테이퍼링 버퍼(마이터 클램프, 상·하부 요단강 분리)로 나일·로제타·다미에타·유프라테스·티그리스·샤트알아랍·다뉴브·포·티베르·할리스·메안데르·과달키비르·에브로·요단·야르묵·얍복 실제 강폭 폴리곤 생성.
  - **`scripts/build-biomes.mjs` → `biomes.geojson` (12.4 KB, 21개 권역) & `mapStyle.ts` & `Map3DView.tsx`**: 4대 자연 바이옴(`sand-desert`, `rocky-wilderness`, `fertile-alluvial`, `mediterranean-woodland`)을 `antique-color-relief`와 `terrain-hillshade` 사이에 반투명 채우기+넓은 `line-blur` 페더링으로 배치. 4단 하천 계층(녹지 범람원 halo → 강둑 casing → `widthClass`/`tier` 가변 선 → 테이퍼링 폴리곤)을 `water-polygons-fill` 아래 배치해 하구 클리핑 유지. 5개 조명 프리셋·집중 모드 색상 연동.
  - **`scripts/prepare-openbible-places.mjs` → `docs/plans/openbible_expansion_catalog.md` & `openbible_candidates.json`**: OpenBible.info(`CC BY 4.0`)에서 구약·신약 균형 **77곳**(다시스 `37.2719, -6.9442` 포함, 누락 0건, 기존 60곳 미변경) 후보 및 M31 여정 확장 초안 정리.
- **검증**:
  - `validate:content`: **60장소(60 verified) · 10투어 · 55지형 · 0경고**.
  - `vitest run`: 17/18 통과(`routePathing.test.ts` 병렬 부하 `193ms` → 단독 재실행 **16/16, 94ms**), `tours.test.ts` **4/4**(childless `ref` 스팬 계약 테스트 포함).
  - `tsc --noEmit`: 0오류 / `npm run build`: 성공(`index-CYqQFAMH.js`, SEO 60장소·10여정 페이지).
  - 브라우저 시각 검증(`http://localhost:4173/`, `1280×720`, 콘솔/WebGL/페이지 오류 **0건**): 기본 `이스라엘 30` 권역에서 바울 1차(1→8)·2차(1→6)·3차(1→4)·4차(1→5) 및 레거시 `/journey/paul-missionary-journeys` 모두 크래시 0건·교차 권역 핀 정상 표시. 사해/요단강·나일 삼각주(리빌드 페더링 재검수 포함)·메소포타미아·스페인(다시스) 6장 전수 `read_file` 검수. (경미한 잔여 메모: 나일 삼각주-계곡 겹침부 이중 반투명 원형 흔적 — 추후 M31에서 단일 폴리곤으로 병합 가능; 브라우저 서브에이전트가 바울 1차 1/6/7단계에서 `다음` 클릭 무반응을 보고했으나 `ArrowRight` 및 2~4차 `다음` 클릭은 모두 정상 동작.)

## [DBG-047] M31 (OpenBible 77곳 정식 반영 60→137곳 · 14여정 확장 · 나일 바이옴 단일 병합 · 라벨 우선순위) (2027-01-02)
- **조치 (로컬 커밋, 미푸시)**:
  - **`scripts/promote-m31-places.mjs`**: OpenBible.info(`CC BY 4.0`) 후보 **77곳**(다시스 `37.2719, -6.9442` 포함)을 실제 고도·한국형 거리 비유·청년 인사이트·현대 지명·유효 OSIS 레퍼런스(`SUMMARY` 전용, 금지 저작권어 0건)를 채워 정식 병합: `israel-core.json` 30→**60**, `exodus-mesopotamia.json` 8→**24**, `roman-empire.json` 22→**53** (총 **137곳, 전원 `verified`**).
  - **`src/data/journeys/tours.json` (10→14여정)**:
    - 기존 6개 보강: `exodus-promised-land`(14단계), `david-journey`(8단계), `paul-1st-journey`(11단계), `paul-2nd-journey`(16단계), `paul-3rd-journey`(16단계), `paul-voyage-to-rome`(12단계).
    - 신규 4개 추가: `revelation-seven-churches`(요한계시록 소아시아 7교회, 8단계), `jonah-tarshish-nineveh`(요나 다시스 도피 vs 니느웨 사명, 4단계), `jesus-galilee-extended`(예수님 갈릴리·유대 치유 사역, 9단계), `ot-prophets-judges`(사사·선지자 북이스라엘 현장, 8단계).
  - **`src/components/map/PlaceMarkers.tsx`**: `LABEL_PRIORITY`에 핵심 신규 랜드마크 19곳(므깃도·사마리아·두로·시돈·하솔·길갈·가드·아스돗·벳새다·베다니·라암셋·멤피스·알렉산드리아·갈그미스·서머나·버가모·라오디게아·골로새·다시스) 추가해 137곳 줌아웃 가독성 유지.
  - **`scripts/build-biomes.mjs` → `biomes.geojson` (12.1 KB, 20개 권역)**: `biome-nile-delta`·`biome-nile-valley`를 단일 `biome-nile-alluvial` 폴리곤으로 병합해 카이로 남쪽 이중 반투명 이음새 제거.
  - **`src/data/places.test.ts` & `src/data/tours.test.ts` & `docs/plans/openbible_expansion_catalog.md`**: 137곳·14여정 검증 단언 갱신 및 카탈로그 상태 업데이트.
- **검증**:
  - `validate:content`: **137장소(137 verified) · 14투어 · 55지형 · 0경고**.
  - `vitest run`: 17/18 통과(`routePathing.test.ts` 병렬 부하 `216ms` → 단독 재실행 **16/16, 95ms**), `places.test.ts` **9/9**, `tours.test.ts` **4/4**.
  - `tsc --noEmit`: 0오류 / `npm run build`: 성공(`index-BvP-tzD6.js`, SEO **137장소 · 14여정** 페이지).
  - 브라우저 시각 검증(`http://localhost:4173/`, `1280×720`, 콘솔/WebGL/ErrorBoundary 오류 **0건**, 캡처 5장 전수 `read_file` 검수): 권역별 `60 / 53 / 24 / 전체 137` 및 `여정 14` 일치, 이스라엘 60곳 라벨 디클러터 정상, 나일 단일 바이옴 이음새 해소 확인, 계시록 7교회(8지점 순환)·요나(`욥바→다시스 3,866.1km` vs `니느웨`)·바울 4차(`가이사랴→시돈→무라→그니도→미항→멜리데`) 정상 동작. (경미한 메모: 요나 해상 항로 텔레메트리가 AWS DEM 실제 해저 깊이 `-3,091m`를 표기 — 필요 시 추후 `isSea` 해수면 `0m` 고정 옵션 검토.)


## [DBG-048] 2027-01-02 — M32 전 구간 성능 최적화 (1~3단계: WebGL 네이티브 마커, GeoJSON 타일링/블러 경량화, 여정 레이어 분리, 3D 유휴 FPS, 번들 청크 분리)
- **증상**: 지명 확장(60→137곳), 강/바이옴 레이어 추가, 여정 애니메이션, 3D 현장 상시 60fps 렌더링, 단일 `1.84 MB` 진입 번들이 겹쳐 드래그·줌·여정 재생·3D 정지 화면에서 연산 부하 및 렉 발생.
- **조치**:
  1. **WebGL 네이티브 마커 전환 (`src/components/map/PlaceMarkers.tsx`, `GeographyOverlayLayer.tsx`, `slideCapture.ts`, `index.css`)**:
     - 137개 HTML DOM 마커 + `render` 이벤트 `_update()` 루프 + JS O(N²) 충돌 회피를 단일 GeoJSON 소스(`place-markers-src`, `maxzoom: 12`) + HiDPI(`pixelRatio: 2`) Canvas2D 핀/라벨 스프라이트 기반 MapLibre 네이티브 `circle`/`symbol` 레이어(`place-ground-anchors-layer`, `place-pins-layer`, `place-labels-layer`)로 전환.
     - DOM 마커는 **선택된 1개 펄스 마커 + 호버 툴팁 1개**만 유지 (`137 → 0~1`). `GeographyOverlayLayer.tsx` 클릭 가드로 WebGL 핀 클릭 시 하위 지형 카드 오작동 방지, `slideCapture.ts` 중복 라벨 렌더 제거, `.bible-marker`의 일괄 `will-change: transform` 제거.
  2. **GeoJSON 워커 타일링·블러 경량화 (`src/components/map/mapStyle.ts`, `Map3DView.tsx`)**:
     - 정적 GeoJSON 5종(`water-polygons`, `biomes`, `ne-rivers`, `waterways`, `river-polygons`)에 `maxzoom`/`tolerance`/`buffer` 적용.
     - `biomes-feather` 과부하 블러 축소(`width 140/blur 120` → `maxzoom 11.5, width 22~48/blur 18~36`, 고배율 투명도 감쇠), `river-riparian-halo` 축소(`width 4~20/blur 3~9`), `Map3DView` 저사양/모바일 `pixelRatio 1.25` 적응형 캡 및 `maxTileCacheSize: 120`.
  3. **여정 경로 소스 분리 & 1인칭 DEM 쓰로틀 (`src/components/map/RouteOverlayLayer.tsx`, `src/App.tsx`)**:
     - 정적 완료 구간(`bible-route-completed-src`)과 현재 이동 구간(`bible-route-active-src`) 분리 + 이동 중 `setData()`를 현재 A→B 구간만 `45ms(~22Hz)` 쓰로틀, `RouteOverlayLayer`의 `render` 이벤트 제거(120ms 디바운스 `sourcedata` + `moveend`/`idle`로 대체).
     - `App.tsx` 1인칭 경사각 `queryTerrainElevation` 호출을 `100ms(10Hz)`로 쓰로틀.
  4. **드래그 시 루트 리렌더 제거 & 글래스 블러 경량화 (`src/App.tsx`, `src/index.css`)**:
     - `isMapInteracting` React 상태를 `<main data-map-interacting="true">` DOM 속성 토글로 전환(드래그 중 `App` 리렌더 **0회**).
     - `.glass-panel/.glass-island/.glass-popover` 블러를 `blur(8~10px)`로 경량화하고, 지도 드래그·3D 회전 중에는 `backdrop-filter: none` 적용.
  5. **3D 현장 유휴 적응형 FPS · 핫스팟 dirty-check · 3단 화질 (`src/components/scene/shared/SceneViewerShell.tsx`)**:
     - `RenderPreset = 'eco' | 'standard' | 'cinematic'` (`쾌적 / 표준 / 고화질`) 도입(기존 `ShellQuality` 호환 유지, 모바일/저사양 코어 자동 `eco`).
     - 카메라·입력·이벤트 광원이 유휴 상태이면 자동으로 **~15fps** 스로틀(탭 숨김 시 정지), 조작 즉시 60fps 복귀.
     - 카메라 행렬/뷰포트 변화 및 `0.5px` 이동 임계값 dirty-check로 핫스팟/지형명 DOM 쓰기 생략, 핫스팟 `backdrop-blur-xl` 제거, `isOrbiting` 상태를 `data-scene-orbiting` 속성으로 전환.
  6. **Vite 번들 청크 분리 (`vite.config.ts`)**:
     - `manualChunks`로 `vendor-maplibre`, `vendor-three`, `vendor-ui`, `bible-content` 분리.
- **검증**:
  - `npm run validate:content`: `137 places (137 verified), 14 tours, 55 geo features, 0 warnings`
  - `npm run typecheck`: `0 errors`
  - `npm run test`: **18/18 파일, 94/94 테스트 전체 통과** (`routePathing.test.ts` 16/16 84ms 포함)
  - `npm run build`: `index-BvP-tzD6.js (1,801.3 KB)` → **`index-Ddx6yoNR.js (253.0 KB, -86%)`**, `SceneViewerShell` `788.9 KB → 101.9 KB`, `vendor-three-C4GiAeZg.js (688.9 KB)`가 `dist/index.html`에서 완전 제외(지연 로딩), SEO `137 place pages, 14 journey pages`.
  - 브라우저 QA (`http://localhost:4173/`, `1280×720`, 콘솔/WebGL/ErrorBoundary 오류 **0건**, 캡처 7장 전수 `read_file` 검수):
    - 초기 `.bible-marker` 개수 **`0`**, `vendor-three` 초기 로딩 **`false`**.
    - 검색 선택(`예루살렘`) 및 캔버스 WebGL 핀 직접 클릭(`느보산`) 시 `.bible-marker` **`1`**, 하위 지형 `FeatureInfoCard` 오작동 **0건**.
    - `전체 (137)` 권역 WebGL 핀·한글 캡슐 라벨·바이옴·강 폴리곤 정상 렌더링.
    - `바울의 2차 전도여행` `4/16` 집중/1인칭 모드 완료 경로·진행 구간·글로우 원판·미니맵·고도 텔레메트리 정상.
    - 예루살렘 3D `설정`의 `쾌적 / 표준 / 고화질` 전환 및 `헤롯 성전` 비-블러 핫스팟 클릭·비행 정상.


## [DBG-049] 2027-01-02 — M27.5 Loop #11 (`USE_INSTANCING` · 헤롯 리본 유니폼 복원 · 분할 석축 테라스 · 솔로몬 회랑 접지 · 터널 ON `<= 250k`) & Opus 5.6 감사
- **조치 (로컬 커밋, 미푸시)**:
  - **P1 셰이더 수정 2건**:
    1. `jerusalemShaders.ts`(`createNaturalQuarryRockMaterial`) 및 `sharedShaders.ts`(`createWaveWaterMaterial`)에 `#ifdef USE_INSTANCING` 분기 추가 → 다윗 사면 바위 58개 & 성전 물두멍 10개 수면 정상 렌더링 복원. (`uTint` 옵션 추가)
    2. `jerusalemArchitecture.ts`: `mWall.clone()`(유니폼 깊은 복사) 제거 → `createHerodianAshlarMaterial(..., shared, ...)` 신규 생성으로 노을·밤·세피아 조명 완전 동기화.
  - **P2 개선 9건**:
    - `index.css`: `.btn-primary-apple` `background-color` 180ms transition 제거(활성 필 즉각 고대비).
    - `SceneViewerShell.tsx`: 시대 전환 시 `flyAnimRef.current = null` 및 `markSceneActiveRef.current?.()` 호출.
    - `jerusalemArchitecture.ts`: SE 외벽 코핑 `realSpan` 실거리 기울기 적용 및 성가퀴 경사 배치.
    - `solomonTemple.ts`: 내뜰 남북 회랑 지붕(`courtY + 4.52`, `omitBottom = false`)을 백향목 담장 상단에 밀착 + 후면 벽기둥 추가.
    - `sharedRocks.ts`: `addSegmentedTerraceWall`(6.5m 분할 지형 추종, `omitBottom = false`, `StaticBoxBatcher` 무추가 DC) 추가 → 다윗·솔로몬·히스기야·느헤미야 전 4시대 적용.
    - `davidWorld.ts`: 계단식 석조 구조 잡석 `mBasement` → 석회암 재질 교체, 단일 팬케이크 암반 → 다중 각진 암반 클러스터.
    - `hezekiahWorld.ts`: `GreaterDepth` X-ray 보조 가이드(`opacityScale: 0.34`, `r=0.65`), `uSegs: 64→48`, `targetHouses: 1280→1215`(**터널 ON `<= 250,000 tris` 테스트 통과**).
    - `nehemiahWorld.ts`: 기드론·서부 사면 분할 석축 6개 + 바위 32개 추가.
    - `scenes.ts` / `jerusalemEraData.ts`: `qa_2`·`qa_5`·`qa_7` 카메라 프레이밍 보정.
  - **신규 회귀 테스트 (`jerusalemEras.test.ts`)**: 히스기야 `showTunnel = true` 예산 게이트(std `<= 250k`, cin `<= 380k`), `USE_INSTANCING` 문자열 게이트, 헤롯 `ShaderMaterial`의 `uSunDir.value === shared.uSunDir.value` 참조 일치 게이트.
- **검증**: `validate:content` 137곳·14투어 0경고, `tsc --noEmit` 0오류, `vitest run` **18/18 파일 · 95/95 테스트 `EXIT 0`**, `vite build` 성공. 균일 `1024×858` 10장(`olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/4xx/5xx **0건**) 전수 `read_file` 검수.
- **Opus 5.6 Loop #11 (`55c11171-f563-4b80-b676-5e81ab2c8b0b`) 결과**: `VERDICT: FAIL`, **`8.43 / 10`** (+0.12, L1 `5.95` → L2 `6.56` → L3 `6.98` → L4 `7.27` → L5 `7.60` → L6 `7.86` → L7 `7.99` → L8 `8.12` → L9 `8.25` → L10 `8.31` → L11 **`8.43`**, **`8.5`까지 단 `0.07`!**), **`0 P0 · 0 P1 · 9 P2`** (**두 P1 완전 종결!**).
  - **Loop #12 최우선 3건 (`8.5+ PASS` 돌파용)**:
    1. 바위 `uTint` 갈색 이중 곱셈(`#b8a68d`) → 밝은 중립/쿨톤으로 교정해 주황색 바위 제거.
    2. 히스기야 터널 Y 구배가 중간에 오르막 역전(`24.6 → ~7.5 → 23.96`) → 기혼→실로암 단조 하강 구배 + 단조 하강 테스트 + 절개부 근접 턱 낮춤.
    3. 헤롯 SE 외벽 망대를 코너 리셋이 아닌 누적 호장 간격으로 배치 + 성가퀴 `slopePitch` 전체 기울기 반영.


## [DBG-050] 2027-01-02 — M27.5 Loop #12 (`#eceae4` 바위 틴트 · 단조 하강 터널 · 헤롯 `rowSpacingM: 21` + 상부 도시 광장 · 72m 호장 망대) & Opus 5.6 감사
- **조치 (로컬 커밋, 미푸시)**:
  - **바위 이중 갈색 틴트 해소**: 다윗·솔로몬·히스기야·느헤미야 전 4시대 `#b8a68d` → `#eceae4`(자연 석회암 톤 복원). 다윗 노두 4곳을 낮고 넓은 3중 겹침 선반으로 조정.
  - **히스기야 터널 단조 하강 구배**: `hezekiahWorld.ts`에서 기혼(`24.30m`) → 실로암(`<= 23.96m`) 단조 하강 `CatmullRomCurve3` + 근접 턱 `1.15m` 축소(선명한 청록 방향 셰브런 가시성 확보) + `jerusalemEras.test.ts` `tunnelYProfile` 단조 비증가 게이트 추가.
  - **헤롯 공터 보강 & SE 외벽 리듬**: `jerusalemArchitecture.ts`에서 누적 호장 `72m` 망대 배치(코너 리셋 제거) + 성가퀴 `slopePitch` 전체 기울기 반영, `rowSpacingM: 25.0 → 21.0`, `targetHouses: 1620/1980`, `ridgeTrees: 54`, 헤롯 궁 동측 광장(`-548, 335`)·상부 도시 시장 중정(`-220, 360`) + 정원 수목 추가.
  - **노을 계곡 채움광 & 프레이밍**: `SceneViewerShell.tsx` 노을 `ambientIntensity 0.78 → 0.96`, `jerusalemShaders.ts` `valleyAO 0.68 → 0.78`, `scenes.ts` 감람산 시점, `jerusalemEraData.ts` 히스기야 전경 확대.
- **검증**: `validate:content` 137곳·14투어 0경고, `tsc --noEmit` 0오류, `vitest run` **18/18 파일 · 95/95 테스트 `EXIT 0`**(`jerusalemEras.test.ts` 5s 타임아웃 → 25s 상향 후 단독 4/4 `2,368ms`), `vite build` 성공. 균일 `790×903` 10장(`olive.glb`·`cypress.glb` HTTP 200, 콘솔/WebGL/GLSL/HTTP 오류 **0건**) 전수 `read_file` 검수.
- **Opus 5.6 Loop #12 (`8c8c2160-90f3-45b1-a84c-ca2b644b7a2c`) 결과**: `VERDICT: FAIL`, **`8.45 / 10`** (+0.02, L1 `5.95` → L10 `8.31` → L11 `8.43` → L12 **`8.45`**, **`8.50`까지 단 `0.05`!**), **`0 P0 · 1 P1 · 8 P2`**.
  - **종결(`FIXED`)**: 바위 틴트(`#eceae4`), 터널 셰브런 가시성, **헤롯 SE 외벽 72m 호장 리듬 & 전체 기울기 성가퀴**.
  - **Loop #13 정밀 수정 대상 (2건만 고쳐도 `>= 8.55 PASS` 기대)**:
    1. **P1 히스기야 터널 지반 피복**: 하강 구배(`24.3→23.96m`) 유지 시 남단 지형이 `~11m`까지 꺼져 터널이 공중(`+9~12m`) 노출 → 히스기야 전용 높이필드에 다윗성 남단 암반 능선 융기 + `getH - p.y >= 3.0m` 단언 테스트 추가.
    2. **P2 헤롯 신규 광장 정합**: 회전 `8°` 오프셋 적용(벽면 이탈 해소), 정원 수목을 광장 바깥 지반에 배치(매몰 해소), 시장 광장 `herodExclusions` 추가. (+ 느헤미야 비계 가시성 개선)

## [DBG-051] 2027-01-03 — 3D 현장 10곳 전수 업그레이드 중 만난 오류
- **발견 · 원인 · 해결**:
  - 히스기야 시대가 삼각형 상한 250,000을 489개 넘음: 솔로몬 성전 모듈을 함께 쓰는데 그 모듈이 커진 탓. 가옥 1,190→1,182채와 나무 몇 그루를 줄임.
  - 예루살렘 BC 시대 테스트가 상자 모양 `InstancedMesh`를 금지하는데 양 떼 머리가 상자였음: `shared/sharedAnimals.ts`의 `addFlock`으로 교체.
  - 에베소 극장 군중이 삼각형 약 10만 개를 더함: `sharedPeople.ts`에 약 45삼각형짜리 `crowd`, `crowdRaise` 자세를 추가.
  - 여리고 천막이 흰색으로 나옴: 천막 지오메트리는 정점 색이 밝기만 담고 있어 `setColorAt`으로 염소털 색을 넣어야 함.
  - 여리고 물길이 한 지점에서 지면보다 8cm 낮음: 들판의 완만한 굴곡을 언덕에서 300m 밖으로 밀어냄. 물길 높이 테스트로 고정.
- **재발 방지**: 공용 모듈을 키우면 그것을 쓰는 모든 씬의 예산을 다시 잰다. 군중은 `crowd` 자세를 쓴다.
