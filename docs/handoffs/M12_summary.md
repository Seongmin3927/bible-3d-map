# M12 완료 요약: Colab T4 Blender 1세기 예루살렘 3D 디오라마(`.glb`) 제작

- **상태**: 완료 (Colab T4 세션 종료 완료)
- **생성/변경 파일**:
  - `scripts/colab/build_jerusalem_glb.py`: 재현 가능한 Blender 4.2 Headless 생성 스크립트 (추후 마사다·갈릴리·여리고 제작 템플릿)
  - `scripts/colab/jerusalem_1c_meta.json`: Three.js Y-up 기준 8개 랜드마크 실측 좌표 및 메시 메타데이터
  - `public/scenes/jerusalem_1c.glb`: Draco 압축 최종 3D 씬 (**`1.07 MB`**, **`93,818` 삼각형**)
- **핵심 구현 내역**:
  - 실제 AWS Terrarium DEM(`z=14`, 2.6km × 2.6km, `542.8m ~ 864.5m`) 기반 지형 메쉬(`65,514` tris) + 유기적 fBM 2K PBR Albedo/Normal/Roughness 텍스처
  - 512px 헤롯 석축(ashlar) 및 성벽 블록 텍스처 적용 (현대 아파트·도로 100% 제거)
  - 핵심 랜드마크: **헤롯 성전 & 성전산**(남쪽 훌다 계단·왕의 주랑·솔로몬 행각·번제단), **안토니아 요새**, **1세기 성벽**, **골고다 언덕(성문 밖·세 십자가·돌무덤)**, **실로암 못(수면·계단·회랑)**, **다윗성·상부 도시 석조 가옥**, **겟세마네·감람산 올리브나무 군락**
- **Colab T4 실행 & 정리**:
  - `Tesla T4` CUDA GPU로 4개 Cycles 프리뷰(`preview_temple`, `preview_olives`, `preview_golgotha`, `preview_siloam`) 렌더 및 품질 개선(v2: 주기적 sine 노이즈 제거 → fBM, 석축 블록 텍스처, 골고다 바위 조각, 남쪽 성벽 이동) 후 즉시 `colab_stop(session="jerusalem-3d")` 종료
- **다음 모듈(`M13`) 전달 사항**:
  - `public/scenes/jerusalem_1c.glb`는 Draco 압축되어 있으므로 Three.js `DRACOLoader` + 로컬 `public/draco/` 디코더가 필수
  - `scripts/colab/jerusalem_1c_meta.json`의 정확한 Three.js Y-up 좌표를 `src/data/scenes.ts`에 그대로 사용한다
  - 런타임 Three.js에서 `GolgothaRock` 색조를 살짝 어둡고 거칠게 보정하면 골고다 암반 입체감이 더 돋보인다
