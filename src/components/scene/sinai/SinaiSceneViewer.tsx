import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { SINAI_LANDMARKS } from './sinaiMath';
import { buildSinaiWorld } from './sinaiWorld';

const L = SINAI_LANDMARKS;

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'sinai-overview',
    labelKo: '시내산 · 진영 전경',
    subtitle: '화강암 절벽 앞 평지에 펼쳐진 진영',
    verseRef: '출애굽기 19:1-2',
    verseText: '이스라엘 자손이 시내 광야에 이르러 그 산 앞에 장막을 쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '가운데 성막을 레위인이 둘러싸고, 그 바깥 동서남북에 세 지파씩 자리를 잡았습니다(민 2장). 하나님이 진영의 한가운데 계신다는 것을 배치로 보여 줍니다.',
    cameraPosition: [112, 66, -236],
    cameraTarget: [4, 42, 50],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'sinai-tabernacle',
    labelKo: '성막과 뜰',
    subtitle: '상단 [성막 덮개 투시]로 성소 기구를 확인해 보세요',
    verseRef: '출애굽기 25:8',
    verseText: '내가 그들 중에 거할 성소를 그들을 시켜 나를 위하여 짓되',
    translation: 'KRV',
    youthInsight: '동쪽 휘장 문으로 들어가 번제단과 물두멍을 지나면 성소(등잔대·떡상·분향단)와 지성소(언약궤)로 이어집니다.',
    cameraPosition: [30, 15, -33],
    cameraTarget: [-4, 6.5, -60],
  },
  {
    id: 'sinai-pillar',
    labelKo: '구름·불기둥',
    subtitle: '밤에도 온 진영이 볼 수 있었던 하나님의 임재',
    verseRef: '출애굽기 40:38',
    verseText: '낮에는 여호와의 구름이, 밤에는 불이 성막 위에 있어 모든 족속이 보았습니다.',
    translation: 'SUMMARY',
    youthInsight: '상단 [불기둥(밤)]을 켜 보세요. 진영 어디에서나 고개를 들면 보이는 불빛이었습니다.',
    cameraPosition: [84, 40, -176],
    cameraTarget: [-8, 38, -30],
    recommendedAtmosphere: 'night',
  },
  {
    id: 'sinai-foot',
    labelKo: '산기슭',
    subtitle: '상단 [산 위 강림]을 켜면 언약을 맺던 날이 펼쳐집니다',
    verseRef: '출애굽기 19:16-18',
    verseText: '셋째 날 아침 우레와 번개와 빽빽한 구름이 산 위에 있었고, 온 산이 연기로 덮이며 크게 진동했습니다.',
    translation: 'SUMMARY',
    youthInsight: '백성은 산기슭에 둔 경계 밖에 서서 기다렸습니다. 이날은 아직 성막이 만들어지기 전입니다.',
    cameraPosition: [52, 46, -150],
    cameraTarget: [22, 66, 200],
    recommendedAtmosphere: 'dawn',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-sinai-peak',
    titleKo: '시내산 정상',
    subtitleKo: '모세가 하나님의 부르심을 받아 오른 산',
    position: [L.peak[0], L.peak[1] + 14, L.peak[2]],
    cameraPosition: [70, 130, -60],
    cameraTarget: [L.peak[0], L.peak[1] - 60, L.peak[2]],
    verseRef: '출애굽기 19:20',
    verseText: '여호와께서 시내 산 곧 그 산 꼭대기에 강림하시고 모세를 부르셨습니다.',
    translation: 'SUMMARY',
    youthInsight: '시내 반도 남쪽의 제벨 무사(약 2,285m)와 그 북쪽 절벽을 본떴습니다. 늦어도 4세기부터 순례자들이 시내산으로 여겨 온 곳입니다.',
    accentColor: '#de9a70',
    certainty: 'disputed',
    sourceNote: '시내산의 위치는 확정되지 않아 시내 반도의 다른 산과 아라비아 북서부 등 여러 견해가 있음. 이 현장은 전승 위치를 따르고 거리와 높이는 줄였음',
  },
  {
    id: 'hs-sinai-ark',
    titleKo: '성막 · 언약궤',
    subtitleKo: '옮겨 다니는 하나님 임재의 중심',
    position: [-14, 15, -60],
    cameraPosition: [-4, 14, -43],
    cameraTarget: [-12, 7, -60],
    verseRef: '출애굽기 25:22',
    verseText: '거기서 내가 너와 만나고 속죄소 위에서 이스라엘을 위해 명할 모든 일을 이르리라.',
    translation: 'SUMMARY',
    youthInsight: '[성막 덮개 투시]를 누르면 남쪽 벽과 덮개가 열리고 등잔대·떡상·분향단·언약궤가 보입니다.',
    accentColor: '#e5b869',
    certainty: 'probable',
    sourceNote: '출 25~27, 30장의 치수(뜰 100×50규빗, 성막 30×10×10규빗)를 1규빗 48cm로 통일. 덮개를 평평하게 친 모양과 그룹의 생김새는 추정',
  },
  {
    id: 'hs-sinai-altar',
    titleKo: '번제단과 물두멍',
    subtitleKo: '뜰에 들어서면 가장 먼저 만나는 놋 제단',
    position: [13, 13, -60],
    cameraPosition: [22, 12, -48],
    cameraTarget: [10, 7, -60],
    verseRef: '출애굽기 27:1-2',
    verseText: '조각목으로 길이와 너비가 5규빗, 높이가 3규빗인 단을 만들고 네 모퉁이에 뿔을 내어 놋으로 쌌습니다.',
    translation: 'SUMMARY',
    youthInsight: '채로 꿰어 옮길 수 있게 속이 빈 제단이었습니다. 광야를 이동하는 백성에게 맞춘 설계입니다.',
    accentColor: '#c98a4a',
    certainty: 'probable',
    sourceNote: '치수와 재료는 본문을 따름. 계단을 금한 출 20:26에 따라 흙 경사로를 두었으나 위치는 추정. 물두멍은 본문에 치수가 없음',
  },
  {
    id: 'hs-sinai-camp',
    titleKo: '열두 지파의 진영',
    subtitleKo: '동 유다 · 남 르우벤 · 서 에브라임 · 북 단',
    position: [88, 20, -60],
    cameraPosition: [150, 34, -120],
    cameraTarget: [70, 8, -60],
    verseRef: '민수기 2:2',
    verseText: '이스라엘 자손은 각각 자기 진영의 기 곁에, 회막을 향해 사방으로 진을 쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '장막 수는 배치를 보여 주려고 크게 줄였습니다. 아침에 장막 문을 나서면 누구나 가운데 성막을 바라보게 됩니다.',
    accentColor: '#b79a6b',
    certainty: 'probable',
    sourceNote: '방향과 순서는 민 2~3장. 장막은 염소 털로 짠 유목민 장막을 본떴고, 본문에 없는 기의 색과 무늬는 정하지 않고 수수하게 표현',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'sin-mt', labelKo: '시내산 (제벨 무사 전승)', position: [L.peak[0], L.peak[1] + 34, L.peak[2]] },
  { id: 'sin-east', labelKo: '동쪽 유다 진영', position: [92, 20, -60] },
  { id: 'sin-south', labelKo: '남쪽 르우벤 진영', position: [0, 20, 12] },
  { id: 'sin-west', labelKo: '서쪽 에브라임 진영', position: [-92, 20, -60] },
  { id: 'sin-north', labelKo: '북쪽 단 진영', position: [0, 20, -132] },
];

export default function SinaiSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [cutawayRoof, setCutawayRoof] = useState(false);
  const [firePillar, setFirePillar] = useState(false);
  const [theophany, setTheophany] = useState(false);

  const worldKey = `${cutawayRoof ? 'open' : 'closed'}-${firePillar ? 'fire' : 'cloud'}-${theophany ? 'covenant' : 'camp'}`;

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildSinaiWorld>[1]) =>
      buildSinaiWorld(quality, shared, { cutawayRoof, firePillar, theophany }),
    [cutawayRoof, firePillar, theophany],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'sinai-cutaway',
        labelKo: cutawayRoof ? '성막 덮개 투시 ON' : '성막 덮개 투시',
        active: cutawayRoof,
        onToggle: () => {
          setTheophany(false);
          setCutawayRoof((v) => !v);
        },
      },
      {
        id: 'sinai-fire',
        labelKo: firePillar ? '불기둥 (밤)' : '구름기둥 (낮)',
        active: firePillar,
        onToggle: () => {
          setTheophany(false);
          setFirePillar(!firePillar);
          onChangeAtmosphere(firePillar ? 'day' : 'night');
        },
      },
      {
        id: 'sinai-theophany',
        labelKo: theophany ? '산 위 강림 ON' : '산 위 강림',
        active: theophany,
        onToggle: () => {
          setTheophany(!theophany);
          setFirePillar(false);
          onChangeAtmosphere(theophany ? 'day' : 'dawn');
        },
      },
    ],
    [cutawayRoof, firePillar, theophany, onChangeAtmosphere],
  );

  return (
    <SceneViewerShell
      titleKo="시내산 · 광야 성막"
      eraLabel="출애굽기 · 전승 위치"
      disclaimerNote="고증 안내: 시내산의 위치는 논쟁 중이며, 이 현장은 전승 위치(제벨 무사와 엘 라하 평원)를 본떠 줄여 만든 모형입니다. 성막의 치수와 지파의 배치는 본문(출 25~27, 30장, 민 2~3장)을 따랐고, 장막 수와 세부 모양은 추정입니다. [산 위 강림]은 성막이 생기기 전인 출애굽기 19~24장의 장면입니다."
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
