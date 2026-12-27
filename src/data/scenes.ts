import type { BiblicalSceneConfig } from '../types/bibleMap';

/**
 * 1세기 성경 현장 3D 디오라마 씬 레지스트리.
 * - 좌표 기준: `scripts/colab/jerusalem_1c_meta.json` (Three.js Y-up, 1 unit = 1m, baseElev = 600m)
 * - 저작권 정책: 개역개정판(1998) 무단 본문 미포함 (검증된 개역한글(KRV) 또는 설교용 요약)
 */
export const BIBLICAL_SCENES: BiblicalSceneConfig[] = [
  {
    placeId: 'jerusalem',
    titleKo: '1세기 예루살렘 · 헤롯 성전',
    eraLabel: '신약 복음서 시대 (AD 30년경)',
    glbUrl: '/scenes/jerusalem_1c.glb',
    dracoPath: '/draco/',
    modelTriangles: 93818,
    modelSizeLabel: '1.07 MB',
    defaultViewpointId: 'olives',
    altarLightPosition: [29, 208, -18],
    viewpoints: [
      {
        id: 'olives',
        labelKo: '감람산 시선',
        subtitle: '기드론 골짜기 너머로 바라본 1세기 성전산',
        verseRef: '누가복음 19:41',
        verseText: '가까이 오사 성을 보시고 우시며 — 예수님이 감람산 능선에서 예루살렘 성전을 바라보시며 애통하신 시선입니다.',
        translation: 'SUMMARY',
        youthInsight:
          '해발 +800m 감람산에 서면 깊은 기드론 골짜기 너머 거대한 헤롯 성전이 한눈에 들어옵니다. 현대 아파트가 전혀 없는 1세기 그대로의 장엄한 풍경입니다.',
        cameraPosition: [740, 325, 35],
        cameraTarget: [-30, 212, -15],
        recommendedAtmosphere: 'sunset',
      },
      {
        id: 'temple',
        labelKo: '헤롯 성전',
        subtitle: '백색 석회암과 황금 정면, 솔로몬 행각과 번제단',
        verseRef: '요한복음 2:19-21',
        verseText: '예수께서 대답하여 가라사대 너희가 이 성전을 헐라 내가 사흘 동안에 일으키리라',
        translation: 'KRV',
        youthInsight:
          '높이 50m가 넘는 거대한 성전 본전은 건물 자체가 "하나님의 임재"를 외치는 랜드마크였습니다. 주님은 이 돌 건물보다 더 참된 성전이 바로 자신임을 선포하셨습니다.',
        cameraPosition: [335, 340, 145],
        cameraTarget: [-12, 222, -18],
        recommendedAtmosphere: 'day',
      },
      {
        id: 'golgotha',
        labelKo: '골고다 언덕',
        subtitle: '서쪽 성문 밖 바위 채석장 언덕과 세 십자가',
        verseRef: '히브리서 13:12',
        verseText: '그러므로 예수도 자기 피로써 백성을 거룩하게 하려고 성문 밖에서 고난을 받으셨느니라',
        translation: 'SUMMARY',
        youthInsight:
          '골고다는 화려한 성전 안이 아니라 성벽 바깥 버려진 바위 채석장 언덕이었습니다. 소외된 자리, 성문 밖에서 가장 큰 사랑이 완성되었습니다.',
        cameraPosition: [-695, 274, 65],
        cameraTarget: [-525, 224, -50],
        recommendedAtmosphere: 'sunset',
      },
      {
        id: 'siloam',
        labelKo: '실로암 못',
        subtitle: '다윗성 능선 끝자락의 계단식 정결례 못과 회랑',
        verseRef: '요한복음 9:7',
        verseText: '실로암 못에 가서 씻으라 하시니 이에 가서 씻고 밝은 눈으로 왔더라',
        translation: 'SUMMARY',
        youthInsight:
          '성전산(+820m)에서 다윗성 능선을 따라 가장 낮은 남쪽 끝(+616m)까지 내려와야 닿는 생명수의 못입니다. 순례자들이 성전으로 오르기 전 몸을 씻던 출발점이기도 합니다.',
        cameraPosition: [85, 76, 905],
        cameraTarget: [-40, 20, 810],
        recommendedAtmosphere: 'dawn',
      },
      {
        id: 'gethsemane',
        labelKo: '겟세마네',
        subtitle: '기드론 골짜기 동쪽 올리브 숲에서 올려다본 성벽',
        verseRef: '마태복음 26:36',
        verseText: '이에 예수께서 제자들과 함께 겟세마네라 하는 곳에 이르러 제자들에게 이르시되 내가 저기 가서 기도할 동안에 너희는 여기 앉아 있으라',
        translation: 'SUMMARY',
        youthInsight:
          '깊은 밤 올리브나무 아래에서 기도하시던 예수님 눈앞에 성전산 동쪽 거대한 석축 성벽과 횃불이 그대로 보였습니다.',
        cameraPosition: [445, 138, -195],
        cameraTarget: [35, 205, -25],
        recommendedAtmosphere: 'night',
      },
      {
        id: 'overview',
        labelKo: '전체 조감',
        subtitle: '360° 자유 탐색 · 헤롯 성전~골고다~실로암 한눈에 보기',
        verseRef: '시편 125:2',
        verseText: '산들이 예루살렘을 두름과 같이 여호와께서 그 백성을 지금부터 영원까지 두르시리로다',
        translation: 'KRV',
        youthInsight:
          '마우스로 360° 돌리고 WASD 키로 걸어 다니며 성전산·다윗성·실로암 못·골고다 언덕의 실제 위치 관계를 입체적으로 확인해 보세요.',
        cameraPosition: [680, 620, 920],
        cameraTarget: [-80, 170, 120],
        recommendedAtmosphere: 'day',
      },
    ],
    hotspots: [
      {
        id: 'hs-temple',
        titleKo: '헤롯 성전',
        subtitleKo: '성소 · 지성소 · 번제단',
        position: [-14.76, 268, -24.29],
        cameraPosition: [260, 315, 95],
        cameraTarget: [-14, 224, -22],
        verseRef: '요한복음 2:19-21',
        verseText: '예수께서 대답하여 가라사대 너희가 이 성전을 헐라 내가 사흘 동안에 일으키리라',
        translation: 'KRV',
        youthInsight:
          '백색 대리석과 황금 장식으로 빛나던 1세기 세계 최대 규모의 성전 단지였습니다. 제자들의 감탄을 넘어 주님은 십자가와 부활의 참 성전을 가리키셨습니다.',
        accentColor: '#fbbf24',
      },
      {
        id: 'hs-golgotha',
        titleKo: '골고다 언덕',
        subtitleKo: '서쪽 성문 밖 · 세 십자가',
        position: [-545, 256, -55],
        cameraPosition: [-685, 272, 58],
        cameraTarget: [-535, 224, -55],
        verseRef: '요한복음 19:17-18',
        verseText: '예수께서 자기의 십자가를 지시고 해골(히브리 말로 골고다)이라 하는 곳에 나가시니 저희가 거기서 예수를 십자가에 못 박을새',
        translation: 'SUMMARY',
        youthInsight:
          '성문 바깥 지나가던 사람들이 모두 볼 수 있는 채석장 바위 언덕이었습니다. 죄 없는 예수님이 가장 부끄러운 자리에서 우리 죄를 대신 지셨습니다.',
        accentColor: '#f87171',
      },
      {
        id: 'hs-siloam',
        titleKo: '실로암 못',
        subtitleKo: '기혼 샘물이 모이는 계단식 못',
        position: [-40, 38, 815],
        cameraPosition: [78, 72, 900],
        cameraTarget: [-40, 18, 815],
        verseRef: '요한복음 9:7',
        verseText: '날 때부터 맹인 된 사람이 "실로암(보냄을 받았다)" 못에 가서 씻으라는 말씀에 순종했을 때 눈이 열렸습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '2004년 실제 계단 유적이 발굴되어 성경 기록이 역사적 사실임을 생생히 보여 줍니다. 순종은 이해될 때가 아니라 말씀하실 때 한 걸음 내딛는 것입니다.',
        accentColor: '#38bdf8',
      },
      {
        id: 'hs-gethsemane',
        titleKo: '겟세마네',
        subtitleKo: '기름 짜는 틀 · 올리브 동산',
        position: [395, 132, -150],
        cameraPosition: [465, 148, -225],
        cameraTarget: [380, 114, -145],
        verseRef: '누가복음 22:42',
        verseText: '내 원대로 마옵시고 아버지의 원대로 되기를 원하나이다 기도하시며 가장 무거운 잔을 기쁨이 아닌 순종으로 받아들이셨습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '"겟세마네"는 올리브를 짓이겨 기름을 짜는 틀이라는 뜻입니다. 삶의 압박 속에서도 기도로 하나님의 뜻을 붙잡았던 현장입니다.',
        accentColor: '#34d399',
      },
      {
        id: 'hs-kidron',
        titleKo: '기드론 골짜기',
        subtitleKo: '성전산과 감람산 사이 깊은 협곡',
        position: [255, 114, 120],
        cameraPosition: [350, 185, 310],
        cameraTarget: [195, 125, 40],
        verseRef: '요한복음 18:1',
        verseText: '예수께서 마지막 만찬 뒤 제자들과 함께 기드론 시내 건너편 동산으로 들어가셨습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '이 깊은 골짜기를 건너야 겟세마네로 갈 수 있었습니다. 성전산 동쪽 벽이 협곡 위에 솟아 있어 실제 높이가 훨씬 압도적으로 느껴집니다.',
        accentColor: '#fb923c',
      },
      {
        id: 'hs-david',
        titleKo: '다윗성 능선',
        subtitleKo: '예루살렘의 발상지 · 남쪽 능선',
        position: [-15, 128, 480],
        cameraPosition: [295, 225, 620],
        cameraTarget: [-15, 110, 490],
        verseRef: '사무엘하 5:7',
        verseText: '다윗이 시온 산성을 빼앗아 다윗성이라 부르고, 좁은 능선 도시를 이스라엘의 심장으로 삼았습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '화려한 신도시가 아니라 좁고 가파른 능선 위 소박한 석조 마을이었습니다. 그 작은 능선에서 성전산으로, 다시 땅끝으로 하나님 나라가 확장되었습니다.',
        accentColor: '#d97706',
      },
      {
        id: 'hs-antonia',
        titleKo: '안토니아 요새',
        subtitleKo: '로마 수비대 · 성전산 북서 망대',
        position: [-115, 250, -245],
        cameraPosition: [-310, 325, -405],
        cameraTarget: [-115, 215, -245],
        verseRef: '사도행전 21:34-37',
        verseText: '소동 중에 로마 천부장이 바울을 영문(안토니아 요새) 계단으로 데려가자, 바울이 바로 그 위에서 담대히 간증을 시작했습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '로마 군인들이 유월절마다 성전 마당을 내려다보며 감시하던 4개의 망대 요새입니다. 억압의 상징이던 계단이 바울에게는 복음의 강단이 되었습니다.',
        accentColor: '#a78bfa',
      },
    ],
  },
];

export function getSceneByPlaceId(placeId: string | null | undefined): BiblicalSceneConfig | undefined {
  if (!placeId) return undefined;
  const normalized = placeId.trim().toLowerCase();
  if (!normalized) return undefined;
  return BIBLICAL_SCENES.find((scene) => scene.placeId === normalized);
}

export function has3DScene(placeId: string | null | undefined): boolean {
  return Boolean(getSceneByPlaceId(placeId));
}
