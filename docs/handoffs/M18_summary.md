# M18 Handoff Summary — GLSL 1세기 예루살렘 브라우저 시각 검증 및 `DBG-009` 품질 교정

## 1. 검증 및 교정 내역
- **1차 브라우저 검증**: 콘솔/WebGL/GLSL 오류 0건 확인 후, 스크린샷 직접 검수에서 6가지 시각 결함(`DBG-009`)을 식별.
- **`DBG-009` 교정 (`src/components/scene/`)**:
  - `jerusalemArchitecture.ts`: `tmToWorld`의 Three.js `rotation.y` 부호 반전 교정(성소 정면 홈 기둥 4개 및 행각 열주 정위치 복원), 황금 포도나무 부조·문설주 강화, 골고다 바위를 전용 자연석 셰이더로 교체, 실로암 광장 기초 `34m` 확장, 다윗성 급경사 가옥 4모서리 최소 지형 높이(`minCornerY - 6m`) 기초 접지.
  - `jerusalemShaders.ts`: `createNaturalQuarryRockMaterial` 신설(자연 퇴적 석회암 지층·균열), `createHerodianAshlarMaterial`에 `uMortarStrength` 및 거리 감쇠 추가로 격자무늬 제거.
  - `jerusalemHeightfield.ts`: 실로암 못 평탄화 반경(`64~136m`, 블렌드 `0.98`) 확장.
  - `JerusalemSceneViewer.tsx`: `노을`(`sunset`) 하늘을 붉은 원색에서 황금빛 호박색~남보라 그라데이션으로 완화.
  - `src/data/scenes.ts`: 골고다 기본 카메라 각도 조정.
- **2차 브라우저 검증**:
  - `감람산 시선 + 노을`, `헤롯 성전 + 한낮 (표준 188,342 tris / 시네마틱 271,686 tris)`, `골고다 언덕 + 노을`, `실로암 못 + 새벽`, `지도로 돌아가기` 전부 **콘솔·WebGL·GLSL 셰이더 오류 0건** 및 시각 결함 해소 확인.
  - 검증 캡처 5장을 아티팩트 디렉터리(`m18_*.png`)에 저장하고 `walkthrough.md`, `docs/4_FINAL_CHECKLIST.md`, `docs/DEBUG_LOG.md` 갱신.

## 2. 빌드·테스트 결과
- `npm run test`: **6개 파일 / 41개 테스트 통과**
- `npm run typecheck`: 통과 (exit 0)
- `npm run build`: 통과 (`JerusalemSceneViewer-BMuf6ZwA.js` 442.61 kB / gzip 110.68 kB)
- 포트 `4173` 프리뷰 서버(`vite preview --port 4173 --strictPort`) 백그라운드 유지 중.

## 3. 참고 메모
- `public/scenes/jerusalem_1c.glb` 및 `public/draco/*`는 기존 `M12`/`M13` 백업 자산으로 남겨 두었으며, 현재 `JerusalemSceneViewer`는 외부 다운로드 없이 순수 코드 GLSL로 즉시 생성됩니다.
- `골고다 언덕` 기본 카메라 각도에서 동산 무덤(굴림돌)은 좌측 하단 암석 능선 너머에 위치하므로 마우스 회전/`WASD`로 둘러볼 수 있습니다.
