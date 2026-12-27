# 프로젝트 문서 인덱스 (`docs/README.md`)

## 문서 목록
| 문서 | 경로 | 용도 |
| :--- | :--- | :--- |
| PRD | `docs/1_PRD.md` | 한 문장 문제 정의, 핵심 흐름, Must/Won't, 완성 기준 |
| 기술명세서 | `docs/2_TECH_SPEC.md` | 아키텍처, 스택, 폴더 구조, 데이터 모델, 보안·저작권 기준 |
| 단위 작업 명세서 | `docs/3_WORK_UNITS.md` | 모듈별(`M1`~`M6`) 작업 범위, 의존성, 테스트 기준 |
| 최종 체크리스트 | `docs/4_FINAL_CHECKLIST.md` | 통합 동작, 예외 접근, 보안·저작권 최종 검증 항목 |
| 모듈 인수인계 요약 | `docs/handoffs/M*_summary.md` | 완료된 모듈의 변경 이력 및 다음 모듈 전달 사항 |
| 디버깅 로그 | `docs/DEBUG_LOG.md` | 프로젝트 진행 중 발생한 오류의 발견·원인 진단·해결 누적 기록 |

## 작업별 필독 가이드
- **신규 모듈 구현 시작 시**: `GEMINI.md` + `docs/3_WORK_UNITS.md`(해당 모듈) + `docs/2_TECH_SPEC.md`(관련 섹션) + 직전 `docs/handoffs/M{n-1}_summary.md`
- **오류 발생·디버깅 시**: 먼저 `docs/DEBUG_LOG.md`에서 유사 이슈 확인 후, 해결 시 새 항목 추가 기록
- **범위·기획 판단 필요 시**: `docs/1_PRD.md`
- **최종 통합·보안 검증 시**: `docs/4_FINAL_CHECKLIST.md` + `docs/2_TECH_SPEC.md`
