import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { JERICHO_LANDMARKS } from './jerichoMath';
import { buildJerichoWorld } from './jerichoWorld';

const L = JERICHO_LANDMARKS;

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'jer-overview',
    labelKo: '여리고 성 전경',
    subtitle: '텔 에스술탄 · 석축과 두 줄의 흙벽돌 성벽, 그 사이 비탈',
    verseRef: '여호수아 6:20',
    verseText: '백성이 크게 외치자 성벽이 무너졌고, 저마다 곧장 성으로 올라가 점령했습니다.',
    translation: 'SUMMARY',
    youthInsight: '맨 아래 돌 축대 위에 흙벽돌 성벽, 회칠한 비탈, 꼭대기에 또 하나의 성벽이 있었습니다. 이 성벽이 여호수아 때 서 있었는지는 학계의 논쟁거리입니다.',
    cameraPosition: [206, 98, 186],
    cameraTarget: [12, 12, 4],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'jer-march',
    labelKo: '언약궤 행진',
    subtitle: '무장한 사람들 · 제사장 일곱 · 언약궤 · 뒤따르는 무리',
    verseRef: '여호수아 6:8-9',
    verseText: '제사장 일곱이 양각 나팔을 불며 나아가고, 언약궤와 뒤를 지키는 사람들이 그 뒤를 따랐습니다.',
    translation: 'SUMMARY',
    youthInsight: '언약궤는 옮길 때 푸른 보자기로 덮었습니다(민수기 4장). 성벽 위 사람들에게는 침묵 속 나팔 소리만 들렸을 것입니다.',
    cameraPosition: [122, 15, -92],
    cameraTarget: [93, 7, -24],
  },
  {
    id: 'jer-rahab',
    labelKo: '라합의 집 · 붉은 줄',
    subtitle: '성벽과 한 몸인 집 · 바깥으로 난 창과 지붕의 삼대',
    verseRef: '여호수아 2:15',
    verseText: '라합의 집은 성벽 위에 있었기에, 정탐꾼들을 창문에서 줄로 달아 내려보냈습니다.',
    translation: 'SUMMARY',
    youthInsight: '북쪽 비탈에서는 두 성벽 사이에 지은 집터가 나왔습니다. 그래서 라합의 집을 이곳에 두었지만, 실제 자리는 알 수 없습니다.',
    cameraPosition: [-58, 19, -200],
    cameraTarget: [L.rahabHouse[0] + 1, 12, L.rahabHouse[2]],
  },
  {
    id: 'jer-oasis',
    labelKo: '샘과 종려나무',
    subtitle: '언덕 동쪽 기슭의 샘 · 물길을 따라 자란 푸른 들',
    verseRef: '신명기 34:3',
    verseText: '모세는 느보산에서 종려나무의 성읍 여리고 골짜기를 바라보았습니다.',
    translation: 'SUMMARY',
    youthInsight: '이 샘이 여리고를 살렸습니다. "엘리사의 샘"은 수백 년 뒤 열왕기하 2장의 사건에서 온 이름입니다.',
    cameraPosition: [204, 36, 94],
    cameraTarget: [L.spring[0] + 4, 4, L.spring[2] - 6],
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-jer-rahab',
    titleKo: '라합의 집 (위치 추정)',
    subtitleKo: '무너지지 않고 남은 북쪽 성벽',
    position: [L.rahabHouse[0], 23, L.rahabHouse[2]],
    cameraPosition: [-50, 15, -186],
    cameraTarget: [L.rahabHouse[0] + 1, 12, L.rahabHouse[2]],
    verseRef: '여호수아 6:22-23',
    verseText: '여호수아는 맹세한 대로 라합과 그의 온 가족을 데리고 나오게 했습니다.',
    translation: 'SUMMARY',
    youthInsight: '함락 장면에서도 이 구간은 서 있습니다. 1907~09년 발굴에서 북쪽 성벽 일부가 남아 있었다는 보고를 참고한 배치입니다.',
    accentColor: '#ef4444',
    certainty: 'disputed',
    sourceNote: '북쪽 비탈의 집터는 발굴 근거, 라합과의 연결과 연대는 논쟁.',
  },
  {
    id: 'hs-jer-walls',
    titleKo: '두 겹 성벽과 비탈',
    subtitleKo: '돌 축대 · 흙벽돌 · 회칠한 둑',
    position: [72, 30, 62],
    cameraPosition: [150, 30, 96],
    cameraTarget: [66, 15, 50],
    verseRef: '여호수아 6:1',
    verseText: '여리고는 이스라엘 사람들 때문에 성문을 굳게 닫아걸고 드나드는 이가 없었습니다.',
    translation: 'SUMMARY',
    youthInsight: '함락 장면의 벽돌 더미는 축대 앞에서 나온 붉은 벽돌층을 참고했습니다. 이 더미가 언제, 왜 생겼는지는 의견이 갈립니다.',
    accentColor: '#f59e0b',
    certainty: 'disputed',
    sourceNote: '중기 청동기 방어 시설은 발굴 근거. 파괴 연대는 BC 1550년경(케년)과 BC 1400년경(우드)으로 갈리고, 정복을 BC 13세기로 보는 견해에서는 당시 성벽 흔적이 뚜렷하지 않습니다.',
  },
  {
    id: 'hs-jer-gate',
    titleKo: '성문 (위치 미상)',
    subtitleKo: '빗장을 지른 문',
    position: [L.gate[0], 24, L.gate[2]],
    cameraPosition: [26, 26, 222],
    cameraTarget: [L.gate[0], 12, L.gate[2] - 6],
    verseRef: '여호수아 2:5-7',
    verseText: '정탐꾼을 뒤쫓는 사람들이 나가자 성문은 곧 닫혔습니다.',
    translation: 'SUMMARY',
    youthInsight: '이 시대의 성문은 아직 확인되지 않았습니다. 비탈이 완만한 남쪽에 두었습니다.',
    accentColor: '#a78bfa',
    certainty: 'disputed',
    sourceNote: '성문의 자리와 모습은 같은 시대 다른 성읍을 참고한 추정.',
  },
  {
    id: 'hs-jer-spring',
    titleKo: '여리고 샘 (후대 엘리사의 샘)',
    subtitleKo: '아인 에스술탄',
    position: [L.spring[0], 12, L.spring[2]],
    cameraPosition: [162, 20, 58],
    cameraTarget: [L.spring[0], 4, L.spring[2]],
    verseRef: '여호수아 5:10-11',
    verseText: '이스라엘은 여리고 평지에서 유월절을 지키고 그 땅의 소산을 먹었습니다.',
    translation: 'SUMMARY',
    youthInsight: '유월절 무렵은 보리를 거두는 때라 들판을 누렇게 표현했습니다.',
    accentColor: '#38bdf8',
    certainty: 'certain',
    sourceNote: '샘의 위치는 확실. 못의 모양과 물길은 추정.',
  },
  {
    id: 'hs-jer-camp',
    titleKo: '길갈 진영 (거리 압축)',
    subtitleKo: '여리고 동쪽 이스라엘의 진',
    position: [L.camp[0], 18, L.camp[2]],
    cameraPosition: [L.camp[0] - 92, 38, L.camp[2] + 76],
    cameraTarget: [L.camp[0], 3, L.camp[2]],
    verseRef: '여호수아 4:19',
    verseText: '백성은 요단에서 올라와 여리고 동쪽 길갈에 진을 쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '길갈의 정확한 자리는 모릅니다. 함께 볼 수 있도록 훨씬 가깝게 두었고, 천막도 일부만 세웠습니다.',
    accentColor: '#34d399',
    certainty: 'disputed',
    sourceNote: '길갈의 위치는 미확정.',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'jer-tell', labelKo: '텔 에스술탄 (여리고)', position: [0, 44, 0] },
  { id: 'jer-spr', labelKo: '샘 (후대 엘리사의 샘)', position: [120, 14, 18] },
  { id: 'jer-cliff', labelKo: '유다 광야 절벽', position: [-420, 150, 0] },
  { id: 'jer-camp', labelKo: '길갈 방면 진영 (거리 압축)', position: [405, 20, -95] },
];

export default function JerichoSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [collapseSeq, setCollapseSeq] = useState(0);
  const collapsed = collapseSeq > 0;

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildJerichoWorld>[1]) =>
      buildJerichoWorld(quality, shared, collapsed, collapseSeq),
    [collapsed, collapseSeq],
  );

  const eventToggles = useMemo(
    () =>
      collapsed
        ? [
            {
              id: 'jericho-replay',
              labelKo: '함락 다시 재생',
              active: true,
              isAction: true,
              onToggle: () => setCollapseSeq((n) => n + 1),
            },
            {
              id: 'jericho-restore',
              labelKo: '성벽 복원',
              active: false,
              onToggle: () => setCollapseSeq(0),
            },
          ]
        : [
            {
              id: 'jericho-collapse',
              labelKo: '성벽 함락 연출',
              active: false,
              onToggle: () => setCollapseSeq(1),
            },
          ],
    [collapsed],
  );

  return (
    <SceneViewerShell
      titleKo="여리고 성 · 텔 에스술탄"
      eraLabel="여호수아 6장 · 연대 논쟁(disputed)"
      disclaimerNote="고증 안내: 발굴된 청동기 방어 시설의 단면을 따랐지만, 그것이 여호수아 시대의 성벽인지는 논쟁 중입니다(파괴 연대 BC 1550년경설·BC 1400년경설, 정복 BC 13세기설). 라합의 집·성문·길갈의 위치는 추정이며 진영까지의 거리는 줄였습니다. '엘리사의 샘'은 후대 이름입니다."
      defaultViewpointId="jer-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={`jericho-${collapseSeq}`}
      eventToggles={eventToggles}
      cameraBoundsHalf={580}
      shadowConfig={{ sunDistance: 950, near: 280, far: 1650, extents: [180, 380, 740] }}
      minDistance={10}
      maxDistance={1400}
    />
  );
}
