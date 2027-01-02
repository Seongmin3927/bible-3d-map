/**
 * Promotes all 77 curated OpenBible.info (CC BY 4.0) candidate places from
 * docs/plans/openbible_candidates.json into the live place datasets:
 *   - src/data/places/israel-core.json        (30 -> 60)
 *   - src/data/places/exodus-mesopotamia.json (8  -> 24)
 *   - src/data/places/roman-empire.json       (22 -> 53)
 *
 * Idempotent: skips any ID already present in the target region JSON.
 * Copyright policy: ZERO unauthorized 개역개정(1998) text — original SUMMARY only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CANDIDATES_PATH = path.join(ROOT, 'docs/plans/openbible_candidates.json');

const JERUSALEM = { lat: 31.7767, lng: 35.2345 };

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function koreaAnalogy(km) {
  if (km < 5) return '서울 도심 한 블록~여의도 왕복 거리';
  if (km < 12) return '서울 시청에서 강남역까지 거리';
  if (km < 25) return '서울에서 수원·판교 정도 거리';
  if (km < 45) return '서울에서 인천·용인 정도 거리';
  if (km < 75) return '서울에서 천안·춘천 가까운 거리';
  if (km < 110) return '서울에서 천안~청주 정도 거리';
  if (km < 160) return '서울에서 대전 정도 거리';
  if (km < 250) return '서울에서 대구 가까운 거리';
  if (km < 360) return '서울에서 부산 가까운 거리';
  if (km < 550) return '서울~부산 왕복에 버금가는 거리';
  if (km < 950) return '서울에서 제주를 지나 오사카 가까운 거리';
  if (km < 1600) return '서울에서 도쿄·상하이 넘는 거리';
  if (km < 2600) return '서울에서 홍콩·타이베이 넘는 거리';
  return '서울에서 방콕·싱가포르급 대륙 횡단 거리';
}

// Per-place rich metadata (elev, aliases, osis, eventTitle, youthInsight, modernInfo, summary, zoom)
const META = {
  // === OT Israel / Philistia / David / Galilee (30) ===
  megiddo: {
    elev: 145, zoom: 12.2, aliases: ['아마겟돈', '텔 므깃도', 'Armageddon'],
    osis: '1Kgs.9.15', eventTitle: '솔로몬의 병거성과 이스르엘 평야의 관문',
    youthInsight: '해안길과 산악길이 교차하는 군사 요충지라 수많은 제국이 탐냈던 언덕입니다. 계시록의 "아마겟돈(하르 므깃도)"이 바로 이 므깃도 산에서 유래했습니다.',
    summary: '이스르엘 평야 서쪽 입구를 내려다보는 다층 텔(언덕 성읍)로, 가나안 시대부터 솔로몬의 병거성과 요시야 왕의 최후 전투까지 성경 역사의 굵직한 장면이 겹쳐 있는 요충지입니다.',
    modernInfo: '이스라엘 텔 므깃도 국립공원(유네스코 세계문화유산 · 솔로몬 성문과 지하 수로 유적).',
  },
  hazor: {
    elev: 210, zoom: 11.8, aliases: ['텔 하솔', 'Tel Hazor'],
    osis: 'Josh.11.10', eventTitle: '여호수아가 정복한 가나안 북부 최대 성읍',
    youthInsight: '북부 가나안 연합의 수도였을 만큼 거대한 도시였지만 여호수아가 말씀대로 순종해 승리를 거둔 현장입니다.',
    summary: '갈릴리 북쪽 훌라 계곡 초입에 자리한 고대 가나안 최대 규모의 성읍으로, 여호수아의 북부 정복 전쟁과 솔로몬의 요새 성읍 재건 기록에 함께 등장합니다.',
    modernInfo: '이스라엘 텔 하솔 국립공원(유네스코 세계문화유산 · 상하 도시와 지하 수계 터널).',
  },
  samaria: {
    elev: 430, zoom: 12.0, aliases: ['세바스티야', 'Sebaste'],
    osis: '1Kgs.16.24', eventTitle: '오므리가 세운 북이스라엘 수도 사마리아',
    youthInsight: '우상과 정치 권력이 교차하던 옛 수도였지만, 사도행전에서는 빌립이 내려가 기쁨과 복음이 폭발하는 첫 이방·혼합 선교지가 됩니다.',
    summary: '북이스라엘 왕 오므리가 사방이 트인 언덕을 사들여 세운 수도로, 아합과 이세벨의 바알 숭배 및 엘리사 선지자의 사역, 초대교회 빌립 집사의 전도가 모두 펼쳐진 도시입니다.',
    modernInfo: '서안지구 세바스티야(헤롯 시대의 세바스테 원형극장·열주대로 유적).',
  },
  gilgal: {
    elev: -240, zoom: 12.0, aliases: ['길갈 기념 돌', 'Gilgal near Jericho'],
    osis: 'Josh.4.19-Josh.4.20', eventTitle: '요단강에서 건져 올린 열두 기념 돌',
    youthInsight: '광야 40년의 수치를 굴려 버리신 기념비적 베이스캠프입니다. 다음 세대가 "이 돌들이 무슨 뜻이냐?" 물을 때 하나님의 기적을 이야기하는 기억의 장소였습니다.',
    summary: '여리고 동쪽 요단강변에 위치한 가나안 정복의 첫 진영으로, 열두 지파 기념 돌을 세우고 할례와 유월절을 지킨 뒤 사무엘의 순회 사역지와 사울의 대관식 무대로 쓰였습니다.',
    modernInfo: '여리고 인근 요단 계곡 서안(정확한 위치는 텔 일-마브제 등 복수 후보지 논의).',
  },
  adullam: {
    elev: 375, zoom: 12.0, aliases: ['아둘람 굴', 'Cave of Adullam'],
    osis: '1Sam.22.1-1Sam.22.2', eventTitle: '상처 입은 이들이 모인 다윗의 피난처',
    youthInsight: '환난 당하고 빚지고 마음 원통한 400명이 모여 왕국의 진짜 공동체가 시작된 굴입니다. 가장 약한 자리에서 하나님은 가장 강한 용사들을 길러 내십니다.',
    summary: '유다 산지와 블레셋 평야 사이 쉐펠라(구릉지) 엘라 골짜기 남쪽에 있는 동굴 요새로, 사울을 피한 다윗이 가족과 400명의 무리를 맞아 공동체를 세운 현장입니다.',
    modernInfo: '이스라엘 아둘람-프랑스 자연공원 내 호르바트 아둘람 언덕 및 석회암 동굴군.',
  },
  gibeon: {
    elev: 760, zoom: 12.2, aliases: ['엘-지브', 'el-Jib'],
    osis: 'Josh.10.12', eventTitle: '여호수아의 전투와 솔로몬의 지혜 간구',
    youthInsight: '솔로몬이 번제 천 마리를 드리고 부와 장수가 아닌 "듣는 마음"을 구했던 산당 성읍입니다. 리더십의 출발이 무엇인지 보여주는 자리입니다.',
    summary: '예루살렘 북서쪽 산지의 큰 성읍으로, 여호수아가 아모리 연합군과 맞선 전투와 솔로몬 왕의 일천번제 및 지혜의 기도가 이루어진 역사적 현장입니다.',
    modernInfo: '서안지구 엘-지브(거대한 암반 원형 물저장고와 히브리어 기브온 손잡이 출토지).',
  },
  mizpah: {
    elev: 810, zoom: 12.2, aliases: ['텔 엔-나스베', 'Tell en-Nasbeh'],
    osis: '1Sam.7.5-1Sam.7.6', eventTitle: '사무엘의 미스바 회개 대성회',
    youthInsight: '군사 전략보다 먼저 물을 붓고 금식하며 하나님께 돌아선 영적 부흥의 현장이자 "에벤에셀(여기까지 도우셨다)" 승리의 출발점입니다.',
    summary: '예루살렘 북쪽 베냐민 지파 산지 요충지로, 사무엘이 온 이스라엘을 모아 회개 기도를 인도하고 사울이 제비뽑혀 왕으로 세워진 곳입니다.',
    modernInfo: '이스라엘·서안지구 경계 인근 텔 엔-나스베(네비 사무엘 설과 병존).',
  },
  aphek: {
    elev: 35, zoom: 12.0, aliases: ['안디바드리', 'Antipatris', '텔 아벡'],
    osis: '1Sam.4.1', eventTitle: '언약궤 전쟁 현장과 로마 길 안디바드리',
    youthInsight: '구약에서는 언약궤를 부적처럼 여겼다 빼앗긴 아픔의 터였지만, 신약에서는 바울이 로마 군사의 호위를 받으며 밤길을 통과한 길목입니다.',
    summary: '샤론 평야와 산지가 만나는 야르콘강 발원지 요충지로, 구약 블레셋 전쟁과 신약 헤롯이 세운 안디바드리 역참 도시가 겹쳐 있습니다.',
    modernInfo: '이스라엘 야르콘 국립공원(텔 아벡 · 오스만 시대 요새와 로마 도로 유적).',
  },
  tyre: {
    elev: 12, zoom: 11.6, aliases: ['티르', 'Tyros'],
    osis: 'Mark.7.24', eventTitle: '페니키아 무역항과 수로보니게 여인의 믿음',
    youthInsight: '솔로몬 성전 백향목을 보내 준 부강한 항구이자, 예수님이 유대 경계를 넘어 이방 여인의 겸손한 믿음을 칭찬하신 열린 은혜의 무대입니다.',
    summary: '지중해 동쪽 연안의 대표적인 페니키아 해상 무역 도시로, 구약의 솔로몬 성전 건축 교역과 신약 예수님의 이방 사역 및 바울 3차 귀환 방문이 모두 이어집니다.',
    modernInfo: '레바논 남부 수르(유네스코 세계문화유산 · 로마 시대 개선문과 히포드롬 유적).',
  },
  sidon: {
    elev: 15, zoom: 11.6, aliases: ['사이다', 'Saida'],
    osis: 'Acts.27.3', eventTitle: '로마 압송 중 바울이 위로를 받은 첫 항구',
    youthInsight: '죄수의 몸으로 압송되던 첫 정박지에서 백부장 율리오의 허락으로 친구들을 만나 대접을 받았습니다. 험한 항해 전 하나님이 예비하신 작은 쉼표였습니다.',
    summary: '두로 북쪽의 유서 깊은 페니키아 항구 도시로, 구약 선지서와 복음서에 자주 언급되며 바울이 로마 압송 항해 첫날 들러 성도들의 환대를 받았습니다.',
    modernInfo: '레바논 남부 사이다(고대 페니키아 항구와 바다 성채 유적).',
  },
  zarephath: {
    elev: 25, zoom: 12.0, aliases: ['사르밧 과부', 'Sarepta'],
    osis: '1Kgs.17.9', eventTitle: '가뭄 속 사르밧 과부의 기적',
    youthInsight: '마지막 한 줌의 가루를 나눈 이방 여인의 순종이 3년 반의 기근을 이기는 기적이 되었습니다. 예수님도 누가복음 4장에서 이 은혜를 인용하셨습니다.',
    summary: '두로와 시돈 사이 지중해 해안의 이방 마을로, 북이스라엘 가뭄 때 엘리야 선지자가 보내져 마르지 않는 가루통과 기름병 기적 및 아들의 부활이 일어난 곳입니다.',
    modernInfo: '레바논 남부 사라판드(고대 페니키아 항구 사렙타 발굴지).',
  },
  ashdod: {
    elev: 30, zoom: 12.0, aliases: ['아소도', 'Azotus'],
    osis: '1Sam.5.1', eventTitle: '다곤 신당과 빌립의 복음 전도',
    youthInsight: '구약에서는 다곤 우상이 언약궤 앞에 엎드러졌던 도시가, 신약에서는 성령께 이끌린 빌립이 도착해 복음을 전하는 아소도로 바뀝니다.',
    summary: '블레셋 5대 도시 중 하나로, 언약궤가 놓였다가 다곤 신상이 무너진 사건의 무대이며 신약에서는 빌립이 에디오피아 내시를 만난 뒤 전도하러 들른 아소도입니다.',
    modernInfo: '이스라엘 남부 해안 아슈도드 인근 텔 아슈도드 유적.',
  },
  ashkelon: {
    elev: 22, zoom: 12.0, aliases: ['아스글론 국립공원', 'Ascalon'],
    osis: 'Judg.14.19', eventTitle: '블레셋 해안 요새 아스글론',
    youthInsight: '해변과 고대 진흙 벽돌 아치가 공존하는 항구 성읍으로, 사사 시대와 선지자들의 예언 속에 역사의 흥망을 증언하는 도시입니다.',
    summary: '블레셋 5대 해안 도시 가운데 가장 큰 항구 성읍 중 하나로, 삼손의 사사기 기록과 다윗의 애가(삼하 1:20) 및 스바냐의 예언에 등장합니다.',
    modernInfo: '이스라엘 텔 아스글론 국립공원(청동기 진흙 벽돌 아치 성문 보존).',
  },
  ekron: {
    elev: 68, zoom: 12.0, aliases: ['텔 미크네', 'Tel Miqne'],
    osis: '1Sam.5.10', eventTitle: '올리브유 산업 중심지 블레셋 에그론',
    youthInsight: '고고학 발굴로 수백 기의 올리브 압착기가 쏟아진 고대 산업도시로, 성경의 블레셋 5대 방백 도시가 실제 역사였음을 생생하게 입증합니다.',
    summary: '블레셋 5대 도시 중 최북단 내륙 성읍으로, 아스돗과 가드를 거친 언약궤가 유다 벳세메스로 돌아가기 직전 머물렀던 곳입니다.',
    modernInfo: '이스라엘 텔 미크네(고대 에그론 비문과 올리브 압착 유적 출토지).',
  },
  gath: {
    elev: 195, zoom: 12.0, aliases: ['텔 에스-사피', 'Tell es-Safi', '골리앗의 고향'],
    osis: '1Sam.17.4', eventTitle: '골리앗의 고향이자 다윗의 망명지 가드',
    youthInsight: '소년 다윗이 물리친 거인 골리앗의 고향이며, 훗날 사울을 피해 숨어 미친 체해야 했던 다윗이 시편 56편의 눈물 기도를 남긴 자리입니다.',
    summary: '쉐펠라(구릉지)와 블레셋 평야 경계에 솟은 블레셋 최대 성읍으로, 골리앗과 아기스 왕 이야기가 펼쳐지며 시글락을 받은 다윗의 망명 무대입니다.',
    modernInfo: '이스라엘 텔 에스-사피 국립공원(골리앗 이름 어원 관련 도편 출토지).',
  },
  'beth-shemesh': {
    elev: 230, zoom: 12.2, aliases: ['태양의 집', '텔 벳세메스'],
    osis: '1Sam.6.12-1Sam.6.13', eventTitle: '소렉 골짜기를 따라 돌아온 언약궤',
    youthInsight: '블레셋 땅에서 젖 나는 암소 두 마리가 좌우로 치우치지 않고 곧장 걸어와 밀 베는 들판에 닿은 감격의 현장입니다.',
    summary: '유다 산지와 블레셋 평야를 잇는 소렉 골짜기 어귀 성읍으로, 블레셋이 돌려보낸 언약궤가 처음 도착해 번제가 드려졌던 레위 성읍입니다.',
    modernInfo: '이스라엘 텔 벳세메스(현대 베이트 셰메시 서쪽 발굴지).',
  },
  'beth-shan': {
    elev: -115, zoom: 12.0, aliases: ['스기돌', 'Scythopolis', '벳스안'],
    osis: '1Sam.31.10', eventTitle: '사울 왕의 비극과 요단 교차로 벳산',
    youthInsight: '이스르엘 평야와 요단 계곡이 만나는 요충지였지만 사울 왕이 쓰러진 뒤 성벽에 걸린 슬픈 역사를 간직하고, 로마 시대에는 데가볼리 대도시가 되었습니다.',
    summary: '길보아산 동쪽 기슭, 이스르엘 평야가 요단 계곡으로 떨어지는 관문에 자리한 고대 성읍으로 사울 왕 전사 기사와 신약 데가볼리(스키토폴리스) 배경입니다.',
    modernInfo: '이스라엘 베이트 셰안 국립공원(로마 원형극장·목욕탕·열주대로 유적).',
  },
  jezreel: {
    elev: 100, zoom: 12.2, aliases: ['텔 이스르엘', 'Tel Yizreel'],
    osis: '1Kgs.21.1', eventTitle: '아합의 겨울 궁전과 나봇의 포도원',
    youthInsight: '조상의 땅을 지키려던 평범한 시민 나봇의 용기와, 권력의 탐욕을 놓치지 않고 꾸짖으신 하나님의 공의가 맞부딪힌 자리입니다.',
    summary: '갈멜산에서 달려온 엘리야가 비를 기다리던 왕궁 성읍이자, 아합과 이세벨이 나봇의 포도원을 빼앗고 훗날 예후의 심판이 집행된 곳입니다.',
    modernInfo: '이스라엘 텔 이스르엘(이스르엘 평야가 한눈에 내려다보이는 언덕).',
  },
  shunem: {
    elev: 120, zoom: 12.2, aliases: ['솔렘', 'Sulam'],
    osis: '2Kgs.4.8', eventTitle: '수넴 여인의 환대와 생명 회복의 기적',
    youthInsight: '지나가는 선지자를 위해 옥상에 작은 방 하나를 내어 준 가정의 섬김이, 결국 죽은 아들을 다시 품에 안는 놀라운 은혜로 이어졌습니다.',
    summary: '이스르엘 평야 북쪽 모레 산 기슭의 작은 마을로, 엘리사 선지자를 극진히 섬긴 수넴 여인의 가정과 아이가 살아난 기적이 기록되어 있습니다.',
    modernInfo: '이스라엘 북부 술람 마을 일대.',
  },
  endor: {
    elev: 140, zoom: 12.2, aliases: ['인두르', 'En-dor'],
    osis: '1Sam.28.7', eventTitle: '길보아 전투 전야 사울의 마지막 밤',
    youthInsight: '하나님의 음성이 끊기자 어두운 밤길에 잘못된 해답을 찾아 나섰던 사울의 흔적은, 위기 때 누구에게 의지해야 하는지 조용히 묻습니다.',
    summary: '다볼산 남쪽, 이스르엘 평야 북동쪽 비탈에 자리한 옛 마을로, 블레셋과의 최후 결전을 앞둔 사울 왕이 밤에 찾아갔던 곳입니다.',
    modernInfo: '이스라엘 인두르 옛 마을 터(다볼산과 모레 산 사이).',
  },
  'mount-gilboa': {
    elev: 495, zoom: 11.8, aliases: ['길보아 산악 능선', 'Har Gilboa'],
    osis: '1Sam.31.1', eventTitle: '사울과 요나단의 최후와 다윗의 애가',
    youthInsight: '다윗이 "이슬도 비도 내리지 말라"고 슬피 노래한 산입니다. 친구 요나단을 향한 깊은 사랑과 하나님의 기름 부음 받은 자를 향한 존중이 묻어납니다.',
    summary: '이스르엘 평야 동남쪽을 병풍처럼 두르는 석회암 능선으로, 기드온의 진영 근처이자 사울과 세 아들이 전사한 비극의 무대입니다.',
    modernInfo: '이스라엘 길보아 자연보호구역(봄철 야생 길보아 붓꽃 자생지).',
  },
  'mount-gerizim': {
    elev: 881, zoom: 12.2, aliases: ['축복의 산', 'Har Gerizim'],
    osis: 'Deut.27.12', eventTitle: '세겜 맞은편 축복을 선포한 그리심산',
    youthInsight: '에발산과 마주 보며 울리는 천연 원형극장 지형입니다. 예수님은 사마리아 여인에게 "이 산도 아니고 예루살렘도 아닌, 영과 진리로 예배할 때"를 선포하셨습니다.',
    summary: '세겜 남쪽에 솟은 해발 881m의 산으로, 이스라엘 열두 지파 중 여섯 지파가 축복을 선포했고 신약 시대 사마리아인 예배의 중심지로 언급됩니다.',
    modernInfo: '서안지구 나블루스 남쪽 하르 게리짐(사마리아 공동체 거주지 및 고대 성소 유적).',
  },
  'mount-ebal': {
    elev: 940, zoom: 12.2, aliases: ['에발산 제단', 'Har Ebal'],
    osis: 'Josh.8.30', eventTitle: '저주의 산 위에 세운 순종의 제단',
    youthInsight: '저주가 선포되던 그 산에 여호수아는 제일 먼저 하나님께 제단을 쌓고 율법을 돌에 새겼습니다. 하나님의 경고가 오히려 회복과 언약의 출발이 됩니다.',
    summary: '세겜 북쪽에 마주 선 해발 940m의 높은 산으로, 가나안 입성 직후 여호수아가 돌 제단을 쌓고 율법의 말씀을 낭독한 현장입니다.',
    modernInfo: '서안지구 나블루스 북쪽 자발 에발(이스라엘 정착기 돌 제단 후보지 발굴).',
  },
  nain: {
    elev: 215, zoom: 12.2, aliases: ['네인', 'Nein'],
    osis: 'Luke.7.11-Luke.7.15', eventTitle: '나인 성 과부의 아들을 살리신 예수님',
    youthInsight: '장례 행렬과 생명의 행렬이 성문 앞에서 정면으로 만났을 때, 아무도 청하지 않았지만 주님이 먼저 불쌍히 여기시고 관에 손을 대셨습니다.',
    summary: '나사렛에서 남동쪽 모레 산 기슭의 작은 마을로, 예수님이 외아들을 잃어 우는 과부를 위로하시며 청년을 일으키신 감동적인 기적의 무대입니다.',
    modernInfo: '이스라엘 북부 네인 마을(작은 기념 교회 위치).',
  },
  magdala: {
    elev: -205, zoom: 12.4, aliases: ['막달라 마리아', '타리케아', 'Migdal'],
    osis: 'Luke.8.2', eventTitle: '갈릴리 서안의 어업 도시 막달라',
    youthInsight: '생선 염장과 무역이 활발했던 번화한 호숫가 마을입니다. 부활하신 예수님을 가장 먼저 만나 증언한 막달라 마리아의 고향입니다.',
    summary: '디베랴 북쪽 갈릴리 서안에 있던 부유한 어업 도시로, 1세기 회당과 메노라가 새겨진 돌이 발견되어 예수님 시대의 회당 문화를 생생하게 보여줍니다.',
    modernInfo: '이스라엘 미그달 발굴지(1세기 회당 및 모자이크 유적 보존).',
  },
  bethsaida: {
    elev: -200, zoom: 12.2, aliases: ['어부의 집', 'Bethsaida-Julias'],
    osis: 'John.1.44', eventTitle: '베드로·안드레·빌립의 고향 벳새다',
    youthInsight: '예수님의 첫 제자 세 명이 자란 어촌이며, 주님이 오병이어의 기적과 시각장애인의 단계적 치유를 행하시며 제자들의 믿음을 키우신 곳입니다.',
    summary: '갈릴리 바다 북동쪽 요단강 유입구 인근의 어촌으로, 벳새다 들판의 기적과 제자들의 출신지로 복음서에 자주 등장합니다.',
    modernInfo: '이스라엘 갈릴리 북동쪽(에트-텔 및 엘-아라지 두 유력 후보지 발굴 진행).',
  },
  chorazin: {
    elev: 25, zoom: 12.4, aliases: ['코라짐', 'Korazim'],
    osis: 'Matt.11.21', eventTitle: '복음 삼각지대의 현무암 마을 고라신',
    youthInsight: '가버나움·벳새다와 불과 수 km 거리에서 수많은 말씀을 직접 들었던 마을입니다. "아는 것"과 "마음을 돌이키는 것"의 차이를 조용히 되묻게 합니다.',
    summary: '갈릴리 북쪽 현무암 언덕 위에 세워진 유대 마을로, 예수님이 가버나움·벳새다와 함께 가장 많은 권능을 베푸셨으나 회개하지 않아 안타까워하신 곳입니다.',
    modernInfo: '이스라엘 코라짐 국립공원(검은 현무암 회당과 모세의 자리 유적).',
  },
  bethany: {
    elev: 685, zoom: 12.6, aliases: ['엘-아자리야', 'al-Eizariya'],
    osis: 'John.11.1', eventTitle: '나사로의 부활과 감람산 동편의 쉼터',
    youthInsight: '치열한 예루살렘 마지막 주간마다 예수님이 밤에 걸어 넘어와 쉬시고 사랑하던 가정이 있던 곳입니다. 향유 옥합이 깨어지고 "나는 부활이요 생명이니"가 선포되었습니다.',
    summary: '예루살렘 감람산 동쪽 사면에 자리한 작은 마을로, 마르다·마리아·나사로 남매의 집, 나사로의 부활, 옥합 헌신과 승천의 지리적 배경입니다.',
    modernInfo: '서안지구 알-아자리야(아랍어 이름 자체가 "나사로의 곳"을 뜻함).',
  },
  lydda: {
    elev: 55, zoom: 12.0, aliases: ['로드', 'Lod'],
    osis: 'Acts.9.32-Acts.9.35', eventTitle: '애니아 치유와 샤론 평야의 회심',
    youthInsight: '8년 동안 침상에 매여 있던 애니아의 치유를 본 샤론 평야 사람들이 모두 주께 돌아오며, 초대교회 복음이 예루살렘을 넘어 해안 평야로 확산되었습니다.',
    summary: '예루살렘과 욥바를 잇는 해안 길목의 성읍으로, 사도 베드로가 순회 사역 중 애니아를 일으키고 욥바로 불려 간 현장입니다.',
    modernInfo: '이스라엘 로드(벤구리온 국제공항 인근 역사 도시).',
  },
  peniel: {
    elev: -20, zoom: 12.0, aliases: ['브누엘', 'Penuel'],
    osis: 'Gen.32.30', eventTitle: '얍복강 나루터, 이스라엘이라는 새 이름',
    youthInsight: '두려운 형 에서와의 만남 전날 밤 홀로 남아 씨름하던 야곱이, 환도뼈가 위골된 채로 "하나님의 얼굴을 보았다" 고백하며 새 이름 이스라엘을 얻었습니다.',
    summary: '요단 동편 얍복강(자르카강) 협곡 굽이의 나루터 성읍으로, 족장 야곱의 씨름 사건과 훗날 북이스라엘 여로보암 왕의 성읍 재건이 기록된 곳입니다.',
    modernInfo: '요르단 툴룰 에드-다하브(자르카강 유역 고대 언덕 유적).',
  },

  // === Exodus / Exile / ANE (16) ===
  rameses: {
    elev: 12, zoom: 11.4, aliases: ['피-라암셋', 'Pi-Ramesses', '칸티르'],
    osis: 'Exod.12.37', eventTitle: '출애굽 대장정의 공식 출발지 라암셋',
    youthInsight: '벽돌을 굽던 고통의 노예 현장이자, 유월절 어린양의 피를 문설주에 바른 뒤 해방의 발걸음을 내디딘 시작점입니다.',
    summary: '나일 삼각주 동부 고센 땅에 자리한 애굽 신왕국 시대의 거대한 국고성이자 수도로, 출애굽 이스라엘 백성이 첫날 집결해 출발한 장소입니다.',
    modernInfo: '이집트 샤르키야 주 칸티르 인근 고고학 발굴지.',
  },
  pithom: {
    elev: 14, zoom: 11.4, aliases: ['텔 엘-마스쿠타', 'Tell el-Maskhuta'],
    osis: 'Exod.1.11', eventTitle: '강제 노역으로 쌓은 애굽 국고성 비돔',
    youthInsight: '제국의 야망을 위해 동원되던 노역의 땅이었지만, 하나님은 고통의 부르짖음을 들으시고 모세를 통해 새 역사를 여셨습니다.',
    summary: '라암셋과 함께 이스라엘 백성이 흙벽돌을 구워 건축한 나일 삼각주 동쪽 국고성(와디 투밀라트 통로)입니다.',
    modernInfo: '이집트 와디 투밀라트의 텔 엘-마스쿠타(또는 텔 에르-레타바 유력).',
  },
  'succoth-egypt': {
    elev: 18, zoom: 11.2, aliases: ['초막들', 'Succoth'],
    osis: 'Exod.12.37', eventTitle: '출애굽 첫날 밤을 보낸 장막 숙영지',
    youthInsight: '이름 뜻이 "장막(초막)들"입니다. 애굽의 벽돌집을 떠나 처음 광야 하늘 아래 천막을 친 날을 기억하려고 지금도 이스라엘은 초막절을 지킵니다.',
    summary: '라암셋을 떠난 이스라엘 백성이 첫 번째로 진을 친 동부 삼각주 변방의 숙영지입니다.',
    modernInfo: '이집트 와디 투밀라트 동단 일대(정확한 위치 학계 논의).',
  },
  marah: {
    elev: 25, zoom: 11.2, aliases: ['아인 하와라', 'Ain Hawara'],
    osis: 'Exod.15.23-Exod.15.25', eventTitle: '쓴 물을 단물로 바꾸신 여호와 라파',
    youthInsight: '홍해 기적의 노래가 끝나자마자 3일 만에 마주친 쓴 물 앞에서, 하나님은 원망하는 백성을 버리지 않고 "치료하는 여호와"로 자신을 드러내셨습니다.',
    summary: '홍해를 건넌 뒤 수르 광야 사흘 길을 걸어 마주한 쓴 샘으로, 하나님이 지시하신 나무를 던져 물이 달아진 사건의 현장입니다.',
    modernInfo: '이집트 시나이 서부 아인 하와라 일대(전통적 유력 후보지).',
  },
  elim: {
    elev: 20, zoom: 11.2, aliases: ['와디 가란델', 'Wadi Gharandel'],
    osis: 'Exod.15.27', eventTitle: '열두 물샘과 종려나무 일흔 그루의 쉼',
    youthInsight: '쓴 물(마라)에서 불과 수 km만 더 걸으면 하나님이 이미 예비해 두신 오아시스가 기다리고 있었습니다. 고난 직후에는 늘 예비된 쉼이 있습니다.',
    summary: '시나이 서부 해안길에 위치한 풍성한 오아시스 숙영지로, 이스라엘 열두 지파를 상징하는 샘 열둘과 종려나무 일흔 그루가 있었다고 기록됩니다.',
    modernInfo: '이집트 시나이 서부 와디 가란델 오아시스 전승지.',
  },
  rephidim: {
    elev: 640, zoom: 11.0, aliases: ['와디 페이란', 'Wadi Feiran'],
    osis: 'Exod.17.1-Exod.17.8', eventTitle: '반석의 생수와 손을 들어 올린 아말렉 승리',
    youthInsight: '모세의 손이 내려오면 밀리고 올라가면 이기는 전쟁 속에서, 아론과 훌이 양옆에서 팔을 받쳐 주었습니다. 공동체의 중보 기도가 승리의 비결입니다.',
    summary: '시내산 도착 직전 이스라엘이 진을 친 광야 골짜기로, 물이 없어 반석에서 샘을 얻고 아말렉과 맞서 여호와 닛시 제단을 세운 현장입니다.',
    modernInfo: '이집트 시나이 남부 와디 페이란 오아시스(전통적 유력 후보지).',
  },
  'ezion-geber': {
    elev: 10, zoom: 11.2, aliases: ['아카바만 항구', '텔 엘-켈레이페'],
    osis: '1Kgs.9.26', eventTitle: '솔로몬의 홍해 무역 함대 출항지',
    youthInsight: '내륙 산지 국가였던 이스라엘이 바다 끝 항구를 열고 오빌의 금과 향료를 실어 나른 솔로몬 시대의 글로벌 비전을 보여줍니다.',
    summary: '아카바만 최북단에 위치한 항구로, 출애굽 숙영지이자 솔로몬과 여호사밧 왕이 홍해 무역선을 띄운 전략 거점입니다.',
    modernInfo: '이스라엘 에일라트~요르단 아카바 만 북단(텔 엘-켈레이페 등 후보지).',
  },
  'mount-hor': {
    elev: 1320, zoom: 11.2, aliases: ['제벨 하룬', 'Jebel Harun'],
    osis: 'Num.20.22-Num.20.28', eventTitle: '대제사장 아론이 사명을 넘긴 산',
    youthInsight: '출애굽 세대의 맏형 아론이 다음 세대 엘르아살에게 대제사장 옷을 입혀 주고 평안히 눈을 감은, 세대 계승의 장엄한 능선입니다.',
    summary: '에돔 지경 경계에 솟은 산으로, 가데스를 떠난 이스라엘 앞에서 아론이 세상을 떠나며 제사장 직분을 아들 엘르아살에게 이어 준 곳입니다.',
    modernInfo: '이스라엘 남부·요르단 페트라 서쪽(자발 하룬 등 복수 유력 후보지).',
  },
  'beth-peor': {
    elev: 620, zoom: 11.4, aliases: ['모압 맞은편 골짜기'],
    osis: 'Deut.34.6', eventTitle: '모세가 안식한 모압 골짜기',
    youthInsight: '화려한 피라미드 무덤 대신 하나님이 직접 묻으신 아무도 모르는 골짜기. 인간의 영광보다 하나님 앞의 충성이 남긴 조용한 결말입니다.',
    summary: '느보산 인근 모압 땅 맞은편 골짜기로, 신명기 설교와 모세의 장사 기사가 마무리되는 구약 오경의 마지막 무대입니다.',
    modernInfo: '요르단 마다바 서쪽 느보산~사해 동북 계곡 일대.',
  },
  bozrah: {
    elev: 1090, zoom: 11.4, aliases: ['부세이라', 'Buseirah'],
    osis: 'Isa.63.1', eventTitle: '에돔 왕국의 붉은 바위 수도 보스라',
    youthInsight: '사해 동남쪽 높은 붉은 암석 고원에 세워진 옛 에돔 수도로, 하나님이 의의 용사처럼 구원을 이루실 것이라는 선지자 이사야의 웅장한 시에 등장합니다.',
    summary: '왕의 대로가 통과하는 에돔 산지의 옛 수도로, 아모스·이사야·예레미야 선지서의 심판과 구원 예언에서 상징적 도시로 거듭 언급됩니다.',
    modernInfo: '요르단 타필라 주 부세이라 유적.',
  },
  rabbah: {
    elev: 780, zoom: 11.2, aliases: ['랍바암몬', '빌라델비아', '암만'],
    osis: '2Sam.11.1', eventTitle: '암몬의 수도이자 우리야가 전사한 공성전',
    youthInsight: '왕으로서 전쟁터에 있어야 할 봄날, 다윗이 궁에 머문 한 번의 나태함이 얼마나 깊은 상처를 남겼는지 일깨워 주는 역사적 현장입니다.',
    summary: '요단 동편 암몬 자손의 수도(로마 시대 데가볼리 도시 필라델피아)로, 구약 다윗의 암몬 전투와 아모스·에스겔의 예언에 등장합니다.',
    modernInfo: '요르단의 수도 암만(시타델 언덕에 암몬·로마 유적 공존).',
  },
  carchemish: {
    elev: 350, zoom: 10.6, aliases: ['카르케미시', 'Jerablus'],
    osis: 'Jer.46.2', eventTitle: '고대 근동의 패권이 뒤바뀐 결전지',
    youthInsight: 'BC 605년 바벨론 느부갓네살이 애굽을 무너뜨리며 세계의 주인이 바뀌었습니다. 하나님은 제국들의 흥망까지 예레미야의 입으로 미리 말씀하셨습니다.',
    summary: '유프라테스강 상류 도하 지점의 전략 요새로, 요시야 왕의 므깃도 전사와 바벨론의 유다 포로기 개막을 결정지은 세계사적 전장입니다.',
    modernInfo: '튀르키예·시리아 국경 카르카미시(제라블루스) 고고학 유적.',
  },
  hamath: {
    elev: 310, zoom: 10.6, aliases: ['하마', 'Hama', '하맛 어귀'],
    osis: '1Kgs.8.65', eventTitle: '약속의 땅 북쪽 경계 기준점 하맛',
    youthInsight: '성경에서 "하맛 어귀에서 애굽 강까지"는 하나님이 허락하신 가장 넓은 평화와 회복의 지평선을 뜻합니다.',
    summary: '오론테스 강변의 유서 깊은 북시리아 성읍으로, 솔로몬 시대의 북쪽 경계와 에스겔의 회복 환상 경계선에 기준점으로 등장합니다.',
    modernInfo: '시리아 하마(오론테스 강의 대형 목조 수차 노리아로 유명).',
  },
  ecbatana: {
    elev: 1850, zoom: 10.2, aliases: ['하마단', 'Hamadan', '메대 도읍'],
    osis: 'Ezra.6.2', eventTitle: '고레스 칙령 두루마리가 발견된 메대 수도',
    youthInsight: '성전 재건이 중단될 위기에 처했을 때, 먼 이란 고원 왕궁 도서관에서 오래된 칙령 하나가 발견되며 하나님의 약속이 다시 움직였습니다.',
    summary: '메대·페르시아 제국의 여름 수도로, 에스라 시대에 다리오 왕의 명으로 성전 재건 칙령 원본이 보관·발견된 고원 도시입니다.',
    modernInfo: '이란 서부 하마단(해발 1,850m 자그로스 산맥 고원).',
  },
  memphis: {
    elev: 25, zoom: 10.6, aliases: ['놉', 'Noph', '멘네페르'],
    osis: 'Isa.19.13', eventTitle: '피라미드 아래 고대 애굽의 오랜 수도',
    youthInsight: '아프리카 최강의 문화·정치 중심지였지만, 선지자들은 화려한 신전보다 진정한 회개와 하나님께 돌아옴을 외쳤습니다.',
    summary: '나일 삼각주 남쪽 꼭짓점에 세워진 고대 애굽 수도로, 구약 성경에서 주로 "놉"이라 불리며 이사야·예레미야·에스겔의 예언에 등장합니다.',
    modernInfo: '이집트 카이로 남쪽 미트 라히나(람세스 2세 거상 야외 박물관).',
  },
  thebes: {
    elev: 78, zoom: 10.4, aliases: ['노아몬', '룩소르', 'No-Amon', 'Luxor'],
    osis: 'Nah.3.8', eventTitle: '나일 상류의 제국 도시 노아몬(테베)',
    youthInsight: '누구도 무너지지 않으리라 믿었던 대제국의 수도가 무너진 것처럼, 악과 폭력으로 세운 나라는 영원하지 않음을 나훔은 일깨웁니다.',
    summary: '나일강 상류 양안에 펼쳐진 이집트 신왕국의 수도(성경명 노아몬)로, 앗수르에 함락된 역사를 들어 니느웨 심판의 거울로 인용됩니다.',
    modernInfo: '이집트 룩소르(카르나크·룩소르 신전과 왕들의 계곡 유네스코 유산).',
  },

  // === NT / 7 Churches / Paul's Detailed Stops / Tarshish (31) ===
  smyrna: {
    elev: 25, zoom: 11.4, aliases: ['이즈미르', 'Izmir'],
    osis: 'Rev.2.8-Rev.2.10', eventTitle: '고난 속 칭찬만 받은 서머나 교회',
    youthInsight: '물질적으로는 가난하고 박해가 심했지만, 주님은 "실상은 네가 부요한 자"라고 위로하며 생명의 면류관을 약속하셨습니다. 일곱 교회 중 책망이 없는 두 교회 중 하나입니다.',
    summary: '에게해 동쪽 만의 번화한 항구 도시이자 소아시아 일곱 교회 중 두 번째 교회로, 훗날 속사도 폴리갑의 순교지로도 잘 알려져 있습니다.',
    modernInfo: '튀르키예 제3의 도시 이즈미르(고대 스미르나 아고라 유적).',
  },
  pergamum: {
    elev: 280, zoom: 11.4, aliases: ['베르가마', 'Bergama', '양피지'],
    osis: 'Rev.2.12-Rev.2.13', eventTitle: '황제 숭배의 심장에서 믿음을 지킨 버가모',
    youthInsight: '높은 아크로폴리스 위에 제우스 제단과 황제 신전이 솟아 있던 곳이지만, 안디바처럼 타협하지 않고 믿음을 지킨 성도들이 있었습니다.',
    summary: '소아시아 일곱 교회 중 세 번째 교회로, 양피지(parchment)의 발상지이자 20만 권 도서관으로 유명했던 로마 속주 아시아의 옛 수도입니다.',
    modernInfo: '튀르키예 베르가마(유네스코 세계문화유산 · 절벽 원형극장과 아스클레피온).',
  },
  thyatira: {
    elev: 95, zoom: 11.4, aliases: ['아크히사르', 'Akhisar'],
    osis: 'Rev.2.18', eventTitle: '루디아의 고향, 길드 도시 두아디라',
    youthInsight: '상인 조합(길드)에 가입해야 먹고살기 쉬웠던 도시에서, 신앙적 타협 없이 사랑과 믿음을 지키는 용기가 어떤 것인지 묻는 편지입니다.',
    summary: '소아시아 일곱 교회 중 네 번째 교회로, 염색·직조 산업이 발달했고 유럽 첫 회심자 루디아(행 16:14)의 출신지입니다.',
    modernInfo: '튀르키예 마니사 주 아크히사르(도심 테페 메자리 유적).',
  },
  sardis: {
    elev: 130, zoom: 11.4, aliases: ['사르트', 'Sart', '리디아 수도'],
    osis: 'Rev.3.1', eventTitle: '과거의 영광을 경고받은 사데 교회',
    youthInsight: '난공불락이라 자만하다 두 번이나 기습에 함락된 도시처럼, "살았다 하는 이름은 가졌으나 죽은 자"라는 말씀은 깨어 있는 믿음을 촉구합니다.',
    summary: '소아시아 일곱 교회 중 다섯 번째 교회로, 고대 리디아 왕국의 수도이자 최초의 금·은 주화 발행지로 유명했던 부유한 도시입니다.',
    modernInfo: '튀르키예 사르트(아르테미스 신전과 고대 대규모 회당 유적).',
  },
  philadelphia: {
    elev: 195, zoom: 11.4, aliases: ['알라셰히르', 'Alaşehir'],
    osis: 'Rev.3.7-Rev.3.8', eventTitle: '열린 문을 약속받은 빌라델비아 교회',
    youthInsight: '크고 화려하지 않아도 "적은 능력으로 내 말을 지키며 배반하지 않았다"는 칭찬을 들은 두 번째 책망 없는 교회입니다. 청년 세대의 소중한 모델입니다.',
    summary: '소아시아 일곱 교회 중 여섯 번째 교회로, 이름 뜻이 "형제 사랑"이며 잦은 지진 속에서도 신실하게 말씀을 지킨 공동체입니다.',
    modernInfo: '튀르키예 마니사 주 알라셰히르(비잔틴 시대 사도 요한 교회 기둥 유적).',
  },
  laodicea: {
    elev: 295, zoom: 11.4, aliases: ['라오디키아', '데니즐리'],
    osis: 'Rev.3.15-Rev.3.16', eventTitle: '미지근한 물과 문을 두드리시는 주님',
    youthInsight: '히에라볼리의 뜨거운 온천수도, 골로새의 시원한 냉수도 아닌 미지근한 수로물처럼 신앙이 식어 가던 부자 교회를 향해, 주님은 지금도 문 밖에서 두드리고 계십니다.',
    summary: '소아시아 일곱 교회 중 마지막 교회로, 금융·모직물·안약으로 막대한 부를 누렸으나 영적 자만에 빠졌다고 경고받은 리쿠스 계곡의 도시입니다.',
    modernInfo: '튀르키예 데니즐리 인근(파묵칼레 맞은편 대규모 고고학 복원 유적).',
  },
  colossae: {
    elev: 405, zoom: 11.4, aliases: ['호나즈', 'Honaz'],
    osis: 'Col.1.2', eventTitle: '골로새서의 무대, 만물 위의 그리스도',
    youthInsight: '바울이 직접 가 보진 못했지만 동역자 에바브라가 세운 교회를 향해, "만물이 그로 말미암고 그를 위하여 창조되었다"는 광대한 복음을 써 보냈습니다.',
    summary: '라오디게아에서 동쪽으로 약 17km 떨어진 리쿠스 계곡의 성읍으로, 차가운 샘물과 골로새서·빌레몬서의 수신 공동체로 유명합니다.',
    modernInfo: '튀르키예 데니즐리 주 호나즈 인근 미발굴 텔(언덕).',
  },
  hierapolis: {
    elev: 350, zoom: 11.4, aliases: ['파묵칼레', 'Pamukkale'],
    osis: 'Col.4.13', eventTitle: '하얀 석회 온천 절벽 위의 히에라볼리',
    youthInsight: '뜨거운 치유 온천으로 유명한 도시로, 바울의 옥중 서신에서 에바브라가 눈물로 기도하던 인근 교회 공동체 중 하나로 언급됩니다.',
    summary: '라오디게아 건너편 높은 석회붕 위에 자리한 온천·요양 도시로, 사도 빌립의 순교 전승과 로마 시대 원형극장이 보존되어 있습니다.',
    modernInfo: '튀르키예 파묵칼레(유네스코 세계문화유산 · 하얀 트래버틴 온천 지대).',
  },
  derbe: {
    elev: 1030, zoom: 11.0, aliases: ['케르티 휘위크', 'Kerti Höyük'],
    osis: 'Acts.14.20-Acts.14.21', eventTitle: '1차 전도여행의 동쪽 끝 전환점 더베',
    youthInsight: '루스드라에서 돌에 맞은 다음 날 걸어와 복음을 전하고 수많은 제자를 얻은 곳입니다. 그리고 지름길 대신 위험을 감수하며 왔던 교회들을 다시 돌았습니다.',
    summary: '바울의 1차 전도여행 내륙 최동단 도시로, 디모데와 동행했던 "더베 사람 가이오"(행 20:4)의 고향이기도 합니다.',
    modernInfo: '튀르키예 카라만 주 케르티 휘위크(비문으로 위치 확인).',
  },
  attalia: {
    elev: 30, zoom: 11.2, aliases: ['안탈리아', 'Antalya'],
    osis: 'Acts.14.25', eventTitle: '수리아 안디옥으로 귀환 출항한 앗달리아',
    youthInsight: '1차 전도여행의 험한 산길과 도시들을 모두 마친 뒤 마지막으로 말씀을 전하고 파송 교회 안디옥으로 배를 띄운 아름다운 항구입니다.',
    summary: '밤빌리아 해안의 주요 로마 항구로, 바울과 바나바가 버가에서 내려와 수리아 안디옥행 배에 오른 출항지입니다.',
    modernInfo: '튀르키예 지중해 휴양 도시 안탈리아(구시가지 칼레이치 로마 항구).',
  },
  seleucia: {
    elev: 18, zoom: 11.2, aliases: ['셀레우키아 피에리아', 'Samandağ'],
    osis: 'Acts.13.4', eventTitle: '세계 선교의 닻을 올린 외항 실루기아',
    youthInsight: '안디옥 교회의 기도와 파송을 가슴에 품고 지중해 수평선을 향해 첫 배의 돛을 올린 역사적인 출항 항구입니다.',
    summary: '수리아 안디옥에서 오론테스강 하구로 약 25km 내려온 외항으로, 바울의 1차 전도여행이 구브로 섬을 향해 실제로 출항한 항구입니다.',
    modernInfo: '튀르키예 하타이 주 사만다으 인근 체비클리(고대 티투스 터널 유적).',
  },
  assos: {
    elev: 120, zoom: 11.6, aliases: ['베흐람칼레', 'Behramkale'],
    osis: 'Acts.20.13-Acts.20.14', eventTitle: '바울이 홀로 걸어 내려간 고독한 산길',
    youthInsight: '동역자들을 먼저 배에 태워 보내고 30km 넘는 해안 산길을 혼자 걸었습니다. 긴 사역의 끝자락에서 하나님과 독대하던 귀한 침묵의 시간이었습니다.',
    summary: '드로아 남쪽 에게해 연안 언덕 위의 고대 항구 도시로, 바울의 3차 귀환길에 육로로 걸어와 배에 합류한 곳입니다.',
    modernInfo: '튀르키예 차나칼레 주 베흐람칼레(절벽 위 아테나 신전 유적).',
  },
  mitylene: {
    elev: 15, zoom: 11.2, aliases: ['미틸리니', '레스보스'],
    osis: 'Acts.20.14', eventTitle: '레스보스 섬 기항지 미둘레네',
    youthInsight: '오순절 전에 예루살렘에 닿으려 서두르던 3차 귀환 항해 중 하룻밤 닻을 내리고 숨을 고른 에게해 섬 항구입니다.',
    summary: '에게해 북동부 레스보스 섬의 중심 항구로, 앗소에서 출항한 바울 일행이 하룻밤 머문 기항지입니다.',
    modernInfo: '그리스 레스보스 섬 주도 미틸리니 항구.',
  },
  samos: {
    elev: 20, zoom: 11.2, aliases: ['사모스 섬', 'Samos Island'],
    osis: 'Acts.20.15', eventTitle: '에베소 앞바다 에게해 경유지 사모',
    youthInsight: '에베소를 지척에 두고도 시간이 늦어질까 봐 바다로 비켜 지나간 선택에서, 사명에 집중하는 바울의 결단이 읽힙니다.',
    summary: '에베소 서쪽 앞바다에 떠 있는 에게해의 섬으로, 미둘레네에서 밀레도로 내려가는 항로 중 스쳐 정박한 곳입니다.',
    modernInfo: '그리스 사모스 섬(수학자 피타고라스의 고향).',
  },
  cos: {
    elev: 12, zoom: 11.2, aliases: ['코스 섬', 'Kos'],
    osis: 'Acts.21.1', eventTitle: '밀레도 이별 다음 날 닿은 섬 고스',
    youthInsight: '눈물로 장로들을 끌어안고 떠난 바로 다음 날 순풍을 타고 도달한 아름다운 섬 항구입니다.',
    summary: '에게해 남동부 도데카네사 제도의 섬으로, 바울의 3차 귀환 항해가 밀레도를 떠난 뒤 하루 만에 도착한 기항지입니다.',
    modernInfo: '그리스 코스 섬(고대 의학자 히포크라테스의 고향).',
  },
  rhodes: {
    elev: 18, zoom: 11.0, aliases: ['로도스 섬', 'Rhodes Island'],
    osis: 'Acts.21.1', eventTitle: '지중해 교차로 해상 요충지 로도',
    youthInsight: '고대 7대 불가사의 거상이 섰던 국제 무역항으로, 복음의 발걸음이 당시 세계의 가장 번화한 고속도로를 따라 이동했음을 보여줍니다.',
    summary: '에게해와 동지중해가 만나는 전략적 섬 항구로, 바울의 3차 귀환길에 고스 다음 날 들른 곳입니다.',
    modernInfo: '그리스 로도스 섬(유네스코 세계문화유산 구시가지 성벽).',
  },
  patara: {
    elev: 15, zoom: 11.2, aliases: ['파타라', 'Patara'],
    osis: 'Acts.21.1-Acts.21.2', eventTitle: '원양 큰 배로 갈아탄 루기아 항구 바다라',
    youthInsight: '연안 작은 배에서 페니키아로 직항하는 원양 곡물선으로 갈아타며 지중해 외해 항해가 본격 시작된 환승 항구입니다.',
    summary: '소아시아 남서부 루기아의 주요 항구로, 바울이 3차 귀환길에 두로행 큰 배를 구해 탑승한 곳입니다.',
    modernInfo: '튀르키예 안탈리아 주 파타라 유적(아름다운 모래 해변과 로마 등대 유적).',
  },
  myra: {
    elev: 12, zoom: 11.2, aliases: ['뎀레', 'Demre'],
    osis: 'Acts.27.5-Acts.27.6', eventTitle: '로마행 곡물선으로 갈아탄 무라 항구',
    youthInsight: '죄수였지만 로마로 향하는 제국 최대의 알렉산드리아 곡물선에 오르게 하신 하나님의 세밀한 섭리의 환승지입니다.',
    summary: '소아시아 남부 루기아의 항구 도시로, 백부장 율리오가 로마로 가는 알렉산드리아 배를 만나 바울 일행을 옮겨 태운 곳입니다.',
    modernInfo: '튀르키예 안탈리아 주 뎀레(바위 절벽 무덤과 원형극장 유적).',
  },
  cnidus: {
    elev: 25, zoom: 11.2, aliases: ['크니도스', 'Knidos'],
    osis: 'Acts.27.7', eventTitle: '맞바람이 항로를 꺾어 놓은 그니도 곶',
    youthInsight: '순탄할 줄 알았던 항해가 맞바람을 만나 남쪽 크레타로 크게 우회하기 시작한, 유라굴로 광풍의 서막이 열린 곳입니다.',
    summary: '소아시아 남서단 곶의 쌍둥이 항구 도시로, 바울 일행이 더디 항해하다 역풍 때문에 남쪽으로 뱃머리를 돌린 지점입니다.',
    modernInfo: '튀르키예 다트차 반도 서단 크니도스 유적.',
  },
  salmone: {
    elev: 35, zoom: 10.8, aliases: ['크레타 동단 곶', 'Cape Sidero'],
    osis: 'Acts.27.7', eventTitle: '바람을 피해 돌아간 크레타 동쪽 곶',
    youthInsight: '거친 북동풍을 피하려 크레타 섬 남쪽 그늘을 따라 간신히 항해한 실제 지중해 기상 현장이 사도행전에 정확히 기록되어 있습니다.',
    summary: '크레타 섬 동쪽 끝에 뾰족하게 솟은 곶으로, 바울의 압송선이 바람을 가리기 위해 섬 남쪽으로 끼고 돈 기준점입니다.',
    modernInfo: '그리스 크레타 섬 동북단 시데로 곶.',
  },
  neapolis: {
    elev: 18, zoom: 11.6, aliases: ['카발라', 'Kavala'],
    osis: 'Acts.16.11', eventTitle: '복음이 유럽 땅을 처음 밟은 항구 네압볼리',
    youthInsight: '마게도냐인의 환상을 따라 드로아를 출발한 배가 순풍으로 단 이틀 만에 닿아, 유럽 선교 역사가 첫 발자국을 찍은 항구입니다.',
    summary: '빌립보의 외항으로 에그나티아 가도의 동쪽 출발 거점이며, 바울의 2차·3차 전도여행 때 유럽 관문으로 이용되었습니다.',
    modernInfo: '그리스 북부 항구 도시 카발라(로마 수로와 옛 항구 성채).',
  },
  amphipolis: {
    elev: 35, zoom: 11.4, aliases: ['암피폴리스'],
    osis: 'Acts.17.1', eventTitle: '에그나티아 가도의 큰 다리 도시 암비볼리',
    youthInsight: '빌립보에서 하루 걸음(약 50km)마다 놓인 로마 간선도로를 따라 데살로니가로 향하던 바울의 힘찬 행보가 묻어 있습니다.',
    summary: '스트리몬강이 감싸 흐르는 마게도냐 주요 도시로, 바울이 빌립보를 떠나 데살로니가로 갈 때 통과한 에그나티아 가도 요충지입니다.',
    modernInfo: '그리스 마케도니아 암피폴리스 유적(고대 석조 사자상 보존).',
  },
  apollonia: {
    elev: 70, zoom: 11.4, aliases: ['아폴로니아'],
    osis: 'Acts.17.1', eventTitle: '데살로니가 직전 역참 도시 아볼로니아',
    youthInsight: '로마 제국의 잘 닦인 돌길(에그나티아 가도) 위에서 하루 약 45~50km씩 걸어 복음을 실어 나른 선교사의 체력과 열정이 느껴집니다.',
    summary: '암비볼리와 데살로니가 사이에 놓인 마게도냐 역참 도시로, 사도행전 17:1에 바울의 경유지로 기록되어 있습니다.',
    modernInfo: '그리스 테살로니키 현 볼비 호수 남쪽 네아 아폴로니아.',
  },
  cenchreae: {
    elev: 8, zoom: 11.8, aliases: ['켕크레아이', '뵈뵈의 교회'],
    osis: 'Rom.16.1', eventTitle: '로마서를 들고 떠난 뵈뵈 집사의 항구',
    youthInsight: '인류사에 길이 남을 명서신 로마서를 품에 안고 바다를 건넌 여성 집사 뵈뵈가 섬겼던, 작지만 결정적인 항구 교회입니다.',
    summary: '고린도의 동쪽(사로닉만) 항구로, 바울이 2차 귀환 때 서원하며 머리를 깎았고 뵈뵈 집사가 섬겼던 초대교회가 자리했습니다.',
    modernInfo: '그리스 코린트 만 동쪽 케크리에스(물속에 잠긴 고대 항구 유적).',
  },
  syracuse: {
    elev: 14, zoom: 11.0, aliases: ['시라쿠사', 'Siracusa'],
    osis: 'Acts.28.12', eventTitle: '멜리데 난파 후 사흘 머문 시칠리아 항구',
    youthInsight: '2주간 광풍 속에서 배를 잃고 섬에서 겨울을 보낸 뒤, 새 배로 마침내 이탈리아 문턱까지 다가온 감격의 정박지입니다.',
    summary: '시칠리아 섬 동남쪽의 유서 깊은 대항구로, 바울 일행이 멜리데를 떠나 로마로 향하는 길에 사흘 머문 곳입니다.',
    modernInfo: '이탈리아 시칠리아 시라쿠사(유네스코 세계문화유산 · 오르티자 구시가지).',
  },
  rhegium: {
    elev: 15, zoom: 11.2, aliases: ['레조 칼라브리아', 'Reggio Calabria'],
    osis: 'Acts.28.13', eventTitle: '이탈리아 본토 남단, 메시나 해협 레기온',
    youthInsight: '하루 만에 순풍인 남풍이 불어와 나폴리 만(보디올)으로 단숨에 올라간, 긴 항해의 마지막 전환점이었습니다.',
    summary: '이탈리아 반도 남서단 메시나 해협을 마주한 항구로, 수라구사에서 뱃머리를 돌려 하루 머문 뒤 남풍을 기다려 출항했습니다.',
    modernInfo: '이탈리아 남부 레조 칼라브리아 항구 도시.',
  },
  'forum-of-appius': {
    elev: 12, zoom: 11.4, aliases: ['아피우스 광장', '포로 아피오'],
    osis: 'Acts.28.15', eventTitle: '아피아 가도에서 맞은 첫 마중의 위로',
    youthInsight: '로마에서 65km나 걸어 내려온 이름 없는 형제들을 본 순간, 묶인 채 걸어온 바울이 "하나님께 감사하고 담대한 마음을 얻었다"고 기록됩니다.',
    summary: '로마 남쪽 아피아 가도(Via Appia)의 시장 역참으로, 로마 교인들이 바울을 마중하러 먼 길을 걸어 내려온 감동적인 만남의 현장입니다.',
    modernInfo: '이탈리아 라치오 주 보르고 파이티(옛 아피아 가도 43마일 지점).',
  },
  'three-taverns': {
    elev: 68, zoom: 11.4, aliases: ['트레스 타베르나이', 'Tres Tabernae'],
    osis: 'Acts.28.15', eventTitle: '로마 입성 직전 두 번째 환영의 역참 삼관',
    youthInsight: '압비오 광장에 이어 다시 한 무리의 성도들이 마중 나와 준 덕분에, 제국 수도의 법정 앞에서도 바울의 발걸음은 외롭지 않았습니다.',
    summary: '로마 남쪽 약 48km 지점의 아피아 가도 역참("세 개의 여관")으로, 로마 형제들이 바울 일행을 맞이한 두 번째 장소입니다.',
    modernInfo: '이탈리아 라치오 주 치스테르나 디 라티나 인근 고대 역참 터.',
  },
  nicopolis: {
    elev: 20, zoom: 11.2, aliases: ['승리의 도시', 'Nikopolis'],
    osis: 'Titus.3.12', eventTitle: '바울이 겨울 사역을 계획한 니고볼리',
    youthInsight: '아우구스투스 황제가 악티움 해전 승리를 기념해 세운 "승리의 도시"로, 바울은 그곳에서도 디도와 함께 겨울을 나며 새 선교를 준비했습니다.',
    summary: '그리스 북서부 이오니아해 연안 항구 도시로, 바울이 디도서에서 겨울을 보내기로 작정하고 디도를 부른 곳입니다.',
    modernInfo: '그리스 프레베자 북쪽 니코폴리스 대형 고고학 유적.',
  },
  alexandria: {
    elev: 7, zoom: 10.6, aliases: ['이집트 알렉산드리아', '아볼로의 고향'],
    osis: 'Acts.18.24', eventTitle: '학자 아볼로의 고향이자 곡물선의 출항지',
    youthInsight: '당대 최고 도서관과 학문이 모이던 지중해 제2의 도시 출신 아볼로가, 브리스길라와 아굴라에게 복음을 더 정확히 배우고 겸손히 쓰임받았습니다.',
    summary: '나일 삼각주 서쪽에 알렉산더 대왕이 세운 대항구로, 성경에 능한 아볼로의 고향이자 로마로 곡물을 실어 나르던 대형 상선의 모항입니다.',
    modernInfo: '이집트 북부 지중해 제2의 도시 알렉산드리아.',
  },
  tarshish: {
    elev: 18, zoom: 9.2, aliases: ['타르테소스', 'Tartessos', '우엘바', '서바나'],
    osis: 'Jonah.1.3', eventTitle: '니느웨 정반대편, 세상 끝으로 향한 도피지',
    youthInsight: '하나님이 보내신 동쪽 니느웨(약 850km)의 정반대, 서쪽 지중해 끝(약 3,800km)으로 도망하려던 요나의 마음이 지구본 위에서 생생하게 보입니다. 로마서 15장의 서바나(스페인) 비전과도 연결됩니다.',
    summary: '구약에서 은·철·주석·납의 해상 무역지로 반복 언급되는 서쪽 끝 땅입니다. OpenBible.info 1위 유력 학설은 스페인 남부 타르테소스(우엘바·카디스 연안)이며, 사르데냐·카르타고·길리기아 설 등 복수 가설이 학계에 공존해 신뢰도를 probable로 표기합니다.',
    modernInfo: '스페인 남부 안달루시아 우엘바·카디스 연안(타르테소스 유력 후보지 · 사르데냐/카르타고 설 병기).',
  },
};

const candidates = JSON.parse(fs.readFileSync(CANDIDATES_PATH, 'utf8'));
const regionFiles = {
  'israel-core': path.join(ROOT, 'src/data/places/israel-core.json'),
  'exodus-mesopotamia': path.join(ROOT, 'src/data/places/exodus-mesopotamia.json'),
  'roman-empire': path.join(ROOT, 'src/data/places/roman-empire.json'),
};

const loaded = {};
for (const [region, fp] of Object.entries(regionFiles)) {
  loaded[region] = JSON.parse(fs.readFileSync(fp, 'utf8'));
}

let added = 0;
let skipped = 0;

for (const c of candidates) {
  const targetArr = loaded[c.region];
  if (!targetArr) throw new Error(`Unknown region ${c.region} for ${c.id}`);
  if (targetArr.some((p) => p.id === c.id)) {
    skipped += 1;
    continue;
  }
  const m = META[c.id];
  if (!m) throw new Error(`Missing META for candidate ${c.id}`);

  const distKm = Math.round(haversineKm(JERUSALEM.lat, JERUSALEM.lng, c.lat, c.lng));
  const elevNote =
    m.elev < 0
      ? `해저 약 ${Math.abs(m.elev)}m`
      : `해발 약 ${m.elev.toLocaleString('en-US')}m`;
  const scaleCompare =
    distKm < 3
      ? `예루살렘 바로 인근 (${koreaAnalogy(distKm)})`
      : `예루살렘에서 직선 약 ${distKm.toLocaleString('en-US')}km (${koreaAnalogy(distKm)})`;

  const placeObj = {
    id: c.id,
    nameKo: c.nameKo,
    nameEn: c.nameEn,
    aliases: m.aliases,
    region: c.region,
    era: c.era,
    category: c.category,
    lat: c.lat,
    lng: c.lng,
    elevationNote: elevNote,
    elevationMeters: m.elev,
    scaleCompare,
    youthInsight: m.youthInsight,
    camera: { zoom: m.zoom, pitch: 56, bearing: 0 },
    summary: m.summary,
    modernInfo: m.modernInfo,
    reviewStatus: 'verified',
    certainty: c.certainty,
    verses: [
      {
        id: `${c.id}-v1`,
        reference: c.verses[0].reference,
        osis: m.osis,
        translation: 'SUMMARY',
        eventTitle: m.eventTitle,
        text: c.summary,
      },
    ],
  };
  targetArr.push(placeObj);
  added += 1;
}

for (const [region, fp] of Object.entries(regionFiles)) {
  fs.writeFileSync(fp, `${JSON.stringify(loaded[region], null, 2)}\n`, 'utf8');
  console.log(`[promote-m31] ${region}: ${loaded[region].length} places`);
}
console.log(`[promote-m31] added=${added}, skipped=${skipped}`);
