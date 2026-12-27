# M14 완료 요약: 1-컨텍스트 WebGL 전환 통합 (`3D 현장 들어가기`)

- **상태**: 완료
- **변경 파일**:
  - `src/components/panel/PlaceDetailPanel.tsx`: `has3DScene` / `onEnter3DScene` props 및 **`3D 현장 들어가기 (1세기 예루살렘)`** 강조 CTA 버튼 추가
  - `src/components/panel/CinematicSubtitleBar.tsx`: `has3DScene` / `onEnter3DScene` props 및 **`3D 현장 들어가기`** 버튼 추가
  - `src/App.tsx`: `React.lazy(() => import('./components/scene/JerusalemSceneViewer'))` 지연 로딩, `activeScenePlaceId` + `lastMapCameraRef` 상태 추가, 진입 시 `Map3DView` **완전 언마운트** 및 복귀 시 예루살렘 카메라 상태 복원(8GB RAM / Intel UHD 보호용 WebGL 1-컨텍스트 원칙)
- **검증**: 아래 명령 결과 참조 (40/40 통과 + `JerusalemSceneViewer` 별도 lazy 청크 빌드 확인)
- **다음 모듈(`M15`) 주의사항**:
  - 브라우저에서 `예루살렘` → `3D 현장 들어가기` 진입, `jerusalem_1c.glb` 및 `/draco/draco_decoder.wasm` HTTP 200 확인, 4대 핵심 시점(`감람산`, `헤롯 성전`, `골고다`, `실로암`) 캡처 및 `지도로 돌아가기` 복원 확인
