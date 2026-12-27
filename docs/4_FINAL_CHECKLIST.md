# 4. 최종 프로젝트 체크리스트 (Final Checklist)

## 4.1 핵심 기능 정상 동작 (Happy Path)
- [x] `1_PRD.md`의 핵심 흐름(3D 지도 열기 → 핀 클릭/검색 → Fly-To → 성경구절 확인)이 오류 없이 동작하는가? (브라우저 검증 완료)
- [x] 유다 산지·요단 열곡·사해·갈릴리·헐몬산 등의 3D 고저차가 육안으로 명확히 보이는가? (`1.8x` 과장 기준 확인)
- [x] 마우스 드래그(이동), 우클릭/Ctrl+드래그(기울기·회전), 휠(줌), 지구본 축소가 매끄러운가? (MapLibre GL JS v5 Globe + `maxPitch: 82`)
- [x] 지형 과장 슬라이더(`1.0x ~ 3.5x`)와 위성 스타일 전환(Esri / EOX)이 정상 작동하는가?
- [x] 설교/프레젠테이션 모드(사이드바 접기, 글자 크기 확대, 자동 회전, 세피아 색감, 전체화면)가 정상 동작하는가? (`DBG-003` 수정 후 `1280×800`에서 상세 패널과 92.6px 여백 확인)
- [x] 로마 전역 확장 슬롯 선택 시 에러 없이 지중해 전역 미리보기 및 확장 안내가 표시되는가?

## 4.2 비정상·예외 입력 및 접근 방어 (Edge & Negative Cases)
- [x] 존재하지 않는 검색어 입력 시 크래시 없이 "검색 결과 없음" 안내 및 필터 초기화 버튼이 표시되는가? (`존재하지않는장소xyz` 테스트 확인)
- [x] 특수문자·긴 문자열 검색 입력 시 예외 없이 안전하게 처리되는가? (`useFilteredPlaces.test.ts` 10건 통과)
- [x] 존재하지 않는 `?place=invalid-id` URL 파라미터 직접 진입 시 크래시 없이 기본 화면으로 열리는가? (브라우저 검증 + `urlParams.test.ts` 10건 통과)
- [x] 타일 서버 차단·오프라인 등 네트워크 오류 시 빈 화면 대신 안내 배너와 구절 패널이 정상 동작하는가? (코드 구현 완료; Fly-To 중 일시적 `ERR_ABORTED` 1건 무시 확인)
- [x] WebGL 미지원 환경에서 `ErrorBoundary` / 안내 메시지가 표시되는가?
- [x] 모바일/좁은 화면 폭에서 UI 요소가 겹치거나 잘리지 않는가? (바텀시트·컴팩트 컨트롤·Safe Area 적용 완료; `DBG-003`, `DBG-004` 수정 완료)

## 4.3 보안 및 저작권 필수 점검 (MVP 기준)
- [x] 소스 코드, `dist/` 번들, `docs/DEBUG_LOG.md`, Git 이력에 비밀 키·API 토큰이 노출되지 않았는가? (정적 grep 감사 0건)
- [x] `dangerouslySetInnerHTML`, `eval`, 미검증 HTML 렌더링이 없는가? (정적 grep 감사 0건, 마커 DOM 안전 생성)
- [x] `개역개정판(1998)` 무단 본문이 포함되지 않았으며, 출처(Esri, EOX, AWS Open Data, OpenBible.info CC BY 4.0)가 명시되었는가? (주석 1건 외 본문 0건)
- [x] TypeScript(`npm run typecheck`), 테스트(`npm run test`), 프로덕션 빌드(`npm run build`)가 모두 통과하는가? (28/28 passed)

## 4.4 운영 전환 전 보류 항목 확인 (Post-MVP 메모)
- [ ] 대규모 교회/외부 트래픽 발생 시 AWS Terrarium 원격 타일 → PMTiles 자체 호스팅 전환 검토
- [ ] `src/data/places/roman-empire.ts` 추가 및 바울 1~4차 전도여행 경로(GeoJSON LineString) 고도화
- [ ] 필요 시 개역개정판 공식 저작권 라이선스 취득 후 본문 교체 절차 문서화
