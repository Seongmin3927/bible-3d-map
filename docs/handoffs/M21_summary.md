# M21 Handoff Summary — 1세기 예루살렘 3D `[P2]` 성경·고고학 고증 확장

> 기준 문서: `docs/handoffs/M19_jerusalem_3d_review_plan.md` §3 (`[P2]`)

## 1. 작업 범위
- **`[P2 3-1]` 헤롯 성전 고증 확장 (`jerusalemTextures.ts`, `jerusalemArchitecture.ts`)**:
  - 성소 포디움 동쪽 폭을 조정해 번제단과 여유 공간을 두고, **성소 앞 12계단**을 `tmStepMatrices`(`InstancedMesh`)에 추가.
  - 평면 문짝을 안으로 파인 현관 포치로 바꾸고, 요세푸스 기록(*Wars* 5.212) 기반 절차적 `CanvasTexture`(**바벨론산 외부 휘장**: 청·자·홍·백·금 직조 + 세로 주름)를 배치.
  - 내정을 2단 계층(**제사장/이스라엘의 뜰** + **여인의 뜰** + 4모서리 방 + **니카노르 반원 15계단** + **미문** + 외곽 4계단)으로 분리하고 솔로몬 행각과의 간섭 없음을 확인.
  - 성전산 동쪽 성벽에 **동문(수산문)** 쌍둥이 탑·쌍아치를 추가하고, 기드론 골짜기를 건너 겟세마네 서쪽 출입구까지 이어지는 **기드론 계단 돌길**을 `roadSlabMatrices`에 연결.
- **`[P2 3-2]` 실로암 못 고고학 확장 & 순례의 길 전체 연결 (`jerusalemHeightfield.ts`, `jerusalemArchitecture.ts`)**:
  - **사다리꼴 수조(`74→86 × 56m`)** + 3면 **상부 5계단·평지 참·하부 5계단**(`siloamStepMatrices`, 1 draw call) + 남쪽 댐 벽 + 전용 사다리꼴 수조 바닥/수면 메시(`createTrapezoidPlaneGeometry`).
  - 동북쪽 모서리에 **히스기야 터널 / 기혼 샘 유입구** 아치와 배수 수로 추가.
  - `getPilgrimageRoadX(z)` 공통 함수를 신설해 실로암(`z=768`)에서 남쪽 훌다 계단(`z=256`)까지 **연속 순례의 길(42세그먼트, `roadSlabMatrices` 통합)**을 완성하고, 가옥 배치 시 `15m` 도로 여백을 확보.
- **`[P2 3-3]` 겟세마네 고도 감각 조율 (`jerusalemHeightfield.ts`)**:
  - 기드론 협곡·감람산 정상 고도 불변식은 그대로 유지하면서 겟세마네 `(395, -145)` 주변에 완만한 올리브 테라스 숄더를 적용해 성전산과의 고도 차를 완화.
- **`DBG-011` (`docs/DEBUG_LOG.md`)**:
  - 실로암 못 평탄화 상대 좌표 오타(`sx`/`sz`), 사다리꼴 동·서 계단 회전 부호(`side * slopeAngle`), 수면 파동 클리핑(`1.96 ± 0.16m` vs `st=4: 2.24m`, `st=5: 1.72m`)을 1차 검증 직후 교정하고 재검증 완료.

## 2. 검증 결과
- `npm run test`: **6개 파일 / 43개 테스트 통과** (`scenes.test.ts`에 겟세마네 고도 조율 및 순례의 길 연결 검증 추가).
- `npm run typecheck`: 통과 (exit 0).
- `npm run build`: 통과 (`JerusalemSceneViewer-DQfIzaQ9.js` `457.35 kB` / gzip `116.25 kB`).
- **브라우저 시각 검증 (`http://localhost:4173/`, `1280×800`)**:
  - 콘솔·WebGL·GLSL 셰이더 오류 **0건**, 에셋 HTTP 오류 **0건**.
  - 렌더 통계(`표준`): **`193,480 tris · 231 draw calls`** (모든 계단·도로를 `InstancedMesh`에 통합해 M20 `235`보다 오히려 감소!).
  - `헤롯 성전`, `감람산 시선(동문)`, `실로암 못(최종 1컷 재검증)`, `겟세마네(기드론 돌길)`, `전체 조감(순례의 길)` 스크린샷 검수 완료 (`m21_*.png`).

## 3. 커밋 범위 및 주의 메모
- 본 커밋은 **로컬 전용**(`git push` 보류)이며, 작업 트리에 별도로 존재하던 UI 스타일 변경 파일(`index.html`, `src/App.tsx`, `src/index.css`, `src/components/panel/*`, `JerusalemSceneViewer.tsx` 등)은 **스테이징하지 않고 그대로 보존**함.
