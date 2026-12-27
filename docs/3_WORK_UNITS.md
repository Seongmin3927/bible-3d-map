# 3. 단위 작업 명세서 (Work Units)

## 실행 원칙
- 각 모듈은 메인 오케스트레이터가 독립 서브에이전트에 위임해 구현한다.
- 모든 모듈은 완료 직후 단독 테스트 가능해야 한다.
- 오류 디버깅 시 `docs/DEBUG_LOG.md`에 발견·원인 진단·해결을 기록한다.
- 모듈 완료 시 `docs/handoffs/M{n}_summary.md`를 작성하고 Git 커밋한다.

## 의존성 및 병렬화 맵
- `M1` (기반 세팅·문서·타입) → `M2` (데이터), `M3` (3D 지도 엔진) **병렬 가능** → `M4` (핀·검색·성경구절 패널 통합) → `M5` (설교 모드·로마 확장 슬롯·예외/반응형) → `M6` (최종 검증·README·회고록)

---

### M1: 프로젝트 기반 세팅 & 사전 계획 문서·규칙 확정
- **목표**: Vite/React/TS/Tailwind/MapLibre 환경 구성, `docs/` 5종 + `GEMINI.md` + `src/types/bibleMap.ts` 작성
- **선행 조건**: 없음
- **실행 모드**: 순차 (메인 오케스트레이터 직접 초기화)
- **독립 테스트 및 완료 기준**:
  - [x] `npm run typecheck`, `npm run build` 통과
  - [x] 초기 Git 커밋 체크포인트 생성

---

### M2: 이스라엘 핵심 성경 지명 & 구절 데이터 모듈
- **목표**: 이스라엘/중동 핵심 성경 지명 30곳(OpenBible.info 좌표 기준)과 관련 성경구절, 지역 프리셋(`israel-core`, `roman-empire` 확장 슬롯), 데이터 무결성 테스트 작성
- **선행 조건**: `M1` 완료 (`src/types/bibleMap.ts`)
- **실행 모드**: 병렬 워커 (수정 경로: `src/data/**`)
- **구현 항목**:
  - [ ] `src/data/regions.ts` (이스라엘 활성, 로마 전역 준비중 슬롯)
  - [ ] `src/data/places/israel.ts` (30곳, 정확한 위경도·카메라·지리 요약·OSIS·성경구절)
  - [ ] `src/data/places/index.ts` (지역별 로더, 검색/조회 유틸)
  - [ ] `src/data/places.test.ts` (위경도 범위, 중복 ID, OSIS 형식, 저작권 안전 태그 검증)
- **독립 테스트 및 완료 기준**:
  - [ ] `npm run test -- src/data/places.test.ts` 통과

---

### M3: MapLibre 3D 지구본·지형 뷰어 엔진
- **목표**: API 키 없는 Google 3D Maps 스타일의 MapLibre 지구본 + AWS Terrarium DEM + Esri/EOX 위성 타일 전환 + `flyTo`/지형 과장/자동 회전/WebGL 폴백 구현
- **선행 조건**: `M1` 완료 (`src/types/bibleMap.ts`)
- **실행 모드**: 병렬 워커 (수정 경로: `src/components/map/mapStyle.ts`, `src/components/map/Map3DView.tsx`, `src/components/common/ErrorBoundary.tsx`)
- **구현 항목**:
  - [ ] `mapStyle.ts` (Globe projection, sky atmosphere, `encoding: 'terrarium'` DEM, Esri/EOX 스위칭)
  - [ ] `Map3DView.tsx` (드래그/회전/기울기/줌, `flyTo`, 지형 과장 `1.0~3.5x`, 자동 회전, 타일 에러 안내)
  - [ ] `ErrorBoundary.tsx` (런타임 및 WebGL 미지원 폴백)
- **독립 테스트 및 완료 기준**:
  - [ ] `npm run typecheck` 및 `npm run build` 통과 (단독 마운트 가능)

---

### M4: 3D 지명 핀·라벨, 검색 사이드바, 성경구절 상세 패널 통합
- **목표**: 지도 위 카테고리별 3D 핀·한글 라벨과 우측 성경구절 패널, 좌측 검색·필터 사이드바, 출처 모달을 `App.tsx`로 완전 통합
- **선행 조건**: `M2`, `M3` 완료
- **실행 모드**: 순차 워커
- **구현 항목**:
  - [ ] `src/components/map/PlaceMarkers.tsx` (카테고리 색상/아이콘, 선택 강조, 클릭 Fly-To)
  - [ ] `src/components/panel/SearchSidebar.tsx` (한글/영문/별칭 검색, 구약/신약·유형 필터, 지명 목록)
  - [ ] `src/components/panel/PlaceDetailPanel.tsx` (성경구절 카드, 복사 기능, 고도/확신도 배지, 이전/다음 장소 이동)
  - [ ] `src/components/panel/MapControls.tsx` (지형 과장 슬라이더, 베이스맵 전환, 전경 리셋, 나침반)
  - [ ] `src/components/common/AttributionModal.tsx` (타일/OpenBible/번역본 출처)
  - [ ] `src/hooks/useFilteredPlaces.ts` 및 단위 테스트
- **독립 테스트 및 완료 기준**:
  - [ ] `npm run test`, `npm run typecheck`, `npm run build` 통과

---

### M5: 설교/프레젠테이션 모드, 로마 전역 확장 슬롯, 예외·반응형 마감
- **목표**: 강대상 프로젝터에 적합한 설교 모드(UI 접기, 글자 크기, 자동 회전, 세피아 색감 필터), 지역 전환 UI(이스라엘↔로마 전역 미리보기), URL 쿼리 안전 파싱(`?place=...`), 단축키 및 모바일 바텀시트 마감
- **선행 조건**: `M4` 완료
- **실행 모드**: 순차 워커
- **구현 항목**:
  - [ ] 설교 모드 토글(글자 크기 `md`/`lg`/`xl`, 전체화면, 3D 천천히 회전, 지도 색감 `위성`/`고대 세피아`)
  - [ ] 지역 선택 드롭다운(`이스라엘 핵심`, `로마 전역 (준비 중)` — 선택 시 지중해 줌아웃 미리보기 및 확장 안내)
  - [ ] `?place=jerusalem` 안전 딥링크 및 잘못된 파라미터 방어, 키보드 단축키(`/`, `Esc`, `R`)
  - [ ] 반응형 모바일 바텀시트/드로어 레이아웃 점검
- **독립 테스트 및 완료 기준**:
  - [ ] `npm run test`, `npm run typecheck`, `npm run build` 통과

---

### M6: 최종 체크리스트 감사, 브라우저 시각 검증, README 및 회고록
- **목표**: `docs/4_FINAL_CHECKLIST.md` 전 항목 검증, 브라우저 서브에이전트를 통한 실제 3D 지형·Fly-To·구절 패널 스크린샷 확인, 루트 `README.md` 및 `retrospective.md` 작성
- **선행 조건**: `M5` 완료
- **실행 모드**: 검증 서브에이전트 + 마무리
- **독립 테스트 및 완료 기준**:
  - [ ] `docs/4_FINAL_CHECKLIST.md` 전 항목 검증 완료
  - [ ] `walkthrough.md`에 실제 렌더링 스크린샷 포함
