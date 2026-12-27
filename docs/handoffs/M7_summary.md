# M7 완료 요약: v2 문서, 타입 확장, 30곳 체감·POV & 4대 스토리 여정 데이터

- **상태**: 완료
- **변경/생성 파일**:
  - `docs/1_PRD.md`, `docs/2_TECH_SPEC.md`, `docs/3_WORK_UNITS.md`, `docs/4_FINAL_CHECKLIST.md`: v2 고도화(`M7`~`M11`) 범위 및 체크리스트 추가
  - `src/types/bibleMap.ts`: `AtmospherePreset`, `ViewPerspective`, `EyeLevelView`, `TourStep`, `StoryTour`, `ElevationPoint`, `KoreaComparison`, `WalkingStats`, `TerrainProfileResult`, `ComparePairPreset` 추가 및 `BiblePlace` 확장(`elevationMeters`, `scaleCompare`, `youthInsight`, `eyeLevelView?`)
  - `src/data/places/israel.ts`: 30곳 전체에 수치 해발고도, 한국 체감 비교, 청년·청소년 지형 인사이트 추가 + 핵심 15곳 `eyeLevelView`(`pitch: 77~80°`) 추가
  - `src/data/tours.ts`: 청년부·중고등부 설교용 4대 성경 스토리 여정(`예수님의 공생애 동선`, `출애굽 · 광야에서 약속의 땅으로`, `다윗 · 도망자에서 왕으로`, `선한 사마리아인 · '내려가는' 길`) 및 `getTourById` 헬퍼 작성
  - `src/data/places.test.ts`, `src/data/tours.test.ts`: v2 필드/POV/스토리 여정 무결성 테스트 추가
- **실행한 테스트 및 결과**:
  - 아래 검증 명령 결과 참조
- **관련 디버깅 로그**: 없음
- **다음 모듈(`M8`, `M9`)을 위한 주의사항**:
  - `M8`(`src/components/map/mapStyle.ts`, `src/components/map/Map3DView.tsx`, `src/index.css`)과 `M9`(`src/utils/terrainProfile.ts`, `src/utils/terrainProfile.test.ts`, `src/components/map/RouteOverlayLayer.tsx`, `src/components/panel/ElevationProfileDrawer.tsx`)는 파일 경로가 완전히 분리되어 병렬 실행 가능
  - `M8`에서는 `M10`에서 `App.tsx`를 전환할 때까지 `Map3DViewProps`의 `tone?: MapTone`을 선택적 하위호환으로 유지해 `typecheck`가 계속 통과하도록 한다
  - `M9`의 `RouteOverlayLayer`에서는 스타일에 `glyphs` URL이 없으므로 `symbol`(`text-field`) 레이어를 절대 사용하지 않는다
