# M22 완료 요약 — Opus 5.6 독립 감사 `[P0]` 12건 전면 수정

- **일자**: 2026-12-29
- **근거 리포트**: [M22_opus_audit_report.md](./M22_opus_audit_report.md) (`claude-opus-5-6`, `SESSION_ID: 3af6ef86-be17-4df6-a040-c73de9588e55`)
- **상태**: 로컬 검증 및 커밋 완료 (**원격 GitHub 푸시 미실행 — 사용자 승인 대기**)

## 핵심 수정 내용 (`01–12`)

| ID | 대상 | 수정 요약 |
|---|---|---|
| `01` | 성전산 평탄화 | `worldToTempleMount()` 역회전 단일화 → 북동 모서리 `(140, -224)` 지면 `126.17m`로 정상화 |
| `02` | 동문(수산문) | 쌍둥이 탑 하단을 `tmBase`까지 연장, 문턱 `tmTop - 20`, 외부 참 및 2단 꺾임 계단(`mAshlar` 통일, 단높이 `<= 0.44m`) |
| `03` | 기드론 길 | 모서리를 완만히 라운딩한 다중 스위치백 오솔길(`sampleKidronPathPoints()`, 단차 `<= 0.45m`)로 동문 계단 하단 ↔ 겟세마네 서문 연결 |
| `04` | 훌다 계단 | 상단 참을 문턱(`tmTop - 22.5`)에 맞춰 남쪽 5개 아치 문 완전 노출, 연속 석축 계단(`mAshlar`)으로 순례의 길 북단(`z=256`) 직결 |
| `05` | 안토니아 요새 | 본체+4탑+깃발을 `-8°` `antoniaGroup`으로 묶고 회전 4모서리 최저 지면(`103.79m`) `-6m`까지 연장 매립 |
| `06` | 순례의 길 | `samplePilgrimageRoadPoints()` 높이 적응형 분할(단차 `<= 0.45m`, 폭 `8.0m`) |
| `07` | 실로암 못 | 내측 `-2.6m` 굴착 + `SILOAM_TERRACE_Y = 22.0` 분리, 사방 광장 `+3.6m`(4면 프레임), 북동 기혼 샘 `4.6m` 수로 절개 및 경사 유수, 북쪽 열주 `+4.4m` 기단 접지 |
| `08` | 남동 외성벽 | 끝점 `[142, 230]` → **`[107.5, 241.3]`** (성전산 남동 모서리 직결) |
| `09` | 미문·행각 | 동벽 `length 43` `±32.5`(양옆 3m 틈 제거), 황금 문짝 `womenY` 접지, 솔로몬 행각 간섭 기둥 제거 |
| `10` | 성전산 상부 | 로빈슨 아치(`w=28, x=-152`), 로열 스토아 지붕 `z=163` 연장, 서·북 행각 외벽 추가 및 서측 북단 트림, 소레그 4면 완성, 성소 안쪽 기둥 `±16` 및 엔타블러처(`+51.2..+61.6`), 휘장 `27.4m` 접지, 번제단 쐐기형 솔리드 계단 경사로 |
| `11` | 가옥·차양·나무 | 가옥-가옥 및 `wallPath` 충돌 회피, 옥상 차양 4기둥(`houseAwningPostMats`), 겟세마네 올리브나무 48그루 회전 담장 내(`[-40, +40]`) 제한 |
| `12` | 동산 무덤 | 굴림돌 `rotation.z = +0.45` 및 지면 접지, `JERUSALEM_LANDMARKS.tomb` `[-587, y+8, -17]` 동기화 |

## 실측 성능 및 검증 결과
- **지오메트리 통계**: `표준 209,982 tris · 222 draw calls` / `시네마틱 290,144 tris · 222 draw calls` (M21 대비 드로우콜 **9개 감소**: `231 → 222`)
- **자동 검증**:
  - `npm run test`: `6개 파일 / 45개 통과` (역변환 왕복·북동 모서리 평탄화·실로암 굴착·무덤 동기화·도로 단차 `<= 0.55m` 회귀 테스트 추가)
  - `npm run typecheck`: 통과 (`0 errors`)
  - `npm run build`: 통과 (`JerusalemSceneViewer-CXON96ID.js`, `460.62 kB` / gzip `117.52 kB`)
  - 보안/저작권 정적 스캔: `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`new Function`/`NKRV`/`개역개정` 검출 **0건**
- **브라우저 시각 검증 (`http://localhost:4173/`, `1280×800`)**:
  - 콘솔 / Page / WebGL / GLSL 오류 **0건**, HTTP 실패 **0건** (지도→3D 전환 시 취소된 MapLibre 타일 1건 제외)
  - 검증 스크린샷(아티팩트 폴더): `m22_eastern_gate_kidron.png`, `m22_temple_day.png`, `m22_temple_overhead.png`, `m22_hulda_wall_pilgrim.png`, `m22_pilgrim_road_siloam.png`, `m22_siloam_spillway.png`, `m22_tomb_rolling_stone.png`, `m22_antonia_nw.png`
- **동시 UI 변경 보존**: 병렬 적용된 Apple 스타일 HUD 리디자인(`f911903`) 일체 변경 없음

## 다음 단계 제안 (사용자 확인 후 진행)
1. **`M23` `[P1]` 셰이더·그림자·성능·접근성 개선** (Opus 감사 항목 `13–18`: 커스텀 GLSL 그림자 청크 + `<tonemapping_fragment>`/`<colorspace_fragment>`, 그림자 near/far·bias·280단계 거리 기준 조정, 기와 월드 UV, `shadowMap.autoUpdate=false`, `webglcontextlost`, UI 접근성 보완)
2. **`M22` 원격 GitHub 푸시 / Cloudflare Workers 자동 재배포**
3. **`M24` `[P2]` 고증 확장** (회칠한 돌 제단, 안토니아→성전 계단, 베데스다 못, 헤롯 궁, 미크베군, 기드론 무덤군, 선택형 *Parah* 3:6 교각 토글)
