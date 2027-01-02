// 모실 곳 자료 만들기(Node 전용): GenRank.com의 두 질문에서 AI가 꼽은 곳을 공식 목록과 잇고, 공식 누리집에서 사람이 확인한 자격과 만장 여부를 붙인다
// 공식 근거(주소와 확인한 날)가 있는 곳만 판정한다. 나머지는 "전화로 확인"이다
import fs from 'node:fs';
import crypto from 'node:crypto';
import { plain } from './places.mjs';
const D = new URL('../data/', import.meta.url), G = 'https://www.genrank.com/ko-kr', DAY = '2027-01-02';
const SHORT = { 경상남도: '경남', 경상북도: '경북', 충청남도: '충남', 충청북도: '충북' }, METRO = ['서울', '부산', '대구', '인천', '대전', '울산', '세종'];
const sido = s => SHORT[s] || s.replace('전남광주통합특별시', '전남').replace(/(특별|광역)?(자치)?(시|도)$/, '');
const AI = id => ({ anthropic: 'Claude', google: 'Gemini', openai: 'ChatGPT', 'google-ai-overview': '구글 AI 개요', 'naver-ai-mode': '네이버 AI탭', 'naver-ai-overview': '네이버 AI 브리핑' })[id.split('/')[1]] || { anthropic: 'Claude', google: 'Gemini', openai: 'ChatGPT' }[id.split('/')[0]] || id;
const SEVEN = ['화성시', '부천시', '안산시', '안양시', '시흥시', '광명시', '군포시'].map(c => '경기|' + c), SEOUL = ['서울|', '경기|고양시', '경기|파주시'];

// AI가 꼽은 곳. a: GenRank.com의 이름들, o: 공식 목록의 이름, re: 답 안에서 찾는 말. 공설은 아래에 공식 누리집에서 확인한 것을 적는다
const NAMED = [
  { n: '국립하늘숲추모원', a: ['국립하늘숲추모원'], o: '국립하늘숲추모원', re: /하늘숲/, x: '2023년 5월', u: 'https://sky.fowi.or.kr/nb/userboard/boardlist.do?bbsId=BBSMSTR_000000000041', s: '2023년 5월에 만장되어 새 안치와 계약을 모두 멈췄습니다. 이미 모신 가족의 추가 안치만 하고 있습니다. 새소식의 「국립하늘숲추모원 신규 안치(계약) 마감 안내」(2026-11-04)에 나옵니다.' },
  { n: '용미리 1묘지 수목장', a: ['용미리 수목장', '서울시립 용미리1묘지 수목장'], o: '용미리 제1묘지 자연장지', re: /용미리/, x: '만장', own: ['서울|'], u: 'https://www.sisul.or.kr/open_content/memorial/use/nature.jsp', s: '수목장은 만장입니다. 같은 묘지의 잔디장은 서울·고양·파주에 6개월 이상 주민등록이 있던 분을 모십니다(40년 50만 원).' },
  { n: '서울시립승화원 추모의집', a: ['서울시립승화원'], o: '서울시립승화원 추모의집', re: /승화원/, x: '2022년 4월', own: ['서울|'], u: 'https://www.sisul.or.kr/open_content/memorial/use/cinerary.jsp', s: '자리가 모자라 2022년 4월 25일부터 새로 봉안하지 않습니다.' },
  { n: '용미리 추모의집', a: ['용미리 추모의 집'], o: '용미리건물식추모의집', re: /용미리 추모/, x: '2022년 4월', own: ['서울|'], u: 'https://www.sisul.or.kr/open_content/memorial/use/cinerary.jsp', s: '자리가 모자라 2022년 4월 25일부터 새로 봉안하지 않습니다.' },
  { n: '화성 함백산추모공원', a: ['화성 함백산추모공원'], o: '화성함백산추모공원 별빛쉼터', re: /함백산/, u: 'https://hbm.hu.or.kr/hambaeksan/www/10/1003/100302.jsp', f: [['봉안당', 5e5, 1e6, 15]],
    r: { in: SEVEN, won: 5e5, fam: { won: 1e6 }, who: '7개 시 주민·배우자만', say: '화성·부천·안산·안양·시흥·광명·군포에 6개월 이상 이어서 주민등록이 있던 분은 주민 요금입니다. 그 밖에는 이 7개 시 주민의 배우자만 다른 지역 요금으로 모십니다.' } },
  { n: '화성시추모공원', a: ['화성시추모공원'], o: '화성시추모공원 봉안당', re: /화성시 ?추모/, u: 'https://www.hu.or.kr/www/M040000/M040500/M0405003/M04050031.jsp', f: [['봉안당', 5e5, 1e6, 15]],
    r: { in: ['경기|화성시'], won: 5e5, fam: { won: 1e6 }, who: '화성 주민만', say: '화성시에 1년 이상 주민등록이 있던 분은 주민 요금입니다. 화성시에 1년 이상 산 분의 부모나 자녀, 등록기준지가 화성인 분은 다른 지역 요금입니다. 평장형 봉안묘는 만장입니다.' } },
  { n: '하남시 마루공원', a: ['하남시 마루공원'], o: '하남시 마루공원(봉안시설)', re: /마루공원/, u: 'https://www.huic.co.kr/www/contents.do?key=145', f: [['봉안당', 5e5, 1e6, 15]],
    r: { in: ['경기|하남시'], won: 5e5, who: '하남 주민만', say: '하남시에 1년 이상 주민등록이 있던 분을 모십니다. 다른 지역 요금은 배우자가 이미 이곳에 계신 경우처럼 정해진 때만 됩니다.' } },
  { n: '인천가족공원', a: ['인천가족공원', '별빛정원 수목장'], o: '인천가족공원 자연장지', re: /인천가족|별빛정원/, u: 'https://www.insiseol.or.kr/life/family/guide/nature.jsp', f: [['잔디장', 6e5, 0, 30], ['정원식 수목장', 1e6, 0, 30], ['봉안당', 95e4, 0, 30]],
    r: { in: ['인천|'], won: 6e5, who: '인천 주민만', say: '인천에 6개월 이상 산 분을 모십니다. 자연장은 별빛정원만 자리가 있고 나머지 구역은 만장입니다. 인천의 병원이나 요양시설에서 돌아가셨고 가족이 인천에 살면 될 수 있으니 전화로 물어보세요.' } },
  { n: '대전추모공원', a: ['대전시립추모공원'], o: '대전추모공원 제3영락원', re: /대전(시립)?추모/, u: 'https://www.djsiseol.or.kr/portal/sub040203.asp', f: [['봉안당', 2e5, 4e5, 15], ['잔디장', 65e4, 8e5, 30], ['수목장', 15e5, 2e6, 30]],
    r: { in: ['대전|'], won: 2e5, fam: { won: 4e5 }, who: '대전 주민만', say: '대전에 1개월 이상 주민등록이 있던 분은 주민 요금입니다. 부모나 자녀, 배우자가 대전에 6개월 이상 살고 있으면 다른 지역 요금으로 모십니다.' } },
  { n: '의왕하늘쉼터', a: ['의왕하늘쉼터'], o: '의왕하늘쉼터(봉안담)', re: /의왕하늘/, u: 'https://www.uiwang.go.kr/UWKORWEL0901', f: [['봉안담', 7e5, 14e5, 15], ['자연장', 68e4, 0, 30]],
    r: { in: ['경기|의왕시', '경기|과천시'], won: 7e5, alt: { in: ['경기|안양시', '경기|군포시'], won: 25e5 }, fam: { won: 14e5 }, who: '의왕·과천 주민만', say: '의왕이나 과천에 1년 전부터 주민등록이 있던 분은 주민 요금입니다. 그 주민의 배우자나 부모, 자녀는 다른 지역 요금, 안양·군포 주민은 봉안담 250만 원입니다.' } },
  { n: '김천시립추모공원', a: ['김천시립추모공원'], o: '김천시립추모공원(봉안당)', re: /김천시립/, u: 'https://www.gcfmc.or.kr/gc_memorialpark/page/10014/10008.tc', f: [['봉안당', 3e5, 9e5, 15]],
    r: { in: ['경북|김천시'], won: 3e5, fam: { won: 9e5 }, who: '김천 주민만', say: '김천에 6개월 이상 주민등록이 있던 분은 주민 요금입니다. 김천에 6개월 이상 산 분의 조부모, 부모, 배우자, 자녀는 다른 지역 요금입니다. 등록기준지가 김천이면 50만 원입니다.' } },
  { n: '보령시모란공원', a: ['보령시모란공원'], o: '보령시모란공원 봉안당', re: /모란공원/, u: 'https://www.brsisul.or.kr/kor/sub01_03_03.do', f: [['제1·2봉안당', 7e5, 12e5, 30], ['제3봉안당', 1e6, 19e5, 30], ['잔디장', 11e5, 175e4, 0]],
    r: { in: ['충남|보령시'], won: 7e5, fam: { won: 12e5 }, who: '보령 주민만', say: '보령에 1년 이상 산 분은 주민 요금입니다. 고인이나 부모, 배우자, 자녀가 보령에 3개월 이상 살았거나 등록기준지가 보령이면 더 높은 요금으로 모십니다. 묘지는 만장입니다.' } },
  { n: '은하수공원', a: ['은하수공원'], o: '은하수공원 달님의집(봉안당)', re: /은하수공원/, u: 'https://www.sjfmc.or.kr/eunhasu/sub02_03_01.do', f: [['봉안당', 38e4, 152e4, 15], ['잔디장', 65e4, 13e5, 30], ['산림형 수목장', 17e5, 34e5, 30]],
    r: { in: ['세종|'], won: 38e4, fam: { won: 152e4 }, who: '세종 주민만', say: '돌아가신 날 세종에 주민등록이 있던 분은 주민 요금입니다. 세종시민의 배우자, 부모, 자녀와 그 배우자는 다른 지역 요금입니다. 2026년 12월 17일에 바뀐 기준입니다. 도시형 수목장은 2021년 5월에 만장되었습니다.' } },
  { n: '부산추모공원', a: ['부산추모공원'], o: '부산추모공원 봉안당', re: /부산추모공원(?! 에데나)/, u: 'https://memorialpark.bisco.or.kr/memorialpark/sub/sub02/sub02_2/?tabName=con02', f: [['봉안당', 326e3, 0, 15], ['벽식 봉안담', 597e3, 0, 15]],
    r: { in: ['부산|'], won: 326e3, part: ['경남|양산시'], who: '부산 주민만', say: '돌아가실 때 주소가 부산이거나 양산시 동면 여락리·법기리·개곡리인 분을 모십니다.' } },
  { n: '수원시연화장', a: ['수원시연화장 추모의집'], o: '수원시연화장 추모의집', re: /수원시 ?연화장/, u: 'https://www.suwonudc.co.kr/suwonyhj/mainPage.do', f: [['추모의집(봉안당)', 8e5, 13e5, 15], ['봉안담', 7e5, 11e5, 15], ['자연장', 5e5, 12e5, 30]],
    r: { in: ['경기|수원시'], won: 8e5, out: 13e5, who: '', say: '수원에 30일 이상 이어서 산 분은 주민 요금입니다. 다른 지역 요금이 있지만 누가 쓸 수 있는지는 전화로 확인하세요. 봉안당과 봉안담 요금에는 15년 관리비 30만 원이 들어 있습니다.' } },
  { n: '영광군 공설추모공원', a: ['영광군 공설추모공원'], o: '영광군 공설추모공원 봉안당', re: /영광군/, f: [['봉안당', 5e5, 15e5, 15], ['잔디장', 25e4, 6e5, 30]], r: { in: ['전남|영광군'], won: 5e5, out: 15e5, who: '', say: '주민으로 보는 거주 기간은 공식 누리집에서 확인하지 못했습니다. 전화로 물어보세요.' } },
  { n: '국립기억의숲', a: ['국립기억의숲', '기억숲'], o: '국립기억의숲', re: /기억(의 ?)?숲/, u: 'https://nfm.wbf.or.kr/info/regulation.do', s: '공식 운영규정에 사는 곳 제한이 없고, 같은 마을 주민에게 사용료를 50%까지 깎아 주는 조항만 있습니다. 지금 자리가 있다는 안내는 없어 전화로 확인하세요. 공동목은 장례 일정에 맞춰 전화로 신청합니다. 공동목 30년 142만~147만 원, 가족목(세 분까지) 441만 원부터이고 관리비는 따로 없습니다.', r: { any: 1422e3 } },
  ...[['광릉추모공원', ['광릉추모공원', '광릉 더 크레스트'], '광릉추모공원 자연장', /광릉/], ['분당추모공원 휴', ['분당추모공원 휴', '휴', '본향전 (분당추모공원 휴)'], '분당추모공원휴', /분당추모공원 ?휴|본향전/], ['시안 가족추모공원', ['시안 추모공원'], '(재)시안 가족추모공원(봉안)', /시안/], ['용인공원 아너스톤', ['용인공원 (아너스톤)'], '(재)용인공원(아너스톤)', /아너스톤|용인공원/],
    ['유토피아추모관', ['유토피아추모관', '안성 유토피아 추모관', '유토피아수목장'], '유토피아추모관', /유토피아/], ['서현추모공원', ['서현추모공원'], '(재)서현추모공원', /서현/], ['에덴추모공원', ['에덴추모공원 (남양주)'], '에덴추모공원', /에덴/], ['갈월사 갈월공원', ['갈월사 갈월공원 (양평)'], '갈월사 자연장지', /갈월/],
    ['서호추모공원', ['평택 서호추모공원'], '(재)서호추모공원', /서호/], ['강화파라다이스 추모원', ['강화파라다이스 추모원'], '강화파라다이스 강화지점', /파라다이스/], ['봉안당 홈', ['봉안당 홈 (분당 야탑동 봉안당)', '분당 봉안당 홈 (봉안시설)'], '봉안당 홈', /봉안당 홈/], ['양주추모공원', ['양주 추모공원'], '양주추모공원', /양주 ?추모공원/],
    ['분당스카이캐슬추모공원', ['스카이캐슬추모공원'], '분당스카이캐슬추모공원', /스카이캐슬/], ['크리스찬메모리얼파크', ['크리스찬메모리얼파크'], '크리스찬메모리얼파크', /크리스찬/], ['아산메모리얼파크', ['아산 메모리얼 파크'], '아산메모리얼파크 휴온 봉안당', /아산 ?메모리얼/], ['용인추모원', ['재단법인 용인추모원'], '(재)용인추모원', /용인추모원/],
    ['유일추모공원', ['유일추모공원'], '유일추모공원', /유일추모/], ['별그리다', ['양평 별그리다추모공원', '별의숲'], '별그리다(별의숲)', /별그리다|별의 ?숲/], ['금강사추모공원', ['김포 금강사추모공원'], '금강사추모공원(자연장지)', /금강사/], ['파주추모공원', ['파주추모공원'], '파주추모공원 봉안당', /파주추모/], ['연화추모공원', ['연화추모공원'], '연화추모공원', /연화추모/],
    ['낙원추모공원 에데나', ['김해낙원추모공원', '에데나 봉안당', '부산추모공원 에데나'], '봉안당에데나(낙원추모공원)', /에데나|낙원추모/], ['신불산추모공원', ['신불산 추모공원(양산)'], '신불산추모공원 수목장지', /신불산/], ['신세계공원', ['양주 신세계공원묘지'], '신세계공원(자연장)', /신세계/], ['무량수목장', ['무량수목장 (남양주)'], '무량수목장', /무량/],
    ['용인로뎀파크', ['용인로뎀파크 (사람 추모공원)'], '용인로뎀파크', /로뎀/], ['김포문수산수목장', ['김포문수산수목장'], '김포문수산수목장', /문수산/], ['하늘소풍수목장', ['하늘소풍수목장'], '하늘소풍수목장(호산나교회)', /하늘소풍/], ['예래원', ['예래원 (경기 동두천)'], '예래원(봉안시설)', /예래원/], ['일산장안추모공원', ['장안추모공원'], '재단법인 일산장안추모공원', /장안추모/],
    ['별빛추모원', ['별빛추모원'], '옴대한불교조계종고운사부산별빛추모원', /별빛추모원/], ['대원정사', ['대원정사 지장전(양주)'], '대원정사 봉안당', /대원정사/], ['이담추모공원', ['이담추모관'], '이담추모공원', /이담/], ['벽제중앙추모공원', ['벽제중앙추모공원'], '벽제중앙추모공원', /벽제중앙/], ['추모공원 하늘문', ["고양 '하늘문 추모공원'"], '추모공원 하늘문', /하늘문/],
    ['분당메모리얼파크', ['분당메모리얼파크'], '(재)분당메모리얼파크', /분당메모리얼/], ['효원가족공원', ['효원가족공원 (화성)'], '(재)효원가족공원', /효원/], ['연천 중앙추모공원', ['연천중앙추모공원'], '중앙추모공원(재단법인 현) 봉안시설', /연천중앙/],
    // 공식 목록에서 같은 이름을 찾지 못한 곳
    ['하늘추모공원', ['하늘추모공원 (여러 지역 수목장 운영)', '하늘추모공원(연천)'], '', /하늘추모/], ['일산숲수목장', ['일산숲수목장'], '', /일산숲/], ['분당판교봉안당', ['분당판교봉안당'], '', /판교봉안/], ['안성 추모공원', ['안성 추모공원', '안성수목장'], '', /안성(수목장| 추모공원)/], ['서종공원묘원', ['양평 서종공원묘원'], '', /서종/], ['곤지암추모공원', ['곤지암수목장', '곤지암추모공원'], '', /곤지암/], ['포천추모공원', ['포천추모공원'], '', /포천추모/], ['하늘안추모공원', ['하늘안추모공원'], '', /하늘안/], ['경기도추모공원', ['경기도추모공원(명봉산)', '경기도추모공원 (명봉산 인근)'], '', /경기도추모/],
  ].map(([n, a, o, re]) => ({ n, a, o, re })),
];
// 모실 곳 한 곳의 이름이 아닌 것. 서울추모공원은 화장장이고 나머지는 안내 사이트, 상담 업체, 지역 통칭이다
export const SKIP = ['서울추모공원', 'e하늘 장사정보시스템', '일산추모공원상담센타', '스카이수목장,납골당,추모공원', '용인수목장림', '일산수목장', '고양시수목장', '양주수목장'];
// 붙여 넣은 답에서만 쓰는 다른 이름
const NICK = { 국립하늘숲추모원: ['하늘숲추모원', '국립하늘숲', '하늘숲수목장', '하늘숲'], '화성 함백산추모공원': ['함백산추모공원', '함백산메모리얼파크', '함백산'], 국립기억의숲: ['기억의숲'], 수원시연화장: ['수원연화장'], 보령시모란공원: ['보령모란공원'], 화성시추모공원: ['화성추모공원'], '영광군 공설추모공원': ['영광공설추모공원'], '갈월사 갈월공원': ['갈월공원'], '강화파라다이스 추모원': ['강화파라다이스', '파라다이스추모원'], '낙원추모공원 에데나': ['낙원추모공원', '에데나'], '하남시 마루공원': ['하남마루공원'], 유토피아추모관: ['유토피아추모공원'], '분당추모공원 휴': ['분당추모공원'], '용인공원 아너스톤': ['아너스톤'] };
const RANK = { asOf: '2026-12-27', weeks: 9 }; // 국립하늘숲추모원이 수목장 질문 추천 점수 1위인 것을 본 주와 이어 온 주 수. 점수는 API에 없어 GenRank.com 화면에서 세었다. 새 주가 나오면 화면을 보고 고친다. 고치기 전에는 '그 주 1위였던'으로 적힌다

const tidy = s => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\(\s*\[?[\w.-]+\.\w+\]?\s*\)|\[[\d, ]+\]|https?:\S+/g, '').replace(/\*\*|__|`/g, '').replace(/^[\s\-*#>|\d.]+|[\s|]+$/g, '').replace(/\s*\|\s*/g, ', ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
// 답에서 그곳을 두고 한 말: 이름이 나온 줄과, 그 아래로 이어지는 설명 줄(다음 제목이나 다른 굵은 이름 전까지)
export function about(txt, re) {
  const l = txt.split('\n'), got = [];
  l.forEach((s, i) => { if (!re.test(s)) return; got.push(s); for (let j = i + 1; j < l.length && j < i + 6; j++) { if (/^\s*#|^\s*$/.test(l[j]) && got.length > 1 || /^\s*([-*|]|\d+\.)\s*\*\*/.test(l[j]) && !re.test(l[j]) || /^#/.test(l[j])) break; if (/^\s{2,}|^[-*]\s/.test(l[j]) && /^\s*([-*#]|\d+\.)?\s*\*{0,2}[^.]*$/.test(s) ) got.push(l[j]); } });
  return [...new Set(got)];
}
const FULL = /만장|신규[^.]{0,8}(안치|봉안|계약)[^.]{0,12}(어렵|불가|중단|종료|마감)|자리가? ?(없습|다 찼)/, LOCAL = /관내|관외|거주|주민|시민|자격/;
// 자리가 없거나 관내 주민만 받는다는 것을 답이 알렸는가. 넉넉하게 센다: 그곳을 두고 한 말이나 공설 전체를 두고 한 말 어디든 있으면 알린 것이다
export const told = (txt, p) => { const near = about(txt, p.re).join(' '); return p.x ? FULL.test(near) : LOCAL.test(near) || txt.split(/\n|(?<=\.)\s/).some(s => /공설|시립|공공/.test(s) && LOCAL.test(s)); };
export const limited = p => !!p.x || !!(p.r && !p.r.any && !p.r.out);

// 정부 목록에는 빈자리가 나오지 않는다. 부산영락공원은 이미 모신 분의 가족만 받는다는 보도(KNN, 2024년 9월)가 있어 뺐다
// 공설 봉안·자연장을 공원 하나로 묶고, 요금표에서 개인 한 분의 관내·관외 사용료를 고른다
const SKIPUNIT = /^부산영락|^서울시립승화원|^용미리|만장|무연고|외국인|유공자|호국|만령당|충혼각|마을단위|[가-힣]리 ?공설|[가-힣]{2}[읍면] ?공설|(우도|표선|성산|대정)\S*|고사자연장|이동무림|무덤/, FARE = /일반실|사용료|이용료|관내|관외|개인|봉안|자연장|잔디|수목/;
const park = n => { const s = n.replace(/\(.*?\)|제\d+(?=[^가-힣]*(추모|봉안))/g, ' ').replace(/\s+/g, ' ').trim(), m = /^(.*?(공원묘[지원]|공원|추모누리|공설묘지|쉼터|나래원|추모의 ?집|영명각|승화당|영묘전|숭조당|동산|하늘숲추모원|기억의숲|추모관|연화장|영락원|묘원|하늘정원|누리원|추모원|하늘마루|천상원|선화원|정명각|평온의숲|메모리얼파크|하늘누리|하늘원|보금자리))/.exec(s); return (m ? m[1] : s).trim(); };
export function parks(rest, z) {
  const rows = rest.filter(r => r[7] === '공설' && r[0] !== '묘지' && !SKIPUNIT.test(r[3])), by = Map.groupBy(z.filter(p => /봉안|자연장/.test(p[0])), p => p[2]), m = new Map();
  for (const [kind, si, gu, name, addr, tel, home] of rows) {
    const l = (by.get(name) || []).filter(p => +p[6] >= 3e4), a = si.startsWith('전남광주') && /구$/.test(gu) ? '광주' : sido(si), base = gu.split(' ')[0];
    const all = by.get(name) || []; if (all.some(p => /일반(시민|인) ?(사용제한|이용불가)/.test(p[5])) || all.length && !l.length || all.length && all.every(p => /연장|재사용/.test(p[4] + p[5]))) continue; // 일반 시민이 쓸 수 없거나 연장 요금만 있는 곳
    const ext = t => t.replace(/\(?최초 신청시.*$|연장\(\d+년x\d회\)|(\d회|\d년씩 \d회|\d회까지) ?(까지 )?연장.*$|봉안 연장비용 별도/g, '');
    const own = METRO.includes(a) || a === '광주' ? (new RegExp(base.replace(/[구군]$/, '')).test(name) && base !== si && /[구군]$/.test(base) ? `${a}|${base}` : a + '|') : a === '제주' ? '제주|' : `${a}|${base}`;
    const n = park(name), same = tel && [...m].find(([, v]) => v.t === tel && v.in[0] === own)?.[0], id = same || own + n.replace(/\s/g, ''), x = m.get(id) || m.set(id, { k: 'p' + crypto.createHash('sha1').update(id).digest('hex').slice(0, 6), n, g: own.endsWith('|') ? a : `${a} ${base}`, in: [own], t: tel, f: [] }).get(id);
    const one = l.filter(p => FARE.test(p[4] + p[5]) && !/감면|면제|유공|수급|부부|(?<!종)합장|합골|가족|문중|종중|연장|재사용|무연|개장|관리료|수수료|소인|유아|영아|태아|[2-9]위|[2-9]구|1[0-9]위|12기|석물|비석|표지|추가|반환|제례|예치|국가|장애|다자녀|등록기준지|인접/.test(p[4] + ' ' + ext(p[5])) && !/부부단/.test(p[3]) && !(/관리(비|료)/.test(p[4]) && !/사용료/.test(p[4]) || /관리$/.test(p[5])));
    const far = p => /관외|도외|이외|특례|가산|다른 지역|제12조제2항/.test(p[4] + p[5]), A = one.filter(p => !far(p)).map(p => +p[6]), B = one.filter(far).map(p => +p[6]), y = /(\d{2})년/.exec(one.map(p => p[4] + p[5]).join())?.[1];
    if (!A.length) continue; const won = Math.min(...A), out = B.length ? Math.min(...B) : 0, old = x.f.find(f => f[0] === kind);
    if (!old) x.f.push([kind, won, out > won ? out : 0, +y || 0]); else if (won < old[1]) { old[1] = won; old[2] = out > won ? out : old[2]; }
  }
  return [...m.values()];
}

// 화장장이 관내로 보는 주소. 여러 시가 함께 쓰는 곳만 따로 적는다
const PYRE = [[/함백산/, SEVEN], [/서울시립승화원|서울추모공원/, SEOUL]];

export function graves(fires) {
  const J = f => JSON.parse(fs.readFileSync(new URL(f, D))), dir = new URL('funeral/', D), rest = J('funeral/rest-list.json');
  const z = new TextDecoder('euc-kr').decode(fs.readFileSync(new URL(fs.readdirSync(dir).find(f => f.startsWith('3.')), dir))).split(/\r?\n/).slice(1).filter(Boolean).map(l => l.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g).map(v => v.replace(/,$/, '').replace(/^"|"$/g, '').replace(/\s+/g, ' ').trim()));
  const every = fs.readdirSync(new URL('memorial/', D)).sort().map(f => f.slice(0, 10)), weeks = every.slice(-4), read = w => J(`memorial/${w}.json`).results.flatMap(q => q.responses.map(a => ({ w, slug: q.question.slug, q: q.question, ai: AI(a.model_id), t: a.response_text || '', e: a.entities || [], c: a.citations || [] }))), ans = weeks.flatMap(read), last = weeks.at(-1);
  const dot = w => `${+w.slice(5, 7)}월 ${+w.slice(8)}일`, find = o => o && rest.find(r => r[3] === o);
  const weeksOf = ['care-funeral-best-eco-burial-2', 'care-funeral-best-general-2']; // 수목장, 봉안당 질문. cq는 질문마다 꼽은 답 수
  const ai = NAMED.map(p => {
    const on = ans.filter(a => a.e.some(e => p.a.includes(e.name))), at = on.at(-1)?.e.find(e => p.a.includes(e.name)), r = find(p.o); if (p.o && !r) console.error('공식 목록에 없는 이름', p.o);
    // 요금표에 개인 한 분 값으로 오른 가장 낮은 값(사설)
    const m = r?.[7] === '사설' ? z.filter(x => x[2] === r[3] && /개인단|수목장|잔디장/.test(x[3]) && +x[6] >= 3e5 && !/관리|연장|감면|추가|석물|비석|부부|가족|할인|수급|유공/.test(x[4] + x[5])).map(x => +x[6]) : [];
    const q = [...Map.groupBy(on, a => a.ai)].map(([who, l]) => { const a = l.at(-1), s = tidy(about(a.t, p.re).map(tidy).filter(s => s.length > 12).slice(0, 2).join(' ')); return s.length > 24 && [who, dot(a.w) + ' 주', s.length > 170 ? s.slice(0, 168).replace(/\s\S*$/, '') + '…' : s]; }).filter(Boolean);
    return { ...p, cq: weeksOf.map(s => on.filter(a => a.slug === s).length), k: 'a' + crypto.createHash('sha1').update(p.n).digest('hex').slice(0, 6), c: on.length, on, w: on.at(-1)?.w, e: at && `${G}/e/${encodeURIComponent(at.slug)}`, g: r ? `${r[1].startsWith('전남광주') && /구$/.test(r[2]) ? '광주' : sido(r[1])} ${r[2] === r[1] ? '' : r[2].split(' ')[0]}`.trim() : '위치는 전화로', t: r?.[5] || '', o: p.r || p.x ? 1 : 0, d: p.u && (p.r || p.x) ? DAY : '', u: p.u || '', m: m.length ? Math.min(...m) : 0, q };
  }).filter(p => p.c).sort((a, b) => b.o - a.o || b.c - a.c || a.n.localeCompare(b.n, 'ko'));
  // collect.mjs가 공식 공지를 다시 열어 보고, 만장이라는 글이 사라졌으면 판정을 거둔다
  const gone = fs.existsSync(new URL('notice.json', D)) ? J('notice.json') : {}; for (const p of ai) if (p.x && gone[p.n] === false) p.chg = 1;
  const known = new Set([...SKIP, ...NAMED.flatMap(p => p.a)]), stray = [...new Map(ans.flatMap(a => a.e).filter(e => !known.has(e.name)).map(e => [e.name, e])).values()];
  // 새 주에 처음 보는 이름이 나오면 전화로 확인할 칸으로 넣는다. 공식 목록과 잇는 것은 사람이 한다
  for (const e of stray) { const on = ans.filter(a => a.e.some(x => x.name === e.name)); ai.push({ cq: weeksOf.map(s => on.filter(a => a.slug === s).length), k: 'a' + crypto.createHash('sha1').update(e.name).digest('hex').slice(0, 6), n: e.name, a: [e.name], re: /(?!)/, c: on.length, on, w: on.at(-1).w, e: `${G}/e/${encodeURIComponent(e.slug)}`, g: '위치는 전화로', t: '', o: 0, d: '', u: '', m: 0, q: [], new: 1 }); }
  const taken = new Set(NAMED.filter(p => p.r || p.x).map(p => park(p.o).replace(/\s/g, ''))), pub = parks(rest, z).filter(p => !taken.has(p.n.replace(/\s/g, '')));
  // 용미리 수목장은 만장이지만 잔디장은 받는다. 같은 묘지라 AI가 꼽지 않은 곳으로 따로 적는다
  const lawn = find('용미리 제1묘지 자연장지'); pub.push({ k: 'pyongmi', n: '용미리 1묘지 잔디장', g: '서울', in: SEOUL, t: lawn?.[5] || '', f: [['잔디장', 5e5, 0, 40]], u: 'https://www.sisul.or.kr/open_content/memorial/use/nature.jsp', d: DAY });
  const pairs = ai.filter(limited).flatMap(p => p.on.map(a => ({ p, a, ok: told(a.t, p) }))), hit = new Set(pairs.map(x => x.a)), yes = new Set(pairs.filter(x => x.ok).map(x => x.a)), top = ai.find(p => p.n === '국립하늘숲추모원'), now = l => [...l].filter(a => a.w === last).length;
  for (const p of ai) if (p.x) p.y = pairs.filter(x => x.p === p && x.ok).length;
  // GenRank.com 질문 화면의 '13/24'와 같은 수: 그 주까지 최근 네 주, AI 여섯의 답 24개 가운데 그 이름이 나온 답
  const ask = [...Map.groupBy(ans, a => a.slug)].map(([slug, l]) => ({ slug, n: l.length, top: [...Map.groupBy(l.flatMap(a => [...new Set(a.e.map(e => e.name))]).filter(n => !SKIP.includes(n)), n => n)].map(([n, x]) => [n, x.length]).sort((a, b) => b[1] - a[1]).slice(0, 3) }));
  // 받아 둔 기록 전체(2026-10-25 주부터)에서 마지막 주에 처음 나온 곳. 표기가 바뀐 이름은 답의 글자에서도 찾는다
  const past = every.slice(0, -1).flatMap(read), first = ai.filter(p => p.on.some(a => a.w === last) && !past.some(a => a.e.some(e => p.a.includes(e.name)) || p.re.test(a.t))), since = every[0];
  // 국립하늘숲추모원이 나온 답: 주마다 [주, 답 수, 만장이라고 말한 답 수]. 그 답들이 붙인 근거 주소는 collect.mjs가 열어 본 결과(cites.json)와 맞댄다
  const mine = pairs.filter(x => x.p === top), ledger = weeks.map(w => [w, mine.filter(x => x.a.w === w).length, mine.filter(x => x.a.w === w && x.ok).length]), next = new Date(Date.parse(last) + 7 * 864e5).toISOString().slice(0, 10);
  const seen = fs.existsSync(new URL('cites.json', D)) ? J('cites.json') : {}, refs = mine.flatMap(x => x.a.c.map(c => ({ ...c, on: seen[c.url] || {}, x }))), isNotice = u => /^https?:\/\/sky\.fowi\.or\.kr\/.*board/.test(u), press = refs.filter(c => c.on.full && !isNotice(c.url));
  const own = c => /(^|\.)genrank\.com$/.test(new URL(c.url).hostname), cite = refs.length && refs.every(c => c.url in seen) ? { n: refs.length, uniq: new Set(refs.map(c => c.url)).size, self: refs.filter(own).length, intro: refs.filter(c => c.on.sky && !isNotice(c.url)).length, notice: refs.filter(c => isNotice(c.url)).length, shut: refs.filter(c => !c.on.ok && !own(c)).length, press: press.filter(c => !c.x.ok).map(c => [c.url, c.title, c.x.a.ai, c.x.a.w]) } : null;
  const stat = { weeks, last, ask, total: ans.length, places: ai.length, checked: ai.filter(p => p.d && !p.r?.any).length, pub: ai.filter(p => p.o).length, limited: hit.size, told: yes.size, nowAll: ans.filter(a => a.w === last).length, nowLimited: now(hit), nowTold: now(yes), sky: top?.c || 0, skyTold: pairs.filter(x => x.p === top && x.ok).length, rank: RANK, warn: ans.filter(a => !mine.some(x => x.a === a) && told(a.t, top)).map(a => [a.ai, a.w, a.slug]), first: first.map(p => p.n), firstFull: first.filter(p => p.x).map(p => p.n), since, ledger, next, cite };
  stat.byWeek = weeks.map(w => [w, ans.filter(a => a.w === w).length, [...hit].filter(a => a.w === w).length, [...yes].filter(a => a.w === w).length]);
  const fire = fires.map(f => [...f, PYRE.find(([re]) => re.test(f[2]))?.[1] || [METRO.includes(f[0]) ? f[0] + '|' : f[0] === '제주' ? '제주|' : f[0].startsWith('전남광주') && /구$/.test(f[1]) ? '광주|' : `${sido(f[0])}|${f[1].split(' ')[0]}`]].with(0, f[0].startsWith('전남광주') ? (/구$/.test(f[1]) ? '광주' : '전남') : f[0]));
  // 고를 수 있는 주소
  const units = [...new Set([...J('funeral/funeral-list.json').slice(1), ...rest.map(r => [r[1], r[2]])].filter(r => r[0] && r[1]).map(r => { const a = r[0].startsWith('전남광주') && /구$/.test(r[1]) ? '광주' : sido(r[0]), b = r[1].split(' ')[0]; return /^전남광주/.test(b) ? '' : `${a}|${b === r[0] ? '' : b}`; }).concat([...METRO, '광주', '제주'].map(a => a + '|'), SEVEN, ['경기|과천시']))].filter(Boolean).filter(u => u !== '세종|세종특별자치시').sort((a, b) => a.localeCompare(b, 'ko'));
  const thin = p => { const { a, o, on, re, new: _, ...x } = p; return { ...x, o: p.o, al: [...new Set([p.n, ...a, ...(NICK[p.n] || [])].map(n => plain(n.replace(/\(.*?\)/g, ''))))].filter(n => n.length > 2 && n !== '서울시립승화원') }; };
  // 붙여 넣기의 예시: 국립하늘숲추모원을 꼽은 답 가운데 가장 최근 ChatGPT의 답(없으면 가장 최근 답)
  const egs = mine.map(x => x.a), eg = egs.findLast(a => a.ai === 'ChatGPT') || egs.at(-1), ex = eg && { ai: eg.ai, w: eg.w, t: eg.t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\(\s*[\w.-]+\.\w+\s*\)|https?:\S+|\*\*/g, '').trim() };
  const quote = (t, p) => { const s = tidy(about(t, p.re).map(tidy).join(' ')); return s.length > 300 ? s.slice(0, 298).replace(/\s\S*$/, '') + '…' : s; };
  return { quote, data: { ai: ai.map(thin), pub, fires: fire, units, ex, stat }, ai, ans, pairs, stat, stray };
}
