# M23 완료 요약 — `[P1]` GLSL 그림자 · ACES/sRGB · 월드 UV · 배칭 · UI 접근성

- **일자**: 2026-12-29
- **근거**: Opus 5.6 감사 리포트 `[P1]` 항목 `13–18` ([M22_opus_audit_report.md](./M22_opus_audit_report.md))
- **포함 배포**: `M22`(`bc617eb`) + `M23` 함께 `origin/main` 푸시 및 Cloudflare Workers 자동 재배포

## 주요 변경 사항
1. **커스텀 GLSL 실시간 그림자 & ACES/sRGB 출력 (`jerusalemShaders.ts`)**
   - `terrain`, `ashlar`, `quarry`, `olive` 4개 불투명 셰이더에 `lights: true` + `UniformsUtils.clone(THREE.UniformsLib.lights)`(`shared.*` 라이브 참조 보존) + Three.js r188 그림자 청크(`getDirShadow()`) 적용 — 직사광(`sunTerm`)에만 그림자 곱셈 적용해 하늘빛 암부 유지
   - `olive` 인스턴스 비균일 스케일 노멀 보정(`transpose(inverse(mat3(instanceMatrix)))`)
   - 하드코딩 sRGB 팔레트 상수 `srgbToLin()` 변환 및 7개 전 커스텀 셰이더에 `#include <tonemapping_fragment>` + `#include <colorspace_fragment>` 추가
2. **월드 좌표 UV & 정적 박스 배칭 (`jerusalemArchitecture.ts`)**
   - `createWorldScaledBoxGeometry(w, h, d, tileSizeM)` (`mTerracotta: 6m`, `mMarble: 8m`, 기본 `10m`, 가옥 기와 인스턴스 `0.35`)로 388m 솔로몬 행각 등 장대한 지붕의 48.5m 기와 늘어짐 제거
   - `StaticBoxBatcher`(`mergeGeometries`)로 `(parent, material, castShadow, receiveShadow)` 단위 정적 박스 병합 및 임시 지오메트리 해제 → 드로우콜 **`222 → 76`개(-66%)**
3. **그림자 절두체 · 수동 갱신 · 컨텍스트 복구 · UI 접근성 (`JerusalemSceneViewer.tsx`)**
   - `THREE.PCFShadowMap`(r188 deprecation 제거), `shadowMap.autoUpdate = false`, `near=600 / far=2500 / bias=-0.00012 / normalBias=0.25`, 280단계 거리 기준 `310m`(`헤롯 성전` 대표 시점 근접 티어 진입)
   - `InstancedMesh.dispose()`, 생성 실패 시 완전 정리, `webglcontextlost`/`webglcontextrestored` 리스너
   - 숨은 핫스팟 `visibility: hidden` + `tabIndex={-1}` + `aria-hidden="true"`, 시점 바 `role="group"` + `aria-pressed`, `[@media(pointer:coarse)]:min-h-11` 터치 타깃(iPad HIG 44px), `prefers-reduced-motion` 즉시 이동, 오류 오버레이 `role="alert"` + HUD 숨김, WASD 델타 클램프 및 Ctrl/Meta/Alt 보조키 가드

## 실측 성능 및 검증 결과
- **지오메트리 통계**: `표준 209,982 tris · 76 draw calls` / `시네마틱 290,144 tris · 76 draw calls` (M22 `222 dc` 대비 **-66%**)
- **자동 검증**: `npm run test` **47/47 통과**, `tsc --noEmit` 0 오류, `vite build` 성공 (`JerusalemSceneViewer-BSwduvcF.js`, gzip `119.95 kB`), 보안/저작권 정적 스캔 검출 **0건**
- **브라우저 검증 (`http://localhost:4173/`, `1280×800`)**: 콘솔 / Page / WebGL / GLSL 오류 **0건**, HTTP 실패 **0건**, 5개 시간대(`한낮`·`노을`·`새벽`·`밤`·`세피아`) 및 성전 상공 그림자/기와 UV 확인 완료
- **검증 스크린샷**: `m23_temple_closeup.png`, `m23_temple_overhead_day.png`, `m23_olives_sunset.png`, `m23_siloam_dawn.png`, `m23_gethsemane_night.png`, `m23_overview_sepia.png`
