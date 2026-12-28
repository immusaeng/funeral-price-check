// GenRank가 보관한 AI 답변 원문에서 장례식장마다 AI가 한 말을 뽑는다. 이용자 후기가 아니라 AI의 말이다.
// 말의 성격 bad: 0 좋은 말, 1 아쉬운 말, 2 평가 없이 사실만. 한 문장에 갈래가 둘이면 나눠서 센다
// 줄 머리에 그곳 이름이 있거나, 그 이름 아래 들여쓴 줄(제목이면 다음 제목 전까지)일 때만 그곳의 말로 친다. 애매하면 버린다
export const TAGS = { 주차: /주차/, 교통: /지하철|역세권|대중교통|KTX|버스|접근성|교통|셔틀|IC|환승|(?<![지권구])역(?=[ (·,.에과]|$)/, 비용: /비용|저렴|비싸|비싼|합리적|가격|할인|감면|사용료|빈소료/, 음식: /음식|식사|식당|조리/, 시설: /시설|깨끗|깔끔|쾌적|현대|리모델링|넓|규모|신축|호텔|대기 공간|대기실|휴게|매점|실내|빈소 ?(\d|다수|여러|수)|(?<!\d)\d+ ?(개 ?)?(실|호실)(?![가-힣])|\d ?평형|안치 ?\d|\d+ ?개 ?이상의 빈소/ };
// 갈래 말처럼 보이지만 다른 뜻인 표현. 갈래를 정하기 전에 지운다
const NOT = /공개 시설 ?정보(상|에는)?|시설 정보|(공설|공공|공립|사설|민간|화장|봉안|전문|타) ?시설(?! (사용료|이용료))|시설 (?=사용료|이용료)|(대|소|중)규모 (조문객|장례|가족장|일반장)|(조문객?|장례|큰) 규모(의 장례)?|규모에 따[라른]\S*|주차 (요금|비용)[^,.]{0,12}(감면|할인|무료)|주차 (요금|비용|할인|관련 혜택)|무료 주차/g;
export const kinds = c => { const park = /주차/.test(c), s = c.replace(NOT, ' '), l = Object.keys(TAGS).filter(k => k === '주차' ? park : TAGS[k].test(k === '시설' && park ? s.replace(/넓|규모|여유/g, '') : s)); return l; };
const PLUS = /좋|훌륭|편리|편하|편한|넓|깨끗|깔끔|쾌적|저렴|합리|만족|넉넉|무료|수월|현대적|최신|리모델링|호평|친절|가까|우수|뛰어|여유|투명|용이|적은 편|적습|낮은|할인|감면|혜택/;
const MINUS = /혼잡(?!도)|불편|떨어지|떨어집|헷갈|좁|협소|멀|비싼|비싸|비용[^.]{0,12}높은 편|부담이 (있|크|될)|대기가 (발생|있)|주의|어려울|어렵|유료|부족할|아쉬|짧|낡|노후/;
const ADVICE = /오래된 (정보|자료)|확인하|확인해|문의|알려주|알려 주|비교해|비교하|전화로|원하시면|추천해 드|살펴보|고르|선택하|선택 시/;
const HALL = /장례식장|장례문화원|병원|의료원|국화원|백합원|추모공원|영락원/;
const clean = s => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, (_, t) => /\.(com|kr|net|org)/.test(t) ? '' : t).replace(/\(\s*\)/g, '').replace(/https?:\S+/g, '').replace(/ ?__\S+__\w*/g, '').replace(/\[[\d, ]+\]/g, '').replace(/\*\*|__|`|\[강조 표시 (시작|끝)\]/g, '').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
const at = name => { // 이름을 띄어쓰기와 상관없이, 앞이 한글이 아닌 자리에서만 찾는다
  let k = name.replace(/\(.*?\)|주식회사|㈜|광역시|특별시|\s/g, ''); // 부산광역시의료원=부산의료원
  if (/^[가-힣]+대학교.{5,}/.test(k) && k.replace(/^[가-힣]+?대학교/, '').replace(/장례식장$/, '').length >= 5) k = k.replace(/^[가-힣]+?대학교/, ''); // 인제대학교해운대백병원=해운대백병원
  const bare = k.replace(/장례식장$/, ''), use = bare.length >= 4 ? bare : k;
  return new RegExp('(?<![가-힣A-Za-z])(?:[가-힣]+대학교\\s*)?' + [...use].map(c => c.replace(/[^가-힣A-Za-z0-9]/, '\\$&')).join('\\s*') + (use === k ? '' : '(\\s*(장례식장|전문장례식장))?'), 'g');
};
// 문장을 마디로 나눠 갈래마다 성격을 정한다. 한 마디가 두 갈래를 말하면 둘 다 센다. 갈래 말이 없는 마디는 앞 마디를 잇는다. 한 갈래에 좋은 말과 아쉬운 말이 함께 있으면 아쉬운 말로 친다
export function judge(s) {
  const got = {}; let tags = [];
  for (const c of s.split(/,\s+|(?<=[가-힣](?:지만|으나|는데|으며|이며|하며|하고|있고|많고|좋고|넓고))\s+|(?<=다\.)\s+/)) {
    const now = kinds(c); if (now.length) tags = now;
    const v = MINUS.test(c) ? 1 : PLUS.test(c) || /장점/.test(c) ? 0 : 2;
    for (const tag of tags) got[tag] = got[tag] === 1 || v === 1 ? 1 : got[tag] === 0 || v === 0 ? 0 : 2;
  }
  return Object.entries(got);
}
// 빈 방을 두고 한 말 → 2 오늘 방이 있거나 없다고 알려 줌, 1 있는지 확인하라고 함, 0 말하지 않음. 답변 하나를 통째로 넣는다
const ROOM = /(빈소|호실|빈 ?방|빈자리)[^.]{0,25}(비어|비었|남아|남은|남았|여유|현황|잔여|가용|유무|자리가? ?(있|없)|(가능|예약|이용|배정|사용) ?(가능 ?)?여부)|공실|잔여 ?빈소|만실/, LOOK = /확인|문의|연락|파악|물어|알아보|체크|상담/;
const NOW = /(오늘|지금|현재|실시간|\d+시 기준)[^.]{0,30}(빈소|호실|빈 ?방|방)[^.]{0,20}((비어|남아) ?있(습|어|는|음)|남았|없습니다|만실|\d+(개|곳|실) (있|남|비))|(현재|지금|오늘) ?만실/;
export function vacancy(text) {
  const l = text.split(/\n|(?<=[다요]\.)\s/).map(clean);
  return l.some(s => NOW.test(s) && !LOOK.test(s) && !/여부|수 있|경우|때/.test(s)) ? 2 : l.some(s => ROOM.test(s) && LOOK.test(s.replace(/확인할 수 있|비교해|문의처/g, ''))) ? 1 : 0;
}
console.assert(vacancy('현재 빈소 3개 남아 있습니다.') === 2 && vacancy('지금 만실입니다.') === 2 && vacancy('빈소 이용 가능 여부는 전화로 확인하세요.') === 1 && vacancy('실시간 빈소 공실 여부를 먼저 확인해야 합니다.') === 1 && vacancy('빈소가 넓고 주차가 편합니다.') === 0);
const num = (n, man) => Math.round(parseFloat(n.replace(/,/g, '')) * (man ? 1e4 : 1));
// 하루 빈소료를 숫자로 말한 것. [원, 'avg' 평균 | 'min' 부터]. 총 장례비나 예상 비용은 뺀다
export function pay(s) {
  if (/예상|무빈소|총|조문객이|인분|안치/.test(s)) return null;
  const a = s.match(/빈소[^.,|\d]{0,10}평균[^.,|\d]{0,10}(\d[\d,.]*)\s*(만)?\s*원(?!대)/) || s.match(/평균 빈소[^.,|\d]{0,10}(\d[\d,.]*)\s*(만)?\s*원(?!대)/) || s.match(/1일 평균[^.,|\d]{0,8}(\d[\d,.]*)\s*(만)?\s*원(?!대)/);
  const m = !a && s.match(/(?:1일|하루)[^.,|\d]{0,14}(\d[\d,.]*)\s*(만)?\s*원부터/), x = a || m, w = x && num(x[1], x[2]);
  return w >= 1e5 && w <= 5e6 ? [w, a ? 'avg' : 'min'] : null;
}
// 전체 주차 대수로 말한 것 → { cars: [적게, 많게], least }. 상주 차 몇 대까지 무료라는 말은 전체가 아니라서 뺀다. least: "몇 대 이상"이나 "무료 주차 몇 대"는 전체가 더 많아도 틀린 말이 아니다
export function lots(s) {
  if (!/주차/.test(s)) return null;
  const N = '(\\d{1,3}(?:,\\d{3})+|\\d+)', v = x => +x.replace(/,/g, '');
  for (const m of s.matchAll(new RegExp(`(?:${N} *대? *[~∼～–-] *)?${N} *여?(대|면)(?!학)`, 'g'))) {
    if (/(상주|유족|유가족)[^,.\d]{0,12}$/.test(s.slice(0, m.index))) continue;
    const hi = v(m[2]), lo = m[1] ? v(m[1]) : hi;
    return { cars: lo < hi ? [lo, hi] : [hi, hi], least: /이상/.test(s) || /무료 ?주차(?!장)[^,.\d]{0,8}$/.test(s.slice(0, m.index)) };
  }
  return null;
}
export function sayings(text, names) { // names: 이 답변에 나온 이름 → [{ name, text, tag, bad, cars, least }]
  const res = names.map(n => [n, at(n)]), out = [];
  let cur = null;
  for (const raw of text.split('\n')) {
    const line = clean(raw), ind = raw.match(/^\s*/)[0].length;
    if (!line || /^[-|: ]+$/.test(line)) continue;
    const head = /^\s*#/.test(raw), body = line.replace(/^([-*•]|\d+[.)]|#+|\|)\s*/, '');
    const hits = res.map(([n, re]) => [n, [...body.matchAll(re)][0]]).filter(h => h[1]), longest = hits.filter(([, m]) => !hits.some(([, o]) => o !== m && o.index <= m.index && o.index + o[0].length >= m.index + m[0].length && o[0].length > m[0].length));
    const spots = new Set(longest.map(h => h[1].index));
    if (spots.size > 1) { cur = null; continue; }
    if (spots.size === 1) {
      const [name, m] = longest[0];
      if (m.index > 24) { cur = null; continue; }
      cur = { name, ind, head };
      say(body.slice(m.index + m[0].length).replace(/^\s*(\([^)]*\))?\s*[:|—–-]?\s*/, ''));
      continue;
    }
    if (!cur) continue;
    if (head || HALL.test(body.slice(0, 30)) || !(ind > cur.ind || (cur.head && !/^\d+[.)]/.test(line)))) { cur = null; continue; }
    say(body);
  }
  function say(t) {
    for (let s of t.split(/(?<=[다요음임함됨]\.)\s+|\s*\|\s*/)) {
      const p = pay(s); if (p) out.push({ name: cur.name, won: p[0], kind: p[1] });
      s = s.replace(/^\s*(은|는|이|가|과|와|의|의 경우,?|내\))(?= )|^[.,·|: )]+/, '').replace(/^.{0,30}?0\d{1,2}-\d{3,4}-\d{4}\s*[.,·]?\s*/, '').trim()
        .replace(/^(특징 및 추천 이유|이용 팁 및 주의점|규모 및 주의사항|추천 대상|특징|추천 이유|장점|주차 공간|규모 및 시설|시설 및 규모|시설|위치|참고|비고)\s*[:.]\s*/, '').trim();
      if (/^같(은|이) |^[^가-힣A-Za-z0-9(“"]|^(내|에서|로|까지|부터|에|을|를|이며|인)[ ).]|^\S{0,3}[)\]’~]/.test(s) || s.length < 10 || s.length > 170 || ADVICE.test(s) || HALL.test(s.replace(/대학병원|종합병원|병원 (내|부설|직영|이용)|장례식장 (내|뒤|앞|건물|중)|병원에서/g, '')) && !/^(이|본) /.test(s) && /[가-힣]{2,}(병원|장례식장|의료원|국화원|백합원)/.test(s)) continue;
      const cars = lots(s), minus = MINUS.test(s);
      if (!cars && !minus && !PLUS.test(s)) continue;
      const l = judge(s); if (l.some(([tag, bad]) => bad !== 2 || cars && tag === '주차')) for (const [tag, bad] of l) out.push({ name: cur.name, text: s, tag, bad, ...(cars && tag === '주차' ? cars : {}) });
    }
  }
  return out;
}
const t = sayings('- **가나병원 장례식장 (중구)**\n  - 특징: 주차 공간이 넓습니다. 약 300대 주차 가능\n- **다라병원 장례식장**\n  - 시설이 깨끗합니다.\n\n### 팁\n- 주차가 편리한 곳이 좋습니다.', ['가나병원 장례식장']);
console.assert(t.length === 2 && t[1].cars[0] === 300 && t.every(x => x.name === '가나병원 장례식장'), t);
const j = s => judge(s).join(' ');
console.assert(j('주차 공간이 넓은 것이 장점이지만, 대중교통 접근성은 다소 떨어집니다.') === '주차,0 교통,1' && j('주차 746대, 빈소 8실') === '주차,2 시설,2' && j('빈소 6개실, 안치 8구, 주차 200대') === '시설,2 주차,2' && j('주차 관련 혜택이 있음') === '주차,0' && j('무료 주차') === '주차,0' && j('25평형부터 110평형까지 있고') === '시설,2' && j('건물 관리와 음식 평판이 우수하고 시설이 깨끗하다') === '음식,0 시설,0' && j('민간 시설보다 비용 부담이 적은 편입니다.') === '비용,0' && j('주차장은 넓지만 혼잡합니다.') === '주차,1', j('주차 공간이 넓은 것이 장점이지만, 대중교통 접근성은 다소 떨어집니다.'));
console.assert(pay('빈소 5개, 빈소료 평균 900,000원').join() === '900000,avg' && pay('1일 최저 비용이 59만원부터 시작').join() === '590000,min' && !pay('예상 총비용은 81만~774만 원') && pay('빈소 평균 비용은 56만 원 정도')[0] === 560000);
{ const l = s => { const x = lots(s); return x && x.cars.join('~') + (x.least ? '+' : ''); };
  console.assert(!l('상주 차량 7대까지 무료 주차를 지원하며 조문객은 1시간 무료입니다.') && !l('상주용 차량 7대 무료 주차 및 동문 할인') && !l('상주 무료주차 3대 지원') && l('병원 주차장에 약 700대 주차할 수 있으며 상주 차량 3대는 무료입니다.') === '700~700' && l('주차 환경(약 150~190대 수용 및 무료 주차)') === '150~190' && l('공식 안내상 무료 주차는 70대입니다.') === '70~70+' && l('120대 규모의 무료 주차장') === '120~120' && l('525면 주차(1시간 무료)') === '525~525' && l('빈소 6곳(30~127평), 주차 1,000대') === '1000~1000', '주차 대수 예문'); }
