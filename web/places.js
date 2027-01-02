// 첫 화면(모실 곳): 고인 주소를 바꾸면 안치단 벽, 요금, 가까운 공설이 함께 바뀐다. 규칙은 places.mjs에 있다
// 고른 주소와 전화할 곳은 이 브라우저와 가족에게 보내는 주소(#)에만 남는다. 서버로 보내지 않는다
import { verdict, count, names, tally, cell, band, pyre, sheet, list, calls, text, where, callNow, memo, towns, judge } from './places.mjs';
import { esc, day, josa } from './compare.mjs';
const $ = id => document.getElementById(id), get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const st = { h: $('addr').value, f: '', g: {}, s: '' }, url = new URL(location.href), box = $('sheet');
const ready = fetch('places.json', { signal: AbortSignal.timeout?.(15000) }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
ready.catch(() => { $('spot').innerHTML = '모실 곳 자료를 불러오지 못해 주소를 바꿀 수 없습니다. <button type="button" onclick="location.reload()">다시 불러오기</button>'; });
let d, on, answer, tell = '';
// 붙여 넣은 답은 이 화면에만 있다. 저장하지도 보내지도 않는다
// 처음에는 예시 답을 읽은 결과를 보여 준다
function read() { $('egof').hidden = answer !== d.ex?.t; try { const r = judge(d, answer, st.h, st.f); tell = r.text; $('read').innerHTML = r.html; } catch { tell = ''; $('read').innerHTML = '<p role="alert">이 글을 읽지 못했습니다. 이름이 나온 부분만 다시 붙여 넣어 주세요.</p>'; } }

const clean = (s, n = 12) => String(s || '').replace(/[.,~]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, n);
const hash = () => { const p = new URLSearchParams(), g = Object.entries(st.g); if (g.length) p.set('g', g.map(([k, v]) => [k, clean(v[0]), clean(v[1]), clean(v[2], 40)].join('.').replace(/\.+$/, '')).join('~')); if (st.s) p.set('s', st.s); return p.size ? '#' + p : ''; };
const href = () => { const u = new URL(location.pathname, location.href); u.searchParams.set('home', st.h); if (st.f) u.searchParams.set('fam', st.f); return u.href + hash(); };
const states = (h, f) => Object.fromEntries(d.ai.map(p => [p.k, verdict(p, h, f).s]));

function draw(move) {
  const go = () => {
    $('count').innerHTML = count(d, st.h, st.f); $('names').textContent = names(d, st.h, st.f); $('callnow').innerHTML = callNow(d, st.h, st.f);
    $('cells').innerHTML = d.ai.map(p => cell(d, p, st.h, st.f)).join(''); $('tally').innerHTML = tally(d, st.h, st.f);
    spot(); $('towns').innerHTML = towns(d, st.h.split('|')[0], st.h); answer ??= d.ex?.t; if (answer) read();
    $('fires').innerHTML = pyre(d, st.h); $('others').innerHTML = band(d, st.h);
    $('addr').value = st.h; $('fam').value = st.f;
    for (const b of document.querySelectorAll('[data-home]')) b.setAttribute('aria-pressed', b.dataset.home === st.h);
    duty();
  };
  if (move && document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(go).ready.catch(() => {}); else go();
}
// 지도의 색은 주소마다 정해져 있어 build.mjs가 그려 둔 것을 그대로 두고 고른 곳 표시만 옮긴다
function spot() { const a = st.h.split('|')[0]; document.querySelector('#atlas .me')?.classList.remove('me'); for (const b of document.querySelectorAll('[data-do]')) b.setAttribute('aria-pressed', b.dataset.do === a); document.querySelectorAll(`[data-do="${a}"] i`)[d.units.filter(u => u.split('|')[0] === a).indexOf(st.h)]?.classList.add('me'); }
function duty() {
  const l = list(d, st), p = [...d.ai, ...d.pub].find(p => p.k === st.s); $('calls').innerHTML = l; $('calls-none').hidden = !!l; $('share').hidden = !l;
  $('site').hidden = !p; if (p) { let last = ''; try { last = localStorage.getItem('last') || ''; } catch {} const ok = /[#&]f=/.test(last); $('site').innerHTML = `<b>장지: ${esc(p.n)}</b> ${ok ? '빈소도 정하셨습니다.' : '빈소까지 정하면 안내 글에 함께 들어갑니다.'} <a class="go" href="binso.html${ok ? esc(last) + '&to=1' : ''}">${ok ? '가족·지인에게 안내 보내기' : '빈소 정하러 가기'}</a>`; }
  set('site', p ? { k: p.k, n: p.n, t: p.t } : null);
}
function save() { history.replaceState(null, '', href()); set('places', st); duty(); }
function pick(h, say) { st.h = h; $('spot').textContent = say || ''; set('addr', { h, f: st.f }); save(); draw(true); }

// 칸을 눌렀을 때
const show = (k, keep) => { const p = [...d.ai, ...d.pub].find(p => p.k === k); if (!p) return; on = p; const y = keep ? box.scrollTop : 0; box.innerHTML = sheet(d, p, st); if (!box.open) box.showModal(); box.scrollTop = y; if (!keep) box.querySelector('h2').focus({ preventScroll: true }); };
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const t = b.dataset;
  if (t.home) { await ready; return pick(t.home); }
  if (t.open) { await ready; return show(t.open); }
  if ('x' in t) return box.close();
  if (t.do) { await ready; for (const x of document.querySelectorAll('[data-do]')) x.setAttribute('aria-pressed', x === b); $('towns').innerHTML = towns(d, t.do, st.h); return; }
  if (t.go) { await ready; pick(t.go); return scrollTo({ top: 0, behavior: 'smooth' }); }
  if (b.id === 'try' || b.id === 'check') { await ready; if (b.id === 'try') $('answer').value = d.ex.t; answer = $('answer').value.slice(0, 20000); read(); return $('read').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  if ('tell' in t) return give(b, tell, '');
  if (b.id === 'all') { $('cells').parentElement.classList.add('open'); b.hidden = true; return; }
  if (b.id === 'here') return here();
  if (b.id === 'share') return send(b);
  if (b.id === 'keepaddr') { await ready; b.textContent = set('saved', { h: st.h, f: st.f, at: new Date().toISOString().slice(0, 10), v: states(st.h, st.f) }) ? `${josa(where(st.h), '을/를')} 저장했습니다` : '이 브라우저에는 저장할 수 없습니다'; return; }
  if (b.id === 'ics') return ics();
  if (!on) return;
  const g = () => st.g[on.k] ||= ['', '', ''];
  if (t.who) { g()[0] = st.g[on.k][0] === t.who ? '' : t.who; }
  else if (t.ans) { g()[1] = st.g[on.k][1] === t.ans ? '' : t.ans; }
  else if ('line' in t) return give(b, memo(on, g()), '');
  else if ('site' in t) { st.s = st.s === on.k ? '' : on.k; if (st.s) g(); }
  else return;
  if (!st.g[on.k]?.some(Boolean) && st.s !== on.k) delete st.g[on.k];
  const again = Object.entries(t)[0]; save(); show(on.k, true); box.querySelector(`[data-${again[0]}="${again[1]}"]`)?.focus({ preventScroll: true });
});
box.addEventListener('change', e => { if (!on) return; const note = e.target.classList.contains('note'), g = st.g[on.k] ||= ['', '', '']; g[note ? 2 : 0] = clean(e.target.value, note ? 40 : 12); if (!st.g[on.k].some(Boolean)) delete st.g[on.k]; save(); if (note) show(on.k, true); });
box.addEventListener('click', e => { if (e.target === box) box.close(); if (e.target.closest('a[href^=tel]') && on) { st.g[on.k] ||= ['', '', '']; save(); } });
$('addr').addEventListener('change', async e => { const h = e.target.value; await ready; pick(h); });
$('fam').addEventListener('change', async e => { st.f = e.target.value; await ready; set('addr', { h: st.h, f: st.f }); save(); draw(true); });
const send = b => give(b, text(d, st), href());
async function give(b, t, u) { try { if (navigator.share) await navigator.share(u ? { text: t, url: u } : { text: t }); else { await navigator.clipboard.writeText(`${t}\n${u}`.trim()); b.textContent = '복사했습니다. 붙여 넣어 보내세요'; } } catch (e) { if (e.name !== 'AbortError') prompt('아래 내용을 복사해 보내세요', t + ' ' + u); } }

// 매달 1일 오전 10시에 다시 보라고 달력에 넣는 파일
function ics() {
  const n = new Date(), at = new Date(n.getFullYear(), n.getMonth() + 1, 1), day = `${at.getFullYear()}${String(at.getMonth() + 1).padStart(2, '0')}01`, u = new URL(location.pathname, location.href); u.searchParams.set('home', st.h);
  const f = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//mosilgot//KO', 'BEGIN:VEVENT', `UID:${day}-mosilgot`, `DTSTAMP:${n.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;TZID=Asia/Seoul:${day}T100000`, 'DURATION:PT10M', 'RRULE:FREQ=MONTHLY', `SUMMARY:모실 곳 다시 보기 (${where(st.h)})`, `DESCRIPTION:자리와 자격이 바뀐 곳이 있는지 봅니다.`, `URL:${u.href}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:모실 곳 다시 보기', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([f], { type: 'text/calendar' })); a.download = '모실곳-알림.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
// 위치는 가까운 시·군을 고르는 데만 쓰고 남기지 않는다
const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, no, { timeout: 8000, maximumAge: 6e5 }) : no()).then(async p => { await ready; const km = r => Math.hypot((r[2] - p.coords.latitude) * 111, (r[3] - p.coords.longitude) * 89), r = [...d.regions].sort((a, b) => km(a) - km(b))[0]; if (km(r) > 40) throw 0; return r; });
async function here() { $('spot').textContent = '위치를 찾는 중입니다.'; try { const r = await locate(); pick(r[1], `접속한 위치에서 가장 가까운 ${where(r[1])}입니다. 고인이 사시던 곳이 다르면 바꿔 주세요.`); } catch { $('spot').textContent = '위치로 찾지 못했습니다. 사시던 곳을 골라 주세요.'; } }

ready.then(async x => {
  d = x; const ok = u => d.units.includes(u), q = url.searchParams, h = new URLSearchParams(url.hash.slice(1)), keys = new Set([...d.ai, ...d.pub].map(p => p.k));
  const was = get('addr'), region = d.regions.find(r => r[0] === get('home')?.s), saved = get('saved'), mine = get('places');
  // 받은 주소 → 지난번에 고른 주소 → 저장한 부모님 주소 → 장례식장을 찾던 지역 → 예시(수원)
  if (ok(q.get('home'))) { st.h = q.get('home'); st.f = ok(q.get('fam')) ? q.get('fam') : ''; $('spot').textContent = ''; }
  else if (ok(was?.h)) { st.h = was.h; st.f = ok(was.f) ? was.f : ''; $('spot').textContent = '지난번에 고른 주소입니다.'; }
  else if (ok(saved?.h)) { st.h = saved.h; st.f = ok(saved.f) ? saved.f : ''; $('spot').textContent = '저장해 둔 주소입니다.'; }
  else if (region) { st.h = region[1]; $('spot').textContent = '장례식장을 찾던 지역입니다. 고인이 사시던 곳이 다르면 바꿔 주세요.'; }
  else { let may; try { may = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch {} if (may === 'granted') locate().then(r => { if (!get('addr')) { st.h = r[1]; $('spot').textContent = '접속한 위치에서 가장 가까운 곳입니다. 고인이 사시던 곳이 다르면 바꿔 주세요.'; draw(); } }).catch(() => {}); }
  const g = h.get('g'); // 받은 전화 목록이 먼저, 없으면 이 휴대폰에 남은 것
  if (g || h.get('s')) { for (const s of (g || '').split('~')) { const [k, who, ans, note] = s.split('.'); if (keys.has(k)) st.g[k] = [clean(who), clean(ans), clean(note, 40)]; } if (keys.has(h.get('s'))) st.s = h.get('s'); }
  else if (!q.get('home') && mine) { for (const [k, v] of Object.entries(mine.g || {})) if (keys.has(k)) st.g[k] = [clean(v?.[0]), clean(v?.[1]), clean(v?.[2], 40)]; if (keys.has(mine.s)) st.s = mine.s; }
  draw(); if (keys.has(q.get('p'))) show(q.get('p')); // 장소 쪽에서 주소를 골라 왔을 때
  // 저장한 주소를 다시 열었을 때: 그사이 새로 꼽힌 곳과 상태가 바뀐 곳
  if (saved && ok(saved.h)) { const now = states(saved.h, saved.f), add = d.ai.filter(p => !saved.v?.[p.k]), moved = d.ai.filter(p => saved.v?.[p.k] && saved.v[p.k] !== now[p.k]), z = l => l.slice(0, 3).map(p => p.n).join(', ') + (l.length > 3 ? ` 외 ${l.length - 3}곳` : '');
    $('since').textContent = `${where(saved.h)}, ${day(saved.at)}에 저장. ${add.length || moved.length ? [moved.length && `그 뒤 상태가 바뀐 곳: ${z(moved)}`, add.length && `AI가 새로 꼽은 곳: ${z(add)}`].filter(Boolean).join('. ') : '그 뒤로 달라진 곳이 없습니다'}.`; $('since').hidden = false; }
}).catch(() => {});
