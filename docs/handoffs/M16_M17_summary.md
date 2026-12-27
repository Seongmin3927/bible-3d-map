# M16 & M17 Handoff Summary — 순수 코드 GLSL 1세기 예루살렘 절차적 3D 엔진

## 1. 작업 범위
- 기존 정적 `.glb` (Colab Blender 파일럿) 뷰어를 순수 코드 기반 **Three.js + 커스텀 GLSL 셰이더 + `InstancedMesh` 절차적 1세기 예루살렘 건축 엔진**으로 전면 교체.
- 사용자 노트북(Intel i3-1315U, 8GB RAM, Intel UHD 내장 그래픽) 환경을 고려해 **단일 WebGL 컨텍스트 유지**, **외부 모델/WASD 다운로드 제거**, **표준 / 시네마틱 실시간 품질 전환** 구현.

## 2. 변경 파일
- `src/components/scene/jerusalemHeightfield.ts` (신규): 연속 해석 + fBM 지형 높이 함수(`getTerrainHeight`), 성전산 방위(`TEMPLE_MOUNT_SKEW_RAD`), 핵심 랜드마크 좌표(`JERUSALEM_LANDMARKS`), 단면 스커트 포함 지형 메시(`buildTerrainGeometry`).
- `src/components/scene/jerusalemShaders.ts` (신규): 커스텀 GLSL 셰이더 6종
  - `createLimestoneTerrainMaterial`: 월드 좌표 석회암 지층·균열·자갈 질감, 골고다 채석장 노출, 기드론 와디, 지수 안개, 세피아
  - `createHerodianAshlarMaterial`: 헤롯식 보스드 애슐러 석재(모르타르·베벨·풍화, `USE_INSTANCING` 지원)
  - `createAtmosphericSkyMaterial`: 레일리/미 산란 하늘, 태양 원반·후광, 이동하는 FBM 구름, 밤하늘 별
  - `createSiloamWaterMaterial`: 다중 파동 노멀, 프레넬 반사, 얕음~깊음 터콰이즈 그라데이션, 애니메이션 수중 코스틱스
  - `createWindOliveFoliageMaterial`: 바람 흔들림 + 역광 투과 잎사귀 (`USE_INSTANCING`)
  - `createAltarSmokeAndEmbers`: GPU `Points` 번제단 연기·불씨 파티클
- `src/components/scene/jerusalemArchitecture.ts` (신규): `buildJerusalemWorld(quality, initialAtmosphere)` — 헤롯 성전(플루티드 코린트 열주, 황금 포도나무 장식, 번제단 경사로·불씨, 로열 스토아, 솔로몬 행각, 훌다 계단, 로빈슨 아치), 안토니아 요새, 성벽/망대, 골고다 채석장 절벽·십자가 3기(`titulus`)·동산 무덤 굴림돌, 실로암 못 4면 계단식 수조·코스틱스 수면·열주, 유대 가옥(표준 550+ / 시네마틱 ~688 `InstancedMesh`), 감람나무·겟세마네 올리브 압착기.
- `src/components/scene/JerusalemSceneViewer.tsx` (수정): GLB/Draco 로더 제거, 즉시 생성, `표준`/`시네마틱` 실시간 토글, 다중 스케일 줌(`12m`~`2600m`), 거리 비례 `WASD`, 지형 충돌 하한, 화면 공간 핫스팟 충돌 방지, 실시간 GLSL 유니폼 동기화, 언마운트/전환 시 `dispose()` + `forceContextLoss()`.
- `src/data/scenes.ts`, `src/data/scenes.test.ts` (수정): `JERUSALEM_LANDMARKS` 기반 시점 6개·핫스팟 7개 동기화 및 연속 높이장 검증 테스트 추가.

## 3. 검증 결과
- `npm run test`: **6개 파일 / 41개 테스트 통과** (`scenes.test.ts` 3개 포함).
- `npm run typecheck`: 통과 (exit 0).
- `npm run build`: 통과 (`JerusalemSceneViewer` 청크 439.09 kB / gzip 110.14 kB).
- 정적 보안·저작권 검사: 위험 API(`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`)·하드코딩 키·무단 개역개정 본문 없음.

## 4. 남은 단계 (M18)
- 새 `dist/`를 서빙하는 `vite preview` 재기동 후 실제 브라우저에서 셰이더 컴파일 오류 0건, 4대 핵심 구도(`감람산 노을`, `헤롯 성전 한낮`, `골고다 노을`, `실로암 못 새벽`), `시네마틱` 전환, `지도로 돌아가기` 복원을 시각 검증.
