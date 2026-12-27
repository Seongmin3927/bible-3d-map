# M13 완료 요약: Three.js 초경량 3D 현장 뷰어 & 6대 시점 / 7개 핫스팟

- **상태**: 완료
- **변경/생성 파일**:
  - `package.json` / `package-lock.json`: `three`, `@types/three` 추가
  - `public/draco/*`: Three.js 내장 Draco WASM 디코더 로컬 복사 (`draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`)
  - `src/types/bibleMap.ts`: `SceneViewpoint`, `SceneHotspot`, `BiblicalSceneConfig` 추가
  - `src/data/scenes.ts`: 1세기 예루살렘 3D 디오라마 레지스트리(6대 시점: `감람산 시선`, `헤롯 성전`, `골고다 언덕`, `실로암 못`, `겟세마네`, `전체 조감` / 7개 핫스팟: `헤롯 성전`, `골고다 언덕`, `실로암 못`, `겟세마네`, `기드론 골짜기`, `다윗성 능선`, `안토니아 요새`)
  - `src/data/scenes.test.ts`: 씬·시점·핫스팟 무결성 테스트
  - `src/components/scene/JerusalemSceneViewer.tsx`: 순수 Three.js + `OrbitControls` + `DRACOLoader` + `GLTFLoader` 초경량 뷰어 (`pixelRatio <= 1.5`, 1024px 그림자, 그라데이션 Sky Dome, `FogExp2`, 번제단 불빛 플리커, 5종 분위기 실시간 연동, `1~6`/`WASD`/`H`/`Esc` 단축키, 언마운트 시 `dispose()` + `forceContextLoss()` 완전 회수)
- **검증**: 아래 명령 참조
- **다음 모듈(`M14`) 주의사항**:
  - `JerusalemSceneViewer`는 `default export`로 제공되므로 `React.lazy(() => import('./components/scene/JerusalemSceneViewer'))`로 지연 로딩한다.
  - 8GB RAM 보호를 위해 `activeScenePlaceId`가 활성화되면 `Map3DView`를 **완전 언마운트**하고 `JerusalemSceneViewer`만 단독 실행한다.
