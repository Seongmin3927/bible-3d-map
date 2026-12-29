# M20 Handoff Summary — 1세기 예루살렘 3D `[P0]` 수학·접지 교정 & `[P1]` 시각 퀄리티 고도화

> 기존 `M19` 커밋(`46dfc25`, `e64fd08`, `4873201`: GitHub/Cloudflare Workers Static Assets 배포)과 구분해 `M20`으로 기록합니다.  
> 기준 문서: `docs/handoffs/M19_jerusalem_3d_review_plan.md`

## 1. 작업 범위 (`P0` + `P1`, 단일 Orchestrator)
- **`[P0 1-1]` 성전산 좌표계 단일화 & 번제단 정렬 (`jerusalemHeightfield.ts`, `jerusalemArchitecture.ts`)**:
  - `TEMPLE_COURT_X`, `TEMPLE_COURT_Z`, `TEMPLE_SANCT_X`, `TEMPLE_ALTAR_X` 및 오른손 `rotation.y` 정식 공식 `templeMountToWorld` 단일 export.
  - `altarOrigin`(`courtY + 11.2`)·`altarLight`(`courtY + 17.5`)·`siloamWaterY`(`siloamBaseY + 1.85`) 동기화 → 기존 `8.68m` 북쪽 이탈을 `0.00m`로 해소.
- **`[P0 1-2]` 실로암 못 수면-계단 밀착 & 북쪽 열주 접지 (`jerusalemArchitecture.ts`)**:
  - 4단 동심원 계단을 광장 상단(`-0.2m`)까지 solid 연장(`topY = 3.4/2.5/1.6/0.7`), 젖은 석판 수조 바닥(`mPoolBed`) 추가.
  - 수면 크기 `(80×56m)`·높이 `1.85m` 조정으로 사방 `2.8m` 빈틈 제거(위 2단 건조 노출, 아래 2단 침수).
  - 북쪽 열주 하단에 연속 스타일로베이트(`-0.2 ~ +2.0m`)를 신설해 7개 기둥 및 상부 엔타블러처·기와 지붕을 오차 없이 접지.
- **`[P0 1-3]` 겟세마네 담장 4면 분할 & 압착기 접지 (`jerusalemArchitecture.ts`)**:
  - 급경사 지형을 따라 `~12m` 세그먼트(서쪽 출입구 개구부 포함)로 분할해 각 구간 `minY - 6.0 ~ maxY + 3.6`으로 매립·돌출 계산 후 기존 `wallMatrices`(`InstancedMesh`)에 통합(드로우콜 증가 **0개**).
  - 올리브 압착기는 4방 지형 최솟값 기반 석조 기단(`pressMinY - 2.0 ~ pressGroundY + 1.4`) 위에 맷돌을 접지.
- **`[P1 2-1]` 절차적 PMREM 환경맵 (`JerusalemSceneViewer.tsx`, `jerusalemShaders.ts`)**:
  - `RoomEnvironment` + `PMREMGenerator`로 마운트 시 **1회만** 생성하고 `roomEnv.dispose()` 즉시 호출.
  - 시간대 전환 시에는 `scene.environmentIntensity`만 갱신(`day 0.75 / dawn 0.58 / sunset 0.65 / night 0.20 / sepia 0.52`), 언마운트 시 `envRT.dispose()`·`pmremGenerator.dispose()` 명시 실행.
- **`[P1 2-2]` 대리석·기와 절차적 `CanvasTexture` (`jerusalemTextures.ts` 신규, `jerusalemArchitecture.ts`)**:
  - `MeshStandardMaterial`을 유지해 `receiveShadow`와 PMREM 반사가 그대로 동작하도록 `256×256` 결정적 `CanvasTexture`(`map`/`bumpMap`/`roughnessMap`, headless `document` 가드 포함) 적용.
  - `mGold`(`metalness 0.9, roughness 0.22, envMapIntensity 1.35`)·`mBronze`(`metalness 0.8, roughness 0.36, envMapIntensity 1.15`) 반사 최적화.
- **`[P1 2-3]` 텍셀 스냅 근접 그림자 (`JerusalemSceneViewer.tsx`)**:
  - `scene.add(sun.target)`, `bias: -0.0004`, `normalBias: 0.08`, 3단계 절두체(`sc = 280 / 540 / 1120`, `±35m` 히스테리시스).
  - 광원 공간 텍셀 단위(`(sc * 2) / shadowSize`) 스냅 및 이동 임계치 적용으로 떨림 없이 근접 그림자 해상도 최대 4배 향상.
  - 기존 `pixelRatio` 정책(`standard 1.5 / cinematic 2.0`) 유지.

## 2. 검증 결과
- `npm run test`: **6개 파일 / 42개 테스트 통과** (`scenes.test.ts`에 `templeMountToWorld` 회전 정합 및 번제단 중심 정렬 회귀 테스트 추가).
- `npm run typecheck`: 통과 (exit 0).
- `npm run build`: 통과 (`JerusalemSceneViewer-DEvJWsWp.js` `451.23 kB` / gzip `113.67 kB`, 기존 대비 `+3.0 kB` gzip).
- 정적 보안·저작권 검사: 하드코딩 키·위험 DOM API·무단 개역개정판 본문 **0건**.
- **브라우저 시각 검증 (`http://localhost:4173/`, `1280×800`)**:
  - 콘솔·WebGL·GLSL 셰이더 오류 **0건**, 에셋 HTTP 오류 **0건** (화면 전환 시 MapLibre 타일 취소 `ERR_ABORTED` 외 없음).
  - 렌더 통계: `표준` **`188,766 tris · 235 draw calls`** / `시네마틱` **`272,110 tris · 235 draw calls`** (M18 `234` 대비 `+1` draw call — 실로암 수조 바닥·압착기 기단/맷돌 반영, 겟세마네 담장 0개 증가).
  - `헤롯 성전 + 한낮(표준/시네마틱)`, `실로암 못 + 새벽`, `겟세마네 + 한낮(상단/사선) · 밤하늘`, `지도로 돌아가기` 캡처 검수 완료 (`m20_*.png`).

## 3. 보류 사항 (사용자 확인 필요)
- **원격 GitHub 푸시 (Cloudflare Workers 자동 재배포)**: 본 단계는 **로컬 커밋까지만** 수행했으며 `git push`는 보류 상태.
- **`[P2]` 고증 확장 (`M19_jerusalem_3d_review_plan.md` §3)**: 성소 12계단·외부 휘장, 여인의 뜰 계층화, 동문/수산문, 실로암 사다리꼴·기혼 샘 유입구·순례의 길 전체 연결, 겟세마네 고도 감각 조율 — 진행 여부 확인 대기.
