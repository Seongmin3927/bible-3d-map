# 콘텐츠 작성 및 검수 가이드 (`CONTENT_GUIDE.md`)

성경 3D 아틀라스의 모든 지명·여정 데이터는 권역별 JSON 파일로 관리되며, 빌드 전 `npm run validate:content` 스크립트로 자동 검증됩니다.

## 1. 파일 위치

| 파일 | 역할 |
| --- | --- |
| `src/data/places/israel-core.json` | 이스라엘·유다·갈릴리 핵심 성경 지명 |
| `src/data/places/roman-empire.json` | 신약 로마·지중해 및 바울 전도여행 지명 |
| `src/data/places/exodus-mesopotamia.json` | 출애굽·메소포타미아 구약 확장 지명 |
| `src/data/journeys/tours.json` | 설교용 스토리 여정 프리셋 |

## 2. 필수 필드 (`BiblePlace`)

- `id`: 영문 소문자·숫자·하이픈(`/^[a-z0-9-]+$/`), 전체 파일에서 고유해야 합니다.
- `nameKo` / `nameEn`: 한글 대표 지명 / 영문 지명.
- `region`: `'israel-core' | 'roman-empire' | 'exodus-mesopotamia'`
- `era`: `'old-testament' | 'new-testament' | 'both'`
- `category`: `'city' | 'mountain' | 'water' | 'wilderness' | 'region'`
- `lat` / `lng` / `elevationMeters`: WGS84 좌표 및 해발(해저는 음수) 고도.
- `scaleCompare`: 청년부·중고등부가 체감할 한국 기준 스케일 비교.
- `youthInsight`: "왜 하필 이 지형일까?" 한 줄 통찰.
- `summary`: 지리·역사 배경 요약.
- `modernInfo`: 오늘날의 국가·도시명·유적 상태(과거↔현재 비교용).
- `certainty`: 고고학적 위치 확신도
  - `certain`: 고고학·문헌상 확정
  - `probable`: 유력 후보지
  - `traditional`: 전승 위치
  - `disputed`: 학계 논쟁 중(설명문 필수)
- `reviewStatus`: `'verified'`(기본 노출) 또는 `'draft'`(검수 대기).
- `verses`: 최소 1개 이상의 관련 구절 배열.

## 3. 여정 단계 (`TourStep`)

- `placeId`: 반드시 지명 JSON에 존재하는 `id`를 참조해야 합니다.
- `travelMode`: `'walk'`(도보) 또는 `'sea'`(해상 항해).
- `verseTranslation`: `'KRV'`(개역한글 원문 인용) 또는 `'SUMMARY'`(자체 요약).
- `camera` *(선택)*: 단계별 맞춤 3D 카메라(`center`, `zoom`, `pitch`, `bearing`).
- `exaggeration` *(선택)*: 단계별 지형 기복 과장 배율(단계 진입 시 1회 전환).

## 4. 저작권 절대 원칙

- **저작권이 만료된 개역한글판(`KRV`) 원문 또는 자체 작성 `SUMMARY`만 사용합니다.**
- **개역개정판(1998) 본문은 절대 포함하지 않습니다.**
- `validate-content.mjs`는 `개역개정`, `NKRV`, `대한성서공회` 문자열이 포함되면 즉시 실패(exit 1)합니다.
- `SUMMARY` 항목이 원문처럼 보이는 긴 문장(`~하리라`, `~이로다`, `~니라`)으로 끝나면 경고를 출력합니다.

## 5. 검증 실행

```bash
npm run validate:content   # JSON 스키마·좌표·참조·저작권 검사
npm run check              # validate:content + test + typecheck + build
```
