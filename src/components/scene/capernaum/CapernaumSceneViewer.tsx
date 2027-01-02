import { useCallback, useMemo, useRef, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { CAPERNAUM_LANDMARKS, getCapernaumHeight } from './capernaumMath';
import { buildCapernaumWorld } from './capernaumWorld';

const L = CAPERNAUM_LANDMARKS;

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'overview',
    labelKo: '가버나움 전경',
    subtitle: '갈릴리 북쪽 해변 · 검은 현무암으로 지은 어촌',
    verseRef: '마태복음 4:13',
    verseText: '나사렛을 떠나 스불론과 납달리 지경 해변에 있는 가버나움에 가서 사시니',
    translation: 'KRV',
    youthInsight:
      '큰 도시가 아니라 길과 호수가 만나는 마을이었습니다. 여러 가정이 마당 하나를 함께 쓰며 살던 이곳이 갈릴리 사역의 중심지가 되었습니다.',
    cameraPosition: [112, 72, 196],
    cameraTarget: [0, 4, 18],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'synagogue',
    labelKo: '1세기 현무암 회당',
    subtitle: 'AD 30년경 검은 현무암 회당 (4~5세기 흰 회당 이전)',
    verseRef: '요한복음 6:59',
    verseText: '오병이어 다음 날 가버나움 회당에서 예수님이 생명의 떡을 가르치셨습니다.',
    translation: 'SUMMARY',
    youthInsight:
      '오늘날 관광객이 보는 하얀 석회암 회당은 4~5세기 이후 건물입니다. 예수님이 가르치신 당대 회당은 그 아래 묻힌 현무암 건물로 보는 견해가 유력합니다. 가운데 지붕은 안쪽 돌 의자가 보이도록 비워 두었습니다.',
    cameraPosition: [-14, 31, -5],
    cameraTarget: [L.synagogue[0], L.synagogue[1] + 2, L.synagogue[2]],
  },
  {
    id: 'paralytic-house',
    labelKo: '중풍병자의 집',
    subtitle: '열린 지붕과 외부 계단 — 네 친구의 믿음',
    verseRef: '마가복음 2:4-5',
    verseText: '무리를 뚫고 지붕을 뜯어 침상을 달아내린 네 친구의 믿음을 보시고 죄 사함을 선포하셨습니다.',
    translation: 'SUMMARY',
    youthInsight:
      '1세기 갈릴리 집은 외부 계단으로 흙·갈대 지붕에 쉽게 오를 수 있는 구조였습니다. 그래서 친구들이 실제로 지붕을 걷어내고 내려보낼 수 있었습니다.',
    cameraPosition: [50, 20, 30],
    cameraTarget: [L.paralyticHouse[0], L.paralyticHouse[1] + 2, L.paralyticHouse[2]],
  },
  {
    id: 'jetty-boat',
    labelKo: '선착장과 목선',
    subtitle: '1세기 갈릴리 목선 (기노사르 보트 비례)',
    verseRef: '마태복음 4:18-19',
    verseText: '갈릴리 해변에서 그물을 던지는 어부들을 부르시며 사람을 낚는 어부가 되게 하리라 말씀하셨습니다.',
    translation: 'SUMMARY',
    youthInsight:
      '1986년 갈릴리 진흙에서 발굴된 1세기 목선(길이 약 8.2m)의 비례로 재현했습니다. 제자들의 배도 이와 비슷했을 것으로 봅니다.',
    cameraPosition: [26, 7.5, 124],
    cameraTarget: [50, 2.5, 90],
  },
  {
    id: 'storm',
    labelKo: '갈릴리 풍랑',
    subtitle: '골란 고원 찬바람이 쏟아지는 분지 호수',
    verseRef: '마가복음 4:39',
    verseText: '깨어나신 예수님이 바람과 바다를 꾸짖어 잠잠하라 고요하라 명하시자 큰 광풍이 그쳤습니다.',
    translation: 'SUMMARY',
    youthInsight:
      '상단 [광풍 파도] 토글을 눌러 보세요. 해저 -210m 분지 지형이라 동쪽 골란 고원에서 찬바람이 떨어지면 순식간에 거친 파도가 일어납니다.',
    cameraPosition: [36, 9, 168],
    cameraTarget: [16, 2.5, 150],
    recommendedAtmosphere: 'sunset',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-cap-synagogue',
    titleKo: '1세기 현무암 회당',
    subtitleKo: '로마 백부장의 사랑으로 지어진 회당 기초',
    position: [L.synagogue[0], L.synagogue[1] + 13, L.synagogue[2]],
    cameraPosition: [-14, 31, -5],
    cameraTarget: [L.synagogue[0], L.synagogue[1] + 2, L.synagogue[2]],
    verseRef: '누가복음 7:5',
    verseText: '유대 장로들이 그 백부장이 우리 민족을 사랑해 회당을 지어 주었다고 간청했습니다.',
    translation: 'SUMMARY',
    youthInsight: '4~5세기 이후 세워진 흰 회당 아래 발굴된 1세기 검은 현무암 회당 기초를 기준으로 복원했습니다.',
    accentColor: '#e5b869',
    certainty: 'probable',
    sourceNote: '흰 회당 아래의 현무암 벽과 바닥을 1세기 회당으로 본 발굴 견해를 따름. 벽의 연대와 용도에는 이견이 있고 지붕과 기둥 모양은 추정',
  },
  {
    id: 'hs-cap-paralytic',
    titleKo: '중풍병자의 집',
    subtitleKo: '지붕을 뜯어 내려온 믿음의 현장',
    position: [L.paralyticHouse[0], L.paralyticHouse[1] + 8, L.paralyticHouse[2]],
    cameraPosition: [50, 20, 30],
    cameraTarget: [L.paralyticHouse[0], L.paralyticHouse[1] + 2, L.paralyticHouse[2]],
    verseRef: '마가복음 2:1-12',
    verseText: '일어나 네 상을 가지고 집으로 가라 명하시자 모든 사람이 놀라며 하나님께 영광을 돌렸습니다.',
    translation: 'SUMMARY',
    youthInsight: '1세기 갈릴리 민가의 평지붕과 외부 계단 구조가 성경 장면을 입체적으로 보여 줍니다.',
    accentColor: '#fb923c',
    certainty: 'probable',
    sourceNote: '마당을 함께 쓰는 현무암 집 구조는 발굴로 확인됨. 사건이 일어난 집의 위치는 알 수 없어 임의로 정했고, 베드로의 집이었다는 견해도 있음',
  },
  {
    id: 'hs-cap-peter',
    titleKo: '베드로의 집으로 전해지는 곳',
    subtitleKo: '회당에서 걸어서 1분, 마당을 함께 쓰는 집',
    position: [L.peterHouse[0], L.peterHouse[1] + 7, L.peterHouse[2]],
    cameraPosition: [-17, 21, 40],
    cameraTarget: [L.peterHouse[0], L.peterHouse[1] + 1, L.peterHouse[2]],
    verseRef: '마가복음 1:29-31',
    verseText: '회당에서 나와 시몬과 안드레의 집에 들어가, 열병으로 누운 시몬의 장모를 손잡아 일으키셨습니다.',
    translation: 'SUMMARY',
    youthInsight: '특별한 저택이 아니라 이웃과 똑같은 집이었습니다. 훗날 이 집의 방 하나가 모임 장소로 쓰인 흔적이 남았습니다.',
    accentColor: '#c8a06a',
    certainty: 'probable',
    sourceNote: '1세기 말부터 벽을 회칠하고 순례자 글귀를 남긴 방이 발굴되어 베드로의 집으로 추정. 확정된 것은 아니며, 그 위의 5세기 팔각 교회는 제외',
  },
  {
    id: 'hs-cap-customs',
    titleKo: '세관',
    subtitleKo: '레위(마태)가 앉아 있던 길목',
    position: [L.customsBooth[0], L.customsBooth[1] + 6, L.customsBooth[2]],
    cameraPosition: [8, L.customsBooth[1] + 8, -104],
    cameraTarget: [L.customsBooth[0], L.customsBooth[1] + 1, L.customsBooth[2]],
    verseRef: '마가복음 2:14',
    verseText: '세관에 앉은 알패오의 아들 레위를 보시고 나를 따르라 하시니 그가 일어나 따랐습니다.',
    translation: 'SUMMARY',
    youthInsight: '가버나움은 헤롯 안티파스 영토의 동쪽 끝과 가까워, 오가는 물건에 세금을 매기는 곳이 있었습니다.',
    accentColor: '#d9a441',
    certainty: 'disputed',
    sourceNote: '세관이 있었다는 것은 본문을 따름. 건물과 위치는 확인된 유적이 없어 추정',
  },
  {
    id: 'hs-cap-jetty',
    titleKo: '어촌 선착장',
    subtitleKo: '갈릴리 어부들의 일터',
    position: [L.jettyHead[0], 6, L.jettyHead[2]],
    cameraPosition: [-38, 11, 140],
    cameraTarget: [L.jettyHead[0] + 6, 2, L.jettyHead[2] - 8],
    verseRef: '누가복음 5:10-11',
    verseText: '베드로와 동업자들이 배를 육지에 대고 모든 것을 버려둔 채 예수님을 따랐습니다.',
    translation: 'SUMMARY',
    youthInsight: '거창한 로마 항구가 아닌 소박한 돌 선착장에서 제자 공동체가 시작되었습니다.',
    accentColor: '#38bdf8',
    certainty: 'probable',
    sourceNote: '갈릴리 북부 연안 1세기 소형 돌 선착장 유적 기반 단순화',
  },
  {
    id: 'hs-cap-boat',
    titleKo: '갈릴리 목선',
    subtitleKo: '1세기 어선 (약 8.2m × 2.3m)',
    position: [L.boatBase[0], 9, L.boatBase[2]],
    cameraPosition: [34, 8, 164],
    cameraTarget: [L.boatBase[0], 2, L.boatBase[2]],
    verseRef: '마가복음 4:38',
    verseText: '큰 광풍이 배에 몰아치는 동안 예수님은 고물에서 베개를 베고 주무셨습니다.',
    translation: 'SUMMARY',
    youthInsight: '1986년 기노사르에서 발굴된 실제 1세기 목선 비율로 재현해, 12제자가 타고도 꽉 차는 아담한 크기가 체감됩니다.',
    accentColor: '#74b9e8',
    certainty: 'certain',
    sourceNote: '1986 기노사르(Sea of Galilee Boat) 발굴 치수 8.2m×2.3m×1.2m 기준',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'cap-sea', labelKo: '갈릴리 바다', position: [-60, 8, 280] },
  { id: 'cap-golan', labelKo: '골란 고원', position: [560, 120, 260] },
  { id: 'cap-shore', labelKo: '가버나움 해변', position: [-68, 8, 92] },
  { id: 'cap-via', labelKo: '호숫가 큰길 (해변길)', position: [L.viaMaris[0], getCapernaumHeight(L.viaMaris[0], L.viaMaris[2]) + 10, L.viaMaris[2]] },
];

export default function CapernaumSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [stormMode, setStormMode] = useState(false);
  const stormRef = useRef(stormMode);
  stormRef.current = stormMode;

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildCapernaumWorld>[1]) =>
      buildCapernaumWorld(quality, shared, () => stormRef.current),
    [],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'galilee-storm',
        labelKo: stormMode ? '광풍 파도 ON' : '광풍 파도',
        active: stormMode,
        onToggle: () => setStormMode((v) => !v),
      },
    ],
    [stormMode],
  );

  return (
    <SceneViewerShell
      titleKo="가버나움 · 갈릴리 호수"
      eraLabel="AD 30년경 · 예수님 공생애"
      disclaimerNote="고증 안내: AD 30년경 1세기 검은 현무암 회당 기초 기준이며, 4~5세기 흰 석회암 회당과 5세기 팔각 교회는 제외했습니다. 마당을 함께 쓰는 현무암 주거 구역은 발굴 평면의 유형을 따랐고, 집 하나하나의 배치와 지붕은 추정입니다. 배 크기는 기노사르 발굴선 비례입니다."
      defaultViewpointId="overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      eventToggles={eventToggles}
      cameraBoundsHalf={680}
      shadowConfig={{ sunDistance: 950, near: 280, far: 1650, extents: [180, 380, 760] }}
      minDistance={12}
      maxDistance={1500}
    />
  );
}
