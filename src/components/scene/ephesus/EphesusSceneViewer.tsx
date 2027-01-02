import { useCallback, useMemo, useRef, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { EPHESUS_LANDMARKS } from './ephesusMath';
import { buildEphesusWorld } from './ephesusWorld';

const L = EPHESUS_LANDMARKS;

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'eph-overview',
    labelKo: '에베소 전경',
    subtitle: 'AD 55년경 항구 도시 · 피온산 극장과 항구로 향하는 대로',
    verseRef: '사도행전 19:10',
    verseText: '바울이 두 해 동안 머물며 가르치자, 아시아 지방 사람들이 두루 주의 말씀을 듣게 되었습니다.',
    translation: 'SUMMARY',
    youthInsight: '켈수스 도서관처럼 유명하지만 나중에 세워진 건물은 뺐습니다. 바울이 걸었던 때의 도시를 보세요.',
    cameraPosition: [-300, 112, 176],
    cameraTarget: [10, 12, 6],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'eph-theater',
    labelKo: '대극장 소동',
    subtitle: '피온산 서쪽 비탈을 파서 만든 극장 (후대 증축 이전)',
    verseRef: '사도행전 19:34',
    verseText: '군중은 두 시간이나 한목소리로 에베소의 아데미가 위대하다고 외쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '복음이 우상 장사를 흔들자 도시가 극장으로 몰려들었습니다. 아래 단추로 그날의 군중을 볼 수 있습니다.',
    cameraPosition: [26, 46, 46],
    cameraTarget: [L.theater[0] + 14, 17, L.theater[2] - 4],
  },
  {
    id: 'eph-harbor',
    labelKo: '항구로 향하는 대로',
    subtitle: '부두와 창고, 극장까지 곧게 뻗은 1세기 거리',
    verseRef: '사도행전 20:31',
    verseText: '바울은 삼 년 동안 밤낮으로 눈물 흘리며 각 사람을 권면했다고 회고했습니다.',
    translation: 'SUMMARY',
    youthInsight: '지금 남은 "아르카디아 거리"는 AD 400년 무렵 다시 꾸민 모습입니다. 여기서는 그 이전의 대로로 표현했습니다.',
    cameraPosition: [-236, 34, 34],
    cameraTarget: [-90, 6, 0],
  },
  {
    id: 'eph-artemis',
    labelKo: '아데미 신전',
    subtitle: '고대 7대 불가사의 · 서쪽을 바라보는 이오니아식 신전',
    verseRef: '사도행전 19:27',
    verseText: '데메드리오는 아데미 신전이 업신여김을 받게 될 것이라며 사람들을 부추겼습니다.',
    translation: 'SUMMARY',
    youthInsight: '실제 신전은 극장에서 북동쪽으로 2km쯤 떨어져 있습니다. 함께 볼 수 있도록 거리를 줄였습니다.',
    cameraPosition: [14, 46, -292],
    cameraTarget: [L.artemis[0] - 18, 13, L.artemis[2]],
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-eph-theater',
    titleKo: '에베소 대극장',
    subtitleKo: '두 시간의 함성이 울려 퍼진 곳',
    position: [L.theater[0] + 26, 30, L.theater[2]],
    cameraPosition: [44, 32, 24],
    cameraTarget: [L.theater[0] + 10, 14, L.theater[2] - 3],
    verseRef: '사도행전 19:29-34',
    verseText: '무리가 바울의 동행 가이오와 아리스다고를 붙들고 극장으로 몰려들어 가 아데미를 외쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '지금 남은 2만 석이 넘는 관람석과 높은 무대 벽은 바울 이후의 증축을 포함합니다. 여기서는 그보다 작게 표현했습니다.',
    accentColor: '#fb923c',
    certainty: 'certain',
    sourceNote: '극장 위치는 확실. AD 55년의 단 수와 무대 높이는 추정.',
  },
  {
    id: 'hs-eph-agora',
    titleKo: '상업 아고라',
    subtitleKo: '주랑으로 둘러싸인 네모난 시장',
    position: [L.agora[0], 16, L.agora[2]],
    cameraPosition: [44, 30, 176],
    cameraTarget: [L.agora[0], 5, L.agora[2]],
    verseRef: '사도행전 19:24-25',
    verseText: '은장색 데메드리오는 아데미의 은 신전 모형을 만들며 직공들에게 큰 벌이를 주었습니다.',
    translation: 'SUMMARY',
    youthInsight: '남쪽의 아치 세 개짜리 문은 BC 3년 무렵 세워졌으니 바울도 지났을 수 있습니다. 은장색의 가게 자리는 알 수 없습니다.',
    accentColor: '#38bdf8',
    certainty: 'probable',
    sourceNote: '광장과 남문은 유적 근거, 좌판과 은장색 배치는 추정.',
  },
  {
    id: 'hs-eph-tyrannus',
    titleKo: '두란노 서원 (위치 미상)',
    subtitleKo: '날마다 말씀을 강론한 자리',
    position: [L.tyrannus[0], 14, L.tyrannus[2]],
    cameraPosition: [L.tyrannus[0] + 40, 30, L.tyrannus[2] + 5],
    cameraTarget: [L.tyrannus[0], 4, L.tyrannus[2]],
    verseRef: '사도행전 19:9',
    verseText: '바울은 제자들을 따로 모아 두란노 서원에서 날마다 강론했습니다.',
    translation: 'SUMMARY',
    youthInsight: '강의실이었는지 체육관에 딸린 방이었는지도 확실하지 않습니다. 건물 모습과 자리는 상상으로 만들었습니다.',
    accentColor: '#e5b869',
    certainty: 'disputed',
    sourceNote: '두란노 서원의 유적은 확인된 적이 없습니다.',
  },
  {
    id: 'hs-eph-upper',
    titleKo: '윗광장',
    subtitleKo: '왕의 주랑과 시청이 있던 행정 중심지',
    position: [L.upperAgora[0], L.upperAgora[1] + 18, L.upperAgora[2]],
    cameraPosition: [126, 76, 306],
    cameraTarget: [L.upperAgora[0], 38, L.upperAgora[2] - 8],
    verseRef: '사도행전 19:35-40',
    verseText: '서기장은 고발할 일이 있으면 재판 날과 정식 민회에서 다루라며 군중을 돌려보냈습니다.',
    translation: 'SUMMARY',
    youthInsight: '아우구스투스 때 정비된 관청 구역입니다. 도미티아누스 신전은 AD 89년 무렵의 것이라 넣지 않았습니다.',
    accentColor: '#a78bfa',
    certainty: 'probable',
    sourceNote: '주랑(AD 11년경)과 시청은 유적 근거, 광장 안 신전의 주인은 논쟁.',
  },
  {
    id: 'hs-eph-artemis',
    titleKo: '아데미 신전',
    subtitleKo: '127개 기둥으로 전해지는 거대 신전',
    position: [L.artemis[0], 40, L.artemis[2]],
    cameraPosition: [14, 46, -292],
    cameraTarget: [L.artemis[0] - 18, 13, L.artemis[2]],
    verseRef: '사도행전 19:35',
    verseText: '서기장은 에베소가 아데미의 신전지기라는 것을 모르는 사람이 없다고 말했습니다.',
    translation: 'SUMMARY',
    youthInsight: '파르테논보다 훨씬 넓은 신전이었습니다. 지금은 습지에 기둥 하나만 다시 세워져 있습니다.',
    accentColor: '#f59e0b',
    certainty: 'probable',
    sourceNote: '위치는 확실. 기둥 배열과 지붕 모습은 복원안마다 다르며, 거리는 줄여 배치.',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'eph-pion', labelKo: '피온산', position: [262, 124, -14] },
  { id: 'eph-koressos', labelKo: '코레소스산', position: [60, 146, 440] },
  { id: 'eph-sea', labelKo: '에베소 항구', position: [-290, 8, -30] },
  { id: 'eph-street', labelKo: '항구로 향하는 대로', position: [-70, 14, 0] },
  { id: 'eph-artemis-lbl', labelKo: '아데미 신전 (거리 압축)', position: [150, 46, -392] },
];

export default function EphesusSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [riotFocus, setRiotFocus] = useState(false);
  const riotRef = useRef(riotFocus);
  riotRef.current = riotFocus;

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildEphesusWorld>[1]) =>
      buildEphesusWorld(quality, shared, () => riotRef.current),
    [],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'ephesus-riot',
        labelKo: riotFocus ? '극장 군중 ON' : '극장 소동 보기',
        active: riotFocus,
        onToggle: () => setRiotFocus((v) => !v),
      },
    ],
    [riotFocus],
  );

  return (
    <SceneViewerShell
      titleKo="에베소 · 사도 바울"
      eraLabel="AD 55년경 · 3차 전도여행"
      disclaimerNote="고증 안내: AD 55년경 기준입니다. 켈수스 도서관, 도미티아누스·하드리아누스 신전, 항구 목욕탕, 극장의 후대 증축은 넣지 않았습니다. 두란노 서원의 위치는 알려지지 않았고, 아데미 신전까지의 실제 거리(약 2km)는 줄였습니다. 일반 가옥과 배는 추정입니다."
      defaultViewpointId="eph-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={riotFocus ? 'riot' : 'calm'}
      eventToggles={eventToggles}
      cameraBoundsHalf={650}
      shadowConfig={{ sunDistance: 1050, near: 320, far: 1850, extents: [200, 420, 820] }}
      minDistance={12}
      maxDistance={1500}
    />
  );
}
