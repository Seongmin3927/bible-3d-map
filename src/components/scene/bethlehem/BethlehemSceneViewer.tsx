import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { BETHLEHEM_FRAMING, BETHLEHEM_LANDMARKS, BETHLEHEM_PINS } from './bethlehemMath';
import { buildBethlehemWorld } from './bethlehemWorld';

const { overview, manger, shepherds } = BETHLEHEM_FRAMING;

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'bth-overview',
    labelKo: '베들레헴 언덕 전경',
    subtitle: 'BC 6~4년경 유다 산지의 성벽 없는 석조 마을과 계단식 밭',
    verseRef: '미가 5:2',
    verseText: '베들레헴 에브라다야 너는 유다 족속 중에 작을찌라도 이스라엘을 다스릴 자가 네게서 내게로 나올 것이라',
    translation: 'KRV',
    youthInsight: '헤롯 사망(BC 4년) 이전의 살아 숨 쉬는 유다 산촌입니다. 4세기 탄생교회를 제외하고 당대 석조 가옥·골목·우물·감람숲과, 객실 딸린 집의 구유를 담았습니다.',
    cameraPosition: overview.camera,
    cameraTarget: overview.target,
    recommendedAtmosphere: 'day',
  },
  {
    id: 'bth-manger',
    labelKo: '객실 딸린 집의 구유',
    subtitle: '위층 객실 · 바위를 판 아래층 가축 칸 · 나무 구유',
    verseRef: '누가복음 2:7',
    verseText: '마리아는 첫아들을 낳아 천으로 감싸 구유에 눕혔습니다. 머물 객실에 자리가 없었기 때문입니다.',
    translation: 'SUMMARY',
    youthInsight: '누가복음에는 ‘구유’만 나오고 마구간이나 동굴은 나오지 않습니다. ‘여관’으로 번역된 말(카탈뤼마)은 누가복음 22:11에서 ‘객실’로 쓰였습니다. 그래서 객실이 찬 집의 아래층 가축 칸으로 재현했습니다.',
    cameraPosition: manger.camera,
    cameraTarget: manger.target,
  },
  {
    id: 'bth-shepherds',
    labelKo: '목자들의 들판',
    subtitle: '망대(믹달 에델)·양 우리·모닥불·양 떼',
    verseRef: '누가복음 2:10-11',
    verseText: '천사는 목자들에게 다윗의 고향 베들레헴에 구원자 곧 그리스도 주님이 태어나셨다고 알렸습니다.',
    translation: 'SUMMARY',
    youthInsight: '당대 가장 낮게 여겨지던 목자들에게 역사의 가장 큰 복음이 제일 먼저 선포되었습니다.',
    cameraPosition: shepherds.camera,
    cameraTarget: shepherds.target,
    recommendedAtmosphere: 'night',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-bth-manger',
    titleKo: '집에 딸린 가축 칸과 구유',
    subtitleKo: 'BC 6~4년경 · 위층 객실(카탈뤼마) · 소·나귀·등불',
    position: BETHLEHEM_PINS.manger,
    cameraPosition: manger.camera,
    cameraTarget: manger.target,
    verseRef: '누가복음 2:12',
    verseText: '천에 싸인 채 구유에 누워 있는 아기를 찾는 것이 하나님이 주신 표적이라고 전했습니다.',
    translation: 'SUMMARY',
    youthInsight: '당시 유대의 집은 가축을 아래층이나 집에 붙은 바위굴에 들였습니다. 상업 여관을 뜻할 때 누가는 다른 낱말(판도케이온, 10:34)을 씁니다. 동굴은 2세기 유스티누스가 전한 전승입니다.',
    accentColor: '#ffe08a',
    certainty: 'traditional',
    sourceNote: '본문: 구유·객실(눅 2:7, 22:11). 동굴: 2세기 전승(유스티누스, 야고보 원복음). 집 구조는 유대 산지 가옥에 근거한 추정이며 탄생교회는 제외',
  },
  {
    id: 'hs-bth-shep',
    titleKo: '목자들의 들판',
    subtitleKo: '돌 망대 · 양 우리 · 양 떼 · 모닥불',
    position: BETHLEHEM_PINS.shepherds,
    cameraPosition: shepherds.camera,
    cameraTarget: shepherds.target,
    verseRef: '누가복음 2:8-14',
    verseText: '하늘의 천군 천사가 높은 곳에서는 하나님께 영광이요, 땅에서는 주님의 은혜를 입은 이들에게 평화가 임하기를 노래했습니다.',
    translation: 'SUMMARY',
    youthInsight: '베들레헴 동쪽 경사면 아래 펼쳐진 들판에서 밤을 지키던 목자들이 천사의 찬송을 들었습니다.',
    accentColor: '#e5b869',
    certainty: 'traditional',
    sourceNote: '베이트 사후르(목자들의 들판) 전승 지형 모식 재현',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'bth-vil', labelKo: '베들레헴 마을', position: [BETHLEHEM_LANDMARKS.villageCenter[0] - 17, 104, 0] },
  { id: 'bth-fld', labelKo: '목자들의 들판', position: [155, 32, 35] },
];

export default function BethlehemSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [starNight, setStarNight] = useState(false);

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildBethlehemWorld>[1]) =>
      buildBethlehemWorld(quality, shared, starNight),
    [starNight],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'bethlehem-star',
        labelKo: starNight ? '성탄의 밤 별빛 ON' : '성탄의 밤 별빛',
        active: starNight,
        onToggle: () => {
          const next = !starNight;
          setStarNight(next);
          onChangeAtmosphere(next ? 'night' : 'day');
        },
      },
    ],
    [starNight, onChangeAtmosphere],
  );

  return (
    <SceneViewerShell
      titleKo="베들레헴 · 성탄의 언덕"
      eraLabel="BC 6~4년경 · 예수 탄생"
      disclaimerNote="고증 안내: 헤롯 대왕 사망(BC 4년) 이전인 BC 6~4년경 기준이며, 4세기 예수탄생교회는 제외했습니다. 구유는 성경 본문, 동굴은 2세기 전승이며, 객실 딸린 집의 가축 칸이라는 구조는 당시 가옥에 근거한 추정(traditional)입니다."
      defaultViewpointId="bth-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={starNight ? 'star' : 'day'}
      eventToggles={eventToggles}
      cameraBoundsHalf={580}
      shadowConfig={{ sunDistance: 950, near: 280, far: 1650, extents: [180, 380, 740] }}
      minDistance={10}
      maxDistance={1400}
    />
  );
}
