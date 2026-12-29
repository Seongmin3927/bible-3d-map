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
