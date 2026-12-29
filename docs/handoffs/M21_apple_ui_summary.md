# M21 Handoff Summary — "Sacred Obsidian Glass" Apple 감성 UI 리디자인

> 기준 기획서: `apple_ui_redesign_spec.md` (사용자 승인 완료)  
> 범위: **순수 UI/UX·CSS·레이아웃 계층만 수정** (Three.js 3D 엔진·셰이더·텍스처·heightfield, MapLibre DEM/타일 로직, 성경 데이터·저작권 고지 100% 보존)

## 1. 주요 변경 사항 (`UI-1` ~ `UI-4`)

### `UI-1` 디자인 토큰 · 타이포그래피 · 마커
- `index.html`, `src/index.css`:
  - `Pretendard Variable` + 말씀 전용 `Noto Serif KR` 조합 적용 및 전역 `word-break: keep-all` 추가.
  - 중성 옵시디언 글래스(`.glass-panel`, `.glass-island`, `.glass-popover`, `.glass-well`), 절제된 단일 샴페인 골드 포인트(`#E5B869`), 화이트 반투명 세그먼트 컨트롤(`.seg-track`, `.seg-active`), `prefers-reduced-motion` 존중.
  - LightningCSS 빌드 산출물에 표준 `backdrop-filter` + `-webkit-backdrop-filter` 모두 유지되도록 순서 교정(`DBG-011`).
- `src/components/common/placeMeta.ts`: 뮤트 카테고리 도트 컬러(`#E5B869`, `#7CC4A6`, `#74B9E8`, `#DE9A70`, `#A8A2E6`) 및 무채색 뱃지 정리.
- `src/components/map/PlaceMarkers.tsx`: Apple Maps 프로스트 라벨 알약, `Pretendard` 폰트, `z-index` 범위 정리(`6~30`).

### `UI-2` 탐색 · 상세 · 맵 컨트롤
- `src/components/panel/RegionSwitcher.tsx`: 2칸 노란 카드 → `h-8` 슬림 세그먼트 캡슐.
- `src/components/panel/SearchSidebar.tsx`: 폭 `300px`, 3단 미니멀 헤더, 접이식 필터 팝오버(`Escape` 닫기 + 균형 2×3 그리드로 `지역` 외톨이 줄바꿈 제거), border-less hairline 리스트(초기 가시 지명 **9곳**).
- `src/components/panel/PlaceDetailPanel.tsx`: border soup 제거, 1줄 메타 요약, 단일 `btn-gold-hero` CTA(`3D 현장 들어가기`), Apple Books 스타일 성경 구절 상단 배치.
- `src/components/panel/MapControls.tsx`: 위성/구름없음·음영기복·과장 배율을 단일 `Layers` 팝오버로 통합, 설교 모드 시 `dimmed` 처리.
- `src/App.tsx`: `1440px` 미만 데스크톱에서 상세/여정/단면도 오픈 시 좌측 사이드바 자동 접힘, `MapControls` 래퍼 상태별 `key` 분리 및 `transition-opacity` 적용으로 우측 도킹 잔류 버그 해결(`DBG-011`).

### `UI-3` 설교 · 여정 · 단면도 · 출처
- `src/components/panel/SermonToolbar.tsx`: `flex-nowrap` 1줄 Dynamic Island(`h-11`, `44px`), 5종 분위기 아이콘 세그먼트, 보조 옵션 `⋯` 팝오버 수납.
- `src/components/panel/CinematicSubtitleBar.tsx`: Keynote 자막 감성, 유색 알약 노이즈 제거.
- `src/components/panel/TourPlayerBar.tsx`: 버튼 내부 `<kbd>` 제거(툴팁 이동), 슬림 2단 레이아웃, 비활성 버튼 대비 개선.
- `src/components/panel/ElevationProfileDrawer.tsx`: 컴팩트 간격·SVG 패딩 재설계로 세로 잘림 및 `0m` 라벨 충돌 완전 제거, 샴페인 골드 차트 적용.
- `src/components/common/AttributionModal.tsx`: `glass-popover` 톤 통일, 출처·CC BY·개역한글 저작권 고지 100% 보존.

### `UI-4` 1세기 예루살렘 3D 뷰어 HUD
- `src/components/scene/JerusalemSceneViewer.tsx` *(HUD JSX만 수정)*:
  - 상단 1줄 양끝 균형 배치, 개발자 텔레메트리(`tris / draw calls`)는 `?debug=1`일 때만 노출.
  - 3D 핫스팟 프로스트 캡슐, 6시점 미니멀 알약, 조작 안내(`?` 팝오버)와 성경 말씀 카드 완전 분리.

## 2. 검증 결과
- `npm run test`: **6개 파일 / 43개 테스트 통과**
- `npm run typecheck`: 통과 (exit 0)
- `npm run build`: 통과 (`index-8WLyrknv.css` `117.54 kB`, `JerusalemSceneViewer-CMNb30Qu.js` `457.35 kB`, `index-DhOhNkX0.js` `1,698.87 kB`)
- **브라우저 시각 검증 (`http://localhost:4174/`)**:
  - `1280×800` 초기 화면 / 필터 팝오버(`Escape` 닫기) / 예루살렘 상세(좌측 자동 접힘) / 레이어 팝오버 / 스토리 여정 / 지형 단면도(잘림 0건) / 1세기 예루살렘 3D 통과.
  - `1024×768` 설교 모드: `SermonToolbar` 1줄(`44px`), `MapControls` 우측 도킹(`right: 16px`, 카드 여백 `~31px`), 디밍 정상.
  - `390×844` 모바일: 바텀 시트 및 상단 컨트롤 간섭 없음.
  - 콘솔/WebGL 오류 **0건** (초기 1회 동적 청크 로드 지연 `ERR_ABORTED`는 재시도 후 정상).

## 3. 보류 사항 (사용자 확인 필요)
- 로컬 프리뷰 서버(`http://localhost:4174/`) 실행 중.
- 원격 GitHub 푸시(Cloudflare 자동 재배포)는 사용자 확인 후 진행.
