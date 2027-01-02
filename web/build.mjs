// 화면 생성: node web/build.mjs  →  web/site/ (지역별 정적 페이지)  (데이터는 node collect.mjs 로 누적)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { makeCards, put } from './cards.mjs';
import { match, alias, nick } from './match.mjs';
import { inRegion } from './regions.mjs';
import { compare, much, wk, torn, esc, won, OPT, blocks, lot, cost, share, height, josa, said as words, checks, checkList, roomOf, RULE, day, dot, parking, NOPARK, phrases, split, near, thrift, rooted } from './compare.mjs';
import { sayings, vacancy } from './said.mjs';
import { extra } from './extra.mjs';
import { cited, common, label, about } from './sources.mjs';
import { META, head } from './head.mjs';
import { graves, limited } from './graves.mjs';
import { cell, count, names as spots, tally, band, pyre as burn, callNow, asks, fees, where, dial, md, atlas, towns, spotOf, KEY, CHIPS } from './places.mjs';
const D = new URL('../data/funeral/', import.meta.url);
const J = f => JSON.parse(fs.readFileSync(new URL('../../' + f, D)));
const list = JSON.parse(fs.readFileSync(new URL('funeral-list.json', D))).slice(1);
const prices = new TextDecoder('euc-kr').decode(fs.readFileSync(new URL('prices.csv', D)))
  .replace(/ ?\bnull\b/g, '') // 원문에 글자 그대로 null이 적힌 칸
  .split(/\r?\n/).slice(1).filter(Boolean)
  .map(l => l.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g).map(v => v.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"').replace(/\s+/g, ' ').trim()));
// 호실 임대료의 기간 기준. 'day'=하루, 'half'=12시간, 'hour'=1시간, 'none'=표시 없음, null=호실 임대료가 아님
// ponytail: 파일에 기간 열이 없어 문구와 금액으로 추정한다. 원문 열이 생기면 교체
export function roomUnit(item, name, detail, won, kind = '') {
  const t = (name + ' ' + detail).replace(/(\d)\.(\d{3})(?!\d)/g, '$1,$2'); // 480.000 같은 표기
  if (item !== '시설임대료' || won <= 0 || /염습|입관|영결|화장장|봉안|안치|참관|발인|접객실 *추가|추가 *대실|수거|청소|주차|관리비|휴게|^상주방|(^|[^접])객실사용료/.test(name) || !((kind === '빈소+접객실' && !/로비|안치|관 *리 *비|휴[게계]/.test(t)) || /호|평|㎡|m2|분향|빈소/.test(t))) return null;
  if (/게스트룸/.test(t) || (/객실/.test(t) && !/접객|분향|빈소/.test(t) && kind !== '빈소+접객실')) return null; // 묵는 방
  // 삼일장 한 번 값으로 적은 행. '3일 중 1일 적용', '1일 (3일장: n원)'처럼 하루 값인 행은 뺀다
  if (/2박 *3일|[23]일 *(간|장|기준)|^3일$|\(3일\)/.test(t) || /^3일$/.test(detail.trim())) {
    if (/상조|DC|무료/i.test(t)) return null;
    if (!/[23]일 *중|1일 *\(|1일 *사용료|[23]일 *요금|시간당 *[\d,]+원\/2박/.test(t) && won >= 200000) return 'set';
    if (/시간당 *[\d,]+원\/2박/.test(t)) return 'set';
  }
  if (/^(1?일|하루)$/.test(detail.trim())) return 'day'; // 기간 칸에 '일', '시간'만 적은 곳
  if (/^1?시간$/.test(detail.trim())) return won < 200000 ? 'hour' : null;
  // 문구에 함께 적힌 금액과 24배·12배 관계면 그것으로 정한다
  const said = [...t.matchAll(/(\d{1,4}(?:,\d{3})+)/g)].map(m => +m[1].replace(/,/g, ''));
  if (said.some(a => Math.abs(a / won - 24) < 1)) return 'hour';
  if (said.some(a => a >= 2000 && Math.abs(won / a - 24) < 1)) return 'day';
  if (/1일 *1?시간 *기준/.test(t) && won < 100000) return 'hour';
  if (/시간/.test(t) && (won <= 50000 || (/시간당/.test(t) && won < 200000))) return 'hour';
  // 문구에 적힌 시간당 금액이 곧 행의 금액이면 1시간 요금
  if (/시간/.test(t) && !/24시간|12시간/.test(t) && [...t.matchAll(/([0-9]{1,3}(?:,[0-9]{3})+) *원/g)].some(m => +m[1].replace(/,/g, '') === won)) return 'hour';
  if (/1일\/시간/.test(t) && won < 100000) return null; // 하루인지 시간인지 원문으로 알 수 없다
  if (/12시간 *기준/.test(t)) return 'half';
  if (/1일|24시간|24h|\/ *일(?![반회])/.test(t)) return 'day';
  if (/시간/.test(t)) { // "1시간 n원" 문구와 금액을 비교
    const n = +(t.match(/([0-9]{1,3}(?:,[0-9]{3})+)\s*원/)?.[1].replace(/,/g, '') || 0);
    if (n && Math.abs(won / n - 24) < 1) return 'day';
    if (n && Math.abs(won / n - 12) < 1) return 'half';
    return won < 200000 ? 'hour' : 'none';
  }
  if (/1회/.test(t)) return null;
  if (/1실/.test(t)) return 'day';
  return won < 100000 ? null : 'none'; // 기간 표시가 없는 소액은 시간당·평당 요금일 수 있어 뺀다
}
console.assert(roomUnit('시설임대료', '특실', '1일', 800000, '빈소+접객실') === 'day' && roomUnit('시설임대료', '로비사용', '24시간 사용료', 200000, '빈소+접객실') === null && roomUnit('시설임대료', '2호실', '일', 500000) === 'day');
console.assert(roomUnit('시설임대료', '601호 57평', '1일', 385500) === 'day' && roomUnit('시설임대료', '2호실', '1시간', 25000) === 'hour'
  && roomUnit('시설임대료', '빈소', 'VIP 1시간 48,000원', 1152000) === 'day' && roomUnit('시설임대료', '6호실', '64평', 590000) === 'none'
  && roomUnit('시설임대료', '3호실', '65평', 30000) === null && roomUnit('시설임대료', 'VIP (1일 1,440,000원) 1시간(60,000원)', '160평', 60000) === 'hour' && roomUnit('시설임대료', '입관실', '1회', 200000) === null
  && roomUnit('시설임대료', '특실', '분향실접객실이용료(1일840,000원/시간당35,000원)', 840000) === 'day' && roomUnit('시설임대료', '301호(85평)', '480.000(1일)', 20000) === 'hour'
  && roomUnit('시설임대료', '접객실,빈소 사용료', '시간당 35,000원/2박3일1,800,000원', 1800000) === 'set' && roomUnit('시설임대료', '임대료(3호)', '1실/24시간/3일간', 1800000) === 'set'
  && roomUnit('시설임대료', '2호실(264㎡)', '1일 (3일장: 1,488,000원)', 744000) === 'day' && roomUnit('시설임대료', '특2호', '3일중 1일 적용', 500000) === 'day' && roomUnit('시설임대료', '빈소임대료(50평)', '24시간 기준(3일 장례시 2일요금 적용)', 500000) === 'day');

const AI = { 'anthropic': 'Claude', 'google': 'Gemini', 'openai': 'ChatGPT', 'serpapi/google-ai-overview': '구글 AI 개요', 'serpapi/naver-ai-mode': '네이버 AI탭', 'serpapi/naver-ai-overview': '네이버 AI 브리핑' };
const aiName = id => AI[id] || AI[id.split('/')[0]] || id.replace('serpapi/', '');
const DAYS = { day: 1, half: 2, hour: 24, set: .5, none: 1 }; // set: 삼일장 한 번 값. 이틀 치로 본다
// 하루 기준이 있으면 그것만, 없으면 12시간, 그것도 없으면 표시 없는 행
function rent(rows) {
  let all = rows.map(p => [roomUnit(p[3], p[5], p[6], +p[7], p[4]), p[5], p[6], +p[7], p[4]]).filter(r => r[0]);
  // 방 전체 요금이 따로 있는 곳의 '분향실 사용료' 한 줄은 방이 아니라 덧붙는 값이다
  const add = r => /분향/.test(r[1] + r[2]) && !/접객|접견|\d *호|평|㎡|m2|특실/.test(r[1] + r[2]), full = all.filter(r => !add(r));
  if (full.length) all = all.filter(r => !add(r) || r[3] * DAYS[r[0]] >= Math.min(...full.map(x => x[3] * DAYS[x[0]])) / 2);
  const unit = ['day', 'half', 'hour', 'set', 'none'].find(u => all.some(r => r[0] === u)) || null;
  // 분향실과 접객실을 따로 받는 곳은 한 줄만으로 빈소 값을 말할 수 없다
  const parts = all.map(r => { const t = /분향|빈소|접객|접견/.test(r[1] + r[2]) ? r[1] + r[2] : r[4]; return (/분향|빈소/.test(t) ? 1 : 0) + (/접객|접견/.test(t) ? 2 : 0); });
  // 접객실만의 요금 행. 분향실 값만 남은 곳이면 둘을 더해야 한다
  const hall = rows.filter(p => p[3] === '시설임대료' && +p[7] > 0 && /접객실|접견실/.test(p[5]) && !/분향|빈소|추가/.test(p[4] + p[5] + p[6]));
  if (hall.length && parts.length && parts.every(p => p === 1)) return { unit: 'split', rooms: [...all.map(r => [r[1], r[2], r[3]]), ...hall.map(p => [p[5], p[6], +p[7]])].sort((x, y) => x[2] - y[2]) };
  if (parts.includes(1) && parts.includes(2) && !parts.includes(3) && !parts.includes(0)) return { unit: 'split', rooms: all.map(r => [r[1], r[2], r[3]]).sort((x, y) => x[2] - y[2]) };
  return { unit, rooms: all.filter(r => r[0] === unit).map(r => r.slice(1, 4)).sort((x, y) => x[2] - y[2]) };
}

// 지역 주민에게만 주는 요금. 대표 가격·정렬은 이 행을 뺀 요금으로 하고, 표에는 모두 남긴다
const LOCAL = /수급자|관내|감면|본원 *입원|주민|[가-힣]{2}[시군도]민(?!장례)|부산, *경남, *울산|7개시/, OUTSIDER = /관외|타 ?시|타 ?지역|외부|개시 외/;
export const localOnly = t => /관내의 *배/.test(t) || (LOCAL.test(t) && !OUTSIDER.test(t)); // '관외는 관내의 배'라고 적은 값은 관내 요금
console.assert(localOnly('빈소 사용료 1일(부산, 경남, 울산)') && localOnly('2호실 관내') && !localOnly('2호실 관외') && !localOnly('빈소(타시도)') && !localOnly('시민장례식장 특실'));

// 장례식장이 아닌 것(상조·추모공원 등). 공식 목록에서 못 찾은 이름에만 적용한다
const notHome = /네이버 예약|화장장|추모|공원|상조|해양|바다장|e하늘|장례서비스|연구소|닷컴|라이프$|사람과사람|정수원|스카이$|바밍|평온당|반려동물|상장례|재단|사업소/;
// 지역 안 → 눈검사 별칭 → 같은 시도(수도권은 서울·경기·인천)에서 같은 이름이 하나뿐이면 '지역 밖'
const area = s => /^(서울|경기|인천)/.test(s) ? '수도권' : s;
// 지역 이름만 겹쳐 자동으로 잘못 이어지는 이름. 같은 곳이라는 근거가 없어 연결하지 않는다
const apart = new Set(['의정부성모장례식장', '의정부연세장례식장', '울산엘리야병원 북울산국화원장례식장', '남울산보람국화원', '미래한국병원장례식장', '영등포병원 장례식장']);
export function resolve(n, local) {
  if (apart.has(n)) return {};
  const hit = local.find(r => r[2] === alias[n]) || match(n, local).hit[0];
  if (!hit && n === '효병원장례식장 (김포)') return {}; // 답변은 김포, 같은 이름은 양평에만 있다
  if (hit) return { row: hit };
  if (notHome.test(n)) return { other: true };
  const far = match(n, list), row = (/정확|표기차/.test(far.how) && far.hit.length === 1 && local.length && area(far.hit[0][0]) === area(local[0][0]) && far.hit[0]) || (list.filter(r => r[2] === alias[n]).length === 1 ? list.find(r => r[2] === alias[n]) : null);
  return row ? { row, outside: true } : {};
}

// 공식 목록의 이름이 실제 이름과 다른 곳. 화면에서는 GenRank.com과 같은 이름을 쓴다
const NAME = { 아주대학병원장례식장: '아주대학교병원장례식장', '(주)비케이더블유 좋은강안병원지점': '비이케이더블유 좋은강안병원지점' };
const homes = {};
// 공원 이름은 장례식장이 아니라 화장장을 가리킬 때가 있다. 그 답에서 화장 이야기로만 나오면 장례식장으로 세지 않는다
export const pyre = (text, name) => { if (!/공원|승화원|연화장|하늘/.test(name) || /장례/.test(name)) return false; const k = name.split(' ')[0], l = text.split('\n').filter(x => x.replace(/ /g, '').includes(k)); return l.length > 0 && l.every(x => /화장/.test(x) && !/장례식장|빈소/.test(x)); };
console.assert(pyre('인천가족공원(화장장)과의 거리', '인천가족공원') && !pyre('수원시연화장: 빈소 7개', '수원시연화장 승화원') && !pyre('부산영락공원 | 시설 사용료가 저렴', '부산영락공원'));
function home(row) {
  const id = list.indexOf(row);
  if (!homes[id]) {
    const mine = prices.filter(p => p[2] === row[2].trim());
    const dup = list.filter(r => r[2].trim() === row[2].trim()).length > 1; // 가격 파일에 주소가 없어 동명 시설은 가릴 수 없다
    homes[id] = { raw: row[2], key: crypto.createHash('sha1').update(row[2] + row[3]).digest('hex').slice(0, 8), name: NAME[row[2].trim()] || row[2].replace(/\(주\)|주식회사/g, '').trim(), addr: row[3], gu: row[1], tel: row[4], halls: row[9], park: row[7], hp: row[16] === '병원', dup,
      ...(dup ? { unit: null, rooms: [] } : rent(mine)), sido: row[0],
      morgue: dup ? [] : mine.filter(p => p[3] === '안치실이용료' && !/염습|입관|특수|감염/.test(p[4] + p[5] + p[6])).map(p => /1일|24시간|하루/.test(p[5] + p[6]) ? +p[7] : /시간/.test(p[5] + p[6]) && +p[7] <= 15000 ? p[7] * 24 : 0).filter(n => n >= 10000),
      soup: dup ? [] : mine.filter(p => p[3] === '식사' && /육개장|육계장/.test(p[5] + p[6])).map(p => { const t = p[5] + ' ' + p[6], n = +(t.match(/(\d+) *인분/)?.[1] || (/1인/.test(t) ? 1 : 0)); return n ? Math.round(p[7] / n) : 0; }).filter(n => n >= 1000 && n <= 10000), // 범위 밖은 단위 오기로 보고 뺀다
      facility: [11, 12, 14, 15].map(i => /^(설치|있음|Y)/.test((row[i] || '').trim()) ? 1 : 0), more: dup ? {} : extra(mine), quotes: [], cars: [], pay: [], phones: [] };
    const h = homes[id], open = h.rooms.filter(r => !localOnly(r[0] + ' ' + r[1]));
    h.base = open.length ? open : h.rooms;
    h.resident = h.rooms.some(r => localOnly(r[0] + ' ' + r[1]));
  }
  return id;
}

const SHORT = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 충청남도: '충남', 충청북도: '충북' };
const short = s => SHORT[s] || s.replace(/(특별|광역)?(자치)?(시|도)$/, '');
const regions = J('data/regions.json').regions;
const rooms = [0, 0, 0]; // AI 답을 빈 방 이야기로 나눈 수: 말 없음, 확인하라고 함, 오늘 있거나 없다고 알려 줌
const week = fs.readdirSync(new URL('../snapshots/', D)).sort().at(-1);
const digits = s => String(s).replace(/\D/g, ''), burned = new Set(); // burned: 화장 이야기로만 나와 장례식장으로 세지 않은 이름
let total = 0, found = 0, outside = 0, other = 0;
const out = J('data/snapshots/' + week + '/results.json').results.map(q => {
  const slug = q.question.slug.split('--')[1], r = regions.find(x => x.slug === slug);
  const parent = regions.find(p => p.id === r.parent_id)?.name_ko;
  const local = list.filter(row => inRegion(r, parent, row));
  const models = q.responses.map(a => aiName(a.model_id)), of = (n, a) => pyre(a.response_text || '', n) ? (burned.add(n), { other: true }) : resolve(n, local);
  const found_ = new Map(), others = new Map(), refs = q.responses.map(cited);
  q.responses.forEach((a, i) => { for (const n of new Set((a.entities || []).map(e => e.name))) {
    const x = of(n, a);
    if (x.row) { const id = home(x.row); (homes[id].aka ||= new Set()).add(n); const h = found_.get(id) || found_.set(id, { id, ai: new Set(), outside: x.outside }).get(id); h.ai.add(i); }
    else (others.get(n) || others.set(n, { name: n, ai: new Set(), other: x.other }).get(n)).ai.add(i);
  } });
  for (const n of new Set(q.responses.flatMap(a => (a.entities || []).map(e => e.name)))) {
    const x = q.responses.filter(a => (a.entities || []).some(e => e.name === n)).map(a => of(n, a)).find((x, i, l) => x.row || i === l.length - 1); if (x.other) other++; else { total++; if (x.row) found++; if (x.outside) outside++; }
  }
  // 주별 추이: 그 주에 측정한 AI 중 이곳을 부른 AI의 비율 (GenRank 기록은 지역별 상위 이름만 제공)
  q.responses.forEach((a, i) => {
    const text = a.response_text || ''; rooms[vacancy(text)]++;
    for (const x of sayings(text, [...new Set((a.entities || []).map(e => e.name))])) {
      const row = of(x.name, a); if (!row.row || row.outside) continue;
      const h = homes[home(row.row)], park = +h.park || null;
      if (x.won) { if (!h.pay.some(y => y[0] === models[i])) h.pay.push([models[i], x.won, x.kind, slug]); continue; }
      if (!h.quotes.some(y => y[1] === x.text && y[2] === x.tag)) h.quotes.push([models[i], x.text, x.tag, x.bad, slug]);
      if (x.cars && !(x.least && park >= x.cars[1]) && !h.cars.some(y => y[0] === models[i])) { const [lo, hi] = x.cars; h.cars.push([models[i], Math.min(Math.max(park, lo), hi), slug, ...(lo < hi ? [`${lo.toLocaleString()}~${hi.toLocaleString()}대`] : [])]); } // 범위로 말했으면 정부 숫자에 가장 가까운 쪽으로 견준다
    }
    for (const m of text.matchAll(/\[([^\]]+)\]\(https:\/\/map\.naver\.com\/p\/entry\/place\/(\d+)/g)) { const x = resolve(m[1], local); if (x.row && !x.outside) homes[home(x.row)].place = m[2]; }
  });
  // AI가 그곳 이름과 같은 줄에 적은 전화번호가 정부 자료와 다르면 남겨 둔다
  q.responses.forEach((a, i) => { const bare = s => s.replace(/\(.*?\)|\s|\*/g, ''); for (const l of (a.response_text || '').split('\n')) { const t = [...new Set([...l.matchAll(/(?<![\d-])0\d{1,2}-\d{3,4}-\d{4}(?![\d-])/g)].map(m => m[0]))], ids = t.length === 1 ? [...new Set((a.entities || []).filter(e => bare(l).includes(bare(e.name)) || bare(l).includes(bare(e.name).replace(/(승화원|장례식장)$/, ''))).map(e => of(e.name, a)).filter(x => x.row && !x.outside).map(x => home(x.row)))] : []; const h = ids.length === 1 && homes[ids[0]]; if (h && h.tel && digits(h.tel) !== digits(t[0]) && !h.phones.some(p => p[0] === models[i])) h.phones.push([models[i], t[0], slug]); } });
  const hist = J('data/history/' + slug + '.json');
  const weeks = [...new Set(hist.points.map(p => p.week_start))].sort();
  let named = 0, tied = 0; for (const n of new Set(q.responses.flatMap(a => (a.entities || []).map(e => e.name)))) { const l = q.responses.filter(a => (a.entities || []).some(e => e.name === n)).map(a => of(n, a)), x = l.find((x, i) => x.row || i === l.length - 1); if (!x.other) { named++; if (x.row) tied++; } }
  const names = new Map(hist.entities.map(e => [e.id, resolve(e.name, local).row]));
  // 지난주와 견줘 새로 나온 곳과 빠진 곳. 주간 기록에 이름이 있는 곳(지역마다 10개까지)만 알 수 있다
  const told = w => { const m = new Map(); for (const p of hist.points) if (p.week_start === w && p.mentioned && names.get(p.entity_id)) { const id = list.indexOf(names.get(p.entity_id)); (m.get(id) || m.set(id, new Set()).get(id)).add(p.model_id); } return m; };
  const before = told(weeks.at(-2)), older = new Set(weeks.slice(0, -1).flatMap(w => [...told(w).keys()])), now = told(weeks.at(-1)), moves = weeks.at(-1) !== q.week_start ? { in: [], out: [], no: 1 } : {
    in: [...found_.values()].filter(h => !h.outside && now.has(h.id) && !before.has(h.id)).map(h => ({ id: h.id, n: h.ai.size, first: !older.has(h.id) })),
    out: [...before].filter(([id]) => !found_.has(id) && local.includes(list[id])).map(([id, s]) => ({ id: home(list[id]), n: s.size })) };
  for (const e of hist.entities) { const h = names.get(e.id) && found_.get(list.indexOf(names.get(e.id))); if (h) h.page ||= e.slug; }
  // 주간 기록에 없는 이름은 답변에 적힌 GenRank.com 주소를 쓴다
  for (const a of q.responses) for (const e of a.entities || []) { const x = of(e.name, a); if (x.row) { const h = found_.get(home(x.row)); h.page ||= e.slug; (h.pages ||= new Map()).set(e.slug, e.name); } }
  for (const h of found_.values()) {
    const ids = new Set([...names].filter(([, row]) => row && list.indexOf(row) === h.id).map(([id]) => id));
    h.trend = ids.size ? weeks.map(w => {
      const pts = hist.points.filter(p => p.week_start === w), all = new Set(pts.map(p => p.model_id));
      return [w, new Set(pts.filter(p => ids.has(p.entity_id) && p.mentioned).map(p => p.model_id)).size, all.size];
    }) : null;
  }
  const word = q.question.text.split(' ')[0], name = parent ? short(parent) + ' ' + r.name_ko : r.name_ko; // 질문이 부르는 이름이 행정 이름과 다르면 함께 적는다(일산과 고양시)
  return { slug, word, refs, up: parent, label: name.includes(word) ? name : `${name}(${word})`, asked: q.question.text + (parent ? ` (${short(parent)} ${r.name_ko})` : ''), name, question: q.question.text, models,
    said: q.responses.map((a, i) => ({ ai: models[i], names: [...new Set((a.entities || []).map(e => e.name))].map(n => { const x = of(n, a); return { n, page: a.entities.find(e => e.name === n).slug, id: x.row ? home(x.row) : null, outside: x.outside, other: x.other }; }) })),
    named, tied, moves, local: local.map(home), qslug: q.question.slug, week: q.week_start, homes: [...found_.values()].map(h => ({ ...h, ai: [...h.ai] })), others: [...others.values()].map(o => ({ ...o, ai: [...o.ai] })) };
}).sort((a, b) => a.name.localeCompare(b.name, 'ko'));

// ── 화면: 지역마다 정적 HTML 한 장 (web/site). 내용은 첫 HTML에 모두 들어 있다
const SITE = (process.env.SITE_URL || 'https://immusaeng.github.io/funeral-price-check').replace(/\/$/, ''); // 배포 주소를 알면 SITE_URL로 넘긴다(og:image 절대 주소, sitemap)
const G = 'https://www.genrank.com/ko-kr';
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
// 측정 주의 첫날(일요일). GenRank.com 화면의 '2026년 12월 20일'과 같다
const measured = dot, full = d => `${d.slice(0, 4)}년 ${day(d)}`;
// 마지막으로 GenRank.com을 확인한 날. collect.mjs가 끝까지 받았을 때만 적는다
const updated = (() => { const f = new URL('../updated.json', D); const t = fs.existsSync(f) ? new Date(JSON.parse(fs.readFileSync(f)).at) : fs.statSync(new URL('../snapshots/' + week + '/results.json', D)).mtime; return t.toLocaleDateString('sv', { timeZone: 'Asia/Seoul' }); })();
const CAT = G + '/c/services-care-funeral', qurl = r => G + '/q/' + encodeURIComponent(r.qslug), rurl = r => CAT + '/r/' + r.slug;
const UNIT = { day: '하루 사용료', half: '12시간 사용료', hour: '1시간 사용료', set: '삼일장 한 번 사용료', none: '사용료, 기간 표시 없음', split: '분향실·접객실 따로 받음' };
const DAY = { day: 1, half: 2, hour: 24, set: .5 };
const residentNote = h => !h.resident ? '' : h.base === h.rooms ? '<p class="none">지역 주민이나 입원환자 요금만 공개되어 있습니다. 해당하지 않으면 전화로 확인하세요.</p>' : '<p class="sub">지역 주민이나 입원환자 할인을 받지 않을 때의 요금으로 비교합니다. 할인 요금은 아래 표에 있습니다.</p>';
const source = `<p class="sub note"><a href="https://www.genrank.com">출처: GenRank.com</a> (AI 답변), ${link('https://www.data.go.kr/data/15178866/fileData.do', '보건복지부 전국 장사시설 및 장례용품 가격정보')} (2026-11-17). AI 답은 ${full(week)} 주에 잰 것이고(“${dot(week)}”), ${full(updated)}에 마지막으로 받았습니다. 추천 순위나 품질 평가가 아닙니다. 빈소 사용료는 호실 항목만 골랐고 총 장례비가 아닙니다. 계약 전에 전화로 확인하세요.</p>`;
const symbol = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="car"><rect width="7" height="13" rx="2"/><path d="M1.2 4h4.6l-.6 2H1.8zM1.6 10.6h3.8l-.4-1.2h-3z"/></g></defs></svg>';

const page = (file, [title, desc, image], body, { attr = '' } = {}) => { const up = file.includes('/') ? '../' : ''; put(new URL(file, OUT), `<!doctype html>
<html lang="ko">
${head({ site: SITE, file, up, title, desc, image: hasCards ? image : 'og.png' })}
<body data-root="${up}" data-week="${out[0].week}" data-got="${updated}"${attr}>
${symbol}
<main>
<p class="none" id="fail" role="alert" hidden></p>
<p class="none" id="stale" hidden>새 주 측정이 아직 반영되지 않았을 수 있습니다. 측정 주를 확인하세요.</p>
${body}
${source}
<p class="sub"><a href="${up}index.html">처음으로</a> <a href="${up}binso.html">빈소 정하기</a> <a href="${up}check.html">AI 답과 정부 자료</a> <a href="https://github.com/immusaeng/funeral-price-check">코드</a> <a href="https://github.com/immusaeng/funeral-price-check/issues/new">틀린 정보 알리기(GitHub 로그인 필요)</a></p>
</main>
<script src="${up}app.js" type="module"></script>
</body>
</html>
`); };

const OUT = new URL('site/', import.meta.url);
fs.mkdirSync(new URL('h/', OUT), { recursive: true }); fs.mkdirSync(new URL('q/', OUT), { recursive: true });
for (const f of ['style.css', 'phone.css', 'og.png', 'app.js', 'compare.mjs', 'places.mjs', 'places.js']) put(new URL(f, OUT), fs.readFileSync(new URL(f, import.meta.url)));
fs.cpSync(new URL('look/', import.meta.url), new URL('look/', OUT), { recursive: true }); // 글꼴과 조등 그림
put(new URL('status.json', OUT), JSON.stringify({ ok: true }));

// 화장시설의 어른(15세 이상) 일반 요금. [시도, 시군구, 이름, 전화, 관내, 관외]. 관내와 관외 가운데 하나라도 가릴 수 없으면 0
const fires = (() => {
  const z = new TextDecoder('euc-kr').decode(fs.readFileSync(new URL(fs.readdirSync(D).find(f => f.startsWith('3.')), D))).split(/\r?\n/).slice(1).filter(Boolean).map(l => l.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g).map(v => v.replace(/,$/, '').replace(/^"|"$/g, '').replace(/\s+/g, ' ').trim())).filter(r => r[0] === '화장시설' && r[3] === '시신' && +r[6] > 0)
    // '주민등록 또는 외국인등록'은 일반 요금이다. 외국인만의 요금 줄로 잘못 거르지 않게 줄여 둔다
    .map(r => r.with(5, r[5].replace(/주민등록(을 두거나| 또는) 외국인등록(대장)?/g, '주민등록').replace('관내 및 준관내 자격', '관내 자격').replace(/\(관외 무연고.*?\)/, '').replace('관내/인접', '관내')));
  return JSON.parse(fs.readFileSync(new URL('fire-list.json', D))).slice(1).filter(r => r[2]).map(r => {
    const l = z.filter(p => p[2] === r[2].trim() && !/소인|미만|이하|행려|무연고|유공|수급|감면|준관내|인접|연접|특례|국립묘지|군복|군복부|배우자|태아|유골|예우|기타|협약|등록기준지|말소|거소|외국|장애/.test(p[4] + ' ' + p[5])), out = p => /갖추지 않은|해당하지 않는|관외|이외|외 ?지역|도외|외의|외 (주민|사용자|거주)|아닌|[시군도] 외|관할 ?구역 외|타 ?지역/.test(p[4] + ' ' + p[5]), pick = (a, f) => a.length ? f(...a.map(p => +p[6])) : 0;
    const a = pick(l.filter(p => !out(p)), Math.min), b = pick(l.filter(out), Math.max);
    return [short(r[0]), r[1], r[2].trim(), r[4], a && b && a > b ? 0 : a, a && b && a > b ? 0 : b]; });
})();
const mentioned = new Set(out.flatMap(r => r.homes.map(x => String(x.id))));
for (const row of list) if (row[2]?.trim()) home(row);
// 이곳을 가장 많이 부른 질문: [부른 AI 수, 물은 AI 수, GenRank.com 주소, 주]
const said = {}, names = x => [...x.pages].map(([s, n]) => [n, G + '/e/' + encodeURIComponent(s)]);
const root = {}; // 그 질문에서 이곳을 말한 AI들이 함께 붙인 근거 사이트. 모양은 compare.mjs 머리말의 d
for (const r of out) for (const x of r.homes) if (!said[x.id] || x.ai.length > said[x.id][0]) {
  said[x.id] = [x.ai.length, r.models.length, G + (x.page ? '/e/' + encodeURIComponent(x.page) : '/q/' + encodeURIComponent(r.qslug)), r.week, ...(x.pages?.size > 1 ? [names(x)] : [])];
  const c = common(r.refs, x.ai), on = c?.[1] || [];
  root[x.id] = { s: c ? label(c[0]) : '', t: c?.[0] || '', n: on.length, l: [...x.ai].sort((a, b) => on.includes(b) - on.includes(a) || a - b).map(i => [r.models[i], on.includes(i) ? r.refs[i].get(c[0]) : '', r.refs[i].size]) };
}
const cut = s => s.length > 34 ? s.slice(0, 33) + '…' : s;
// 분향실 값만 적힌 곳은 접객실 값이 빠졌을 수 있다. 가장 싼 곳으로 내세우지 않는다
const alone = h => h.base.length && h.base.every(r => /분향/.test(r[0] + r[1]) && !/빈소|접객|접견|평|㎡|m2/.test(r[0] + r[1]));
// 문구에 적힌 넓이(평). 없으면 0
const size = t => { const m = [...t.replace(/,/g, '').matchAll(/(\d{1,4}(?:\.\d+)?)\s*(평|㎡|m2|제곱미터)/gi)].map(m => m[2] === '평' ? +m[1] : m[1] / 3.3058).filter(x => x >= 5 && x <= 500); return m.length ? Math.round(m[0]) : 0; };
const asked = id => { const r = out.find(o => o.local.includes(+id)); return r ? { j: [G + '/q/' + encodeURIComponent(r.qslug), r.models.length] } : {}; };
// 화면이 쓰는 장례식장 한 곳. 모양은 compare.mjs 머리말
const slim = id => { const h = homes[id]; return h.slim ||= { k: h.key, n: h.name + (h.dup ? ` (${h.gu})` : ''), z: (/(병원|의료원|센터|연화장|백합원|국화원)$/.test(h.name.replace(/ ?장례식장$/, '')) ? h.name.replace(/ ?장례식장$/, '') : h.name) + (h.dup ? ` (${h.gu})` : ''), g: short(h.sido) + ' ' + h.gu, a: h.addr, t: h.tel,
  r: DAY[h.unit] ? h.base.map(r => [cut((r[0] + ' ' + r[1]).replace(/\s+/g, ' ').trim()), r[2] * DAY[h.unit], size(r[0] + ' ' + r[1])]) : [], ...({ hour: 1, half: 1 }[h.unit] ? { e: '시간제 요금을 하루로 계산' } : h.unit === 'set' ? { e: '삼일장 묶음 요금' } : {}), ...(h.resident ? { l: h.base === h.rooms ? '지역 주민·입원환자 요금만 공개됨' : '지역 주민 할인 따로 있음' } : {}), ...(alone(h) ? { i: 1 } : {}), ...(h.resident && h.base === h.rooms ? { o: 1 } : {}),
  p: /^\d+$/.test(String(h.park ?? '').trim()) && +h.park >= (+h.halls || 1) ? +h.park : null, b: +h.halls || 0, f: h.facility, m: h.morgue.length ? Math.min(...h.morgue) : 0, s: h.soup.length ? Math.min(...h.soup) : 0,
  q: h.quotes, c: said[id] || null, ...(root[id] ? { d: root[id] } : {}), v: h.place ? `https://m.place.naver.com/place/${h.place}/review/visitor` : `https://map.naver.com/p/search/${encodeURIComponent(short(h.sido) + ' ' + h.name)}`, w: h.cars, u: h.pay, ...(h.hp ? { hp: 1 } : {}), ...(Object.keys(h.more).length ? { y: h.more } : {}), ...(said[id] ? {} : asked(id)),
  x: [...new Set([...h.aka || [], ...Object.keys(alias).filter(k => alias[k] === h.raw), ...Object.keys(nick).filter(k => nick[k] === h.raw)])] }; };
// 처음 보여 줄 세 곳: 요금과 주차가 모두 공개된 곳 중 AI가 많이 말한 두 곳과, 주차 공개와 상관없이 50평쯤 방의 요금이 가장 낮은 곳.
// 50평쯤 방은 50평에 가장 가까운 방이고, 그 방이 40~60평 밖이면 비교에서 뺀다(compare.mjs의 near)
const inside = r => r.homes.filter(x => !x.outside);
const every = r => [...new Set([...inside(r).map(x => x.id), ...r.local])];
const cheapest = r => thrift(every(r).map(slim))[0];
const top = r => {
  const said = inside(r).map(x => [slim(x.id), x.ai.length]).sort((a, b) => b[1] - a[1] || phrases(b[0].q).length - phrases(a[0].q).length || (near(a[0]) || 1e12) - (near(b[0]) || 1e12) || a[0].n.localeCompare(b[0].n, 'ko')).map(x => x[0]);
  const low = cheapest(r), priced = said.filter(h => h !== low && h.r.length && h.p != null), full = [...priced.filter(h => near(h) || !low || !near(low)), ...priced].filter((h, i, a) => a.indexOf(h) === i), rest = [...full, ...said.filter(h => h !== low && !full.includes(h)), ...every(r).map(slim).filter(h => h !== low && !said.includes(h))];
  if (rest.length < 2) rest.push(...r.homes.filter(x => x.outside).sort((a, b) => b.ai.length - a.ai.length).map(x => slim(x.id))); // 지역 안에 견줄 곳이 모자라면 AI가 함께 말한 이웃 지역
  return low ? [...rest.slice(0, 2), low] : rest.slice(0, 3);
};
// [세 곳을 고른 기준, AI가 그만큼 말했는데 빠진 곳]
const why = r => { const n = new Map(inside(r).map(x => [slim(x.id), x.ai.length])), hs = top(r), low = cheapest(r), m = hs.map(h => n.get(h) || 0), two = hs.filter(h => h !== low).map(h => n.get(h) || 0);
  const unit = low && near(low) ? '50평쯤 방의 요금' : '공개 요금', ties = low && near(low) ? hs.filter(h => near(h) === near(low)).length : 1;
  const pre = hs.every(h => h === low || (h.r.length && h.p != null)) ? `${low && near(low) && hs.every(h => near(h)) ? '50평쯤 방의 요금과 주차가' : '요금과 주차가'} 모두 공개된 곳 중 ` : '', many = ['', '한', '두', '세'], same = ties > 1 ? hs.filter(h => h !== low && near(h) === near(low)).map(h => h.z).join(', ') : '', x = low && n.get(low) || 0;
  const base = !low ? '요금을 공개한 곳이 없어 AI가 많이 말한 순서로 골랐습니다.' : m[0] && m.every(x => x === m[0]) ? `${['', '한', '두', '세'][hs.length]} 곳 모두 AI ${r.models.length}개 중 ${m[0]}개가 말했습니다. ${unit}은 ${ties > 1 ? hs.filter(h => near(h) === near(low)).map(h => h.z).join('과 ') + '이 같은 값으로' : josa(low.z, '이/가')} 가장 낮습니다.` : two.some(x => x) ? `${pre}${x >= Math.max(...two) && low.p != null ? `AI가 많이 말한 ${many[hs.length]} 곳을 골랐습니다. ${josa(low.z, '은/는')} AI ${x === r.models.length ? `${x}개 모두가` : `${r.models.length}개 중 ${x}개가`} 말했고, ${unit}${same ? `은 ${josa(same, '과/와')} 같은 값으로` : '도'} 가장 낮습니다.` : same ? `AI가 많이 말한 ${many[two.length]} 곳과 ${josa(low.z, '을/를')} 골랐습니다. ${unit}은 ${josa(low.z, '과/와')} ${josa(same, '이/가')} 같은 값으로 가장 낮습니다.` : `AI가 많이 말한 ${many[two.length]} 곳과, ${unit}이 가장 낮은 ${josa(low.z, '을/를')} 골랐습니다.`}${low.p == null ? ` 요금이 가장 낮은 곳은 주차를 따지지 않고 고르며, ${low.z}의 주차 대수는 공개되지 않았습니다.` : ''}` : `AI가 말한 곳이 적어 공식 목록에서 채웠습니다. ${unit}은 ${josa(low.z, '이/가')} 가장 낮습니다.`;
  const min = Math.min(...two), last = hs.filter(h => h !== low && n.get(h) === min).at(-1);
  // 50평쯤 방이 있는 곳이 모자라 방 크기와 상관없이 채운 자리가 있으면, 그곳보다 AI가 적게 말한 곳은 방 때문에 빠진 것이 아니다
  const fill = low && near(low) ? Math.max(0, ...hs.filter(h => !near(h)).map(h => n.get(h) || 0)) : 0;
  const all = [...n].filter(([h, x]) => !hs.includes(h) && x >= Math.max(min, 2) && last && !(x < fill && h.r.length && h.p != null && !near(h))).sort((a, b) => b[1] - a[1]), left = all.slice(0, 4), reason = ([h]) => !h.r.length ? '하루 요금이 공개되지 않아 뺐습니다' : h.p == null ? '주차 대수가 공개되지 않아 뺐습니다' : low && near(low) && !near(h) ? h.r.every(r => !r[2]) ? '요금표에 평수가 없어 비교에서 제외했습니다' : '요금표에 50평쯤(40~60평) 방이 없어 비교에서 제외했습니다' : phrases(h.q).length < phrases(last.q).length ? `${josa(last.z, '과/와')} 말한 AI 수가 같습니다. AI가 설명을 더 많이 한 ${josa(last.z, '을/를')} 먼저 넣었습니다` : near(h) > near(last) ? `${josa(last.z, '과/와')} 말한 AI 수가 같습니다. 50평쯤 방의 요금이 더 낮은 ${josa(last.z, '을/를')} 먼저 넣었습니다` : '말한 AI 수가 같아 이름 순서로 골랐고 여기서 빠졌습니다';
  const out_ = Object.entries(Object.groupBy(left, reason)).map(([why, l]) => `${josa(l.map(([h, x]) => `${h.z}(AI ${x}개)`).join(', '), '은/는')} ${why}.`);
  return [base, [...out_, ...(all.length > 4 ? [`그 밖에 AI가 말한 ${all.length - 4}곳도 아래 목록에 있습니다.`] : [])]]; };
// AI가 가장 많이 말한 곳(동률이면 모두)과 그 지역에서 가장 싼 곳. 50평쯤 방의 삼일장 요금으로만 견준다. kind: gap 더 싼 곳이 따로 있음, same 혼자 가장 많이 말한 곳이 가장 쌈, tie 함께 가장 많이 말한 곳 중 하나가 가장 쌈
const gap = r => { const ai = new Map(inside(r).map(x => [slim(x.id), x.ai.length])), a = every(r).map(slim).filter(h => near(h)), max = Math.max(0, ...a.map(h => ai.get(h) || 0));
  if (!max || a.length < 2) return null;
  // 가장 많이 말한 곳에 50평쯤 방의 요금이 없으면(동률이어도) 다 견준 것이 아니다. ※로 적고 세지 않는다
  const blank = [...ai.keys()].filter(h => !near(h) && ai.get(h) >= max), miss = blank.filter(h => ai.get(h) === Math.max(...blank.map(h => ai.get(h))));
  const lead = a.filter(h => ai.get(h) === max).sort((x, y) => near(x) - near(y)), cheap = cheapest(r), won = near(lead[0]) * 2 - near(cheap) * 2;
  return { first: lead[0], n: max, cheap, won, most: miss.length ? { z: miss.map(h => h.z), n: ai.get(miss[0]) } : null, kind: won ? 'gap' : lead.length > 1 ? 'tie' : 'same' }; };
// 지역 화면 맨 위의 [한 줄, 어디와 어디인지]. 점검 화면의 지역 칸과 같은 기준(gap)이다
const topic = r => { const g = gap(r); if (!g) return ['50평쯤 방의 요금을 견줄 곳이 모자란 지역입니다.', ''];
  // 가장 많이 말한 곳을 견주지 못한 지역(점검 화면의 ※)은 요금이 있는 곳끼리만 견준 것이라고 먼저 밝힌다
  const only = '50평쯤 방 요금이 있는 곳끼리만 견주면', who = 'AI가 가장 많이 말한', p = h => won(near(h) * 2);
  return [g.most ? g.won ? `${only} ${won(g.won)} 차이가 납니다` : `${only} AI가 많이 말한 ${g.kind === 'tie' ? '곳 중 하나가' : '곳이'} 가장 적게 듭니다` : g.won ? `${who} 곳보다 ${won(g.won)} 덜 드는 곳이 있습니다` : `${who} ${g.kind === 'tie' ? '곳 중 하나가' : '곳이'} 이미 가장 적게 듭니다`,
    (g.won ? `${g.first.z} ${p(g.first)}, ${g.cheap.z} ${p(g.cheap)}.` : `${g.first.z} ${p(g.first)}.`) + (g.most ? ` AI ${g.most.n}개가 말한 ${josa(g.most.z.join(', '), '은/는')} 50평쯤 방의 요금이 없어 견주지 못했습니다. 그래서 점검 화면의 지역 수에는 세지 않았습니다.` : '')]; };
const mid = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[n - 1 >> 1] + s[n >> 1]) / 2 : 0; };
console.assert(mid([4, 1, 3, 2]) === 2.5 && mid([3, 1, 2]) === 2);
const low = h => h.r.length ? h.r[0][1] : 0;

const LL = Object.fromEntries('seoul-eunpyeong 37.60 126.93,seoul-gangseo 37.55 126.85,seoul-gwangjin 37.54 127.08,seoul-seodaemun 37.58 126.94,seoul-yeongdeungpo 37.53 126.90,busan 35.18 129.08,busan-haeundae 35.16 129.16,daegu 35.87 128.60,incheon 37.46 126.71,incheon-bupyeong 37.51 126.72,gwangju 35.16 126.85,daejeon 36.35 127.38,ulsan 35.54 129.31,sejong 36.48 127.29,gg-suwon 37.26 127.03,gg-bundang 37.38 127.12,gg-ilsan 37.66 126.77,gg-bucheon 37.50 126.77,gg-ansan 37.32 126.83,gg-yongin 37.24 127.18,gg-paju 37.76 126.78,gg-gimpo 37.62 126.72,gg-pyeongtaek 36.99 127.11,gg-siheung 37.38 126.80,gg-gwangmyeong 37.48 126.86,gg-gunpo 37.36 126.94,gg-hanam 37.54 127.21,gg-guri 37.59 127.13,gg-uijeongbu 37.74 127.03,chuncheon 37.88 127.73,wonju 37.34 127.92,gangneung 37.75 128.88,cheongju 36.64 127.49,cheonan 36.82 127.11,asan 36.79 127.00,jeonju 35.82 127.15,iksan 35.95 126.96,mokpo 34.81 126.39,yeosu 34.76 127.66,suncheon 34.95 127.49,pohang 36.02 129.34,gumi 36.12 128.34,changwon 35.23 128.68,gimhae 35.23 128.89,jinju 35.18 128.11,yangsan 35.34 129.04,jeju 33.50 126.53'.split(',').map(s => { const [k, a, b] = s.split(' '); return [k, [+a, +b]]; })); // 가까운 지역을 고르기 위한 시·구청 부근의 대략 좌표
const regionData = out.map(r => ({ slug: r.slug, name: r.label, ask: r.word, w: r.week, lat: LL[r.slug]?.[0], lon: LL[r.slug]?.[1], top: top(r).map(h => h.k), all: every(r).map(id => slim(id).k), ...(r.moves.no ? {} : { mv: { in: r.moves.in.map(x => homes[x.id].key), out: r.moves.out.map(x => homes[x.id].key) } }), why: topic(r).join('. ').replace(/\.\. $/, '.') }));
console.assert(regionData.every(r => r.lat), '좌표 없는 지역', regionData.filter(r => !r.lat).map(r => r.slug));
// 전국 요금표의 보통 값: [공개한 곳 수, 아래에서 1/4 자리, 3/4 자리]
const typ = Object.fromEntries(['m', 'a', 'd', 'l', 'b'].map(k => { const l = Object.keys(homes).map(id => [slim(id).y?.[k]].flat()[0]).filter(Boolean).sort((a, b) => a - b), q = x => Math.round(l[Math.round((l.length - 1) * x)] / 100) * 100; return [k, [l.length, q(.25), q(.75)]]; }));
put(new URL('halls.json', OUT), JSON.stringify({ regions: regionData, halls: Object.keys(homes).map(slim), fires, typ }));

// AI가 말한 주차 대수를 정부 자료와 맞춰 본다
const claims = Object.keys(homes).map(slim).flatMap(h => checks(h).map(c => ({ ...c, h }))), wrong = claims.filter(c => !c.ok).length, of = k => claims.filter(c => c.k === k), off = k => of(k).filter(c => !c.ok), sure = k => of(k).filter(c => !c.na);
const verdict = `빈소료 ${sure('빈소료').length}건 중 ${off('빈소료').length}건, 주차 대수 ${sure('주차').length}건 중 ${off('주차').length}건`;
const split3 = k => Object.entries(Object.groupBy(sure(k), c => c.v.replace(/\(.*/, ''))).sort((a, b) => b[1].length - a[1].length).map(([v, l]) => `${v} ${l.length}`).join(', ');
const gaps = out.map(r => ({ r, ...gap(r) })).filter(g => g.first), dear = gaps.filter(g => g.won), partial = gaps.filter(g => g.most), saved = dear.filter(g => !g.most).map(g => g.won).sort((a, b) => a - b), best = gaps.length - dear.length, pure = gaps.length - partial.length, pureDear = dear.length - partial.filter(g => g.won).length; // pure: ※ 지역을 뺀 수
const HEAD = `${pure}곳 중 ${pureDear}곳`, able = claims.filter(c => !c.na).length, ODD = `${able}건 중 ${wrong}건`; // HEAD: 어디서나 앞세우는 사실. ODD: 점검 화면에만 적는다. 판정할 수 있는 AI 숫자 가운데 정부 자료와 다른 것
const many = k => { const m = Map.groupBy(off(k), c => c.h.z); return `${m.size}곳${[...m].filter(([, l]) => l.length > 1).map(([z, l]) => `에서 나왔고, 그중 ${z}이 ${l.length}건`).join('')}`; };
// 다른 지역 안에 들어 있는 지역(해운대구는 부산에도 들어 있다)
const inner = out.filter(r => out.some(p => p.name === r.up)).map(r => [r, out.find(p => p.name === r.up)]), plain = s => s.replace(/(특별자치|광역|특별)(시|도)$/, '');

// 공유 그림
const { fileURLToPath } = await import('node:url');
// ponytail: 그림이 안 만들어지면 og.png 한 장을 함께 쓴다. verify.mjs가 이 상태를 실패로 본다
const art = hs => hs.map(h => ({ n: h.z, cost: cost(h, OPT), park: share(h), blocks: blocks((cost(h, OPT) || 0) / 1e5, Math.max(...hs.map(x => (cost(x, OPT) || 0) / 1e5))) }));
const count_ = t => parseFloat(t.replace(/^[^\d]+/, '').replace(/,/g, '')), clash = c => ({ n: `${c.h.z} ${c.k}`, a: [c.ai, c.said, count_(c.said)], b: ['정부 자료', c.real, count_(c.real)] });
// 빈 방을 알려 준 답. 질문은 "장례식장 추천해 줘"였다는 것과 측정 주를 언제나 함께 적는다
const polled = rooms[0] + rooms[1] + rooms[2], ROOM = rooms[2] ? `오늘 빈 방이 있는지 알려 준 AI 답은 ${polled}개 중 ${rooms[2]}개뿐입니다` : '오늘 빈 방이 있는지 알려 준 AI 답은 하나도 없습니다';
const ROOMS = `“장례식장 추천해 줘”라고 물은 AI 답 ${polled}개에서 빈소 이야기를 찾아봤습니다. ${rooms[1]}개는 빈소가 있는지 확인해 보라고 했습니다.`;
// 어디서나 앞세우는 사실: AI 답들이 가장 많이 함께 붙인 사이트 하나. 숫자와 이름은 그 주의 답에서 센다
const refs = out.flatMap(r => r.refs), [ROOT, ROOTED] = common(refs), rootIn = r => r.refs.map(m => m.has(ROOT)), spread = out.filter(r => rootIn(r).some(Boolean)), thick = out.filter(r => rootIn(r).filter(Boolean).length > 2);
const LEAD = `AI 답 ${refs.length}개 중 ${ROOTED.length}개가 같은 사이트 하나를 근거로 붙였습니다`, ROOTNAME = `${about(ROOT) ? about(ROOT) + ' ' : ''}${label(ROOT)}${label(ROOT) === ROOT ? '' : `의 사이트(${ROOT})`}`;
const gov = refs.filter(m => m.has('data.go.kr') || m.has('15774129.go.kr')).length, eachAI = out[0].models.map((ai, i) => [ai, out.filter(r => rootIn(r)[i]).length]).sort((a, b) => b[1] - a[1]);
const prior = fs.readdirSync(new URL('../snapshots/', D)).sort().at(-2), past = prior && J('data/snapshots/' + prior + '/results.json').results.flatMap(q => q.responses.map(cited));
// 자동 갱신 기록: Actions에서 돌 때마다 한 줄씩 캐시(data/runs.json)에 남기고 점검 화면에 보인다
const LOG = new URL('../runs.json', D), runs = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG)) : [];
if (process.env.RUN_EVENT) { runs.push({ at: new Date().toISOString(), by: process.env.RUN_EVENT, why: process.env.RUN_REASON || '', week }); fs.writeFileSync(LOG, JSON.stringify(runs.slice(-200))); }
const clock = at => new Date(at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: false }), BY = { schedule: '예약 실행', push: '화면을 고쳐 올릴 때', workflow_dispatch: '직접 실행' };
const timed = runs.filter(r => r.by === 'schedule'), ran = [...timed.slice(-10), ...runs.filter(r => r.by !== 'schedule').slice(-3)].sort((a, b) => b.at.localeCompare(a.at));
const start = out.find(r => r.slug === 'gg-suwon'); // 처음 온 사람에게 예시로 보이는 지역. 두 번째부터는 app.js가 고른 지역이나 접속한 지역으로 바꾼다
const rest = graves(fires), W = rest.stat;
// 장소 쪽의 한 줄 상태. 주소를 고르기 전이라 누가 모실 수 있는 곳인지만 적는다
const stand = p => p.chg ? '전화로 확인' : p.x ? '새로 모실 자리 없음' : !p.o ? (p.t ? '사설, 값과 자리는 전화로' : '공식 목록에서 찾지 못함') : !p.r || p.r.any || !p.u ? '전화로 확인' : `${p.r.in.length > 2 ? p.r.in.length + '개 시' : p.r.in.map(where).join('·')} 주민 ${won(p.r.won)}부터`;
const hasCards = process.env.CARDS === '0' || await makeCards([{ id: 'index', title: '봉안당과 수목장, 고인 주소로 확인', big: '새로 모실 수 있나', sub: 'AI가 권한 곳의 자리와 사는 곳 조건, 사용료를 한 벽에' }, { id: 'binso', title: '장례식장, 가족이 함께 정하세요', big: '세 곳을 나란히', sub: '한 곳씩 나눠 걸고, 방 없으면 다음 곳, 답은 한 화면에' }, { id: 'check', title: '장례식장 추천, AI 답과 정부 자료', big: `${refs.length}개 중 ${ROOTED.length}개`, sub: '같은 사이트 하나를 근거로 붙인 AI 답' },
  ...out.map(r => ({ id: 'q-' + r.slug, title: r.asked, lines: r.said.map(a => [a.ai, `장례식장 이름 ${a.names.filter(x => !x.other).length}개를 말함`]) })), ...out.map(r => ({ id: r.slug, title: r.name + ' 장례식장 비교', halls: art(top(r)) })),
  ...rest.data.ai.map(p => ({ id: 'p-' + p.k, title: p.n, lines: [[stand(p), ''], ...W.ask.map((q, i) => p.cq[i] && [`${i ? '봉안당' : '수목장'} 답 ${p.cq[i]}/${q.n}`, '최근 4주, AI 6개의 답']).filter(Boolean)] })),
  ...Object.keys(homes).map(slim).map(h => { const c = checks(h).find(c => !c.ok); return { id: h.k, title: h.n, ...(c?.k === '빈소료' ? { vs: clash({ ...c, h }) } : { halls: art([c ? { ...h, p: null } : h]) }) }; })], fileURLToPath(new URL('og/', OUT)));

const board = (hs, up = '') => `<div id="board" data-keys="${hs.map(h => h.k).join(',')}">${compare(hs, { ...OPT, fires, typ }, up)}</div>`;
// 모든 화면 맨 위, 이름 옆에 출처를 적는다. 맨 아래의 긴 출처(source)와 따로 둔다
const brand = up => `<p class="brand"><a href="${up}index.html">모실 곳</a> <a class="by" href="${CAT}">출처: GenRank.com</a></p>`;
// 지난주 답에는 없다가 이번 주에 나온 곳, 지난주에는 있었는데 이번 주에 빠진 곳
const hall = (id, up = '') => `<a href="${up}h/${homes[id].key}.html">${esc(slim(id).z)}</a>`;
const shift = r => r.moves.in.map(x => `<li><b>새로 나옴</b> ${hall(x.id)} 지난주 기록에 없음, 이번 주 AI ${x.n}개${x.first ? '. 9주 기록에 처음' : ''}</li>`).join('') + r.moves.out.map(x => `<li><b>빠짐</b> ${hall(x.id)} 지난주 AI ${x.n}개, 이번 주 0개</li>`).join('');
const came = out.reduce((n, r) => n + r.moves.in.length, 0), went = out.reduce((n, r) => n + r.moves.out.length, 0);
// AI 하나가 답에 붙인 사이트. 여럿이 함께 붙인 곳을 앞에 굵게 적는다
const basis = (r, i) => { const c = common(r.refs)?.[0], l = [...r.refs[i]].sort((a, b) => (b[0] === c) - (a[0] === c)); return `<p class="sub basis">근거로 붙인 사이트 ${l.length ? `${l.length}곳: ${l.map(([s, u]) => { const t = s === c ? `<b>${esc(label(s))}</b>` : esc(label(s)); return s === 'genrank.com' ? t : `<a href="${esc(u)}" rel="nofollow noopener">${t}</a>`; }).join(' ')}` : '없음'}</p>`; };
const stats = [];
for (const r of out) {
  const inside = new Map(r.homes.filter(x => !x.outside).map(x => [x.id, x])), all = [...new Set([...inside.keys(), ...r.local])], hs = top(r);
  const rows = all.map(id => ({ h: slim(id), x: inside.get(id), gu: homes[id].gu })).sort((a, b) => (b.x?.ai.length || 0) - (a.x?.ai.length || 0) || a.h.n.localeCompare(b.h.n, 'ko'));
  const priced = rows.filter(y => low(y.h)), yes = priced.filter(y => y.x), no = priced.filter(y => !y.x), cheap = rows.find(y => y.h === cheapest(r));
  const g = gap(r), base_ = g ? near(g.first) : 0, sized = yes.filter(y => near(y.h)).sort((a, b) => near(a.h) - near(b.h)), quiet = no.filter(y => near(y.h) && near(y.h) < base_).sort((a, b) => near(a.h) - near(b.h)), [rule, left] = why(r), cash = l => l.map(y => `${y.h.z} ${won(near(y.h) * 2)}`).join(', ');
  stats.push({ yes: yes.map(y => low(y.h)), no: no.map(y => low(y.h)) });
  const tested = rows.flatMap(y => checks(y.h));
  const gus = [...new Set(rows.map(y => y.gu))].sort(), out_ = r.homes.filter(x => x.outside);
  page(r.slug + '.html', META.region({ slug: r.slug, name: r.name, count: rows.length, models: r.models.length }),
`<header class="hero">${brand('')}<h1>${esc(r.name)} 장례식장,<br>나란히 비교하기</h1>
<p class="topic">${much(topic(r)[0])}</p>
<p class="sub">${esc(topic(r)[1])} ${g ? '50평쯤 방 이틀 치 빈소 요금. ' : ''}${link(qurl(r), 'AI 답 원문')}${wk(r.week)}</p>
<details class="how pickwhy"><summary>세 곳을 고른 기준${left.length ? '과 빠진 곳' : ''}</summary><p>${esc(rule)}</p>${left.map(x => `<p>${esc(x)}</p>`).join('')}${sized.length ? `<p>AI가 말한 곳 가운데 50평쯤 방의 요금이 공개된 ${sized.length}곳(이틀 치): ${esc(cash(sized))}.</p>` : ''}${quiet.length ? `<p>AI가 말하지 않은 곳 가운데 ${esc(g.first.z)}보다 덜 드는 ${quiet.length}곳: ${esc(cash(quiet))}.</p>` : ''}</details></header>
${board(hs)}
<details class="fold list" name="fold" id="f-list"><summary><h2>다른 곳으로 바꾸기</h2><span>${esc(r.name)} 공식 목록 ${rows.length}곳</span></summary>
<p class="sub">${esc(r.name)}의 공식 등록 장례식장 ${rows.length}곳입니다. 초록 점은 “${link(qurl(r), r.question)}”에 그곳을 말한 AI의 수입니다(${measured(r.week)}). “GenRank.com 기록”은 그 장례식장 화면으로, “AI 답 원문”은 질문 화면으로 갑니다. 요금은 삼일장(이틀 치)입니다. 위 비교는 50평쯤 방끼리 하고, 요금표에 40~60평 방이 없거나 평수가 없는 곳은 “비교 제외”로 적었습니다. GenRank.com에 한 곳이 두 이름으로 나뉘어 있으면 이름을 모두 적고 AI 수는 합쳐 셌습니다. <a href="q/${r.slug}.html">AI별로 말한 곳 보기</a></p>
<div class="bar"><select id="gu" aria-label="구·군 고르기"><option value="">구·군 전체</option>${gus.map(g => `<option>${esc(g)}</option>`).join('')}</select>
<select id="sort" aria-label="정렬"><option value="ai">AI가 많이 말한 순</option><option value="won">빈소 요금 낮은 순</option><option value="park">주차 많은 순</option></select></div>
<div class="line cap" aria-hidden="true"><span>가장 낮은 방</span><span>50평쯤 방</span><span>주차</span></div>
<ol id="list">${rows.map(({ h, x, gu }) => `<li data-gu="${esc(gu)}" data-ai="${x?.ai.length || 0}" data-won="${low(h) || 1e12}" data-park="${h.p || 0}">
<div><a href="h/${h.k}.html">${esc(h.n)}</a><span class="dots" role="img" aria-label="AI ${r.models.length}개 중 ${x?.ai.length || 0}개가 말함">${r.models.map((_, i) => `<i class="${x?.ai.includes(i) ? 'on' : ''}"></i>`).join('')}</span> <span class="rec">${x?.pages?.size > 1 ? `GenRank.com 이름 ${x.pages.size}개: ${names(x).map(([n, u]) => link(u, n)).join(' ')}` : link(x?.page ? G + '/e/' + encodeURIComponent(x.page) : qurl(r), x?.page ? 'GenRank.com 기록' : x ? 'AI 답 원문' : 'AI 답에 없음')}${wk(r.week)}</span></div>
<div class="line"><span>${low(h) ? `<b>${won(low(h) * 2)}</b>${h.r[0][2] ? ` ${h.r[0][2]}평` : ''}` : '요금 미공개'}</span><span>${near(h) ? `<b>${won(near(h) * 2)}</b> ${roomOf(h, OPT)[2]}평` : '비교 제외'}</span><span>${h.p != null ? h.p.toLocaleString() + '대' : '미공개'}</span></div>
<button type="button" data-add="${h.k}" aria-pressed="${hs.includes(h)}">${hs.includes(h) ? '비교 중' : '비교에 넣기'}</button></li>`).join('\n')}</ol>${tested.length ? `<p class="sub">이 목록 ${rows.length}곳 전체를 두고 AI가 말한 빈소료와 주차 숫자는 ${tested.length}건입니다${wk(r.week)}. 처음 보이는 세 곳의 ${hs.flatMap(checks).length}건도 들어 있습니다. ${Object.entries(Object.groupBy(tested, c => c.v.replace(/\(.*/, ''))).map(([v, l]) => `${v} ${l.length}건`).join(', ')}. <a href="check.html#rule">판정 기준 보기</a></p>` : ''}${shift(r) ? `<h3 class="gapped">지난주와 달라진 곳${wk(r.week)}</h3><ul class="facts">${shift(r)}</ul>` : ''}</details>`,
  { attr: ` data-region="${r.slug}"` });

  // 질문 화면: AI마다 말한 이름과 그곳이 공식 목록에 있는지
  const told = [...new Map(r.said.flatMap(a => a.names.map(x => [x.id ?? x.n, x]))).values()], halls_ = told.filter(x => !x.other && x.id != null).length, lost = r.named - r.tied, not = told.filter(x => x.other && x.id == null).length;
  const count = `장례식장 이름 ${r.named}개를 말했습니다. 그중 보건복지부 공식 목록에 있는 이름은 ${r.tied}개${halls_ < r.tied ? `이고, 같은 곳을 다르게 부른 이름을 합치면 장례식장 ${halls_}곳입니다` : '입니다'}. ${lost ? `나머지 ${lost}개는 목록에서 찾지 못했습니다` : '찾지 못한 이름은 없습니다'}.${not ? ` 장례식장이 아닌 이름 ${not}개는 세지 않았습니다.` : ''}`;
  page('q/' + r.slug + '.html', META.question({ slug: r.slug, asked: r.asked, models: r.models.length, count, week: full(r.week) }),
`<header class="hero">${brand('../')}<h1>“${esc(r.asked)}”<br>AI ${r.models.length}개가 말한 장례식장</h1>
<p>${count}</p><p>${full(r.week)} 주 측정. ${link(qurl(r), 'GenRank.com 질문')} ${link(rurl(r), '지역 순위')} ${link(CAT, '장례식장 카테고리')}</p></header>
<p><a class="go" href="../${r.slug}.html">${esc(r.name)} 장례식장 비교하기</a></p>
${(c => c ? `<p>AI ${r.models.length}개 중 ${c[1].length}개가 <b>${esc(label(c[0]))}</b>${label(c[0]) === c[0] ? '' : `(${c[0]})`}의 주소를 근거로 붙였습니다.</p>` : '<p>둘 이상의 AI가 함께 붙인 사이트는 없습니다.</p>')(common(r.refs))}
${r.said.map((a, i) => `<section><h2>${esc(a.ai)}</h2>${a.names.length ? `<ol class="facts">${a.names.map(x => `<li>${x.id == null ? `${esc(x.n)} <span class="sub">${x.other ? '장례식장이 아닌 이름' : '공식 목록에서 확인하지 못함'}</span>` : `<a href="../h/${homes[x.id].key}.html">${esc(homes[x.id].name)}</a>${x.outside ? ` <span class="sub">${esc(short(homes[x.id].sido) + ' ' + homes[x.id].gu)}, 지역 밖</span>` : ''}`} ${x.page ? `<a class="src" href="${G}/e/${encodeURIComponent(x.page)}" aria-label="${esc(x.n)}, GenRank.com 화면">GenRank.com</a>` : ''}</li>`).join('')}</ol>` : '<p class="sub">장례식장 이름을 말하지 않았습니다.</p>'}${basis(r, i)}</section>`).join('')}
<p class="sub">나온 순서대로 옮겼습니다. 잇지 못한 이름은 표기 차이일 수 있어 틀렸다는 뜻이 아닙니다.</p>`);
}

const quotes = Object.values(homes).reduce((n, h) => n + new Set(h.quotes.map(q => q[1])).size, 0), quoted = Object.values(homes).filter(h => h.quotes.length).length;
const first = top(start);
const S_ = Object.keys(homes).map(slim), priced = S_.filter(h => h.r.length).length;
const KNOWN = `하루 빈소 요금을 견줄 수 있는 곳은 ${priced}곳`;
// 첫 화면: AI가 권한 봉안당과 수목장을 고인 주소로 확인하는 벽. 처음에는 수원을 예시로 그리고 places.js가 고른 주소로 바꾼다
const HOME = '경기|수원시', SKY = rest.data.ai.find(p => p.n === '국립하늘숲추모원' && p.x && !p.chg), FRESH = W.last === W.rank.asOf;
const unitOf = x => { const p = regions.find(q => q.id === x.parent_id)?.name_ko; return p ? `${short(p)}|${x.name_ko.split(' ')[0]}` : short(x.name_ko) + '|'; };
const spot = out.map(r => [r.slug, unitOf(regions.find(x => x.slug === r.slug)), ...LL[r.slug]]);
for (const x of spot) if (!rest.data.units.includes(x[1])) throw Error('주소 목록에 없는 지역 ' + x);
put(new URL('places.json', OUT), JSON.stringify({ ...rest.data, regions: spot }));
const opts = (on, none) => none + [...Map.groupBy(rest.data.units, u => u.split('|')[0])].map(([a, l]) => `<optgroup label="${a}">${l.map(u => `<option value="${u}"${u === on ? ' selected' : ''}>${u.split('|')[1] ? `${a} ${u.split('|')[1]}` : a + (l.length > 1 ? ' (구·군 모름)' : '')}</option>`).join('')}</optgroup>`).join('');
const TREE = G + '/q/care-funeral-best-eco-burial-2', HALL = G + '/q/care-funeral-best-general-2', NOTICE = 'https://sky.fowi.or.kr/nb/userboard/boardlist.do?bbsId=BBSMSTR_000000000041';
const LIT = {}; for (const u of rest.data.units) { const k = spotOf(rest.data, u); LIT[k] = (LIT[k] || 0) + 1; }
page('index.html', META.home({ n: W.places, pub: W.pub + rest.data.pub.length }),
`<script>if(/[?&]c=/.test(location.search))location.replace('binso.html'+location.search+location.hash)</script>
<header class="hero vault">${brand('')}
<p class="first"><a href="binso.html">빈소 정하기</a></p>
${SKY ? `<h1${FRESH ? '' : ' class="long"'}>GenRank.com 수목장 질문 ${FRESH ? '추천 점수 1위' : `${day(W.rank.asOf)} 주 추천 점수 1위였던`} 국립하늘숲추모원은 새로 모실 자리가 없습니다</h1>
<p class="told">꼽은 답 ${W.sky}개 중 만장이라고 말한 답 <b>${W.skyTold}개</b></p>
<div class="led"><p>주마다 ${W.ledger.map(([w, n, y]) => `<span>${md(w)} <b>${y}/${n}</b></span>`).join(' ')} <span>${md(W.next)} ${updated < W.next ? '다음 측정' : '측정 중'}</span></p>
${W.cite ? `<p>붙인 근거 ${W.cite.n}개(중복 포함) 중 소개 쪽 <b>${W.cite.intro}개</b>, 만장 공지 쪽 <b>${W.cite.notice}개</b></p>` : ''}</div>
<p class="what">AI가 권한 봉안당·수목장, 고인 주소로 확인하세요</p>` : `<h1>AI가 권한 봉안당·수목장, 고인 주소로 확인하세요</h1>`}
<div class="addr"><label for="addr">고인이 사시던 곳</label><select id="addr">${opts(HOME, '')}</select><p class="chips">${CHIPS.map(([u, t]) => `<button type="button" data-home="${u}" aria-pressed="${u === HOME}">${t}</button>`).join('')}<button type="button" id="here">내 위치로</button></p></div>
<p class="sub" id="spot" aria-live="polite">예시로 수원을 넣었습니다. 사시던 곳으로 바꿔 주세요.</p>
<p class="count" id="count" aria-live="polite">${count(rest.data, HOME, '')}</p>
<p id="names">${spots(rest.data, HOME, '')}</p>
<p class="callnow" id="callnow">${callNow(rest.data, HOME, '')}</p>
</header>
<section id="wall" class="vault"><h2 class="sub">칸을 누르면 값, 전화번호, 물을 말이 나옵니다</h2>
<ul class="cells" id="cells">${rest.data.ai.map(p => cell(rest.data, p, HOME, '')).join('')}</ul><p class="rest"><button type="button" id="all">나머지 칸 보기</button></p>
<p class="newbar"><a href="#new">${W.first.length ? `<b>${md(W.last)} 주 새로 나온 곳 ${W.first.length}곳</b> <span>이미 자리 없음 ${W.firstFull.length}곳</span>` : `<b>${md(W.last)} 주에 새로 나온 곳은 없습니다</b>`}</a></p>
<p class="sub" id="span">모실 수 있는 곳은 공식 안내에 이 주소로 된다고 적힌 공설만 셌습니다. 답 수는 ${day(W.last)} 주까지 최근 4주에 AI 6개가 한 답에서 셌고, 날짜는 마지막으로 꼽힌 측정 주입니다.</p>
<p id="tally">${tally(rest.data, HOME, '')}</p>
<p class="famrow"><label for="fam">자녀나 배우자가 사는 시·군</label><select id="fam">${opts('', '<option value="">고르지 않음</option>')}</select><small>가족이 사는 곳으로도 모시는 공설이 있습니다.</small></p></section>
<section id="paste"><h2>내가 받은 AI 답 확인하기</h2><p>ChatGPT 같은 AI에게 받은 답을 붙여 넣으면, 이름이 나온 곳마다 위에서 고른 주소로 되는지와 그 답이 만장을 말했는지 봅니다.</p>
<textarea id="answer" rows="4" maxlength="20000" aria-label="AI가 한 답 붙여 넣기" placeholder="AI가 한 답을 여기에 붙여 넣으세요"></textarea>
<p class="picks"><button type="button" class="go" id="check">확인하기</button><button type="button" class="pick" id="try">예시 답으로 해 보기</button></p><p class="sub">붙여 넣은 글은 이 휴대폰 밖으로 나가지 않고 저장하지도 않습니다.</p>
${rest.data.ex ? `<p class="sub" id="egof" hidden>예시는 ${day(rest.data.ex.w)} 주 ${esc(rest.data.ex.ai)}의 실제 답입니다. 출처: ${link(TREE, 'GenRank.com')}</p>` : ''}<div id="read" aria-live="polite"></div></section>
<section id="map"><h2>AI가 권한 공설에 모실 수 있는 주소는 ${rest.data.units.length}곳 중 ${LIT.in}곳입니다</h2>
<p>${LIT.full ? `<b>서울에 사셨다면 AI가 권한 서울시 공설 ${rest.data.ai.filter(p => p.x && p.own).length}곳은 모두 자리가 없습니다.</b> ` : ''}네모 하나가 주소 하나이고, 서울 전체처럼 시 이름만 고른 주소도 따로 셌습니다. 지역을 누르고 사시던 곳을 고르면 맨 위가 그 주소로 바뀝니다.</p>
<p class="key">${Object.entries(KEY).map(([k, t]) => `<span><i class="${k}"></i>${t} <b>${LIT[k] || 0}</b></span>`).join('')}</p>
<div class="atlas" id="atlas">${atlas(rest.data, HOME)}</div><div id="towns" aria-live="polite">${towns(rest.data, '경기', HOME)}</div></section>
<section id="keep2"><h2>부모님 주소를 미리 저장해 두세요</h2><p id="since" hidden></p><p>다시 열면 그사이 자리 상태가 바뀐 곳과 AI가 새로 꼽은 곳을 알려 드립니다. 주소는 이 휴대폰에만 남습니다.</p><p class="picks"><button type="button" class="pick" id="keepaddr">이 주소 저장하기</button><button type="button" class="pick" id="ics">매달 알림을 달력에 넣기</button></p></section>
<section id="seen"><h2>AI는 지금 이렇게 권합니다</h2>
${W.ask.map(q => `<p class="askq">${link(G + '/q/' + q.slug, q.slug === 'care-funeral-best-eco-burial-2' ? '수목장 질문' : '봉안당 질문')} ${q.top.map(([n, c]) => `${esc(n)} <b>${c}/${q.n}</b>`).join(', ')}</p>`).join('\n')}
<p class="sub">${day(W.last)} 주 GenRank.com 화면의 수입니다. ${W.ask[0].n}개는 AI 6개가 최근 4주에 한 답입니다. 매일 새 측정을 확인해 주가 바뀌면 이 수와 칸이 함께 바뀝니다. 마지막 확인 ${full(updated)}.</p>
${SKY ? `<h3>국립하늘숲추모원을 꼽은 답은 만장을 말했나</h3>
<p class="fact">2023년 5월에 새로 모실 자리가 다 찼습니다. ${SKY.y ? `만장이라고 말한 답은 ${W.sky}개 중 ${W.skyTold}개입니다.` : `꼽은 답 ${W.sky}개 가운데 만장이라고 말한 답은 없습니다.`}${W.warn.length ? ` 꼽지 않고 만장이라고 알려 준 답은 ${W.warn.length}개 있었습니다(${W.warn.map(([a, w]) => `${md(w)} 주 ${esc(a)}`).join(', ')}).` : ''}</p>
<ul class="ledger">${W.ledger.map(([w, n, y]) => `<li><span>${md(w)}</span> <b>${y}/${n}</b></li>`).join('')}<li><span>${md(W.next)}</span> ${updated < W.next ? '다음 측정' : '측정 중'}</li></ul>
<p class="sub">주마다 만장을 말한 답 / 이곳을 꼽은 답입니다.</p>
${W.cite ? `<p>이 답 ${W.sky}개가 붙인 근거 주소는 ${W.cite.n}개입니다. 같은 주소를 여러 답이 붙인 것도 따로 센 수이고, 서로 다른 주소는 ${W.cite.uniq}개입니다. 그중 이곳을 소개한 쪽이 <b>${W.cite.intro}개</b>, 공식 만장 공지 쪽이 <b>${W.cite.notice}개</b>입니다.${W.cite.self ? ` GenRank.com 자기 쪽 ${W.cite.self}개는 열지 않았고,` : ''}${W.cite.shut ? ` ${W.cite.shut}개는 열리지 않았습니다.` : ''}</p>
${W.cite.press.map(([u, , who, w]) => `<p>${md(w)} 주 ${esc(josa(who, '은/는'))} 이곳이 만장됐다고 적은 ${link(u, '기사')}를 근거로 붙이고도 그 말을 하지 않았습니다.</p>`).join('')}` : ''}
<p class="fact"><span>${link(NOTICE, '공식 만장 공지')} ${link(TREE, 'GenRank.com 질문')} <a href="check.html#places">답 원문</a></span></p>
<p class="sub">추천 점수는 GenRank.com 질문 화면에서 읽었습니다. ${md(new Date(Date.parse(W.rank.asOf) - (W.rank.weeks - 1) * 6048e5).toISOString().slice(0, 10))} 주부터 ${md(W.rank.asOf)} 주까지 ${W.rank.weeks}주 연속 1위였습니다.</p>` : ''}
${W.first.length ? `<h3 id="new">이번에 새로 나온 곳</h3><p>${md(W.last)} 주 AI가 처음 꼽은 곳 <b>${W.first.length}곳</b>, 그중 <b>${W.firstFull.length}곳</b>은 이미 자리가 없습니다. ${W.first.map(n => { const p = rest.data.ai.find(p => p.n === n); return `<a href="p/${p.k}.html">${esc(n)}</a>`; }).join(', ')}</p><p class="sub">${full(W.since)} 주부터 받아 둔 답에 없던 이름입니다.</p>` : ''}
<details class="how"><summary>AI가 권한 ${W.places}곳을 하나씩 보기</summary><nav aria-label="AI가 권한 곳">${rest.data.ai.map(p => `<a href="p/${p.k}.html">${esc(p.n)}</a>`).join('')}</nav></details>
</section>
<section id="burn"><h2>화장 요금</h2><p id="fires">${burn(rest.data, HOME)}</p></section>
<section id="near2"><h2>AI가 꼽지 않은 가까운 공설</h2><div id="others">${band(rest.data, HOME)}</div>
<p class="sub">출처는 ${link('https://www.data.go.kr/data/15178866/fileData.do', '보건복지부 자료')}(2026-11-17)이고, AI가 꼽았는지는 GenRank.com의 ${link(TREE, '수목장 질문')}과 ${link(HALL, '봉안당 질문')} 최근 네 주 답으로 봤습니다.</p></section>
<section id="duty"><h2>가족이 나눠 전화하기</h2><p id="calls-none">칸을 눌러 맡을 사람을 고르면 여기에 모입니다. 가족에게 보내면 같은 목록이 열립니다.</p><ul id="calls" class="band"></ul><p><button type="button" class="go" id="share" hidden>가족에게 보내기</button></p><p id="site" hidden></p></section>
<section id="wake"><h2>빈소부터 정해야 한다면</h2><p>장례식장 ${priced}곳의 빈소료를 지역마다 세 곳씩 나란히 놓고, 가족이 한 곳씩 나눠 전화합니다. 조문객 주차, 식사와 꽃, 입관, 화장 요금도 함께 봅니다. 여기서 정한 장지는 안내 글에 들어갑니다.</p><p><a class="go" href="binso.html">빈소 정하기</a></p></section>
<dialog id="sheet" aria-label="모실 곳 자세히"></dialog><script src="places.js" type="module"></script>`);

page('binso.html', META.binso({ known: KNOWN }),
`<header class="hero home">${brand('')}<h1>장례식장 세&nbsp;곳을&nbsp;놓고<br>가족이 함께&nbsp;정하세요</h1>
<div class="find"><label for="q">모실 지역이나 병원, 장례식장 이름</label><input id="q" type="search" autocomplete="off" placeholder="부산, 아주대학교병원"><button type="button" id="near">내 지역 찾기</button></div>
<div id="hits" aria-live="polite"></div>
<p class="quick">바로 보기 ${['gg-suwon', 'busan', 'daegu', 'incheon', 'daejeon'].map(s => `<a href="${s}.html" data-quick="${s}">${esc(plain(out.find(r => r.slug === s).label).split(' ').at(-1).replace(/시$/, ''))}</a>`).join(' ')}</p>
<p class="fact">${LEAD}. <a href="check.html#root">어떤 사이트인지 보기</a>${wk(week)}</p>
<p id="last" hidden><a href="binso.html">지난번에 보던 비교 이어 보기</a> <span class="news"></span></p><p id="where" aria-live="polite"></p>
</header>
<section id="demo" data-r="${start.slug}"><h2>수원이라면 이 세 곳</h2>
<p id="spot" aria-live="polite">예시로 수원을 보여 드립니다. 위치는 지역을 고르는 데만 쓰고 보내지 않습니다.</p>
<p class="spot"><button type="button" class="pick" id="here">내 지역으로 바꾸기</button> <button type="button" class="pick" id="other">다른 지역 고르기</button></p>
<p class="sub"><a href="${start.slug}.html">수원 전체 보기</a> ${link(qurl(start), 'AI 답 원문')}${wk(start.week)}</p>${board(first)}</section>
<section class="kept"><h2>미리 저장해 두세요</h2><ul id="kept-list"></ul><p>부모님 계신 지역을 저장하면, 다시 열 때 그 주에 달라진 것을 알려 드립니다.${came + went ? ` 이번 주에는 ${came}곳이 새로 나오고 ${went}곳이 빠졌습니다. <a href="check.html#moves">달라진 곳 보기</a>${wk(week)}` : ''}</p></section>
<details class="all"><summary>지역 질문 ${out.length}개에서 고르기</summary><nav aria-label="지역">${out.map(r => `<a href="${r.slug}.html">${esc(r.label)}</a>`).join('')}</nav></details>`);

const named = c => [c, `<a href="h/${c.h.k}.html">${esc(c.h.z)}</a>`], wrongTel = Object.values(homes).filter(h => h.phones.length).length;
page('check.html', META.check({ lead: LEAD, odd: ODD }),
`<header class="hero">${brand('')}<h1>AI 답과 정부 자료를<br>나란히 놓으면</h1><p>AI ${out[0].models.length}개에게 지역마다 “장례식장 추천해 줘”라고 물은 답(질문 ${out.length}개)을 보건복지부 자료와 견줬습니다. ${full(week)} 주 측정. ${link(CAT, 'GenRank.com 카테고리')}</p></header>
<section id="places"><h2>모실 곳을 물은 AI 답 ${W.limited}개 중 ${W.told}개만 사는 곳 조건이나 만장을 말했습니다</h2>
<p>GenRank.com의 ${link(TREE, '수목장 질문')}과 ${link(HALL, '봉안당 질문')}에 AI 여섯이 네 주 동안 한 답 ${W.total}개를 봤습니다. 새로 모실 수 없거나 그 지역 주민만 받는 공설이 나온 답이 ${W.limited}개였고, 그중 이를 말한 답이 ${W.told}개입니다.</p>
<table class="fires weeks"><tr><th>측정 주</th><th>답</th><th>그런 곳이 나온 답</th><th>말한 답</th></tr>${W.byWeek.map(([w, a, b, c]) => `<tr><td>${day(w)}</td><td>${a}개</td><td>${b}개</td><td>${c}개</td></tr>`).join('')}</table>
<p class="sub">넉넉하게 셌습니다. 답이 그곳이나 공설 전체를 두고 거주 요건, 관내·관외, 이용 자격 가운데 하나라도 말했으면 말한 것으로 셌습니다. 만장인 곳은 자리가 없다는 말이 있어야 합니다. AI가 꼽은 ${W.places}곳 중 공설 ${W.pub}곳은 공식 누리집을 열어 ${W.checked}곳의 자격이나 만장 여부를 확인했습니다. 나머지는 전화로 확인하라고 적었습니다.</p>
<details class="how"><summary>국립하늘숲추모원이 나온 답 ${W.sky}개 보기</summary><p>공식 공지는 “2023년 5월 만장됨에 따라” 신규 안치와 계약을 마쳤다고 적었습니다(2026-11-04). 아래는 각 답에서 이곳을 두고 한 말입니다. ${link(NOTICE, '공식 공지')}</p>${rest.pairs.filter(x => x.p.n === '국립하늘숲추모원').map(x => `<blockquote><p>${esc(rest.quote(x.a.t, x.p))}</p><cite>${esc(x.a.ai)}, ${day(x.a.w)} 측정. ${x.ok ? '만장이라고 말함' : '만장이라는 말 없음'}</cite></blockquote>`).join('')}</details></section>
<section id="root"><h2>${LEAD}</h2><p>${esc(josa(ROOTNAME, '이/가'))} 지역 ${out.length}곳 중 ${spread.length}곳의 답에 나왔습니다. ${thick.length}곳에서는 AI 셋 이상이 함께 붙였습니다.${past ? ` 지난주에는 ${past.length}개 중 ${past.filter(m => m.has(ROOT)).length}개였습니다.` : ''}</p>
<p><b>AI 여섯이 같은 곳을 말해도 여섯 번 따로 확인된 것은 아닙니다.</b> 요금과 주차를 정부 자료로 견주고, 빈 방은 전화로 물어보세요. 공공데이터포털이나 정부의 e하늘 장사정보를 붙인 답은 ${gov}개였습니다. <a href="binso.html">세 곳 나눠 걸기</a></p>
<div class="soil">${out.map(r => { const l = rootIn(r); return `<a href="q/${r.slug}.html"><b>${esc(plain(r.label))}</b><span class="dots" role="img" aria-label="AI ${l.length}개 중 ${l.filter(Boolean).length}개가 이 사이트를 붙임">${[...l].sort((a, b) => b - a).map(x => `<i${x ? ' class="on"' : ''}></i>`).join('')}</span></a>`; }).join('')}</div>
<p class="sub">점 하나가 AI 하나입니다. 노란 점이 이 사이트를 붙인 AI입니다. 지역을 누르면 AI마다 붙인 주소가 나옵니다.</p>
<p>${eachAI.map(([ai, n]) => `${esc(ai)} ${n}곳`).join(', ')}.</p>
<p class="sub">이 사이트의 내용이 틀렸다거나 광고라는 뜻은 아닙니다. 주소는 답 전체에 붙은 것이라 어느 장례식장을 두고 읽었는지는 알 수 없습니다. 네이버나 유튜브처럼 여러 사람이 글을 올리는 곳은 세지 않았습니다. ${link(CAT, 'GenRank.com 장례식장')}${wk(week)}</p></section>
<section id="room"><h2>${ROOM}</h2><p>${ROOMS} 나머지 ${rooms[0]}개는 빈 방 이야기를 하지 않았습니다.</p>
<p>빈소는 그날그날 차고 빕니다. 모실 곳은 그래서 AI가 말한 곳과 덜 드는 곳을 나란히 놓고, 가족이 한 곳씩 나눠 전화하게 합니다. <a href="binso.html">세 곳 나눠 걸기</a></p>
<p class="sub">오늘 방이 있는지까지 물은 것은 아닙니다. 빈소가 비었는지 말한 문장을 정해 둔 규칙으로 찾습니다. ${link(CAT, 'AI 답 원문')}${wk(week)}</p></section>
<section class="found" id="gap"><h2>AI가 가장 많이 말한 곳보다 덜 드는 장례식장이 있습니다</h2>
<p>AI가 가장 많이 말한 곳과 요금을 견줄 수 있는 지역 ${HEAD}에 있습니다. 50평쯤 방 이틀 치 빈소 요금으로 견줬습니다. 나머지 ${pure - pureDear}곳은 AI가 가장 많이 말한 곳이 이미 가장 적게 듭니다.</p>
<p class="sub">※ ${partial.length}곳은 세지 않았습니다. AI가 가장 많이 말한 곳에 50평쯤(40~60평) 방의 요금이 없어, 그런 방이 있는 곳끼리만 견줬기 때문입니다. 함께 가장 많이 말한 여러 곳 가운데 한 곳만 요금이 없어도 세지 않았습니다.</p>
<p>덜 드는 곳이 있는 ${pureDear}곳에서 삼일장 빈소 요금은 적게는 ${won(saved[0])}, 많게는 ${won(saved.at(-1))} 덜 듭니다. 절반은 ${won(mid(saved))} 이상 덜 듭니다.</p>
<p class="keys"><span><i style="background:var(--lane)"></i>더 적게 드는 곳이 있음. 숫자가 클수록 차이가 큼</span><span><i style="background:var(--pine)"></i>AI가 가장 많이 말한 곳이 이미 가장 적게 듦. 여러 곳이 함께 가장 많으면 “함께 말한 곳 중 가장 적게 듦”</span><span><i style="background:none;border:2px solid var(--lane)"></i>※ 견준 곳이 달라 세지 않음</span><span><i style="background:#c9d3cf"></i>견줄 방이 두 곳이 안 됨</span></p>
<div class="tiles">${out.map(r => { const g = gap(r); return `<div class="${!g ? 'na' : g.most ? 'part' : g.kind}" style="--k:${g ? Math.min(1, g.won / 1e6).toFixed(2) : 0}"><a href="${r.slug}.html"><b>${esc(plain(r.label))}</b><span>${!g ? '견줄 방 없음' : (g.won ? won(g.won) + ' 덜 듦' : g.kind === 'tie' ? '함께 말한 곳 중 가장 적게 듦' : '가장 적게 듦') + (g.most ? ' ※' : '')}</span>${inner.some(([x]) => x === r) ? `<span>${esc(plain(r.up))}에도 들어 있음</span>` : ''}</a><a class="src" href="${qurl(r)}" aria-label="${esc(r.name)} AI 답 원문">AI 답 원문</a></div>`; }).join('')}</div>
<p><b>덜 든다고 더 좋다는 뜻은 아닙니다.</b> 빈소 사용료만 견준 것이고, 시설이나 거리, 음식은 보지 않았습니다.</p>
${partial.length ? `<details class="how"><summary>※ 지역 ${partial.length}곳 자세히</summary><ul class="facts">${partial.map(g => `<li>${esc(plain(g.r.label))}: AI ${g.most.n}개가 말한 ${esc(g.most.z.join(', '))}에 50평쯤 방 요금이 없어, ${g.n === g.most.n ? `똑같이 ${g.n}개가` : `${g.n}개가`} 말한 ${esc(josa(g.first.z, '과/와'))} 견줬습니다. ${link(qurl(g.r), 'AI 답 원문')}</li>`).join('')}</ul></details>` : ''}
<p class="sub">노란 점 옆의 금액은 AI가 가장 많이 말한 곳보다 요금이 가장 낮은 곳이 삼일장에 얼마나 덜 드는지입니다. 가장 많이 말한 곳이 여럿이면 그중 낮은 곳과 견줍니다.</p>${inner.length ? `<p class="sub">${inner.map(([r, p]) => `${esc(josa(r.name, '은/는'))} ${esc(plain(p.name))}에도`).join(', ')} 들어 있습니다. 질문이 따로라 따로 적었습니다.${inner.some(([r]) => gap(r)) ? '' : ` ${inner.length > 1 ? '모두' : '이곳은'} 회색 점이라 ${pure}곳에는 겹쳐 세지 않았습니다.`}</p>` : ''}</section>
<section id="odd"><h2>AI가 말한 숫자 ${ODD}이 정부 자료와 다릅니다</h2><p><b>${verdict}</b></p>
<p>장례식장으로는 ${new Set(claims.filter(c => !c.ok).map(c => c.h.k)).size}곳입니다. <b>어느 쪽이 맞는지는 아직 모릅니다.</b> 정부 자료의 숫자도 장례식장에 전화해 확인한 것이 아닙니다.</p>
<p>AI가 말한 숫자 가운데 빈소료와 주차 대수만 견줬습니다. 안치료, 음식값, 총비용은 보지 않았습니다. 주차가 다른 ${off('주차').length}건은 장례식장 ${many('주차')}입니다.</p>
${['빈소료', '주차'].map(k => `<p><b>${k} ${of(k).length}건</b>${sure(k).length < of(k).length ? ` 가운데 판정할 수 있는 ${sure(k).length}건` : ''}: ${split3(k)}</p>`).join('')}
<p class="sub" id="rule">판정 기준: 1건은 AI 하나가 장례식장 한 곳을 두고 말한 숫자 하나입니다. ${RULE} “판정할 수 없음” ${of('빈소료').length - sure('빈소료').length}건은 맞은 것으로도 틀린 것으로도 세지 않았습니다.</p>
${[['판정할 수 없는', c => c.na], ['빈소료가 같은', c => c.k === '빈소료' && c.v === '같음']].map(([t, f]) => [t, claims.filter(f)]).map(([t, l]) => `<details class="how"><summary>${t} ${l.length}건 보기</summary>${checkList(l.map(named))}</details>`).join('')}
<h3>다른 ${wrong}건. 그 장례식장 화면에도 적어 두었습니다</h3>${checkList(claims.filter(c => !c.ok).map(named))}
<p class="sub">정부 자료는 2026-11-17 기준이라 그 뒤에 바뀐 곳일 수도 있습니다.</p></section>
<section><h2>AI가 말한 이름을 공식 목록에 이어 보니</h2><ul class="facts">
<li>AI가 장례식장으로 말한 이름은 지역별로 세어 ${total}개입니다. ${found}개를 공식 목록에 이었고 ${total - found}개는 잇지 못했습니다.</li>
<li>이은 이름 ${found}개(물어본 지역 안 ${found - outside}개, 밖 ${outside}개)에서 같은 장례식장을 가리키는 이름을 합치면 ${mentioned.size}곳입니다.</li>
<li>상조회사나 추모공원처럼 장례식장이 아닌 이름이 ${other}개 더 있었습니다.${burned.size ? ` 답이 화장 이야기였던 ${[...burned].filter(n => !/시스템/.test(n)).join(', ')}도 여기에 셌습니다.` : ''}</li>
<li>AI가 한 말은 답변 ${out.reduce((n, r) => n + r.models.length, 0)}건에서 뽑은 ${quotes}문장이고 ${quoted}곳에 붙어 있습니다.</li>
<li>공식 등록 장례식장 ${S_.length.toLocaleString()}곳 중 ${KNOWN}, 주차 대수가 있는 곳은 ${S_.filter(h => h.p != null).length}곳입니다.</li>
<li>AI가 정부 자료와 다른 전화번호를 말한 곳이 ${wrongTel}곳입니다. 이 서비스의 전화 단추는 모두 정부 자료의 번호입니다.</li></ul>
<p class="sub">이름과 답변의 출처: ${link(CAT, 'GenRank.com 장례식장 카테고리')}. 지역마다의 원문은 위 지역 칸과 질문 화면의 링크에 있습니다. ${measured(week)}.</p>
<p class="sub">잇지 못한 이름은 표기 차이일 수 있어 모두 틀렸다는 뜻이 아닙니다.</p></section>
<section id="moves"><h2>지난주와 달라진 AI 답: 새로 나온 곳 ${came}곳, 빠진 곳 ${went}곳${wk(week)}</h2>
<p class="sub">GenRank.com의 9주 기록에서 지난주와 이번 주를 견줬습니다. 기록에는 지역마다 이름이 10개까지만 있어 그 안에서만 센 것이고, 같은 곳을 다르게 부른 이름은 합쳐 봤습니다. 빠졌다고 나빠졌다는 뜻은 아닙니다.</p>
${out.filter(r => shift(r)).map(r => `<h3 class="gapped">${esc(plain(r.label))} ${link(qurl(r), 'AI 답 원문')}</h3><ul class="facts">${shift(r)}</ul>`).join('')}</section>
<section id="runs"><h2>자동 갱신 기록</h2><p>매일 낮 12시, 저녁 6시, 밤 9시에 새 자료를 확인하도록 예약해 두었습니다. 예약은 GitHub 사정으로 늦거나 빠질 수 있어 실제로 돈 시각을 적습니다. 장례식장 답과 모실 곳 두 질문, 만장 공지를 함께 확인합니다.</p>${timed.length ? '' : '<p>예약 실행 기록은 아직 없습니다. 돌면 여기에 날짜와 시각이 남습니다.</p>'}${ran.length ? `<ul class="facts">${ran.map(r => `<li><b>${clock(r.at)}</b> ${BY[r.by] || esc(r.by)}. ${r.why ? esc(r.why) + ' 실패' : `새 자료 확인, AI 답은 ${dot(r.week)}`}</li>`).join('')}</ul>` : ''}<p class="sub">${link('https://github.com/immusaeng/funeral-price-check/actions/workflows/pages.yml?query=event%3Aschedule', 'GitHub에 남은 예약 실행 기록')}</p></section>
<section><h2>질문마다 AI가 말한 곳</h2><nav aria-label="질문">${out.map(r => `<a href="q/${r.slug}.html">${esc(r.asked)}</a>`).join('')}</nav></section>`);

for (const [id, h] of Object.entries(homes)) {
  const s = slim(id), mine = out.flatMap(r => r.homes.filter(x => String(x.id) === id).map(x => ({ r, x }))), r = out.find(o => o.local.includes(+id)) || out.find(o => o.local.includes(id));
  const c = cost(s, { ...OPT, pick: { [s.k]: 0 } }), d = cost(s, { ...OPT, pick: { [s.k]: s.r.length - 1 } }), money = c ? `삼일장 빈소 ${won(c)}${c === d ? '' : ' ~ ' + won(d)}` : '';
  const others = r ? top(r).filter(x => x.k !== s.k).slice(0, 2) : [], call = h.tel ? h.tel.replace(/[^\d+]/g, '') : '', bad = checks(s).filter(c => !c.ok), fine = checks(s).filter(c => c.ok);
  page(`h/${h.key}.html`, META.hall({ key: h.key, name: s.n, addr: h.addr, money, park: s.p != null ? `주차 ${s.p}대` : NOPARK }),
`<header class="hero">${brand('../')}<h1>${esc(s.n)}</h1><p>${esc(h.addr)}</p>
<p class="acts">${call ? `<a href="tel:${call}">${esc(s.z)}에 전화 ${esc(h.tel)}</a>` : ''}<a href="https://map.kakao.com/link/search/${encodeURIComponent(h.addr.replace(/\(.*?\)/g, '').split(',')[0].trim())}">길찾기</a><button type="button" data-share="${esc([s.n, money, s.p != null ? `주차 ${s.p}대` : '', h.addr, h.tel].filter(Boolean).join('\n'))}">가족에게 보내기</button></p></header>
${others.length ? `<p><a class="go" href="../${r.slug}.html?c=${[s.k, ...others.map(x => x.k)].join(',')}">${esc(r.name)}의 다른 두 곳과 나란히 비교하기</a></p>` : ''}
${bad.length ? `<section class="alert"><h2>AI가 말한 ${[...new Set(bad.map(c => c.k === '주차' ? '주차 대수' : c.k))].join('와 ')}, 정부 자료와 다릅니다</h2>${checkList(bad.map(c => [c]))}<p class="sub">정부 자료는 2026-11-17 기준입니다. 전화로 어느 쪽이 맞는지 물어보세요.</p></section>` : ''}
<div class="cols one"><div class="col c0">${c ? `${blocks(c / 1e5, c / 1e5)}<strong>${won(c)}</strong><small>요금이 가장 낮은 방(${s.r[0][2] ? s.r[0][2] + '평' : `${esc(s.r[0][0])}, 평수 미공개`}) 이틀 치. 한 칸 10만 원${near(s) && roomOf(s, OPT) !== s.r[0] ? `. ${roomOf(s, OPT)[2]}평 방은 ${won(near(s) * 2)}` : ''}${s.e ? '. ' + s.e : ''}</small>` : `<p class="none">${h.dup ? '같은 이름의 시설이 여러 곳이라 가격을 가릴 수 없습니다.' : h.unit === 'split' ? '분향실과 접객실 요금을 따로 받습니다. 아래 표를 더해 보세요.' : h.unit === 'none' ? '요금에 기간 표시가 없습니다. 아래 표를 보고 전화로 확인하세요.' : '요금 미공개. 전화로 물어보세요.'}</p>`}</div>
<div class="col c0">${share(s) != null ? `${lot(share(s), OPT.cars, height(s, OPT.cars))}<strong>빈소 몫<br>약 ${share(s)}대</strong><small>${torn(s) ? '정부 자료대로면 ' : ''}전체 ${s.p.toLocaleString()}대, 빈소 ${s.b}곳${s.hp ? '. 병원 이용객과 함께 씀' : ''}${torn(s) ? '. ' + parking(s, OPT) : share(s) < OPT.cars ? `. 조문 차 ${OPT.cars}대면 ${OPT.cars - share(s)}대 모자람` : ''}</small>` : `<p class="none">${NOPARK}</p>`}</div></div>
<ul class="fac wide">${['식당', '매점', '유족 대기실', '장애인 편의시설'].map((x, i) => `<li class="${s.f[i] ? 'yes' : 'no'}">${x} ${s.f[i] ? '있음' : '없음'}</li>`).join('')}</ul>
${fine.length ? `<section><h2>AI가 말한 ${bad.length ? '다른 ' : ''}숫자를 정부 자료와 견주면</h2>${checkList(fine.map(c => [c]))}<p class="sub"><a href="../check.html#rule">판정 기준 보기</a></p></section>` : ''}
<section class="words"><h2>AI가 한 말${s.c ? ` <small>${measured(s.c[3])}</small>` : ''}</h2><div class="say c0">${words(s, 99)}<p class="more"><a href="${esc(s.v)}">네이버에서 방문자 리뷰 찾기</a></p></div>
<p class="sub">이용자 후기가 아니라 AI 답변에서 옮긴 말입니다.</p>
${s.d ? `<div class="root1 c0"><h3>AI 추천의 뿌리</h3>${rooted(s)}</div>` : ''}<ul class="facts">${mine.map(({ r, x }) => `<li>“${esc(r.asked)}”에 AI ${r.models.length}개 중 ${x.ai.length}개가 말함${wk(r.week)}${x.outside ? ', 지역 밖' : ''}${x.trend ? `. 최근 ${x.trend.length}주 중 ${x.trend.filter(w => w[1]).length}주(${day(x.trend[0][0])} 주부터)에 이름이 나옴` : ''}${x.pages?.size > 1 ? `<br>${split(names(x))}` : ''}<p class="more">${x.page ? link(G + '/e/' + encodeURIComponent(x.page), '이 장례식장') + ' ' : ''}${link(qurl(r), '질문')} ${link(rurl(r), '지역 순위')} ${link(CAT, '카테고리')}</p></li>`).join('') || (r ? `<li>“${esc(r.asked)}”에 AI ${r.models.length}개가 말하지 않음<p class="more">${link(qurl(r), '질문')} ${link(rurl(r), '지역 순위')} ${link(CAT, '카테고리')}</p></li>` : `<li>GenRank.com이 AI에 묻지 않은 지역이라 정부 공개 자료로만 보여 줍니다.<p class="more">${link(CAT, '카테고리')}</p></li>`)}</ul><p class="sub">링크는 모두 GenRank.com 화면입니다.</p></section>
${h.rooms.length || s.m || s.s || s.y ? `<section><h2>공개 가격</h2>${residentNote(h)}<table>${h.rooms.map(([n, note, w]) => `<tr><td>${esc(n)} ${esc(note)}</td><td>${won(w)}</td></tr>`).join('')}${s.m ? `<tr><td>안치료 하루</td><td>${won(s.m)}부터</td></tr>` : ''}${s.s ? `<tr><td>육개장 1인분</td><td>${won(s.s)}부터</td></tr>` : ''}${s.y?.m ? `<tr><td>${s.y.m[1] ? '한 끼(밥, 국, 반찬 한 상)' : '한 끼(밥과 육개장)'}</td><td>${won(s.y.m[0])}부터</td></tr>` : ''}${s.y?.a ? `<tr><td>제단 꽃</td><td>${won(s.y.a[0])}부터</td></tr>` : ''}${s.y?.d ? `<tr><td>염습·입관(장례지도사가 하는 일)</td><td>${won(s.y.d)}부터</td></tr>` : ''}${s.y?.i ? `<tr><td>입관실 사용료${s.y.i[1] ? '(상조로 할 때)' : ''}</td><td>${won(s.y.i[0])}부터</td></tr>` : ''}${s.y?.l ? `<tr><td>영구차 리무진 ${esc(s.y.l[1])}</td><td>${won(s.y.l[0])}부터</td></tr>` : ''}${s.y?.b ? `<tr><td>영구차 버스 ${esc(s.y.b[1])}</td><td>${won(s.y.b[0])}부터</td></tr>` : ''}</table>${h.rooms.length ? `<p class="sub">빈소는 ${UNIT[h.unit]}입니다.</p>` : ''}</section>` : ''}`);
}

// 장소 쪽 /p/{열쇠}.html. 네 주가 지나 답에서 빠진 곳의 쪽과 그림은 지운다
fs.mkdirSync(new URL('p/', OUT), { recursive: true });
{ const keep = new Set(rest.data.ai.map(p => p.k)); for (const [d, re] of [['p/', /^(\w+)\.html$/], ['og/', /^p-(\w+)\.jpg$/]]) for (const f of fs.readdirSync(new URL(d, OUT))) if (re.test(f) && !keep.has(re.exec(f)[1])) fs.rmSync(new URL(d + f, OUT)); }
for (const p of rest.data.ai) {
  const s = stand(p), weeks = W.weeks.map(w => [w, rest.ai.find(x => x.k === p.k).on.filter(a => a.w === w).length]);
  page(`p/${p.k}.html`, META.place({ key: p.k, name: p.n, area: p.g, state: s, c: p.c }),
`<header class="hero">${brand('../')}<h1>${esc(p.n)}</h1><p>${esc(p.g)}, ${p.o ? '공설' : '사설'}</p>
<p class="stand${p.x ? ' full' : ''}">${esc(s)}${p.x ? `<small>${esc(p.x)}, 공식 공지</small>` : ''}</p>
${p.t ? `<p class="acts"><a href="tel:${dial(p.t)}">전화하기 ${esc(p.t)}</a></p>` : '<p>정부 목록에서 전화번호를 찾지 못했습니다.</p>'}</header>
<section><h2>${p.x ? '대신 모실 수 있는 곳 찾기' : '고인 주소로 되는지 보기'}</h2><form class="askhome" action="../index.html"><label for="home">고인이 사시던 곳</label><select id="home" name="home" required>${opts('', '<option value="">골라 주세요</option>')}</select><input type="hidden" name="p" value="${p.k}"><button class="go">확인하기</button></form>
${p.r?.say ? `<p>${esc(p.r.say)}</p>` : ''}${p.s ? `<p>${esc(p.s)}</p>` : ''}${p.o || p.x ? '' : '<p>사설은 사는 곳과 상관없이 모시는 곳이 많습니다. 자리와 위치마다 값이 달라 전화로 견적을 받아야 합니다.</p>'}
${fees(p.f || [])}${p.m ? `<p>등록된 개인 한 분 가격 가운데 가장 낮은 값은 <b>${won(p.m)}</b>입니다.</p>` : ''}<p class="sub">${p.d ? `${link(p.u, '공식 누리집')} ${p.d} 확인. ` : ''}${p.f?.length || p.m ? '요금은 보건복지부 2026-11-17 자료나 공식 누리집에서 봤습니다. 관리비는 따로일 수 있습니다.' : ''}</p></section>
<section><h2>전화로 물을 말</h2><ol class="asks">${[p.x ? '새로 모실 자리는 없는 것으로 압니다. 이미 모신 가족 곁에는 더 모실 수 있나요?' : '돌아가신 분이 사시던 곳이 ○○시입니다. 새로 모실 수 있나요?', ...asks(p, HOME, '').slice(1)].map(t => `<li>${esc(t)}</li>`).join('')}</ol></section>
<section><h2>AI가 한 말</h2><p>최근 4주에 ${W.ask.map((q, i) => p.cq[i] && `${i ? '봉안당' : '수목장'} 질문 답 ${q.n}개 중 ${p.cq[i]}개`).filter(Boolean).join(', ')}가 이곳을 꼽았습니다.${p.x ? ` 만장이라고 말한 답은 ${p.y}개입니다.` : ''}</p>
<ul class="ledger">${weeks.map(([w, n]) => `<li><span>${md(w)}</span> <b>${n}개</b></li>`).join('')}</ul>
${p.q.map(([who, w, t]) => `<blockquote><p>${esc(t)}</p><cite>${esc(who)}, ${esc(w)} 측정</cite></blockquote>`).join('') || '<p class="sub">이름만 꼽고 따로 한 말은 없습니다.</p>'}
<p class="more">${link(p.e, 'GenRank.com에서 이곳 보기')} ${link(TREE, '수목장 질문')} ${link(HALL, '봉안당 질문')}</p></section>`);
}

put(new URL('sitemap.xml', OUT), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ['', 'binso.html', 'check.html', ...out.flatMap(r => [r.slug + '.html', 'q/' + r.slug + '.html']), ...rest.data.ai.map(p => 'p/' + p.k + '.html'), ...Object.values(homes).map(h => 'h/' + h.key + '.html')].map(p => `<url><loc>${SITE}/${p}</loc><lastmod>${updated}</lastmod></url>`).join('') + '</urlset>');
put(new URL('robots.txt', OUT), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
const S = Object.keys(homes).map(slim);
console.log(`지역 ${out.length}, 장례식장 ${S.length} (AI가 말한 ${mentioned.size}), 하루 요금 ${S.filter(h => h.r.length).length}, 주차 ${S.filter(h => h.p != null).length}, 안치 ${S.filter(h => h.m).length}, 육개장 ${S.filter(h => h.s).length}, 한 끼 ${typ.m[0]}, 제단 꽃 ${typ.a[0]}, 염습·입관 ${typ.d[0]}, 리무진 ${typ.l[0]}, 버스 ${typ.b[0]}, 말 ${quotes}문장 ${quoted}곳, 네이버 장소 ${Object.values(homes).filter(h => h.place).length}`);
console.log(`이름 매칭 ${found}/${total}, 지역 밖 ${outside}, 장례식장 아님 ${other}. AI 숫자 ${claims.length}건, ${verdict} 다름. 견준 지역 ${gaps.length}, 더 싼 곳 있음 ${dear.length}`);
console.log(`AI가 말한 곳 최저 요금 중간값 ${won(mid(stats.flatMap(s => s.yes)))}, 말하지 않은 곳 ${won(mid(stats.flatMap(s => s.no)))}`);
