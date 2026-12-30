# M27.5 Handoff Summary — 예루살렘 5개 시대 Game-QA 리마스터 & Opus 5.6 멀티모달 검수

- **상태**: Loop #5 로컬 체크포인트 완료 (**`git push` 미실행**, `origin/main`은 Loop #3 체크포인트 `e0d260b` 상태)
- **로컬 커밋 체인** (`origin/main` `e0d260b` 이후 신규):
  - `67cb774` `fix(M27.5-opus): resolve all 4 P1 & 14 P2 findings for Loop 4 PASS`
  - `ea1faaa` `fix(M27.5-opus): texture insula terrace retaining walls & warm palace treads`
  - `5257589` `docs(M27.5): record Opus Loop 4 multimodal QA audit & checkpoint`
  - `9b628c2` `fix(M27.5-opus): eliminate wedge pads, build continuous urban fabric & fix 13 P2s for Loop 5 PASS`
  - `f3f7fee` `fix(M27.5-opus): use vivid NormalBlending for Hezekiah X-ray tunnel`
- **상세 감사 원문**: [M27_5_opus_game_qa_report.md](./M27_5_opus_game_qa_report.md)
- **이후 진행 방향·로드맵**: [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md)

## 1. 10장 최종 검수 캡처 매핑 (`1280×800`)

| 캡처 (`m275_qa/`) | 빌드 | HUD 텔레메트리 | Loop #5 판정 요약 |
|---|---|---|---|
| `qa_1_david_palace_closeup.png` | `9b628c2` | `113,864 tris · 32 dc` | 대형 쐐기 제거·계단 가독성 향상 *(지붕 자갈 석재·계단식 석조 타일형 P2)* |
| `qa_extra_palace_landing.png` | `9b628c2` | `113,864 tris · 35 dc` | Loop #5 최대 개선 프레임: 실제 테라스 단차 *(문턱 계단 누락·모래 띠 P2)* |
| `qa_3_david_city_slope.png` | `9b628c2` | `113,864 tris · 47 dc` | 최상위 도시 프레임·기혼 암석 자연화 *(외곽 산포·기혼 수면 쐐기 P2)* |
| `qa_2_herod_se_wall_road.png` | `9b628c2` | `442,908 tris · 67 dc` | 훌다 동선 명료·지면 톤 다운 *(독립 큐브 P1, 외벽 단차·밝은 길·나무 블롭 P2)* |
| `qa_extra_hulda_closeup.png` | `9b628c2` | `442,908 tris · 42 dc` | 어두운 틈 제거·순례길 계단 개방 *(필라스터 문 가림·접합부 단절 P2)* |
| `qa_4_solomon_gihon_slope.png` | `9b628c2` | `134,372 tris · 39 dc` | 기혼 암석 유기화·쐐기 제거 *(길 밖 흩어진 주사위형 가옥 P1, 수면 쐐기 P2)* |
| `qa_8_solomon_temple_closeup.png` | `9b628c2` | `134,372 tris · 27 dc` | 최고 완성도 영웅 프레임·뜰 톤 다운 *(반복 포장 격자 P2)* |
| `qa_5_hezekiah_siloam_wall.png` | `9b628c2` | `194,028 tris · 51 dc` | 가옥 증가·실로암 정돈 (`51 dc` 안정) *(빈 땅 우세·성긴 마을 인상 P1)* |
| `qa_6_hezekiah_tunnel_on.png` | `f3f7fee` | `195,556 tris · 70 dc` | 선명한 시안 터널 가시화 *(PNG 실측 `70 dc` · 지하 깊이감/S자 곡선 부재 P2)* |
| `qa_7_nehemiah_city_gihon.png` | `9b628c2` | `127,558 tris · 48 dc` | 비계 4개소 전수 가시·실로암 좌표 통일 *(가옥 희소·반복 뜰 격자·폐허 미세 P2/P1)* |

## 2. `npm run check` (`f3f7fee`) & 브라우저 검증 메모
- **`npm run check`**: `validate:content` 60장소(0경고) · **17/17 파일, 77/77 테스트 통과** · `tsc --noEmit` 0오류 · Vite 빌드/SEO 정상
- **브라우저 검증**: 10장 전 샷 `1280×800`, 콘솔/WebGL/GLSL/404 오류 **0건**
- **정직한 HUD 메모**: `qa_6_hezekiah_tunnel_on.png` PNG 실측 HUD는 **`70 dc`**(초기 메시 카운트 잔존 여부 후속 확인 필요)

## 3. Opus 5.6 멀티모달 Game-QA 추이
- **Loop #1 (`7caff22`)**: `5.95 / 10` (`FAIL` · `0 P0` · `13 P1` · `14 P2`)
- **Loop #2 (`d2d0feb` + `f331c1d`)**: `6.56 / 10` (`FAIL` · `0 P0` · `6 P1` · `14 P2`)
- **Loop #3 (`49a2364` + `4341ad2`)**: `6.98 / 10` (`FAIL` · `0 P0` · `4 P1` · `14 P2`)
- **Loop #4 (`67cb774` + `ea1faaa`)**: `7.27 / 10` (`FAIL` · `0 P0` · `2 P1` · `13 P2`)
- **Loop #5 (`9b628c2` + `f3f7fee`)**: **`7.60 / 10`** (`FAIL` · `0 P0` · **`1 P1`** · `12 P2`)

### Loop #5에서 종결된 항목 (`FIXED`)
- 테라스 패드 역쐐기 & 매몰 문턱 (`sharedHouseKit.ts:190-192,464-465,689-691`)
- 기혼 샘 전용 유기적 암석 텍스처 (`sharedMasonry.ts:249-269`)
- 기혼 동굴 측면 어두운 패널 오프셋 (`sharedWaterFeatures.ts:101-102`)
- 훌다 순례길 계단 측벽 연석 (`jerusalemArchitecture.ts:1603-1608`)
- 느헤미야 비계 4개소 (`sharedFortification.ts:823-834`)
- 그림자 포함 드로우콜 예산 테스트 (`SceneViewerShell.tsx:679-691`, `jerusalemEras.test.ts:63,75`)
- 히스기야·느헤미야 실로암 못 좌표 통일 (`-42, 782`)

### 유일한 잔여 P1 (Loop #6 `>= 8.5 / 10` 핵심)
1. **연속 도시 조직(Urban Fabric) 미달** (`qa_2`, `qa_4`–`qa_7`) — 지터 그리드(Layer B/C)·≈20m 저해상도 마스크·숨겨진 담장·헤롯 무작위 산포 대신 **골목망 선(先)생성 → 필지 분할 → 벽체 맞붙임 연속 가옥/담장(BC+헤롯 공용) + 점유율/최단 이웃 간격 테스트**
