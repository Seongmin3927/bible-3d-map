# 2. 기술 명세서 (Tech Spec)

## 2.1 시스템 아키텍처 및 단계별 전략
- **1단계 (로컬 개발)**: Vite 개발 서버 + 정적 큐레이션 데이터(`src/data/`) + 무료 공개 지도/고도 타일(무인증)
- **2단계 (클라우드 배포)**: 정적 번들(`dist/`)을 Vercel / Netlify / GitHub Pages에 그대로 배포 (환경변수·DB 마이그레이션 불필요)
- **확장 전략 (이스라엘 → 로마 전역)**: 지도 엔진은 처음부터 전 세계 3D 지구본(`projection: { type: 'globe' }`)을 사용하며, 추후 `src/data/places/roman-empire.ts`를 추가하고 `src/data/regions.ts`의 `roman-empire` 플래그를 활성화하면 엔진 수정 없이 신약 로마 전역으로 확장된다.

## 2.2 기술 스택 및 외부 데이터 소스
| 영역 | 기술 / 서비스 | 비고 / 라이선스 |
| :--- | :--- | :--- |
| Frontend | React 19 + TypeScript + Vite | 정적 SPA |
| Styling | Tailwind CSS v4 + Lucide React | 다크·설교용 고대비 테마 |
| 3D Map Engine | MapLibre GL JS | BSD-3-Clause, API 키 불필요 |
| Elevation (DEM) | AWS Open Data Terrarium Tiles | `encoding: 'terrarium'`, 무료·무인증 |
| Satellite Imagery | Esri World Imagery (기본) / EOX Sentinel-2 Cloudless (보조 전환) | 출처 표기 필수 |
| Geocoding Reference | OpenBible.info Bible-Geocoding-Data 기반 좌표 큐레이션 | CC BY 4.0 출처 표기 |
| Bible Verse Policy | 저작권 만료 **개역한글(KRV)** 또는 설교용 **요약(SUMMARY)** / 사용자 커스텀 교체 | 개역개정(1998) 무단 내장 금지 |
| Test | Vitest + TypeScript (`tsc --noEmit`) | 데이터/필터/예외 단위 테스트 |

## 2.3 디렉터리 구조
```text
bible-3d-map/
├── GEMINI.md
├── README.md
├── retrospective.md
├── docs/
│   ├── README.md
│   ├── 1_PRD.md
│   ├── 2_TECH_SPEC.md
│   ├── 3_WORK_UNITS.md
│   ├── 4_FINAL_CHECKLIST.md
│   ├── DEBUG_LOG.md
│   └── handoffs/
├── src/
│   ├── types/bibleMap.ts
│   ├── data/
│   │   ├── regions.ts
│   │   ├── places/
│   │   │   ├── israel.ts
│   │   │   └── index.ts
│   │   └── places.test.ts
│   ├── components/
│   │   ├── map/
│   │   │   ├── Map3DView.tsx
│   │   │   ├── mapStyle.ts
│   │   │   └── PlaceMarkers.tsx
│   │   ├── panel/
│   │   │   ├── PlaceDetailPanel.tsx
│   │   │   ├── SearchSidebar.tsx
│   │   │   └── MapControls.tsx
│   │   └── common/
│   │       ├── AttributionModal.tsx
│   │       └── ErrorBoundary.tsx
│   ├── hooks/
│   │   ├── useFilteredPlaces.ts
│   │   └── useFilteredPlaces.test.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 2.4 핵심 데이터 모델 (`src/types/bibleMap.ts`)
- `RegionConfig`: 지역 프리셋(`israel-core`, `roman-empire`), 중심 좌표/줌/기울기, 활성 여부
- `BiblePlace`: 지명 ID, 한글/영문명, 별칭, 지역, 시대(`old-testament` | `new-testament` | `both`), 유형(`city` | `mountain` | `water` | `wilderness` | `region`), 위경도(`lat`, `lng`), 고도 메모, 권장 카메라(`zoom`, `pitch`, `bearing`), 지리 요약, 성경구절 배열, 고증 확신도(`certain` | `probable` | `traditional`)
- `BibleVerseRef`: 구절 ID, 한글 장·절 표기, OSIS 코드, 번역본 유형(`KRV` | `SUMMARY` | `CUSTOM`), 본문/요약 텍스트, 사건 제목

## 2.5 보안·운영 기준 (MVP vs 운영)
- **비밀 키 보관**: MVP는 무인증 공개 타일만 사용하므로 코드·Git에 API 키/토큰이 전혀 존재하지 않음. 추후 Google 3D Tiles/Cesium Ion 등을 선택적으로 연결할 경우 반드시 `.env` 및 서버 프록시로 분리.
- **입력/URL 방어**: `?place=...` 쿼리 파라미터, 검색 입력값은 엄격한 화이트리스트 매칭/이스케이프 처리(HTML 인젝션 방지, `dangerouslySetInnerHTML` 금지).
- **WebGL/타일 장애 방어**: WebGL 미지원 브라우저 및 오프라인/타일 차단 환경에서도 크래시 없이 안내 UI 및 장소 목록·구절 열람 기능 유지.
- **저작권 준수**: `개역개정판(1998)` 무단 본문 미포함, 지도 타일 및 OpenBible.info 출처를 화면 및 모달에 명시.
- **운영 전환 시 보류 항목**: PMTiles 자체 DEM 호스팅(트래픽 증가 시 AWS S3 과부하 대비), 다국어 지원, 교회별 커스텀 설교 경로 저장(Supabase 등).

---

## 2.6 v2 고도화 아키텍처 (M7~M11)
- **공유 DEM 음영기복(`hillshade`)**: 기존 `aws-terrain` `raster-dem` 소스를 `terrain`과 `hillshade` 레이어가 공유해 추가 타일 트래픽·API 키 없이 산맥과 골짜기 음영을 1:1 정합 렌더링한다.
- **5종 분위기 프리셋 (`AtmospherePreset`)**: `'day' | 'dawn' | 'sunset' | 'night' | 'sepia'` — 스타일 리로드 없이 `map.setSky(...)`, `hillshade` 페인트 속성, CSS 색보정 클래스(`.map-atmo-*`)로 실시간 전환한다.
- **실시간 고도 & 지형 단면도**: `map.queryTerrainElevation(lngLat, { exaggerated: false })`를 120ms 쓰로틀로 조회하며, 미로드 타일 구간은 출발·도착 `elevationMeters` 기준 선형 보간으로 안전하게 폴백한다.
- **3D 경로 오버레이 (`RouteOverlayLayer`)**: 스타일에 `glyphs` URL이 없으므로 `symbol`(`text-field`) 레이어를 쓰지 않고 GeoJSON `line`(글로우+대시 애니메이션) + `circle` 경유지 레이어만 사용해 오류 없이 렌더링한다.
- **확장성 (사용자 요청 지형/성경 범위 추가)**: 전역 3D 지구본 및 공개 위성/DEM 엔진을 그대로 유지하므로, 향후 **로마 전역·출애굽 이집트·바벨론·특정 성경 책/장**을 추가할 때도 `src/data/places/*.ts`, `src/data/tours.ts`, `src/data/regions.ts` 데이터 파일 추가만으로 확장 가능하다.
