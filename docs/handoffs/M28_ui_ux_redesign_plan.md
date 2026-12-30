# M28 성경 3D 아틀라스 UI/UX 전면 개편 계획서 (`M28_ui_ux_redesign_plan.md`)

> **작성일**: 2026-12-30  
> **범위**: 3D 지도(MapLibre) + 8개 3D 현장 뷰어(`SceneViewerShell`) 통합 개편 · 데스크톱 / 태블릿(iPad A16) / 모바일(`390×844`) 전 해상도 대응  
> **상태**: 사용자 승인 대기 *(본 문서 승인 전 `src/` 코드 미수정 · Loop #6 대기 상태는 [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md)에 별도 저장됨)*

---

## 1. 핵심 목표 및 확정된 설계 결정 (`/grill-me` 합의 완료)

| 항목 | 확정 방향 |
|---|---|
| **적용 범위** | 3D 지도(MapLibre)와 8개 3D 현장 뷰어(예루살렘·아덴·에베소·베들레헴·가버나움·갈멜산·여리고·시내산) **모두 통합 개편** |
| **초기 진입 상태** | **"Minimal Chrome, Maximum Canvas" — 85%+ 개방형 캔버스**. 지도는 상단 슬림 검색 필 + 우하단 미니 아이콘만(사이드바 기본 접힘). 3D 현장은 1줄 상단 바 + 하단 슬림 시점 바 + 1줄 확장형 성경구절 필 |
| **지명 선택 흐름** | **2단계 점진적 공개 (Peek → Expand)**. 클릭 시 컴팩트 미니 카드(`장소명 · 대표 구절 1개 · [3D 현장]`)만 표시하고, `더 보기` 클릭 시 전체 구절·배경·고도·과거↔현재 확장 |
| **문구·컨트롤 정리** | **과감한 미니멀 정리**. 모든 안내 문장·괄호 설명(`(1클릭)`, `(줌 자동 조절)`, `(개략)`)·위경도 제거. 버튼은 `아이콘 + 1~2단어`. `tris · dc`는 **`?debug=1`** 쿼리 플래그 뒤로 격리. 보조 기능(화질·지형명·PNG·단축키)은 **`설정`** 1개로 통합 |
| **조작·태블릿·설교** | 드래그/회전/줌 중 주변 UI **Fade-on-Move 자동 반투명**. 데스크톱은 컴팩트(`32–36px`), 태블릿(iPad A16)·모바일 터치는 `@media (pointer: coarse)`로 **`>= 44px` 터치 영역 자동 확보**. 설교 모드는 초슬림 1줄 자막 바 중심 |
| **모바일 (`< 768px`)** | **Apple/Google Maps형 네이티브 UX**. 3단 스와이프 바텀시트(`Peek ~22dvh` → `Half ~52dvh` → 스와이프 닫기), 레이어/설정 팝오버 → 하단 시트 전환, `100dvh` + `env(safe-area-inset-top/bottom)`, 3D 뷰어 엄지존(Thumb-zone) 1줄 통합 |
| **모바일 주소창 숨김 (PWA & 전체화면)** | `public/manifest.webmanifest` **`"display": "standalone"`** · `theme-color: #0c0c0f` · `viewport-fit=cover` · Android Chrome 일반 탭 1탭 `requestFullscreen({ navigationUI: 'hide' })` · `beforeinstallprompt` 기반 조용한 `"앱으로 설치"` 메뉴(강제 팝업 없음) |

---

## 2. 공간 3D 지도·뷰어 UX 학습 원칙 (Google Earth · Apple Maps · Sketchfab)

1. **Minimal Chrome, Maximum Canvas**: 첫 진입 시 3D 캔버스 85% 이상을 가리지 않고, UI는 모서리에 얇게 떠 있는 반투명 유리 캡슐(`backdrop-filter`)로 최소화합니다.
2. **Progressive Disclosure (`Peek → Half → Full`)**: 모든 데이터·성경구절·레이어 옵션을 한 번에 펼치지 않고, 사용자가 관심 있는 대상만 1→2→3단계로 펼쳐 인지 부하를 낮춥니다.
3. **Fade-on-Move**: 카메라 팬·회전·줌 중에는 보조 UI를 자동으로 반투명(`opacity: 0.25~0.28`) 처리해 몰입감과 공간 정위감(spatial orientation)을 보호합니다.
4. **Fitts's Law & Thumb-Zone Ergonomics**: 확대/축소·나침반·리셋·시점 전환 등 빈번한 조작은 예측 가능한 모서리/하단 엄지존에 배치합니다.
5. **Clear Gesture Separation**: 캔버스 드래그와 UI 버튼/슬라이더/시트 스와이프 영역을 명확히 분리(`touch-action: none` on handle/sliders)하고 오버레이 충돌을 제거합니다.

---

## 3. 정량적 UI 점유율 진단 (Before vs. After)

| 뷰포트 | 화면 상태 | 현재 (Before) | 개편 목표 (After) | 핵심 개선 |
|---|---|---:|---:|---|
| **데스크톱 (`1280×800`)** | 3D 지도 초기 진입 | **~25%** 가림 (좌측 `300px` 사이드바 상시 오픈) | **< 6%** (캔버스 94%+) | 사이드바 기본 접힘 + 슬림 검색 필 |
| **데스크톱 (`1280×800`)** | 3D 지도 장소 선택 | **~45~55%** 가림 (좌 `300px` + 우 `356~380px`) | **~18%** (Peek 카드, 확장 시 확대) | 2단계 Peek→Expand 카드 |
| **데스크톱 (`1280×800`)** | 3D 현장 뷰어 (예루살렘 등) | **~42%** 세로 가림 (상단 2줄 `115px` + 하단 `220px`) | **~14%** (상단 1줄 `44px` + 하단 `68px`) | 시대 드롭다운·설정 통합·1줄 성경 필 |
| **태블릿 iPad A16 (`1180×820`)** | 지도·3D 현장 · 설교 모드 | 좁은 버튼(`28–32px`) / 2단 HUD 혼잡 | **85%+ 개방 · 전 터치 버튼 ≥ 44px** | `pointer: coarse` 자동 확장 + 팝오버 안전폭 |
| **모바일 (`390×844`)** | 장소 상세 / 레이어 / 3D 현장 | 고정 `56vh` 시트 · `w-60` 팝오버 잘림 · 세로 50%+ 가림 | **Peek `22dvh` / Half `52dvh` · 바텀시트 · `100dvh`** | 3단 스와이프 시트 + 안전영역(`safe-area`) |

---

## 4. 컴포넌트별 리팩토링 명세

### A. 전역 뷰포트·모션·터치 토큰 (`src/index.css`)
- `html, body, #root`: `height: 100%; height: 100dvh;` 폴백으로 iOS Safari/모바일 주소창 높이 변화 대응.
- 안전영역 유틸리티 추가: `.pt-safe` (`env(safe-area-inset-top)`), `.pb-safe` (`env(safe-area-inset-bottom)`).
- `.chrome-fade-on-move`: 카메라 조작 중 `opacity: 0.28; transition: opacity 220ms ease;` (hover/focus 시 즉시 복귀).
- `.touch-target-safe`: `@media (pointer: coarse) { min-height: 44px; min-width: 44px; }`.

### B. 3D 지도 셸 & 인터랙션 상태 (`src/App.tsx`)
- `getInitialSidebarOpen()`을 **모든 해상도에서 `false` 기본값**으로 변경.
- 좌상단에 Apple Maps형 **슬림 검색·탐색 플로팅 필**(`w-[220px] sm:w-[250px] h-9`, 돋보기 + `성경 지명·여정 검색`) 배치 → 클릭 시 컴팩트 플로팅 `SearchSidebar` 열림.
- MapLibre `movestart` / `moveend` 이벤트(180ms 디바운스)로 `isMapInteracting` 상태를 추적해 주변 보조 UI에 Fade-on-Move 적용.
- 우상단 `설교` 버튼은 컴팩트 캡슐(`h-9`)로 축소. 장문의 `showShortcutToast` 배너는 제거하고 `?` 도움말 모달로 통합.
- 초기 화면의 중복 `예루살렘 살펴보기` 하단 버튼 제거(또는 초소형 1회 닫기형 칩으로 축소).

### C. 컴팩트 검색·여정 드로어 (`src/components/panel/SearchSidebar.tsx`, `RegionSwitcher.tsx`)
- 헤더 부제(`이스라엘 · 로마 · 고대 근동 지형`) 및 `profile` 탭의 2줄 설명 문구 제거.
- `RegionSwitcher`: 2줄 그리드 → **1줄 가로 스크롤 필 행**(`전체 · 이스라엘 · 로마 · 출애굽`)으로 압축해 세로 공간 ~42px 절약.
- 데스크톱 폭 `300px → 272px` 플로팅 카드(`max-h-[calc(100dvh-5rem)]`), 모바일(`< 768px`)은 바텀시트(`rounded-t-3xl pb-safe`)로 전환.
- 지명 리스트 행 패딩 축소 및 중복 요약 줄 정리.

### D. 2단계 Peek→Expand 카드 & 모바일 3단 스와이프 시트 (`src/components/panel/PlaceDetailPanel.tsx`)
- `sheetDetent: 'peek' | 'expanded'` 상태 도입:
  - **Peek (기본)**: `장소명` + 1줄 카테고리·고도 + **대표 성경구절 1개** + `[3D 현장 보기]` + `[더 보기]` 버튼만 노출 (데스크톱 `w-[310px]` 컴팩트 플로팅 카드).
  - **Expanded (`더 보기` 클릭)**: 전체 성경구절, 지형·역사 배경, `눈높이`, `고도 비교`, `현재 위치 비교` 토글.
- **모바일 (`< 768px`) 3단 스와이프 바텀시트**:
  - 드래그 핸들(`touch-action: none`) 포인터 제스처로 **`Peek (~22dvh)` ↔ `Half (~52dvh)` ↔ 아래로 스와이프 시 닫기** 지원(속도/임계치 판정 + 접근성용 핸들 클릭 토글 병행).
- **문구 정리**: 위도·경도 좌표 줄(`formatCoordinates`) 제거, 헤더 `aliases` 장문 정리, CTA `3D 현장 들어가기 · 1세기 예루살렘` → `3D 현장 보기`, `오늘날 이곳은? (과거 ↔ 현재 비교)` → `현재 위치 비교`.

### E. 2탭 레이어 팝오버 & 모바일 바텀시트 (`src/components/panel/MapControls.tsx`)
- 8개 섹션의 긴 세로 팝오버를 **2탭 컴팩트 팝오버(`w-56`)**로 분리:
  - **`지형` 탭**: 베이스맵(위성/구름없음), 과장 배율 슬라이더, 음영기복, 지명 라벨(한영/한글/숨김)
  - **`성경` 탭**: 프리셋 4종, 자연 지형 권역, 강·골짜기·바다, 고대 도로망, 현대 국경선, 시대별 경계
- 괄호 안내 문구 전면 삭제: `(1클릭)`, `(줌 자동 조절)`, `(개략)`, `실제`/`강조`.
- 모바일(`< 768px`)에서는 우측으로 잘리는 `right-full` 플라이아웃 대신 **하단 전체폭 바텀시트**(`rounded-t-3xl pb-safe`)로 오픈.
- 실시간 해발고도 뱃지 컴팩트화(`h-7`) 및 Fade-on-Move 연동.

### F. 설교 모드 · 여정 플레이어 · 자막 바 · 고도 단면도
- **`SermonToolbar.tsx`**: `h-9` 초슬림 단일 캡슐, 아이콘 중심, 글자 크기·분위기·부가 옵션은 내부 미니 팝오버로 접어 태블릿/모바일 넘침 방지.
- **`TourPlayerBar.tsx`**: 기본 2줄 컴팩트 모드(`제목 · N/M · 거리/시간` + `이전/다음`) + 클릭 시 해설/구절 확장. `TourPlayerBar`와 `CinematicSubtitleBar`의 동시 중복 적층 방지.
- **`CinematicSubtitleBar.tsx`**: `max-w-[680px]`, 컴팩트 패딩(`px-4 py-2.5`) 1~2줄 자막 바, `scaleCompare` 및 보조 액션 행은 호버/확장 시에만 노출.
- **`ElevationProfileDrawer.tsx`**: 안내 문구(`그래프 위에 마우스를 올려 위치 확인`, `DEM 실시간 (xx/xx)` → 녹색 점 + `실시간 DEM`) 제거, 차트 높이 축소(`116px` 모바일 / `132px` 데스크톱), 모바일 접기 지원.

### G. 8개 3D 현장 뷰어 통합 미니멀 HUD (`src/components/scene/shared/SceneViewerShell.tsx`)
- **`tris · dc` 개발 수치 분리**: `new URLSearchParams(window.location.search).get('debug') === '1'`일 때만 표시(일반 사용자 UI에서 완전 제거).
- **상단 2줄(`~115px`) → 1줄(`h-10`, ~48px) 통합**:
  - **좌측 필**: `[← 지도]` + `titleKo` + 컴팩트 **시대 선택 드롭다운/필**(예루살렘 5시대; 클릭 시 확장 → 상시 2번째 줄 제거!).
  - **우측 필**: 핵심 **이벤트 토글 칩**(최대 1~2개, 예: `터널 투시`, `불 내리기`) + **`[⚙ 설정]` 팝오버**(분위기 5종 · 화질 표준/고화질 · 핫스팟 핀 · 지형명 · 고증 보기 · 16:9 PNG 저장 · 조작/고증 도움말 통합) + `[UI 숨김]`.
  - 고증 확실성 범례는 고증 보기 ON일 때만 모서리에 초소형 칩으로 표시.
- **하단 대형 성경 카드(`~220px`) → 1줄 확장형 필**:
  - 1. 하단 중앙 가로 스크롤 **시점 칩 바**(`h-8`, 엄지존 최적화)
  - 2. **1줄 컴팩트 성경 필**(`h-9`, `제목 · 대표 구절 1줄 미리보기` + `▲` 확장 토글). 클릭 시 `max-w-lg`(`px-4 py-3`) 성경구절 + `왜 이곳?` 카드 확장, `▼` 또는 3D 캔버스 탭 시 다시 1줄로 축소.
- **Three.js Fade-on-Move**: `controls.addEventListener('start' / 'end')` 연결해 OrbitControls 드래그 중 보조 HUD를 `opacity: 0.25`로 자동 감쇠.

### H. 모바일 크롬 주소창 숨김 — PWA `standalone` & 1탭 전체화면 (`index.html`, `public/manifest.webmanifest`, `public/icons/*`, `src/hooks/useInstallPrompt.ts`, `MapControls.tsx`, `SceneViewerShell.tsx`)
- **`public/manifest.webmanifest` 신규 생성**:
  - `name`: `"성경 3D 아틀라스"` · `short_name`: `"성경 3D"` · `start_url`: `"/"` · `scope`: `"/"`
  - **`display`: `"standalone"`** *(주소창·하단 바 제거, OS 상태바 유지, Android·iOS 안정 호환)*
  - `background_color`: `"#0c0c0f"` · `theme_color`: `"#0c0c0f"`
  - `icons`: `192×192`, `512×512` (`any` + `maskable` 목적 아이콘, `public/icons/`)
- **`index.html` 메타태그 보강** *(`scripts/generate-seo.mjs`가 `dist/index.html`을 복제하므로 정적 SEO 68페이지 전체에 자동 반영)*:
  - `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`
  - `<meta name="theme-color" content="#0c0c0f" />`
  - `<link rel="manifest" href="/manifest.webmanifest" />`
  - `<meta name="apple-mobile-web-app-capable" content="yes" />`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`
  - `<link rel="apple-touch-icon" href="/icons/icon-192.png" />`
- **일반 모바일 크롬 탭 1탭 전체화면 (`Fullscreen API`)**:
  - Android Chrome은 보안 정책상 일반 브라우저 탭 진입 시 `manifest`만으로 주소창이 자동 숨겨지지 않으므로, 지도 `MapControls` 및 3D 현장 `SceneViewerShell` 상단/설정 메뉴에 **`requestFullscreen({ navigationUI: 'hide' })` 1탭 토글**을 배치합니다.
  - iPhone Safari 등 미지원 브라우저는 `fullscreenSupported` 감지 시 버튼을 자동 숨김 처리합니다.
- **조용한 PWA 설치 진입 (`src/hooks/useInstallPrompt.ts`)**:
  - `beforeinstallprompt` 이벤트를 보관해 강제 팝업/배너 없이 **`설정` / `레이어` 메뉴 하단에만 `"앱으로 설치 (주소창 숨김)"` 항목**을 노출합니다.
  - 이미 `window.matchMedia('(display-mode: standalone)').matches`로 실행 중인 경우 자동으로 숨깁니다.

---

## 5. 안내 문구 정리 기준 (Copy-Pruning Matrix)

| 컴포넌트 | 기존 (Before) | 개편 (After) |
|---|---|---|
| `SearchSidebar.tsx` | `이스라엘 · 로마 · 고대 근동 지형` | *(삭제)* |
| `SearchSidebar.tsx` | `두 성경 지명 사이의 실제 DEM 해발고도 낙차와...` | *(삭제)* |
| `PlaceDetailPanel.tsx` | 위경도 좌표 줄 (`31.7767° N, 35.2345° E`) | *(삭제)* |
| `PlaceDetailPanel.tsx` | `3D 현장 들어가기 · 1세기 예루살렘` | `3D 현장 보기` |
| `PlaceDetailPanel.tsx` | `오늘날 이곳은? (과거 ↔ 현재 비교)` | `현재 위치 비교` |
| `MapControls.tsx` | `성경 지형 테마 프리셋 (1클릭)` | `테마 프리셋` |
| `MapControls.tsx` | `성경 지형 레이어 (줌 자동 조절)` | `성경 레이어` |
| `MapControls.tsx` | `시대별 성경 경계 (개략)` | `시대 경계` |
| `MapControls.tsx` | `1.0x 실제` / `3.0x 강조` | `1.0x` / `3.0x` |
| `ElevationProfileDrawer.tsx` | `그래프 위에 마우스를 올려 위치 확인` | *(삭제)* |
| `ElevationProfileDrawer.tsx` | `DEM 실시간 (xx/xx)` | `● 실시간 DEM` |
| `SceneViewerShell.tsx` | 상시 `195,556 tris · 70 dc` | `?debug=1` 전용 표시 |
| `App.tsx` | `단축키: ←/→·Space 이동 · 1–5 조명 · C 자막 · F 전체화면 · H UI 숨김` 토스트 | `?` 도움말 모달 내부로 이동 |

---

## 6. 단계별 구현 및 검증 계획

- **Wave 1 (PWA · 전역 토큰 · 3D 현장 뷰어)**: `index.html`(`viewport-fit=cover`, `theme-color`, `manifest`, Apple 메타태그), `public/manifest.webmanifest` (`display: "standalone"`), `public/icons/*`(`192`/`512` any+maskable), `src/hooks/useInstallPrompt.ts`, `src/index.css`(`100dvh`, `safe-area`, `.chrome-fade-on-move`, `.touch-target-safe`), `SceneViewerShell.tsx`(`?debug=1`, 상단 1줄+`설정` 통합, 1탭 `requestFullscreen`, 시대 드롭다운, 하단 1줄 확장형 성경 필, OrbitControls Fade-on-Move).
- **Wave 2 (3D 지도 셸 & 검색·상세 시트)**: `App.tsx`(사이드바 기본 접힘, 슬림 검색 필, MapLibre Fade-on-Move, 토스트 제거), `SearchSidebar.tsx` + `RegionSwitcher.tsx`(1줄 권역 탭, `272px` 플로팅 카드), `PlaceDetailPanel.tsx`(Peek→Expand 2단계 + 모바일 3단 스와이프 바텀시트).
- **Wave 3 (레이어·설교·여정·문구 마감)**: `MapControls.tsx`(2탭 팝오버 + 모바일 바텀시트 + 1탭 `requestFullscreen` + `"앱으로 설치"` 항목), `SermonToolbar.tsx` / `TourPlayerBar.tsx` / `CinematicSubtitleBar.tsx` / `ElevationProfileDrawer.tsx` 슬림화 및 문구 정리 전수 완료.

### 검증 게이트
1. `npm run check` (`validate:content` · `vitest` · `tsc --noEmit` · `vite build` + SEO) 전량 통과.
2. **PWA Manifest & 모바일 전체화면 검증**: `dist/manifest.webmanifest` (`"display": "standalone"`) 및 `/icons/*` HTTP 200 응답, 정적 SEO 페이지(`dist/place/jerusalem/index.html` 등)의 `manifest`/`theme-color`/`viewport-fit=cover` 상속 확인, 모바일 뷰포트에서 `requestFullscreen` 및 `safe-area` 동작 확인.
3. **3개 뷰포트 브라우저 시각 검증** (콘솔/WebGL/GLSL/404 오류 0건, 초기 화면 85%+ 캔버스 개방 확인):
   - 데스크톱 `1280×800`: 지도 초기 / Peek / Expand / 레이어 2탭 / 3D 예루살렘 초기·확장
   - 태블릿 iPad A16 `1180×820`: 설교 모드 / 3D 현장 터치 영역(`>= 44px`)
   - 모바일 `390×844`: `/place/jerusalem` Peek 시트 / Half 시트 / 레이어 바텀시트 / 3D 예루살렘 세로 뷰

---

## 7. 참고: Loop #6 대기 상태
- 예루살렘 5개 시대 3D 품질 개선 **Loop #6**(유일한 잔여 P1: 골목망 기반 필지 분할 연속 도시 조직[BC+헤롯] + P2 12건 + `qa_6` `70 dc` 확인)은 [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md)에 저장되어 있으며, 사용자가 **`"Loop 6"`** 호출 시 즉시 재개합니다.
