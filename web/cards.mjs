// 장례식장별 비교 공유 그림(1200x630). Chrome이 있으면 만들고, 없으면 false (공용 og.png를 쓴다)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const won = n => (Math.round(n / 1000) / 10).toLocaleString('ko-KR') + '만 원';
const html = (c, symbol) => { const hs = c.halls || [], one = hs.length === 1; return `<!doctype html><meta charset="utf-8"><style>body{margin:0;width:1200px;height:630px;overflow:hidden;background:#f4f6f5;color:#17231f;font-family:Pretendard,'Noto Sans CJK KR','Noto Sans KR','Malgun Gothic',sans-serif;word-break:keep-all}
h1{margin:0;background:#17493b;color:#fff;padding:34px 56px 30px;font-size:${c.title.length > 20 ? 48 : 62}px;line-height:1.15;letter-spacing:-.02em}
p{margin:0;display:grid;grid-template-columns:${(c.lines || []).length > 3 ? '360px' : '460px'} 1fr;align-items:baseline;font-size:30px}p b{font-size:${(c.lines || []).length > 3 ? 38 : 60}px!important;color:#17604f}main{display:grid;grid-template-columns:repeat(${hs.length || 1},1fr);gap:${c.lines ? (c.lines.length > 3 ? 14 : 20) : 44}px;padding:${c.lines ? 44 : 28}px 56px}section{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:end;position:relative}h2{grid-column:1/-1;margin:0;font-size:26px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
div{height:${one ? 290 : 270}px;display:flex;align-items:flex-end}svg{width:100%;max-height:100%}b{font-size:${one ? 60 : 32}px;letter-spacing:-.03em;white-space:nowrap}
.won rect{fill:#17604f}.lot .ground{fill:#454d50}.lot path{stroke:#fff;stroke-width:.5;fill:none}.lot use{fill:#fff}.lot .out{fill:#aab4b1}#car path{fill:#454d50!important;stroke:none!important}footer{position:absolute;left:56px;bottom:18px;font-size:20px;color:#55676f}</style>${symbol}
${c.vs ? `<style>h1{padding:26px 56px}i{display:block;font-style:normal;font-weight:800;white-space:nowrap}.v{height:auto;display:block;padding:20px 24px;color:#fff;background:#17604f;box-sizing:border-box}.v.w{background:#f0b429;color:#1d1700}.v i{font-size:62px;line-height:1.1;letter-spacing:-.03em}.v span{font-size:28px}main.vs{display:block;padding:24px 56px}main.vs h2{font-size:38px;margin-bottom:16px}.v+.v{margin-top:14px}</style>` : ''}<h1>${esc(c.title)}</h1>${c.vs ? `<main class="vs"><h2>${esc(c.name ? c.vs.n + ', 어느 쪽이 맞을까요' : 'AI와 정부 자료의 ' + c.vs.n.split(' ').at(-1) + '가 다릅니다')}</h2>${[c.vs.a, c.vs.b].map(([who, said, n], i) => `<div class="v ${i ? '' : 'w'}" style="width:${Math.round(Math.max(.4, n / Math.max(c.vs.a[2], c.vs.b[2])) * 100)}%"><span>${esc(who)}</span><i style="font-size:${said.length > 14 ? 38 : 62}px">${esc(said)}</i></div>`).join('')}</main>` : ''}${c.big ? `<b style="display:block;padding:70px 56px 0;font-size:170px;line-height:1.1;color:#17604f">${esc(c.big)}</b><p style="display:block;padding:14px 56px 0;font-size:38px;font-weight:700">${esc(c.sub)}</p>` : ''}<main>${(c.lines || []).map(([a, b]) => `<p><b>${esc(a)}</b><span>${esc(b)}</span></p>`).join('')}${hs.map(h => `<section>${one ? '' : `<h2>${esc(h.n)}</h2>`}<div>${h.cost ? h.blocks : ''}</div><div>${h.lot}</div><b>${h.cost ? won(h.cost) : '요금 미공개'}</b><b>${h.park == null ? '' : '빈소당 약 ' + h.park + '대'}</b></section>`).join('')}</main>
<footer>${c.id === 'check' ? '50평쯤 방 이틀 치 빈소 요금 기준. ' : c.id === 'index' || c.lines || c.vs ? '' : '삼일장 빈소 임대료(이틀 치, 50평쯤), 한 칸 10만 원. 주차는 대수 ÷ 빈소 수. '}출처: GenRank.com, 보건복지부 2026-11-17</footer>`; };

// 바뀐 파일만 쓴다. 다른 프로그램이 파일을 잠깐 잡고 있으면 기다렸다 다시 쓴다
export function put(file, data) {
  const buf = Buffer.from(data);
  for (let i = 0; ; i++) try { if (!fs.existsSync(file) || !fs.readFileSync(file).equals(buf)) fs.writeFileSync(file, buf); return; }
  catch (e) { if (i > 40) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); }
}

export async function makeCards(cards, symbol, dir) {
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
      await send('Page.setDocumentContent', { frameId, html: html(c, symbol) });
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
