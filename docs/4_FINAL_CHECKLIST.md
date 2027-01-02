# 4. 최종 프로젝트 체크리스트 (Final Checklist)

## 4.1 핵심 기능 정상 동작 (Happy Path)
- [x] `1_PRD.md`의 핵심 흐름(3D 지도 열기 → 핀 클릭/검색 → Fly-To → 성경구절 확인)이 오류 없이 동작하는가? (브라우저 검증 완료)
- [x] 유다 산지·요단 열곡·사해·갈릴리·헐몬산 등의 3D 고저차가 육안으로 명확히 보이는가? (`1.8x` 과장 기준 확인)
- [x] 마우스 드래그(이동), 우클릭/Ctrl+드래그(기울기·회전), 휠(줌), 지구본 축소가 매끄러운가? (MapLibre GL JS v5 Globe + `maxPitch: 82`)
- [x] 지형 과장 슬라이더(`1.0x ~ 3.5x`)와 위성 스타일 전환(Esri / EOX)이 정상 작동하는가?
- [x] 설교/프레젠테이션 모드(사이드바 접기, 글자 크기 확대, 자동 회전, 세피아 색감, 전체화면)가 정상 동작하는가? (`DBG-003` 수정 후 `1280×800`에서 상세 패널과 92.6px 여백 확인)
- [x] 로마 전역 확장 슬롯 선택 시 에러 없이 지중해 전역 미리보기 및 확장 안내가 표시되는가?

## 4.2 비정상·예외 입력 및 접근 방어 (Edge & Negative Cases)
- [x] 존재하지 않는 검색어 입력 시 크래시 없이 "검색 결과 없음" 안내 및 필터 초기화 버튼이 표시되는가? (`존재하지않는장소xyz` 테스트 확인)
- [x] 특수문자·긴 문자열 검색 입력 시 예외 없이 안전하게 처리되는가? (`useFilteredPlaces.test.ts` 10건 통과)
- [x] 존재하지 않는 `?place=invalid-id` URL 파라미터 직접 진입 시 크래시 없이 기본 화면으로 열리는가? (브라우저 검증 + `urlParams.test.ts` 10건 통과)
- [x] 타일 서버 차단·오프라인 등 네트워크 오류 시 빈 화면 대신 안내 배너와 구절 패널이 정상 동작하는가? (코드 구현 완료; Fly-To 중 일시적 `ERR_ABORTED` 1건 무시 확인)
- [x] WebGL 미지원 환경에서 `ErrorBoundary` / 안내 메시지가 표시되는가?
- [x] 모바일/좁은 화면 폭에서 UI 요소가 겹치거나 잘리지 않는가? (바텀시트·컴팩트 컨트롤·Safe Area 적용 완료; `DBG-003`, `DBG-004` 수정 완료)

## 4.3 보안 및 저작권 필수 점검 (MVP 기준)
- [x] 소스 코드, `dist/` 번들, `docs/DEBUG_LOG.md`, Git 이력에 비밀 키·API 토큰이 노출되지 않았는가? (정적 grep 감사 0건)
- [x] `dangerouslySetInnerHTML`, `eval`, 미검증 HTML 렌더링이 없는가? (정적 grep 감사 0건, 마커 DOM 안전 생성)
- [x] `개역개정판(1998)` 무단 본문이 포함되지 않았으며, 출처(Esri, EOX, AWS Open Data, OpenBible.info CC BY 4.0)가 명시되었는가? (주석 1건 외 본문 0건)
- [x] TypeScript(`npm run typecheck`), 테스트(`npm run test`), 프로덕션 빌드(`npm run build`)가 모두 통과하는가? (28/28 passed)

## 4.4 운영 전환 전 보류 항목 확인 (Post-MVP 메모)
- [ ] 대규모 교회/외부 트래픽 발생 시 AWS Terrarium 원격 타일 → PMTiles 자체 호스팅 전환 검토
- [ ] `src/data/places/roman-empire.ts` 추가 및 바울 1~4차 전도여행 경로(GeoJSON LineString) 고도화
- [ ] 필요 시 개역개정판 공식 저작권 라이선스 취득 후 본문 교체 절차 문서화

---

## 4.5 v2 고도화 검증 체크리스트 (M7~M11)
- [x] `hillshade` 음영기복 레이어 ON/OFF 차이 및 공유 DEM 무오류 렌더링 확인
- [x] 5종 분위기 프리셋(`한낮`/`새벽`/`노을`/`밤`/`세피아`) 전환 시 하늘·음영·색감 실시간 변화 확인
- [x] 핵심 15곳 `eyeLevelView` (`1인칭 눈높이 시선` ↔ `조감도`) 전환 및 `V` 키 동작 확인
- [x] 설교 모드 `시네마틱 하단 자막 모드` + `H` 키 순수 3D 뷰 숨김/복원 확인 (`DBG-006` 마커 쌓임 맥락 수정 완료)
- [x] 4대 성경 스토리 여정 3D 애니메이션 경로선 렌더링 및 `Space`/`PageDown`/`PageUp` 프리젠터 진행 확인
- [x] `예루살렘 → 여리고` SVG 지형 단면도(해수면 `0m` 점선, `1,008m` 하강, 롯데월드타워 비교) 및 실시간 해발고도 HUD 확인 (`DEM 실시간 반영 28/28`, `DBG-007` 라벨 정렬 수정 완료)
- [x] 모든 v2 테스트(`places`, `tours`, `terrainProfile`, `useFilteredPlaces`, `urlParams`)·타입체크·빌드·보안 감사 통과 (38/38 passed)

---

## 4.6 예루살렘 1세기 3D 현장 디오라마 파일럿 검증 (M12~M15)
- [x] Colab T4 Blender 4.2로 `public/scenes/jerusalem_1c.glb` (**1.07MB**, **93,818 tris**) 생성·검증 후 `colab_stop` 즉시 종료
- [x] 로컬 Draco WASM 디코더(`/draco/draco_decoder.wasm`) 및 `.glb` HTTP `200 OK` 로드 확인 (CDN 무의존)
- [x] 6대 핵심 시점(`감람산 시선`, `헤롯 성전`, `골고다 언덕`, `실로암 못`, `겟세마네`, `전체 조감`) 및 7개 3D 공간 핫스팟 정상 동작
- [x] 5종 분위기 조명(`한낮`/`새벽`/`노을`/`밤하늘`/`세피아`) 및 번제단 불빛 플리커 정상 동작
- [x] **`3D 현장 들어가기` ↔ `지도로 돌아가기` WebGL 1-컨텍스트 전환**: `Map3DView` 언마운트, `dispose()`+`forceContextLoss()` 메모리 회수, 복귀 시 WebGL 오류·컨텍스트 손실 **0건**
- [x] 테스트(`6개 파일 / 40개 통과`) · 타입체크 · 빌드(`JerusalemSceneViewer` 별도 lazy 청크) · 보안/저작권 감사 통과

---

## 4.7 순수 코드 GLSL 절차적 1세기 예루살렘 엔진 업그레이드 검증 (M16~M18)
- [x] 연속 해석 + fBM 지형 높이장(`jerusalemHeightfield.ts`) 및 6종 커스텀 GLSL 셰이더(`jerusalemShaders.ts`: 석회암 지형, 헤롯 애슐러 `uMortarStrength`/거리 감쇠, **자연 퇴적 채석장 암석**, 레일리/미 산란 하늘·구름·별, 실로암 실시간 코스틱스 수면, 바람 흔들림 감람나무 잎, 번제단 GPU 연기·불씨) 구축
- [x] 절차적 1세기 예루살렘 건축(`jerusalemArchitecture.ts`): 성전산 `tmToWorld` 회전 행렬 교정(`DBG-009`), 성소 정면 플루티드 코린트 기둥 4개 및 황금 포도나무 부조·문설주, 골고다 채석장 자연석 절벽·세 십자가(`titulus`)·동산 무덤 굴림돌, 실로암 4면 계단식 수조·평탄화 기초(`34m`), 급경사 다윗성 가옥 4모서리 기초 접지(`minCornerY - 6m`)
- [x] 실시간 **`표준` (`188,342 tris`) ↔ `시네마틱` (`271,686 tris`)** 품질 전환 및 `12m` 초근접 줌 / 거리 비례 `WASD` 이동 / 화면 공간 핫스팟 충돌 방지 검증
- [x] 2차 브라우저 시각 검증(`감람산 노을`, `헤롯 성전 한낮 표준/시네마틱`, `골고다 노을`, `실로암 못 새벽`, `지도로 돌아가기`): 콘솔·WebGL·GLSL 셰이더 오류 **0건**, 번들 에셋 실패 **0건**
- [x] 테스트(`6개 파일 / 41개 통과`) · 타입체크 · 빌드(`JerusalemSceneViewer-BMuf6ZwA.js` `110.68 kB` gzip) · 보안/저작권 감사 통과

---

## 4.8 M20 예루살렘 3D `[P0]` 수학·접지 교정 & `[P1]` 시각 퀄리티 고도화 검증
- [x] `[P0 1-1]` `templeMountToWorld` 단일화 및 번제단 연기(`altarOrigin`)·불빛(`altarLight`) `0.00m` 정중앙 정렬 (`scenes.test.ts` 회귀 테스트 추가)
- [x] `[P0 1-2]` 실로암 못 수면 `80×56m`·높이 `1.85m`(계단 틈 `0m`), 젖은 석판 수조 바닥, 4단 계단 광장 밀착 및 북쪽 열주 스타일로베이트(`-0.2 ~ +2.0m`) 접지
- [x] `[P0 1-3]` 겟세마네 4면 분할 담장 `wallMatrices`(`InstancedMesh`) 통합(드로우콜 증가 0개) 및 올리브 압착기 석조 기단 접지
- [x] `[P1 2-1]` `RoomEnvironment` + `PMREMGenerator` 마운트 1회 생성, 시간대별 `scene.environmentIntensity` 조절 및 언마운트 시 `envRT`/`pmremGenerator` 해제
- [x] `[P1 2-2]` `jerusalemTextures.ts` 경량 절차적 `CanvasTexture`(`256×256`, `map`/`bumpMap`/`roughnessMap`)를 `MeshStandardMaterial`(`mMarble`, `mTerracotta`)에 적용해 `receiveShadow`·PMREM 반사 유지
- [x] `[P1 2-3]` `scene.add(sun.target)` + 3단계 이산 절두체(`sc = 280 / 540 / 1120` 히스테리시스) + 광원 공간 텍셀 스냅으로 근접 그림자 선명화 및 떨림 방지
- [x] `pixelRatio` 정책(`standard 1.5 / cinematic 2.0`) 유지, 브라우저 검증(`표준 188,766 tris` / `시네마틱 272,110 tris` / `235 draw calls`) 콘솔·WebGL·GLSL 오류 **0건**
- [x] 테스트(`6개 파일 / 42개 통과`) · 타입체크 · 빌드(`JerusalemSceneViewer-DEvJWsWp.js` `113.67 kB` gzip) · 보안/저작권 감사 통과 *(원격 GitHub 푸시 및 `[P2]` 고증 확장은 별도 확인 후 진행)*

---

## 4.9 M21 예루살렘 3D `[P2]` 성경·고고학 고증 확장 검증
- [x] `[P2 3-1]` 헤롯 성전: 성소 앞 **12계단**, 움푹 파인 현관 포치 + 절차적 **바벨론산 외부 휘장**(청·자·홍·백·금), **여인의 뜰** + 4모서리 방 + **니카노르 반원 15계단** + **미문**(솔로몬 행각 간섭 없음), **동문(수산문)** 및 기드론 돌길 연결
- [x] `[P2 3-2]` 실로암 못: 완만한 **사다리꼴** + 3면 **5계단·평지 참·5계단** 교차 구조(`DBG-011` 평탄화 복원·사다리꼴 계단 회전 교정·수면 `1.96 ± 0.16m` 클리핑 제거), **히스기야 터널/기혼 샘 유입구** 아치, 실로암→훌다 계단(`z=768→256`) **순례의 길 전체 연결**(가옥 겹침 없음)
- [x] `[P2 3-3]` 겟세마네 완만한 테라스 고도 조율(기드론 협곡 깊이 유지)
- [x] 브라우저 검증(`헤롯 성전`, `감람산 동문`, `실로암 못`, `겟세마네 기드론 돌길`, `전체 조감`): 콘솔·WebGL·GLSL 오류 **0건**, **`표준 193,480 tris · 231 draw calls`**
- [x] 테스트(`6개 파일 / 43개 통과`) · 타입체크 · 빌드(`JerusalemSceneViewer-DQfIzaQ9.js` `116.25 kB` gzip) 통과 *(원격 GitHub 푸시는 별도 확인 후 진행)*

---

## 4.10 M22 Opus 5.6 독립 감사 `[P0]` 기하·접지·동선 결함 12건 전면 수정 검증
- [x] `[01]` `worldToTempleMount` 역회전 부호 교정 — 북동 모서리 지면 정상 평탄화(`126.17m`, 기존 ~93m)
- [x] `[02]` 동문(수산문) 쌍둥이 탑 `tmBase` 연장, 문턱 `tmTop-20`, 외부 참 및 2단 꺾임 계단(`mAshlar` `extStepMatrices`, 단높이 `<= 0.44m`)
- [x] `[03]` 기드론 골짜기 다중 스위치백 오솔길(모서리 라운딩, `sampleKidronPathPoints()`, 단차 `<= 0.45m`) → 겟세마네 서문 연결
- [x] `[04]` 훌다 계단 상단 문턱(`tmTop-22.5`) 정렬 — 남쪽 5개 아치 문 완전 노출, 순례의 길 북단(`z=256`) 직결(`mAshlar`)
- [x] `[05]` 안토니아 요새 `antoniaGroup` `-8°` 일괄 회전 및 4모서리 최저 지면(`103.79m`) `-6m` 매립
- [x] `[06]` 순례의 길(`samplePilgrimageRoadPoints()`, 폭 `8.0m`, 높이 적응형 분할, 단차 `<= 0.45m`)
- [x] `[07]` 실로암 못: 내측 `-2.6m` 굴착, 사방 광장 `+3.6m`(지형 돌출 0), 북동 기혼 샘 `4.6m` 수로 절개 및 경사 유수, 북쪽 열주 `+4.4m` 기단 접지
- [x] `[08]` 남동 외성벽 끝점 `[107.5, 241.3]` — 성전산 남동 모서리 정확 접합
- [x] `[09]` 미문 동벽 `length 43` `±32.5`(틈 0), 황금 문짝 `womenY` 접지, 솔로몬 행각 간섭 기둥 제거
- [x] `[10]` 로빈슨 아치(`w=28, x=-152`), 로열 스토아 지붕 `z=163` 연장, 서·북 행각 외벽 및 모서리 정리, 소레그 4면 완성, 성소 안쪽 기둥 `±16` 및 엔타블러처, 휘장 `27.4m` 접지, 번제단 쐐기형 솔리드 계단 경사로
- [x] `[11]` 가옥 충돌·성벽 이격 검사, 옥상 차양 4기둥(`houseAwningPostMats`), 겟세마네 올리브나무 48그루 담장 내 제한(`[-40, +40]`)
- [x] `[12]` 동산 무덤 굴림돌 `rotation.z = +0.45` 및 경사 접지, `JERUSALEM_LANDMARKS.tomb` `[-587, y+8, -17]` 동기화
- [x] 브라우저 시각 검증 8종(`m22_*.png`): 콘솔/WebGL/GLSL 오류 **0건**, **`표준 209,982 tris · 222 draw calls`** / **`시네마틱 290,144 tris · 222 draw calls`**
- [x] 테스트(`6개 파일 / 45개 통과`) · 타입체크 · 빌드(`JerusalemSceneViewer-CXON96ID.js` `117.52 kB` gzip) · 보안/저작권 정적 스캔 통과 *(로컬 커밋만 완료 — 원격 GitHub 푸시는 사용자 승인 후 진행)*

---

## 4.11 M23 `[P1]` GLSL 실시간 그림자 · ACES/sRGB · 월드 UV · 박스 배칭 · UI 접근성 & 배포 검증
- [x] 4개 불투명 커스텀 셰이더(`terrain`, `ashlar`, `quarry`, `olive`)에 `lights: true` + 그림자 맵 수신(`getDirShadow()`) 및 올리브잎 역전치 노멀 보정 적용
- [x] 7개 전 커스텀 GLSL 셰이더에 `srgbToLin()` + `#include <tonemapping_fragment>` + `#include <colorspace_fragment>` 적용 (5개 시간대 색 균형 확인)
- [x] `createWorldScaledBoxGeometry`로 월드 미터 기준 UV 적용(388m 기와 늘어짐 제거) + `StaticBoxBatcher`(`mergeGeometries`)로 드로우콜 **`222 → 76`개(-66%)** 축소
- [x] `PCFShadowMap`, `shadowMap.autoUpdate = false`, `near=600/far=2500/bias=-0.00012/normalBias=0.25`, 280단계 기준 `310m`, 비행 중 그림자 갱신
- [x] `InstancedMesh.dispose()`, 생성 실패 시 정리 강화, `webglcontextlost`/`webglcontextrestored` 복구 처리
- [x] UI 접근성: 숨은 핫스팟 `visibility:hidden`/`tabIndex=-1`, 시점 바 `role="group"`+`aria-pressed`, `pointer:coarse` 44px 터치 타깃, `prefers-reduced-motion`, 오류 `role="alert"`+HUD 숨김, WASD 델타 클램프 및 보조키 가드
- [x] 브라우저 검증(`한낮`·`노을`·`새벽`·`밤`·`세피아` + 성전 상공): 콘솔/WebGL/GLSL 오류 **0건**
- [x] 테스트(`6개 파일 / 47개 통과`) · 타입체크 · 빌드(`JerusalemSceneViewer-BSwduvcF.js` `119.95 kB` gzip) · 보안/저작권 정적 스캔 통과

---

## 4.12 M24-prep · M24a · M24b · Phase 1 ~ Phase 4 통합 마스터 플랜 검증
- [x] `M24-prep` (`7892b18`): `jerusalemMath.ts` 순수 수학 분리, 성전산 방위각 **`+8°`** 교정, `scenes.ts`/`tours.ts` KRV·SUMMARY 정리, 미사용 1.88MB GLB/Draco 제거, 장식 `InstancedMesh` 병합(`76 → 62 dc`), `npm run check` 구축
- [x] `M24a` (`e635659`): 회칠한 돌 번제단(*미돗* 3:1~4), 안토니아→성전 뜰 계단, 남쪽 미크베군 4개, 핫스팟 `certainty`/`sourceNote`, `eraLabel` 헤더 및 고증/스케일 안내
- [x] `M24b` (`70a5fc4`): 베데스다 못(AD 30 성벽 밖 쌍둥이 못·5행각), 헤롯 궁·3망대(서성벽 확장, 골고다 성벽 밖 유지), 기드론 무덤군(압살롬 기념비·헤지르 자손 무덤 기둥 `bhX - 5.8` 재검증 완료)
- [x] `Phase 1` (`4915c08`): 현대/예수님 시대/로마 속주 GeoJSON 오버레이, 라벨 3단(`한영`/`한글만`/`숨김`), 마커 `backdropFilter` 제거, `activeOverlay` 단일화, 독립 `CinematicSubtitleBar`, 설교 버튼 중복 제거, `event.code` 단축키 및 토스트
- [x] `Phase 1.5` (`38ba04c`): 권역별 JSON 분리(`israel-core`, `roman-empire`, `exodus-mesopotamia`, `tours.json`), `scripts/validate-content.mjs`, `docs/CONTENT_GUIDE.md`
- [x] `Phase 2` (`9c87fea`): 단계별 `camera`/`exaggeration`(1회 전환), `RouteOverlayLayer` 소스 재사용 및 650ms 구간 애니메이션(`prefers-reduced-motion`·`pauseAnimation`), `TourPlayerBar` 해상 `항해 약 N일`·번역본 배지·미니 고도 바, `ElevationProfileDrawer` 호버 십자선 ↔ 3D 지도 골든 핀 동기화, `0m` DEM 가드, `과거↔현재` 비교 토글
- [x] `Phase 3` (`8ed230c`): `로마·지중해`(22곳)·`출애굽·고대`(8곳) 오픈 → 총 **60개 검수 완료 지명 · 8개 여정**, 4탭 `RegionSwitcher`, 전체 지명 고도 비교 풀, 경계 오류 재시도 버튼
- [x] `Phase 4` (`59adbee`): 강단 16:9 PNG 캡처(`slideCapture.ts`, MapLibre/Three.js, 출처 필수 표기), No-DB 나만의 설교 동선 빌더 & 경량 QR(**145자 / 300자 이하**), 클린 URL(`/place/:id`, `/journey/:id`, `?custom=`), 빌드 타임 정적 SEO(`60 place pages, 8 journey pages, sitemap.xml, robots.txt`)
- [x] 전체 자동 검증 통과: `validate:content`(**60/60 verified · 8 tours · 0 warnings**), `vitest`(**7개 파일 / 52개 통과**), `tsc` **0 errors**, `vite build && generate-seo.mjs` 성공, 정적 보안/저작권 스캔 클린
- [x] 최종 브라우저 시각 검증 9장(`final_*.png`, `1280×800`): 콘솔/페이지/WebGL/GLSL/404 오류 **0건**, `read_file` 직접 검수 완료 *(모든 커밋은 로컬 `main`에만 존재 — 원격 GitHub 푸시/Cloudflare 재배포는 사용자 승인 후 진행)*

---

## 4.13 M25+ 성경 지형 오버레이 · 예루살렘 5대 타임라인 · 7곳 3D 확장 완료 검증
- [x] `Wave 0-0` (`e5aa5a3`): `builderOpen` Esc 우선순위, 밤 시간대 화질 전환 `uNightFactor`, `StaticBoxBatcher.flush()` 예외 throw, `geoJsonLoader`, `scenes.test.ts` 분리, `jerusalemGolden.test.ts`
- [x] `Wave 0A` (`231598d`): 5개 GeoJSON(총 **55개 지형/수계/도로/지파/분열왕국 피처**), MapLibre 5.24.2 로컬 TinySDF 한글 `symbol` 라벨, 4종 설교 프리셋, `FeatureInfoCard` (`w2a_tribes_labels.png` 검증 완료)
- [x] `Wave 0B` (`13e348b`): `SceneViewerShell` 공유 셸, `sharedShaders` (`uEventLight*`, `createBiomeTerrainMaterial`, `createWaveWaterMaterial`), `sharedTextures`, `sharedGeometry`, 경량 `sceneManifest.ts` & lazy `registry.ts`
- [x] `Wave 1a-1/2` (`73d5e66`, `8b3d055`): `createJerusalemHeightfield(era)` + 공유 기드론 골짜기 서측 교정(기혼 샘 `80, 555`, `Y=24.30m` 정합)
- [x] `Wave 2a` (`3588203`): **가버나움 · 갈릴리 호수** (1세기 검은 현무암 회당, 중풍병자의 집 지붕 절개, 선착장, 목선, 광풍 파도 다중 옥타브 포말 — **`50,048 tris · 25 dc`**) + AD 30 `지형명` 7개 토글
- [x] `Wave 1b` (`859440b`): **솔로몬(BC 950)** 제1성전(`60×20×30규빗`, 야긴·보아스, 놋바다, 10 물두멍) + **히스기야(BC 701)**(제1성전 재사용, 넓은 성벽 `7m`, 히스기야 터널 지표 경로)
- [x] `Wave 1c` (`7726a51`): **다윗(BC 1000)**(4~5ha 다윗성, 계단식 석조/기혼 망대 `disputed`, 아라우나 타작마당) + **느헤미야(BC 445)**(스룹바벨 성전, 마문·동문·함밉갓 문 포함 52일 성벽) + 단일 WebGL 5대 시대 타임라인 바 + 10회 순환 해제 게이트
- [x] `Wave 2b` (`e533233`): **시내산 · 광야 성막** (`26,920 tris · 14 dc`, 붉은 화강암, 성막 덮개 투시, 구름/불기둥) + **에베소 AD 55** (대극장, 항구로 향하는 대로, 아고라, 두란노 `disputed`, 아데미 신전 — 후대 켈수스 도서관 제외)
- [x] `Wave 3` (`f4fdffd` + 시각 교정): **갈멜산** (`43,956 tris · 11 dc`, 하늘의 불·바다 구름), **베들레헴** (BC 6~4년경 동굴 구유·성탄의 밤 별빛), **여리고 성** (`disputed`, 온전↔함락·라합의 붉은 줄), **아덴 AD 50** (`26,428 tris · 7 dc`, 아크로폴리스·아레오바고·아고라 — 후대 로마 유적 제외)
- [x] 전체 검증: `validate:content` (**60 places (60 verified), 8 tours, 55 geo features, 0 warnings**), `vitest` (**16/16 파일, 68/68 테스트 통과**), `tsc --noEmit` 0 errors, `vite build` (8개 독립 lazy 청크 `7.05~70.37 kB` + SEO 68페이지) 통과, 모든 씬 콘솔/WebGL/GLSL 오류 **0건** *(로컬 커밋만 완료 — `git push` 및 Cloudflare 재배포는 사용자 승인 후 진행)*

---

## 4.14 M26 3D 현장 AAA 고도화 · 전수 디버깅 · Opus 5.6 독립 감사 완료 검증
- [x] `M26-T1` (`0be17de`): 공용 GPU 이펙트·건축 빌더(`sharedEffects.ts`), `StaticBoxBatcher.flush()` 인덱스 정규화, 플래그십 3종(갈멜산 불덩어리 낙하/수증기/폭풍구름·베들레헴 56채 가옥/동굴 구유/28양 떼/성탄 별빛·아덴 8×17 도릭 파르테논/아레오바고/76채 시가지) 전면 재구축
- [x] `M26-T2` (`dda58f2`): 시내산(60기둥/언약궤/등잔대/120장막/볼류메트릭 불·구름기둥), 에베소 AD 55(2단 스케네/항구 문/3 상선/44 인술라/아데미 신전), 여리고(`disputed`, 라합 집/삼대/붉은 줄/함락 먼지 폭발), 가버나움(박공 현무암 회당/맷돌/그물 건조대), 예루살렘 BC 4시대(`다윗·솔로몬·히스기야·느헤미야`) 세부 건축·수목·장막 고도화
- [x] `M26 마감` (`3afb635`): `seqStart` 지연 초기화 + 회귀 테스트, `jerusalemShaders.ts` 지층 완화, 갈멜산/베들레헴/아덴/시내산 시각 미세 보정
- [x] **Opus 5.6 독립 읽기 전용 감사** (`M26_opus_audit_report.md`, `claude-opus-5-6`, 5m51s): 초기 `FAIL` (**P0 0 / P1 14 / P2 14**) → **P1 14건 전체 및 P2 13건 일괄 수정** (`d17578c`, P2-10 선택적 ref 재생 우회 제외)
- [x] 저작권·보안 스캔: `KRV` 원문 대조 정정(행 17:23·출 25:8) 및 눅 2장 `SUMMARY` 독자적 재작성, 위험 API/시크릿 `0건`
- [x] 최종 자동 검증 (`npm run check`): `validate:content` (**60 places (60 verified), 8 tours, 55 geo features, 0 warnings**), `vitest` (**16/16 파일, 68/68 테스트 통과**), `tsc --noEmit` **0 errors**, `vite build && generate-seo.mjs` (`index-DMyiBoTE.js`, lazy 청크 `8.91~70.28 kB`, SEO 68페이지)
- [x] 브라우저 시각 재검증 (`1280×800`, `1024×768` iPad, `390×844` 모바일): 모든 씬 콘솔/WebGL/GLSL/404 오류 **0건**, 전량 `read_file` 직접 검수 완료
- [x] 디버깅 로그 기록: `docs/DEBUG_LOG.md` `[DBG-021]`~`[DBG-025]` 및 `docs/handoffs/M26_summary.md` 정리 완료

---

## 4.15 M27 공용 건축 엔진 · 예루살렘 5대 시대 완전 재구축 *(로컬 체크포인트 — 푸시·M28 착수 승인 대기)*
- [x] **공용 건축 엔진 신설·교정** (`17d465d`):
  - `shared/sharedMasonry.ts`: 4종 시대별 PBR 아틀라스(`fieldstone`·`ashlar-quoin`·`iron-age`·`patched`), 3×3 Sobel `+dy` 노멀맵 + crevice AO + roughnessMap (헤롯식 테두리 다듬기 BC 미사용)
  - `shared/sharedRocks.ts`: 공용 `createQuarryRockGeometry`, `createRubbleSkirtInstanced`, `createSteppedStoneTerraceMesh`(`+X` 외측 라이저 와인딩)
  - `shared/sharedGeometry.ts`: `createFlutedColumnGeometry`(`heightSegments >= 8`, `flutes * 4`, 배흘림·세로홈 복구) + `createClassicalColumnGeometry`(4종 오더, 부드러운 법선 유지)
  - `shared/sharedFortification.ts`: `<= 5.0m` 지형 추종 스윕 성벽(`topY - groundY <= 14.5m`), 9-정점 단면(batter·보행로·흉벽), `[s0, s1]` 정확 성문 개구부·양쪽 탑·목재 문짝·빗장, 지면 샘플링 비계/문턱, 지형 추종 `[고증 보기]` 리본·링
- [x] **예루살렘 5대 시대 재구축**: 느헤미야(`BC 445`, 120m 판벽 제거·9개 성문·비계·매끄러운 성전산 포장), 히스기야(`BC 701`, 7m 넓은 성벽 외곽선 통합·헐린 집 기초 사 22:10·라기스 흉벽·앗수르 진영 강조), 솔로몬(`BC 950`, 왕상 6:36 돌 3켜+백향목 1켜·평탄 3층 골방 왕상 6:6·세로홈 야긴/보아스), 다윗(`BC 1000`, 막돌 성벽·계단식 석조·기혼 망대), 헤롯(`AD 30`, 현실화된 석재 비율·세로홈 열주·외곽 3대 성문·직사각형 성전산 고증 프레임)
- [x] **Opus 5.6 독립 읽기 전용 감사** (`M27_opus_audit_report.md`, `claude-opus-5-6`): 초기 `FAIL` (**P0 0 / P1 9 / P2 14**) → **P1 9건 전체 + 핵심 P2 10건 수정** (`1e4656f`, `c695911`)
- [x] **자동 기하 회귀 테스트 & 전체 검증** (`npm run check`): `validate:content` (**60 places (60 verified), 8 tours, 55 geo features, 0 warnings**), `vitest` (**17/17 파일, 74/74 테스트 통과** — 5m 성벽 상한·실제 성문 투영 거리 `<= 1.0m`·히스기야 넓은 성벽 통합·세로홈/엔타시스 반지름·계단식 석조 `+X` 법선·10회 순환 해제), `tsc --noEmit` **0 errors**, `vite build` + SEO 68페이지 통과
- [x] **브라우저 시각 검증** (`1280×800`, 콘솔/WebGL/GLSL/404 오류 **0건**): 전 5시대 + `[고증 보기 ON]` + `고화질` 직접 `read_file` 검수 완료 *(체크포인트 정책에 따라 로컬 `main`에만 커밋 — 푸시·M28 진행은 사용자 확인 후)*


## 4.16 M27.5 — 예루살렘 5개 시대 Game-QA 리마스터 & Opus 5.6 멀티모달 검수 (Loop 1~2 로컬 체크포인트)
- [x] 로컬 커밋 체인(`origin/main` `670e62a` 대비 **미푸시** 유지): `42b1412` → `7caff22` → `d2d0feb` → `f331c1d`
- [x] **공유 엔진 & 5개 시대 AA 리마스터**: `sharedFortification.ts`(세계 좌표 UV 망대·버팀벽·여장, 성문 경첩·청동 바 제거), `sharedHouseKit.ts`(6종 2단 복합 주택, 재귀 세분화 계단식 거리, Stage A/B 클러스터), `sharedWaterFeatures.ts`(5개 아치 석재 기혼 동굴, 4면 중공 실로암 수조·출수 아치), `solomonTemple.ts`(판석 뜰, 이중 금빛 문짝, 화로·격자·4뿔·경사 램프 번제단, `LatheGeometry` 놋바다+12놋소, 실제 바퀴 달린 물두멍 10개), `jerusalemArchitecture.ts`(남동 외성벽 단차 봉합+보루, 훌다 3단 테라스, `3.8m` 기드론 오솔길, 헤롯 테라코타 지붕 `4%`).
- [x] **테스트·빌드 게이트 (`npm run check` @ `f331c1d`)**: `validate:content` 60장소(0경고), **17/17 파일 · 76/76 테스트 통과**(5개 시대 `standard`/`cinematic` 삼각형·`< 80 dc` 상한 + GPU `dispose()` 스파이 검증), `tsc --noEmit` 0오류, Vite 빌드 + SEO 60페이지 정상.
- [x] **`1280×800` 근접 QA 8장 전수 검증(콘솔/WebGL/GLSL/404 오류 0건)**:
  - 다윗 BC 1000: `99,432 tris · 36 dc`
  - 솔로몬 BC 950: `116,468 tris · 49 dc`
  - 히스기야 BC 701 (OFF / ON): `131,010 tris · 50 dc` / `132,290 tris · 51 dc`
  - 느헤미야 BC 445: `104,910 tris · 36 dc`
  - 헤롯 AD 30: `415,788 tris · 78 dc`
- [ ] **Opus 5.6 멀티모달 Game-QA 게이트 (Loop #5 완료, 잔여 P1 1건)**: Loop #1 `5.95` → Loop #2 `6.56` → Loop #3 `6.98` → Loop #4 `7.27` → Loop #5 **`7.60 / 10 (FAIL · 0 P0 · 1 P1 · 12 P2)`** (`docs/handoffs/M27_5_opus_game_qa_report.md`). Loop #5 원격 푸시·Cloudflare 운영 배포 완료(`e21c6c0`). Loop #6 대기 저장(`docs/handoffs/M27_5_next_steps_plan.md`).

## 4.17 M28 — 통합 미니멀 UI/UX 개편 & 모바일 PWA `standalone` *(로컬 체크포인트 — 푸시 승인 대기)*
- [x] **PWA `standalone` + 1탭 전체화면**: `public/manifest.webmanifest` (`"display": "standalone"`), `public/icons/{icon-192,icon-512,icon-maskable-512}.png`, `index.html` (`viewport-fit=cover`, `theme-color: #0c0c0f`, Apple 메타태그, SEO 68페이지 자동 상속), `useInstallPrompt.ts` (조용한 설치 메뉴), `useFullscreen.ts` (`requestFullscreen({ navigationUI: 'hide' })`).
- [x] **3D 현장 뷰어 미니멀 HUD (`SceneViewerShell.tsx`)**: `?debug=1`으로 `tris · dc` 격리, 상단 2줄 → 1줄(`h-10`, 시대 드롭다운 + `설정` 팝오버/모바일 바텀시트 + 1탭 전체화면), 하단 `220px` 카드 → 시점 칩(`h-8`) + 1줄 확장형 성경 필(`h-9`), OrbitControls Fade-on-Move.
- [x] **3D 지도 & 모바일 네이티브 UX**: 사이드바 기본 접힘(85%+ 개방), 슬림 검색 필, MapLibre Fade-on-Move, `PlaceDetailPanel` Peek→Expand + 모바일 3단 스와이프 바텀시트, `MapControls` 2탭(`지형`|`성경`) 팝오버/모바일 바텀시트, `RegionSwitcher` `grid-cols-4` 단일행, 안내 문구/위경도 전수 제거.
- [x] **검증 & 4건 폴리싱 완료**: `npm run check` 통과(17/17 파일 · 77/77 테스트, `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지 + `dist/manifest.webmanifest` 검증), `1280×800` · `768×1024` · `390×844` 시각 검증 및 콘솔/WebGL/GLSL/404 오류 **0건**. *(운영 배포 완료: `bfe3a91`)*

## 4.18 M28.5 — 실시간 버벅임 제거 · 여정 3모드 시점(`위성`·`집중`·`1인칭`) · 고대 가도 이동 마커 *(로컬 체크포인트 — 푸시 승인 대기)*
- [x] **성능 최적화(Zero-Rerender & Zero-Copy GPU)**: CSS `filter` 제거 → MapLibre 네이티브 GPU 래스터 페인트 속성, `backdrop-filter` 경량화(`12–16px`), `pixelRatio <= 1.5` · `maxTileCacheSize: 160` · `refreshExpiredTiles: false` · `fadeDuration: 0`, `MapControls` 직접 DOM 구독(조작 중 루트 리렌더링 `0회`), 마커 충돌 `110ms` 스로틀링, 75ms 점선 리페인트 루프 제거.
- [x] **여정 3모드 시점 체계(`위성` · `집중` · `1인칭`) + 역방향 추적**:
  - `위성`: 전체 동선 조감(`pitch: 32°`), 원본 풀컬러 위성, 다음 단계 이동 시 카메라 고정.
  - `집중` *(기본 시작)*: 현재 구간 A↔B 단일 경로 + 국소 스포트라이트 마스크 + A/B 2개 마커만 표시, **도착 후에도 A→B 2점 구도 유지**.
  - `1인칭`: 원형 마커 위 저공 호버링 드론 추적(`pitch: 65°`, `mercator` 투영 전환 + 지리적 전방 주시 오프셋으로 **지평선 검은 띠 0건**), `이전` 클릭 시 왔던 길을 역방향(`B→A`)으로 회전·추적.
- [x] **고대 가도 추종 원형 이동 마커 & 속도 조절**: `src/utils/routePathing.ts`(Dijkstra 가도 스냅 + 해상 아크 + 호 길이 등속 보간 + 각도 최단거리 보간 + 전방 주시 오프셋) + `routePathing.test.ts`(12개 테스트), 상시 발광 원형 마커 + `0.5x / 1x / 2x` 속도 + 일시정지/다시 보기(이동 중 시점 전환 시 중단 없음).
- [x] **검증**: `npm run check` 통과(**18/18 파일 · 89/89 테스트**, `tsc --noEmit` 0오류, Vite 빌드 4.59s + SEO 68페이지), `1280×800` · `390×844` 시각 검수 콘솔/WebGL/GLSL/404 오류 **0건**. *(3단계 M29 개역개정 연동은 **옵션 A: BYOB 로컬 전용 로드** 확정)*

## 4.19 M28.6 — 여정 현장감(고도·경사 HUD · 원형 2D 미니맵 · 경사 연동 1인칭) · 3D↔2D 지형도 · UX 수정 *(로컬 체크포인트 — 푸시 승인 대기)*
- [x] **이동 속도 절반 조정**: 기존 `0.5x`를 새 `1x`로 재설정(`baseDurationMs = 2000 + legKm * 36`, `[3.2s..7.6s]`)
- [x] **여정 중 도시 클릭 & `3D 현장` 왕복 유지**: `TourPlayerBar` 직접 **`3D 현장`** 버튼, `tourInspectOpen` + `resumeTourOnMapReadyRef`로 복귀 시 단계·시점 모드 100% 복원
- [x] **설교 동선 만들기 지명 검색**: `CustomJourneyBuilder` 실시간 한글·영문·별칭 검색 콤보박스(`Enter` 즉시 추가)
- [x] **PC·태블릿 좌측 도킹 & 우측 툴바 영구 고정**: `PlaceDetailPanel` `sm:`(`>= 640px`) 좌측 도킹, `MapControls`·`설교` 버튼 고정(`key` 리마운트 제거), 모바일 3단 시트 + 우측 상단 툴바
- [x] **현장감 & 3D↔2D 전환**: `FirstPersonMinimap`(North-Up Canvas 레이더, WebGL 추가 0개), 실시간 고도 스파크라인·경사%·도보 시간 HUD(React 리렌더링 0회), 경사 연동 1인칭 시선(`58°..68°`) + 지형 과장 `>= 2.2x`, Esri `World_Shaded_Relief` 기반 `2D` 평면 지형도 1클릭 전환(`zoom <= 10.8` 선명화)
- [x] **검증**: `npm run check` 통과(**18/18 파일 · 91/91 테스트**, `tsc --noEmit` 0오류, Vite 빌드 + SEO 68페이지), PC(`1280×800`)·태블릿(`768×1024`)·모바일(`390×844`) 시각 검수 콘솔/WebGL/GLSL/4xx/5xx 오류 **0건** *(모바일 미니맵-플레이어 `33px` 여백 확보)*.

## 4.20 M28.7 — AWMC / Barrington Atlas 실측 고대 도로망(`ODbL 1.0`) & 공간 그리드 A* 라우터 *(로컬 체크포인트 — 푸시 승인 대기)*
- [x] **재현 가능 추출 스크립트**: `scripts/build-awmc-road-network.mjs` → `public/data/geography/awmc-roads-network.json`(**1,446개 폴리라인 · 7,190개 정점 · 127.8 kB**, **ODbL 1.0**)
- [x] **공간 그리드 이진 힙 A* 라우터**: `src/utils/routePathing.ts` (`AWMC + ancient-roads.geojson` 통합 캐시, 갈릴리·사해 내수면 관통 방지, `2.25x` 우회 가드, 4개 핵심 경로 `< 150ms`)
- [x] **고대 도로 오버레이 & 출처 표기**: `GeographyOverlayLayer.tsx` 보조 도로망 렌더링 + `AttributionModal.tsx` / 하단 출처 바 `AWMC (ODbL 1.0)` 추가
- [x] **검증**: `npm run check` 통과(**18/18 파일 · 93/93 테스트**), 브라우저 QA 3종(`예루살렘→여리고`, `갈릴리/가버나움` 90° 꺾임 해소, `고대 도로` 레이어) 콘솔/WebGL/GLSL/4xx/5xx 오류 **0건**.
