import type { StoryTour } from '../types/bibleMap';

/**
 * 청년부 · 중고등부 설교용 4대 성경 스토리 여정 프리셋.
 * - 저작권 정책: 개역개정판(1998) 무단 본문 미포함 (검증된 개역한글(KRV) 핵심 구절 또는 요약)
 */
export const STORY_TOURS: StoryTour[] = [
  {
    id: 'jesus-ministry',
    titleKo: '예수님의 공생애 동선',
    subtitle: '베들레헴 탄생부터 갈릴리 사역, 예루살렘 십자가까지의 여정',
    era: 'new-testament',
    estimatedMinutes: 8,
    accentColor: '#fbbf24',
    steps: [
      {
        id: 'jesus-1-bethlehem',
        placeId: 'bethlehem',
        titleKo: '1. 작은 고을 베들레헴',
        narration:
          '예루살렘 남쪽 산지 능선의 작은 떡집 마을에서 만왕의 왕이 구유에 오셨습니다.',
        verseRef: '미가 5:2',
        verseSnippet:
          '베들레헴 에브라다야 너는 유다 족속 중에 작을찌라도 이스라엘을 다스릴 자가 네게서 내게로 나올 것이라',
        useEyeLevel: false,
        atmosphere: 'night',
      },
      {
        id: 'jesus-2-nazareth',
        placeId: 'nazareth',
        titleKo: '2. 나사렛에서의 성장과 선포',
        narration:
          '이스르엘 평야가 내려다보이는 조용한 분지 마을에서 예수님은 30년 가까이 숨은 시간을 보내셨습니다.',
        verseRef: '누가복음 4:18-21',
        verseSnippet: '가난한 자에게 복음을, 눌린 자를 자유롭게 하는 희년이 오늘 시작됨을 선포하셨습니다.',
        useEyeLevel: true,
        atmosphere: 'dawn',
      },
      {
        id: 'jesus-3-jordan',
        placeId: 'jordan-river',
        titleKo: '3. 요단강 세례',
        narration:
          '해수면 아래 390m 가장 낮은 강물로 내려가 세례를 받으시자, 하늘이 열리고 아버지의 음성이 들렸습니다.',
        verseRef: '마태복음 3:16-17',
        verseSnippet: '성령이 비둘기같이 임하고 "이는 내 사랑하는 아들이요 내 기뻐하는 자"라 선언하셨습니다.',
        useEyeLevel: false,
        atmosphere: 'day',
      },
      {
        id: 'jesus-4-capernaum',
        placeId: 'capernaum',
        titleKo: '4. 갈릴리 선교 본부 가버나움',
        narration:
          '갈릴리 북쪽 해변 교역로에 자리한 어촌을 본부 삼아 수많은 치유와 말씀을 전하셨습니다.',
        verseRef: '마태복음 4:13',
        verseSnippet: '나사렛을 떠나 스불론과 납달리 지경 해변에 있는 가버나움에 가서 사시니',
        useEyeLevel: true,
        atmosphere: 'day',
      },
      {
        id: 'jesus-5-galilee',
        placeId: 'sea-of-galilee',
        titleKo: '5. 풍랑을 잠잠케 하신 갈릴리 바다',
        narration:
          '골짜기 바람이 쏟아져 갑자기 풍랑이 이는 분지 호수에서, 주님은 제자들의 두려움을 잠재우셨습니다.',
        verseRef: '마가복음 4:39',
        verseSnippet: '바람과 바다를 꾸짖으시며 "잠잠하라 고요하라" 명하시자 큰 풍랑이 그쳤습니다.',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
      {
        id: 'jesus-6-philippi',
        placeId: 'caesarea-philippi',
        titleKo: '6. 가이사랴 빌립보의 신앙 고백',
        narration:
          '이방 신전과 거대한 바위 절벽 앞에서 베드로는 "주는 그리스도시요 살아 계신 하나님의 아들"이라 고백했습니다.',
        verseRef: '마태복음 16:18',
        verseSnippet: '내가 이 반석 위에 내 교회를 세우리니 음부의 권세가 이기지 못하리라',
        useEyeLevel: true,
        atmosphere: 'day',
      },
      {
        id: 'jesus-7-jericho',
        placeId: 'jericho',
        titleKo: '7. 여리고를 지나 예루살렘으로',
        narration:
          '해저 258m 여리고에서 삭개오와 바디매오를 만나신 뒤, 1,000m 넘는 오르막을 걸어 마지막 주간으로 올라가셨습니다.',
        verseRef: '누가복음 19:5-9',
        verseSnippet: '돌무화과나무 위 삭개오의 이름을 부르시며 그 집에 구원이 임했음을 선포하셨습니다.',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
      {
        id: 'jesus-8-jerusalem',
        placeId: 'jerusalem',
        titleKo: '8. 예루살렘 · 십자가와 부활',
        narration:
          '기드론 골짜기 너머 감람산에서 바라본 성전산. 구속사의 절정이자 땅끝까지 복음이 시작된 출발점입니다.',
        verseRef: '사도행전 1:8',
        verseSnippet: '오직 성령이 너희에게 임하시면 너희가 권능을 받고 예루살렘과 온 유대와 사마리아와 땅 끝까지 이르러 내 증인이 되리라',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
    ],
  },
  {
    id: 'exodus-promised-land',
    titleKo: '출애굽 · 광야에서 약속의 땅으로',
    subtitle: '시내산 언약부터 느보산 시선, 요단 도하와 여리고 정복까지',
    era: 'old-testament',
    estimatedMinutes: 6,
    accentColor: '#34d399',
    steps: [
      {
        id: 'exodus-1-sinai',
        placeId: 'mount-sinai',
        titleKo: '1. 시내산 언약의 현장',
        narration:
          '거친 화강암 봉우리 사이에서 하나님은 불꽃과 나팔 소리로 임재하시고 십계명과 언약을 맺으셨습니다.',
        verseRef: '출애굽기 19:18-20',
        verseSnippet: '연기와 불 가운데 임재하신 하나님이 모세를 불러 백성과 언약을 체결하셨습니다.',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
      {
        id: 'exodus-2-beersheba',
        placeId: 'beersheba',
        titleKo: '2. 광야의 관문 브엘세바',
        narration:
          '네게브 사막과 가나안 경계에 닿는 오아시스 도시로, 족장들의 우물 언약과 남쪽 경계를 상징합니다.',
        verseRef: '창세기 21:33',
        verseSnippet: '아브라함이 에셀 나무를 심고 영원하신 하나님 여호와의 이름을 부른 믿음의 땅입니다.',
        useEyeLevel: false,
        atmosphere: 'day',
      },
      {
        id: 'exodus-3-nebo',
        placeId: 'mount-nebo',
        titleKo: '3. 느보산에서 바라본 가나안',
        narration:
          '40년 광야 여정을 마친 모세가 해발 817m 능선 위에서 저 멀리 요단 평지와 약속의 땅을 바라보았습니다.',
        verseRef: '신명기 34:1',
        verseSnippet: '모세가 모압 평지에서 느보산에 올라 비스가산 꼭대기에 이르매 여호와께서 온 땅을 보이시고',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
      {
        id: 'exodus-4-jordan',
        placeId: 'jordan-river',
        titleKo: '4. 요단강을 건너는 발걸음',
        narration:
          '언약궤를 멘 제사장들의 발이 넘치는 강물에 닿자 물이 멈추고, 다음 세대가 마른 땅을 건넜습니다.',
        verseRef: '여호수아 3:15-17',
        verseSnippet: '넘치는 요단강을 마른 땅처럼 건너며 하나님의 약속이 현실이 되었습니다.',
        useEyeLevel: false,
        atmosphere: 'dawn',
      },
      {
        id: 'exodus-5-jericho',
        placeId: 'jericho',
        titleKo: '5. 첫 관문 여리고 성벽',
        narration:
          '가나안의 첫 성읍 여리고는 무기가 아닌 순종과 믿음의 외침 앞에서 무너져 내렸습니다.',
        verseRef: '여호수아 6:20',
        verseSnippet: '백성이 나팔 소리를 듣는 동시에 크게 소리질러 외치니 성벽이 무너져 내린지라',
        useEyeLevel: true,
        atmosphere: 'day',
      },
      {
        id: 'exodus-6-shiloh',
        placeId: 'shiloh',
        titleKo: '6. 실로에 세워진 회막',
        narration:
          '정복 이후 백성은 중앙 산지 실로에 회막을 세우고, 이곳을 수백 년간 예배의 중심으로 삼았습니다.',
        verseRef: '여호수아 18:1',
        verseSnippet: '이스라엘 자손의 온 회중이 실로에 모여서 거기 회막을 세웠으니',
        useEyeLevel: false,
        atmosphere: 'day',
      },
    ],
  },
  {
    id: 'david-journey',
    titleKo: '다윗 · 도망자에서 왕으로',
    subtitle: '목동 소년이 광야의 동굴과 요새를 지나 시온 산성에 오르기까지',
    era: 'old-testament',
    estimatedMinutes: 5,
    accentColor: '#fb923c',
    steps: [
      {
        id: 'david-1-bethlehem',
        placeId: 'bethlehem',
        titleKo: '1. 베들레헴의 막내 목동',
        narration:
          '사람은 외모를 보지만 여호와는 중심을 보신다는 말씀 속에, 막내 다윗이 기름 부음을 받았습니다.',
        verseRef: '사무엘상 16:13',
        verseSnippet: '사무엘이 기름 뿔을 취해 다윗에게 부은 그날부터 여호와의 영이 그에게 크게 임했습니다.',
        useEyeLevel: true,
        atmosphere: 'dawn',
      },
      {
        id: 'david-2-engedi',
        placeId: 'en-gedi',
        titleKo: '2. 엔게디 동굴에서의 인내',
        narration:
          '메마른 광야와 사해 사이 폭포수 동굴. 사울을 해칠 기회가 왔지만 다윗은 하나님의 때를 기다렸습니다.',
        verseRef: '사무엘상 24:4-7',
        verseSnippet: '복수 대신 기름 부음 받은 왕을 존중하며 겉옷 자락만 베고 공의를 하나님께 맡겼습니다.',
        useEyeLevel: true,
        atmosphere: 'sepia',
      },
      {
        id: 'david-3-masada',
        placeId: 'masada',
        titleKo: '3. 절벽 요새와 시편의 고백',
        narration:
          '사해 위로 450m 수직 절벽이 솟은 광야 요새의 지형은 "여호와는 나의 반석이요 요새"라는 시편 고백을 실감나게 합니다.',
        verseRef: '시편 18:2',
        verseSnippet: '사방이 험한 광야 요새 속에서도 진짜 피난처가 하나님이심을 노래했습니다.',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
      {
        id: 'david-4-hebron',
        placeId: 'hebron',
        titleKo: '4. 헤브론에서의 첫 왕위',
        narration:
          '유다 산지 가장 높은 언덕 성읍 헤브론에서 다윗은 7년 반 동안 왕으로 세워져 신뢰를 쌓았습니다.',
        verseRef: '사무엘하 2:4',
        verseSnippet: '유다 사람들이 헤브론에 모여 다윗에게 기름을 부어 유다 족속의 왕으로 세웠습니다.',
        useEyeLevel: false,
        atmosphere: 'day',
      },
      {
        id: 'david-5-jerusalem',
        placeId: 'jerusalem',
        titleKo: '5. 시온 산성 · 다윗성',
        narration:
          '천연 골짜기가 세 면을 지키는 여부스 산성을 취해, 통일 이스라엘의 수도이자 예배의 중심지로 삼았습니다.',
        verseRef: '시편 125:2',
        verseSnippet: '산들이 예루살렘을 두름과 같이 여호와께서 그 백성을 지금부터 영원까지 두르시리로다',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
    ],
  },
  {
    id: 'good-samaritan-descent',
    titleKo: "선한 사마리아인 · '내려가는' 길",
    subtitle: '예루살렘(+750m)에서 여리고(-258m)까지 1,008m 수직 하강 체험',
    era: 'new-testament',
    estimatedMinutes: 3,
    accentColor: '#38bdf8',
    steps: [
      {
        id: 'samaritan-1-jerusalem',
        placeId: 'jerusalem',
        titleKo: '1. 출발지 예루살렘 (해발 +750m)',
        narration:
          '성경은 "어떤 사람이 예루살렘에서 여리고로 내려가다가"라고 적습니다. 실제 지형의 출발점은 해발 750m 산지입니다.',
        verseRef: '누가복음 10:30',
        verseSnippet: '유다 산지 정상 예루살렘에서 동쪽 유다 광야로 접어드는 가파른 길의 시작점입니다.',
        useEyeLevel: true,
        atmosphere: 'day',
      },
      {
        id: 'samaritan-2-jericho',
        placeId: 'jericho',
        titleKo: '2. 도착지 여리고 (해저 -258m)',
        narration:
          '직선 약 23km 만에 롯데월드타워(555m) 약 1.8배 높이인 1,008m를 내려갑니다. 숨을 곳 많은 광야 절벽이라 강도를 만나기 쉬웠던 실제 현장입니다.',
        verseRef: '누가복음 10:33-37',
        verseSnippet: '험난한 광야 길 위에서 진짜 이웃은 누가 되었는지, 우리에게도 같은 질문을 던집니다.',
        useEyeLevel: true,
        atmosphere: 'sunset',
      },
    ],
  },
];

export function getTourById(id: string | null | undefined): StoryTour | undefined {
  if (!id) return undefined;
  const normalized = id.trim().toLowerCase();
  if (!normalized) return undefined;
  return STORY_TOURS.find((tour) => tour.id === normalized);
}
