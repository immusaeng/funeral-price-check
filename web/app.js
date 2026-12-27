// 모든 화면 공용: 비교판, 검색, 내 위치, 가족에게 보내기
import { compare, dot, preview, counted, guide, talk, fwd, line, esc, josa, much, thrift, OPT, CARS } from './compare.mjs';
const $ = id => document.getElementById(id), root = document.body.dataset.root;
fetch(root + 'status.json', { cache: 'no-store' }).then(r => r.json()).then(s => {
  if (s.ok) return;
  $('fail').textContent = `${s.date} 자동 갱신에서 ${s.reason}에 실패했습니다. 지금 보이는 AI 답은 ${document.body.dataset.got}에 받은 자료입니다.`; $('fail').hidden = false;
}).catch(() => {});
$('stale').hidden = Date.now() - Date.parse(document.body.dataset.week) <= 10 * 864e5;

const send = async (b, text, url) => {
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); b.textContent = '복사했습니다. 붙여 넣어 보내세요'; } }
  catch (e) { if (e.name !== 'AbortError') prompt('아래 내용을 복사해 보내세요', text + ' ' + url); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-share]'); if (b) send(b, b.dataset.share, location.href); });

// 긴 묶음이 위에서 닫히면 방금 연 묶음이 화면 위로 밀려난다. 제목이 보이는 자리로 되돌린다
document.addEventListener('click', e => { const d = e.target.closest('.fold>summary')?.parentElement; if (d) setTimeout(() => { if (d.open && d.getBoundingClientRect().top < 0) d.scrollIntoView(); }); });

if ($('board')) {
  const board = $('board'), url = new URL(location.href), o = { ...OPT, pick: {}, memo: {}, full: [], g: {}, shared: url.searchParams.get('s') === '1' };
  if (['2', '3'].includes(url.searchParams.get('d'))) o.days = +url.searchParams.get('d');
  if (['30', '50', '80'].includes(url.searchParams.get('r'))) o.room = +url.searchParams.get('r');
  if (CARS.includes(+url.searchParams.get('n'))) o.cars = +url.searchParams.get('n');
  let keys = board.dataset.keys.split(','), hall = new Map(), data;
  // 전화로 들은 답은 서버로 가지 않는 # 뒤에 담는다
  // #m=답&f=정한 곳&x=빈 방이 없어 뺀 곳
  const memo = () => { const m = keys.map(k => (o.memo[k] || []).join('|')); const p = [m.some(x => x.replace(/\|/g, '')) && 'm=' + encodeURIComponent(m.join('_')), keys.includes(o.final) && 'f=' + o.final, o.full.length && 'x=' + o.full.map(h => h.k).join(',')].filter(Boolean); return p.length ? '#' + p.join('&') : ''; };
  const save = () => {
    const p = new URLSearchParams({ c: keys.join(','), d: o.days, r: o.room, n: o.cars, ...(Object.keys(o.pick).some(k => keys.includes(k)) ? { p: keys.map(k => o.pick[k] ?? '').join(',') } : {}) });
    const q = '?' + p.toString().replaceAll('%2C', ',') + memo();
    history.replaceState(null, '', q); try { localStorage.setItem('last', q); } catch {}
  };
  const paint = (focus) => {
    const open = new Set([...board.querySelectorAll('details[open]')].map(d => d.id));
    document.querySelector('.less')?.remove(); $('demo')?.replaceWith(board); // 고른 뒤에는 예시 접힘을 푼다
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
    const ans = x => o.memo[x]?.[0]?.trim(), rest = keys.filter(x => x !== k && ans(x) !== '없음'), calls = rest.filter(x => !ans(x)), left = (calls.length ? calls : rest).map(x => hall.get(x));
    if (left.length) return [thrift(left, o.room)[0] || left[0], null, left.length];
    const h = hall.get(k), here = r => keys.filter(x => r.all.includes(x)).length, slug = document.body.dataset.region, r = data.regions.filter(r => r.all.includes(k)).sort((a, b) => (b.slug === slug) - (a.slug === slug) || here(b) - here(a))[0];
    const pool = r ? r.all.map(x => hall.get(x)) : data.halls.filter(x => x.g.split(' ')[0] === h.g.split(' ')[0]);
    return [thrift(pool.filter(x => !keys.includes(x.k) && !o.full.includes(x) && x !== h), o.room)[0], r, 0];
  };
  const swap = k => {
    const h = hall.get(k), [next, r, left] = nextOf(k);
    if (o.final === k) o.final = null;
    o.full = [...o.full.filter(x => x !== h), h];
    delete swapped[k];
    if (left) { keys = keys.filter(x => x !== k); o.note = `${josa(h.z, '을/를')} 뺐습니다. 남은 후보 ${next.z}에 전화해 보세요.`; return next; }
    if (next) { keys = keys.map(x => x === k ? next.k : x); swapped[k] = next.k; } else if (keys.length > 1) keys = keys.filter(x => x !== k);
    o.note = next ? `${josa(h.z, '을/를')} 빼고 ${r ? r.name : h.g.split(' ')[0]}에서 다음으로 덜 드는 ${josa(next.z, '을/를')} 넣었습니다.` : `이 지역에는 ${h.z} 대신 넣을 곳이 더 없습니다.`;
    return next;
  };
  const back = k => { const h = hall.get(k); o.full = o.full.filter(x => x !== h); o.note = ''; if (keys.includes(k)) return; if (keys.includes(swapped[k])) keys = keys.map(x => x === swapped[k] ? k : x); else add(k); };
  // 다시 열 때 알리는 한 줄: 저장한 곳이 이번 주 AI 답에 새로 나왔거나 빠졌는지, 없으면 그 지역에서 몇 곳이 바뀌었는지
  const news = q => {
    const ks = (new URLSearchParams(q.split('#')[0]).get('c') || '').split(','), r = data?.regions.filter(r => r.mv && ks.every(k => r.all.includes(k))).sort((a, b) => a.all.length - b.all.length)[0]; if (!r) return '';
    const z = l => l.map(k => hall.get(k).z).join(', '), i = r.mv.in.filter(k => ks.includes(k)), x = r.mv.out.filter(k => ks.includes(k)), two = (a, b) => [a, b].filter(Boolean).join(', ');
    return `이번 주(${dot(document.body.dataset.week)}) ` + (i.length + x.length ? `저장한 곳 중 ${two(i.length && `${josa(z(i), '이/가')} 주간 기록에 새로 나옴`, x.length && `${josa(z(x), '이/가')} AI 답에서 빠짐`)}` : r.mv.in.length + r.mv.out.length ? `저장한 곳은 그대로, ${r.name}에서 ${two(r.mv.in.length && `기록에 새로 나온 곳 ${r.mv.in.length}곳`, r.mv.out.length && `AI 답에서 빠진 곳 ${r.mv.out.length}곳`)}` : `${r.name} AI 답에서 달라진 곳 없음`);
  };
  // 미리 알아 두기: 이 브라우저에만 남는다. 열 때마다 새 자료로 다시 계산된다
  const kept = () => { try { return JSON.parse(localStorage.getItem('kept')) || []; } catch { return []; } };
  const drawKept = () => { const l = kept(); if ($('kept-list')) $('kept-list').innerHTML = l.map((x, i) => `<li><a href="index.html${esc(x.q)}">${esc(x.t)}</a><span class="sub">${esc(x.n)}. ${esc(x.d)} 저장${news(x.q) ? `<b class="news">${esc(news(x.q))}</b>` : ''}</span><button type="button" data-unkeep="${i}" aria-label="${esc(x.t)}, 저장한 것 지우기">지우기</button></li>`).join(''); };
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
  if ($('last') && last && !url.search) { $('last').firstElementChild.href = 'index.html' + last; $('last').hidden = false; }
  const slow = setTimeout(() => { $('fail').textContent = '전국 자료를 불러오는 중입니다. 지금 보이는 비교는 그대로 쓸 수 있습니다.'; $('fail').hidden = false; }, 3000);
  const ready = fetch(root + 'halls.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => {
    clearTimeout(slow); if ($('fail').textContent.startsWith('전국')) $('fail').hidden = true;
    data = d; o.fires = d.fires; hall = new Map(d.halls.map(h => [h.k, h])); drawKept(); if ($('last') && !$('last').hidden) $('last').lastElementChild.textContent = news(last);
    const c = (url.searchParams.get('c') || '').split(',').filter(k => hall.has(k)).slice(0, 3);
    if (c.length) { keys = c; auto = []; (url.searchParams.get('p') || '').split(',').forEach((v, i) => { if (v !== '' && hall.get(c[i])?.r[+v]) o.pick[c[i]] = +v; }); const hash = new URLSearchParams(url.hash.slice(1)); if (c.includes(hash.get('f'))) o.final = hash.get('f'); o.full = (hash.get('x') || '').split(',').filter(k => hall.has(k) && !c.includes(k)).map(k => hall.get(k)); try { (hash.get('m') || '').split('_').forEach((m, i) => { if (m && c[i]) o.memo[c[i]] = m.split('|').slice(0, 6).map(x => x.slice(0, 24)); }); } catch {} if ($('where')) $('where').textContent = `저장된 비교를 열었습니다. ${o.shared ? '' : news(url.search)}`; }
    if (url.search) paint();
  });
  ready.catch(() => { clearTimeout(slow); $('fail').innerHTML = '전국 자료를 불러오지 못했습니다. 지금 보이는 비교는 볼 수 있지만 다른 곳으로 바꿀 수 없습니다. <button type="button" onclick="location.reload()">다시 불러오기</button>'; $('fail').hidden = false; $('hits')?.replaceChildren(); });

  // 통화 중 화면: 질문 하나씩 크게, 답은 단추로. 적은 답은 아래 메모 칸과 같은 곳에 담긴다
  const box = document.createElement('dialog'); box.id = 'talk'; box.setAttribute('aria-label', '통화하면서 적기'); document.body.append(box);
  let on, step;
  const put = v => { (o.memo[on] ||= Array(6).fill(''))[step === 6 ? 5 : step - 1] = v.replace(/[|_]/g, ' ').trim(); save(); };
  const go = n => { step = n; box.innerHTML = talk(hall.get(on), o, step, ...(step === 2 ? nextOf(on) : [])); box.scrollTop = 0; box.querySelector('h2').focus({ preventScroll: true }); };
  const openTalk = (k, n) => { on = k; if (!box.open) box.showModal(); go(n); };
  box.addEventListener('close', () => { paint(); const m = $('memo-' + on); if (m) for (const x of board.querySelectorAll('.memo')) x.open = x === m; });
  box.addEventListener('submit', e => { e.preventDefault(); put(e.target.querySelector('input').value); go(fwd(step)); });
  box.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-go],[data-swap]'); if (!b) return;
    if (b.dataset.a) { put(b.dataset.a); return go(b.dataset.a === '없음' && step === 1 ? 2 : fwd(step)); }
    if ('swap' in b.dataset) { const n = swap(on); return n ? openTalk(n.k, 0) : box.close(); }
    const g = b.dataset.go; if (g === 'x') return box.close();
    if (g === 'pick') { o.final = o.final === on ? null : on; save(); return go(step); }
    if (g === 'send') return send(b, line(hall.get(on), o), link());
    go(+g); });
  board.addEventListener('click', async e => {
    const s = e.target.closest('button[data-set]'), d = e.target.closest('[data-drop]'), k = e.target.closest('[data-pick]'), full = e.target.closest('[data-full]'), b = e.target.closest('[data-back]');
    if (e.target.id === 'send') return send(e.target, (o.final && hall.get(o.final) ? `정한 곳: ${hall.get(o.final).n}. ` : '장례식장을 비교해 봤어요. 함께 보고 정해요. ') + keys.map(k => hall.get(k)?.n).filter(Boolean).join(', '), link());
    if (e.target.id === 'invite') { const f = hall.get(o.final); return send(e.target, guide(f, o.g), new URL(root + 'h/' + f.k + '.html', location.href).href); }
    const c = e.target.closest('[data-call]'); if (c) { await ready; return openTalk(c.dataset.call, c.matches('a') ? 1 : 0); } // 전화 링크는 그대로 걸린다
    if (e.target.id === 'keep') { await ready; save(); return keep(e.target); }
    if (!s && !d && !k && !full && !b) return; await ready;
    if (full) { const n = swap(full.dataset.full); paint(); const m = n && $('memo-' + n.k); if (m) { for (const x of board.querySelectorAll('.memo')) x.open = x === m; } board.querySelector('.gone')?.scrollIntoView({ block: 'nearest' }); return; }
    if (b) { back(b.dataset.back); return paint(); }
    if (k) { o.final = o.final === k.dataset.pick ? null : k.dataset.pick; return paint(`.memo [data-pick="${k.dataset.pick}"]`); }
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
    const region = r => { keys = [...r.top]; auto = [...keys]; mine = 1; o.pick = {}; o.full = []; o.note = ''; paint(); const [a, ...b] = r.why.split('. '); $('where').innerHTML = `<b>${esc(r.name)}: ${much(a.replace(/\.$/, ''))}</b> ${esc(b.join('. '))} <a href="${r.slug}.html">${esc(r.name)} 전체 보기</a>`; $('hits').replaceChildren(); $('q').value = ''; show(); };
    $('q').addEventListener('input', async () => {
      if (!data && $('q').value) $('hits').innerHTML = '<p>장례식장 목록을 불러오는 중입니다.</p>';
      await ready; const v = norm($('q').value); if (!v) return $('hits').replaceChildren();
      const rs = data.regions.filter(r => (norm(r.name) + ' ' + r.ask).includes(v)).sort((a, b) => a.name.includes(' ') - b.name.includes(' ')).slice(0, 4), hs = data.halls.filter(h => [h.n, ...h.x].some(n => norm(n).includes(v)) || norm(h.g).includes(v)).sort((a, b) => (b.c?.[0] || 0) - (a.c?.[0] || 0)).slice(0, 8 - rs.length);
      $('hits').innerHTML = rs.map(r => `<button type="button" data-r="${r.slug}">${esc(r.name)} 세 곳 비교하기</button>`).join('') + hs.map(h => `<button type="button" data-h="${h.k}"><b>${esc(h.n)}</b> ${esc(h.g)}</button>`).join('') || '<p>맞는 지역이나 장례식장이 없습니다. 이름을 짧게 줄이거나 시·군·구 이름을 넣어 보세요.</p>';
    });
    $('hits').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.r) return region(data.regions.find(r => r.slug === b.dataset.r));
      const h = hall.get(b.dataset.h);
      // 처음 고른 곳은 같은 시도에서 AI가 많이 말한 두 곳과 바로 나란히 놓는다
      if (!mine++) { keys = [h.k]; auto = data.halls.filter(x => x !== h && x.g.split(' ')[0] === h.g.split(' ')[0] && x.r.length && x.p).sort((a, b) => (b.g === h.g) - (a.g === h.g) || (b.c?.[0] || 0) - (a.c?.[0] || 0)).slice(0, 2).map(x => x.k); keys.push(...auto); } else add(h.k);
      paint(); $('hits').replaceChildren(); $('q').value = '';
      $('where').textContent = auto.some(a => keys.includes(a)) ? '고른 곳을 같은 구나 시도에서 요금과 주차가 공개된 두 곳과 나란히 놓았습니다. 더 찾으면 그곳으로 바뀝니다.' : '고른 세 곳입니다.'; });
    // 장례식장 좌표는 없다. 조사한 지역의 시·구청 부근 좌표로 가장 가까운 지역을 고른다
    $('near').addEventListener('click', () => {
      const fail = e => { $('where').textContent = e?.code === 1 ? '위치 권한이 꺼져 있습니다. 브라우저 설정에서 허용하거나 지역 이름을 넣어 주세요.' : '위치를 읽지 못했습니다. 지역 이름을 넣어 주세요.'; };
      if (!navigator.geolocation) return fail();
      $('where').textContent = '위치를 찾는 중입니다.';
      navigator.geolocation.getCurrentPosition(async p => { await ready;
        const km = r => Math.hypot((r.lat - p.coords.latitude) * 111, (r.lon - p.coords.longitude) * 89), r = [...data.regions].sort((a, b) => km(a) - km(b))[0], d = Math.round(km(r));
        if (d > 40) { $('where').textContent = `가까운 조사 지역이 없습니다. 가장 가까운 곳은 ${r.name}(약 ${d}km)입니다. 시·군·구나 장례식장 이름을 넣어 주세요.`; return; }
        region(r); $('where').prepend(`내 위치에서 가장 가까운 조사 지역입니다(시·구청까지 약 ${d}km). `); }, fail, { timeout: 8000 });
    });
  }
}
