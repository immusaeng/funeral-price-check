// GenRank 장례식장 답변 누적: node collect.mjs   (주 1회, 새 주간이 공개된 뒤 실행)
//   data/snapshots/<주>/results.json  그 주의 답변 전체(덮어쓰지 않고 주마다 쌓임)
//   data/history/<slug>.json          주간 언급 기록(기존 것에 합침)
//   data/memorial/<주>.json           수목장과 봉안당을 물은 두 질문의 답. 최근 네 주를 채워 둔다
import fs from 'node:fs';
process.chdir(import.meta.dirname);
if (fs.existsSync('.env')) process.loadEnvFile('.env'); // CI에서는 환경변수로 받는다
if (!process.env.GENRANK_API_KEY) throw new Error('.env 에 GENRANK_API_KEY 를 넣어 주세요');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(path) {
  for (let i = 0; ; i++) {
    const r = await fetch('https://www.genrank.com/api/v2' + path, { headers: { Authorization: 'Bearer ' + process.env.GENRANK_API_KEY } });
    await sleep(2200); // 분당 30회 제한
    if (r.ok) return r.json();
    const body = await r.text();
    if (i < 2 && r.status === 429 && !body.includes('QUOTA')) { await sleep(60000); continue; }
    throw new Error(`${r.status} ${path} ${body.slice(0, 200)}`);
  }
}
const write = (f, o) => { fs.mkdirSync(f.replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); };

// 요청은 하루 100회까지(0시 KST에 풀림)이고 새 주에는 한 번에 거의 다 쓴다. 오늘 끝까지 받은 자료가 있으면 다시 받지 않는다
const kst = t => new Date(t).toLocaleDateString('sv', { timeZone: 'Asia/Seoul' }), got = fs.existsSync('data/updated.json') && JSON.parse(fs.readFileSync('data/updated.json')).at;
if (got && kst(got) === kst(Date.now()) && ['memorial', 'notice.json', 'cites.json'].every(f => fs.existsSync('data/' + f))) { console.log('오늘 이미 받은 자료를 씁니다', got); process.exit(); }

const regions = await get('/regions?language=ko');
write('data/regions.json', regions);
const slugs = regions.regions.filter(r => r.leaves.some(l => l.key === 'services-care-funeral' && l.published)).map(r => r.slug);

const results = [];
for (let i = 0; i < slugs.length; i += 50)
  results.push(...(await get('/questions/results?language=ko&slugs=' + slugs.slice(i, i + 50).map(s => 'services-care-funeral--' + s))).results);
const week = results.map(r => r.week_start).sort().at(-1);
const snap = `data/snapshots/${week}/results.json`;
// 새 측정 주가 아니면 추이 기록은 다시 받지 않는다
const known = fs.existsSync(snap) && slugs.every(s => fs.existsSync(`data/history/${s}.json`));

let points = 0;
for (const s of known ? [] : slugs) {
  const h = await get(`/questions/services-care-funeral--${s}/history?language=ko&weeks=104`);
  const f = `data/history/${s}.json`;
  const old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : { entities: [], points: [] };
  const merge = (a, b, key) => [...new Map([...a, ...b].map(x => [key(x), x])).values()];
  const out = { entities: merge(old.entities, h.entities, e => e.id), points: merge(old.points, h.points, p => p.week_start + p.entity_id + p.model_id) };
  points += out.points.length;
  write(f, out);
}
// 모실 곳(수목장, 봉안당) 질문. 빠진 주만 받는다
for (let i = 0; i < 10; i++) { // 열 주: '처음 꼽힌 곳'을 가리려고 네 주보다 길게 둔다
  const w = new Date(Date.parse(week) - i * 7 * 864e5).toISOString().slice(0, 10), f = `data/memorial/${w}.json`;
  if (fs.existsSync(f)) continue;
  const got = [];
  for (const s of ['care-funeral-best-eco-burial-2', 'care-funeral-best-general-2']) got.push(await get(`/questions/${s}/results?language=ko&week=${w}`));
  if (got.every(q => q.week_start === w && q.responses?.length)) write(f, { results: got });
}
// 만장이라고 적은 공식 공지가 그대로인지 다시 연다. 열리지 않으면 지난 결과를 둔다
const notice = fs.existsSync('data/notice.json') ? JSON.parse(fs.readFileSync('data/notice.json')) : {};
for (const [n, u, re] of [['국립하늘숲추모원', 'https://sky.fowi.or.kr/nb/userboard/boardlist.do?bbsId=BBSMSTR_000000000041', /신규 안치\(계약\) 마감/], ['용미리 1묘지 수목장', 'https://www.sisul.or.kr/open_content/memorial/use/nature.jsp', /수목장\s*:\s*만장/], ['서울시립승화원 추모의집', 'https://www.sisul.or.kr/open_content/memorial/use/cinerary.jsp', /신규 봉안이 불가능/], ['용미리 추모의집', 'https://www.sisul.or.kr/open_content/memorial/use/cinerary.jsp', /신규 봉안이 불가능/]])
  try { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }), t = (await r.text()).replace(/<[^>]*>/g, ' '); if (r.ok && t.length > 2000 && /추모|안치|봉안/.test(t)) notice[n] = re.test(t); } catch {}
write('data/notice.json', notice);
// 국립하늘숲추모원이 나온 답들이 붙인 근거 주소를 한 번씩 열어, 그곳을 소개하는지와 만장이라고 적었는지 본다. GenRank.com은 스크립트를 막아 열지 않는다
const cites = fs.existsSync('data/cites.json') ? JSON.parse(fs.readFileSync('data/cites.json')) : {}, NAME = '국립하늘숲추모원';
const urls = new Set(fs.readdirSync('data/memorial').sort().slice(-4).flatMap(f => JSON.parse(fs.readFileSync('data/memorial/' + f)).results.flatMap(q => q.responses)).filter(a => (a.entities || []).some(e => e.name === NAME)).flatMap(a => (a.citations || []).map(c => c.url)));
for (const u of urls) if (!cites[u]?.ok) {
  const m = /^https?:\/\/blog\.naver\.com\/(\w+)\/(\d+)/.exec(u); let t = '';
  if (!/genrank\.com/.test(u)) try { const r = await fetch(m ? `https://m.blog.naver.com/${m[1]}/${m[2]}` : u, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0' } }); if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); t = b.toString(); if (/charset=["']?(euc-kr|ks_c)/i.test(t.slice(0, 3000))) t = new TextDecoder('euc-kr').decode(b); t = /youtube\.com/.test(u) ? (/<title>(.*?)<\/title>/.exec(t)?.[1] || '') + ' ' + (/"shortDescription":"(.*?)","/.exec(t)?.[1] || '') : t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '); } } catch {}
  cites[u] = { ok: t.length > 150, sky: /하늘숲/.test(t), full: /하늘숲/.test(t) && /(하늘숲|하늘추모원)[^.]{0,60}만장/.test(t) };
}
write('data/cites.json', cites);
// 추이까지 다 받은 뒤에 저장한다. 중간에 실패하면 다음 실행이 다시 받는다
write(snap, { results });
write('data/updated.json', { at: new Date().toISOString(), week }); // 화면의 '마지막 갱신'
console.log('지역', slugs.length, '질문', results.length, '최신 주', week, '기록', points);
