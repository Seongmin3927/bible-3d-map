# 성경 3D 지형 지도 (Bible 3D Terrain Atlas)

구글 3D맵처럼 이스라엘 및 중동 성경 지형을 입체 지구본·고도(DEM)·위성 이미지로 탐색하면서, 각 장소에 연결된 성경구절과 지리·역사 요약을 즉시 확인할 수 있는 **설교·성경공부용 웹 애플리케이션**입니다.

---

## 1. 배포 URL
- **라이브 웹서비스 (Cloudflare Workers Static Assets)**: https://bible-3d-map.wbluddy.workers.dev (`main` 브랜치 푸시 시 Cloudflare Workers Builds 자동 빌드·배포, `*.md` 변경은 빌드 제외)
- **GitHub 저장소**: https://github.com/Seongmin3927/bible-3d-map
- **로컬 실행**: `http://localhost:5173` (개발 서버) / `http://localhost:4173` (프로덕션 프리뷰)
- **정적 배포 설정**: `cloudflare.config.ts` (`cf` CLI 기반, 별도 백엔드·API 키 없음)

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

## 5. 향후 사용자 요청 기반 지형 · 성경 범위 추가/확장 가이드

**네, 가능합니다!** 본 앱의 3D 지도 엔진(MapLibre GL JS Globe + Esri/EOX 위성 + AWS Terrarium DEM)은 이미 **전 지구(세계 전역)**의 실제 위성 영상과 고도 데이터를 지원합니다. 따라서 로마 전역·출애굽 이집트·메소포타미아/바벨론·소아시아 등 **어떤 성경 지역이나 성경 본문 범위**든 엔진 재작성이나 백엔드 변경 없이 **데이터 파일 추가만으로 확장**할 수 있습니다.

### 새 지역 / 성경 범위 추가 절차
1. `src/data/places/<region>.ts` 파일을 생성해 `BiblePlace[]` 형식(위경도, `elevationMeters`, `scaleCompare`, `youthInsight`, 선택적 `eyeLevelView`, `verses`)으로 장소와 성경구절을 추가합니다.
   - 예: `roman-empire.ts`(로마·고린도·에베소·안디옥·다메섹), `exodus-egypt.ts`(라암셋·비돔·홍해·시나이), `mesopotamia.ts`(우르·바벨론·니느웨·하란)
2. `src/data/places/index.ts`의 `ALL_PLACES`에 새 배열을 병합합니다.
3. `src/data/regions.ts`에 새 지역 카메라 프리셋을 등록하거나 기존 `roman-empire` 항목의 `status`를 `'active'`로 변경합니다.
4. *(선택)* `src/data/tours.ts`에 해당 성경 책/사건 전용 스토리 여정(`StoryTour`)을 추가하면 3D 애니메이션 경로와 프리젠터 슬라이드로 즉시 사용할 수 있습니다.
5. `npm run test`로 좌표 범위·중복 ID·OSIS 형식·저작권 태그 무결성을 자동 검증합니다.

---

## 6. v2 고도화 주요 기능 (청년부 · 중고등부 현장 몰입)
- **공유 DEM 음영기복(`Hillshade`)**: 추가 타일 트래픽 없이 산맥·계곡의 입체 주름 강조 및 원클릭 토글
- **5종 시간대 · 대기 분위기 프리셋**: `한낮` · `새벽` · `노을` · `밤` · `세피아` 실시간 `sky` + `hillshade` + 색보정 전환
- **1인칭 눈높이 시선 (Eye-Level POV)**: 예루살렘(감람산 시선), 느보산(모세의 시선), 여리고, 마사다, 시내산 등 핵심 **15곳** 지원 (`V` 키 전환)
- **시네마틱 하단 자막 모드 & 순수 3D 뷰**: 설교 모드에서 3D 지형이 화면의 대부분을 차지하도록 하단 영화 자막 바로 표시 (`H` 키로 모든 UI 숨김/복원)
- **4대 성경 스토리 여정**: `예수님의 공생애 동선`, `출애굽 · 광야에서 약속의 땅으로`, `다윗 · 도망자에서 왕으로`, `선한 사마리아인 · '내려가는' 길` — 3D 애니메이션 경로 + 무선 프리젠터(`PageDown` / `PageUp` / `Space` / `←` / `→`) 진행
- **실시간 해발고도 HUD & SVG 지형 단면도**: 두 지점 간 DEM 실시간 샘플링 단면도(해수면 `0m` 점선), 나이스미스 도보 시간, 한국 랜드마크 체감 비교(롯데월드타워, 남산, 한라산, 서울~대전 등)

---

## 7. 데이터 및 지도 출처
- **지도 위성 타일**: Esri World Imagery (`ArcGIS`), EOX Sentinel-2 Cloudless (`EOxCloudless`)
- **3D 고도 데이터(DEM)**: AWS Open Data Terrarium Elevation Tiles
- **성경 지명 좌표 참조**: OpenBible.info `Bible-Geocoding-Data` (CC BY 4.0)
- **성경 구절**: 저작권 만료 개역한글판(1961) 검증 구절 및 설교용 자체 요약 (개역개정판 무단 본문 미포함)

---

## 8. 1세기 예루살렘 3D 현장 디오라마 파일럿 (`M12` ~ `M15`)
- **Colab T4 오프라인 제작**: `scripts/colab/build_jerusalem_glb.py`를 통해 실제 AWS DEM(`z=14`, 2.6×2.6km) 위에 2K 유기적 PBR 석회암 텍스처와 512px 헤롯 석축(ashlar) 텍스처, **헤롯 성전 · 성전산 · 안토니아 요새 · 1세기 성벽 · 골고다 언덕(성문 밖 세 십자가 · 돌무덤) · 실로암 못 · 다윗성 · 겟세마네/감람산**을 모델링해 Draco 압축 `.glb` (**1.07 MB / 93,818 tris**)로 내보냈습니다.
- **노트북 저사양 보호(8GB RAM · Intel UHD)**:
  - `예루살렘` 상세 패널/자막 바에서 **`3D 현장 들어가기`** 클릭 시 `Map3DView`를 완전 언마운트하고 `JerusalemSceneViewer`(Three.js, `React.lazy` 지연 로딩)만 단독 실행(WebGL 컨텍스트 1개 유지)
  - `pixelRatio <= 1.5`, 로컬 `public/draco/` WASM 디코더, 복귀 시 `dispose()` + `forceContextLoss()` 즉시 메모리 회수
- **조작**: 마우스 드래그 회전 / 휠 줌 / `WASD`·화살표 이동 / 숫자 `1`~`6` 핵심 시점 / `H` 순수 3D 뷰 / `Esc` 지도로 돌아가기
