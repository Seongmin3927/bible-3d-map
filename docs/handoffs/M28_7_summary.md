# M28.7 완료 요약 — AWMC / Barrington Atlas 실측 고대 도로망 (`ODbL 1.0`) & 공간 그리드 A*

- **상태**: 로컬 체크포인트 완료 (**`git push` 미실행**, `origin/main`은 `bfe3a91` M28 운영 배포 상태)
- **검증 게이트**: `npm run check` 통과 (`validate:content` 60장소 0경고 · **18/18 파일, 93/93 테스트** · `tsc --noEmit` 0오류 · Vite 빌드 + SEO 68페이지)

## 변경 요약
1. **고고학 실측 고대 도로망 내장 (`scripts/build-awmc-road-network.mjs`)**:
   - 출처: UNC Ancient World Mapping Center (`AWMC/geodata` — *Barrington Atlas of the Greek and Roman World*, **ODbL 1.0**).
   - 산출물: `public/data/geography/awmc-roads-network.json` (**1,446개 폴리라인 · 7,190개 정점 · 127.8 kB**, 레반트 `0.004°` / 광역 `0.014°` RDP 단순화).
2. **공간 그리드 이진 최소 힙 A\* 라우터 (`src/utils/routePathing.ts`)**:
   - AWMC 도로망과 기존 5대 간선도로(`ancient-roads.geojson`)를 병렬 캐싱 통합.
   - `WeakMap` 기반 공간 해시 그리드 그래프 + 갈릴리·사해 내수면 관통 방지 가드 + `< 1ms` 탐색 속도.
   - `routePathing.test.ts` 실측 검증: **예루살렘→여리고**, **요단강→가버나움**, **베들레헴→나사렛**, **시내산→브엘세바** 총합 `< 150ms` + 갈릴리 호수 내부 관통 **0건**.
3. **고대 도로 오버레이 & 출처 표기**:
   - `GeographyOverlayLayer.tsx`: `고대 도로` 토글 시 5대 주요 도로 아래에 `AWMC_ROADS_LINE` 보조 도로망을 은은하게 함께 표시.
   - `AttributionModal.tsx` & 하단 출처 바: `AWMC / Barrington Atlas (ODbL 1.0)` 명시.

## 시각 검수 결과 (`1280×800`, 콘솔/WebGL/GLSL/4xx/5xx 오류 0건)
- `예루살렘→여리고` (`1인칭` `1x`): 실측 로마 가도 굴곡을 따라 하강(`해발 +700m · 가파른 내리막 -8.9%`).
- `요단강→가버나움` (`위성`): 기존 갈릴리 호수 위 직각 꺾임이 완전히 사라지고 요단 계곡·갈릴리 서안 실측 도로를 따라 자연스럽게 연결.
- `고대 도로` 레이어: 출처 바 `AWMC` 반영 및 도로망 오버레이 정상(기본 광역 줌의 사막 배경에서는 은은한 대비로 표시).
