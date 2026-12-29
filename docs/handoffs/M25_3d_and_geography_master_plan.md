# M25+ 통합 마스터 플랜: 성경 지형 표시 패키지 · 예루살렘 5대 타임라인 · 주요 성경 장소 7곳 3D 확장

- **작성일**: 2026-12-29
- **기준 배포 커밋**: `562ced6` (`M24-prep` ~ `Phase 4` 완료, Cloudflare Workers `https://bible-3d-map.wbluddy.workers.dev` 라이브 반영)
- **현행 지표**:
  - 지명 **60곳(전수 verified)** · 여정 **8종**
  - 단위 테스트 **7개 파일 / 52개 통과**, `tsc` 오류 0건, 정적 보안/저작권 스캔 클린
  - 메인 번들 `index-*.js` `1,658.75 kB` (gzip `471.96 kB`), `JerusalemSceneViewer-*.js` `662.90 kB` (gzip `170.38 kB`, lazy chunk)
  - 정적 SEO HTML: 지명 60개 + 여정 8개 + `sitemap.xml` + `robots.txt`
  - AD 30 예루살렘 3D: `standard 219,800 tris / 74 dc`, `cinematic 300,292 tris / 74 dc` (테스트 상한 `< 80 dc`)

---

## 0. 공통 절대 원칙 & 제약

- **주력 엔진**: 100% 순수 코드 절차적 3D (`Three.js` + 공유 커스텀 GLSL + 절차적 PBR `CanvasTexture` + `StaticBoxBatcher`)
  - 각 3D 씬/시대는 **독립 lazy chunk**로 분리 → 첫 화면 메인 지도 번들 증가 최소화(목표: 0 bytes에 근접)
  - 모든 씬 **`< 80 draw calls`** · `표준`/`고화질` 2단계 품질 · **`1-WebGL 컨텍스트`**(MapLibre ↔ Three.js 동시 마운트 금지)
  - 대상 하드웨어: `i3-1315U / 7.73GB RAM / Intel UHD`, `iPad A16`
  - 선택적 T4 GPU/Blender 보조: 정말 순수 코드로 어려운 영웅급 유기체 소품/베이크 텍스처가 있을 때만 예외적으로 검토(기본 미사용)
- **엄격한 성경 당대 고증**:
  - 모든 씬에 `eraLabel`, `certainty` (`certain|probable|traditional|disputed`), `sourceNote`, 스케일·단순화 안내 명시
  - 후대 유적과 성경 사건 당시가 다른 경우 **성경 당대 모습**을 기준으로 구현(예: 가버나움 = 1세기 검은 현무암 회당, 에베소 = AD 55년 기준 AD 117 켈수스 도서관 제외, 여리고 = 여호수아 시대 이중 성벽)
- **저작권·보안·무과금**:
  - 개역한글(`KRV`) 또는 자체 작성 `SUMMARY`만 사용(무단 `개역개정판(1998)` 본문 절대 금지)
  - `dangerouslySetInnerHTML`, `.innerHTML =`, `eval`, `new Function`, 유료 API/DB/시크릿 금지
  - Cloudflare Workers 무료 정적 배포 유지(`npm run deploy` / Git CI, 빌드 타임 정적 SEO 유지)
- **검수·배포 게이트**:
  - 착수 전: 본 문서 → **Opus 5.6 독립 사전 리뷰**
  - Wave 단위: `npm run check` (`validate:content && test && typecheck && build`) + 기하/접지 회귀 테스트 + 브라우저 시각 검증(`read_file` 직접 검수) → **로컬 커밋 후 사용자 승인받아 GitHub 푸시/배포**

---

## 1. Wave 0 · 성경 지형 표시 패키지 & 공통 3D 뷰어 코어

### Part A — 메인 3D 지도 성경 지형 표시 패키지 (지연 로드 GeoJSON)

1. **4종 신규 GeoJSON 데이터 (`public/data/geography/` 및 `public/data/borders/`)**:
   - `landforms.geojson` (**자연 지형 권역**): 유다 광야 · 네게브 · 바란/신 광야 · 이스르엘 평야 · 샤론 평야 · 블레셋 평야 · 쉐펠라 · 유다 산지 · 사마리아 산지 · 갈릴리 산지 · 골란(바산) 고원 · 길르앗 · 모압 평지
   - `waterways.geojson` (**수계 · 골짜기 · 바다**): 요단강 · 야르묵강 · 얍복강 · 아르논강 · 기손강 · 유프라테스강 · 티그리스강 · 나일강 · 기드론/엘라/아얄론/아골 골짜기 · 지중해(대해) · 사해(염해) · 홍해(갈대바다)
   - `ancient-roads.geojson` (**고대 도로망**): 해변길(*Via Maris*) · 왕의 대로(*King's Highway*) · 족장들의 길(중앙 산지길) · 로마 에그나티아 가도 · 로마 아피아 가도
   - `twelve-tribes.geojson` & `divided-kingdom.geojson` (**구약 시대 경계 추가**): 이스라엘 12지파 영토(개략) · 남유다/북이스라엘 분열왕국 경계(개략)
   - 모든 feature 공통 메타데이터: `id`, `nameKo`, `nameEn`, `kind`, `tier` (`major` | `minor`), `minZoom`, `color`, `labelLng`, `labelLat`, `summary`, `verseRef`, `verseText`, `verseTranslation` (`KRV` | `SUMMARY`), `certainty`

2. **3중 혼잡 방지 UX (`MapControls.tsx` + 신규 `GeographyOverlayLayer.tsx`)**:
   - **① 기본값 전부 OFF**: 초기 진입 시 현재의 깨끗한 위성 지형 화면 유지
   - **② 1클릭 설교 테마 프리셋**: `MapControls` 레이어 팝오버 내 프리셋 버튼
     - `구약 지형·도로` (`landforms` + `ancient-roads` + `waterways`)
     - `12지파·수계` (`twelve-tribes` + `waterways`)
     - `신약 로마 도로` (`roman-provinces` + `ancient-roads`)
     - `모두 끄기`
     - 하단에 카테고리별 개별 토글 스위치 제공(`자연 지형`, `강·골짜기`, `고대 도로`, `시대 경계`)
   - **③ 줌 레벨 자동 밀도 조절 & 시각 계층 분리**:
     - MapLibre 스타일에 `glyphs` URL이 없으므로 라벨은 DOM Marker로 관리하되, `zoomend` 시점에만 가시성/필터를 갱신(프레임마다 DOM 조작 금지)
     - `major` (유프라테스·사해·유다 광야·해변길 등) → 넓은 줌부터 노출 / `minor` (엘라 골짜기·얍복강·아골 골짜기 등) → 확대 시 노출
     - 도시 핀(`PlaceMarkers`)과 충돌 방지: 저대비 반투명 + 이탤릭/자간 확장 타이포그래피 + 폴리곤 `fill-opacity` 0.10~0.14 유지
   - **기존 기능 연동**:
     - 지형/수계/골짜기/도로 클릭 시 경량 **`지형 미니 설명 카드`(`FeatureInfoCard.tsx`)** 표시(성경적 의미 요약 + 대표 구절 1개 + 닫기). `PlaceDetailPanel` / `activeOverlay`와 겹치지 않도록 표시 우선순위 및 클릭 이벤트 충돌 방지 처리
     - `slideCapture.ts`: 활성 지형 오버레이 라벨도 `map.project()` 기반으로 16:9 PNG에 선택적으로 반영(출처 표기 유지)
     - `scripts/validate-content.mjs`: 신규 GeoJSON 좌표·ID 중복·`KRV`/`SUMMARY` 저작권 검증 확장

### Part B — 공통 3D 뷰어 코어 분리 & 3D 내부 지형명 토글

1. **디렉터리 리팩터링 (`src/components/scene/`)**:
   - `shared/sharedShaders.ts`: 기존 `jerusalemShaders.ts`의 공통 GLSL 함수(`srgbToLin`, `getDirShadow`, 하늘/구름/별, 수면, 지형, 석축, 나무, 파티클) 추출 — M23 `lights: true` + `UniformsUtils.clone(THREE.UniformsLib.lights)` + `<tonemapping_fragment>` + `<colorspace_fragment>` 100% 보존
   - `shared/sharedTextures.ts`: 절차적 PBR `CanvasTexture` 팩토리 확장(대리석·기와 외 현무암·화강암·진흙벽돌·사막 암석·직물/휘장)
   - `shared/sharedGeometry.ts`: `createWorldScaledBoxGeometry`, `StaticBoxBatcher`, 안전한 `disposeObject3D` 유틸 추출
   - `shared/SceneViewerShell.tsx`: 기존 `JerusalemSceneViewer.tsx`에서 공통 엔진(렌더러·PMREM·`PCFShadowMap`·`shadowMap.autoUpdate=false`·텍셀 스냅 그림자·`OrbitControls`·WASD·`webglcontextlost`/`restored`·5종 분위기·표준/고화질 전환·16:9 PNG 캡처·접근성 HUD·`H` 숨김)을 분리
   - **확장 슬롯**:
     - `eraTimeline?`: 시대 타임라인 바(카메라 각도 유지 + 실시간 스왑 + 대표 시점 이동 버튼)
     - `eventToggles?`: 씬별 설교 토글 1~2개 슬롯
     - `terrainLabels?`: **3D 내부 지형명 토글 (`지형명`, 기본 OFF)** — 건축 핫스팟과 분리된 저대비 3D 투영 라벨
   - `src/components/scene/registry.ts`: `placeId -> () => Promise<SceneModule>` 동적 import 레지스트리(씬별 독립 lazy chunk!)
   - **AD 30 예루살렘 내부 지형명 탑재**: 기드론 골짜기 · 힌놈 골짜기 · 티로포에온 골짜기 · 감람산 · 모리아산 · 시온산 · 오벨 능선
   - **회귀 게이트**: 기존 `scenes.test.ts` 9개 테스트 및 `74 dc` 이하, AD 30 예루살렘 5종 분위기 시각 품질 무손실 확인

---

## 2. Wave 1 · 예루살렘 5대 타임라인 (`jerusalem` 씬 확장)

- **UI/UX**: 3D 뷰어 내 하단/상단 컴팩트 **타임라인 바**로 실시간 전환
  - **현재 카메라 각도 유지**한 채 지형 메쉬(필요한 영역만 재계산/스왑)·건축물·성벽·핫스팟·성경구절 즉시 교체
  - 이전 시대 `BufferGeometry` / `InstancedMesh` / 전용 머티리얼 즉시 `dispose()`(공유 `PMREM`, `skyMat`, `renderer`, `OrbitControls` 유지)
  - 각 시대 선택 시 `이 시대의 대표 시점` 버튼 제공(원할 때만 카메라 이동)
- **5개 시대 구성 (`src/components/scene/jerusalem/eras/`)**:
  1. **`BC 1000` 다윗 시대 (`david`)**:
     - 오벨/다윗성 능선(동남쪽 좁은 성읍), 여부스 성벽, 계단식 석조 구조(Stepped Stone Structure), 기혼 샘 방어 탑, **자연 암반 모리아산 아라우나 타작마당**(거대 성전산 평탄대 없음!)
     - 연결 구절: 삼하 5:7, 삼하 24:24–25, 시 125:2
  2. **`BC 950` 솔로몬 성전 (`solomon`)**:
     - **제1성전**: 동향, **야긴과 보아스** 청동 두 기둥, 놋바다(12마리 소 추상 조형)와 10개 물두멍, 백향목/황금 내소 외관, 남쪽 인접 솔로몬 왕궁 단지
     - 헤롯 성전산보다 훨씬 작은 **솔로몬 성전산 구획**(오벨과 북쪽으로 연결)
     - 연결 구절: 왕상 6:1–38, 왕상 7:21–26, 왕상 8:10–13
  3. **`BC 701` 히스기야 시대 (`hezekiah`)**:
     - 북왕국 멸망 후 유입된 난민을 품은 **서쪽 언덕(미쉬네) 대규모 확장**
     - **히스기야의 넓은 성벽(Broad Wall)**, **히스기야 터널** 경로 안내(기혼 샘 → 실로암 저수지), 실로암 못 초기 석조 저수지
     - 연결 구절: 대하 32:2–5, 대하 32:30, 사 22:9–11
  4. **`BC 445` 느헤미야 성벽 재건 (`nehemiah`)**:
     - **스룹바벨 제2성전**(솔로몬/헤롯보다 소박한 규모)
     - 동쪽 능선 중심으로 축소 재건된 **52일 성벽**과 주요 성문(양문·어문·옛문·골짜기문·분문·샘문·수문)
     - **서쪽 언덕의 방치된 폐허·잔해 대비**(시각적으로 재건 범위의 한계를 체감)
     - 연결 구절: 느 2:17, 느 3:1–32, 느 6:15–16, 스 3:12
  5. **`AD 30` 헤롯 성전 (`herod`, 기존 구현 승계)**:
     - 성전산(`+8°`), 회칠한 돌 제단, 안토니아→성전 계단, 남쪽 미크베군, 베데스다 못, 헤롯 궁과 세 망대, 골고다/동산 무덤, 겟세마네, 실로암 못, 기드론 무덤군
- **검증**: 각 시대마다 4모서리 접지 회귀 테스트, `< 80 dc`, 5개 시대 전환 10회 반복 시 메모리/WebGL 오류 0건, 대표 뷰 브라우저 검수

---

## 3. Wave 2 · 성경 주요 장소 3D 1차 핵심 3곳 (엄격한 당대 고증)

| 장소 (`placeId`) | 시대 / 고증 기준 | 핵심 3D 구성 (순수 코드 절차적 건축) | 설교 이벤트 토글 (1~2개) |
| --- | --- | --- | --- |
| **시내산 & 광야 성막** (`mount-sinai`) | 출애굽기 (전승 위치 `traditional` 명시) | 화강암 시내산 봉우리 절벽, **성막(뜰 휘장·번제단·물두멍·성소/지성소·법궤/떡상/등대/분향단)**, **12지파 장막 진영**(동서남북 3지파씩 질서 배치) | ① **성막 덮개 투시/절개** (성소·지성소 내부 기구 확인)<br>② **낮 구름기둥 ↔ 밤 불기둥** |
| **가버나움 & 갈릴리 호수** (`capernaum`) | AD 30 (`certain`) | **1세기 검은 현무암 회당**(4세기 흰 석회암 회당 제외 명시!), 현무암 민가 및 인슐라(중풍병자 지붕 구조), 어촌 선착장, **1세기 갈릴리 목선**(미그달/기노사르 보트 비례), 동쪽 골란 고원 원경 | ① **잔잔한 갈릴리 ↔ 갑작스러운 광풍 파도** (분지 지형 바람 효과) |
| **에베소** (`ephesus`) | AD 55 바울 3차 여행 (`certain`) | **2만5천 석 반원형 대극장**, **아르카디아 항구 열주 거리**와 옛 항구, **아데미(아르테미스) 신전**(원경 이오니아식 대열주), 두란노 강당 추정 구역 (**AD 117 켈수스 도서관 철저 제외 명시!**) | ① **행 19장 대극장 소동 포커스** (황혼 조명·시선 집중) |

---

## 4. Wave 3 · 성경 주요 장소 3D 2차 확장 4곳 (엄격한 당대 고증)

| 장소 (`placeId`) | 시대 / 고증 기준 | 핵심 3D 구성 (순수 코드 절차적 건축) | 설교 이벤트 토글 (1~2개) |
| --- | --- | --- | --- |
| **베들레헴** (`bethlehem`) | BC 4~AD 1 (`certain` / 구유 전승 `traditional`) | 유다 산지 능선의 소박한 석회암 촌락, 계단식 올리브/테라스 밭, 석회암 **동굴 가축 우리와 구유**, 동쪽 **목자들의 들판** 능선 | ① **성탄의 밤 별빛 & 목자 들판 영광 빛** |
| **여리고 성** (`jericho`) | BC 1400 텔 에스술탄 (`probable` / 붕괴 연대 논쟁 안내) | 오아시스 종려나무와 샘(엘리사의 샘), 경사 흙둔덕(글라시스) 위 **하부 옹벽 + 상부 진흙벽돌 이중 성벽**, 성문 망대 | ① **온전한 이중 성벽 ↔ 함락 직후 붕괴 잔해** |
| **갈멜산** (`mount-carmel`) | BC 9세기 무흐라카 전승 (`probable`) | 지중해 수평선과 이스르엘 평야가 내려다보이는 석회암 절벽, **엘리야 12돌 제단 + 물 도랑** vs 건너편 **바알 제단** 대비 | ① **하늘의 불 내림 & 지중해 손바닥만 한 구름** |
| **아덴 아레오바고** (`athens`) | AD 50 바울 2차 여행 (`certain`) | **아크로폴리스 & 파르테논 신전**, 아고라 열주(스토아)와 신상 기단, **아레오바고 바위 언덕**과 계단, **'알지 못하는 신' 제단**(추상 명문 처리) | ① **아레오바고 변증 스포트라이트** |

---

## 5. 테스트 · 성능 · 검증 계획

- 각 Wave 종료 시 `npm run check` (`validate:content && test && typecheck && build`) 통과 필수
- 신규 씬별 자동 회귀 테스트:
  - 모든 핵심 구조물 `minY <= minCornerGroundY` (부유 방지)
  - `drawCalls < 80` (`standard` & `cinematic`)
  - `dispose()` 호출 후 WebGL/GPU 자원 누수 방지, 시대 전환 10회 연속 안전성
- 브라우저 시각 검증: `vite preview --port 4173 --strictPort`에서 각 신규 씬·토글·지형 레이어를 스크린샷으로 촬영해 `read_file`로 직접 검수, 콘솔/WebGL/GLSL 오류 **0건** 확인
- 배포 정책: 각 Wave 완료 후 로컬 커밋 유지, **사용자 확인 및 승인 후** GitHub 푸시 → Cloudflare Workers 자동 재배포

---

## 6. Opus 5.6 사전 리뷰 반영 수정안 (`SESSION_ID: e0c04534-018b-4a69-9880-f9cbd7c1519a`)

전문: [M25_opus_plan_review.md](./M25_opus_plan_review.md)

### 핵심 아키텍처·성능 수정 사항
1. **지형 라벨 방식 변경 (`DOM Marker` → `MapLibre symbol` 우선)**: MapLibre 5.24.2는 `glyphs` URL 없이도 로컬 TinySDF로 한글을 렌더링합니다. `DOM Marker`는 이동 시 초당 수백 회 `gl.readPixels`를 유발하므로, `document.fonts.load` 선대기 + 최상단 투명(`text-opacity: 0`) `symbol` 자리 예약 + `minzoom`/`symbol-sort-key` 방식을 스파이크 검증 후 채택합니다(실패 시에만 DOM 12~15개 제한 폴백).
2. **소유권·전환 규칙 분리**:
   - **셸(`SceneViewerShell`)**: 렌더러, `PMREM`, 하늘(`skyMat`), `shared` 유니폼, `MaterialLibrary`, 태양, 단일 `altarLight`(위치·세기만 변경), 이벤트 조명 유니폼(`uEventLightPos/Color/Radius/Intensity`) 소유
   - **월드(`SceneWorld`)**: 지형, 건축, 전용 재질만 소유 → 전환 시 **새 월드 먼저 생성 → 장면 교체 → 이전 월드 `dispose`** 순서 강제(셰이더 재컴파일 방지)
   - 카메라/타깃 Y를 시대 간 지면 높이 차(헤롯 뜰 +34.5m 등)만큼 동시 보정
   - `App.tsx`는 경량 `sceneManifest.ts`만 정적 import하고, 시점·핫스팟·구절은 각 씬 lazy 청크로 이동
3. **착수 전 선행 수정 버그 3건**:
   - `App.tsx` `Esc` 처리에 `builder` 누락 수정 (`모달 → HUD → 지형카드 → 여정 → 단면도 → 빌더 → 상세 → 설교`)
   - 밤 시간대 화질 전환 시 제단 연기 `uNightFactor`가 0으로 초기화되는 결함 (`applyAtmosphere()` 즉시 호출)
   - `StaticBoxBatcher.flush()` 병합 실패 무음 누락 → 명시적 오류 throw + `disposeObject3D` 내 `ShaderMaterial.uniforms` 텍스처 해제
4. **고증·연대 정정 (착수 전 반영)**:
   - **다윗**: 계단식 석조·기혼 망대 `disputed`, 통치 말기 표기, 가옥 산포 면적 축소(4~5ha)
   - **솔로몬**: 본체 `60×20×30규빗` 비례 신설(`probable`), 헤롯 `+8°` 자동 상속 금지, 왕상 7:15(18규빗) 기준 및 대하 3:15 차이 명시
   - **히스기야**: 제1성전(솔로몬 모듈) 재사용, 넓은 성벽 약 `(-370, +255)`·두께 7m, 기혼 수면 `Y≈24.3` 정합
   - **느헤미야**: 마문·동문·함밉갓 문 추가, 서쪽 `disputed`(최소설/최대설 병기), 스 6:3 대비 스 3:12/학 2:3 영광 차이 안내
   - **에베소**: "아르카디아 열주" → "항구로 향하는 대로", 두란노 `disputed`, 아데미 신전(2.1km) 거리 압축 고지 또는 별도 시점
   - **여리고**: `disputed`(BC 1400/13세기/케년 BC 1550 병기), "엘리사의 샘" 후대 명칭 안내
   - **베들레헴**: "BC 6~4년경"(헤롯 사망 BC 4년 기준), 탄생교회 제외
   - **갈멜산**: `traditional`, 무흐라카 약 `480m` 표기
   - **아덴**: 바위 언덕설/왕의 스토아설 병기, "알지 못하는 신들" 문헌 주석
5. **T4 GPU / Blender 결론**: 순수 코드 절차적 3D로 95%+ 충분하며 T4 GPU는 불필요(목선 선체·놋바다 소·조각상은 코드 제작 후 근접 품질이 부족할 때만 CPU Blender 보조 검토).
6. **재배치된 권장 Wave 순서**:
   - **`0-0`**: `symbol` 스파이크 + AD 30 골든 값/5분위기 기준샷 + 기존 버그 3건 수정
   - **`0A`**: 성경 지형·수계·도로 → 이후 12지파·분열왕국 (`BorderEra` `Record`화, `eras[]`/`relatedPlaceId`, 단일 `queryRenderedFeatures` 클릭, `validate-content.mjs` GeoJSON·씬 구절 검증)
   - **`0B-1` → `0B-2`**: 동작 무변경 셸 추출 → 레지스트리·매니페스트·3D 지형명(가림 판정 포함)·이벤트 조명 유니폼
   - **`1a`**: 높이장 팩토리(`createHeightfield`) + 헤롯 이식 + 기드론/기혼 정합 + 누수 게이트
   - **`2a`**: **가버나움 우선 제작** (두 번째 사용처로 셸 추상화 검증!)
   - **`1b`**: 솔로몬 + 히스기야 (성전 모듈 공유)
   - **`1c`**: 다윗 + 느헤미야
   - **`2b`**: 시내산 → 에베소
   - **`3`**: 갈멜산 → 베들레헴 → 여리고 → 아덴

