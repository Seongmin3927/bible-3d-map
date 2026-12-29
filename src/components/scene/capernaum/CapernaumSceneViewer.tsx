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
    subtitle: '갈릴리 북쪽 해변 · 비아 마리스(해변길) 어촌 본부',
    verseRef: '마태복음 4:13',
    verseText: '나사렛을 떠나 스불론과 납달리 지경 해변에 있는 가버나움에 가서 사시니',
    translation: 'KRV',
    youthInsight:
      '국제 교역로(해변길)와 갈릴리 호수가 만나는 열린 도시였기에 예수님은 이곳을 갈릴리 사역의 본부로 삼으셨습니다.',
    cameraPosition: [148, 92, 268],
    cameraTarget: [0, 6, 48],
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
      '오늘날 관광객이 보는 하얀 석회암 회당은 4~5세기 이후 건물입니다. 예수님이 가르치신 당대 회당은 그 아래 묻힌 1세기 검은 현무암 기초의 소박한 회당이었습니다.',
    cameraPosition: [-34, 24, 18],
    cameraTarget: [L.synagogue[0], L.synagogue[1] + 5, L.synagogue[2]],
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
    cameraPosition: [74, 24, 52],
    cameraTarget: [L.paralyticHouse[0], L.paralyticHouse[1] + 3, L.paralyticHouse[2]],
  },
  {
    id: 'jetty-boat',
    labelKo: '선착장과 목선',
    subtitle: '1세기 갈릴리 목선 (기노사르 보트 비례)',
    verseRef: '마태복음 4:18-19',
    verseText: '갈릴리 해변에서 그물을 던지는 어부들을 부르시며 사람을 낚는 어부가 되게 하리라 말씀하셨습니다.',
    translation: 'SUMMARY',
    youthInsight:
      '1986년 갈릴리 진흙에서 발굴된 1세기 목선(길이 8.2m)의 비례로 재현했습니다. 제자들의 실제 배가 이 크기였습니다.',
    cameraPosition: [-46, 18, 178],
    cameraTarget: [8, 2, 136],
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
    cameraPosition: [96, 36, 250],
    cameraTarget: [18, 2, 152],
    recommendedAtmosphere: 'sunset',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-cap-synagogue',
    titleKo: '1세기 현무암 회당',
    subtitleKo: '로마 백부장의 사랑으로 지어진 회당 기초',
    position: [L.synagogue[0], L.synagogue[1] + 13, L.synagogue[2]],
    cameraPosition: [-34, 24, 18],
    cameraTarget: [L.synagogue[0], L.synagogue[1] + 5, L.synagogue[2]],
    verseRef: '누가복음 7:5',
    verseText: '유대 장로들이 그 백부장이 우리 민족을 사랑해 회당을 지어 주었다고 간청했습니다.',
    translation: 'SUMMARY',
    youthInsight: '4~5세기 이후 세워진 흰 회당 아래 발굴된 1세기 검은 현무암 회당 기초를 기준으로 복원했습니다.',
    accentColor: '#e5b869',
    certainty: 'probable',
    sourceNote: 'Corbo & Loffreda 발굴 보고서(1세기 현무암 바닥·기초층); 4~5세기 흰 회당 및 팔각 교회는 제외',
  },
  {
    id: 'hs-cap-paralytic',
    titleKo: '중풍병자의 집',
    subtitleKo: '지붕을 뜯어 내려온 믿음의 현장',
    position: [L.paralyticHouse[0], L.paralyticHouse[1] + 8, L.paralyticHouse[2]],
    cameraPosition: [74, 24, 52],
    cameraTarget: [L.paralyticHouse[0], L.paralyticHouse[1] + 3, L.paralyticHouse[2]],
    verseRef: '마가복음 2:1-12',
    verseText: '일어나 네 상을 가지고 집으로 가라 명하시자 모든 사람이 놀라며 하나님께 영광을 돌렸습니다.',
    translation: 'SUMMARY',
    youthInsight: '1세기 갈릴리 민가의 평지붕과 외부 계단 구조가 성경 장면을 입체적으로 보여 줍니다.',
    accentColor: '#fb923c',
    certainty: 'probable',
    sourceNote: '1세기 가버나움 인슐라(현무암 벽·갈대 흙 지붕) 주거 양식 기반 모식 재현',
  },
  {
    id: 'hs-cap-jetty',
    titleKo: '어촌 선착장',
    subtitleKo: '갈릴리 어부들의 일터',
    position: [L.jettyHead[0], 6, L.jettyHead[2]],
    cameraPosition: [-46, 18, 178],
    cameraTarget: [L.jettyHead[0], 2, L.jettyHead[2]],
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
    cameraPosition: [44, 14, 182],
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
  { id: 'cap-via', labelKo: '비아 마리스 (해변길)', position: [L.viaMaris[0], getCapernaumHeight(L.viaMaris[0], L.viaMaris[2]) + 10, L.viaMaris[2]] },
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
      disclaimerNote="고증 안내: AD 30년경 1세기 검은 현무암 회당 기초 기준이며, 4~5세기 흰 석회암 회당과 5세기 팔각 교회는 제외했습니다. 배 크기는 기노사르 발굴선 비례입니다."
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
