import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { ATHENS_LANDMARKS } from './athensMath';
import { buildAthensWorld } from './athensWorld';

const AREO_CAMERA: [number, number, number] = [ATHENS_LANDMARKS.areopagus[0] - 31, ATHENS_LANDMARKS.areopagus[1] + 13, ATHENS_LANDMARKS.areopagus[2] + 21];
const AREO_TARGET: [number, number, number] = [ATHENS_LANDMARKS.areopagus[0] + 12, ATHENS_LANDMARKS.areopagus[1] + 7, ATHENS_LANDMARKS.areopagus[2] + 4];
const ACRO_CAMERA: [number, number, number] = [6, 104, 128];
const ACRO_TARGET: [number, number, number] = [84, 78, 46];

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'ath-overview',
    labelKo: '아덴 전경',
    subtitle: 'AD 50년경 아크로폴리스 · 아레오바고 · 아고라 · 시가지',
    verseRef: '사도행전 17:16',
    verseText: '바울이 아덴에서 그들을 기다리다가 그 성에 우상이 가득한 것을 보고 마음에 격분했습니다.',
    translation: 'SUMMARY',
    youthInsight: '신전과 주랑, 길가의 신상까지 도시 전체가 신들로 차 있었습니다. 하드리아누스 도서관(AD 132년경)과 헤로데스 아티쿠스 음악당(AD 161년경)처럼 바울 이후에 지은 건물은 넣지 않았습니다.',
    cameraPosition: [-178, 178, 236],
    cameraTarget: [4, 34, -18],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'ath-areopagus',
    labelKo: '아레오바고 설교',
    subtitle: '바울이 선 곳은 이 바위 언덕 또는 아고라의 왕의 주랑으로 봅니다',
    verseRef: '사도행전 17:23',
    verseText: '내가 두루 다니며 너희의 위하는 것들을 보다가 알지 못하는 신에게라고 새긴 단도 보았으니',
    translation: 'KRV',
    youthInsight: '파우사니아스·필로스트라토스 문헌에는 복수형 "알지 못하는 신들" 제단 기록이 전해집니다. 바울은 당대 문화의 언어를 다리로 삼아 복음을 변증했습니다.',
    cameraPosition: AREO_CAMERA,
    cameraTarget: AREO_TARGET,
  },
  {
    id: 'ath-acropolis',
    labelKo: '파르테논 · 아크로폴리스',
    subtitle: '인간의 손으로 지은 신전과 대비되는 창조주 하나님',
    verseRef: '사도행전 17:24',
    verseText: '우주와 그 가운데 있는 만물을 지으신 하나님은 손으로 지은 전에 계시지 않습니다.',
    translation: 'SUMMARY',
    youthInsight: '아크로폴리스의 찬란한 파르테논 신전을 바라보며 바울은 하나님이 건물 안에 갇히지 않으심을 선포했습니다.',
    cameraPosition: ACRO_CAMERA,
    cameraTarget: ACRO_TARGET,
    recommendedAtmosphere: 'sunset',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-ath-areopagus',
    titleKo: '아레오바고',
    subtitleKo: '바위 언덕설과 왕의 주랑 회의설이 나뉩니다',
    position: [ATHENS_LANDMARKS.areopagus[0] + 1, ATHENS_LANDMARKS.areopagus[1] + 5, ATHENS_LANDMARKS.areopagus[2]],
    cameraPosition: AREO_CAMERA,
    cameraTarget: AREO_TARGET,
    verseRef: '사도행전 17:22-31',
    verseText: '그런즉 너희가 알지 못하고 위하는 그것을 내가 너희에게 알게 하리라.',
    translation: 'SUMMARY',
    youthInsight: '아레오바고는 언덕 이름이자 그곳에서 모이던 회의 이름입니다. 바울이 언덕에서 말했는지, 회의가 모이던 아고라 건물에서 말했는지는 본문만으로 가릴 수 없습니다.',
    accentColor: '#ffe08a',
    certainty: 'disputed',
    sourceNote: '언덕의 위치는 확실함. 행 17장의 연설 장소는 언덕과 왕의 주랑(Stoa Basileios)으로 학설이 나뉨',
  },
  {
    id: 'hs-ath-basileios',
    titleKo: '왕의 주랑',
    subtitleKo: '아레오바고 회의가 모였을 다른 후보지',
    position: [ATHENS_LANDMARKS.agora[0] - 72, 21, ATHENS_LANDMARKS.agora[2] - 62],
    cameraPosition: [-118, 34, -206],
    cameraTarget: [-172, 15, -236],
    verseRef: '사도행전 17:19',
    verseText: '사람들이 바울을 아레오바고로 데리고 가서 그가 전하는 새 가르침을 듣고자 했습니다.',
    translation: 'SUMMARY',
    youthInsight: '바울은 날마다 아고라에서 만나는 사람들과 토론했습니다(17:17). 회의가 이 주랑에서 열렸다면 연설 장소도 시장 바로 곁이었습니다.',
    accentColor: '#9fc3e6',
    certainty: 'disputed',
    sourceNote: '건물 유적은 발굴로 확인됨. 이곳이 사도행전 17장의 연설 장소였는지는 논쟁 중',
  },
  {
    id: 'hs-ath-unknown',
    titleKo: '알지 못하는 신의 제단',
    subtitleKo: '위치는 알려지지 않아 길가에 상징적으로 두었습니다',
    position: [ATHENS_LANDMARKS.unknownAltar[0], ATHENS_LANDMARKS.unknownAltar[1] + 4, ATHENS_LANDMARKS.unknownAltar[2]],
    cameraPosition: [ATHENS_LANDMARKS.unknownAltar[0] + 15, ATHENS_LANDMARKS.unknownAltar[1] + 7, ATHENS_LANDMARKS.unknownAltar[2] + 15],
    cameraTarget: [ATHENS_LANDMARKS.unknownAltar[0], ATHENS_LANDMARKS.unknownAltar[1] + 1.5, ATHENS_LANDMARKS.unknownAltar[2]],
    verseRef: '사도행전 17:23',
    verseText: '바울은 두루 다니다가 "알지 못하는 신에게"라고 새긴 제단을 보았다고 말합니다.',
    translation: 'SUMMARY',
    youthInsight: '고대 문헌(파우사니아스·필로스트라토스)은 "알지 못하는 신들"(복수형)의 제단이 아덴에 있었다고 전합니다. 바울은 그들이 아는 것에서 출발해 복음을 전했습니다.',
    accentColor: '#ffb066',
    certainty: 'disputed',
    sourceNote: '제단의 위치와 모양은 알 수 없음. 본문은 바울이 길을 다니다 보았다고만 전함',
  },
  {
    id: 'hs-ath-parthenon',
    titleKo: '파르테논 신전',
    subtitleKo: 'BC 5세기 아테나 여신 신전 · 도리스식 8×17 기둥',
    position: [ATHENS_LANDMARKS.acropolis[0] + 12, ATHENS_LANDMARKS.acropolis[1] + 20, ATHENS_LANDMARKS.acropolis[2] + 16],
    cameraPosition: ACRO_CAMERA,
    cameraTarget: ACRO_TARGET,
    verseRef: '사도행전 17:24-25',
    verseText: '하나님은 만민에게 생명과 호흡과 만물을 친히 주시는 이십니다.',
    translation: 'SUMMARY',
    youthInsight: '고대 세계 최고 건축물 앞에서 바울은 온 인류의 한 기원과 부활을 증언했습니다.',
    accentColor: '#e5b869',
    certainty: 'certain',
    sourceNote: 'AD 50년경 아크로폴리스(하드리아누스 도서관 · 헤로데스 음악당 제외)',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'ath-acro', labelKo: '아크로폴리스', position: [85, 104, 45] },
  { id: 'ath-areo', labelKo: '아레오바고', position: [-62, 66, -22] },
  { id: 'ath-agora', labelKo: '고전 아고라', position: [-100, 34, -176] },
];

export default function AthensSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [spotlight, setSpotlight] = useState(false);

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildAthensWorld>[1]) =>
      buildAthensWorld(quality, shared, spotlight),
    [spotlight],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'athens-spotlight',
        labelKo: spotlight ? '바울의 연설 강조 ON' : '바울의 연설 강조',
        active: spotlight,
        onToggle: () => {
          setSpotlight((prev) => {
            const next = !prev;
            onChangeAtmosphere(next ? 'sunset' : 'day');
            return next;
          });
        },
      },
    ],
    [spotlight, onChangeAtmosphere],
  );

  return (
    <SceneViewerShell
      titleKo="아덴 · 아레오바고"
      eraLabel="AD 50년경 · 2차 전도여행"
      disclaimerNote="고증 안내: AD 50년경에 서 있던 건물만 넣었습니다. 건물 크기는 실측에 가깝고 건물 사이 거리는 줄였습니다. 바울이 연설한 곳(바위 언덕 또는 왕의 주랑)과 '알지 못하는 신' 제단의 위치는 논쟁 중이며, 주택가 배치는 추정입니다."
      defaultViewpointId="ath-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={spotlight ? 'spot' : 'day'}
      eventToggles={eventToggles}
      cameraBoundsHalf={580}
      shadowConfig={{ sunDistance: 950, near: 280, far: 1650, extents: [180, 380, 740] }}
      minDistance={10}
      maxDistance={1400}
    />
  );
}
