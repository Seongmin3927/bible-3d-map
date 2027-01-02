# M29 오픈소스 업그레이드 마스터 기획서 (`M29_opensource_upgrade_plan.md`)

> **작성일**: 2026-12-31  
> **현재 기준 상태**: `M27.5` Loop #5 (`7.60 / 10`, 잔여 `P1 1건 · P2 12건`) · `M28` 미니멀 UI/UX & PWA 완료  
> **전략 요약**: **전면 교체(대체) 없음** — 현존 오픈소스 중 `bible-3d-map`의 설교 기능·5대 시대 예루살렘·8개 3D 씬·QR/SEO/PWA 구성을 대체할 프로젝트가 없으므로, **기존 `MapLibre GL JS + Three.js` 스택을 유지한 채 병목별 검증된 오픈소스를 단계적으로 이식**한다.

---

## 1. 기획 배경 · 제약 조건 · 목표

### 1.1 현재 병목 진단
1. **3D 현장 시각 천장** (`docs/handoffs/M27_5_opus_game_qa_report.md`): 순수 코드로 주택·나무·하늘·물·그림자·가림 판정을 모두 구현해 *"빈 땅 위 흰 상자 같은 도시"*, *"민트색 덩어리 올리브나무"*, *"단조로운 수면·접지감"*이 반복됨.
2. **원격 타일 의존성** (`src/components/map/mapStyle.ts`): `AWS Open Data Terrarium DEM`(`maxzoom: 15`)·`Esri`·`EOX` 외부 타일에 의존해 예배당 와이파이 장애나 트래픽 급증 시 취약함.
3. **데이터 확장성 한계**: 검수 완료 지명 60곳·지형 피처 55개·수동 정리 구절(`KRV` 일부 + `SUMMARY`) 구조라 전 성경 범위로 확장 시 수작업 비용이 큼.

### 1.2 절대 준수 제약 조건
- **저사양 노트북 보호**: 8GB RAM · Intel UHD 내장 GPU 기준 `WebGL 1-컨텍스트` 유지, `standard` 화질 `pixelRatio <= 1.5`, `< 80 draw calls` 예산 준수.
- **배포·인프라 유지**: API 키·백엔드 없이 동작하는 **Cloudflare Workers Static Assets** 정적 배포 구조 유지 (`*.md` 변경은 자동 빌드 제외).
- **저작권·보안 안전**: 개역개정판(1998) 본문 무단 내장 금지, CC/MIT 라이선스 및 원작자 출처를 `src/components/common/AttributionModal.tsx`에 명시.
- **품질 게이트**: 각 Phase 완료 시 `npm run check` (`validate:content` → `vitest` → `tsc --noEmit` → `vite build && generate-seo.mjs`) 통과 및 `1280×800` 브라우저 시각 검수(콘솔/WebGL/GLSL 0오류).

---

## 2. 단계별 적용 로드맵

```mermaid
flowchart LR
    P1["1순위 · M29a\n3D 현장 품질 돌파\n(7.60 → 8.5+)"] --> P2["2순위 · M29b\n타일 안정성 &\n전 성경 데이터 확장"]
    P2 --> P3["3순위 · M29c\n시네마틱 화질 &\n과거↔현재 실사 모드"]
```

---

## 3. 적용 대상 오픈소스 상세 기획 (우선순위순)

### 1순위 (Phase 1 · M29a): 3D 현장 품질 `7.60 → 8.5+` 돌파 *(저사양 유지)*

| 오픈소스 | 라이선스 | 핵심 역할 | 적용 위치 및 구현 방향 |
| :--- | :--- | :--- | :--- |
| [`openbibleinfo/3D-Temple-Mount`](https://github.com/openbibleinfo/3D-Temple-Mount) | MIT | AD 30 헤롯 성전산 고증·치수 대조 및 부분 이식 | `src/components/scene/jerusalemArchitecture.ts`의 성전산 비율·행각·성문·계단 치수 대조 후 차이가 큰 구간만 선택 반영. *(AI 보조 생성 요소 노트 및 라이선스 고지 확인)* |
| [`dgreenheck/ez-tree`](https://github.com/dgreenheck/ez-tree) | MIT | 올리브·측백나무 등 식생 디테일 전면 교체 | 런타임 생성 대신 **개발 단계에서 올리브/측백나무 3~4종을 `.glb`로 추출**해 `InstancedMesh`로 배치 → 민트색 덩어리 P2 결함 즉시 해결. |
| [`donmccurdy/glTF-Transform`](https://github.com/donmccurdy/glTF-Transform) | MIT | 1세기 주택·도자기·기둥·시장 천막 에셋 경량 압축 파이프라인 | `scripts/`에 CLI 최적화 파이프라인(Draco/Meshopt + KTX2/WebP 리사이즈) 구축. **목표: 씬당 추가 에셋 ≤ 1.0~1.5MB**, `sharedHouseKit.ts`의 박스 주택을 모듈형 3D 키트로 단계 교체해 도시 밀도 P1 해결. |
| Three.js 내장 `CSM.js` (`mrdoob/three.js`) | MIT | 근경~원경 그림자 해상도 안정화 | `SceneViewerShell.tsx`의 수동 단일 절두체 텍셀 스냅 로직을 `examples/jsm/csm/CSM.js`와 비교 벤치마크 후 이득이 클 경우 교체. |

#### M29a 작업 단위 & 완료 기준 (DoD)
- [ ] `3D-Temple-Mount` 치수/구조 비교 메모 작성 및 예루살렘 AD 30 반영 항목 확정
- [ ] `ez-tree`로 올리브나무·측백나무 `.glb` 생성 및 `glTF-Transform` 최적화 후 `InstancedMesh` 통합
- [ ] 모듈형 1세기 주택 키트(최소 3종 + 연립 벽/안뜰) 도입으로 `M27.5` 잔여 P1(도시 밀도감) 해소
- [ ] `standard` 화질 `< 80 draw calls`, `npm run check` 통과, Opus Game-QA `8.5 / 10` 이상 목표

---

### 2순위 (Phase 2 · M29b): 지도 안정성 & 전 성경 데이터 확장

| 오픈소스 | 라이선스 | 핵심 역할 | 적용 위치 및 구현 방향 |
| :--- | :--- | :--- | :--- |
| [`protomaps/PMTiles`](https://github.com/protomaps/PMTiles) | BSD-3-Clause | 원격 타일 의존성 축소 · 정적/오프라인 안정성 | `mapStyle.ts`에 `pmtiles` 프로토콜(`maplibregl.addProtocol`) 추가. 이스라엘·지중해 핵심 영역 DEM/벡터를 단일 `.pmtiles`로 묶어 **Cloudflare R2 또는 정적 에셋**에 선택 호스팅(실패 시 기존 AWS 타일 폴백). |
| [`mapterhorn/mapterhorn`](https://github.com/mapterhorn/mapterhorn) | 오픈소스 + 지역별 출처 고지 | `AWS Terrarium`(`z15`) 대체·보완 고해상도 DEM | 전 세계 Copernicus 30m 기반 + 지역별 고해상도(`z17~z18`) WebP/PMTiles 지원. **사전 검증 필수**: 도입 전 이스라엘·시나이·소아시아 커버리지가 AWS Terrarium 대비 실제로 개선되는지 비교 확인. |
| [`openbibleinfo/Bible-Geocoding-Data`](https://github.com/openbibleinfo/Bible-Geocoding-Data) | CC BY 4.0 | 60곳 → 전 성경 지명 좌표·확신도 자동 확장 | `.jsonl` + GeoJSON을 `src/data/places/*.json` 스키마로 변환하는 `scripts/import-openbible.mjs` 작성. 기존 검수 60곳의 ID/설명은 보존하고, 추가 지명은 `verified: false` / 학술 `certainty` 태그로 단계 검수. |
| [`AWMC/geodata`](https://github.com/AWMC/geodata) + [`johaahlf/dare`](https://github.com/johaahlf/dare) + [`ryanfb/pleiades-geojson`](https://github.com/ryanfb/pleiades-geojson) | 오픈 데이터/도구 | 고대 도로·해안선·강·속주 정밀 GeoJSON | `public/data/geography/*.geojson` 및 `public/data/borders/*.geojson`의 55개 피처를 *Barrington Atlas* · DARE · Pleiades 기준으로 검증·확장(바울 전도여행 및 로마 전역 강화). |
| [`open-korean-bible/open-korean-bible`](https://github.com/open-korean-bible/open-korean-bible) | CC BY 4.0 | 현대 구어체 한국어 성경(KRV 기반) 도입 | 개역개정(1998) 저작권 리스크 없이 중고등부·청년부 설교 가독성 대폭 개선. `BibleVerseRef['translation']` 타입에 신규 출처 코드 추가 및 `AttributionModal` 고지. |
| [`bluesaurel/Korean-Bible-1961-KRV`](https://github.com/bluesaurel/Korean-Bible-1961-KRV) | 공개 검증본 JSON | 1961 개역한글(KRV) 검증 구절 확대 | 현재 12구절만 검증된 KRV 본문을 대폭 확대해 `SUMMARY`를 대체/보강. *(단, 전체 성경 통째 번들링 금지 — 지명·여정 연결 구절만 추출하거나 지연 로딩)* |
| [`crizin/bible-db`](https://github.com/crizin/bible-db) | 오픈소스 (저장소 내 개별 데이터 라이선스 재확인) | 원어(히브리어/헬라어)·스트롱코드·한영 임베딩 | 향후 *"지명과 연결된 원어 의미/주제 검색"* 기능용 경량 인덱스만 빌드 타임에 추출. |
| [`scrollmapper/bible_databases`](https://github.com/scrollmapper/bible_databases) | 오픈소스 | 관주(Cross-reference) 평행 본문 연결 | 한 지명에서 구약·신약 평행 사건을 바로 이동할 수 있도록 `relatedRefs` 필드 설계 검토. |

#### M29b 작업 단위 & 완료 기준 (DoD)
- [ ] `mapterhorn` 이스라엘/지중해 해상도 실측 비교 리포트 후 `PMTiles` 호스팅 범위 확정
- [ ] `openbibleinfo/Bible-Geocoding-Data` + `AWMC`/`DARE` 매핑 스크립트 작성 및 `validate:content` 통과
- [ ] `open-korean-bible` / `Korean-Bible-1961-KRV` 라이선스·출처 표기 점검 및 초기 핵심 구절 연동(번들 증가량 모니터링)
- [ ] `AttributionModal.tsx` 및 `docs/2_TECH_SPEC.md` 외부 데이터 출처 전면 업데이트

---

### 3순위 (Phase 3 · M29c): `시네마틱` 화질 & 차별화 임팩트

| 오픈소스 | 라이선스 | 핵심 역할 | 적용 위치 및 구현 방향 |
| :--- | :--- | :--- | :--- |
| [`N8python/n8ao`](https://github.com/N8python/n8ao) + [`pmndrs/postprocessing`](https://github.com/pmndrs/postprocessing) | MIT | 접지 그림자(AO) & 통합 후처리 | 건물·계단·테라스 밑단에 `halfRes` AO 적용해 부유감 제거. **저사양 대응**: `standard` 화질에서는 OFF(또는 경량 옵션), `cinematic` 화질 기본 ON. |
| [`gkjohnson/three-mesh-bvh`](https://github.com/gkjohnson/three-mesh-bvh) | MIT | 고속 레이캐스팅·지형 가림 판정 | `SceneViewerShell.tsx`의 24스텝 수동 `isLineOccluded()` 루프를 BVH 가림 판정으로 교체하고, 핫스팟·지형명·에셋 접지 높이 쿼리 정확도 향상. |
| [`takram-design-engineering/three-geospatial`](https://github.com/takram-design-engineering/three-geospatial) | MIT | 물리 대기 산란 & 3D 볼류메트릭 구름 | `@takram/three-clouds` 기반 **`cinematic` 화질 전용** 대기/구름 레이어 추가. *(Intel UHD에서는 `standard` 기존 경량 셰이더 유지 필수)* |
| [`achrefelouafi/WaterThreeJS`](https://github.com/achrefelouafi/WaterThreeJS) | 오픈소스 | 갈릴리 광풍·실로암 못 물 표현 고도화 | Gerstner 파도·굴절·산란 기법을 `sharedWaterFeatures.ts` / 갈릴리 호수 셰이더에 선택 이식. |
| [`playcanvas/supersplat`](https://github.com/playcanvas/supersplat) + [`mkkellogg/GaussianSplats3D`](https://github.com/mkkellogg/GaussianSplats3D) | MIT | **`과거 재구성 ↔ 현재 실사`** 파일럿 | 실제 성지(예루살렘·에베소·아테네·갈릴리) 1곳을 선정해 CC 촬영본/자체 촬영본을 `supersplat`으로 초경량 압축 후 지연 로딩 파일럿 구현. *(별도 WebGL 메모리 상한 테스트 필수)* |

#### M29c 작업 단위 & 완료 기준 (DoD)
- [ ] `standard` 화질 성능 저하 `0%` (신규 후처리·구름·스플랫은 `cinematic` 또는 별도 지연 로딩 청크로 완전 격리)
- [ ] `n8ao` + `three-mesh-bvh` 적용 전/후 프레임 타임 및 `renderer.info.render.calls` 실측 비교
- [ ] `GaussianSplats3D` 단일 파일럿(예루살렘 또는 에베소) 메모리 회수(`dispose` + 컨텍스트 1개 유지) 검증

---

## 4. 렌더링 고증 투명성 · 참고문헌 · 저작권 검증 기능 기획

사용자가 **“화면에 보이는 3D 지형·건축·동선이 실제 고증과 맞는지”** 저작권 표시와 함께 직접 확인·대조할 수 있도록 데이터 스키마와 UI 동선을 함께 고도화한다. *(기존 `src/components/common/AttributionModal.tsx`는 현재 링크 없는 5개 텍스트 카드만 노출하며, `src/types/bibleMap.ts`의 `SceneHotspot`은 문자열 `sourceNote`만 지원함)*

### 4.1 데이터 스키마 확장안 (`src/types/bibleMap.ts`)
```ts
export type ReferenceKind =
  | 'primary-text'    // 성경 · 미슈나 · 요세푸스 등 고대 문헌
  | 'archaeology'     // 발굴 보고서 · 박물관 · 학술 논문
  | 'atlas-gis'       // OpenBible · AWMC · DARE · Pleiades 등
  | '3d-model'        // OpenBible 3D-Temple-Mount 등 3D 참고 모델
  | 'media-license';  // 타일 · 텍스처 · 번역본 저작권 원문

export interface HistoricalReference {
  id: string;
  title: string;              // 예: "Josephus, Jewish War 5.184–247"
  authorOrOrg?: string;       // 예: "OpenBible.info", "Israel Antiquities Authority"
  kind: ReferenceKind;
  url?: string;               // https:// 전용 (외부 검증 링크)
  license?: string;           // 예: "CC BY 4.0", "MIT", "Public Domain"
  noteKo?: string;            // 이 씬/구조물에서 참고한 핵심 내용 1줄 요약
}
```
- `BiblePlace`: `references?: HistoricalReference[]` 추가
- `SceneHotspot`: 기존 `certainty?`, `sourceNote?`에 더해 `references?: HistoricalReference[]` 추가
- 씬 단위(`BiblicalSceneConfig` 또는 별도 `src/data/sceneReferences.ts`): 씬별 `reconstructionNoteKo`(시대·축척·추정 범위 안내) + `references: HistoricalReference[]` 연결 *(경량 `sceneManifest.ts`는 유지해 메인 번들 비대화 방지)*

### 4.2 사용자 확인 UI 동선 (미니멀 UI 원칙 유지)
1. **전역 출처·저작권 모달 확장** (`src/components/common/AttributionModal.tsx`)
   - 탭 2개 구성: **`데이터·저작권`** (Esri/EOX/AWS/PMTiles/OpenBible/번역본 + **모든 항목 클릭 가능한 공식 URL·라이선스 링크**) / **`고증·참고문헌`** (고대 문헌 · 고고학 · 지도학 · 3D 모델 출처 아카이브)
   - 새 오픈소스(`3D-Temple-Mount`, `ez-tree`, `mapterhorn`, `AWMC`, `DARE`, `open-korean-bible` 등) 도입 시 이 모달과 `docs/2_TECH_SPEC.md`를 동시에 갱신
2. **3D 현장 뷰어 내 ‘현재 씬 고증 확인’ 연결** (`SceneViewerShell.tsx`)
   - 기존 `설정` 팝오버 및 하단 캡션 확장 영역에 **`고증·출처`** 버튼 1개만 추가(평상시 미니멀 HUD 유지)
   - 클릭 시 현재 보고 있는 **시대(예: 다윗 BC 1000 / 헤롯 AD 30) · 건축물별 참고문헌 링크 · `확실 / 유력 / 전승 / 학계 논쟁` 분포**와 *"고고학 확정 vs 시각적 추정"* 설명을 한눈에 표시
   - 각 3D 핫스팟 카드에도 기존 `certainty` 배지 옆에 **`근거 보기`** 링크를 붙여 해당 구조물 근거(예: 미슈나 *미돗*, *열왕기상 6장*, 발굴 자료)로 바로 이동
3. **고증 확신도 표기 표준화**
   - `certain`(고고학·문헌 확정) · `probable`(다수설/유력) · `traditional`(후대 전승) · `disputed`(학계 연대·위치 논쟁 — 예: 여리고 연대, 두란노 위치, 기혼 망대 등)
   - **시각적 추정 안내 필수**: 절차 생성된 일반 민가 배치, 지붕·창문 비례, 군중/수목, 하늘 조명 등 고고학으로 100% 특정할 수 없는 요소는 **"고증 기반 추정 복원"** 라벨로 명확히 분리 고지

### 4.3 보안 · 링크 품질 · 자동 검증 원칙
- **링크 안전성**: 외부 링크는 `https://` 프로토콜만 허용하고 `target="_blank" rel="noopener noreferrer"`를 강제. (`javascript:` 등 비정상 스킴 차단)
- **콘텐츠 검증 연동**: `scripts/validate-content.mjs`에 아래 검사 규칙을 추가(단계적 경고 → 오류 승격)
  - `references[].url` 형식 검증(`https://` 여부)
  - `certainty`가 `'disputed'` 또는 `'traditional'`인 지명·핫스팟은 `noteKo` 또는 `references` 최소 1건 권장
  - 라이선스 필수 소스(`CC BY 4.0`, `MIT`, `Esri`)의 출처 표기 누락 방지
- **깨진 링크 점검**: 주기적(또는 배포 전) 수동/스크립트 `HEAD` 체크로 폐기된 외부 링크 정리, 문헌 서지 정보(저자·제목·권/장/절)는 URL이 죽어도 검증 가능하도록 함께 기재

### 4.4 Phase별 적용 매핑 & 완료 기준 (DoD)
- **M29a 병행**: `openbibleinfo/3D-Temple-Mount` 대조 결과 및 예루살렘 5대 시대 참고문헌(`미슈나`, `요세푸스`, 구약 본문, 발굴 자료) 우선 연결
- **M29b 병행**: `Bible-Geocoding-Data`, `AWMC`, `DARE`, `open-korean-bible`, `Korean-Bible-1961-KRV` 임포트 시 각 항목 `references`·라이선스 자동 주입 + `AttributionModal` 2탭 개편
- **M29c 병행**: `GaussianSplats3D` 실사 모드에 촬영자·원본 출처·촬영 연도·CC 라이선스 배지 연결
- [ ] 사용자가 **지도와 3D 현장 모두에서 2클릭 이내**로 해당 화면의 저작권·고증 근거·참고문헌 링크를 확인할 수 있음
- [ ] `npm run check` 통과 및 외부 링크 `https://` · `rel="noopener noreferrer"` 정적 검증 통과

---

## 5. 리스크 · 라이선스 · 출처 관리 원칙
1. **번들 비대화 방지**: 전체 성경 텍스트·전체 1,200+ 지명·대용량 텍스처/GLB를 메인 번들에 넣지 않고 **권역별 지연 로딩 JSON/에셋** 원칙 유지.
2. **라이선스 사전 검수**: 각 오픈소스 및 하위 데이터(`ODbL`, `CC BY 4.0`, `MIT`, `ambientcg CC0` 등)의 재배포·출처 표기 의무를 도입 직전 `LICENSE` 원문으로 재확인.
3. **고증·정확도 분리**: 외부 자동 임포트 지명/경로는 반드시 `certainty`(`certain` / `probable` / `traditional` / `disputed`)와 출처 메모를 남겨 설교 시 혼동을 방지.

---

## 6. 적용에서 제외된(또는 보류된) 오픈소스 목록

아래 프로젝트들은 조사 과정에서 검토했으나 **현재 `bible-3d-map`의 기술 스택·성능 제약·서비스 범위**와 맞지 않아 **직접 적용에서 제외(또는 참고·보류)**했습니다.

| 오픈소스 | 분류 | 제외 / 보류 사유 |
| :--- | :--- | :--- |
| [`EarthViewer/bible-atlas`](https://github.com/EarthViewer/bible-atlas) | 전면 대체 제외 | NASA/ESA Web WorldWind 가상 지구본 기반이라 현재 `MapLibre GL JS + Three.js` 스택보다 무겁고 현대 웹/모바일 UX·커스터마이징 유연성이 떨어짐. |
| [`SeanLebida/journeys`](https://github.com/SeanLebida/journeys) | 코드 대체 제외 *(아이디어 참고 한정)* | 같은 `MapLibre` 기반 오프라인 아틀라스라 참고 가치는 있으나, 현재 `bible-3d-map`의 5대 시대 3D 현장·설교 모드·슬라이드 캡처·QR 빌더·한국어 UX가 이미 우위에 있음. |
| [`CesiumGS/cesium`](https://github.com/CesiumGS/cesium) | 엔진 대체 제외 | 정밀 지구본 기능은 강력하지만 번들 크기·초기 로딩·메모리 점유가 커서 **8GB RAM · Intel UHD 노트북 및 경량 모바일 PWA** 목표에 부적합함. |
| [`NASA-AMMOS/3DTilesRendererJS`](https://github.com/NASA-AMMOS/3DTilesRendererJS) | 보류 / 현 단계 제외 | Google Photorealistic 3D Tiles 연동 시 **API 키·과금 리스크**가 발생하며(무인증·무과금 원칙 위배), 스트리밍 GPU/네트워크 부하가 큼. *(추후 선택적 유료 옵션으로만 재검토)* |
| [`3DBAG/3DToML`](https://github.com/3DBAG/3DToML) | 보류 / 현 단계 제외 | MapLibre + Three.js 3D Tiles 브리지로 유망하나, 핵심 활용처인 실사 3D 타일 소스의 API 비용·커버리지·성능 검증 전까지는 도입 보류. |
| [`baditaflorin/threejs-water-free`](https://github.com/baditaflorin/threejs-water-free) | 현 단계 제외 *(향후 WebGPU 전환 시 재검토)* | 물리 기반 FFT 파도 품질이 매우 높으나 **WebGPU / TSL(Three Shading Language)** 기반이라 현재 WebGL 기반 `SceneViewerShell.tsx`와 호환되지 않음. |
| [`marian42/wavefunctioncollapse`](https://github.com/marian42/wavefunctioncollapse) | 직접 도입 제외 *(알고리즘 참고 한정)* | **Unity / C#** 프로젝트이므로 웹 앱(`TypeScript / Three.js`)에 직접 통합할 수 없음. 다만 WFC 연결 규칙 개념만 `sharedHouseKit.ts`의 골목·안뜰·연립 배치 설계에 참고. |
| [`scrollmapper/bible_databases_deuterocanonical`](https://github.com/scrollmapper/bible_databases_deuterocanonical) | 범위 외 제외 | 외경·위경(에녹서, 야살의 책, 희년서 등) 데이터셋으로, 한국 개신교 교회 설교·성경공부 66권 정경 중심 서비스 범위에서 벗어남. |
