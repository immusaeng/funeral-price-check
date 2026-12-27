// 장례식장별 비교 공유 그림(1200x630). Chrome이 있으면 만들고, 없으면 false (공용 og.png를 쓴다)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const won = n => (Math.round(n / 1000) / 10).toLocaleString('ko-KR') + '만 원';
// 사이트와 같은 글꼴, 새벽 조등 그림. 빈 문서에서 그리므로 그림 안에 담아 넘긴다
const data = (f, type) => `url(data:${type};base64,${fs.readFileSync(new URL('look/' + f, import.meta.url)).toString('base64')})`;
const FACES = fs.readFileSync(new URL('style.css', import.meta.url), 'utf8').match(/^@font-face.*$/gm).join('').replace(/url\(look\/(.*?)\)/g, (_, f) => data(f, 'font/woff2'));
const CSS = `<style>${FACES}
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;padding:52px 60px;background:#fff;color:#1a1613;font-family:Pretendard,'Noto Sans CJK KR','Malgun Gothic',sans-serif;word-break:keep-all}
body:after{content:"";position:absolute;right:56px;top:0;width:128px;height:222px;background:${data('lamp.webp', 'image/webp')} 50% 100%/contain no-repeat}
h1,b,i{font-family:Hahmlet,'Noto Serif CJK KR',Batang,serif;font-weight:600;font-style:normal;letter-spacing:-.05em}h1{margin:0 170px 0 0;font-size:56px;line-height:1.25}h2{margin:0;font-size:32px;font-weight:700}p{margin:0}b,i{display:block;white-space:nowrap;line-height:1.15}
footer{position:absolute;left:60px;bottom:34px;font-size:20px;color:#5f5d5a}
.big b{font-size:176px;margin-top:62px}.big p{font-size:38px;font-weight:700;margin-top:10px}
.row{display:grid;grid-template-columns:440px 400px 1fr;gap:0 16px;align-items:baseline;margin-top:10px}.row:first-of-type{margin-top:44px}.row h2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row b{font-size:84px}.row span{font-size:25px;color:#5f5d5a;white-space:nowrap}.c0 h2{color:#2a6f52}.c1 h2{color:#8a5a0e}.c2 h2{color:#1f4e7a}
.one{display:flex;flex-wrap:wrap;gap:20px 40px;align-items:baseline;margin-top:34px}.one div{flex:0 0 100%;height:220px;display:flex;align-items:flex-end}.one svg{width:600px;max-height:100%}.one b{font-size:112px}.one span{font-size:38px;font-weight:700}
.lines{margin-top:40px}.lines p{display:grid;grid-template-columns:auto 1fr;gap:28px;align-items:baseline;font-size:30px;margin-top:12px}.lines b{font-size:62px;min-width:300px}.lines.many b{font-size:42px}
.vs{margin-top:30px}.vs p{font-size:28px;color:#5f5d5a;margin-top:22px}.vs i{font-size:92px;color:#8a5a0e}.vs p+i+p+i{color:#2a6f52}
.home{color:#fff;background:#141c23 ${data('dawn.webp', 'image/webp')} 50% 34%/cover}.home:after{content:none}.home h1{font-size:44px;margin-top:70px}.home b{font-size:112px;margin-top:20px}.home p{font-size:34px;font-weight:600;margin-top:20px}.home footer{color:#e6e2dc}
.won rect{fill:#2a6f52}</style>`;
const html = c => { const hs = c.halls || [], price = h => h.cost ? won(h.cost) : '요금 미공개', park = h => h.park == null ? '' : '빈소당 주차 약 ' + h.park + '대';
  return `<!doctype html><meta charset="utf-8">${CSS}<body class="${c.id === 'index' ? 'home' : ''}"><h1${c.title.length > 20 ? ' style="font-size:46px"' : ''}>${esc(c.title)}</h1>`
  + (c.vs ? `<div class="vs"><h2>${esc(c.name ? c.vs.n + ', 어느 쪽이 맞을까요' : 'AI와 정부 자료의 ' + c.vs.n.split(' ').at(-1) + '가 다릅니다')}</h2>${[c.vs.a, c.vs.b].map(([who, said]) => `<p>${esc(who)}</p><i${said.length > 14 ? ' style="font-size:58px"' : ''}>${esc(said)}</i>`).join('')}</div>` : '')
  + (c.big ? `<div class="big"><b>${esc(c.big)}</b><p>${esc(c.sub)}</p></div>` : '')
  + (c.lines ? `<div class="lines${c.lines.length > 3 ? ' many' : ''}">${c.lines.map(([a, b]) => `<p><b>${esc(a)}</b><span>${esc(b)}</span></p>`).join('')}</div>` : '')
  + (hs.length === 1 ? hs.map(h => `<div class="one"><div>${h.cost ? h.blocks : ''}</div><b${h.cost ? '' : ' style="font-size:72px"'}>${price(h)}</b><span>${park(h)}</span></div>`).join('') : hs.map((h, i) => `<section class="row c${i}"><h2>${esc(h.n)}</h2><b${h.cost ? '' : ' style="font-size:52px"'}>${price(h)}</b><span>${park(h)}</span></section>`).join(''))
  + `<footer>${c.id === 'check' ? '50평쯤 방 이틀 치 빈소 요금 기준. ' : c.id === 'index' || c.lines || c.vs ? '' : hs.length === 1 ? '삼일장 빈소 임대료(이틀 치, 50평쯤), 한 칸 10만 원. 주차는 대수 ÷ 빈소 수. ' : '삼일장 빈소 임대료(이틀 치, 50평쯤). 주차는 대수 ÷ 빈소 수. '}출처: GenRank.com, 보건복지부 2026-11-17</footer>`; };

// 바뀐 파일만 쓴다. 다른 프로그램이 파일을 잠깐 잡고 있으면 기다렸다 다시 쓴다
export function put(file, data) {
  const buf = Buffer.from(data);
  for (let i = 0; ; i++) try { if (!fs.existsSync(file) || !fs.readFileSync(file).equals(buf)) fs.writeFileSync(file, buf); return; }
  catch (e) { if (i > 40) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); }
}

export async function makeCards(cards, dir) {
  if (!CHROME) { console.error('Chrome이 없어 공유 그림을 만들지 않습니다'); return false; }
  fs.mkdirSync(dir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cards-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--hide-scrollbars', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
  try {
    let port; for (let i = 0; !port && i < 200; i++) { await sleep(100); try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
    const ws = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let seq = 0; const wait = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id); };
    const send = (method, params = {}) => new Promise((ok, no) => { const id = ++seq; wait.set(id, m => m.error ? no(new Error(m.error.message)) : ok(m.result)); ws.send(JSON.stringify({ id, method, params })); });
    await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
    const frameId = (await send('Page.getFrameTree')).frameTree.frame.id;
    for (const c of cards) {
      await send('Page.setDocumentContent', { frameId, html: html(c) });
      await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => r())))', awaitPromise: true });
      const jpg = Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64');
      const file = path.join(dir, c.id + '.jpg');
      put(file, jpg);
    }
    ws.close();
    return true;
  } catch (e) { console.error('공유 그림을 만들지 못했습니다:', e.message); return false; }
  finally { chrome.kill(); }
}
