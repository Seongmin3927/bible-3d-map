# M27.5 Handoff Summary — 예루살렘 5개 시대 Game-QA 리마스터 & Opus 5.6 멀티모달 검수

- **상태**: Loop #3 중간 체크포인트 **원격 푸시·배포 진행** (Loop #4 및 M28+ 계획 저장: [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md))
- **로컬 커밋 체인** (`origin/main` `670e62a` 기준):
  - `17d465d`..`8dc8b35` (M27)
  - `42b1412` `feat(M27.5): remaster 5 Jerusalem eras to AA game-diorama quality`
  - `7caff22` `fix(M27.5): polish Hulda forecourt, Gihon cliff alcove, palace buttresses & wellheads`
  - `d2d0feb` `fix(M27.5-opus): resolve all 13 P1 and key P2 findings from Opus Loop 1`
  - `f331c1d` `fix(M27.5-opus): hollow Siloam skirt, open Gihon vault arch & Stage B inner clusters`
  - `e6e8c5a` `docs(M27.5): record 2-loop Opus multimodal Game-QA audit & local checkpoint`
  - `49a2364` `fix(M27.5-opus): resolve all 6 P1 & key P2 findings for Loop 3 PASS`
  - `4341ad2` `fix(M27.5-opus): level Siloam terrace pad so sunken pool stays unburied`
- **상세 감사 원문**: [M27_5_opus_game_qa_report.md](./M27_5_opus_game_qa_report.md)
- **이후 진행 방향·로드맵**: [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md)

## 1. 10장 최종 검수 캡처 매핑 (`1280×800`)

| 캡처 (`m275_qa/`) | 빌드 | 핵심 확인 내용 | Loop #3 판정 요약 |
|---|---|---|---|
| `qa_1_david_palace_closeup.png` | `49a2364` | 다윗 궁전 계단·기둥·계단식 석조 | 계단 연속·무간극 해결 *(우측 계단식 석조 UV 4배 늘어짐 신규 P1)* |
| `qa_extra_palace_landing.png` | `49a2364` | 궁전 중간 참 접합 근접 | 틈 제거·도로 접속 확인 *(가옥 흰 회벽·상자 기단·출입문 기준고 P1)* |
| `qa_3_david_city_slope.png` | `49a2364` | 다윗성 경사면·기혼 샘 | 양쪽 도로 정렬 개선 *(주택 간 빈 흙면·독립 박스형 배치 P1)* |
| `qa_2_herod_se_wall_road.png` | `49a2364` | 헤롯 AD 30 남동 외성벽·훌다·기드론길 | 계단·보우타이 제거 개선 *(테라스 벽체 단차·순례길 미연결 P1)* |
| `qa_extra_hulda_closeup.png` | `49a2364` | 훌다 테라스·계단·미크베 근접 | 디딤판·측벽·미크베 가독성 개선 *(계단 발치 흙 띠·테라스 4 차단 P1)* |
| `qa_4_solomon_gihon_slope.png` | `49a2364` | 솔로몬 경사면·기혼 절벽/아치 | 18m 둔덕 완전 제거·아치 개방 *(절벽 3박스 텍스처 P2, 도심 밀도 P1)* |
| `qa_8_solomon_temple_closeup.png` | `49a2364` | 솔로몬 제1성전 영웅 샷 | 최고 완성도 프레임: 오목 화로·경사 램프·놋바다+받침·12놋소·물두멍 10개 |
| `qa_5_hezekiah_siloam_wall.png` | `4341ad2` | 히스기야 실로암 못(터널 OFF) | 수몰 없는 지면 레벨 수조 완성 *(내부 밀도 5채/ha 수준 P1)* |
| `qa_6_hezekiah_tunnel_on.png` | `4341ad2` | 히스기야 터널 투시 ON | 실로암→우물통 2개→기혼 경로 명쾌 *(지표 위 호스 느낌 P2)* |
| `qa_7_nehemiah_city_gihon.png` | `4341ad2` | 느헤미야 전경·실로암·비계·폐허·성전 | 실로암 평탄화·성벽 노이즈 완화 *(수조 모서리 인접 가옥·비계 3곳·성전 뜰 명도 P2)* |

## 2. HUD 텔레메트리 & `npm run check` (`4341ad2`)
- **`npm run check`**: `validate:content` 60장소(0경고) · **17/17 파일, 77/77 테스트 통과** · `tsc --noEmit` 0오류 · Vite 빌드/SEO 정상
- **브라우저 검증**: 10장 전 샷 `1280×800` (1.6 비율), 콘솔/WebGL/GLSL/404 오류 **0건**

| 시대 | 삼각형 (`standard`) | 드로우콜 (`< 80`) | 빌드 기준 |
|---|---:|---:|---|
| 다윗 (BC 1000) | 108,646 tris | 36 dc | `49a2364` |
| 솔로몬 (BC 950) | 129,686 tris | 53 dc | `49a2364` |
| 히스기야 (BC 701, OFF / ON) | 173,412 / 174,692 tris | 54 / 55 dc | `4341ad2` |
| 느헤미야 (BC 445) | 121,604 tris | 36 dc | `4341ad2` |
| 헤롯 (AD 30) | 412,548 tris | 78 dc | `49a2364` |

## 3. Opus 5.6 멀티모달 Game-QA 추이
- **Loop #1 (`7caff22`)**: `5.95 / 10` (`FAIL` · `0 P0` · `13 P1` · `14 P2`)
- **Loop #2 (`d2d0feb` + `f331c1d`)**: `6.56 / 10` (`FAIL` · `0 P0` · `6 P1` · `14 P2`)
- **Loop #3 (`49a2364` + `4341ad2`)**: **`6.98 / 10`** (`FAIL` · `0 P0` · **`4 P1`** · `14 P2`)

### 잔여 P1 4건 (8.5/10 달성을 위한 Loop #4 핵심 범위)
1. **도시 밀도/연립 블록** (`sharedHouseKit.ts:397-461`, `hezekiahWorld.ts:280`) — 히스기야 31.6ha에 165채(~5채/ha, 점유율 3~4%); 공유 벽체·안뜰을 가진 **4~8채 연립 블록** + 마모 흙바닥/골목/테라스 옹벽 + 내부 저디테일 LOD 도입
2. **가옥 기단·출입문 기준고·회벽 톤** (`sharedHouseKit.ts:99,104-126`, `davidWorld.ts:93`) — 출입문 앞 지반 기준 바닥 높이 설정(하향부 계단식 확장), `#dcd2be` 회벽 텍스처·톤 다운으로 상자 느낌 제거
3. **훌다 테라스-계단-순례길 연결** (`jerusalemArchitecture.ts:526,1497-1519`) — 계단 발치·테라스 단일 공유 높이 적용, 흙 띠 포장 메우기, 테라스 4/난간에 순례길 폭 계단 개구
4. **[신규] 다윗 계단식 석조 구조물 UV** (`sharedRocks.ts:161-188`) — 미터 기준 XY UV 적용(4배 판자 늘어짐 해소), 직선 모서리 분절 및 얕은 석재 켜 세분화
