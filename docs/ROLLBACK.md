# Cloudflare Workers 배포 롤백 절차 (`docs/ROLLBACK.md`)

운영 서비스(`https://bible-3d-map.wbluddy.workers.dev/`)에 문제가 생겼을 때 2분 내에 복구하는 절차입니다.

## 방법 1: Cloudflare 대시보드 즉시 롤백 (권장, 30초)
1. Cloudflare Dashboard → **Workers & Pages** → `bible-3d-map` → **Deployments** 탭 이동
2. 직전 정상 버전의 **`⋯` → Rollback** 실행
3. 라이브 스모크 체크:
   - `https://bible-3d-map.wbluddy.workers.dev/` → `HTTP 200 OK`
   - 콘솔 오류 0건, 메인 3D 지도 및 `3D 현장 들어가기` 진입 확인

## 방법 2: Git 기반 롤백 (영구 반영)
1. 문제 커밋 확인: `git log -5 --oneline`
2. 안전한 되돌리기(강제 푸시 금지): `git revert <문제커밋>`
3. 로컬 검증: `npm run check` (`test` + `typecheck` + `build` 전량 통과 확인)
4. 푸시 후 Cloudflare Workers Builds 자동 재배포 확인

## 배포 전 필수 체크
- `npm run check` 통과 (`validate:content` 포함 시 콘텐츠 검증 포함)
- `dist/` 내 미사용 대용량 자산(GLB/Draco 등) 없음 확인
- `https://bible-3d-map.wbluddy.workers.dev/` 및 `/place/jerusalem` 정상 응답 확인
