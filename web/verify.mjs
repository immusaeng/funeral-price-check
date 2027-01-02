// 만든 화면 검사: node web/verify.mjs
// 페이지마다 title·description·canonical·og:image·H1·본문이 첫 HTML에 있는지, 내부 링크와 sitemap이 맞는지, 키가 섞이지 않았는지 본다
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { kinds as topics } from './said.mjs';
import { ask, checks, cut, line, talk, parking, sum, OPT } from './compare.mjs';
const S = path.join(import.meta.dirname, 'site'), all = fs.readdirSync(S, { recursive: true }).map(f => f.replaceAll('\\', '/')), files = all.filter(f => f.endsWith('.html'));
const read = f => fs.readFileSync(path.join(S, f), 'utf8'), one = (t, re) => re.exec(t)?.[1];
const map = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), site = map[0].replace(/\/$/, ''), titles = new Map(), descs = new Map(), kinds = {}, shared = [];
for (const f of files) {
  const t = read(f), url = site + '/' + (f === 'index.html' ? '' : f), title = one(t, /<title>(.*?)<\/title>/), image = one(t, /property="og:image" content="(.*?)"/);
  assert(title && one(t, /name="description" content="(.{30,}?)"/), f + ' title/description');
  assert.equal(one(t, /rel="canonical" href="(.*?)"/), url, f + ' canonical');
  assert(image?.startsWith(site) && fs.existsSync(path.join(S, image.slice(site.length))), f + ' og:image'); shared.push(image.slice(site.length + 1));
  assert.equal(t.match(/<h1/g)?.length, 1, f + ' h1');
  assert(t.replace(/<(script|style|svg)[\s\S]*?<\/\1>|<[^>]+>/g, '').replace(/\s+/g, ' ').length > 300, f + ' 본문');
  assert(/class="by" href="[^"]*">출처: GenRank\.com</.test(t.split('<h1')[0]) && t.split('출처: GenRank.com').length > 2 && t.includes('마지막으로 받았습니다'), f + ' 출처');
  assert(t.includes('phone.css" media="(max-width:759px)"') && t.includes('name="twitter:card"'), f + ' 휴대폰 배치와 공유 카드'); const d = one(t, /name="description" content="(.*?)"/); assert(!descs.has(d), `설명 겹침 ${f} ${descs.get(d)}`); descs.set(d, f);
  assert(map.includes(url), f + ' sitemap');
  assert(!titles.has(title), `title 겹침 ${f} ${titles.get(title)}`); titles.set(title, f);
  for (const [, h] of t.matchAll(/(?:href|src)="(?!https?:|tel:|data:|#)([^"?#]+)/g)) assert(fs.existsSync(path.join(S, path.dirname(f), h)), `${f} 끊긴 링크 ${h}`);
  const k = f.includes('/') ? f.split('/')[0] + '/' : ['index.html', 'binso.html', 'check.html'].includes(f) ? f : '지역'; kinds[k] = (kinds[k] || 0) + 1;
}
assert.equal(map.length, files.length, 'sitemap 수');
assert(read('robots.txt').includes('sitemap.xml') && !/Disallow: \/\s*$/m.test(read('robots.txt')), 'robots');
// 바깥 링크: GenRank.com 장례식장·질문·지역 주소는 API로 받은 이름과 같아야 한다
const ext = new Map(); for (const f of files) for (const [, h] of read(f).matchAll(/<a [^>]*href="(https?:[^"]+)"/g)) { const u = new URL(h.replaceAll('&amp;', '&')); if (!ext.has(u.href)) ext.set(u.href, f); }
const snaps = path.join(S, '../../data/snapshots');
if (fs.existsSync(snaps)) { const mem = fs.readdirSync(path.join(S, '../../data/memorial')).flatMap(f => JSON.parse(fs.readFileSync(path.join(S, '../../data/memorial', f))).results), res = [...JSON.parse(fs.readFileSync(path.join(snaps, fs.readdirSync(snaps).sort().at(-1), 'results.json'))).results, ...mem], hist = fs.readdirSync(path.join(S, '../../data/history')).map(f => JSON.parse(fs.readFileSync(path.join(S, '../../data/history', f)))), slugs = { q: new Set([...res.map(q => q.question.slug), 'care-funeral-best-eco-burial-2', 'care-funeral-best-general-2']), e: new Set([...res.flatMap(q => q.responses.flatMap(a => (a.entities || []).map(e => e.slug))), ...hist.flatMap(h => h.entities.map(e => e.slug))]) };
  for (const [u, f] of ext) { const m = /genrank\.com\/ko-kr\/([qe])\/(.+)$/.exec(u); if (m) assert(slugs[m[1]].has(decodeURIComponent(m[2])), `${f} API에 없는 GenRank.com 주소 ${u}`); } }
// --links: 종류마다 세 개씩 실제로 열어 본다. 없는 주소(404, 410)와 서버 오류는 실패, 403과 429는 스크립트를 막은 것이라 확인 못 함으로 센다
if (process.argv.includes('--links')) {
  const kinds = Map.groupBy([...ext.keys()].filter(u => !u.startsWith(site)), u => { const x = new URL(u); return x.host + '/' + (x.host.includes('genrank') ? x.pathname.split('/')[2] || '' : x.pathname.split('/')[1]); });
  for (const [k, l] of kinds) { const got = []; for (const u of l.slice(0, 3)) { const c = await fetch(u, { signal: AbortSignal.timeout(20000) }).then(r => r.status, e => e.name); got.push(c); assert(![404, 410].includes(c) && !(c >= 500), `${u} 응답 ${c}`); }
    console.log('바깥 링크', k, l.length + '개 중', got.length + '개:', got.join(' '), got.every(c => c === 200) ? '정상' : '확인 못 함'); }
}
// 공유 그림: 페이지마다 다른 그림이어야 한다
const pics = new Set(shared), looks = new Set([...pics].map(p => crypto.createHash('sha1').update(fs.readFileSync(path.join(S, p))).digest('hex')));
assert.equal(pics.size, files.length, '함께 쓰는 공유 그림이 있음'); assert.equal(looks.size, files.length, '내용이 같은 공유 그림이 있음');
// 키와 원본 자료가 저장소에 들어갈 수 없는지
try { for (const p of ['.env', 'web/.env', 'web/.env.local', 'web/site/.env', 'data/x.json', 'web/data/prices.csv', 'web/site/data/x.json', 'web/site/x.csv', 'web/a.key']) execFileSync('git', ['check-ignore', '-q', '--no-index', p], { cwd: path.join(S, '../..') }); } catch (e) { if (e.status === 1) throw Error('.gitignore가 막지 못함: ' + e.spawnargs?.at(-1)); }
// AI가 한 말의 갈래: 한 문장이 두 가지를 말하면 두 갈래 모두에 들어 있어야 한다. said.mjs의 규칙을 빌리지 않고 분명한 낱말로 본다
const data = JSON.parse(read('halls.json')), PLAIN = { 주차: /주차/, 교통: /지하철|대중교통|셔틀|역세권/, 음식: /음식|식사/, 비용: /빈소료|저렴/, 시설: /깨끗|깔끔|쾌적|리모델링|빈소 ?(약 ?)?\d|안치 ?\d|\d평형|\d개실/ };
let lines = 0, twice = 0;
for (const h of data.halls) for (const [s, l] of Map.groupBy(h.q, q => q[1])) { const got = l.map(q => q[2]); lines++; if (got.length > 1) twice++; for (const k of Object.keys(PLAIN)) if (PLAIN[k].test(s)) assert(got.includes(k), `갈래 빠짐 ${k}: ${s}`);
  // 같은 뜻이면 성격도 같아야 한다: 무료 주차와 주차 혜택은 둘 다 좋게
  if (/무료 주차|주차[^,.]{0,8}(무료|혜택)/.test(s)) assert(l.find(q => q[2] === '주차')[3] !== 2, '주차 혜택이 안내로 셈됨: ' + s); }
assert.deepEqual([topics('빈소 6개실'), topics('453대 주차 가능'), topics('25평형부터 110평형까지 있고'), topics('화장 시설 인접')], [['시설'], ['주차'], ['시설'], []], '갈래 예문');
// 전화 질문 다섯 가지. 빈칸이나 깨진 값이 없어야 한다
for (const h of data.halls) { const a = ask(h, OPT); assert.equal(a.length, 5); assert(!/undefined|NaN|Infinity|null/.test(a.join()), h.n + ' 질문 ' + a.join()); assert(a.every(q => q[3].every(x => x.length <= 24 && !/[|_]/.test(x))), h.n + ' 통화 답'); }
{ const h = data.halls.find(h => h.n === '경기도의료원 수원병원장례식장'), o = { ...OPT, memo: { [h.k]: ['있음', '요금표대로', '30대쯤', '', '', '큰딸'] } }; assert.equal(line(h, o), '경기도의료원 수원병원, 큰딸 통화: 빈 방 있음, 방 값 요금표대로, 주차 30대쯤');
  assert(/다음으로 덜 드는 곳/.test(talk(h, { ...OPT, memo: { [h.k]: ['없음'] } }, 2, data.halls[0])), '방이 없으면 다음 곳'); assert(/남은 후보 중 덜 드는 곳[\s\S]*에 전화하기/.test(talk(h, { ...OPT, memo: { [h.k]: ['없음'] } }, 2, data.halls[0], null, 2)), '남은 후보 먼저'); for (let i = 0; i < 8; i++) assert(!/undefined|NaN/.test(talk(h, o, i, null)), '통화 화면 ' + i); }
// AI 숫자가 정부 자료와 다른 곳은 그 장례식장 화면에 바로 나와야 한다
for (const h of data.halls) assert.equal(checks(h).some(c => !c.ok), read(`h/${h.k}.html`).includes('class="alert"'), h.n + ' 다른 숫자 표시');
console.log('AI가 한 말', lines + '문장, 두 갈래 이상', twice + '문장, 갈래 빠짐 0');
// 전화 단추는 정부 자료의 번호여야 한다. 화면의 전화 링크는 모두 정부 자료에 있는 장례식장이나 화장시설 번호다
const gov = path.join(S, '../../data/funeral/funeral-list.json'), dg = s => String(s || '').replace(/\D/g, '');
if (fs.existsSync(gov)) { const id = r => crypto.createHash('sha1').update(r[2] + r[3]).digest('hex').slice(0, 8), tels = new Map(JSON.parse(fs.readFileSync(gov)).slice(1).map(r => [id(r), dg(r[4])])); let n = 0; const known = new Set([...tels.values(), ...data.fires.map(f => dg(f[3])), ...JSON.parse(fs.readFileSync(path.join(path.dirname(gov), 'rest-list.json'))).map(r => dg(String(r[5] || '').replace(/^0\d+-(?=1[5-9]\d\d-)/, '')))]);
  for (const h of data.halls) { const t = one(read(`h/${h.k}.html`), /href="tel:([^"]*)"/); assert.equal(dg(h.t), tels.get(h.k), h.n + ' 전화'); if (h.t) { assert.equal(dg(t), tels.get(h.k), h.n + ' 전화 단추'); n++; } }
  for (const f of files) for (const [, p] of read(f).matchAll(/href="tel:([^"]*)"/g)) assert(known.has(dg(p)), `${f} 정부 자료에 없는 전화 ${p}`);
  assert(!files.some(f => /228-2401/.test(read(f))) && /화장장 번호 031-228-2400/.test(read('binso.html')), '수원시연화장 번호');
  console.log('전화 단추', n + '곳 정부 자료와 같음, 다른 번호 0'); }
// 주차 숫자가 엇갈리는 곳에서는 댈 수 있다거나 모자란다고 말하지 않는다
for (const h of data.halls) if (checks(h).some(c => c.k === '주차' && !c.ok)) assert(/엇갈림/.test(parking(h, OPT)) && !/\d대 모자람|빈소 몫 약/.test(read(`h/${h.k}.html`).replace(/<blockquote>[\s\S]*?<\/blockquote>/g, "")), h.n + ' 엇갈린 주차');
// 어느 화면에서도 병원 주차를 다 댈 수 있다고 단정하지 않는다
assert(!files.some(f => /\d대 주차 가능|모두 댈 수 있/.test(read(f).replace(/<blockquote>[\s\S]*?<\/blockquote>/g, ''))), '주차 단정');
// 이상한 값: 빈소는 하루 5만~800만 원, 한 평에 2천~4만 원.
for (const h of data.halls) for (const [t, w, p] of h.r) assert(w >= 5e4 && w <= 8e6 && (!p || (w / p >= 2e3 && w / p <= 4e4)), `${h.n} 이상한 요금 ${t} ${w}`);
assert(!files.some(f => /<td>(관|수의|염습)<\/td>/.test(read(f))), '용품 최저가는 싣지 않는다');
assert(!cut(data.halls.find(h => h.n === '아주대학교병원장례식장')), '아주대학교병원의 주차·동문 혜택은 빈소 감면이 아니다');
// 앞세우는 숫자는 첫 화면과 점검 화면이 같고, 질문 화면의 이름 수를 모두 더하면 점검 화면의 이름 수다
const check = read('check.html'), head = /지역 (\d+곳 중 \d+곳)에/.exec(check)[1]; assert(!read('binso.html').includes(head), '첫 화면에는 지역 수를 앞세우지 않는다');
// 지역 화면 맨 위의 금액은 점검 화면의 지역 칸과 같다
for (const [, s, w] of check.matchAll(/<div class="gap"[^>]*><a href="([\w-]+)\.html"><b>[^<]*<\/b><span>(.*?) 덜 듦<\/span>/g)) assert(read(s + '.html').replace(/<\/?strong[^>]*>/g, '').includes(`AI가 가장 많이 말한 곳보다 ${w} 덜 드는 곳이 있습니다`), s + ' 지역 금액');
// AI 추천의 뿌리: 받은 원문에서 따로 다시 센다. sources.mjs의 함수를 빌리지 않고 주소 글자로만 본다
if (fs.existsSync(snaps)) { const res = JSON.parse(fs.readFileSync(path.join(snaps, fs.readdirSync(snaps).sort().at(-1), 'results.json'))).results, all = res.flatMap(q => q.responses);
  const [, n, m] = /AI 답 (\d+)개 중 (\d+)개가 같은 사이트 하나를/.exec(check), host = /<section id="root">[\s\S]*?\(([\w.-]+\.\w+)\)/.exec(check)[1], has = (a, h) => (a.citations || []).some(c => new RegExp('^https?://([\\w-]+\\.)*' + h.replaceAll('.', '\\.') + '(/|$)').test(c.url));
  assert.deepEqual([+n, +m], [all.length, all.filter(a => has(a, host)).length], '같은 사이트를 붙인 답의 수'); assert(read('binso.html').includes(`AI 답 ${n}개 중 ${m}개가 같은 사이트`), '첫 화면의 사실');
  assert.equal((/<div class="soil">[\s\S]*?<\/div>/.exec(check)[0].match(/class="on"/g) || []).length, +m, '지역 점의 수');
  let same = 0; const off = [], who = { anthropic: 'Claude', google: 'Gemini', openai: 'ChatGPT', 'google-ai-overview': '구글 AI 개요', 'naver-ai-mode': '네이버 AI탭', 'naver-ai-overview': '네이버 AI 브리핑' }, ai = id => who[id.split('/')[1]] || who[id.split('/')[0]];
  for (const h of data.halls.filter(h => h.d)) { const said = h.d.l.map(x => x[0]).sort().join(), on = h.d.l.filter(x => x[1]);
    assert(h.d.l.length === h.c[0] && on.length === h.d.n && on.length !== 1, h.n + ' 근거 수'); // 말한 AI 수는 표의 AI 수와 같다
    const q = res.filter(q => data.regions.some(r => 'services-care-funeral--' + r.slug === q.question.slug)).find(q => { const l = q.responses.filter(a => (a.entities || []).some(e => h.x.includes(e.name))); return l.map(a => ai(a.model_id)).sort().join() === said && on.every(([w, u]) => l.some(a => ai(a.model_id) === w && a.citations.some(c => c.url === u))) && (!h.d.n || l.filter(a => has(a, h.d.t)).length === h.d.n); });
    if (q) same++; else off.push(h.n); }
  console.log('AI 추천의 뿌리', same + '곳 원문과 같음, 다시 볼 곳', off.length, off.join(', ')); assert(off.length <= same * .03, '근거 수가 원문과 다른 곳: ' + off.join(', ')); }
// 점검 화면에서 ※로 세지 않은 지역은 그 지역 화면에서도 단정하지 않는다
for (const [, s] of read('check.html').matchAll(/<div class="part"[^>]*><a href="([\w-]+)\.html"/g)) assert(read(s + '.html').includes('요금이 있는 곳끼리만 견주면') && !/AI가 (가장 )?많이 말한 곳보다|이미 가장 적게/.test(read(s + '.html').split('<h2')[0]), s + ' ※ 지역 단정');
assert(/울산전문장례식장[^.]*평수가 없어/.test(read('ulsan.html').replace(/<[^>]+>/g, '')), '평수가 없는 곳은 평수가 없다고 적는다');
// 합계 한 줄은 모두가 공개한 항목만 더한다
{ const a = { k: 'a', z: '가', r: [['', 3e5, 50]], m: 1e5, s: 3000 }, b = { ...a, k: 'b', z: '나', s: 0 }; assert(sum([a], OPT).includes('가 110만 원.')); assert(/가 80만 원, 나 80만 원\. 안치료까지 더한 값이라 빈소 요금만 견준 차이와 다릅니다\. 음식값은 공개하지 않은/.test(sum([a, b], OPT))); assert(/합계를 내지 않았/.test(sum([{ ...a, m: 0 }, b], OPT))); }
// 빈소 말고 드는 돈: 원문을 눈으로 확인한 수원 세 곳의 값이 그대로 나오고, 전국 값이 있을 수 없는 범위로 나가지 않아야 한다
{ const { halls, typ } = JSON.parse(read('halls.json')), y = n => halls.find(h => h.n.startsWith(n))?.y; assert.deepEqual([y('아주대학교병원').d, y('경기도의료원 수원병원').m[0], y('경기도의료원 수원병원').l[0], y('수원시연화장').d, y('수원시연화장').a], [400000, 4000, 480000, 100000, [300000, 850000]]); assert(typ.m[0] > 250 && typ.d[0] > 500 && halls.every(h => !h.y?.m || (h.y.m[0] >= 1500 && h.y.m[0] <= 20000)) && halls.every(h => !h.y?.d || (h.y.d >= 80000 && h.y.d <= 1000000))); }
const nine = data.halls.flatMap(h => checks(h)).filter(c => !c.na), bad = nine.filter(c => !c.ok).length; assert(!/\d건/.test(read('binso.html').split('id="demo"')[0]) && check.includes(`숫자 ${nine.length}건 중 ${bad}건이`), '앞세우는 숫자는 하나');
assert.equal((check.match(/전화 확인 전/g) || []).length, data.halls.flatMap(h => checks(h)).filter(c => c.k === '주차' && !c.ok).length, '전화 확인 전 표시'); assert(files.every(f => read(f).includes('/issues/new')), '정정 요청 링크');
assert.equal(files.filter(f => f.startsWith('q/')).reduce((n, f) => n + +/장례식장 이름 (\d+)개를 말했/.exec(read(f))[1], 0), +/지역별로 세어 (\d+)개/.exec(check)[1], '이름 수의 합');
assert.equal((check.match(/class="(gap|same|tie)"/g) || []).length, +head.split('곳')[0], '지역 칸 수'); assert.equal(check.match(/class="gap"/g).length, +/중 (\d+)/.exec(head)[1], '노란 칸 수');
// 모실 곳: 첫 HTML에 벽이 다 들어 있고, 답의 수는 원문에서 글자로만 다시 센다. 공식 근거(주소와 날짜)가 없는 곳은 판정하지 않는다
{ const t = read('index.html'), P = JSON.parse(read('places.json')), w = P.stat; assert.equal(t.match(/<li class="(in|out|full|no|ask|pri|none)" data-k/g).length, P.ai.length, '칸 수'); assert.equal(P.ai.length, w.places);
  for (const p of P.ai) { assert(!!(p.x || p.r) === !!p.o && /\/ko-kr\/e\//.test(p.e), p.n); if (p.x || (p.r && !p.r.out)) assert(/^https:/.test(p.u) && /^\d{4}-\d\d-\d\d$/.test(p.d), p.n + ' 공식 근거 없는 판정'); }
  for (const p of P.pub) for (const f of p.f) assert(f[1] >= 3e4 && f[1] <= 5e6 && (!f[2] || f[2] > f[1]), p.n + ' 사용료 ' + f);
  const dir = path.join(S, '../../data/memorial'); if (fs.existsSync(dir)) { const l = fs.readdirSync(dir).sort().slice(-4).flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f))).results.flatMap(q => q.responses)), sky = l.filter(a => (a.entities || []).some(e => e.name === '국립하늘숲추모원')); assert.deepEqual([l.length, sky.length], [w.total, w.sky], '모실 곳 답의 수'); if (!w.skyTold) assert(!sky.some(a => a.response_text.split('\n').some(s => /하늘숲/.test(s) && /만장|마감|종료/.test(s))), '하늘숲 만장을 알린 답');
    for (const k of w.ask) { const x = fs.readdirSync(dir).sort().slice(-4).flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f))).results.filter(q => q.question.slug === k.slug).flatMap(q => q.responses)); assert.equal(x.length, k.n); for (const [n, c] of k.top) assert.equal(x.filter(a => (a.entities || []).some(e => e.name === n)).length, c, n + ' 질문 화면의 수'); } assert(!/48개|11개만/.test(t), '두 질문을 합친 수는 첫 화면에 두지 않는다');
    assert.equal((check.match(/만장이라는 말 없음<\/cite>|만장이라고 말함<\/cite>/g) || []).length, w.sky, '점검 화면의 하늘숲 답');
    // 첫 화면 맨 위의 수와 주별 장부. 근거 주소 수는 원문에서 다시 센다
    assert(t.includes(`꼽은 답 ${sky.length}개 중 만장 안내 <b>${w.skyTold}개</b>`) && !/알린 답|가장 많이 권한/.test(t), '첫 화면의 수'); assert.deepEqual([w.ledger.reduce((n, x) => n + x[1], 0), w.ledger.reduce((n, x) => n + x[2], 0)], [w.sky, w.skyTold], '장부의 합');
    if (w.cite) assert.equal(sky.flatMap(a => a.citations || []).length, w.cite.n, '근거 주소 수');
    const prev = fs.readdirSync(dir).sort().slice(0, -1).flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f))).results.flatMap(q => q.responses)).map(a => a.response_text + JSON.stringify(a.entities)).join(); for (const n of w.first) assert(!prev.includes(n), n + ' 처음 나온 곳'); }
  // 붙여 넣은 답 읽기: 이모지, 줄인 이름, 다른 곳을 두고 한 만장
  { const { judge, readAnswer } = await import('./places.mjs'), full = (s, n) => { const x = readAnswer(P, s).list.find(x => x.p.n.includes(n)); assert(x, n + ' 못 찾음: ' + s); return !!x.full; }, E = '🌲🌳👨‍👩‍👧😀'.repeat(30);
    for (const s of [E, E + '국립하늘숲추모원' + E, E + '\n1. **하늘숲추모원** ' + E + '\n2. 부산추모공원 ' + E, '', '\ud83d', '|||\n\n#']) judge(P, s, '경기|수원시', ''); assert(!full(E + '\n국립하늘숲추모원 🌲 좋습니다.\n부산추모공원 🌿은 만장입니다.' + E, '하늘숲'));
    for (const [s, n, y] of [['하늘숲추모원을 권합니다.', '하늘숲', 0], ['함백산추모공원을 권합니다.', '함백산', 0], ['수원연화장이 가깝습니다.', '수원시연화장', 0], ['국립하늘숲추모원을 권합니다.\n\n참고로 서울시립 봉안당은 만장입니다.', '하늘숲', 0], ['하늘숲추모원은 좋고 서울시립 봉안당은 만장입니다.', '하늘숲', 0], ['하늘숲추모원이 좋습니다. 다른 공설 시설은 만장된 곳이 많습니다.', '하늘숲', 0], ['국립하늘숲추모원은 만장 여부를 확인하세요.', '하늘숲', 0], ['하늘숲추모원은 2023년에 만장되었습니다.', '하늘숲', 1], ['### 국립하늘숲추모원\n\n- 경기 양평\n- 현재 만장', '하늘숲', 1], ['| 국립하늘숲추모원 | 양평 | 만장 |', '하늘숲', 1], ['이미 만장된 **국립하늘숲추모원** 대신 다른 곳을 보세요.', '하늘숲', 1], ['국립하늘숲추모원은 양평에 있습니다. 이곳은 신규 안치가 어렵습니다.', '하늘숲', 1]]) assert.equal(full(s, n), !!y, '붙여 넣기: ' + s); }
  for (const p of P.ai) { const h = read(`p/${p.k}.html`); assert(h.includes(`<h1>${p.n.replaceAll('&', '&amp;')}</h1>`) && p.cq[0] + p.cq[1] === p.c && p.cq.every((n, i) => !n || h.includes(`${i ? '봉안당' : '수목장'} 질문 답 ${w.ask[i].n}개 중 ${n}개`)) && h.includes(p.e.replaceAll('&', '&amp;')) && (!p.x || p.chg || h.includes('새로 모실 자리 없음')), p.n + ' 장소 쪽'); } assert.equal(files.filter(f => f.startsWith('p/')).length, P.ai.length, '장소 쪽 수');
  console.log('모실 곳', P.ai.length + '칸, 공설', w.pub + '곳 중 공식 확인', w.checked + '곳, 그 밖의 공설', P.pub.length + '곳. 답', w.total + '개 중', w.limited + '개에 만장이나 관내 전용,', w.told + '개가 알림'); }
// 화장시설 요금: 관내가 관외보다 비싸지 않다
assert(data.fires.length > 40 && data.fires.every(f => !f[4] || !f[5] || f[4] <= f[5]), '화장시설');
assert.deepEqual(['수원시연화장 승화원', '서울시립승화원', '부산영락공원'].map(n => data.fires.find(f => f[2] === n).slice(4)), [[150000, 1000000], [120000, 1000000], [120000, 480000]], '화장 요금 예문');
const busan = read('busan.html'); assert.equal(busan.match(/<li data-gu/g)?.length, +one(busan, /(\d+)곳/), '부산 목록 수');
if (fs.existsSync(path.join(S, '../../.env'))) { const keys = [...fs.readFileSync(path.join(S, '../../.env'), 'utf8').matchAll(/=\s*"?([^\s"]{12,})/g)].map(m => m[1]); for (const f of all.filter(f => /\.(html|js|mjs|json|css|txt|xml)$/.test(f))) assert(!keys.some(k => read(f).includes(k)), f + ' 키 노출'); }
console.log('통과', files.length + '쪽', kinds, 'sitemap', map.length, '서로 다른 공유 그림', looks.size + '장');
