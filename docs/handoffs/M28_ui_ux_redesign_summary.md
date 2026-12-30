# M28 UI/UX 전면 개편 & PWA `standalone` 완료 요약 (`M28_ui_ux_redesign_summary.md`)

- **상태**: 로컬 체크포인트 완료 (**`git push` 미실행**, `origin/main`은 `e21c6c0` Loop #5 운영 배포 상태)
- **계획서**: [M28_ui_ux_redesign_plan.md](./M28_ui_ux_redesign_plan.md)
- **검증 게이트**: `npm run check` 통과 (`validate:content` 60장소 0경고 · **17/17 파일, 77/77 테스트** · `tsc --noEmit` 0오류 · Vite 빌드 + SEO 68페이지 생성)
- **PWA 검증**: `dist/manifest.webmanifest` (`"display": "standalone"`), `dist/icons/{icon-192,icon-512,icon-maskable-512}.png` (PNG 헤더 `137,80,78,71`), `dist/place/jerusalem/index.html` (`manifest`·`theme-color`·`viewport-fit=cover` 상속 확인), 로컬 프리뷰 `/manifest.webmanifest`·`/icons/icon-192.png` HTTP `200`

## 주요 변경 파일
- PWA · 전역: `index.html`, `public/manifest.webmanifest`, `public/icons/*`, `src/hooks/useInstallPrompt.ts`, `src/hooks/useFullscreen.ts`, `src/index.css`
- 3D 현장 뷰어: `src/components/scene/shared/SceneViewerShell.tsx`
- 3D 지도 & 패널: `src/App.tsx`, `src/components/panel/SearchSidebar.tsx`, `src/components/panel/RegionSwitcher.tsx`, `src/components/panel/PlaceDetailPanel.tsx`, `src/components/panel/MapControls.tsx`, `src/components/panel/SermonToolbar.tsx`, `src/components/panel/TourPlayerBar.tsx`, `src/components/panel/CinematicSubtitleBar.tsx`, `src/components/panel/ElevationProfileDrawer.tsx`, `src/components/common/AttributionModal.tsx`

## 3개 뷰포트 시각 검수 결과 (콘솔/WebGL/GLSL/404 오류 0건)
- **데스크톱 (`1280×800`)**: 초기 캔버스 94%+ 개방, Peek 카드(위경도 제거·`3D 현장 보기`), 2탭 레이어(`지형`|`성경`), 4탭 단일행 `RegionSwitcher`, 3D 현장 1줄 상단바(`tris · dc` 숨김)·1줄 확장형 성경 필·`설정` 팝오버(핫스팟 비침 제거).
- **태블릿 (`768×1024`)**: `성경` 레이어 탭 및 3D 현장 뷰어 겹침/잘림 0건. *(참고: QA는 세로 태블릿 `768×1024`로 검증)*
- **모바일 (`390×844`)**: 상단 `설교` 버튼 우측 고정(검색 필 겹침 해소), `26dvh` Peek 스와이프 바텀시트, 3D 현장 1줄 상단바·엄지존 시점 바·`설정` 바텀시트.

## Loop #6 대기 안내
- 예루살렘 5개 시대 3D 품질 개선 **Loop #6**은 [M27_5_next_steps_plan.md](./M27_5_next_steps_plan.md)에 저장되어 있으며, **`"Loop 6"`** 호출 시 즉시 재개합니다.
