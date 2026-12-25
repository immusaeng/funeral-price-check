// 화면 생성: node web/build.mjs  →  web/site/ (지역별 정적 페이지)  (데이터는 node collect.mjs 로 누적)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { makeCards } from './cards.mjs';
import { match, alias } from './match.mjs';
import { inRegion } from './regions.mjs';
const D = new URL('../data/funeral/', import.meta.url);
const J = f => JSON.parse(fs.readFileSync(new URL('../../' + f, D)));
const list = JSON.parse(fs.readFileSync(new URL('funeral-list.json', D))).slice(1);
const prices = new TextDecoder('euc-kr').decode(fs.readFileSync(new URL('prices.csv', D)))
  .split(/\r?\n/).slice(1).filter(Boolean)
  .map(l => l.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g).map(v => v.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"').replace(/\s+/g, ' ').trim()));
// 호실 임대료의 기간 기준. 'day'=하루, 'half'=12시간, 'hour'=1시간, 'none'=표시 없음, null=호실 임대료가 아님
// ponytail: 파일에 기간 열이 없어 문구와 금액으로 추정한다. 원문 열이 생기면 교체
export function roomUnit(item, name, detail, won) {
  const t = name + ' ' + detail;
  if (item !== '시설임대료' || won <= 0 || /염습|입관|영결|화장장|봉안|안치|참관|발인|접객실 *추가|추가 *대실|수거|청소|주차|관리비|휴게/.test(name) || !/호|평|㎡|m2|분향|빈소/.test(t)) return null;
  if (/시간/.test(t) && (won <= 50000 || (/시간당/.test(t) && won < 200000))) return 'hour';
  // 문구에 적힌 시간당 금액이 곧 행의 금액이면 1시간 요금
  if (/시간/.test(t) && !/24시간|12시간/.test(t) && [...t.matchAll(/([0-9]{1,3}(?:,[0-9]{3})+) *원/g)].some(m => +m[1].replace(/,/g, '') === won)) return 'hour';
  if (/1일\/시간/.test(t) && won < 100000) return null; // 하루인지 시간인지 원문으로 알 수 없다
  if (/12시간 *기준/.test(t)) return 'half';
  if (/2박 *3일/.test(t)) return null; // 여러 날 묶음 요금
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
console.assert(roomUnit('시설임대료', '601호 57평', '1일', 385500) === 'day' && roomUnit('시설임대료', '2호실', '1시간', 25000) === 'hour'
  && roomUnit('시설임대료', '빈소', 'VIP 1시간 48,000원', 1152000) === 'day' && roomUnit('시설임대료', '6호실', '64평', 590000) === 'none'
  && roomUnit('시설임대료', '3호실', '65평', 30000) === null && roomUnit('시설임대료', 'VIP (1일 1,440,000원) 1시간(60,000원)', '160평', 60000) === 'hour' && roomUnit('시설임대료', '입관실', '1회', 200000) === null);

const AI = { 'anthropic': 'Claude', 'google': 'Gemini', 'openai': 'ChatGPT', 'serpapi/google-ai-overview': '구글 AI 개요', 'serpapi/naver-ai-mode': '네이버 AI탭', 'serpapi/naver-ai-overview': '네이버 AI 브리핑' };
const aiName = id => AI[id] || AI[id.split('/')[0]] || id.replace('serpapi/', '');
// 하루 기준이 있으면 그것만, 없으면 12시간, 그것도 없으면 표시 없는 행
function rent(rows) {
  const all = rows.map(p => [roomUnit(p[3], p[5], p[6], +p[7]), p[5], p[6], +p[7]]).filter(r => r[0]);
  const unit = ['day', 'half', 'hour', 'none'].find(u => all.some(r => r[0] === u)) || null;
  return { unit, rooms: all.filter(r => r[0] === unit).map(r => r.slice(1)).sort((x, y) => x[2] - y[2]) };
}

// 장례식장이 아닌 것(상조·추모공원 등). 공식 목록에서 못 찾은 이름에만 적용한다
const notHome = /네이버 예약|화장장|추모|공원|상조|해양|바다장|e하늘|장례서비스|연구소|닷컴|라이프$|사람과사람|정수원|스카이$|바밍|평온당|반려동물|상장례|재단|사업소/;
// 지역 안 → 눈검사 별칭 → 같은 시도(수도권은 서울·경기·인천)에서 같은 이름이 하나뿐이면 '지역 밖'
const area = s => /^(서울|경기|인천)/.test(s) ? '수도권' : s;
export function resolve(n, local) {
  const hit = local.find(r => r[2] === alias[n]) || match(n, local).hit[0];
  if (!hit && n === '효병원장례식장 (김포)') return {}; // 답변은 김포, 같은 이름은 양평에만 있다
  if (hit) return { row: hit };
  if (notHome.test(n)) return { other: true };
  const far = match(n, list), row = (/정확|표기차/.test(far.how) && far.hit.length === 1 && local.length && area(far.hit[0][0]) === area(local[0][0]) && far.hit[0]) || (list.filter(r => r[2] === alias[n]).length === 1 ? list.find(r => r[2] === alias[n]) : null);
  return row ? { row, outside: true } : {};
}

const homes = {};
function home(row) {
  const id = list.indexOf(row);
  if (!homes[id]) {
    const mine = prices.filter(p => p[2] === row[2].trim());
    const dup = list.filter(r => r[2].trim() === row[2].trim()).length > 1; // 가격 파일에 주소가 없어 동명 시설은 가릴 수 없다
    homes[id] = { key: crypto.createHash('sha1').update(row[2] + row[3]).digest('hex').slice(0, 8), name: row[2].replace(/\(주\)|주식회사/g, '').trim(), addr: row[3], gu: row[1], tel: row[4], halls: row[9], park: row[7], dup,
      ...(dup ? { unit: null, rooms: [] } : rent(mine)),
      morgue: dup ? [] : mine.filter(p => p[3] === '안치실이용료' && /1일|24시간/.test(p[5] + p[6]) && +p[7] > 0).map(p => +p[7]) };
  }
  return id;
}

const regions = J('data/regions.json').regions;
const week = fs.readdirSync(new URL('../snapshots/', D)).sort().at(-1);
let total = 0, found = 0, outside = 0, other = 0;
const out = J('data/snapshots/' + week + '/results.json').results.map(q => {
  const slug = q.question.slug.split('--')[1], r = regions.find(x => x.slug === slug);
  const parent = regions.find(p => p.id === r.parent_id)?.name_ko;
  const local = list.filter(row => inRegion(r, parent, row));
  const models = q.responses.map(a => aiName(a.model_id));
  const found_ = new Map(), others = new Map();
  q.responses.forEach((a, i) => { for (const n of new Set((a.entities || []).map(e => e.name))) {
    const x = resolve(n, local);
    if (x.row) { const id = home(x.row); (homes[id].aka ||= new Set()).add(n); const h = found_.get(id) || found_.set(id, { id, ai: new Set(), outside: x.outside }).get(id); h.ai.add(i); }
    else (others.get(n) || others.set(n, { name: n, ai: new Set(), other: x.other }).get(n)).ai.add(i);
  } });
  for (const n of new Set(q.responses.flatMap(a => (a.entities || []).map(e => e.name)))) {
    const x = resolve(n, local); if (x.other) other++; else { total++; if (x.row) found++; if (x.outside) outside++; }
  }
  // 주별 추이: 그 주에 측정한 AI 중 이곳을 부른 AI의 비율 (GenRank 기록은 지역별 상위 이름만 제공)
  const hist = J('data/history/' + slug + '.json');
  const weeks = [...new Set(hist.points.map(p => p.week_start))].sort();
  const names = new Map(hist.entities.map(e => [e.id, resolve(e.name, local).row]));
  for (const e of hist.entities) { const h = names.get(e.id) && found_.get(list.indexOf(names.get(e.id))); if (h) h.page ||= e.slug; }
  for (const h of found_.values()) {
    const ids = new Set([...names].filter(([, row]) => row && list.indexOf(row) === h.id).map(([id]) => id));
    h.trend = ids.size ? weeks.map(w => {
      const pts = hist.points.filter(p => p.week_start === w), all = new Set(pts.map(p => p.model_id));
      return [w, new Set(pts.filter(p => ids.has(p.entity_id) && p.mentioned).map(p => p.model_id)).size, all.size];
    }) : null;
  }
  return { slug, name: parent ? parent.replace(/(특별|광역)?(자치)?(시|도)$/, '') + ' ' + r.name_ko : r.name_ko, question: q.question.text, models,
    qslug: q.question.slug, week: q.week_start, homes: [...found_.values()].map(h => ({ ...h, ai: [...h.ai] })), others: [...others.values()].map(o => ({ ...o, ai: [...o.ai] })) };
}).sort((a, b) => a.name.localeCompare(b.name, 'ko'));

// ── 화면: 지역마다 정적 HTML 한 장 (web/site). 내용은 첫 HTML에 모두 들어 있다
const SITE = (process.env.SITE_URL || 'https://immusaeng.github.io/funeral-price-check').replace(/\/$/, ''); // 배포 주소를 알면 SITE_URL로 넘긴다(og:image 절대 주소, sitemap)
const G = 'https://www.genrank.com/ko-kr';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const won = n => n >= 10000 ? (n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '만 원' : n.toLocaleString('ko-KR') + '원';
// GenRank 표기(2026-52)는 일요일(week_start) 다음 날의 ISO 주차
const weekNo = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); const y = t.getUTCFullYear(); return y + '-' + String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0'); };
console.assert(weekNo('2026-12-20') === '2026-52');
const weekText = d => `${weekNo(d)} 주 (${+d.slice(5, 7)}월 ${+d.slice(8)}일 측정분)`;
const UNIT = { day: '하루 임대료', half: '12시간 임대료', hour: '1시간 임대료', none: '임대료, 기간 표시 없음' };
const MAX = Math.max(...Object.values(homes).filter(h => h.unit === 'day').flatMap(h => h.rooms.map(r => r[2])));
const source = `<p class="sub note">출처: ${link('https://www.genrank.com', 'GenRank.com')} (AI 답변) · ${link('https://www.data.go.kr/data/15178866/fileData.do', '보건복지부 전국 장사시설 및 장례용품 가격정보')} (2026-11-17). 추천 순위나 품질 평가가 아닙니다. 임대료는 호실 항목만 골랐고 총 장례비용이 아닙니다.</p>`;

const page = (file, title, desc, body, { script = '', image = 'og.png', attr = '' } = {}) => { const up = file.includes('/') ? '../' : ''; fs.writeFileSync(new URL(file, OUT), `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE ? SITE + '/' : up}${image}">
${SITE ? `<link rel="canonical" href="${SITE}/${file === 'index.html' ? '' : file}">` : ''}
<link rel="stylesheet" href="${up}style.css">
</head>
<body data-root="${up}"${attr}>
<main>
<p class="none" id="fail" role="alert" hidden></p>
${body}
${source}
</main>
<script src="${up}app.js" defer></script>
${script}
</body>
</html>
`); };

const range = h => { const a = h.rooms[0][2], b = h.rooms.at(-1)[2]; return a === b ? won(a) : won(a) + ' ~ ' + won(b); };
// 하루 기준이 아닌 요금은 단순 계산을 곁들인다. 비교와 정렬에는 쓰지 않는다
const perDay = h => ({ hour: `1시간 요금입니다. 24시간이면 약 ${won(h.rooms[0]?.[2] * 24)}부터 (단순 계산)`, half: `12시간 요금입니다. 하루면 약 ${won(h.rooms[0]?.[2] * 2)}부터 (단순 계산)` })[h.unit];
const actions = (h, up) => {
  const text = `${h.name}\n${h.rooms.length ? UNIT[h.unit] + ' ' + range(h) + '\n' : ''}${h.addr}${h.tel ? '\n' + h.tel : ''}\n가격은 2026-11-17 공개 자료입니다. 방문 전에 전화로 확인하세요.`;
  return `<p class="acts">${h.tel ? `<a href="tel:${h.tel.replace(/[^\d+]/g, '')}">전화하기</a>` : ''}<a href="https://map.kakao.com/link/search/${encodeURIComponent(h.addr.replace(/\(.*?\)/g, '').split(',')[0].trim())}">길찾기</a><button type="button" data-share="${esc(text)}" data-url="${up}h/${h.key}.html">가족에게 보내기</button></p>`;
};

function card(x, r) {
  const h = homes[x.id], dots = r.models.map((_, i) => `<i class="${x.ai.includes(i) ? 'on' : ''}"></i>`).join('');
  const said = x.ai.map(i => r.models[i]).join(', ');
  const q = G + '/q/' + encodeURIComponent(r.qslug);
  let price;
  if (h.rooms.length) {
    const a = h.rooms[0][2], b = h.rooms.at(-1)[2];
    price = `<div class="price">${a === b ? won(a) : won(a) + ' ~ ' + won(b)} <small>${UNIT[h.unit]}, ${h.rooms.length}개 항목</small></div>` +
      (perDay(h) ? `<p class="sub">${perDay(h)}</p>` : '') +
      (h.unit === 'day' ? `<div class="range"><b style="left:min(${a / MAX * 100}%,calc(100% - 10px));width:${(b - a) / MAX * 100}%"></b></div>` : '<p class="none">기간 기준이 달라 막대 비교와 가격 정렬에서 뺐습니다.</p>');
  } else price = `<p class="none">${h.dup ? '같은 이름의 시설이 여러 곳이라 가격을 가릴 수 없습니다.' : '공개 파일에서 기간을 알 수 있는 호실 임대료를 찾지 못했습니다.'} 전화로 확인하세요.</p>`;
  const trend = x.trend ? `<div class="trend" role="img" aria-label="최근 ${x.trend.length}주 중 ${x.trend.filter(w => w[1]).length}주 언급">${x.trend.map(([w, k, n]) => `<i style="height:${n ? k / n * 100 : 0}%" title="${weekNo(w)} 주: AI ${n}개 중 ${k}개"></i>`).join('')}</div><p class="sub">최근 ${x.trend.length}주 중 ${x.trend.filter(w => w[1]).length}주 언급 (막대 높이는 그 주에 부른 AI의 비율)</p>` : '';
  return `<li class="home" data-gu="${x.outside ? '' : esc(h.gu)}" data-ai="${x.ai.length}" data-low="${h.unit === 'day' ? h.rooms[0][2] : 1e12}">
<h2><a href="h/${h.key}.html">${esc(h.name)}</a></h2>
${x.outside ? `<p class="none">${esc(r.name)} 밖에서 이름이 같은 곳입니다. AI가 말한 곳이 맞는지 확인하세요.</p>` : ''}
<div class="who"><span class="dots" aria-hidden="true">${dots}</span><span class="sub">AI ${r.models.length}개 중 ${x.ai.length}개: ${esc(said)}</span></div>
${trend}
<p class="sub">${link(x.page ? G + '/e/' + encodeURIComponent(x.page) : q, x.page ? 'GenRank.com에서 이 장례식장 보기' : 'GenRank.com에서 이 답변 보기')} · ${weekNo(r.week)} 주</p>
${price}
<p class="sub">${esc(h.addr)}</p>
<p class="sub">${h.tel ? `<a href="tel:${h.tel.replace(/[^\d+]/g, '')}">${esc(h.tel)}</a> · ` : ''}빈소 ${esc(h.halls || '미기재')}곳, 주차 ${h.park ? esc(h.park) + '대' : '미기재'}${h.morgue.length ? `, 안치료 하루 ${won(Math.min(...h.morgue))}부터` : ''}</p>
${actions(h, '')}
${h.rooms.length ? `<details><summary>호실별 가격 보기</summary><table>${h.rooms.map(([n, note, w]) => `<tr><td>${esc(n)} ${esc(note)}</td><td>${won(w)}</td></tr>`).join('')}</table></details>` : ''}
</li>`;
}

const OUT = new URL('site/', import.meta.url);
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(new URL('style.css', import.meta.url), new URL('style.css', OUT));
if (fs.existsSync(new URL('og.png', import.meta.url))) fs.copyFileSync(new URL('og.png', import.meta.url), new URL('og.png', OUT));
fs.copyFileSync(new URL('app.js', import.meta.url), new URL('app.js', OUT));
fs.mkdirSync(new URL('h/', OUT), { recursive: true });
fs.writeFileSync(new URL('status.json', OUT), JSON.stringify({ ok: true }));
const { fileURLToPath } = await import('node:url');
const hasCards = await makeCards(Object.entries(homes).map(([id, h]) => ({ id: h.key, name: h.name, addr: h.addr.replace(/\(.*?\)/g, '').split(',')[0],
  region: out.find(r => r.homes.some(x => String(x.id) === id && !x.outside))?.name ?? h.gu, price: h.rooms.length ? range(h) : '가격은 전화로 확인', unit: h.rooms.length ? UNIT[h.unit] : '공개 파일에서 호실 임대료를 확인하지 못했습니다' })), fileURLToPath(new URL('og/', OUT)));
// 내 위치에서 가장 가까운 지역을 고르기 위한 시·구청 부근의 대략 좌표
const LL = Object.fromEntries('seoul-eunpyeong 37.60 126.93,seoul-gangseo 37.55 126.85,seoul-gwangjin 37.54 127.08,seoul-seodaemun 37.58 126.94,seoul-yeongdeungpo 37.53 126.90,busan 35.18 129.08,busan-haeundae 35.16 129.16,daegu 35.87 128.60,incheon 37.46 126.71,incheon-bupyeong 37.51 126.72,gwangju 35.16 126.85,daejeon 36.35 127.38,ulsan 35.54 129.31,sejong 36.48 127.29,gg-suwon 37.26 127.03,gg-bundang 37.38 127.12,gg-ilsan 37.66 126.77,gg-bucheon 37.50 126.77,gg-ansan 37.32 126.83,gg-yongin 37.24 127.18,gg-paju 37.76 126.78,gg-gimpo 37.62 126.72,gg-pyeongtaek 36.99 127.11,gg-siheung 37.38 126.80,gg-gwangmyeong 37.48 126.86,gg-gunpo 37.36 126.94,gg-hanam 37.54 127.21,gg-guri 37.59 127.13,gg-uijeongbu 37.74 127.03,chuncheon 37.88 127.73,wonju 37.34 127.92,gangneung 37.75 128.88,cheongju 36.64 127.49,cheonan 36.82 127.11,asan 36.79 127.00,jeonju 35.82 127.15,iksan 35.95 126.96,mokpo 34.81 126.39,yeosu 34.76 127.66,suncheon 34.95 127.49,pohang 36.02 129.34,gumi 36.12 128.34,changwon 35.23 128.68,gimhae 35.23 128.89,jinju 35.18 128.11,yangsan 35.34 129.04,jeju 33.50 126.53'.split(',').map(s => { const [k, a, b] = s.split(' '); return [k, [+a, +b]]; }));
const regionData = out.map(r => { const d = r.homes.filter(x => !x.outside && homes[x.id].unit === 'day').map(x => homes[x.id].rooms);
  return { slug: r.slug, name: r.name, lat: LL[r.slug]?.[0], lon: LL[r.slug]?.[1], range: d.length ? won(Math.min(...d.map(x => x[0][2]))) + ' ~ ' + won(Math.max(...d.map(x => x.at(-1)[2]))) : '자료 없음' }; });
console.assert(regionData.every(r => r.lat), '좌표 없는 지역', regionData.filter(r => !r.lat).map(r => r.slug));
const lead = regionData.find(r => r.slug === 'busan') ?? regionData[0];
const staleScript = w => `if (Date.now() - Date.parse('${w}') > 10 * 864e5) document.getElementById('stale').hidden = false;`;
const stale = '<p class="none" id="stale" hidden>새 주 측정이 아직 반영되지 않았을 수 있습니다. 아래 측정 주를 확인하세요.</p>';

for (const r of out) {
  const items = [...r.homes].sort((a, b) => b.ai.length - a.ai.length || homes[a.id].name.localeCompare(homes[b.id].name, 'ko'));
  const gus = [...new Set(items.filter(x => !x.outside).map(x => homes[x.id].gu))].sort();
  page(r.slug + '.html', `${r.name} 장례식장 빈소 가격, AI가 말한 곳 확인`, `AI ${r.models.length}개가 '${r.question}'에 답한 장례식장 ${items.length}곳의 빈소 임대료를 보건복지부 공개 가격으로 확인합니다.`,
`<p><a href="index.html">다른 지역 고르기</a></p>
<h1>부고를 받았다면,<br>AI가 말한 ${esc(r.name)} 장례식장의 빈소 값부터 확인하세요</h1>
<p>AI ${r.models.length}개에게 물은 “${link(G + '/q/' + encodeURIComponent(r.qslug), r.question)}”의 답에 나온 곳을 정부 공개 가격과 나란히 놓았습니다. 측정 주: ${weekText(r.week)}.</p>
<p class="sub">초록 칸은 그곳을 부른 AI의 수입니다. 가격은 2026년 11월 17일 자료이므로 방문 전에 전화로 확인하세요.</p>
${stale}
<div class="bar">
<select id="gu" aria-label="구·군 고르기"><option value="">구·군 전체</option>${gus.map(g => `<option>${esc(g)}</option>`).join('')}</select>
<select id="sort" aria-label="정렬"><option value="ai">AI가 많이 부른 순</option><option value="low">임대료 낮은 순</option></select>
</div>
<p class="sub">막대는 모든 지역이 같은 눈금입니다. 왼쪽 끝 0원, 오른쪽 끝 ${won(MAX)}.</p>
<p class="none" id="empty" ${items.length ? 'hidden' : ''}>이번 주 답변에서 연결된 장례식장이 없습니다. 다른 지역을 골라 보세요.</p>
<ol id="list">${items.map(x => card(x, r)).join('\n')}</ol>
${r.others.length ? `<div class="note"><h2>장례식장 목록에 연결하지 못한 이름</h2><p class="sub">AI가 불렀지만 복지부 장례식장 목록에서 확인하지 못했거나, 상조·추모공원처럼 장례식장이 아닌 이름입니다. 폐업인지 잘못 부른 것인지는 확인하지 않았습니다.</p><ul>${r.others.map(o => `<li>${esc(o.name)} (${esc(o.ai.map(i => r.models[i]).join(', '))})${o.other ? ', 장례식장 아님' : ''}</li>`).join('')}</ul></div>` : ''}`,
{ attr: ` data-region="${r.slug}"`, script: `<script>
const list = document.getElementById('list'), items = [...list.children], pick = id => document.getElementById(id);
function apply() {
  items.sort((a, b) => pick('sort').value === 'low' ? a.dataset.low - b.dataset.low : b.dataset.ai - a.dataset.ai).forEach(li => { li.hidden = !!pick('gu').value && li.dataset.gu !== pick('gu').value; list.append(li); });
  pick('empty').hidden = items.some(li => !li.hidden);
}
pick('gu').onchange = pick('sort').onchange = apply;
${staleScript(r.week)}
</script>` });
}

page('index.html', 'AI가 말한 장례식장, 빈소 값은 얼마일까', `부고를 받았을 때 AI가 말한 장례식장이 실제로 있는지, 빈소 임대료가 얼마인지 전국 ${out.length}개 지역에서 확인합니다.`,
`<h1>부고를 받았다면,<br>AI가 말한 장례식장을 확인하고 가세요</h1>
<p class="gap" id="gap" aria-live="polite">${esc(lead.name)} 빈소 하루 임대료 <strong>${lead.range}</strong> <a href="${lead.slug}.html">${esc(lead.name)} 장례식장 보기</a></p>
<p class="sub">호실 크기와 시설에 따라 다릅니다.</p>
<div class="find"><label for="q">지역이나 장례식장 이름</label><input id="q" type="search" autocomplete="off" placeholder="예: 해운대, 세브란스"><button type="button" id="near">내 위치에서 가까운 지역</button></div>
<div id="hits"></div>
<p id="last" hidden></p>
<p>AI에게 장례식장을 물으면 이름은 나오지만 값은 알기 어렵습니다. 지역을 고르면 AI가 말한 곳의 빈소 임대료를 정부 공개 가격으로 보여 줍니다.</p>
${stale}
<details class="all"><summary>전체 ${out.length}개 지역 보기</summary><nav aria-label="지역">${out.map(r => link(r.slug + '.html', r.name)).join('')}</nav></details>
<script type="application/json" id="data">${JSON.stringify({ regions: regionData, homes: Object.values(homes).map(h => [h.name, h.key, [...h.aka].join(' ')]) }).replace(/</g, '\\u003c')}</script>
<div class="note"><h2>AI가 말한 이름을 공식 목록과 맞춰 보니</h2>
<ul class="facts">
<li>${weekText(out[0].week)} 답변에서 장례식장으로 거론된 이름 ${total}개(지역별로 센 수) 중 ${found}개를 공식 목록에 연결했고, ${total - found}개는 연결하지 못했습니다.</li>
<li>연결한 곳 중 ${outside}개는 물어본 지역 밖의 장례식장이었습니다.</li>
<li>이와 별도로 상조 회사, 추모공원처럼 장례식장이 아닌 이름이 ${other}번 섞여 있었습니다.</li>
</ul>
<p class="sub">연결하지 못한 이름이 모두 틀린 것은 아닙니다. 표기 차이일 수 있습니다.</p></div>`,
{ script: `<script>${staleScript(out[0].week)}</script>` });

// ── 장례식장마다 한 장: 주소, 가격, 공유 그림
for (const [id, h] of Object.entries(homes)) {
  const mine = out.flatMap(r => r.homes.filter(x => String(x.id) === id).map(x => ({ r, x })));
  const price = h.rooms.length ? range(h) : '가격 전화 확인';
  page(`h/${h.key}.html`, `${h.name} 빈소 ${h.rooms.length ? '임대료 ' + price : '정보'}`, `${h.addr}. ${h.rooms.length ? UNIT[h.unit] + ' ' + price : '공개 파일에서 호실 임대료를 확인하지 못했습니다'} (보건복지부 2026-11-17).`,
`<p><a href="../index.html">다른 장례식장 찾기</a></p>
<h1>${esc(h.name)}</h1>
<p class="price">${h.rooms.length ? `${price} <small>${UNIT[h.unit]}</small>` : '<span class="none">공개 파일에서 기간을 알 수 있는 호실 임대료를 찾지 못했습니다.</span>'}</p>
${perDay(h) ? `<p class="sub">${perDay(h)}</p>` : ''}
<p>${esc(h.addr)}</p>
<p class="sub">${h.tel ? esc(h.tel) + ' · ' : ''}빈소 ${esc(h.halls || '미기재')}곳, 주차 ${h.park ? esc(h.park) + '대' : '미기재'}</p>
${actions(h, '../')}
${h.rooms.length ? `<h2>호실별 가격</h2><table>${h.rooms.map(([n, note, w]) => `<tr><td>${esc(n)} ${esc(note)}</td><td>${won(w)}</td></tr>`).join('')}</table>` : ''}
<div class="note"><h2>AI가 이곳을 말한 질문</h2><ul>${mine.map(({ r, x }) => `<li>${link(G + '/q/' + encodeURIComponent(r.qslug), r.question)} <span class="sub">AI ${r.models.length}개 중 ${x.ai.length}개, ${weekNo(r.week)} 주${x.outside ? ', 지역 밖' : ''}</span> · <a href="../${r.slug}.html">${esc(r.name)} 목록</a>${x.page ? ` · ${link(G + '/e/' + encodeURIComponent(x.page), 'GenRank.com 장례식장 페이지')}` : ''}</li>`).join('')}</ul></div>`,
  { image: hasCards ? `og/${h.key}.jpg` : 'og.png' });
}

if (SITE) {
  fs.writeFileSync(new URL('sitemap.xml', OUT), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ['', ...out.map(r => r.slug + '.html'), ...Object.values(homes).map(h => 'h/' + h.key + '.html')].map(p => `<url><loc>${SITE}/${p}</loc></url>`).join('') + '</urlset>');
  fs.writeFileSync(new URL('robots.txt', OUT), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
}
const hs = Object.values(homes);
console.log(`지역 ${out.length}, 장례식장 ${hs.length}곳(하루 ${hs.filter(h => h.unit === 'day').length}, 동명 ${hs.filter(h => h.dup).length}, 임대료 없음 ${hs.filter(h => !h.rooms.length).length})`);
console.log(`장례식장 이름 매칭 ${found}/${total} (${Math.round(found / total * 100)}%), 그중 지역 밖 ${outside}, 장례식장 아님 ${other}`);
