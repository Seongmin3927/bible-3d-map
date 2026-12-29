import { JERUSALEM_LANDMARKS } from '../components/scene/jerusalemMath';
import type { BiblicalSceneConfig } from '../types/bibleMap';

const L = JERUSALEM_LANDMARKS;

/**
 * 1세기 성경 현장 순수 코드(Three.js + 커스텀 GLSL + 절차적 건축) 디오라마 레지스트리.
 * - 좌표 기준: `jerusalemHeightfield.ts` (`getTerrainHeight` 실시간 일치, 1 unit = 1m)
 * - 저작권 정책: 개역개정판(1998) 무단 본문 미포함 (검증된 개역한글(KRV) 또는 설교용 요약)
 */
export const BIBLICAL_SCENES: BiblicalSceneConfig[] = [
  {
    placeId: 'jerusalem',
    titleKo: '1세기 예루살렘 · 헤롯 성전',
    eraLabel: 'AD 30년경 · 신약 복음서 시대',
    glbUrl: '',
    dracoPath: '',
    modelTriangles: 0, // populated live from buildJerusalemWorld().stats
    modelSizeLabel: '순수 코드 실시간 생성',
    defaultViewpointId: 'olives',
    altarLightPosition: L.altarLight,
    viewpoints: [
      {
        id: 'olives',
        labelKo: '감람산 시선',
        subtitle: '기드론 골짜기 너머로 바라본 1세기 헤롯 성전',
        verseRef: '누가복음 19:41',
        verseText:
          '가까이 오사 성을 보시고 우시며 — 예수님이 감람산 능선에서 예루살렘 성전을 바라보시며 애통하신 시선입니다.',
        translation: 'SUMMARY',
        youthInsight:
          '해발 +800m 감람산에 서면 깊은 기드론 골짜기 너머 거대한 헤롯 성전산이 한눈에 들어옵니다. 현대 건물 하나 없는 1세기 그대로의 장엄한 풍경입니다.',
        cameraPosition: [740, L.templeTopY + 128, 70],
        cameraTarget: [L.temple[0] - 20, L.temple[1] - 10, L.temple[2]],
        recommendedAtmosphere: 'sunset',
      },
      {
        id: 'temple',
        labelKo: '헤롯 성전',
        subtitle: '12계단 · 바벨론 휘장 · 여인의 뜰 · 번제단',
        verseRef: '요한복음 2:19-21',
        verseText:
          '예수께서 대답하여 가라사대 너희가 이 성전을 헐라 내가 사흘 동안에 일으키리라',
        translation: 'KRV',
        youthInsight:
          '코린트식 홈 기둥과 황금 포도나무 부조로 빛나던 성전 본전은 건물 자체가 "하나님의 임재"를 선포하던 랜드마크였습니다. 주님은 그 참된 성전이 바로 자신임을 선언하셨습니다.',
        cameraPosition: [215, L.courtY + 92, 95],
        cameraTarget: [L.temple[0] + 10, L.temple[1] - 6, L.temple[2]],
        recommendedAtmosphere: 'day',
      },
      {
        id: 'golgotha',
        labelKo: '골고다 언덕',
        subtitle: '서쪽 성문 밖 석회암 채석장 절벽 · 세 십자가 · 돌무덤',
        verseRef: '히브리서 13:12',
        verseText:
          '예수님은 자신의 피로 백성을 거룩하게 하시려 성문 바깥에서 고난을 받으셨습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '골고다는 화려한 성전 안이 아니라 성벽 바깥 버려진 채석장 바위 절벽이었습니다. 소외된 자리, 성문 밖에서 가장 큰 사랑이 완성되었습니다.',
        cameraPosition: [L.golgotha[0] - 96, L.golgothaCrestY + 38, L.golgotha[2] + 108],
        cameraTarget: [L.golgotha[0] - 8, L.golgothaCrestY + 12, L.golgotha[2] + 12],
        recommendedAtmosphere: 'sunset',
      },
      {
        id: 'siloam',
        labelKo: '실로암 못',
        subtitle: '사다리꼴 계단·참 · 기혼 샘 유입구 · 순례의 길',
        verseRef: '요한복음 9:7',
        verseText:
          '실로암 못에 가서 씻으라 하시니 이에 가서 씻고 밝은 눈으로 왔더라',
        translation: 'SUMMARY',
        youthInsight:
          '성전산에서 다윗성 순례 계단길을 따라 가장 낮은 남쪽 끝까지 내려와야 닿는 생명수의 못입니다. 가까이 확대하면 수면 위 반사와 바닥 물빛 일렁임이 살아 움직입니다.',
        cameraPosition: [L.siloam[0] + 82, L.siloamWaterY + 34, L.siloam[2] + 74],
        cameraTarget: [L.siloam[0] - 2, L.siloamWaterY + 2, L.siloam[2] - 4],
        recommendedAtmosphere: 'dawn',
      },
      {
        id: 'gethsemane',
        labelKo: '겟세마네',
        subtitle: '올리브 숲 · 기드론 돌길과 성전 동문',
        verseRef: '마태복음 26:36',
        verseText:
          '이에 예수께서 제자들과 함께 겟세마네라 하는 곳에 이르러 제자들에게 이르시되 내가 저기 가서 기도할 동안에 너희는 여기 앉아 있으라',
        translation: 'SUMMARY',
        youthInsight:
          '깊은 밤 올리브나무 아래에서 기도하시던 예수님 눈앞에 성전산 동쪽 거대한 석축 성벽과 번제단 불빛이 그대로 보였습니다.',
        cameraPosition: [L.gethsemane[0] + 78, L.gethsemane[1] + 22, L.gethsemane[2] - 66],
        cameraTarget: [35, L.templeTopY + 12, -22],
        recommendedAtmosphere: 'night',
      },
      {
        id: 'bethesda',
        labelKo: '베데스다 못',
        subtitle: '성벽 밖 북쪽 쌍둥이 못 · 다섯 행각',
        verseRef: '요한복음 5:2, 8-9',
        verseText:
          '예루살렘 양문 곁에 히브리 말로 베데스다라 하는 못이 있고 다섯 행각이 있었는데, 주께서 일어나 자리를 들고 걸어가라 하시니 곧 나았습니다.',
        translation: 'SUMMARY',
        youthInsight:
          'AD 30년에는 성벽 바깥 북쪽에 있던 치유의 쌍둥이 못입니다. 38년 된 병자가 말씀 하나로 일어난 현장입니다.',
        cameraPosition: [L.bethesda[0] + 74, L.bethesda[1] + 54, L.bethesda[2] - 88],
        cameraTarget: [L.bethesda[0], L.bethesda[1] - 10, L.bethesda[2]],
        recommendedAtmosphere: 'dawn',
      },
      {
        id: 'herod-palace',
        labelKo: '헤롯 궁',
        subtitle: '서쪽 상부 도시 · 세 망대(히피쿠스·파사엘·마리암네)',
        verseRef: '마태복음 27:1-2, 24',
        verseText:
          '유월절에 총독 빌라도가 거처하던 서쪽 궁전은 예수님의 재판 장소로 가장 유력하게 꼽히는 곳입니다(안토니아 요새 전승 병기).',
        translation: 'SUMMARY',
        youthInsight:
          '세 개의 거대한 망대가 성벽 북서쪽을 지키던 왕궁입니다. 세상의 권력이 앉은 법정 앞에서 참 왕이신 예수님이 침묵으로 순종하셨습니다.',
        cameraPosition: [L.herodPalace[0] - 140, L.herodPalace[1] + 80, L.herodPalace[2] - 120],
        cameraTarget: [L.herodPalace[0], L.herodPalace[1] - 18, L.herodPalace[2] + 40],
        recommendedAtmosphere: 'sunset',
      },
      {
        id: 'overview',
        labelKo: '전체 조감',
        subtitle: '360° 자유 탐색 · 무한 확대 GLSL 지형 디오라마',
        verseRef: '시편 125:2',
        verseText:
          '산들이 예루살렘을 두름과 같이 여호와께서 그 백성을 지금부터 영원까지 두르시리로다',
        translation: 'KRV',
        youthInsight:
          '마우스로 360° 돌리고 WASD 키로 걸어 다니며 성전산·다윗성·실로암 못·골고다 언덕을 코앞까지 확대해 보세요.',
        cameraPosition: [690, 560, 880],
        cameraTarget: [-85, 130, 120],
        recommendedAtmosphere: 'day',
      },
    ],
    hotspots: [
      {
        id: 'hs-temple',
        titleKo: '헤롯 성전',
        subtitleKo: '성소 · 황금 포도나무 · 회칠한 돌 번제단',
        position: [L.temple[0], L.temple[1] + 42, L.temple[2]],
        cameraPosition: [175, L.courtY + 62, 58],
        cameraTarget: [L.temple[0] + 18, L.temple[1] - 4, L.temple[2]],
        verseRef: '요한복음 2:19-21',
        verseText:
          '예수께서 대답하여 가라사대 너희가 이 성전을 헐라 내가 사흘 동안에 일으키리라',
        translation: 'KRV',
        youthInsight:
          '백색 대리석과 황금 장식으로 빛나던 1세기 최대 성전입니다. 미쉬나(미돗 3:1–4) 기록에 따라 번제단은 다듬지 않은 돌에 흰 회칠을 한 5m 제단으로 복원했습니다.',
        accentColor: '#fbbf24',
        certainty: 'certain',
        sourceNote: '요세푸스 전쟁사 5권 · 미쉬나 미돗 3:1–4',
      },
      {
        id: 'hs-golgotha',
        titleKo: '골고다 언덕',
        subtitleKo: '성문 밖 채석장 · 세 십자가 · 동산 무덤',
        position: [L.golgotha[0], L.golgothaCrestY + 34, L.golgotha[2]],
        cameraPosition: [L.golgotha[0] - 92, L.golgothaCrestY + 34, L.golgotha[2] + 72],
        cameraTarget: [L.golgotha[0], L.golgothaCrestY + 14, L.golgotha[2]],
        verseRef: '요한복음 19:17-18',
        verseText:
          '예수께서 자기의 십자가를 지시고 해골이라 하는 곳(히브리 말로 골고다)에 나가시니 저희가 거기서 예수를 십자가에 못 박았습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '성벽 바깥 지나가던 사람들이 모두 볼 수 있는 채석장 바위 언덕이었습니다. 죄 없는 예수님이 가장 부끄러운 자리에서 우리 죄를 대신 지셨습니다.',
        accentColor: '#f87171',
        certainty: 'probable',
        sourceNote: '성묘교회 채석장 유적 기반 · 십자가/굴림돌 크기 원거리 식별용 보정',
      },
      {
        id: 'hs-siloam',
        titleKo: '실로암 못',
        subtitleKo: '기혼 샘물이 모이는 계단식 못',
        position: [L.siloam[0], L.siloamWaterY + 22, L.siloam[2]],
        cameraPosition: [L.siloam[0] + 68, L.siloamWaterY + 24, L.siloam[2] + 58],
        cameraTarget: [L.siloam[0], L.siloamWaterY + 1, L.siloam[2]],
        verseRef: '요한복음 9:7',
        verseText:
          '날 때부터 맹인 된 사람이 "실로암(보냄을 받았다)" 못에 가서 씻으라는 말씀에 순종했을 때 눈이 열렸습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '2004년 실제 계단 유적이 발굴되어 성경 기록이 역사적 사실임을 생생히 보여 줍니다.',
        accentColor: '#38bdf8',
        certainty: 'certain',
        sourceNote: '2004년 실로암 계단 발굴 유적',
      },
      {
        id: 'hs-gethsemane',
        titleKo: '겟세마네',
        subtitleKo: '기름 짜는 틀 · 올리브 동산',
        position: [L.gethsemane[0], L.gethsemane[1] + 18, L.gethsemane[2]],
        cameraPosition: [L.gethsemane[0] + 82, L.gethsemane[1] + 28, L.gethsemane[2] - 78],
        cameraTarget: [L.gethsemane[0] - 12, L.gethsemane[1] - 4, L.gethsemane[2] + 6],
        verseRef: '누가복음 22:42',
        verseText:
          '내 원대로 마옵시고 아버지의 원대로 되기를 원하나이다 기도하시며 순종의 잔을 받으셨습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '"겟세마네"는 올리브를 짓이겨 기름을 짜는 틀이라는 뜻입니다. 삶의 압박 속에서도 기도로 하나님의 뜻을 붙잡았던 현장입니다.',
        accentColor: '#34d399',
        certainty: 'traditional',
        sourceNote: '만국교회 인근 전승 위치',
      },
      {
        id: 'hs-kidron',
        titleKo: '기드론 골짜기',
        subtitleKo: '성전산과 감람산 사이 협곡',
        position: [L.kidron[0], L.kidron[1] + 14, L.kidron[2]],
        cameraPosition: [L.kidron[0] + 95, L.kidron[1] + 95, L.kidron[2] + 195],
        cameraTarget: [L.kidron[0] - 45, L.kidron[1] + 24, L.kidron[2] - 70],
        verseRef: '요한복음 18:1',
        verseText:
          '예수께서 마지막 만찬 뒤 제자들과 함께 기드론 시내 건너편 동산으로 들어가셨습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '깊은 협곡을 건너야 겟세마네에 닿았습니다. 성전산 동쪽 벽이 협곡 위에 솟아 있어 실제 높이가 훨씬 압도적입니다.',
        accentColor: '#fb923c',
        certainty: 'certain',
        sourceNote: '기드론 와디 지형 실측',
      },
      {
        id: 'hs-david',
        titleKo: '다윗성 능선',
        subtitleKo: '예루살렘의 발상지 · 순례 길 · 남쪽 미크베',
        position: [L.david[0], L.david[1] + 20, L.david[2]],
        cameraPosition: [L.david[0] + 265, L.david[1] + 115, L.david[2] + 150],
        cameraTarget: [L.david[0], L.david[1] - 6, L.david[2] + 10],
        verseRef: '사무엘하 5:7',
        verseText:
          '다윗이 시온 산성을 빼앗아 다윗성이라 부르고, 좁은 능선 도시를 이스라엘의 심장으로 삼았습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '화려한 신도시가 아니라 좁은 능선 위 소박한 석조 마을에서 성전산과 땅끝까지 하나님 나라가 확장되었습니다. 훌다 계단 앞 미크베에서 순례자들이 몸을 정결히 씻었습니다.',
        accentColor: '#d97706',
        certainty: 'certain',
        sourceNote: '다윗성 · 오펠 남쪽 미크베 발굴 유적(단순화 배치)',
      },
      {
        id: 'hs-antonia',
        titleKo: '안토니아 요새',
        subtitleKo: '로마 수비대 · 성전 뜰 연결 계단',
        position: [L.antonia[0], L.antonia[1] + 34, L.antonia[2]],
        cameraPosition: [L.antonia[0] + 118, L.courtY + 56, L.antonia[2] + 148],
        cameraTarget: [L.antonia[0] + 24, L.templeTopY + 12, L.antonia[2] + 34],
        verseRef: '사도행전 21:34-37',
        verseText:
          '소동 중에 로마 천부장이 바울을 영문(안토니아 요새) 계단으로 데려가자, 바울이 그 위에서 담대히 간증을 시작했습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '로마 군인들이 성전 마당을 내려다보던 4개의 망대 요새입니다. 억압의 상징이던 성전 연결 계단이 바울에게는 복음의 강단이 되었습니다.',
        accentColor: '#a78bfa',
        certainty: 'probable',
        sourceNote: '요세푸스 전쟁사 5.243 · 계단 단수 및 세부 위치 추정',
      },
      {
        id: 'hs-bethesda',
        titleKo: '베데스다 못',
        subtitleKo: '쌍둥이 못 · 다섯 행각',
        position: [L.bethesda[0], L.bethesda[1] + 18, L.bethesda[2]],
        cameraPosition: [L.bethesda[0] + 74, L.bethesda[1] + 54, L.bethesda[2] - 88],
        cameraTarget: [L.bethesda[0], L.bethesda[1] - 10, L.bethesda[2]],
        verseRef: '요한복음 5:2, 8-9',
        verseText:
          '양문 곁 베데스다 못의 다섯 행각에서 예수께서 38년 된 병자에게 일어나 자리를 들고 걸어가라 명하셨습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '사본 이견이 있는 요 5:3b–4를 제외하고도, 쌍둥이 못과 중앙 둑을 포함한 다섯 행각 유적이 실제로 발굴되었습니다.',
        accentColor: '#38bdf8',
        certainty: 'certain',
        sourceNote: '성 안나 교회 인근 베데스다 발굴 유적 (AD 30년 제3성벽 이전 성벽 밖)',
      },
      {
        id: 'hs-herod-palace',
        titleKo: '헤롯 궁 · 세 망대',
        subtitleKo: '히피쿠스 · 파사엘 · 마리암네',
        position: [L.herodPalace[0], L.herodPalace[1] + 38, L.herodPalace[2]],
        cameraPosition: [L.herodPalace[0] - 140, L.herodPalace[1] + 80, L.herodPalace[2] - 120],
        cameraTarget: [L.herodPalace[0], L.herodPalace[1] - 18, L.herodPalace[2] + 40],
        verseRef: '마태복음 27:2',
        verseText:
          '백성의 대제사장들과 장로들이 예수를 결박하여 로마 총독 빌라도에게 넘겨 주었습니다.',
        translation: 'SUMMARY',
        youthInsight:
          '빌라도 재판 장소는 서쪽 헤롯 궁(총독 관저)이 유력하며, 안토니아 요새 전승도 함께 전해집니다.',
        accentColor: '#f59e0b',
        certainty: 'probable',
        sourceNote: '다윗의 탑(파사엘 망대 기단) 유적 및 요세푸스 전쟁사 5권',
      },
      {
        id: 'hs-kidron-tombs',
        titleKo: '기드론 무덤군',
        subtitleKo: '헤지르 자손 무덤 · 압살롬 기념비',
        position: [L.kidronTombs[0], L.kidronTombs[1] + 18, L.kidronTombs[2]],
        cameraPosition: [L.kidronTombs[0] - 85, L.kidronTombs[1] + 32, L.kidronTombs[2] + 42],
        cameraTarget: [L.kidronTombs[0], L.kidronTombs[1] - 2, L.kidronTombs[2]],
        verseRef: '마태복음 23:29',
        verseText:
          '선지자들의 무덤을 쌓고 의인들의 비석을 꾸미며 겉과 속이 다른 위선을 책망하신 예수님의 말씀과 연결됩니다.',
        translation: 'SUMMARY',
        youthInsight:
          '헤지르 자손 무덤은 BC 2세기경이며, 압살롬 기념비는 AD 1세기 제작으로 추정되어 AD 30년 현존 여부는 학계 논의가 있습니다.',
        accentColor: '#fb923c',
        certainty: 'disputed',
        sourceNote: '기드론 석굴 무덤군 · 압살롬 명칭은 후대 전승',
      },
    ],
  },
];

export function getSceneByPlaceId(
  placeId: string | null | undefined,
): BiblicalSceneConfig | undefined {
  if (!placeId) return undefined;
  const normalized = placeId.trim().toLowerCase();
  if (!normalized) return undefined;
  return BIBLICAL_SCENES.find((scene) => scene.placeId === normalized);
}

export function has3DScene(placeId: string | null | undefined): boolean {
  return Boolean(getSceneByPlaceId(placeId));
}
