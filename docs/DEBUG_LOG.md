# 디버깅 로그 (`docs/DEBUG_LOG.md`)

> 프로젝트 진행 중 오류가 발생해 디버깅할 때마다 아래 형식으로 누적 기록합니다.
> 비밀 키·토큰·개인정보는 절대 기록하지 않습니다.

---

## [DBG-001] 2026-12-28 | M3 | MapLibre GL JS v5 `MapOptions.antialias` 타입 오류
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: `npm run typecheck` (`tsc --noEmit`)
  - 증상 및 핵심 에러 메시지: `src/components/map/Map3DView.tsx(202,9): error TS2353: 'antialias' does not exist in type 'MapOptions'`
  - 재현 조건: MapLibre GL JS `^5.5.0` 환경에서 `new Map({ ..., antialias: true })` 호출
- **원인 진단 (Root Cause)**:
  - MapLibre GL JS v5에서 최상위 `antialias` 옵션이 제거되고 `canvasContextAttributes.antialias`로 이동됨.
- **해결 (Resolution & Verification)**:
  - `src/components/map/Map3DView.tsx`에서 `antialias: true`를 `canvasContextAttributes: { antialias: true }`로 변경.
  - 검증 결과: `npm run typecheck` 및 `npm run build` 통과 (exit 0).
  - 재발 방지 메모: MapLibre v5 WebGL 컨텍스트 옵션은 항상 `canvasContextAttributes` 하위로 지정한다.

## [DBG-002] 2026-12-28 | M2 | 요단강 세례터(Qasr al-Yahud) 좌표 오매칭 사전 교정
- **발견 (Symptom & Context)**:
  - 발생 단계/명령: 성경 지명 좌표 교차 검증
  - 증상: 외부 검색 스니펫에서 `Qasr al-Yahud`를 남쪽 사해 인근(Khirbet Mazin, `31.6818, 35.4425`)과 혼동함
- **원인 진단 (Root Cause)**:
  - 유사한 이름의 유적/지명이 사해 서안과 요단강 하류에 각각 존재하여 검색 요약이 오매칭됨.
- **해결 (Resolution & Verification)**:
  - 실제 요단강 세례터(`Qasr al-Yahud / Al-Maghtas`, `31.8378, 35.5467`) 좌표로 교정하여 `src/data/places/israel.ts`에 반영.
  - 검증 결과: `npm run test -- src/data/places.test.ts` (8/8 통과) 및 실제 지형 위치는 M6 브라우저 검증 시 최종 확인 예정.


<!-- 템플릿:
## [DBG-001] YYYY-MM-DD | M{n} | 한 줄 요약
- **발견 (Symptom & Context)**:
  - 발생 단계/명령:
  - 증상 및 핵심 에러 메시지:
  - 재현 조건:
- **원인 진단 (Root Cause)**:
  - 확인한 가설과 실제 근본 원인:
- **해결 (Resolution & Verification)**:
  - 수정 내용 및 변경 파일:
  - 검증 결과(테스트 명령/확인 내용):
  - 재발 방지 메모(필요 시):
-->
