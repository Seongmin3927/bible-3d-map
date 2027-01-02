/**
 * Prepares ~76 OT/NT-balanced biblical place expansion candidates (including Tarshish)
 * from official OpenBible.info Bible-Geocoding-Data (CC BY 4.0) without modifying the
 * active 60 places in src/data/places/*.json.
 *
 * Outputs:
 *   - docs/plans/openbible_candidates.json
 *   - docs/plans/openbible_expansion_catalog.md
 *
 * Usage:
 *   node scripts/prepare-openbible-places.mjs [path-to-openbible_ancient.jsonl]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_JSON = path.join(ROOT, 'docs/plans/openbible_candidates.json');
const OUT_MD = path.join(ROOT, 'docs/plans/openbible_expansion_catalog.md');
const OPENBIBLE_URL =
  'https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/main/data/ancient.jsonl';

// Curated 77-place OT/NT-balanced expansion roster (30 OT Israel + 16 Exodus/ANE + 31 NT/7 Churches/Paul/Tarshish)
const CANDIDATE_SPECS = [
  // === 1. OT Israel Core / Philistia / David / Galilee (~30) ===
  { id: 'megiddo', ob: 'Megiddo', nameKo: '므깃도', nameEn: 'Megiddo', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '열왕기상 9:15', note: '이스르엘 평야의 전략 요충지, 솔로몬 병거성 · 아마겟돈(계 16:16)의 배경' },
  { id: 'hazor', ob: 'Hazor', nameKo: '하솔', nameEn: 'Hazor', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '여호수아 11:10', note: '갈릴리 북쪽 가나안 최대 성읍, 여호수아 북부 정복 핵심 현장' },
  { id: 'samaria', ob: 'Samaria', nameKo: '사마리아', nameEn: 'Samaria', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '열왕기상 16:24', note: '북이스라엘 수도, 아합·엘리사 사역 및 사도행전 8장 빌립의 전도 현장' },
  { id: 'gilgal', ob: 'Gilgal', nameKo: '길갈', nameEn: 'Gilgal', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '여호수아 4:19-20', note: '요단 도하 직후 열두 기념 돌을 세우고 유월절을 지킨 이스라엘 첫 진영' },
  { id: 'adullam', ob: 'Adullam', nameKo: '아둘람', nameEn: 'Adullam', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'wilderness', verseRef: '사무엘상 22:1-2', note: '사울을 피한 다윗이 굴에 머물며 환난 당한 자들의 공동체를 이룬 곳' },
  { id: 'gibeon', ob: 'Gibeon', nameKo: '기브온', nameEn: 'Gibeon', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '여호수아 10:12', note: '해가 머문 전투와 솔로몬이 일천번제 후 지혜를 구한 산당 성읍' },
  { id: 'mizpah', ob: 'Mizpah', nameKo: '미스바', nameEn: 'Mizpah', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사무엘상 7:5-6', note: '사무엘이 온 이스라엘을 모아 회개 대성회를 연 베냐민 산지 성읍' },
  { id: 'aphek', ob: 'Aphek', nameKo: '아벡', nameEn: 'Aphek', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '사무엘상 4:1', note: '해안길 요충지, 언약궤 탈취 전쟁 현장 · 신약 안디바드리(행 23:31)' },
  { id: 'tyre', ob: 'Tyre', nameKo: '두로', nameEn: 'Tyre', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '마가복음 7:24', note: '페니키아 무역 항구, 히람 왕의 백향목 지원 · 예수님 수로보니게 여인 치유' },
  { id: 'sidon', ob: 'Sidon', nameKo: '시돈', nameEn: 'Sidon', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '사도행전 27:3', note: '페니키아 고대 항구, 바울의 로마 압송 항해 첫 기항지' },
  { id: 'zarephath', ob: 'Zarephath', nameKo: '사르밧', nameEn: 'Zarephath', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '열왕기상 17:9', note: '가뭄 속 엘리야가 과부의 가루통과 기름병 기적을 행한 이방 마을' },
  { id: 'ashdod', ob: 'Ashdod', nameKo: '아스돗', nameEn: 'Ashdod', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'city', verseRef: '사무엘상 5:1', note: '블레셋 5대 도시, 다곤 신당 사건 · 빌립이 에디오피아 내시 후 도착한 곳(행 8:40)' },
  { id: 'ashkelon', ob: 'Ashkelon', nameKo: '아스글론', nameEn: 'Ashkelon', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사사기 14:19', note: '블레셋 5대 해안 성읍, 삼손과 다윗의 애가에 등장' },
  { id: 'ekron', ob: 'Ekron', nameKo: '에그론', nameEn: 'Ekron', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사무엘상 5:10', note: '블레셋 내륙 최북단 방백 도시, 언약궤 이동 경로' },
  { id: 'gath', ob: 'Gath', nameKo: '가드', nameEn: 'Gath', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사무엘상 17:4', note: '골리앗의 고향이자 다윗이 잠시 망명했던 블레셋 도시(텔 에스 사피)' },
  { id: 'beth-shemesh', ob: 'Beth-shemesh', nameKo: '벳세메스', nameEn: 'Beth-shemesh', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사무엘상 6:12-13', note: '블레셋에서 돌려보낸 언약궤가 소렉 골짜기를 따라 도착한 마을' },
  { id: 'beth-shan', ob: 'Beth-shan', nameKo: '벳산', nameEn: 'Beth-shan', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사무엘상 31:10', note: '사울 왕과 아들들의 시신이 성벽에 매달린 요단 계곡 교차로 성읍' },
  { id: 'jezreel', ob: 'Jezreel', nameKo: '이스르엘', nameEn: 'Jezreel', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '열왕기상 21:1', note: '아합의 겨울 궁전과 나봇의 포도원이 있던 북이스라엘 평야 성읍' },
  { id: 'shunem', ob: 'Shunem', nameKo: '수넴', nameEn: 'Shunem', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '열왕기하 4:8', note: '엘리사가 수넴 여인의 아들을 살린 이스르엘 평야 북쪽 마을' },
  { id: 'endor', ob: 'En-dor', nameKo: '엔돌', nameEn: 'Endor', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '사무엘상 28:7', note: '사울이 길보아 전투 전날 밤 신접한 여인을 찾았던 마을' },
  { id: 'mount-gilboa', ob: 'Mount Gilboa', nameKo: '길보아산', nameEn: 'Mount Gilboa', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'mountain', verseRef: '사무엘상 31:1', note: '사울과 요나단이 블레셋과의 전투에서 전사한 산악 능선' },
  { id: 'mount-gerizim', ob: 'Mount Gerizim', nameKo: '그리심산', nameEn: 'Mount Gerizim', group: 'ot-israel', region: 'israel-core', era: 'both', category: 'mountain', verseRef: '신명기 27:12', note: '세겜 남쪽 축복의 산 · 사마리아 여인이 예배 장소로 언급(요 4:20)' },
  { id: 'mount-ebal', ob: 'Mount Ebal', nameKo: '에발산', nameEn: 'Mount Ebal', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'mountain', verseRef: '여호수아 8:30', note: '세겜 북쪽 저주의 산, 여호수아가 율법비를 새기고 제단을 쌓은 곳' },
  { id: 'nain', ob: 'Nain', nameKo: '나인', nameEn: 'Nain', group: 'ot-israel', region: 'israel-core', era: 'new-testament', category: 'city', verseRef: '누가복음 7:11-15', note: '예수님이 과부의 외아들을 살리신 갈릴리 남쪽 작은 마을' },
  { id: 'magdala', ob: 'Magdala', nameKo: '막달라', nameEn: 'Magdala', group: 'ot-israel', region: 'israel-core', era: 'new-testament', category: 'city', verseRef: '누가복음 8:2', note: '막달라 마리아의 고향, 갈릴리 서안의 번화한 어업 도시' },
  { id: 'bethsaida', ob: 'Bethsaida', nameKo: '벳새다', nameEn: 'Bethsaida', group: 'ot-israel', region: 'israel-core', era: 'new-testament', category: 'city', verseRef: '요한복음 1:44', note: '베드로·안드레·빌립의 고향이자 시각장애인 치유 현장' },
  { id: 'chorazin', ob: 'Chorazin', nameKo: '고라신', nameEn: 'Chorazin', group: 'ot-israel', region: 'israel-core', era: 'new-testament', category: 'city', verseRef: '마태복음 11:21', note: '가버나움·벳새다와 함께 복음 삼각지대를 이룬 갈릴리 북쪽 현무암 마을' },
  { id: 'bethany', ob: 'Bethany', nameKo: '베다니', nameEn: 'Bethany', group: 'ot-israel', region: 'israel-core', era: 'new-testament', category: 'city', verseRef: '요한복음 11:1', note: '감람산 동편 나사로·마르다·마리아의 마을, 부활과 승천의 무대' },
  { id: 'lydda', ob: 'Lod', nameKo: '룻다', nameEn: 'Lydda (Lod)', group: 'ot-israel', region: 'israel-core', era: 'new-testament', category: 'city', verseRef: '사도행전 9:32-35', note: '베드로가 8년간 중풍으로 누운 애니아를 일으킨 해안 평야 성읍' },
  { id: 'peniel', ob: 'Penuel', nameKo: '브니엘', nameEn: 'Peniel (Penuel)', group: 'ot-israel', region: 'israel-core', era: 'old-testament', category: 'city', verseRef: '창세기 32:30', note: '얍복강 나루터, 야곱이 하나님과 씨름 후 \'이스라엘\' 이름을 받은 곳' },

  // === 2. Exodus / Exile / Ancient Near East (~16) ===
  { id: 'rameses', ob: 'Rameses', nameKo: '라암셋', nameEn: 'Rameses', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '출애굽기 12:37', note: '나일 삼각주 동부 출애굽 공식 출발 집결지(피-라암셋)' },
  { id: 'pithom', ob: 'Pithom', nameKo: '비돔', nameEn: 'Pithom', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '출애굽기 1:11', note: '이스라엘 백성이 강제 노역으로 건축한 애굽 국고성' },
  { id: 'succoth-egypt', ob: 'Succoth', nameKo: '숙곳 (애굽)', nameEn: 'Succoth (Egypt)', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'wilderness', verseRef: '출애굽기 12:37', note: '라암셋을 떠난 이스라엘 백성의 첫 번째 숙영지' },
  { id: 'marah', ob: 'Marah', nameKo: '마라', nameEn: 'Marah', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'water', verseRef: '출애굽기 15:23-25', note: '쓴 물이 단물로 변하며 치유하시는 여호와 라파가 선포된 샘' },
  { id: 'elim', ob: 'Elim', nameKo: '엘림', nameEn: 'Elim', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'water', verseRef: '출애굽기 15:27', note: '물샘 열둘과 종려나무 일흔 그루가 있던 시나이 광야 오아시스' },
  { id: 'rephidim', ob: 'Rephidim', nameKo: '르비딤', nameEn: 'Rephidim', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'wilderness', verseRef: '출애굽기 17:1-8', note: '호렙 반석의 샘물 기적과 아말렉 전투(여호와 닛시)의 현장' },
  { id: 'ezion-geber', ob: 'Ezion-geber', nameKo: '에시온게벨', nameEn: 'Ezion-geber', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '열왕기상 9:26', note: '아카바만 최북단 솔로몬의 무역 함대 출항 항구' },
  { id: 'mount-hor', ob: 'Mount Hor', nameKo: '호르산', nameEn: 'Mount Hor', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'mountain', verseRef: '민수기 20:22-28', note: '에돔 지경 경계에서 아론이 제사장 직분을 엘르아살에게 물려주고 눈 감은 산' },
  { id: 'beth-peor', ob: 'Beth-peor', nameKo: '벳브올', nameEn: 'Beth-peor', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'region', verseRef: '신명기 34:6', note: '모세가 느보산에서 숨진 뒤 묻힌 모압 맞은편 골짜기' },
  { id: 'bozrah', ob: 'Bozrah', nameKo: '보스라', nameEn: 'Bozrah', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '이사야 63:1', note: '에돔 왕국의 옛 수도, 왕의 대로가 지나가는 고원 성읍' },
  { id: 'rabbah', ob: 'Rabbah', nameKo: '랍바 (암몬)', nameEn: 'Rabbah', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '사무엘하 11:1', note: '암몬 자손의 수도(현 암만), 우리야가 전사한 공성전 현장' },
  { id: 'carchemish', ob: 'Carchemish', nameKo: '갈그미스', nameEn: 'Carchemish', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '예레미야 46:2', note: '유프라테스 상류 요충지, 바벨론이 애굽을 물리쳐 패권이 바뀐 전투지' },
  { id: 'hamath', ob: 'Hamath', nameKo: '하맛', nameEn: 'Hamath', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '열왕기상 8:65', note: '오론테스 강변 성읍, 성경에서 약속의 땅 북쪽 경계 기준점' },
  { id: 'ecbatana', ob: 'Ecbatana', nameKo: '악메다', nameEn: 'Ecbatana', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '에스라 6:2', note: '메대 도읍, 고레스 칙령 두루마리가 발견되어 성전 재건이 재확정된 곳' },
  { id: 'memphis', ob: 'Memphis', nameKo: '멤피스 (놉)', nameEn: 'Memphis (Noph)', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '이사야 19:13', note: '고대 애굽의 오랜 수도, 선지자들이 심판과 회개를 선포한 도시' },
  { id: 'thebes', ob: 'Thebes', nameKo: '테베 (노아몬)', nameEn: 'Thebes (No-Amon)', group: 'exodus-ane', region: 'exodus-mesopotamia', era: 'old-testament', category: 'city', verseRef: '나훔 3:8', note: '나일 상류의 강대 도시로, 니느웨 심판의 비유로 언급된 곳' },

  // === 3. NT / 7 Churches of Revelation / Paul's Detailed Stops / Tarshish (~31) ===
  { id: 'smyrna', ob: 'Smyrna', nameKo: '서머나', nameEn: 'Smyrna', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '요한계시록 2:8-10', note: '소아시아 일곱 교회 중 하나, 고난 속에서도 죽도록 충성하라 격려받은 교회' },
  { id: 'pergamum', ob: 'Pergamum', nameKo: '버가모', nameEn: 'Pergamum', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '요한계시록 2:12-13', note: '소아시아 일곱 교회, 사탄의 권좌가 언급된 로마 황제 숭배 중심지' },
  { id: 'thyatira', ob: 'Thyatira', nameKo: '두아디라', nameEn: 'Thyatira', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '요한계시록 2:18', note: '자색 옷감 장수 루디아의 고향이자 소아시아 일곱 교회 중 하나' },
  { id: 'sardis', ob: 'Sardis', nameKo: '사데', nameEn: 'Sardis', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '요한계시록 3:1', note: '소아시아 일곱 교회, \'살았다 하는 이름은 가졌으나 죽은 자\'라 책망받은 곳' },
  { id: 'philadelphia', ob: 'Philadelphia', nameKo: '빌라델비아', nameEn: 'Philadelphia', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '요한계시록 3:7-8', note: '소아시아 일곱 교회, 작은 능력에도 열린 문을 약속받은 신실한 교회' },
  { id: 'laodicea', ob: 'Laodicea', nameKo: '라오디게아', nameEn: 'Laodicea', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '요한계시록 3:15-16', note: '소아시아 일곱 교회, 온천·냉수 수로 사이 \'미지근한 믿음\' 경고를 받은 도시' },
  { id: 'colossae', ob: 'Colossae', nameKo: '골로새', nameEn: 'Colossae', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '골로새서 1:2', note: '에바브라가 복음을 전하고 바울이 옥중서신을 보낸 리쿠스 계곡 성읍' },
  { id: 'hierapolis', ob: 'Hierapolis', nameKo: '히에라볼리', nameEn: 'Hierapolis', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '골로새서 4:13', note: '라오디게아 건너편 온천 도시(현 파묵칼레), 골로새와 함께 언급' },
  { id: 'derbe', ob: 'Derbe', nameKo: '더베', nameEn: 'Derbe', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 14:20-21', note: '바울 1차 전도여행 내륙 최동단 도시, 많은 제자를 세운 뒤 귀환' },
  { id: 'attalia', ob: 'Attalia', nameKo: '앗달리아', nameEn: 'Attalia', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 14:25', note: '1차 전도여행 귀환길에 안디옥행 배를 탄 밤빌리아 항구(현 안탈리아)' },
  { id: 'seleucia', ob: 'Seleucia', nameKo: '실루기아', nameEn: 'Seleucia', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 13:4', note: '수리아 안디옥의 외항, 바울과 바나바가 구브로행 배에 오른 출항지' },
  { id: 'assos', ob: 'Assos', nameKo: '앗소', nameEn: 'Assos', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 20:13-14', note: '3차 귀환길에 바울이 홀로 걸어서 내려와 동행 배에 합류한 항구' },
  { id: 'mitylene', ob: 'Mitylene', nameKo: '미둘레네', nameEn: 'Mitylene', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 20:14', note: '레스보스 섬 중심 항구, 3차 귀환 항해 중 하룻밤 정박지' },
  { id: 'samos', ob: 'Samos', nameKo: '사모', nameEn: 'Samos', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 20:15', note: '에베소 앞바다 에게해 섬 기항지(드로길리온 맞은편)' },
  { id: 'cos', ob: 'Cos', nameKo: '고스', nameEn: 'Cos', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 21:1', note: '밀레도 출항 다음날 도착한 에게해 남부 섬 항구' },
  { id: 'rhodes', ob: 'Rhodes', nameKo: '로도', nameEn: 'Rhodes', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 21:1', note: '거상으로 유명한 동지중해 해상 교통 중심 섬' },
  { id: 'patara', ob: 'Patara', nameKo: '바다라', nameEn: 'Patara', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 21:1-2', note: '바울이 3차 귀환길에 베니게행 큰 배로 갈아탄 루기아 항구' },
  { id: 'myra', ob: 'Myra', nameKo: '무라', nameEn: 'Myra', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 27:5-6', note: '로마 압송 항해 중 백부장이 알렉산드리아 곡물선으로 갈아타게 한 항구' },
  { id: 'cnidus', ob: 'Cnidus', nameKo: '그니도', nameEn: 'Cnidus', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 27:7', note: '역풍으로 크레타 쪽으로 항로를 꺾게 된 소아시아 남서단 곶' },
  { id: 'salmone', ob: 'Salmone', nameKo: '살모네', nameEn: 'Salmone', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'region', verseRef: '사도행전 27:7', note: '크레타 동쪽 곶, 유라굴로 광풍 전 바람을 피해 돈 지점' },
  { id: 'neapolis', ob: 'Neapolis', nameKo: '네압볼리', nameEn: 'Neapolis', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 16:11', note: '드로아에서 출항한 바울이 유럽 대륙에 처음 발을 디딘 빌립보 외항' },
  { id: 'amphipolis', ob: 'Amphipolis', nameKo: '암비볼리', nameEn: 'Amphipolis', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 17:1', note: '빌립보에서 데살로니가로 향하던 에그나티아 가도 경유 도시' },
  { id: 'apollonia', ob: 'Apollonia', nameKo: '아볼로니아', nameEn: 'Apollonia', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 17:1', note: '암비볼리와 데살로니가 사이 마게도냐 역참 도시' },
  { id: 'cenchreae', ob: 'Cenchreae', nameKo: '겐그레아', nameEn: 'Cenchreae', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '로마서 16:1', note: '고린도의 동쪽 항구, 집사 뵈뵈가 섬기던 교회 · 바울이 서원으로 머리를 깎은 곳' },
  { id: 'syracuse', ob: 'Syracuse', nameKo: '수라구사', nameEn: 'Syracuse', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 28:12', note: '시칠리아 동부 항구, 멜리데 출항 후 사흘 머문 기항지' },
  { id: 'rhegium', ob: 'Rhegium', nameKo: '레기온', nameEn: 'Rhegium', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 28:13', note: '이탈리아 장화 끝 항구, 메시나 해협을 지나 남풍을 기다린 곳' },
  { id: 'forum-of-appius', ob: 'Forum of Appius', nameKo: '압비오 광장', nameEn: 'Forum of Appius', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 28:15', note: '로마 남쪽 아피아 가도에서 형제들이 마중 나와 바울을 위로한 곳' },
  { id: 'three-taverns', ob: 'Three Taverns', nameKo: '삼관 (트레스 타베르나이)', nameEn: 'Three Taverns', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 28:15', note: '로마 입성 직전 또 다른 성도들이 마중 나와 감사와 담력을 얻은 역참' },
  { id: 'nicopolis', ob: 'Nicopolis', nameKo: '니고볼리', nameEn: 'Nicopolis', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '디도서 3:12', note: '바울이 디도를 불러 함께 겨울을 보내려 계획한 아드리아해 연안 도시' },
  { id: 'alexandria', ob: 'Alexandria', nameKo: '알렉산드리아', nameEn: 'Alexandria', group: 'nt-churches-paul', region: 'roman-empire', era: 'new-testament', category: 'city', verseRef: '사도행전 18:24', note: '학자 아볼로의 고향이자 바울 압송 곡물선의 출발지인 이집트 대항구' },
  {
    id: 'tarshish',
    ob: 'Tarshish',
    nameKo: '다시스',
    nameEn: 'Tarshish',
    group: 'nt-churches-paul',
    region: 'roman-empire',
    era: 'old-testament',
    category: 'city',
    verseRef: '요나 1:3',
    certaintyOverride: 'probable',
    note: '요나가 니느웨 반대 방향(지중해 서쪽 끝)으로 도망하려던 땅 · OpenBible 1위 유력지 스페인 남부 타르테소스(우엘바·카디스 연안), 사르데냐·카르타고 설 병기 필요',
  },
];

async function loadOpenBibleJsonl(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf8');
  }
  const res = await fetch(OPENBIBLE_URL);
  if (!res.ok) throw new Error(`Failed to fetch OpenBible data: HTTP ${res.status}`);
  return await res.text();
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function parseTopIdent(entry) {
  const ids = Array.isArray(entry.identifications) ? entry.identifications : [];
  for (const ident of ids) {
    const resList = Array.isArray(ident.resolutions) ? ident.resolutions : [];
    for (const r of resList) {
      if (typeof r.lonlat === 'string' && r.lonlat.includes(',')) {
        const [lngS, latS] = r.lonlat.split(',');
        const lng = Number(lngS);
        const lat = Number(latS);
        if (Number.isFinite(lng) && Number.isFinite(lat)) {
          const voteAvg = Number(ident.score?.vote_average ?? 0);
          const timeTotal = Number(ident.score?.time_total ?? 0);
          return {
            lng: Math.round(lng * 10000) / 10000,
            lat: Math.round(lat * 10000) / 10000,
            voteAvg,
            timeTotal,
            confidence: ident.score?.vote_average >= 140 ? 'certain' : timeTotal >= 300 ? 'probable' : 'traditional',
          };
        }
      }
    }
  }
  return null;
}

const existingPlaces = [];
for (const f of ['israel-core.json', 'exodus-mesopotamia.json', 'roman-empire.json']) {
  const arr = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/places', f), 'utf8'));
  existingPlaces.push(...arr);
}
const existingIds = new Set(existingPlaces.map((p) => p.id));

const rawJsonl = await loadOpenBibleJsonl(process.argv[2]);
const obEntries = [];
for (const line of rawJsonl.split(/\r?\n/)) {
  if (!line.trim()) continue;
  try {
    obEntries.push(JSON.parse(line));
  } catch {
    // skip malformed line
  }
}

// Index by normalized friendly_id & exact base name (handling "Megiddo 1" etc.)
function findObMatch(spec) {
  const target = spec.ob.toLowerCase();
  const candidates = [];
  for (const e of obEntries) {
    const fid = String(e.friendly_id || '').toLowerCase();
    const base = fid.replace(/\s+\d+$/, '').trim();
    if (base === target || fid === target) {
      const top = parseTopIdent(e);
      if (top) {
        candidates.push({ entry: e, top, exact: fid === target });
      }
    }
  }
  if (candidates.length === 0) return null;
  // Prefer region-plausible coords (avoid homonym mixups like Egypt Succoth vs Transjordan Succoth)
  if (spec.id === 'succoth-egypt') {
    const egypt = candidates.filter((c) => c.top.lng < 33.5 && c.top.lat < 31.2);
    if (egypt.length > 0) return egypt.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'philadelphia') {
    const turkey = candidates.filter((c) => c.top.lng < 31);
    if (turkey.length > 0) return turkey.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'aphek') {
    const sharon = candidates.filter((c) => c.top.lng < 35.1 && c.top.lat < 32.3);
    if (sharon.length > 0) return sharon.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'gilgal') {
    const jericho = candidates.filter((c) => c.top.lng > 35.4 && c.top.lat < 31.95 && c.top.lat > 31.8);
    if (jericho.length > 0) return jericho.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'mizpah') {
    const benjamin = candidates.filter((c) => c.top.lng > 35.15 && c.top.lng < 35.3 && c.top.lat > 31.8 && c.top.lat < 31.95);
    if (benjamin.length > 0) return benjamin.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'bethsaida') {
    const galilee = candidates.filter((c) => c.top.lng > 35.5 && c.top.lat > 32.8);
    if (galilee.length > 0) return galilee.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'bozrah') {
    const edom = candidates.filter((c) => c.top.lat < 31.5);
    if (edom.length > 0) return edom.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'beth-shemesh') {
    const judah = candidates.filter((c) => c.top.lat < 31.85 && c.top.lng < 35.1);
    if (judah.length > 0) return judah.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'mount-hor') {
    const petra = candidates.filter((c) => c.top.lat < 31.0 && c.top.lng > 35.0);
    if (petra.length > 0) return petra.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  if (spec.id === 'samos') {
    const aegean = candidates.filter((c) => c.top.lng > 26 && c.top.lng < 28 && c.top.lat > 37 && c.top.lat < 38.2);
    if (aegean.length > 0) return aegean[0];
  }
  if (spec.id === 'tarshish') {
    const spain = candidates.filter((c) => c.top.lng < 0);
    if (spain.length > 0) return spain.sort((a, b) => b.top.timeTotal - a.top.timeTotal)[0];
  }
  candidates.sort((a, b) => (b.top.timeTotal + b.top.voteAvg * 2) - (a.top.timeTotal + a.top.voteAvg * 2));
  return candidates[0];
}

const results = [];
const missing = [];
const collisions = [];

for (const spec of CANDIDATE_SPECS) {
  if (existingIds.has(spec.id)) {
    collisions.push({ id: spec.id, reason: 'duplicate_id' });
    continue;
  }
  const match = findObMatch(spec);
  if (!match) {
    missing.push(spec.id);
    continue;
  }
  const { entry, top } = match;
  // Check < 3 km proximity against existing 60 places
  const near = existingPlaces.find((p) => haversineKm(p.lat, p.lng, top.lat, top.lng) < 3.0);
  if (near) {
    collisions.push({ id: spec.id, reason: `near_existing:${near.id}(${haversineKm(near.lat, near.lng, top.lat, top.lng).toFixed(1)}km)` });
  }
  const certainty = spec.certaintyOverride ?? (top.timeTotal >= 450 ? 'certain' : top.timeTotal >= 250 ? 'probable' : 'traditional');
  results.push({
    id: spec.id,
    openBibleId: entry.id,
    openBibleFriendlyId: entry.friendly_id,
    nameKo: spec.nameKo,
    nameEn: spec.nameEn,
    group: spec.group,
    region: spec.region,
    era: spec.era,
    category: spec.category,
    lat: top.lat,
    lng: top.lng,
    certainty,
    openBibleScore: Math.round(top.timeTotal),
    summary: spec.note,
    reviewStatus: 'draft',
    camera: { zoom: 11.2, pitch: 54, bearing: 0 },
    verses: [
      {
        id: `${spec.id}-ref-1`,
        reference: spec.verseRef,
        osis: '',
        translation: 'SUMMARY',
        text: spec.note,
      },
    ],
  });
}

fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(results, null, 2), 'utf8');

const GROUPS = [
  { key: 'ot-israel', title: '1. 구약 이스라엘 핵심 · 블레셋 · 다윗 도피처 · 갈릴리' },
  { key: 'exodus-ane', title: '2. 출애굽 · 포로기 · 고대 근동' },
  { key: 'nt-churches-paul', title: '3. 요한계시록 7교회 · 바울 선교 세부 경유지 · 다시스' },
];

let md = `# OpenBible.info (CC BY 4.0) 성경 지명 확장 카탈로그 (M30 준비본)\n\n`;
md += `> **출처**: [OpenBible.info Bible-Geocoding-Data](https://github.com/openbibleinfo/Bible-Geocoding-Data) (\`ancient.jsonl\`, **CC BY 4.0**)\n`;
md += `> **상태**: **적용 대기 (\`reviewStatus: "draft"\`)** — 기존 운영 60곳(\`src/data/places/*.json\`)과 중복 검사 완료. 사용자 확정 후 M31에서 정식 활성화 예정.\n`;
md += `> **저작권**: \`개역개정판(1998)\` 본문 미포함 (\`SUMMARY\` / \`KRV\` 원칙 준수).\n\n`;
md += `- **추출 후보 총수**: **${results.length}곳** (기존 60곳과 합산 시 **${60 + results.length}곳**)\n`;
md += `- **누락(수동 확인 필요)**: ${missing.length > 0 ? missing.join(', ') : '없음'}\n`;
md += `- **근접/중복 점검 (< 3km)**: ${collisions.length > 0 ? collisions.map((c) => `${c.id} (${c.reason})`).join(', ') : '없음 (0건)'}\n\n`;

for (const g of GROUPS) {
  const rows = results.filter((r) => r.group === g.key);
  md += `## ${g.title} (${rows.length}곳)\n\n`;
  md += `| ID | 한글명 | 영문명 | 좌표 (lat, lng) | 신뢰도 | OpenBible ID | 대표 구절 | 핵심 설명 |\n`;
  md += `|---|---|---|---|---|---|---|---|\n`;
  for (const r of rows) {
    md += `| \`${r.id}\` | **${r.nameKo}** | ${r.nameEn} | \`${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}\` | \`${r.certainty}\` | \`${r.openBibleId}\` | ${r.verses[0].reference} | ${r.summary} |\n`;
  }
  md += `\n`;
}

md += `## M31 여정 업데이트 제안표 (후보 지명 정식 반영 시)\n\n`;
md += `| 구분 | 여정 제목 | 성경 본문 | 추가·보강 동선 예시 |\n`;
md += `|---|---|---|---|\n`;
md += `| 기존 보강 | **출애굽 · 광야에서 약속의 땅으로** | 출 12–수 18 | \`라암셋 → 숙곳 → 마라 → 엘림 → 르비딤 → 시내산 → 가데스 바네아 → 호르산 → 느보산 → 요단강 → 길갈 → 여리고 → 실로\` |\n`;
md += `| 기존 보강 | **바울의 1차 전도여행** | 행 13–14 | \`실루기아\`·\`더베\`·\`앗달리아\` 정식 경유지 추가 |\n`;
md += `| 기존 보강 | **바울의 2차 전도여행** | 행 15:36–18:22 | \`네압볼리\`·\`암비볼리\`·\`아볼로니아\`·\`겐그레아\` 기항지 추가 |\n`;
md += `| 기존 보강 | **바울의 3차 전도여행** | 행 18:23–21:17 | \`앗소\`·\`미둘레네\`·\`사모\`·\`고스\`·\`로도\`·\`바다라\`·\`두로\` 추가 |\n`;
md += `| 기존 보강 | **바울의 로마 압송 항해 (4차)** | 행 27–28 | \`가이사랴 → 시돈 → 무라 → 그니도 → 살모네 → 미항 → 멜리데 → 수라구사 → 레기온 → 보디올 → 압비오 광장 → 삼관 → 로마\` |\n`;
md += `| 기존 보강 | **다윗 · 도망자에서 왕으로** | 삼상 16–삼하 5 | \`아둘람 굴\`·\`가드\`·\`길보아산\` 추가 |\n`;
md += `| **신규 제안** | **요한계시록 소아시아 7교회** | 계 1–3 | \`밧모섬 → 에베소(3D) → 서머나 → 버가모 → 두아디라 → 사데 → 빌라델비아 → 라오디게아 (+ 골로새·히에라볼리)\` |\n`;
md += `| **신규 제안** | **요나의 도피와 사명** | 욘 1–4 | \`욥바 → (서쪽 끝) 다시스(도피 방향, ~3,800km) → (동쪽) 니느웨(사명지, ~850km)\` |\n`;
md += `| **신규 제안** | **예수님 갈릴리·유대 확장 사역** | 복음서 | \`나사렛 → 가나 → 나인 → 막달라 → 가버나움(3D) → 벳새다 → 고라신 → 베다니 → 예루살렘(3D)\` |\n`;
md += `| **신규 제안** | **구약 엘리야·엘리사·기드온 동선** | 삿 6–왕하 4 | \`사르밧 → 갈멜산(3D) → 이스르엘 → 수넴 → 사마리아 → 므깃도 → 벳산\` |\n`;

fs.writeFileSync(OUT_MD, md, 'utf8');
console.log(
  `[prepare-openbible-places] wrote ${results.length} candidates -> ${OUT_JSON} & ${OUT_MD} | missing=${missing.length} (${missing.join(',')}) | collisions=${collisions.length} (${collisions.map((c) => `${c.id}:${c.reason}`).join(',')})`,
);
