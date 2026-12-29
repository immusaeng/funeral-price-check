// 휴대폰 크기 화면 세 개로 눌러 보는 시험: node web/flow.mjs [그림을 둘 폴더]
// 첫째 화면(390x844)에서 지역 찾기 → 전화 → 답 적기 → 방 없으면 다음 곳 → 보내기, 둘째 화면(360x740, 다른 브라우저)에서 받은 주소를 연다
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const ROOT = path.join(import.meta.dirname, 'site'), OUT = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json' };
const srv = http.createServer((q, r) => { try { const p = q.url.split('?')[0]; const b = fs.readFileSync(path.join(ROOT, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TYPE[p === '/' ? 'html' : p.split('.').pop()] || 'image/jpeg' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + srv.address().port;
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
async function phone(width, height) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-')), app = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--lang=ko-KR', 'about:blank'], { stdio: 'ignore' });
  let port; for (let i = 0; !port && i < 100; i++) { await sleep(100); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let seq = 0; const wait = new Map(), errors = []; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); wait.get(m.id)?.(m); wait.delete(m.id); };
  const send = (method, params = {}) => new Promise((ok, no) => { const id = ++seq; wait.set(id, m => m.error ? no(new Error(m.error.message)) : ok(m.result)); ws.send(JSON.stringify({ id, method, params })); });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  return { js, errors, send, open: async u => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: u }); await sleep(1500); for (let i = 0; i < 50 && await js(`document.body.classList.contains('wait')`); i++) await sleep(200); },
    // 손가락으로 누르듯 화면 좌표를 누른다. 가려져 있거나 44px보다 작으면 실패
    tap: async (sel, text) => { const p = await js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.offsetParent !== null && e.textContent.includes(${JSON.stringify(text || '')})); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, h: r.height, hit: e.contains(document.elementFromPoint(x, y)) }; })()`);
      assert(p, `누를 것이 없음 ${sel} ${text || ''}`); assert(p.hit && p.h >= 43.5, `누를 수 없음 ${sel} ${text || ''} ${JSON.stringify(p)}`);
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500); },
    fits: async at => assert(await js('document.documentElement.scrollWidth <= innerWidth && (!document.querySelector("#talk[open]") || document.querySelector("#talk").scrollWidth <= document.querySelector("#talk").clientWidth)'), '옆으로 넘침 ' + at),
    shot: async f => { if (OUT) fs.writeFileSync(path.join(OUT, f), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); },
    close: () => { ws.close(); app.kill(); } };
}
const a = await phone(390, 844), b = await phone(360, 740), c = await phone(360, 740), text = (p, s) => p.js(`document.querySelector(${JSON.stringify(s)})?.innerText || ''`);
try {
  // 자료를 못 받거나 찾는 이름이 없으면 화면에서 알린다
  await a.send('Network.enable'); await a.send('Network.setBlockedURLs', { urls: ['*halls.json*'] }); await a.open(SITE + '/'); assert.match(await text(a, '#fail'), /불러오지 못했습니다[\s\S]*다시 불러오기/); await a.fits('오류'); await a.shot('a0.png'); await a.send('Network.setBlockedURLs', { urls: [] });
  await a.open(SITE + '/'); await a.shot('a1.png'); await a.fits('첫 화면'); assert.match(await text(a, '.home .by'), /^출처: GenRank\.com$/); assert.match(await text(a, '.home .fact'), /AI 답 \d+개 중 \d+개가 같은 사이트 하나를 근거로/); assert(await a.js(`document.querySelector('#q').getBoundingClientRect().bottom < innerHeight && document.querySelector('.quick').getBoundingClientRect().bottom < innerHeight`), '지역 칸과 바로 보기가 첫 화면 안'); await a.open(SITE + '/check.html'); await a.fits('점검'); await a.js('document.querySelector("#root").scrollIntoView()'); await a.shot('r2.png'); await a.open(SITE + '/q/jeju.html'); await a.fits('질문'); await a.shot('r3.png'); await a.open(SITE + '/');
  await a.js(`(() => { const q = document.querySelector('#q'); q.value = '없는이름'; q.dispatchEvent(new Event('input')); })()`); await sleep(500); assert.match(await text(a, '#hits'), /없습니다/); await a.fits('빈 결과'); await a.shot('a01.png'); await a.tap('#hits button', '모두 보기'); assert(await a.js(`document.querySelector('main>.all').open`));
  // 바로 보기: 한 번 누르면 그 자리에서 세 곳이 펼쳐진다
  await a.open(SITE + '/'); await a.tap('.quick a', '부산'); assert.match(await text(a, '#where'), /^부산/); assert.equal(await a.js(`document.querySelectorAll('.top tbody tr').length`), 3); await a.fits('바로 보기'); await sleep(900); await a.shot('a02.png'); await a.js('localStorage.clear()'); await a.open(SITE + '/');
  await a.js(`(() => { const q = document.querySelector('#q'); q.value = '수원'; q.dispatchEvent(new Event('input')); })()`); await sleep(500);
  await a.tap('#hits button', '수원'); assert.equal(await a.js(`document.querySelectorAll('.top tbody tr').length`), 3); assert.equal(await a.js(`document.querySelectorAll('.fold[open]').length`), 1); await a.fits('세 곳'); await a.js('scrollTo(0, document.querySelector(".top").offsetTop - 12)'); await a.shot('a2.png');
  // 한 묶음을 열면 다른 묶음은 닫히고, 방금 연 제목이 화면 안에 있어야 한다
  for (const f of ['root', 'cost', 'more', 'cars', 'after', 'words', 'call']) { await a.tap(`#f-${f}>summary`); assert.deepEqual(await a.js(`[[...document.querySelectorAll('.fold[open]')].map(d => d.id).join(), document.querySelector('#f-${f}').getBoundingClientRect().top >= -1 || document.querySelector('#f-${f}').getBoundingClientRect().top]`), ['f-' + f, true]); await a.fits('묶음 ' + f); if (f === 'root') { assert.match(await text(a, '#f-root'), /수원시연화장[\s\S]*말한 AI \d개 중 \d개가 같은 사이트/); await sleep(900); await a.js('document.querySelector("#f-root").scrollIntoView()'); await a.shot('r1.png'); } if (f === 'cost') { await a.tap('[data-set=room]', '30평쯤'); assert(await a.js(`document.querySelector('#f-cost').open`), '방 크기를 바꿔도 묶음은 열려 있다'); await a.tap('[data-set=room]', '50평쯤'); } }
  // 빈소 말고 드는 돈: 조문객 수를 바꾸면 한 끼 값이 바뀌고, 요금표에 없는 값은 전화로 듣고 적어 가족에게 보낸다
  await a.tap('#f-more>summary'); await a.js('document.querySelector("#f-more").scrollIntoView()'); await a.shot('a8.png'); const meal = () => a.js(`[...document.querySelectorAll('#f-more section:first-of-type .cost1 strong')].map(x => x.innerText).join()`); assert.equal(await meal(), '40만 원'); await a.tap('[data-set=eat]', '200명'); assert.equal(await meal(), '80만 원'); assert(await a.js('new URLSearchParams(location.search).get("e") === "200"')); await a.tap('[data-set=eat]', '100명');
  assert.match(await text(a, '#f-more'), /염습·입관 \(장례지도사가 하는 일\)[\s\S]*아주대학교병원\s*40만 원[\s\S]*수원병원\s*30만 원[\s\S]*수원시연화장\s*10만 원/); await a.js(`(() => { const i = [...document.querySelectorAll('#f-more input[data-n="6"]')].at(-1); i.value = '7천 원'; i.dispatchEvent(new Event('input', { bubbles: true })); i.scrollIntoView({ block: 'center' }); })()`); await a.shot('a9.png'); await a.js('scrollBy(0, 640)'); await a.shot('a10.png'); await a.js('scrollBy(0, 640)'); await a.shot('a11.png'); await a.fits('빈소 말고 드는 돈'); await a.tap('#f-call>summary');
  // 전화 링크는 걸리지 않게 막고, 걸리는 번호와 이어 열리는 화면만 본다
  await a.js(`window.dialed = []; document.addEventListener('click', e => { const t = e.target.closest('a[href^="tel:"]'); if (t) { e.preventDefault(); dialed.push(t.getAttribute('href')); } })`);
  await a.tap('.memo[open] button[data-call]'); await a.fits('전화'); await a.shot('a3.png'); await a.tap('#talk .call'); assert.deepEqual(await a.js('dialed'), ['tel:0312196654']);
  assert.match(await text(a, '#talk h2'), /오늘 빈 방이 있나요/); await a.fits('질문'); await a.shot('a4.png'); await a.tap('#talk .big', '없음');
  assert.match(await text(a, '#talk'), /남은 후보 중 덜 드는 곳[\s\S]*100만 원[\s\S]*수원시연화장에 전화하기/); await a.fits('다음 곳'); await a.shot('a5.png'); await a.tap('#talk [data-swap]'); assert.match(await text(a, '#talk header'), /수원시연화장/);
  await a.tap('#talk .big', '이미 통화 중'); await a.tap('#talk .big', '있음'); await a.tap('#talk .big', '요금표대로'); assert.match(await text(a, '#talk h2'), /누가/); await a.tap('#talk .else'); for (let i = 3; i <= 5; i++) { assert.match(await text(a, '#talk .step'), new RegExp('^더 묻기 ' + (i - 2))); await a.fits('질문 ' + i); if (await a.js(`!!document.querySelector('#talk .big')`)) await a.tap('#talk .big'); else await a.tap('#talk footer button', '건너뛰기'); }
  await a.fits('통화한 사람'); await a.tap('#talk .big', '큰딸'); const line = await text(a, '#talk .line1'); assert.match(line, /^수원시연화장, 큰딸 통화: 빈 방 있음/); await a.fits('보내기'); await a.shot('a6.png');
  await a.js(`navigator.share = async d => { window.sent = d; }`); await a.tap('#talk .big', '여기로 정하기'); await a.tap('#talk .big', '가족에게 보내기'); const sent = await a.js('window.sent'); assert.equal(sent.text, line);
  assert(new URL(sent.url).hash.includes('m=') && !new URL(sent.url).search.includes('큰딸'), '답은 # 뒤에만'); await a.tap('#talk header button'); assert.equal(await a.js(`document.querySelector('.memo[open] input[data-n="5"]').value`), '큰딸');
  await b.open(sent.url); const got = await text(b, '.sent'); assert.match(got, /수원시연화장\s*정한 곳[\s\S]*전화한 사람 큰딸[\s\S]*빈 방 있음/); assert.match(got, /빈 방 없음\s*아주대학교병원/); assert.match(got, /한 끼 7천 원/); await b.fits('받은 화면'); await b.js('scrollTo(0, document.querySelector(".sent").offsetTop - 12)'); await b.shot('b1.png');
  // 받은 가족도 이어서 적고 되돌려 보낼 수 있다
  assert.match(got, /이어서 전화하고 적어 주세요/); await b.js(`document.querySelector('.memo[open]') || document.querySelector('.memo>summary').click()`); assert.match(await text(b, '.memo[open]'), /경기도의료원 수원병원/); await b.tap('.memo[open] button[data-call]'); await b.tap('#talk .big', '이미 통화 중'); await b.tap('#talk .big', '있음'); await b.tap('#talk header button'); assert.match(await text(b, '.sent .view'), /경기도의료원 수원병원[\s\S]*빈 방 있음/);   // 방이 없으면 비교에 남은 후보부터, 남은 곳이 없을 때만 비교 밖의 다음 곳
  await b.open(SITE + '/gg-suwon.html'); const names = () => b.js(`[...document.querySelectorAll('.top tbody td:first-child a')].map(a => a.innerText).join()`), full = () => b.tap('.memo[open] [data-full]');
  await full(); assert.equal(await names(), '경기도의료원 수원병원,수원시연화장'); assert.match(await text(b, '.gone'), /남은 후보 수원시연화장에 전화/); await full(); assert.equal(await names(), '경기도의료원 수원병원'); await full(); assert.equal(await names(), '동수원장례식장'); assert.match(await text(b, '.gone'), /다음으로 덜 드는 동수원장례식장/); await b.tap('[data-back]'); assert.equal((await names()).split(',').length, 2);
  // 저장해 두고 다시 열면 이번 주 변화가 한 줄로 나온다
  await a.tap('#keep'); await a.open(SITE + '/'); assert.match(await text(a, '#kept-list .news'), /^이번 주\(\d+\.\d+ 측정\) .+(새로|빠|그대로|없음)/); assert.match(await text(a, '#last .news'), /^이번 주/); await a.fits('저장한 곳'); await a.js('scrollTo(0, document.querySelector(".kept").offsetTop - 12)'); await a.shot('a7.png');
  // 나눠 걸기: 첫째가 세 곳을 셋에게 나눠 보내면, 받은 사람은 맨 위에서 자기가 걸 곳부터 본다
  const stub = p => p.js(`navigator.share = async d => { window.sent = d; }; document.addEventListener('click', e => { if (e.target.closest('a[href^="tel:"]')) e.preventDefault(); })`);
  await a.open(SITE + '/'); await stub(a); await a.js(`(() => { const q = document.querySelector('#q'); q.value = '수원'; q.dispatchEvent(new Event('input')); })()`); await sleep(500); await a.tap('#hits button', '수원'); await a.tap('#deal'); await a.fits('나눠 걸기'); await a.shot('s1.png'); for (const n of ['큰딸', '큰아들', '막내']) await a.tap('#talk .big', n);
  assert.match(await text(a, '#talk .crew'), /큰딸\s*아주대학교병원[\s\S]*큰아들\s*경기도의료원 수원병원[\s\S]*막내\s*수원시연화장/); await a.fits('나눈 것'); await a.shot('s2.png'); await a.tap('#talk [data-go=send]');
  const out = await a.js('window.sent'); assert.match(out.text, /큰아들: 경기도의료원 수원병원 031-888-0114/); assert(!new URL(out.url).search.includes('%'), '이름은 # 뒤에만'); await a.tap('#talk header button'); assert.match(await text(a, '#memo-' + await a.js('document.querySelector(".memo").id.slice(5)')), /큰딸 님이 걸 곳/);
  const top = (p, sel) => p.js(`document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().bottom <= innerHeight && scrollY === 0`), next = {};
  for (const [p, me, first, n] of [[b, '큰아들', '경기도의료원 수원병원', 'b'], [c, '막내', '수원시연화장', 'c']]) {
    await p.open(out.url); await stub(p); assert.match(await text(p, '.duty'), /^당신이 걸 곳/); assert(await top(p, '.duty h2'), '맨 위에 보인다'); await p.fits('누구'); await p.shot(n + '2.png');
    await p.tap('.duty [data-me]', me); assert.match(await text(p, '.duty'), new RegExp(`^${me} 님\\s*당신이 걸 곳\\s*${first}`)); assert(await top(p, '.duty .call'), '전화 단추가 첫 화면 안'); await p.fits('당신이 걸 곳'); await p.shot(n + '3.png');
    // 방이 없으면 다른 가족이 권해 받는 곳과 겹치지 않는 곳
    await p.tap('.duty .call'); await p.tap('#talk .big', '없음'); assert.match(await text(p, '#talk'), /다른 가족과 겹치지 않는 다음 곳/); await p.shot(n + '4.png'); next[n] = (await text(p, '#talk [data-swap]')).replace('에 전화하기', ''); await p.tap('#talk [data-swap]'); assert.equal(await text(p, '#talk header b'), next[n]);
    await p.tap('#talk .big', '이미 통화 중'); await p.tap('#talk .big', '있음'); await (await p.js(`!!document.querySelector('#talk .big')`) ? p.tap('#talk .big') : p.tap('#talk footer button', '건너뛰기')); assert.match(await text(p, '#talk .line1'), new RegExp(`^${next[n]}, ${me} 통화: 빈 방 있음`)); await p.tap('#talk header button');
    assert.match(await text(p, '.duty'), /^당신 몫은 끝났습니다/); await p.js('scrollTo(0, 0)'); await p.shot(n + '5.png'); await p.tap('.duty [data-tell]'); assert.match((await p.js('window.sent')).text, new RegExp(first + ': 빈 방 없음'));
  }
  assert.notEqual(next.b, next.c, '두 사람에게 같은 다음 곳을 권하지 않는다');
  // 첫째 휴대폰에서 두 사람의 답을 차례로 열면 제 답과 합쳐진다
  await a.tap('.memo button[data-call]'); await a.tap('#talk .big', '이미 통화 중'); await a.tap('#talk .big', '있음'); await a.tap('#talk header button');
  for (const p of [b, c]) await a.open((await p.js('window.sent')).url);
  const all = await text(a, '.duty'); assert.match(all, /^모두 통화했습니다/); for (const x of [next.b, next.c, '아주대학교병원', '합쳤습니다']) assert(all.includes(x), x); await a.fits('모두 통화'); await a.shot('s3.png');
  await a.tap('.duty [data-pick]'); assert.match(await text(a, '.duty'), new RegExp('^정한 곳\\s*' + await a.js('document.querySelector(".duty strong").innerText'))); await a.shot('s4.png'); await stub(a); await a.tap('.duty [data-tell]'); assert.match((await a.js('window.sent')).text, /^장례식장을 정했어요: .+\n.+\n0\d+-/);
  assert.deepEqual([...a.errors, ...b.errors, ...c.errors], []);
  console.log('휴대폰 크기 세 화면 시험 통과. 보낸 한 줄:', line);
} finally { a.close(); b.close(); c.close(); srv.close(); }
