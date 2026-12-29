import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { SINAI_LANDMARKS } from './sinaiMath';
import { buildSinaiWorld } from './sinaiWorld';

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'sinai-overview',
    labelKo: '시내산 · 진영 전경',
    subtitle: '붉은 화강암 산봉우리 아래 펼쳐진 12지파 진영',
    verseRef: '출애굽기 19:1-2',
    verseText: '이스라엘 자손이 시내 광야에 이르러 그 산 앞에 장막을 쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '약 700m 솟은 붉은 화강암 산봉우리 아래 거대한 광야 평원(전승상 엘 라하)에 12지파가 질서 있게 진을 쳤습니다.',
    cameraPosition: [185, 118, 365],
    cameraTarget: [0, 38, 12],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'sinai-tabernacle',
    labelKo: '성막 안뜰 · 지성소',
    subtitle: '상단 [성막 덮개 투시]로 성소 기구를 확인해 보세요',
    verseRef: '출애굽기 25:8',
    verseText: '내가 그들 중에 거할 성소를 그들을 시켜 나를 위하여 짓되',
    translation: 'KRV',
    youthInsight: '청색·자색·홍색 동쪽 문을 지나 번제단·물두멍, 그리고 성소(등잔대·떡상·분향단)와 지성소(언약궤)로 이어집니다.',
    cameraPosition: [12, 26, 152],
    cameraTarget: [-5, 9, 120],
  },
  {
    id: 'sinai-pillar',
    labelKo: '구름·불기둥',
    subtitle: '밤에도 온 진영을 밝히는 하나님의 임재',
    verseRef: '출애굽기 40:38',
    verseText: '낮에는 여호와의 구름이, 밤에는 불이 성막 위에 있어 모든 족속이 보았습니다.',
    translation: 'SUMMARY',
    youthInsight: '상단 [불기둥(밤)] 토글과 밤 분위기를 켜면 12지파 진영과 붉은 절벽을 비추는 불빛이 연출됩니다.',
    cameraPosition: [86, 52, 215],
    cameraTarget: [-12, 34, 120],
    recommendedAtmosphere: 'night',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-sinai-peak',
    titleKo: '시내산 정상',
    subtitleKo: '율법이 선포된 붉은 화강암 산봉우리',
    position: [SINAI_LANDMARKS.peak[0], SINAI_LANDMARKS.peak[1] + 22, SINAI_LANDMARKS.peak[2]],
    cameraPosition: [165, 290, 20],
    cameraTarget: [0, 180, -320],
    verseRef: '출애굽기 19:20',
    verseText: '여호와께서 시내 산 곧 그 산 꼭대기에 강림하시고 모세를 부르셨습니다.',
    translation: 'SUMMARY',
    youthInsight: '전승상 제벨 무사(2,285m) 붉은 화강암 능선을 모티프로 제작했습니다.',
    accentColor: '#de9a70',
    certainty: 'traditional',
    sourceNote: '제벨 무사(Jebel Musa) 및 엘 라하 평원 전승 위치 기준',
  },
  {
    id: 'hs-sinai-ark',
    titleKo: '성막 · 언약궤',
    subtitleKo: '이동하는 하나님 임재의 중심',
    position: [-14, 14, 120],
    cameraPosition: [6, 22, 142],
    cameraTarget: [-12, 8, 120],
    verseRef: '출애굽기 25:22',
    verseText: '거기서 내가 너와 만나고 속죄소 위에서 이스라엘을 위해 명할 모든 일을 이르리라.',
    translation: 'SUMMARY',
    youthInsight: '[성막 덮개 투시] 버튼을 누르면 덮개가 열리며 등잔대·떡상·분향단·언약궤를 한눈에 볼 수 있습니다.',
    accentColor: '#e5b869',
    certainty: 'probable',
    sourceNote: '출 25~27, 40장 규격(100×50규빗 안뜰, 30×10×10규빗 성막) 모식 복원',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'sin-mt', labelKo: '시내산 (제벨 무사 전승)', position: [0, 240, -310] },
  { id: 'sin-east', labelKo: '동편 유다 진영', position: [96, 22, 120] },
  { id: 'sin-south', labelKo: '남편 르우벤 진영', position: [0, 22, 198] },
  { id: 'sin-west', labelKo: '서편 에브라임 진영', position: [-96, 22, 120] },
  { id: 'sin-north', labelKo: '북편 단 진영', position: [0, 22, 42] },
];

export default function SinaiSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [cutawayRoof, setCutawayRoof] = useState(false);
  const [firePillar, setFirePillar] = useState(false);

  const worldKey = `${cutawayRoof ? 'open' : 'closed'}-${firePillar ? 'fire' : 'cloud'}`;

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildSinaiWorld>[1]) =>
      buildSinaiWorld(quality, shared, { cutawayRoof, firePillar }),
    [cutawayRoof, firePillar],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'sinai-cutaway',
        labelKo: cutawayRoof ? '성막 덮개 투시 ON' : '성막 덮개 투시',
        active: cutawayRoof,
        onToggle: () => setCutawayRoof((v) => !v),
      },
      {
        id: 'sinai-fire',
        labelKo: firePillar ? '불기둥 (밤)' : '구름기둥 (낮)',
        active: firePillar,
        onToggle: () => {
          setFirePillar((prev) => {
            const next = !prev;
            onChangeAtmosphere(next ? 'night' : 'day');
            return next;
          });
        },
      },
    ],
    [cutawayRoof, firePillar, onChangeAtmosphere],
  );

  return (
    <SceneViewerShell
      titleKo="시내산 · 광야 성막"
      eraLabel="출애굽기 · 전승 위치"
      disclaimerNote="고증 안내: 전승 위치(제벨 무사 · 엘 라하 평원) 기준의 모식 재현입니다. 성막 안뜰(100×50규빗)과 12지파 진영(민 2장) 배치를 반영했습니다."
      defaultViewpointId="sinai-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={worldKey}
      eventToggles={eventToggles}
      cameraBoundsHalf={650}
      shadowConfig={{ sunDistance: 1050, near: 320, far: 1850, extents: [200, 420, 820] }}
      minDistance={8}
      maxDistance={1500}
    />
  );
}
