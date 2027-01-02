# 통합 마스터 구현 계획서 (`M28.5 → Loop #6 + ez-tree → M29`)

> **작성일**: 2027-01-02  
> **현재 기준 상태**: `M28` 미니멀 UI/UX · PWA `standalone` · 좌측 도킹(`bfe3a91`) 운영 배포 완료 · `M27.5` Loop #5(`7.60 / 10`, `0 P0 · 1 P1 · 12 P2`)  
> **상태**: **1단계(`M28.5`) 구현 진행 중** · 3단계(`M29`) 개역개정 연동은 **옵션 A(BYOB 로컬 전용 로드 · IndexedDB)** 확정

---

## Goal Description

`/grill-me` 인터뷰로 확정한 **체감 성능 · 여정 몰입감 · 3D 디오라마 품질 · 고증/데이터 확장**의 3단계 통합 실행 로드맵입니다.

```mermaid
flowchart LR
    S1["1단계 · M28.5\n실시간 버벅임 제거\n+ 여정 스포트라이트\n+ 가도 이동 마커·속도"] --> S2["2단계 · Loop #6 + ez-tree\n골목망 연속 도시 조직(P1)\n+ P2 12건 + GLB 식생\n→ 예루살렘 >= 8.5 PASS"]
    S2 --> S3["3단계 · M29 (실속 채택)\n고증·출처 UI (§4)\n+ 1961 KRV/개역개정 연동\n+ AWMC/DARE/OpenBible\n+ BVH / n8ao(고화질)"]
```

### 확정된 핵심 결정 (`/grill-me`)
| 영역 | 확정 방향 |
|---|---|
| **전체 순서** | **1단계 `M28.5`**(성능·여정 스포트라이트·가도 마커) → **2단계 `Loop #6 + ez-tree`**(`>= 8.5 PASS`) → **3단계 `M29`**(고증 UI·데이터 확장) |
| **여정 배경 연출** | **다큐멘터리 스포트라이트(자동 ON · 1클릭 토글)**: 위성 채도/명도 하향 + 경로 외곽 어두운 마스크 + 여정 외 지명 마커 자동 숨김 (`위성 원본` 1클릭 복구) |
| **마커 이동 연출** | **2단계 구간 연출 + 속도 조절(`0.5x / 1x / 2x`)**: 출발~도착 조감 → 원형 발광 마커가 고대 가도를 따라 등속 이동 → 목적지 착지 (일시정지/다시 보기 지원) |
| **M29 채택 범위** | **실속·무인프라 채택**: §4 고증·출처 UI + `1961 KRV` 본문 확대 + `AWMC/DARE/OpenBible` 정밀 도로·지명 + `three-mesh-bvh`/`n8ao`(`cinematic` 전용) |
| **M29 보류·제외** | `open-korean-bible`(AI 반말 구어체·예배 비보증), `CSM.js`(드로우콜 증가 위험), `Cloudflare R2 PMTiles/mapterhorn`(25 MiB 제한/인프라 추가), `GaussianSplats3D`(파일럿 보류) |

---

## User Review Required

> [!IMPORTANT]
> **개역개정 성경 전문 적용 방식 — 옵션 A (BYOB 로컬 전용 로드) 확정**  
> 공개 저장소(`Seongmin3927/bible-3d-map`)와 Cloudflare 공개 배포본은 퍼블릭 도메인 **`1961 개역한글(KRV)` + 자체 `SUMMARY`**를 기본값으로 유지합니다. 3단계(`M29`)에서 설정 메뉴에 **`"내 성경 파일 불러오기 (기기 로컬 전용 · IndexedDB)"`** 기능을 추가해 사용자 기기 브라우저에만 저장(서버·GitHub 미업로드)하며 강대상에서 개역개정 본문으로 설교할 수 있도록 구현합니다.

---

## Proposed Changes

### Stage 1 — M28.5 (성능 최적화 · 여정 스포트라이트 · 가도 추종 이동 마커)

#### 1. 실시간 조작 버벅임 근본 해결 (Zero-Rerender & Zero-Copy GPU)

##### [MODIFY] [Map3DView.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/Map3DView.tsx)
- WebGL 초기화 옵션 경량화:
  ```ts
  pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
  maxTileCacheSize: 160,
  refreshExpiredTiles: false,
  fadeDuration: 0,
  ```
- 드래그·마우스 이동 중 `App.tsx` 전체 React 리렌더링(80ms/120ms 주기 `setBearing`/`setLiveElevation`) 제거:
  - `onMapReady`로 전달되는 `map` 인스턴스를 `MapControls`가 직접 구독해 나침반 `style.transform`과 해발고도 `textContent`를 DOM ref로 직접 갱신 → **지도 조작 중 React 루트 리렌더링 `0회`**.

##### [MODIFY] [index.css](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/index.css) · [MODIFY] [mapStyle.ts](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/mapStyle.ts)
- `.maplibregl-canvas`의 상시 CSS `filter`(오프스크린 프레임버퍼 복사 유발) **전면 제거**.
- MapLibre GPU 네이티브 래스터 페인트 속성(`raster-saturation`, `raster-contrast`, `raster-brightness-max`, `raster-hue-rotate`)으로 5종 분위기 색조 전환 대체.
- `.glass-panel` / `.glass-island`의 `backdrop-filter: blur(28px)` → `blur(14px)`로 경량화(Intel UHD · iPad A16 합성 부하 완화).

##### [MODIFY] [PlaceMarkers.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/PlaceMarkers.tsx)
- 이동/줌(`move`/`zoom`) 중 60개 DOM 마커 충돌 계산(`scheduleDeclutter`)을 `110ms` 스로틀링하고 `moveend`/`zoomend`에서 즉시 1회 정밀 정렬.

##### [MODIFY] [RouteOverlayLayer.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/RouteOverlayLayer.tsx)
- 정지 상태에서도 **초당 13.3회(75ms)** 전체 3D 지형 리페인트를 유발하던 `setPaintProperty('line-dasharray')` 루프 **전면 제거**.

---

#### 2. 여정 다큐멘터리 스포트라이트 모드 (Journey Focus)

##### [MODIFY] [mapStyle.ts](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/mapStyle.ts)
- `applyJourneyFocusStyle(map, active, atmosphere)` 추가:
  - ON: `raster-saturation: -0.58`, `raster-brightness-max: 0.54`, `raster-contrast: -0.06`으로 위성 배경 톤을 차분히 눌러 여정 경로·마커가 즉각 도드라지게 처리.
  - OFF: 현재 분위기 프리셋 네이티브 페인트 값으로 즉시 복원.

##### [MODIFY] [RouteOverlayLayer.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/RouteOverlayLayer.tsx)
- 경로선 아래에 GPU GeoJSON 스포트라이트 마스크 레이어(`bible-route-dim-layer`) 추가:
  - 세계 폴리곤에서 활성 여정 회랑(corridor buffer)을 구멍으로 뚫어 `fill-color: '#090b10'`, `fill-opacity: 0.44`로 주변 비관련 지형을 은은히 암전.

##### [MODIFY] [PlaceMarkers.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/PlaceMarkers.tsx) · [MODIFY] [App.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/App.tsx)
- `journeyPlaceIds` & `journeyFocusMode` props 추가: 기본·커스텀 여정 실행 중 집중 모드가 켜져 있으면 **여정 미포함 지명 마커를 자동 숨김**.

##### [MODIFY] [TourPlayerBar.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/panel/TourPlayerBar.tsx)
- `집중 모드` / `위성 원본` **1클릭 토글 칩** 추가(여정 시작 시 기본 ON).

---

#### 3. 고대 가도 추종 원형 마커 이동 + 2단계 카메라 연출 + 속도 조절

##### [NEW] `src/utils/routePathing.ts` · [NEW] `src/utils/routePathing.test.ts`
- `public/data/geography/ancient-roads.geojson`을 최초 1회 로드·캐싱하여 무방향 그래프 구축.
- `buildSnappedLegPath(from, to, travelMode, roads)`:
  - `'walk'` 구간: 인접 고대 가도 노드로 스냅 후 Dijkstra 최단 경로 탐색(도로 부재 구간은 부드러운 2차 베지어 곡선 폴백).
  - `'sea'` 구간: 완만한 해상 곡선 아크 생성.
- `samplePathAtProgress(coords, t)`: 호 길이(arc-length) 기반 **등속 보간** 및 진행 방향 각도 반환.

##### [MODIFY] [RouteOverlayLayer.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/map/RouteOverlayLayer.tsx)
- 가도 스냅 경로를 따라 `requestAnimationFrame`으로 미끄러지는 **발광 원형 이동 마커**(`walk`/`sea` 강조색) + 뒤따라 그려지는 황금 궤적 라인 구현.
- Props 추가: `speedMultiplier: 0.5 | 1 | 2`, `isPaused: boolean`, `replaySeq: number`, `onArrival?: () => void`.

##### [MODIFY] [App.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/App.tsx) · [MODIFY] [TourPlayerBar.tsx](file:///C:/Users/wblud/.gemini/antigravity/scratch/bible-3d-map/src/components/panel/TourPlayerBar.tsx)
- **2단계 구간 카메라 연출**:
  1. 출발~도착 구간이 화면에 편안히 들어오도록 조감 프레이밍(`fitBounds`, `pitch: 48°` — 이미 화면 안이면 생략해 불필요한 타일 로딩 최소화)
  2. 선택한 속도(`0.5x / 1x / 2x`)로 원형 마커가 고대 가도를 따라 미끄러지듯 이동
  3. 도착 시 목적지 카메라로 부드럽게 착지 *(사용자 드래그 또는 `다음` 클릭 시 즉시 취소/스킵)*
- `TourPlayerBar`에 컴팩트 **`0.5x · 1x · 2x`** 속도 버튼 + **일시정지/재생 · 다시 보기(`↻`)** 버튼 추가.

---

### Stage 2 — M27.5 Loop #6 + M29a (`ez-tree` 경량 식생) *(예루살렘 `>= 8.5 / 10 PASS`)*

- **유일한 잔여 P1 종결** (`sharedHouseKit.ts`, `hezekiahWorld.ts`, `jerusalemArchitecture.ts`): 골목망 선(先)생성 → 필지 분할 → 벽체 맞붙임 연속 가옥/담장(BC + 헤롯 공용), 지면 점유율·최단 이웃 간격 테스트 교체.
- **핵심 P2 12건 + `qa_6` `70 dc` 확인** ([M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md) §2.2 그대로 수행).
- **`dgreenheck/ez-tree` + `glTF-Transform` 오프라인 GLB 파이프라인**:
  - 런타임 생성 대신 개발 단계에서 올리브·측백나무 3~4종(그루당 ~500~900 tris)을 `.glb`로 추출·압축 후 `InstancedMesh` 배치 → BC/헤롯 민트색 덩어리 나무 일괄 해결.
- **게이트**: `npm run check` + `1280×800` 10장 재캡처 + **Opus 5.6 Game-QA Loop #6 `VERDICT: PASS` (`0 P0 · 0 P1 · >= 8.5 / 10`)**.

---

### Stage 3 — M29 실속·무인프라 업그레이드 *(M29_opensource_upgrade_plan.md 선별 이식)*

- **§4 렌더링 고증 투명성 · 참고문헌 · 저작권 UI**:
  - `src/types/bibleMap.ts`: `HistoricalReference` 스키마 추가(`https://` 강제, `target="_blank" rel="noopener noreferrer"`).
  - `src/components/common/AttributionModal.tsx`: 2탭(`데이터·저작권` | `고증·참고문헌`) 확장, 모든 소스 클릭 가능한 공식 URL 연결.
  - `src/components/scene/shared/SceneViewerShell.tsx`: `설정`/캡션 확장부에 `고증·출처` 버튼 1개 연결(평상시 미니멀 HUD 유지).
  - `scripts/validate-content.mjs`: 외부 링크 `https://` 검사 및 `disputed`/`traditional` 근거 권장 검사 추가.
- **`Korean-Bible-1961-KRV` 확대 + 개역개정(옵션 A/B) 연동**: 지명·여정 연결 구절만 경량 추출(전체 성경 메인 번들 포함 금지).
- **`AWMC/geodata` · `DARE` · `OpenBible` 정밀 도로·지명**: `public/data/geography/ancient-roads.geojson` 고대 가도 정밀화(1단계 가도 이동 마커 정확도 자동 상승!) + 추가 지명 단계 검수.
- **`three-mesh-bvh` & `n8ao` (`cinematic` 화질 전용)**: 24스텝 수동 가림 판정 대체 및 건물 밑단 접지 AO(`standard` 화질은 OFF 유지, `three@0.188` 호환 사전 검증 필수).

---

## Verification Plan

### Automated Tests
```powershell
Set-Location "C:\Users\wblud\.gemini\antigravity\scratch\bible-3d-map"
npm run check
```
- `validate:content` (60 places, 0 warnings)
- `vitest run` (`routePathing.test.ts` 신규 스냅·등속 보간·폴백 테스트 포함 전 파일 통과)
- `tsc --noEmit` (0 errors)
- `vite build && node scripts/generate-seo.mjs` (빌드 및 SEO 68페이지 정상 생성)

### Manual & Browser Visual Verification (Stage 1 완료 시)
1. **성능 회귀 확인**: `1280×800` 지도 드래그·마우스 이동 중 React 리렌더링 없음, `.maplibregl-canvas` `getComputedStyle(...).filter === 'none'`, 여정 정지 시 불필요한 `setPaintProperty` 루프 없음.
2. **여정 스포트라이트 검증** (`1280×800` · `390×844`): 기본 여정(`예수님의 공생애 동선`) 및 커스텀 여정 진입 시 위성 채도/명도 하향 + 경로 외곽 마스크 + 여정 외 마커 숨김 확인, `위성 원본` 1클릭 복구 확인.
3. **가도 이동 마커 검증**: 단계 이동 시 2단계 연출(조감 → 원형 마커 가도 추종 이동 → 목적지 착지) 및 `0.5x / 1x / 2x` 속도 변경, 일시정지/다시 보기, 콘솔/WebGL/GLSL/404 오류 **0건** 확인.
