import { useCallback, useMemo, useRef, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { EPHESUS_LANDMARKS } from './ephesusMath';
import { buildEphesusWorld } from './ephesusWorld';

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'eph-overview',
    labelKo: '에베소 전경',
    subtitle: 'AD 55년경 항구 도시 · 대극장과 항구로 향하는 대로',
    verseRef: '사도행전 19:29',
    verseText: '온 시내가 요란하여 바울과 함께 다니는 마게도냐 사람 가이오와 아리스다고를 붙들어 일제히 연극장으로 달려 들어갔습니다.',
    translation: 'SUMMARY',
    youthInsight: 'AD 117년 세워진 켈수스 도서관 등 후대 로마 유적을 철저히 제외하고 바울이 머문 AD 55년경의 에베소를 복원했습니다.',
    cameraPosition: [-310, 148, 255],
    cameraTarget: [15, 22, -25],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'eph-theater',
    labelKo: '대극장 소동',
    subtitle: '피온산 서쪽 경사면의 반원형 대극장 (후대 2만5천 석 확장)',
    verseRef: '사도행전 19:34',
    verseText: '그들이 유대인인 줄 알고 다 한 소리로 외쳐 두 시간 동안 크다 에베소 사람의 아데미여 하였습니다.',
    translation: 'SUMMARY',
    youthInsight: '복음이 은장색들의 우상 장사를 흔들자 상업 도시 전체가 대극장으로 몰려들었습니다.',
    cameraPosition: [-88, 72, 62],
    cameraTarget: [EPHESUS_LANDMARKS.theater[0] + 12, 24, EPHESUS_LANDMARKS.theater[2]],
  },
  {
    id: 'eph-harbor',
    labelKo: '항구로 향하는 대로',
    subtitle: '에게해 무역선들이 오가던 1세기 항구와 대로',
    verseRef: '사도행전 19:10',
    verseText: '두 해 동안 이같이 하니 아시아에 사는 자는 유대인이나 헬라인이나 다 주의 말씀을 들었습니다.',
    translation: 'SUMMARY',
    youthInsight: 'AD 400년 아르카디우스 황제가 재건한 "아르카디아 거리"가 아니라, 1세기 당대의 "항구로 향하는 대로"로 표기했습니다.',
    cameraPosition: [-250, 48, 92],
    cameraTarget: [-85, 8, 0],
  },
  {
    id: 'eph-artemis',
    labelKo: '아데미 신전',
    subtitle: '고대 7대 불가사의 (실제 거리 2.1km 압축 배치)',
    verseRef: '사도행전 19:27',
    verseText: '큰 여신 아데미의 신전도 무시당하게 되고 온 아시아가 위하는 그의 위엄도 떨어질까 두려워했습니다.',
    translation: 'SUMMARY',
    youthInsight: '실제 아데미 신전은 대극장 북동쪽 약 2.1km 거리에 있지만, 한눈에 맥락을 보도록 거리를 압축 배치했습니다.',
    cameraPosition: [28, 72, -235],
    cameraTarget: [EPHESUS_LANDMARKS.artemis[0], 24, EPHESUS_LANDMARKS.artemis[2]],
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-eph-theater',
    titleKo: '에베소 대극장',
    subtitleKo: '행 19장 두 시간의 함성이 울려 퍼진 곳',
    position: [EPHESUS_LANDMARKS.theater[0], 42, 0],
    cameraPosition: [-95, 62, 54],
    cameraTarget: [EPHESUS_LANDMARKS.theater[0], 26, 0],
    verseRef: '사도행전 19:29-34',
    verseText: '온 성읍의 군중이 에베소 대극장을 가득 메워 아데미를 외쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '바울 시대 이후 로마 확장 공사를 거쳐 약 25,000석 규모로 커졌습니다.',
    accentColor: '#fb923c',
    certainty: 'certain',
    sourceNote: '에베소 피온산 대극장 유적 기준(AD 55 초기 규모 주석)',
  },
  {
    id: 'hs-eph-tyrannus',
    titleKo: '두란노 서원 (추정)',
    subtitleKo: '매일 다섯 시간씩 말씀을 강론한 자리',
    position: [EPHESUS_LANDMARKS.tyrannus[0], 18, EPHESUS_LANDMARKS.tyrannus[2]],
    cameraPosition: [-45, 34, 175],
    cameraTarget: [EPHESUS_LANDMARKS.tyrannus[0], 10, EPHESUS_LANDMARKS.tyrannus[2]],
    verseRef: '사도행전 19:9',
    verseText: '바울이 제자들을 따로 세우고 두란노 서원에서 날마다 강론했습니다.',
    translation: 'SUMMARY',
    youthInsight: '아고라 옆 강의실이었을 것으로 추정되지만, 정확한 건물 터는 확정되지 않았습니다.',
    accentColor: '#e5b869',
    certainty: 'disputed',
    sourceNote: '두란노 서원 아고라 인접 추정(정확한 위치 미확정)',
  },
  {
    id: 'hs-eph-artemis',
    titleKo: '아데미 신전',
    subtitleKo: '2.1km 실제 거리 압축 · 헬레니즘 거대 신전',
    position: [EPHESUS_LANDMARKS.artemis[0], 34, EPHESUS_LANDMARKS.artemis[2]],
    cameraPosition: [28, 72, -235],
    cameraTarget: [EPHESUS_LANDMARKS.artemis[0], 24, EPHESUS_LANDMARKS.artemis[2]],
    verseRef: '사도행전 19:35',
    verseText: '서기장이 에베소 시가 큰 아데미의 신전지기인 것을 누가 알지 못하겠느냐며 군중을 진정시켰습니다.',
    translation: 'SUMMARY',
    youthInsight: '아테네 파르테논보다 거대했던 아르테미시온은 소아시아 종교·경제의 중심지였습니다.',
    accentColor: '#f59e0b',
    certainty: 'certain',
    sourceNote: '아르테미시온 유적(시청각 이해를 위해 2.1km 거리를 압축 배치)',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'eph-pion', labelKo: '피온산', position: [275, 138, 10] },
  { id: 'eph-sea', labelKo: '에게해 고대 항구', position: [-305, 10, -10] },
  { id: 'eph-street', labelKo: '항구로 향하는 대로', position: [-75, 16, 0] },
  { id: 'eph-artemis-lbl', labelKo: '아데미 신전 (거리 압축)', position: [130, 42, -390] },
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
        labelKo: riotFocus ? '대극장 소동 포커스 ON' : '대극장 소동 포커스',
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
      disclaimerNote="고증 안내: AD 55년경 기준. AD 117년 켈수스 도서관·도미티아누스 신전·항구 목욕탕을 제외했고, '항구로 향하는 대로'로 표기했습니다(아데미 신전 2.1km 거리 압축)."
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
