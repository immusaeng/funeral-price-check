// 모든 화면 공용: 비교판, 검색, 내 위치, 가족에게 보내기
// 화면에서 알리는 상태(모두 맨 위 #fail이나 검색칸 아래 #hits, #where에 나온다)
//   느린 응답: 2초가 넘으면 "불러오는 중", 15초가 넘으면 멈추고 "응답이 늦습니다"와 다시 불러오기
//   오류: 전국 자료를 못 받으면 "불러오지 못했습니다"와 다시 불러오기, GenRank.com API 갱신에 실패한 날은 실패한 단계와 날짜
//   빈 결과: 찾는 이름이 없으면 "맞는 지역이나 장례식장이 없습니다"와 전체 지역 열기, 내 위치 근처에 조사한 지역이 없으면 그 거리
import { compare, dot, wk, Q, preview, counted, guide, talk, deal, plan, fwd, line, esc, josa, much, thrift, OPT, CARS, EAT } from './compare.mjs';
const $ = id => document.getElementById(id), root = document.body.dataset.root;
fetch(root + 'status.json', { cache: 'no-store' }).then(r => r.json()).then(s => {
  if (s.ok) return;
  $('fail').textContent = `${s.date} 자동 갱신에서 ${s.reason}에 실패했습니다. 지금 보이는 AI 답은 ${document.body.dataset.got}에 받은 자료입니다.`; $('fail').hidden = false;
}).catch(() => { if ($('fail').hidden) { $('fail').textContent = '자동 갱신 상태를 확인하지 못했습니다. 인터넷 연결을 확인하고, AI 답 옆의 측정 날짜를 봐 주세요.'; $('fail').hidden = false; } });
$('stale').hidden = Date.now() - Date.parse(document.body.dataset.week) <= 10 * 864e5;

const send = async (b, text, url) => {
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); b.textContent = '복사했습니다. 붙여 넣어 보내세요'; } }
  catch (e) { if (e.name !== 'AbortError') prompt('아래 내용을 복사해 보내세요', text + ' ' + url); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-share]'); if (b) send(b, b.dataset.share, location.href); });

// 긴 묶음이 위에서 닫히면 방금 연 묶음이 화면 위로 밀려난다. 제목이 보이는 자리로 되돌린다
document.addEventListener('click', e => { const d = e.target.closest('.fold>summary')?.parentElement; if (d) setTimeout(() => { if (d.open && d.getBoundingClientRect().top < 0) d.scrollIntoView(); }); });

if ($('board')) {
  if (new URLSearchParams(location.search).get('s') === '1') { document.body.classList.add('got', 'wait'); document.querySelector('.home')?.classList.remove('home'); } // 받은 화면에는 첫 화면 제목과 검색칸을 보이지 않는다
  const board = $('board'), url = new URL(location.href), o = { ...OPT, pick: {}, memo: {}, who: {}, full: [], g: { rest: (() => { try { return JSON.parse(localStorage.getItem('site'))?.n; } catch {} })() || '' }, // 첫 화면에서 정한 장지를 안내 글에 미리 넣는다
    shared: url.searchParams.get('s') === '1' };
  if (['2', '3'].includes(url.searchParams.get('d'))) o.days = +url.searchParams.get('d');
  if (['30', '50', '80'].includes(url.searchParams.get('r'))) o.room = +url.searchParams.get('r');
  if (CARS.includes(+url.searchParams.get('n'))) o.cars = +url.searchParams.get('n');
  if (EAT.includes(+url.searchParams.get('e'))) o.eat = +url.searchParams.get('e');
  let keys = board.dataset.keys.split(','), hall = new Map(), data;
  // 전화로 들은 답은 서버로 가지 않는 # 뒤에 담는다
  // #m=답&f=정한 곳&x=빈 방이 없어 뺀 곳&a=맡은 사람&i=나눠 건 묶음 번호
  const memo = () => { const m = keys.map(k => (o.memo[k] || []).join('|')); const p = [m.some(x => x.replace(/\|/g, '')) && 'm=' + encodeURIComponent(m.join('_')), keys.includes(o.final) && 'f=' + o.final, o.full.length && 'x=' + o.full.map(h => h.k).join(','), keys.some(k => o.who[k]) && 'a=' + encodeURIComponent(keys.map(k => o.who[k] || '').join('_')) + '&i=' + o.id].filter(Boolean); return p.length ? '#' + p.join('&') : ''; };
  const save = () => {
    const p = new URLSearchParams({ c: keys.join(','), d: o.days, r: o.room, n: o.cars, ...(o.eat !== OPT.eat ? { e: o.eat } : {}), ...(Object.keys(o.pick).some(k => keys.includes(k)) ? { p: keys.map(k => o.pick[k] ?? '').join(',') } : {}) });
    const q = '?' + p.toString().replaceAll('%2C', ',') + memo();
    history.replaceState(null, '', q); try { localStorage.setItem('last', q); if (o.id) localStorage.setItem('fam', JSON.stringify({ i: o.id, q, u: o.me })); } catch {}
  };
  // 주소에서 비교를 읽는다. 받은 링크도, 이 휴대폰에 남은 같은 묶음도 이 함수로 읽는다
  const read = q => {
    const [s, f] = q.split('#'), p = new URLSearchParams(s), hash = new URLSearchParams(f), all = (p.get('c') || '').split(','), c = [...new Set(all)].filter(k => hall.has(k)).slice(0, 3), memo = {}, who = {}, clean = (x, n) => x.replace(/[|_]/g, ' ').trim().slice(0, n);
    (hash.get('m') || '').split('_').forEach((m, i) => { if (m && c.includes(all[i])) memo[all[i]] = m.split('|').slice(0, 10).map(x => x.slice(0, 24)); });
    (hash.get('a') || '').split('_').forEach((n, i) => { if (clean(n, 10) && c.includes(all[i])) who[all[i]] = clean(n, 10); });
    return { c, memo, who, final: c.includes(hash.get('f')) ? hash.get('f') : null, full: [...new Set((hash.get('x') || '').split(','))].filter(k => hall.has(k) && !c.includes(k)), id: /^[a-z0-9]{4,12}$/.test(hash.get('i')) ? hash.get('i') : '', pick: (p.get('p') || '').split(',').flatMap((v, i) => v !== '' && hall.get(all[i])?.r[+v] ? [[all[i], +v]] : []) };
  };
  // 같은 묶음의 답이 이 휴대폰에 있으면 받은 것과 합친다. 한쪽이 방이 없어 다음 곳으로 넘어갔으면 넘어간 쪽을 따른다
  const join = (a, b) => {
    const c = a.c.length === b.c.length ? a.c.map((k, i) => k !== b.c[i] && b.full.includes(k) && !a.full.includes(b.c[i]) ? b.c[i] : k) : a.c; if (new Set(c).size < c.length) return a;
    const memo = {}, who = {}; let more = c.some((k, i) => k !== a.c[i]);
    for (const k of c) { who[k] = a.who[k] || b.who[k]; const x = a.memo[k] || [], y = b.memo[k] || []; memo[k] = Array.from({ length: Math.max(x.length, y.length, 6) }, (_, n) => { if (!x[n]?.trim() && y[n]?.trim()) more = true; return x[n]?.trim() ? x[n] : y[n] || ''; }); }
    return { ...a, c, memo, who, joined: more, final: a.final || (c.includes(b.final) ? b.final : null), full: [...new Set([...a.full, ...b.full])].filter(k => !c.includes(k)) };
  };
  const paint = (focus) => {
    const open = new Set([...board.querySelectorAll('details[open]')].map(d => d.id));
    $('demo')?.replaceWith(board); // 고른 뒤에는 예시 제목을 치운다
    board.innerHTML = compare(keys.map(k => hall.get(k)), o);
    for (const d of board.querySelectorAll('details')) if (d.className !== 'memo c0' || [...open].some(i => i.startsWith('memo-') && $(i))) d.open = open.has(d.id);
    for (const b of document.querySelectorAll('[data-add]')) { const on = keys.includes(b.dataset.add); b.setAttribute('aria-pressed', on); b.textContent = on ? '비교 중' : '비교에 넣기'; }
    if (focus) board.querySelector(focus)?.focus({ preventScroll: true });
    save();
  };
  const view = () => { for (const p of board.querySelectorAll('.view')) p.innerHTML = preview(keys.map(k => hall.get(k)), o); };
  // 셋이 차 있으면 자동으로 채운 곳, 없으면 가장 먼저 넣은 곳을 뺀다
  let auto = [...keys];
  const add = k => { auto = auto.filter(a => a !== k); o.full = o.full.filter(h => h.k !== k); if (keys.includes(k)) return; if (keys.length > 2) { const x = auto.find(a => keys.includes(a)) || keys[0]; keys = keys.filter(a => a !== x); } keys = [...keys, k]; };
  // 빈 방이 없으면 비교에 남은 후보부터 권한다. 아직 전화하지 않은 곳이 먼저고, 그중 고른 크기의 방이 덜 드는 곳이다.
  // 남은 후보가 없을 때만 같은 지역에서 다음으로 덜 드는 곳을 그 자리에 넣는다. → [다음 곳, 지역, 남은 후보 수]
  const swapped = {};
  const nextOf = k => {
    // 나눠 거는 중이면 남은 후보는 다른 가족이 걸고 있다. 덜 드는 순서를 사람 수만큼 건너뛰며 나눠, 저마다 다른 곳을 권한다
    if (o.who[k]) { const [pool, r] = around(k), n = keys.length, l = thrift(pool, o.room).filter((x, i) => i % n === keys.indexOf(k)), free = x => !keys.includes(x.k) && !o.full.includes(x), own = l.find(free); return [own || thrift(pool, o.room).find(free), r, 0, !!own]; }
    const ans = x => o.memo[x]?.[0]?.trim(), rest = keys.filter(x => x !== k && ans(x) !== '없음'), calls = rest.filter(x => !ans(x)), left = (calls.length ? calls : rest).map(x => hall.get(x));
    if (left.length) return [thrift(left, o.room)[0] || left[0], null, left.length];
    const [pool, r] = around(k);
    return [thrift(pool.filter(x => !keys.includes(x.k) && !o.full.includes(x) && x.k !== k), o.room)[0], r, 0];
  };
  // 그곳이 있는 지역의 장례식장 전체
  const around = k => {
    const h = hall.get(k), here = r => keys.filter(x => r.all.includes(x)).length, slug = document.body.dataset.region, r = data.regions.filter(r => r.all.includes(k)).sort((a, b) => (b.slug === slug) - (a.slug === slug) || here(b) - here(a))[0];
    return [r ? r.all.map(x => hall.get(x)) : data.halls.filter(x => x.g.split(' ')[0] === h.g.split(' ')[0]), r];
  };
  const swap = k => {
    const h = hall.get(k), [next, r, left] = nextOf(k);
    if (o.final === k) o.final = null;
    o.full = [...o.full.filter(x => x !== h), h];
    delete swapped[k];
    if (left) { keys = keys.filter(x => x !== k); o.note = `${josa(h.z, '을/를')} 뺐습니다. 남은 후보 ${next.z}에 전화해 보세요.`; return next; }
    if (next) { keys = keys.map(x => x === k ? next.k : x); swapped[k] = next.k; if (o.who[k]) { o.who[next.k] = o.who[k]; delete o.who[k]; } } else if (keys.length > 1) keys = keys.filter(x => x !== k);
    o.note = next ? `${josa(h.z, '을/를')} 빼고 ${r ? r.name : h.g.split(' ')[0]}에서 다음으로 덜 드는 ${josa(next.z, '을/를')} 넣었습니다.` : `이 지역에는 ${h.z} 대신 넣을 곳이 더 없습니다.`;
    return next;
  };
  const back = k => { const h = hall.get(k); o.full = o.full.filter(x => x !== h); o.note = ''; if (keys.includes(k)) return; const s = swapped[k]; if (keys.includes(s)) { keys = keys.map(x => x === s ? k : x); if (o.who[s]) { o.who[k] = o.who[s]; delete o.who[s]; } } else add(k); };
  // 다시 열 때 알리는 한 줄: 저장한 곳이 이번 주 AI 답에 새로 나왔거나 빠졌는지, 없으면 그 지역에서 몇 곳이 바뀌었는지
  const news = q => {
    const ks = (new URLSearchParams(q.split('#')[0]).get('c') || '').split(','), r = data?.regions.filter(r => r.mv && ks.every(k => r.all.includes(k))).sort((a, b) => a.all.length - b.all.length)[0]; if (!r) return '';
    const z = l => l.map(k => hall.get(k).z).join(', '), i = r.mv.in.filter(k => ks.includes(k)), x = r.mv.out.filter(k => ks.includes(k)), two = (a, b) => [a, b].filter(Boolean).join(', ');
    return `이번 주(${dot(document.body.dataset.week)}) ` + (i.length + x.length ? `저장한 곳 중 ${two(i.length && `${josa(z(i), '이/가')} 주간 기록에 새로 나옴`, x.length && `${josa(z(x), '이/가')} AI 답에서 빠짐`)}` : r.mv.in.length + r.mv.out.length ? `저장한 곳은 그대로, ${r.name}에서 ${two(r.mv.in.length && `기록에 새로 나온 곳 ${r.mv.in.length}곳`, r.mv.out.length && `AI 답에서 빠진 곳 ${r.mv.out.length}곳`)}` : `${r.name} AI 답에서 달라진 곳 없음`);
  };
  // 미리 알아 두기: 이 브라우저에만 남는다. 열 때마다 새 자료로 다시 계산된다
  const kept = () => { try { return JSON.parse(localStorage.getItem('kept')) || []; } catch { return []; } };
  const drawKept = () => { const l = kept(); if ($('kept-list')) $('kept-list').innerHTML = l.map((x, i) => `<li><a href="binso.html${esc(x.q)}">${esc(x.t)}</a><span class="sub">${esc(x.n)}. ${esc(x.d)} 저장${news(x.q) ? `<b class="news">${esc(news(x.q))}</b>` : ''}</span><button type="button" data-unkeep="${i}" aria-label="${esc(x.t)}, 저장한 것 지우기">지우기</button></li>`).join(''); };
  drawKept();
  $('kept-list')?.addEventListener('click', e => { const b = e.target.closest('[data-unkeep]'); if (!b) return; localStorage.setItem('kept', JSON.stringify(kept().filter((_, i) => i !== +b.dataset.unkeep))); drawKept(); });
  const keep = b => {
    const hs = keys.map(k => hall.get(k)), slug = document.body.dataset.region, r = data.regions.filter(r => keys.every(k => r.all.includes(k))).sort((a, b) => (b.slug === slug) - (a.slug === slug))[0], t = r ? r.name : hs[0].g;
    try { localStorage.setItem('kept', JSON.stringify([{ t, q: location.search + location.hash, n: hs.map(h => h.z).join(', '), d: new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }) }, ...kept().filter(x => x.t !== t)].slice(0, 5))); b.textContent = `${t} 비교를 저장했습니다. 첫 화면에서 다시 열 수 있습니다`; drawKept(); }
    catch { b.textContent = '저장하지 못했습니다. 가족에게 보내기로 주소를 남겨 두세요'; }
  };
  // 지난번에 보던 비교. 가족과 다시 볼 때 이어서 연다
  const link = () => { const u = new URL(location.href); u.searchParams.set('s', '1'); return u.href.replaceAll('%2C', ','); };
  let last; try { last = localStorage.getItem('last'); } catch {}
  if ($('last') && last && !url.search) { $('last').firstElementChild.href = 'binso.html' + last; $('last').hidden = false; }
  const slow = setTimeout(() => { $('fail').textContent = '전국 자료를 불러오는 중입니다. 지금 보이는 비교는 그대로 쓸 수 있습니다.'; $('fail').hidden = false; }, 2000);
  const ready = fetch(root + 'halls.json', { signal: AbortSignal.timeout?.(15000) }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => {
    clearTimeout(slow); if ($('fail').textContent.startsWith('전국')) $('fail').hidden = true;
    data = d; o.fires = d.fires; o.typ = d.typ; hall = new Map(d.halls.map(h => [h.k, h])); drawKept(); if ($('last') && !$('last').hidden) $('last').lastElementChild.textContent = news(last);
    let q; try { q = read(url.search + url.hash); } catch { q = read(url.search); }
    if (q.id) try { const f = JSON.parse(localStorage.getItem('fam')); if (f?.i === q.id) { q = join(q, read(f.q)); q.me = f.u; } } catch {}
    const c = q.c; document.body.classList.remove('wait');
    if (c.length) { keys = c; auto = []; o.pick = Object.fromEntries(q.pick); Object.assign(o, { final: q.final, memo: q.memo, who: q.who, id: q.id, me: q.me, joined: q.joined, full: q.full.map(k => hall.get(k)) }); if ($('where')) $('where').textContent = `저장된 비교를 열었습니다. ${o.shared ? '' : news(url.search)}`; }
    if (url.search) paint();
    if (new URLSearchParams(url.hash.slice(1)).get('to') && o.final) toGuide();
  });
  ready.catch(e => { clearTimeout(slow); document.body.classList.remove('wait'); $('fail').innerHTML = (e.name === 'TimeoutError' ? '응답이 늦어 전국 자료를 받지 못했습니다. ' : '전국 자료를 불러오지 못했습니다. ') + '지금 보이는 비교는 볼 수 있지만 다른 곳으로 바꿀 수 없습니다. <button type="button" onclick="location.reload()">다시 불러오기</button>'; $('fail').hidden = false; $('hits')?.replaceChildren(); });

  // 통화 중 화면: 질문 하나씩 크게, 답은 단추로. 적은 답은 아래 메모 칸과 같은 곳에 담긴다
  const box = document.createElement('dialog'); box.id = 'talk'; box.setAttribute('aria-label', '통화하면서 적기'); document.body.append(box);
  let on, step, sharing;
  const put = v => { (o.memo[on] ||= Array(6).fill(''))[step === 6 ? 5 : step - 1] = v.replace(/[|_]/g, ' ').trim(); save(); };
  const go = n => {
    if (n === 6 && step < 6 && o.who[on] && !sharing) { (o.memo[on] ||= Array(6).fill(''))[5] ||= o.who[on]; save(); n = 7; } // 맡은 사람이 건 전화다
    step = n; box.innerHTML = sharing ? deal(keys.map(k => hall.get(k)), o, step) : talk(hall.get(on), o, step, ...(step === 2 ? nextOf(on) : [])); box.scrollTop = 0; box.querySelector('h2').focus({ preventScroll: true }); };
  const openTalk = (k, n) => { on = k; sharing = false; if (!box.open) box.showModal(); go(n); };
  const openDeal = () => { on = null; sharing = true; box.showModal(); go(keys.some(k => o.who[k]) ? keys.length : 0); };
  const give = v => { const n = v.replace(/[|_]/g, ' ').trim(); if (n) { o.who[keys[step]] = n; o.id ||= Math.random().toString(36).slice(2, 10).padEnd(8, '0'); } else delete o.who[keys[step]]; save(); go(step + 1); };
  box.addEventListener('close', () => { paint(); const m = $('memo-' + on); if (m) for (const x of board.querySelectorAll('.memo')) x.open = x === m; });
  box.addEventListener('submit', e => { e.preventDefault(); if (sharing) return give(e.target.querySelector('input').value); put(e.target.querySelector('input').value); go(fwd(step)); });
  box.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-w],[data-go],[data-swap]'); if (!b) return;
    if (b.dataset.w) return give(b.dataset.w);
    if (b.dataset.a) { put(b.dataset.a); return go(b.dataset.a === '없음' && step === 1 ? 2 : fwd(step)); }
    if ('swap' in b.dataset) { const n = swap(on); return n ? openTalk(n.k, 0) : box.close(); }
    const g = b.dataset.go; if (g === 'x') return box.close();
    if (g === 'pick') { o.final = o.final === on ? null : on; save(); return go(step); }
    if (g === 'send' && sharing) return send(b, plan(keys.map(k => hall.get(k)), o), link());
    if (g === 'send') return send(b, line(hall.get(on), o), link());
    go(+g); });
  const toGuide = () => { const f = $('f-after'); f.open = true; setTimeout(() => $('guide').previousElementSibling.parentElement.querySelector('h3:last-of-type').scrollIntoView({ block: 'start' }), 60); };
  const fixed = () => { const h = hall.get(o.final); return h && [`장례식장을 정했어요: ${h.n}`, h.a.replace(/ *\(.*?\)/g, ''), h.t].filter(Boolean).join('\n'); };
  board.addEventListener('click', async e => {
    const s = e.target.closest('button[data-set]'), d = e.target.closest('[data-drop]'), k = e.target.closest('[data-pick]'), full = e.target.closest('[data-full]'), b = e.target.closest('[data-back]');
    if (e.target.id === 'send') return send(e.target, fixed() || '장례식장을 비교해 봤어요. 함께 보고 정해요. ' + keys.map(k => hall.get(k)?.n).filter(Boolean).join(', '), link());
    if (e.target.id === 'invite') { const f = hall.get(o.final); return send(e.target, guide(f, o.g), new URL(root + 'h/' + f.k + '.html', location.href).href); }
    const c = e.target.closest('[data-call]'); if (c) { await ready; return openTalk(c.dataset.call, c.matches('a') || c.dataset.at ? 1 : 0); } // 전화 링크는 그대로 걸린다
    if ('guide' in e.target.dataset) return toGuide();
    if (e.target.id === 'deal') { await ready; return openDeal(); }
    const me = e.target.closest('[data-me]'); if (me) { o.me = me.dataset.me; paint(); return scrollTo(0, 0); }
    const tell = e.target.closest('[data-tell]'); if (tell) return send(tell, fixed() || keys.filter(k => o.who[k] === o.me && o.memo[k]).map(k => line(hall.get(k), o)).concat(o.full.map(h => `${h.z}: 빈 방 없음`)).join('\n'), link());
    if (e.target.id === 'keep') { await ready; save(); return keep(e.target); }
    if (!s && !d && !k && !full && !b) return; await ready;
    if (full) { const n = swap(full.dataset.full); paint(); const m = n && $('memo-' + n.k); if (m) { for (const x of board.querySelectorAll('.memo')) x.open = x === m; } board.querySelector('.gone')?.scrollIntoView({ block: 'nearest' }); return; }
    if (b) { back(b.dataset.back); return paint(); }
    if (k) { o.final = o.final === k.dataset.pick ? null : k.dataset.pick; const up = k.closest('.duty'); paint(up ? '' : `.memo [data-pick="${k.dataset.pick}"]`); return up && scrollTo(0, 0); }
    if (d) { keys = keys.filter(k => k !== d.dataset.drop); return paint(); }
    o[s.dataset.set] = +s.dataset.v; if (s.dataset.set === 'room') o.pick = {};
    paint(`[data-set=${s.dataset.set}][data-v="${s.dataset.v}"]`);
  });
  board.addEventListener('input', async e => {
    const k = e.target.dataset.memo, g = e.target.dataset.guest;
    if (g) { o.g[g] = e.target.value; await ready; $('guide').textContent = guide(hall.get(o.final), o.g); }
    if (k) { (o.memo[k] ||= Array(6).fill(''))[e.target.dataset.n] = e.target.value.replace(/[|_]/g, ' '); save(); await ready; board.querySelector(`[data-count="${k}"]`).textContent = counted(hall.get(k), o); view(); }
  });
  board.addEventListener('change', async e => {
    await ready;
    if (e.target.dataset.set === 'days') { o.days = e.target.checked ? 3 : 2; paint('[data-set=days]'); }
    if (e.target.dataset.room) { o.pick[e.target.dataset.room] = +e.target.value; paint(`[data-room="${e.target.dataset.room}"]`); }
  });

  if ($('list')) {
    const list = $('list'), items = [...list.children];
    $('gu').onchange = $('sort').onchange = () => { const s = $('sort').value; items.sort((a, b) => s === 'won' ? a.dataset.won - b.dataset.won : b.dataset[s] - a.dataset[s]).forEach(li => { li.hidden = !!$('gu').value && li.dataset.gu !== $('gu').value; list.append(li); }); };
    list.addEventListener('click', async e => { const b = e.target.closest('[data-add]'); if (!b) return; await ready;
      const k = b.dataset.add; if (keys.includes(k)) { if (keys.length > 1) keys = keys.filter(x => x !== k); } else add(k); paint(); });
  }

  if ($('q')) {
    const norm = s => s.replace(/\s|\(.*?\)|주식회사|㈜/g, '').toLowerCase();
    let mine = 0;
    // 고른 세 곳이 차례로 떠오르게 하고 그 자리로 내려간다
    const show = () => { board.className = 'fresh'; $('q').blur(); $('where').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
    const region = (r, by = 'pick') => { settle(r, by); keys = [...r.top]; auto = [...keys]; mine = 1; o.pick = {}; o.who = {}; o.id = ''; o.full = []; o.note = ''; paint(); const [a, ...b] = r.why.split('. '); $('where').innerHTML = `<b>${esc(r.name)}: ${much(a.replace(/\.$/, ''))}</b> ${esc(b.join('. '))} <a href="${r.slug}.html">${esc(r.name)} 전체 보기</a>`; $('hits').replaceChildren(); $('q').value = ''; show(); };
    $('q').addEventListener('input', async () => {
      if (!data && $('q').value) $('hits').innerHTML = '<p>장례식장 목록을 불러오는 중입니다.</p>';
      await ready; const v = norm($('q').value); if (!v) return $('hits').replaceChildren();
      const rs = data.regions.filter(r => (norm(r.name) + ' ' + r.ask).includes(v)).sort((a, b) => a.name.includes(' ') - b.name.includes(' ')).slice(0, 4), hs = data.halls.filter(h => [h.n, ...h.x].some(n => norm(n).includes(v)) || norm(h.g).includes(v)).sort((a, b) => (b.c?.[0] || 0) - (a.c?.[0] || 0)).slice(0, 8 - rs.length);
      $('hits').innerHTML = rs.map(r => `<button type="button" data-r="${r.slug}">${esc(r.name)} 세 곳 비교하기</button>`).join('') + hs.map(h => `<button type="button" data-h="${h.k}"><b>${esc(h.n)}</b> ${esc(h.g)}</button>`).join('') || '<p>맞는 지역이나 장례식장이 없습니다. 이름을 짧게 줄이거나 시·군·구 이름을 넣어 보세요.</p><button type="button" data-all>조사한 지역 모두 보기</button>';
    });
    $('hits').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if ('all' in b.dataset) { const d = document.querySelector('main>.all'); d.open = true; return d.scrollIntoView(); }
      if (b.dataset.r) return region(data.regions.find(r => r.slug === b.dataset.r));
      const h = hall.get(b.dataset.h);
      // 처음 고른 곳은 같은 시도에서 AI가 많이 말한 두 곳과 바로 나란히 놓는다
      if (!mine++) { keys = [h.k]; auto = data.halls.filter(x => x !== h && x.g.split(' ')[0] === h.g.split(' ')[0] && x.r.length && x.p).sort((a, b) => (b.g === h.g) - (a.g === h.g) || (b.c?.[0] || 0) - (a.c?.[0] || 0)).slice(0, 2).map(x => x.k); keys.push(...auto); } else add(h.k);
      settle(data.regions.filter(r => r.all.includes(h.k)).sort((a, b) => a.all.length - b.all.length)[0], 'pick');
      paint(); $('hits').replaceChildren(); $('q').value = '';
      $('where').textContent = auto.some(a => keys.includes(a)) ? '고른 곳을 같은 구나 시도에서 요금과 주차가 공개된 두 곳과 나란히 놓았습니다. 더 찾으면 그곳으로 바뀝니다.' : '고른 세 곳입니다.'; });
    // 바로 보기: 자료가 있으면 이 화면에서 바로 펼치고, 아직이면 그 지역 화면으로 간다
    document.querySelector('.quick').addEventListener('click', e => { const a = e.target.closest('[data-quick]'); if (!a || !data) return; e.preventDefault(); region(data.regions.find(r => r.slug === a.dataset.quick)); });
    document.querySelector('main>.all').addEventListener('click', e => { const s = e.target.closest('nav a')?.getAttribute('href').replace('.html', ''), r = data?.regions.find(r => r.slug === s); if (r) settle(r, 'pick'); });

    // 첫 화면의 지역: 직접 고른 지역 → 허용한 위치에서 가까운 지역 → 예시(수원)
    // 위치 허용은 단추를 눌렀을 때만 묻는다. 이 브라우저에는 지역 이름만 남기고 좌표는 남기지 않는다
    function settle(r, by) { if (r) try { localStorage.setItem('home', JSON.stringify({ s: r.slug, by })); } catch {} }
    const forget = () => { try { localStorage.removeItem('home'); } catch {} };
    // 장례식장 좌표는 없다. 조사한 지역의 시·구청 부근 좌표로 가장 가까운 지역을 고른다. → { r, d } 또는 { say }
    const locate = async timeout => {
      try {
        const p = await new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, no, { timeout, maximumAge: 6e5 }) : no()); await ready;
        const km = r => Math.hypot((r.lat - p.coords.latitude) * 111, (r.lon - p.coords.longitude) * 89), r = [...data.regions].sort((a, b) => km(a) - km(b))[0], d = Math.round(km(r));
        return d > 40 ? { far: 1, say: `가까운 조사 지역이 없습니다. 가장 가까운 곳은 ${r.name}(약 ${d}km)입니다.` } : { r, d };
      } catch (e) { return { off: e?.code === 1, say: e?.code === 1 ? '위치 권한이 꺼져 있습니다. 브라우저 설정에서 허용하거나 지역 이름을 넣어 주세요.' : '위치를 읽지 못했습니다. 지역 이름을 넣어 주세요.' }; }
    };
    const demo = $('demo'), NEAR = d => `접속한 위치에서 가장 가까운 조사 지역입니다.${d > 5 ? ` 시·구청까지 약 ${d}km입니다.` : ''}`;
    // 고르기 전의 화면이라 주소와 "지난번에 보던 비교"는 바꾸지 않는다. 그사이 사람이 고르거나 눌렀으면 그대로 둔다
    const front = (r, say, here) => { if (!demo.isConnected) return;
      if (keys.join() !== r.top.join()) { keys = [...r.top]; auto = [...keys]; board.innerHTML = compare(keys.map(k => hall.get(k)), o); }
      demo.querySelector('h2').textContent = `${josa(r.ask, '이라면/라면')} 이 세 곳`; $('spot').textContent = say; $('here').hidden = !!here;
      demo.querySelector('.sub').innerHTML = `<a href="${r.slug}.html">${esc(r.ask)} 전체 보기</a> <a href="${Q(r.slug)}">AI 답 원문</a>${wk(r.w)}`; };
    const opening = async () => {
      if (url.search) return;
      let was; try { was = JSON.parse(localStorage.getItem('home')); } catch {}
      let may; try { may = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch {}
      if (!was && may !== 'granted') return; // 처음 온 사람: 수원 예시 그대로
      const sample = say => { const r = data.regions.find(r => r.slug === demo.dataset.r); front(r, `${say}예시로 ${josa(r.ask, '을/를')} 보여 드립니다.`); };
      demo.classList.add('seek');
      try { await ready;
        const old = data.regions.find(r => r.slug === was?.s);
        if (old && was.by === 'pick') return front(old, '지난번에 고른 지역입니다.');
        if (may === 'denied') { forget(); return sample('위치 권한이 꺼져 있어 '); }
        if (old) { front(old, '지난번 위치로 찾은 지역입니다.'); demo.classList.remove('seek'); }
        if (may !== 'granted') return;
        const l = await locate(4000);
        if (!demo.isConnected) return;
        if (l.r) { settle(l.r, 'here'); front(l.r, NEAR(l.d), true); } else if (l.far) { forget(); sample(l.say + ' '); } else if (!old) sample('위치를 읽지 못해 ');
      } catch {} finally { demo.classList.remove('seek'); }
    };
    opening();
    const ask = async e => {
      const out = e.target.id === 'here' ? $('spot') : $('where'); out.textContent = '위치를 찾는 중입니다.';
      const l = await locate(8000);
      if (!l.r) { out.textContent = l.say + (l.far ? ' 시·군·구나 장례식장 이름을 넣어 주세요.' : ''); return; }
      region(l.r, 'here'); $('where').prepend(NEAR(l.d) + ' '); };
    $('near').addEventListener('click', ask); $('here').addEventListener('click', ask);
    $('other').addEventListener('click', () => $('q').focus());
  }
}
