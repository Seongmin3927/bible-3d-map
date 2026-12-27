# 성경 3D 지형 지도 (Bible 3D Terrain Atlas)

구글 3D맵처럼 이스라엘 및 중동 성경 지형을 입체 지구본·고도(DEM)·위성 이미지로 탐색하면서, 각 장소에 연결된 성경구절과 지리·역사 요약을 즉시 확인할 수 있는 **설교·성경공부용 웹 애플리케이션**입니다.

---

## 1. 배포 URL
- **로컬 실행**: `http://localhost:5173` (개발 서버) / `http://localhost:4173` (프로덕션 프리뷰)
- **정적 배포**: 별도 백엔드나 API 키가 필요 없으므로 `dist/` 결과물을 Vercel, Netlify, GitHub Pages 등에 그대로 배포할 수 있습니다.

---

## 2. APP 소개

### 핵심 가치
- **무료·무인증 3D 지형**: API 키나 결제 계정 없이 **MapLibre GL JS (Globe + Terrain)**, **AWS Open Data Terrarium DEM**, **Esri World Imagery / EOX Sentinel-2 Cloudless** 위성 타일을 조합해 동작합니다.
- **이스라엘 우선 구현 → 로마 전역 확장 설계**: 1차 버전은 이스라엘·중동 핵심 성경 지명 **30곳**(유다/예루살렘, 갈릴리/북부, 사마리아/해안/요단, 남부/트란스요단)과 **76개 성경구절 참조**를 제공하며, 동일한 전역 3D 지구본 위에서 추후 `roman-empire.ts` 데이터만 추가하면 신약 로마 전역 및 바울 전도여행으로 즉시 확장할 수 있습니다.
- **저작권 안전한 성경구절 구조**: 저작권이 만료된 **개역한글판(KRV)** 검증 구절(12개)과 설교용 **구절 요약(SUMMARY)**(64개)을 구분해 탑재했으며, 저작권 보호 대상인 개역개정판(1998) 본문은 무단 포함하지 않았습니다.

### 주요 기능
- 마우스 드래그(이동), 우클릭/`Ctrl`+드래그(회전·기울기), 휠(줌), 지구본 축소 및 부드러운 **Fly-To** 카메라 이동
- 실시간 **지형 과장 조절(1.0x ~ 3.5x)** — 유다 산지, 요단 열곡, 사해, 헐몬산의 입체 고저 강조
- 베이스맵 전환(**위성** Esri / **구름없음** EOX) 및 색감 전환(**위성** / **고대 세피아**)
- 한글·영문·별칭(`시온`, `수가` 등)·성경구절 검색, 구약/신약 필터, 지형 유형 필터
- **설교 / 프레젠테이션 모드**: 사이드바 자동 접기, 성경구절·지도 라벨 글자 크기 확대(`보통`/`크게`/`특대`), 3D 자동 회전, 전체화면 토글
- 구절 복사 버튼, 장소 딥링크 공유(`?place=jerusalem`), 이전/다음 장소 순환 탐색
- 키보드 단축키: `/` 검색 포커스, `Esc` 팝오버/모달/패널/설교 모드 순 닫기, `R` 전경 리셋, `←`/`→` 이전·다음 장소

---

## 3. APP 사용 방법

### 실행 방법
```bash
# 의존성 설치
npm install

# 로컬 개발 서버 실행
npm run dev

# 테스트 · 타입체크 · 프로덕션 빌드
npm run test
npm run typecheck
npm run build

# 빌드 결과 미리보기
npm run preview
```

### 화면 구성 및 조작
1. **초기 화면**: 좌측 검색·필터 사이드바와 이스라엘 3D 위성·고도 지형이 열립니다.
2. **장소 이동**: 지도 위 컬러 핀(도시=앰버, 산=에메랄드, 바다·강=하늘색, 광야=오렌지, 지역=보라)을 클릭하거나, 좌측 목록에서 장소를 선택하면 3D 카메라가 부드럽게 비행 이동(Fly-To)하며 우측(모바일은 하단 바텀시트)에 성경구절 패널이 열립니다.
3. **설교 모드**: 우측 상단 `설교 모드` 버튼을 누르면 프로젝터에 적합한 큰 글씨와 넓은 지도 화면으로 전환되며, 자동 회전·고대 세피아 색감·전체화면을 제어할 수 있습니다.
4. **로마 전역 미리보기**: 좌측 상단 지역 전환기에서 `로마 전역 · 신약 (준비 중)`을 선택하면 지중해 전역을 미리 볼 수 있습니다.

> [!NOTE]
> `npm run build` 후 브라우저에서 직접 화면을 확인할 수 있습니다. (최종 시각 검증 스크린샷은 대화의 `walkthrough.md` 아티팩트에서 확인하세요.)

---

## 4. GitHub 폴더 구조

```text
bible-3d-map/
├── GEMINI.md                     # 에이전트 상시 작업 규칙
├── README.md                     # 프로젝트 소개 및 사용 방법 (현재 문서)
├── retrospective.md              # 사용자 직접 작성용 회고록 템플릿
├── docs/                         # project-process-lite 기획·설계·검증 문서
│   ├── README.md                 # 에이전트용 문서 인덱스
│   ├── 1_PRD.md                  # Phase 0 범위 워크북 & 요구사항
│   ├── 2_TECH_SPEC.md            # 아키텍처, 데이터 스키마, 보안·저작권 기준
│   ├── 3_WORK_UNITS.md           # M1~M6 단위 작업 명세서
│   ├── 4_FINAL_CHECKLIST.md      # 최종 통합·예외·보안 체크리스트
│   ├── DEBUG_LOG.md              # 디버깅 로그 (발견·원인 진단·해결)
│   └── handoffs/                 # 모듈별 완료 인수인계 요약
├── src/
│   ├── types/bibleMap.ts         # 공통 TypeScript 데이터 계약
│   ├── data/
│   │   ├── regions.ts            # 지역 프리셋 (israel-core 활성, roman-empire 확장 슬롯)
│   │   ├── places/
│   │   │   ├── israel.ts         # 이스라엘 핵심 성경 지명 30곳 & 구절 76개
│   │   │   └── index.ts          # 지역별 데이터 로더·검색 유틸
│   │   └── places.test.ts        # 좌표·OSIS·저작권 무결성 테스트
│   ├── components/
│   │   ├── map/
│   │   │   ├── mapStyle.ts       # MapLibre 지구본/위성/AWS Terrarium DEM 스타일
│   │   │   ├── Map3DView.tsx     # 3D 카메라 Fly-To, 과장, 자동 회전, 폴백
│   │   │   └── PlaceMarkers.tsx  # 카테고리별 3D 핀·한글 라벨 오버레이
│   │   ├── panel/
│   │   │   ├── RegionSwitcher.tsx    # 이스라엘 ↔ 로마 전역 전환 UI
│   │   │   ├── SearchSidebar.tsx     # 검색·시대/유형 필터·지명 목록
│   │   │   ├── PlaceDetailPanel.tsx  # 성경구절 카드·복사·링크 공유·이전/다음
│   │   │   ├── MapControls.tsx       # 줌·나침반·리셋·지형 과장·위성 전환
│   │   │   └── SermonToolbar.tsx     # 설교 모드·글자 크기·회전·세피아·전체화면
│   │   └── common/
│   │       ├── AttributionModal.tsx  # 타일/OpenBible/번역본 출처 안내 모달
│   │       ├── ErrorBoundary.tsx     # 런타임 오류 폴백
│   │       └── placeMeta.ts          # 한글 배지/좌표 포맷 메타
│   ├── hooks/
│   │   ├── useFilteredPlaces.ts
│   │   └── useFilteredPlaces.test.ts
│   ├── utils/
│   │   ├── urlParams.ts          # ?place= 안전 파싱 및 딥링크 유틸
│   │   ├── urlParams.test.ts
│   │   └── clipboard.ts          # 클립보드 복사 유틸
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. 향후 로마 전역(신약) 확장 가이드
1. `src/data/places/roman-empire.ts`를 생성해 `BiblePlace[]` 형식(`region: 'roman-empire'`)으로 로마·고린도·에베소·안디옥·다메섹 등 지명과 성경구절을 추가합니다.
2. `src/data/places/index.ts`의 `ALL_PLACES`에 `ROMAN_EMPIRE_PLACES`를 병합합니다.
3. `src/data/regions.ts`의 `roman-empire` 항목 `status`를 `'active'`로 변경합니다.

---

## 6. 데이터 및 지도 출처
- **지도 위성 타일**: Esri World Imagery (`ArcGIS`), EOX Sentinel-2 Cloudless (`EOxCloudless`)
- **3D 고도 데이터(DEM)**: AWS Open Data Terrarium Elevation Tiles
- **성경 지명 좌표 참조**: OpenBible.info `Bible-Geocoding-Data` (CC BY 4.0)
- **성경 구절**: 저작권 만료 개역한글판(1961) 검증 구절 및 설교용 자체 요약 (개역개정판 무단 본문 미포함)
