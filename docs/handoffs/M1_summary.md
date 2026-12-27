# M1 완료 요약: 프로젝트 기반 세팅 & 사전 계획 문서·규칙 초기화

- **상태**: 완료
- **변경/생성 파일**:
  - `GEMINI.md`: 프로젝트 상시 규칙 (사전 문서 선행 읽기, DEBUG_LOG 의무 기록, 보안·저작권 원칙)
  - `docs/1_PRD.md`, `docs/2_TECH_SPEC.md`, `docs/3_WORK_UNITS.md`, `docs/4_FINAL_CHECKLIST.md`, `docs/README.md`, `docs/DEBUG_LOG.md`
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`
  - `src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/types/bibleMap.ts`
- **주요 구현 및 결정 사항**:
  - React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + MapLibre GL JS v5 + Lucide React + Vitest 구성 완료
  - API 키 없는 완전 무료 공개 타일(Esri World Imagery / EOX Sentinel-2 / AWS Terrarium DEM) 기반 아키텍처 확정
  - 공통 계약 타입 `src/types/bibleMap.ts` 확정 (`RegionId`, `BiblePlace`, `BibleVerseRef`, `BasemapId`, `MapTone`, `FontScale` 등)
- **실행한 테스트 및 결과**:
  - `npm run typecheck`: 통과
  - `npm run build`: 통과 (`vite build` 655ms)
- **관련 디버깅 로그**: 없음
- **다음 모듈(`M2`, `M3`)을 위한 주의사항**:
  - `M2` (`src/data/**`)와 `M3` (`src/components/map/mapStyle.ts`, `src/components/map/Map3DView.tsx`, `src/components/common/ErrorBoundary.tsx`)는 수정 경로가 완전히 분리되어 있으므로 병렬 실행 가능
  - 병렬 실행 시 `docs/DEBUG_LOG.md` 충돌을 방지하기 위해 워커는 디버깅 내역을 반환 요약으로 전달하고 메인 오케스트레이터가 일괄 병합 기록한다
  - `M2`는 `개역개정판(1998)` 본문을 절대 무단 포함하지 말고, 저작권 만료된 `개역한글(KRV)` 또는 `SUMMARY`(설교용 요약) 태그를 정확히 구분해 작성한다
