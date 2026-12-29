import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { JERICHO_LANDMARKS } from './jerichoMath';
import { buildJerichoWorld } from './jerichoWorld';

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'jer-overview',
    labelKo: '여리고 성 전경',
    subtitle: '상단 [온전한 성벽 ↔ 함락]으로 먼지 구름·붕괴를 연출하세요',
    verseRef: '여호수아 6:20',
    verseText: '백성이 크게 소리 지를 때에 성벽이 무너져 내렸고 백성이 각기 앞으로 나아가 성을 점령했습니다.',
    translation: 'SUMMARY',
    youthInsight: '아래쪽 석조 옹벽과 위쪽 진흙벽돌 성벽의 이중 구조였으며, 여리고 연대는 학계에서 BC 1400/13세기/케년 BC 1550년 설이 논쟁(disputed) 중입니다.',
    cameraPosition: [188, 128, 212],
    cameraTarget: [0, 26, 0],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'jer-rahab',
    labelKo: '라합의 집 · 붉은 줄',
    subtitle: '지붕의 삼대와 성벽이 무너져도 보존된 북쪽 구간',
    verseRef: '여호수아 2:18',
    verseText: '우리를 달아내린 창문에 이 붉은 줄을 매고 네 가족을 다 네 집에 모으라 약속했습니다.',
    translation: 'SUMMARY',
    youthInsight: '성벽이 함락된 뒤에도 붉은 줄이 매달린 라합의 집 구간만은 온전히 남아 구원의 표징이 됩니다.',
    cameraPosition: [-148, 62, -138],
    cameraTarget: [JERICHO_LANDMARKS.rahabHouse[0], 28, JERICHO_LANDMARKS.rahabHouse[2]],
  },
  {
    id: 'jer-oasis',
    labelKo: '오아시스 · 종려나무',
    subtitle: '사막 한가운데 종려나무 성읍을 살린 수원 (후대 엘리사의 샘)',
    verseRef: '열왕기하 2:21',
    verseText: '후대 엘리사가 물 근원에 나아가 소금을 던지며 이 물을 고쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '"엘리사의 샘"은 여호수아 시대 이후 열왕기하 2장에서 붙은 후대 명칭입니다.',
    cameraPosition: [255, 58, 92],
    cameraTarget: [JERICHO_LANDMARKS.spring[0], 6, JERICHO_LANDMARKS.spring[2]],
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-jer-rahab',
    titleKo: '라합의 집 · 붉은 줄',
    subtitleKo: '지붕의 삼대 · 구원받은 북쪽 성벽',
    position: [JERICHO_LANDMARKS.rahabHouse[0], 44, JERICHO_LANDMARKS.rahabHouse[2]],
    cameraPosition: [-148, 62, -138],
    cameraTarget: [JERICHO_LANDMARKS.rahabHouse[0], 28, JERICHO_LANDMARKS.rahabHouse[2]],
    verseRef: '여호수아 6:22',
    verseText: '여호수아가 정탐꾼들에게 맹세한 대로 라합과 그의 가족을 살려 데려오라 명했습니다.',
    translation: 'SUMMARY',
    youthInsight: '[함락 직후] 토글을 눌러도 라합의 집 구간이 무너지지 않고 서 있는 모습을 볼 수 있습니다.',
    accentColor: '#ef4444',
    certainty: 'disputed',
    sourceNote: '텔 에스술탄(Tell es-Sultan) 이중 성벽 모식 · 붕괴 연대 학계 논쟁(BC 1400 vs 13세기 vs 케년 BC 1550)',
  },
  {
    id: 'hs-jer-spring',
    titleKo: '여리고 샘 (후대 엘리사의 샘)',
    subtitleKo: '종려나무 오아시스 수원',
    position: [JERICHO_LANDMARKS.spring[0], 18, JERICHO_LANDMARKS.spring[2]],
    cameraPosition: [255, 58, 92],
    cameraTarget: [JERICHO_LANDMARKS.spring[0], 6, JERICHO_LANDMARKS.spring[2]],
    verseRef: '신명기 34:3',
    verseText: '종려나무의 성읍 여리고 골짜기 평지가 요단 서편에 펼쳐져 있었습니다.',
    translation: 'SUMMARY',
    youthInsight: '해저 -250m 사막지대지만 이 샘 덕분에 일 년 내내 푸른 오아시스와 종려나무가 자랍니다.',
    accentColor: '#38bdf8',
    certainty: 'certain',
    sourceNote: '아인 에스술탄 샘(후대 "엘리사의 샘" 명칭 병기)',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'jer-tell', labelKo: '텔 에스술탄 (여리고)', position: [0, 52, 0] },
  { id: 'jer-spr', labelKo: '샘 (후대 엘리사의 샘)', position: [135, 22, 18] },
  { id: 'jer-cliff', labelKo: '유다 광야 절벽', position: [-380, 128, 0] },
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
      disclaimerNote="고증 안내: 성벽 붕괴 연대는 BC 1400년설 · BC 13세기설 · 케년 BC 1550년설이 병존(disputed)합니다. '엘리사의 샘'은 후대 열왕기하 2장 명칭입니다."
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
