import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { ATHENS_LANDMARKS } from './athensMath';
import { buildAthensWorld } from './athensWorld';

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'ath-overview',
    labelKo: '아덴 전경',
    subtitle: 'AD 50년경 아크로폴리스 · 아레오바고 · 아고라 · 시가지',
    verseRef: '사도행전 17:16',
    verseText: '바울이 아덴에서 그들을 기다리다가 그 성에 우상이 가득한 것을 보고 마음에 격분했습니다.',
    translation: 'SUMMARY',
    youthInsight: 'AD 132년 하드리아누스 도서관, AD 161년 헤로데스 아티쿠스 음악당을 제외하고 8×17 도릭 파르테논과 76채 고전 시가지를 복원했습니다.',
    cameraPosition: [-215, 148, 255],
    cameraTarget: [10, 46, 38],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'ath-areopagus',
    labelKo: '아레오바고 설교',
    subtitle: '바위 언덕과 왕의 스토아(Stoa Basileios) 학설 병기',
    verseRef: '사도행전 17:23',
    verseText: '내가 두루 다니며 너희의 위하는 것들을 보다가 알지 못하는 신에게라고 새긴 단도 보았으니',
    translation: 'KRV',
    youthInsight: '파우사니아스·필로스트라토스 문헌에는 복수형 "알지 못하는 신들" 제단 기록이 전해집니다. 바울은 당대 문화의 언어를 다리로 삼아 복음을 변증했습니다.',
    cameraPosition: [-145, 86, 86],
    cameraTarget: [ATHENS_LANDMARKS.areopagus[0], ATHENS_LANDMARKS.areopagus[1] + 6, ATHENS_LANDMARKS.areopagus[2]],
  },
  {
    id: 'ath-acropolis',
    labelKo: '파르테논 · 아크로폴리스',
    subtitle: '인간의 손으로 지은 신전과 대비되는 창조주 하나님',
    verseRef: '사도행전 17:24',
    verseText: '우주와 그 가운데 있는 만물을 지으신 하나님은 손으로 지은 전에 계시지 않습니다.',
    translation: 'SUMMARY',
    youthInsight: '아크로폴리스의 찬란한 파르테논 신전을 바라보며 바울은 하나님이 건물 안에 갇히지 않으심을 선포했습니다.',
    cameraPosition: [-45, 152, 85],
    cameraTarget: [ATHENS_LANDMARKS.acropolis[0], ATHENS_LANDMARKS.acropolis[1] + 12, ATHENS_LANDMARKS.acropolis[2]],
    recommendedAtmosphere: 'sunset',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-ath-areopagus',
    titleKo: '아레오바고 · 무명신 제단',
    subtitleKo: '바위 언덕설 vs 왕의 스토아 회의설 병기',
    position: [ATHENS_LANDMARKS.areopagus[0], ATHENS_LANDMARKS.areopagus[1] + 16, ATHENS_LANDMARKS.areopagus[2]],
    cameraPosition: [-145, 86, 86],
    cameraTarget: [ATHENS_LANDMARKS.areopagus[0], ATHENS_LANDMARKS.areopagus[1] + 6, ATHENS_LANDMARKS.areopagus[2]],
    verseRef: '사도행전 17:22-31',
    verseText: '그런즉 너희가 알지 못하고 위하는 그것을 내가 너희에게 알게 하리라.',
    translation: 'SUMMARY',
    youthInsight: '고대 문헌(파우사니아스·필로스트라토스)은 "알지 못하는 신들"(복수형)의 제단을 언급합니다.',
    accentColor: '#ffe08a',
    certainty: 'probable',
    sourceNote: '아레오바고 바위 언덕 및 아고라 왕의 스토아(Stoa Basileios) 학설 병기',
  },
  {
    id: 'hs-ath-parthenon',
    titleKo: '파르테논 신전',
    subtitleKo: 'BC 5세기 아테나 여신 신전',
    position: [ATHENS_LANDMARKS.acropolis[0] + 12, ATHENS_LANDMARKS.acropolis[1] + 28, ATHENS_LANDMARKS.acropolis[2] + 8],
    cameraPosition: [-45, 152, 85],
    cameraTarget: [ATHENS_LANDMARKS.acropolis[0], ATHENS_LANDMARKS.acropolis[1] + 12, ATHENS_LANDMARKS.acropolis[2]],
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
  { id: 'ath-acro', labelKo: '아크로폴리스', position: [85, 138, -45] },
  { id: 'ath-areo', labelKo: '아레오바고', position: [-56, 72, 12] },
  { id: 'ath-agora', labelKo: '고전 아고라', position: [-95, 28, 165] },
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
        labelKo: spotlight ? '아레오바고 변증 조명 ON' : '아레오바고 변증 조명',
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
      disclaimerNote="고증 안내: AD 50년경 기준(하드리아누스 도서관·헤로데스 아티쿠스 음악당 제외). 아레오바고 회의 위치(바위 언덕 vs 왕의 스토아) 및 '알지 못하는 신들' 문헌 주석을 병기했습니다."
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
