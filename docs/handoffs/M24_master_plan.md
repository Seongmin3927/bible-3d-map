# 성경 3D 아틀라스 최종 마스터 플랜 (Opus 5.6 리뷰 반영본)

- **작성일**: 2026-12-29
- **기준 커밋**: `c049fbf` (`M22` + `M23` 완료 및 Cloudflare 배포 상태)
- **근거**:
  - 외부 기획서: `C:\Users\wblud\Desktop\bible_3d_map_antigravity_spec.md`
  - Opus 5.6 독립 리뷰: [M24_opus_plan_review.md](./M24_opus_plan_review.md) (`SESSION_ID: df5143a8-1d62-4e82-99a9-e0ed714e8ade`)
  - 실제 성전산 방위각 교차 확인 완료: 동·서 외벽 **진북 기준 서쪽 6°~10.5° 기울기**(방위각 `350°~354°`, 알아크사 남쪽 `169°~171°`). Three.js 오른손 좌표계(`-Z`=북, `+X`=동)에서 현행 `-8°`는 반대(북동 기울기)이므로 **`+8°`**로 교정 확정.

---

## 공통 절대 원칙
- **월 0원 무과금**: Cloudflare Workers 무료 티어(정적 자산), MapLibre + Esri/EOX + AWS Terrarium DEM, 외부 DB 없음(`localStorage` + `lz-string`)
- **저작권·보안**: 개역한글(`KRV`) 또는 순수 `SUMMARY`만 사용(원문 유사도 검사 포함), `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`new Function`/시크릿 금지
- **1-WebGL 컨텍스트**: MapLibre ↔ Three.js 동시 마운트 금지 (`i3-1315U / 7.73GB RAM / Intel UHD`, `iPad A16` 쾌적성 유지)
- **마일스톤 게이트**: 각 단계마다 `test` · `typecheck` · `build` · 콘텐츠 검증 · 브라우저 시각 검증(`read_file` 직접 검수) · 문서 기록 → **로컬 커밋 후 사용자 승인받고 GitHub 푸시/Cloudflare 배포**

---

## 확정 실행 로드맵 (Opus 권고 전량 수용)

### Step 0 · `M24-prep` (기반 정비 & 배포 안전장치)
1. **성전산 방위각 `+8°` 교정** (`jerusalemHeightfield.ts`): `TEMPLE_MOUNT_SKEW_RAD = (+8 * Math.PI) / 180`으로 교정하고 성벽 양 끝(`[-138,-222]` / `[107.5,241.3]` → 신규 `templeMountToWorld` 기준), 안토니아 요새 중심, 기드론 스위치백 길 시작점, `scenes.ts` 카메라/핫스팟, 회귀 테스트 동시 재정렬
2. **저작권 의심 문구 즉시 정리**: `scenes.ts:57`(히 13:12) 순수 요약문으로 교체, `tours.ts:101`(행 1:8) 누락 구절 정정(`…` 표기 또는 요약문), 전체 `KRV`/`SUMMARY` 점검
3. **첫 화면 번들에서 Three.js 코어 분리**: `jerusalemHeightfield.ts`의 순수 수학/상수 모듈과 `buildTerrainGeometry`(Three.js 의존) 분리 → 메인 지도 초기 번들 경량화
4. **미사용 레거시 3D 자산 배포 제외**: `public/scenes/jerusalem_1c.glb`(1.12MB), `public/draco/*`(763kB) 제거/제외 (총 ~1.88MB 절감)
5. **드로우콜 예산 확보**: `jerusalemArchitecture.ts`의 포도송이(9)·지붕 첨탑(7)을 `InstancedMesh` 2개로 병합 (`76 → ~62 dc`, 테스트 상한 `drawCalls < 80` 유지!)
6. **배포 전 자동 검증 체인 & 롤백 문서화**: `npm run check` (`test && typecheck && build`) 및 `docs/ROLLBACK.md` 작성

### Step 1 · `M24a` (예루살렘 3D 고증 확장 — 성전산 권역)
- **회칠한 돌 번제단** (*미돗* 3:1~4 기준: `16×16m`, 뿔 끝 높이 **`5m`**, 다듬지 않은 회칠 돌 + 경사로/숯불/연기/불빛 높이 상수 통합)
- **안토니아 요새 → 성전 뜰 계단** (행 21:35–40, *전쟁사* 5.243; 남동 탑 남면에서 성전 북서 뜰로 하강, `hs-antonia` 카메라 각도 조정)
- **남쪽 미크베군** (두 훌다 계단 사이 빈 공간, 유적 기반 단순화 배치 안내 표기)
- **연대·과장 고지 & 고증 등급**: `SceneHotspot`에 `certainty`·`sourceNote` 추가, HUD에 `AD 30년경`(`eraLabel`) 실제 렌더링, 도움말에 십자가·굴림돌 원거리 가독성 보정 명시
- **필수 테스트**: 모든 신규 구조물 하단 ≤ 네 모서리 최저 지면, 계단 단차 ≤ `0.45m`, `drawCalls < 80`

### Step 2 · `M24b` (예루살렘 3D 고증 확장 — 외곽 권역)
- **베데스다 못** (요 5장, AD 30년 제3성벽 이전 **성벽 밖** 북쪽, 쌍둥이 못 + 5행각[중앙 둑 포함], 북쪽 교외 가옥 구역별 난수 시드 분리 후 제외, 신규 시점·핫스팟; 요 5:3b-4 인용 제외)
- **헤롯 궁과 세 망대** (히피쿠스·파사엘·마리암네, 서성벽을 실제 위치 `x ≈ -730~-600`까지 확장해 **골고다와의 동서 관계 보존**, 남북 경사 2~3단 기단 분할, "빌라도 재판 유력 후보·안토니아 전승 병기")
- **기드론 무덤군** (헤지르 자손 무덤 · 압살롬 기념비, 기드론 동쪽 서향 암벽 위 배치 및 감람산 나무 제외, 압살롬 기념비 연대 불확실성 표기, 마 23:29 연결)
- **보류 항목**: *Parah* 3:6 이중 아치 교각 (문헌 전승만 존재, 높이 ~130m로 시각 비중·충돌 위험 최대 → 추후 별도 검토)
- **iPad A16 / 노트북 회귀 검증**: 지도 ↔ 3D 10회 왕복 메모리/컨텍스트 손실 점검, 5개 시간대 · 표준/고화질 검수

### Step 3 · `Phase 1` (UX 정비 · 현대/예수님 시대 경계 · 단축키)
- 하단 오버레이 **구별 유니언(`activeOverlay`)** 단일화 (이중 상태 제거)
- **설교 모드 자막 바 분리**: 여정 진행 중에도 `자막` ON 시 충돌 없이 표시, `TourStep.verseTranslation` 추가, 여정 종료 시 분위기·과장 배율 복원, 설교 버튼 `transform` 슬라이드
- **지도 레이어 확장**: 라벨 3단(`한영`/`한글만`/`숨김`), 현대 국경선(Natural Earth, 분쟁선 안내), **예수님 시대 경계**(AD 30년경) + 바울 시대 로마 속주(AWMC) *(12지파·남북왕국은 후속 보류)*
- **마커 성능 최적화**: `PlaceMarkers.tsx` `blur(12px)` 제거(100지명 Intel UHD 대비)
- **단축키 전진 배치**: 지도 `1~5`(분위기), `Space`/`PageUp`/`PageDown`/`←`/`→`(버튼 초점 제외, `event.code` 사용), `F`(전체화면), `H`(UI 숨김), `C`(자막); 3D 현장 `Space`/`PageUp`/`PageDown`(시점 이동) — 기존 `1~6`·`←/→` 충돌 회피

### Step 4 · `Phase 1.5` (데이터 스키마 확장 & 콘텐츠 검증기 — 이중 작업 방지)
- 현행 `BiblePlace`·`StoryTour` 하위 호환 확장(`modernInfo?`, `certainty: 'certain' | 'probable' | 'traditional' | 'disputed'`, `reviewStatus: 'draft' | 'verified'`, `TourStep.travelMode: 'walk' | 'sea'`, `TourStep.verseTranslation`, `TourStep.camera?`, `TourStep.exaggeration?`)
- 권역별 JSON 분리(`src/data/places/*.json`, `src/data/journeys/*.json` — 딥링크 동기 지원 유지)
- `scripts/validate-content.mjs`(`npm run validate:content`): 좌표·중복 ID·참조 무결성·`KRV` 대조·`SUMMARY` 유사도 경고 *(CSV 변환기는 실제 협업자 합류 시 구현)*

### Step 5 · `Phase 2` (3D 스토리텔링 엔진 & 과거/현재 비교)
- 시네마틱 여정 디렉터 (단계별 `camera`·`mood`·`exaggeration`, 프레임 보간 없이 단계당 1회 과장 전환)
- 3D 경로 비행선 (`RouteOverlayLayer` 소스 재사용으로 부드러운 연장 애니메이션, 해상 구간 안내 분리)
- 지형 단면도 ↔ 3D 지도 실시간 양방향 동기화 (포인터 이동 시 마커 직접 갱신으로 `App` 리렌더 방지, 미로드 DEM `0m` 오판 방지, 여정 카드 미니 고도 바)
- `과거(성경) ↔ 현재(현대)` 비교 토글 (`modernInfo` + 현대 국경/도시명, 285km+ 한국 체감 비교 스케일 세분화)

### Step 6 · `Phase 3` (로마 전역 오픈 & 1차 콘텐츠 확장)
- 지역 탭 개편: `전체 / 이스라엘·유다 / 로마·지중해 / 출애굽·메소포타미아` (기존 `places.test.ts`, `RegionSwitcher`, `useFilteredPlaces`, 단면도 지명 풀 동시 수정)
- **1차 검수 완료 목표**: **지명 ~60곳 + 여정 8종** (구약·신약 균형, 바울 핵심 선교지 우선 포함; `verified` 항목만 기본 노출) → 이후 100곳·12여정 점진 확장
- GeoJSON / 지연 청크 로드 실패 안내 및 재시도 버튼 추가 (운영 사용자 `npm run preview` 안내 문구 제거)

### Step 7 · `Phase 4` (강단 16:9 PNG · 경량 QR 공유 · 정적 HTML SEO)
- **16:9(1920×1080) PNG 원클릭 캡처** (MapLibre + Three.js 양쪽, `render` 콜백 내 즉시 복사, `document.fonts.load`, DOM 라벨/번호 `map.project()` 2D 재렌더, **출처 표기 필수 고정**)
- **No-DB `나만의 설교 동선` 빌더**: 지명 2~6개 + 메모 → `localStorage` + `lz-string` (`?custom=` 길이 상한·지명 화이트리스트·스키마 버전 검증) + **QR은 지명/시점만 담아 300자 이하**(인쇄 인식률 보장)
- **Cloudflare 무료 SEO (Worker 불필요!)**: `cf deploy ./dist` 호환성을 유지하는 **빌드 시 정적 HTML 생성** (`dist/place/{id}.html`, `dist/journey/{id}.html` 각각 전용 `<title>`/`og:*` 주입) + `public/sitemap.xml`·`robots.txt` 자동 생성 + `urlParams.ts` 클린 URL(`/place/:id`) 정합성 교정
