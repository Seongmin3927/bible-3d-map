# M27.5 Handoff Summary — 예루살렘 5개 시대 Game-QA 리마스터 & Opus 5.6 멀티모달 검수

- **상태**: 로컬 체크포인트 완료 (**`git push` 미실행**, 2-루프 자동 상한 도달)
- **로컬 커밋 체인** (`origin/main` `670e62a` 기준):
  - `17d465d`..`8dc8b35` (M27)
  - `42b1412` `feat(M27.5): remaster 5 Jerusalem eras to AA game-diorama quality`
  - `7caff22` `fix(M27.5): polish Hulda forecourt, Gihon cliff alcove, palace buttresses & wellheads`
  - `d2d0feb` `fix(M27.5-opus): resolve all 13 P1 and key P2 findings from Opus Loop 1`
  - `f331c1d` `fix(M27.5-opus): hollow Siloam skirt, open Gihon vault arch & Stage B inner clusters`
- **상세 감사 원문**: [M27_5_opus_game_qa_report.md](./M27_5_opus_game_qa_report.md)

## 1. 사용자 제보 6장 Before → After 매핑 (`1280×800`)

| 사용자 제보 이미지 | 핵심 결함 | 대응 캡처 (`m275_qa/`) | 현재 상태 |
|---|---|---|---|
| `media_1798598075704` | 다윗 백향목 궁 4기둥 부유·망대 UV 늘어짐 | `qa_1_david_palace_closeup.png` | 기둥 6개 접지·세계 좌표 UV 망대·필라스터/버팀벽 해결 *(계단 중간 참 0.6m 틈 보정 대기)* |
| `media_1798598075903` | 헤롯 AD 30 남동 성벽 파단·쐐기 주택 | `qa_2_herod_se_wall_road.png` | 남동 성벽 보루 봉합·2단 기단 가옥·테라코타 지붕 4% 해결 *(훌다 테라스 정합 보정 대기)* |
| `media_1798598076188` | 다윗성 만화 박스(`· ▭ ·`)·빈 경사면 | `qa_3_david_city_slope.png` | 6종 복합 주택·세이지 올리브나무·연속 계단식 도로 구현 *(도로별 균등 배분 대기)* |
| `media_1798598076199` | 솔로몬 기혼 샘 파란 원반·흰 잡석 | `qa_4_solomon_gihon_slope.png` | 5개 아치 석재·열린 동굴 입구·물결 수조·관목 해결 *(18m 기혼 둔덕 지형 보정 대기)* |
| `media_1798598076208` | 히스기야 부유 매트리스·시안 큐브·성벽 밖 집 | `qa_5_hezekiah_siloam_wall.png`, `qa_6_hezekiah_tunnel_on.png` | 4면 중공 실로암 수면 복구·우물구 2개·프레넬 터널 투시 ON/OFF·전 주택 성벽 내부 검증 *(22.8m 최소 림 제거 대기)* |
| `media_1798598076253` | 느헤미야 성긴 경사면·원반 기혼 샘 | `qa_7_nehemiah_city_gihon.png` | 패치 성벽 노이즈 완화·L자 폐허 4코너 접지·판석 뜰·사각 기둥·실로암 수면 복구 |
| *(추가 영웅 샷)* | 솔로몬 제1성전 디테일 | `qa_8_solomon_temple_closeup.png` | 판석 뜰·이중 금빛 문짝·화로/격자/4뿔/램프 번제단·놋바다+12놋소·바퀴 달린 물두멍 10개 |

## 2. HUD 텔레메트리 & `npm run check` (`f331c1d`)
- **`npm run check`**: `validate:content` 60장소(0경고) · **17/17 파일, 76/76 테스트 통과** · `tsc --noEmit` 0오류 · Vite 빌드/SEO 정상
- **브라우저 검증**: 전 8장 `1280×800` (1.6 비율), 콘솔/WebGL/GLSL/404 오류 **0건**

| 시대 | 삼각형 (`standard`) | 드로우콜 (`< 80`) | 빌드 기준 |
|---|---:|---:|---|
| 다윗 (BC 1000) | 99,432 tris | 36 dc | `d2d0feb` |
| 솔로몬 (BC 950) | 116,468 tris | 49 dc | `f331c1d` |
| 히스기야 (BC 701, OFF / ON) | 131,010 / 132,290 tris | 50 / 51 dc | `f331c1d` |
| 느헤미야 (BC 445) | 104,910 tris | 36 dc | `f331c1d` |
| 헤롯 (AD 30) | 415,788 tris | 78 dc | `d2d0feb` |

## 3. Opus 5.6 멀티모달 Game-QA 추이 & 남은 6개 P1 (Loop #3 후보)
- **Loop #1 (`7caff22`)**: `5.95 / 10` (`FAIL` · `0 P0` · `13 P1` · `14 P2`)
- **Loop #2 (`d2d0feb` + `f331c1d`)**: **`6.56 / 10`** (`FAIL` · `0 P0` · **`6 P1`** · `14 P2`) — 7/13 P1 종결, 6/9 P2 종결.

### 남은 P1 6건 (Loop #3 범위)
1. `davidWorld.ts:204-222` — 궁전 계단 중간 참 전방 `landingExtra / 2` 오프셋 보정(>0.6m 틈 제거) + 디딤판 대비 엣지
2. `sharedHouseKit.ts:365-406` — 도로 길이 비례 주택 쿼터 균등 배분, 반대편 주택 `π` 회전(도로 마주보기), 히스기야 밀도 대폭 상향
3. `sharedHouseKit.ts:97-108,389-401` — 공용 테라스 앞치마 4코너 지반 샘플링, 경사 분할 바닥 및 석재-회벽 명도 조화
4. `jerusalemArchitecture.ts:1457-1491,513-551` — 훌다 테라스 스팬 분할·전구간 높이 샘플링·계단 접합 정합
5. `jerusalemMath.ts:196-201`, `sharedWaterFeatures.ts:55-76` — 기혼 샘 18m 둔덕 해소(기드론 바닥선 완만 보정 — **헤롯 골든 스냅샷 의도적 갱신 수반**) 및 각진 암석 절벽
6. `sharedWaterFeatures.ts:148`, `jerusalemMath.ts:286-292` — 실로암 `terraceY + 0.8`(22.8m) 최소 높이 제거 및 무굴착 지반 기준 림 산정
