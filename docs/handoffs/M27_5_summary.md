# M27.5 Handoff Summary — 예루살렘 5개 시대 Game-QA 리마스터 & Opus 5.6 멀티모달 검수

- **상태**: Loop #4 로컬 체크포인트 완료 (**`git push` 미실행**, `origin/main`은 Loop #3 체크포인트 `e0d260b` 상태)
- **로컬 커밋 체인** (`origin/main` `e0d260b` 이후 신규):
  - `67cb774` `fix(M27.5-opus): resolve all 4 P1 & 14 P2 findings for Loop 4 PASS`
  - `ea1faaa` `fix(M27.5-opus): texture insula terrace retaining walls & warm palace treads`
- **상세 감사 원문**: [M27_5_opus_game_qa_report.md](./M27_5_opus_game_qa_report.md)
- **이후 진행 방향·로드맵**: [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md)

## 1. 10장 최종 검수 캡처 매핑 (`1280×800`)

| 캡처 (`m275_qa/`) | 빌드 | 핵심 확인 내용 | Loop #4 판정 요약 |
|---|---|---|---|
| `qa_1_david_palace_closeup.png` | `ea1faaa` | 다윗 궁전 계단·12단 계단식 석조 | `23m` 완만 계단·UV 늘어짐 제거 *(위에서 디딤판 밝음 P2, 패드 역쐐기 P1)* |
| `qa_extra_palace_landing.png` | `ea1faaa` | 궁전 참·연립 테라스 근접 | 따뜻한 회벽·가독성 좋은 계단 *(단일 박스 패드 역쐐기·하향 문턱 매몰 가능성 P1)* |
| `qa_3_david_city_slope.png` | `ea1faaa` | 다윗성 경사면·12단 석조·기혼 | 최고 실루엣 *(기혼 벽돌 패턴 P2, 패드 역쐐기 P1)* |
| `qa_2_herod_se_wall_road.png` | `67cb774` | 헤롯 AD 30 남동 외성벽·훌다·기드론길 | 훌다 단일 동선 완성 *(헤롯 독립 큐브 P1, 외성벽 단차·오솔길 P2)* |
| `qa_extra_hulda_closeup.png` | `67cb774` | 훌다 테라스·11m 포털·10.4m 순례길 계단 | 발치 모래 절단 제거·포털 개구 완성 *(순례길 측벽 단차 P2)* |
| `qa_4_solomon_gihon_slope.png` | `ea1faaa` | 솔로몬 경사면·연립·기혼 절벽 | 암석 부피·깊은 아치 개선 *(벽돌 질감 바위 P2, 쐐기 패드·블록 간극 P1)* |
| `qa_8_solomon_temple_closeup.png` | `67cb774` | 솔로몬 제1성전 영웅 샷 | 최고 완성도 프레임: 램프 측벽/UV 정합 *(외곽 뜰 밝음/반복 격자 P2)* |
| `qa_5_hezekiah_siloam_wall.png` | `ea1faaa` | 히스기야 실로암 못(터널 OFF) | 실로암 36m 이격·가옥 확대 *(모래 위 섬 배치 P1, 일시적 112 dc 표기)* |
| `qa_6_hezekiah_tunnel_on.png` | `ea1faaa` | 히스기야 지하 터널 투시 ON | 연속 X-ray 곡선·수직 우물통 *(지하 깊이감/단면 표현 P2)* |
| `qa_7_nehemiah_city_gihon.png` | `ea1faaa` | 느헤미야 전경·실로암·비계·폐허·성전 | 실로암 이격·폐허 톤 개선 *(비계 1곳만 선명·성전 뜰 밝음 P2)* |

## 2. HUD 텔레메트리 (실측 WebGL `renderer.info.render.calls`) & `npm run check` (`ea1faaa`)
- **`npm run check`**: `validate:content` 60장소(0경고) · **17/17 파일, 77/77 테스트 통과** · `tsc --noEmit` 0오류 · Vite 빌드/SEO 정상
- **브라우저 검증**: 10장 전 샷 `1280×800`, 콘솔/WebGL/GLSL/404 오류 **0건**

| 시대 | 삼각형 (`standard`) | 실측 GPU `dc` | 빌드 기준 |
|---|---:|---:|---|
| 다윗 (BC 1000) | 104,496 tris | 27–43 dc | `ea1faaa` |
| 솔로몬 (BC 950) | 123,216–123,636 tris | 28–56 dc | `67cb774` / `ea1faaa` |
| 히스기야 (BC 701, OFF / ON) | 178,300 / 179,804 tris | 55 steady (112 transient) / 44 dc | `ea1faaa` |
| 느헤미야 (BC 445) | 116,566 tris | 43 dc | `ea1faaa` |
| 헤롯 (AD 30) | 413,328 tris | 46–68 dc | `67cb774` |

## 3. Opus 5.6 멀티모달 Game-QA 추이
- **Loop #1 (`7caff22`)**: `5.95 / 10` (`FAIL` · `0 P0` · `13 P1` · `14 P2`)
- **Loop #2 (`d2d0feb` + `f331c1d`)**: `6.56 / 10` (`FAIL` · `0 P0` · `6 P1` · `14 P2`)
- **Loop #3 (`49a2364` + `4341ad2`)**: `6.98 / 10` (`FAIL` · `0 P0` · `4 P1` · `14 P2`)
- **Loop #4 (`67cb774` + `ea1faaa`)**: **`7.27 / 10`** (`FAIL` · `0 P0` · **`2 P1`** · `13 P2`)

### 잔여 P1 2건 (Loop #5 `>= 8.5 / 10` 달성을 위한 핵심)
1. **테라스 패드 역쐐기 & 문턱 매몰 가능성** (`sharedHouseKit.ts:378-397,491-493,534-537`) — 등고선 추종 2~4단 스텝(노출 `<=1.5m`) 선(先)생성, 패드 높이 기준 주택 배치, `max(padY, terrainY)` 문턱 검증
2. **연속 도시 조직(Urban Fabric) 재설계** (`sharedHouseKit.ts:507-538`, `hezekiahWorld.ts:300`, `jerusalemArchitecture.ts:1857,1882-1893`) — 도로/골목망 기반 연속 블록·담장/마당·다져진 흙바닥 지형 마스크 + 내부 인스턴싱 저디테일 가옥(헤롯 포함)
