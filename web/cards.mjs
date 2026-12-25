// 장례식장별 공유 그림(1200x630). Chrome이 있으면 만들고, 없으면 false (공용 og.png를 쓴다)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const html = c => `<!doctype html><meta charset="utf-8"><style>body{margin:0;width:1200px;height:630px;background:#f2f5f6;color:#182a33;font-family:Pretendard,'Noto Sans CJK KR','Noto Sans KR','Malgun Gothic',sans-serif;word-break:keep-all}
div{position:absolute;left:72px;right:72px}</style>
<div style="top:64px;font-size:34px;color:#55676f">${esc(c.region)} 장례식장</div>
<div style="top:124px;font-size:${c.name.length > 18 ? 52 : 68}px;font-weight:700;line-height:1.25">${esc(c.name)}</div>
<div style="top:300px;font-size:${c.price.length > 18 ? 66 : 84}px;font-weight:800;color:#17604f">${esc(c.price)}</div>
<div style="top:418px;font-size:34px;color:#55676f">${esc(c.unit)}</div>
<div style="top:486px;font-size:30px">${esc(c.addr)}</div>
<div style="top:560px;font-size:24px;color:#55676f">출처: GenRank.com · 보건복지부 공개 가격 (2026-11-17)</div>`;

export async function makeCards(cards, dir) {
  if (!CHROME) return false;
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
      fs.writeFileSync(path.join(dir, c.id + '.jpg'), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64'));
    }
    ws.close();
    return true;
  } catch (e) { console.error('공유 그림을 만들지 못했습니다:', e.message); return false; }
  finally { chrome.kill(); }
}
