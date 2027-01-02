// 세 곳 나란히 보기. build.mjs(첫 HTML)와 app.js(고를 때마다)가 같은 함수를 쓴다
// 장례식장 h: { k, n 이름, z 짧은 이름, g 지역, a 주소, t 전화, r [[호실, 하루 요금, 평|0]], e 요금 안내, l 주민 요금 안내, i 분향실 값만 있으면 1, o 주민 요금만 있으면 1, p 주차|null, b 빈소 수, f [식당, 매점, 유족대기실, 장애인편의], m 안치 하루, s 육개장 1인분,
//   q [[AI, 말, 갈래, 0 좋은 말|1 아쉬운 말|2 사실만, 질문]], c [부른 AI, 물은 AI, 주소, 측정일, GenRank.com에 이름이 나뉘어 있으면 [[이름, 주소]]]|null, v 방문자 리뷰 주소, w [[AI, 주차 대수, 질문]], u [[AI, 하루 빈소료, avg|min, 질문]], j [지역 질문 주소, AI 수] (물었지만 말하지 않은 곳),
//   d 근거로 붙인 주소 { s 함께 붙인 사이트 이름, t 그 주소, n 함께 붙인 AI 수, l [[AI, 함께 붙인 주소|'', 붙인 사이트 수]] },
//   hp 병원 장례식장이면 1, y 빈소 말고 드는 돈(모양은 extra.mjs 머리말) }
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const won = n => n >= 10000 ? (Math.round(n / 1000) / 10).toLocaleString('ko-KR') + '만 원' : n.toLocaleString('ko-KR') + '원';
// 그 말이 나온 GenRank.com 질문 화면
// 지역의 차이 금액을 크게: '…곳보다 48만 원 덜 드는 곳이…'
export const much = s => esc(s).replace(/보다 ([\d.,]+(?:만 )?원) /, '보다 <strong class="much">$1</strong> ');
export const Q = slug => 'https://www.genrank.com/ko-kr/q/services-care-funeral--' + slug;
export const day = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
// AI에서 온 숫자와 말 옆에는 언제나 측정 주를 적는다
export const dot = d => `${+d.slice(5, 7)}.${+d.slice(8)} 측정`;
export const wk = d => d ? ` <small class="wk">${dot(d)}</small>` : '';
export const CARS = [30, 50, 100];
export const EAT = [50, 100, 200];
export const OPT = { days: 2, room: 50, cars: 50, eat: 100, memo: {} };
// 주차장은 다른 빈소와 나눠 쓴다. 모든 빈소가 찼을 때 한 곳에 돌아오는 칸
export const share = h => h.p != null && h.b ? Math.floor(h.p / h.b) : null;
// 고른 크기에 가장 가까운 방. 평수를 적지 않은 곳은 요금 순서로 작은·중간·큰 방을 고른다
export const roomOf = (h, o) => {
  if (!h.r.length) return null;
  if (o.pick?.[h.k] != null) return h.r[o.pick[h.k]];
  const sized = h.r.filter(r => r[2]);
  return sized.length ? sized.reduce((a, b) => Math.abs(b[2] - o.room) < Math.abs(a[2] - o.room) ? b : a) : h.r[o.room === 30 ? 0 : o.room === 80 ? h.r.length - 1 : (h.r.length - 1) >> 1];
};
export const cost = (h, o) => { const r = roomOf(h, o); return r && r[1] * o.days; };
// 방 크기가 같아야 견줄 수 있다. 고른 크기(50평)에 가장 가까운 방이 앞뒤 10평 안(40~60평)인 곳만 서로 견준다 → 그 방의 하루 요금, 아니면 0
export const near = (h, room = OPT.room) => { const x = !h.i && !h.o && roomOf(h, { room }); return x && x[2] && Math.abs(x[2] - room) <= 10 ? x[1] : 0; };
// 덜 드는 순서. 크기가 맞는 방이 있는 곳 먼저, 같은 값이면 주차가 넉넉한 곳
export const thrift = (hs, room) => hs.filter(h => h.r.length && !h.i && !h.o).sort((a, b) => !near(a, room) - !near(b, room) || (near(a, room) ? near(a, room) - near(b, room) : a.r[0][1] - b.r[0][1]) || (share(b) || 0) - (share(a) || 0));
const has = (s, last) => { const c = s.replace(/\(.*?\)|\s/g, '').at(-1).charCodeAt(0) - 0xac00; return c >= 0 && c % 28 ? last[0] : last[1]; };
export const josa = (s, pair) => s + has(s, pair.split('/'));

export function blocks(n, max) { // 한 칸이 10만 원. 아래에서 위로 쌓는다
  const rows = Math.max(1, Math.ceil(max / 5)), full = Math.floor(n), part = n - full;
  let out = '';
  for (let i = 0; i < Math.ceil(n); i++) { const w = i < full ? 18.4 : Math.max(1, 18.4 * part); out += `<rect x="${i % 5 * 20 + .8}" y="${(rows - 1 - Math.floor(i / 5)) * 11 + .8}" width="${w.toFixed(1)}" height="9.4" rx="1.4"/>`; }
  return `<svg class="won" viewBox="0 0 100 ${rows * 11}" aria-hidden="true">${out}</svg>`;
}
const CAR = (x, y, c) => `<use href="#car" x="${x}" y="${y}" class="${c}"/>`;
export function lot(park, cars, tall) { // 한 칸이 차 한 대. 100칸까지만 그린다
  const slots = Math.min(park, 100), rows = Math.ceil(slots / 10), over = Math.max(0, cars - park), or = Math.ceil(over / 10), H = tall * 17 + 4;
  let out = '';
  for (let i = 0; i < slots; i++) out += `<path d="M${i % 10 * 10 + .5} ${Math.floor(i / 10) * 17 + 1}v14"/>` + (i < cars ? CAR(i % 10 * 10 + 1.6, Math.floor(i / 10) * 17 + 2, 'in') : '');
  for (let i = 0; i < over; i++) out += CAR(i % 10 * 10 + 1.6, rows * 17 + 6 + Math.floor(i / 10) * 17, 'out');
  return `<svg class="lot" viewBox="0 0 100 ${H}" aria-hidden="true"><rect class="ground" width="100" height="${rows * 17}" rx="1.5"/>${out}</svg>`;
}
export const height = (h, cars) => share(h) == null ? 0 : Math.ceil(Math.min(share(h), 100) / 10) + Math.ceil(Math.max(0, cars - share(h)) / 10);
const F = ['식당', '매점', '유족 대기실', '장애인 편의시설'];

const SPAN = { 2: '삼일장', 3: '사흘 치' }, LONG = o => o.days === 2 ? '이틀' : '사흘';
// 공개된 값의 합계 한 줄. 요금이 있는 곳들이 모두 공개한 항목만 더해야 견줄 수 있다. 음식은 육개장 100그릇(가장 낮은 값)
export const sum = (hs, o) => { const l = hs.filter(h => cost(h, o)); if (!l.length) return ''; const m = l.every(h => h.m), s = l.every(h => h.s), off = [!m && '안치료', !s && '음식값'].filter(Boolean).join('와 ');
  return `<p class="sum">${m || s ? `<b>${['빈소', m && '안치', s && '육개장 100그릇'].filter(Boolean).join(' + ')} 합계(${LONG(o)}):</b> ${l.map(h => `${esc(h.z)} ${won(cost(h, o) + (m ? h.m * o.days : 0) + (s ? h.s * 100 : 0))}`).join(', ')}.${m || s ? ` ${[m && '안치료', s && '음식값'].filter(Boolean).join('와 ')}까지 더한 값이라 빈소 요금만 견준 차이와 다릅니다.` : ''}${off ? ` ${josa(off, '은/는')} 공개하지 않은 곳이 있어 뺐습니다.` : ''} 총 장례비는 아닙니다.` : '안치료와 음식값을 공개하지 않은 곳이 있어 합계를 내지 않았습니다.'}</p>`; };
// 두 금액의 차이. 화면에 보이는 값끼리 뺀 것과 같도록 천 원 단위로 맞춘 뒤 뺀다
const r1 = n => Math.round(n / 1000) * 1000;
export const apartWon = (a, b) => won(Math.abs(r1(a) - r1(b)));
console.assert(apartWon(1000000, 837500) === '16.2만 원');
// 묶음 제목 아래 한 줄. 이름을 들어 모자란다고 말하지 않는다
export function notes(hs, o) {
  const priced = hs.filter(h => cost(h, o)).sort((a, b) => cost(a, o) - cost(b, o)), lo = priced[0], hi = priced.at(-1), parked = hs.filter(h => share(h) != null && !torn(h)), ok = parked.filter(h => share(h) >= o.cars).length;
  return {
    cost: priced.length < 2 ? '요금이 공개된 곳이 두 곳이 안 됩니다.' : cost(lo, o) === cost(hi, o) ? '공개된 요금이 같습니다.' : apart(hs, o) === 2 ? '방 크기를 적지 않은 곳이 있어 요금 차이는 참고만 하세요.' : apart(hs, o) ? `방 크기가 많이 다릅니다. 평당으로는 ${josa([...priced].sort((a, b) => per(a, o) - per(b, o))[0].z, '이/가')} 가장 적게 듭니다.` : `${hi.z} ${roomOf(hi, o)[2]}평 방이 ${lo.z} ${roomOf(lo, o)[2]}평 방보다 ${apartWon(cost(hi, o), cost(lo, o))} 더 듭니다.`,
    cars: !parked.length ? '주차 대수를 믿고 견줄 곳이 없습니다. 전화로 물어보세요.' : `빈소마다 고르게 나눈 몫이 차 ${o.cars}대에 닿는 곳은 ${parked.length < hs.length ? '견줄 수 있는 ' : ''}${parked.length}곳 중 ${ok}곳입니다.${parked.some(h => h.hp) ? ' 병원은 다른 이용객과 함께 써서 더 적을 수 있습니다.' : ''}`,
  };
}
const per = (h, o) => { const r = roomOf(h, o); return r?.[2] ? r[1] / r[2] : 0; }; // 평당 하루 요금
// 0 견줄 만함, 1 방 크기가 1.5배 넘게 다름, 2 평수를 적지 않은 곳이 있음. 0이 아니면 차액을 내세우지 않는다
const apart = (hs, o) => { const s = hs.map(h => roomOf(h, o)).filter(Boolean), z = s.map(r => r[2]).filter(Boolean); return s.length < 2 ? 0 : z.length < s.length ? 2 : Math.max(...z) / Math.min(...z) > 1.5 ? 1 : 0; };
// 말의 성격: 0 좋게, 1 아쉽게, 2 평가 없이 알려 줌
const COUNT = ['좋게', '아쉽게', '안내'];
// 같은 말이 두 갈래에 걸리면 한 문장으로 묶는다 → [[AI, 말, 질문, [[갈래, 0|1|2]]]]. 좋은 말, 사실, 아쉬운 말 순서
export const phrases = q => { const m = new Map(); for (const [ai, text, tag, bad, slug] of q) (m.get(text) || m.set(text, [ai, text, slug, []]).get(text))[3].push([tag, bad]);
  const rank = p => p[3].some(t => t[1] === 1) ? 2 : p[3].every(t => t[1] === 2) ? 1 : 0; return [...m.values()].sort((a, b) => rank(a) - rank(b)); };
const sour = p => p[3].some(t => t[1] === 1);
export const quote = ([ai, text, slug], d) => `<blockquote><p>“${esc(text)}”</p><cite><a href="${Q(slug)}">${esc(ai)}의 답</a>${wk(d)}</cite></blockquote>`;
// 처음에는 좋은 말이나 사실을 보이고, 아쉬운 말은 접어 둔다
export const said = (h, n = 1) => { const p = phrases(h.q), good = p.filter(x => !sour(x)), bad = p.filter(sour), put = x => quote(x, h.c?.[3]), fold = (id, t, l) => l.length ? `<details class="how" id="${id}-${h.k}"><summary>${t} ${l.length}문장 보기</summary>${l.map(put).join('')}</details>` : '';
  return p.length ? `<p class="sub">AI ${new Set(h.q.map(q => q[0])).size}개의 답에서 옮긴 ${p.length}문장</p>${good.slice(0, n).map(put).join('')}${fold('more', '다른 말', good.slice(n))}${fold('sour', '아쉬운 점', bad)}` : `<p class="sub">${h.c ? 'AI가 이름만 말하고 다른 설명은 하지 않았습니다.' : h.j ? 'AI가 말하지 않은 곳이라 옮길 말이 없습니다.' : 'AI에 묻지 않은 지역이라 옮길 말이 없습니다.'}</p>`; };
// AI가 숫자로 말한 것을 정부 자료와 견준다 → [{ k, ai, said, real, v 판정, ok, na 판정할 수 없음, wide 요금 폭, q 질문 }]. 1건은 'AI 하나가 장례식장 한 곳을 두고 말한 숫자 하나'다
// AI가 말한 평균 빈소료는 요금표 방들의 하루 요금 평균과 먼저 견준다. 평균이 10% 넘게 다르면 가장 낮은 방~높은 방 사이인지 보고, 벗어나면 이틀 치로도 견줘 본다
// 판정: 같음 / 비슷함(주차는 20대 또는 20%, 빈소료는 10% 안) / 정부 요금 범위 안 / 판정할 수 없음(그 범위가 2배를 넘거나 이틀 치로는 맞을 때) / 다름. 요금을 환산했거나 방 절반이 빠진 요금표로는 견주지 않는다
export const RULE = '숫자가 똑같으면 "같음"입니다. 주차는 20대 또는 20% 안, 빈소료는 10% 안에서 차이 나면 "비슷함"이고 그보다 크면 "다름"입니다. AI가 방 크기 없이 평균 빈소료만 말하면 정부 요금표에 있는 방들의 하루 요금 평균과 견줍니다. 평균과 10% 넘게 달라도 가장 낮은 방과 가장 높은 방 사이면 "정부 요금 범위 안"이고, 그 두 방의 요금이 2배 넘게 벌어지면 "판정할 수 없음"입니다. 범위를 벗어나면 이틀 치로도 견줘 보고, 이틀 치로도 맞지 않을 때만 "다름"입니다.';
export const checks = h => { const lo = h.r[0]?.[1], hi = h.r.at(-1)?.[1], n = x => x.toLocaleString() + '대', mean = h.r.reduce((s, r) => s + r[1], 0) / h.r.length;
  const average = w => { const d = Math.abs(w - mean); return d <= mean * .1 ? { ok: true, v: won(w) === won(mean) ? '같음' : `비슷함(${apartWon(w, mean)} 차)` } : (w < lo * .9 || w > hi * 1.1) && w >= lo * 1.8 && w <= hi * 2.2 ? { ok: true, na: true, two: true, v: '판정할 수 없음' } : judge(w, lo, hi, (w < lo ? lo : hi) * .1, (e, x) => apartWon(mean, x)); };
  const judge = (w, a, b, tol, gap) => { const e = w < a ? a : w > b ? b : w; return e !== w ? { ok: Math.abs(e - w) <= tol, v: `${Math.abs(e - w) <= tol ? '비슷함' : '다름'}(${gap(e, w)} 차)` } : { ok: true, v: a === b ? '같음' : b / a > 2 ? '판정할 수 없음' : '정부 요금 범위 안', na: b / a > 2, wide: b / a }; };
  const at = h.c?.[3];
  return [...(!lo || h.i || h.o || h.e || h.r.length * 2 < h.b ? [] : h.u.filter(u => u[2] === 'avg' || !h.l).map(([ai, w, k, q]) => k === 'avg' ? { k: '빈소료', ai, q, said: '하루 평균 ' + won(w), real: lo === hi ? `모든 방 하루 ${won(lo)}` : `평균 ${won(mean)}(${won(lo).replace(' 원', '')}~${won(hi)})`, ...average(w) } : { k: '빈소료', ai, q, said: '하루 ' + won(w) + '부터', real: won(lo) + '부터', ...judge(w, lo, lo, lo * .1, apartWon) })),
    ...(h.p == null ? [] : h.w.map(([ai, w, q, said]) => ({ k: '주차', ai, q, said: said || n(w), real: n(h.p), ...judge(w, h.p, h.p, Math.max(20, h.p * .2), (a, b) => n(Math.abs(a - b))) })))].map(c => ({ ...c, at })); };
// AI가 말한 주차 대수와 정부 자료가 크게 다른 곳. 어느 쪽이 맞는지 모르므로 댈 수 있다거나 모자란다고 말하지 않는다
export const torn = h => checks(h).some(c => c.k === '주차' && !c.ok);
export const check = (c, name = '') => `<li class="check ${c.na ? 'na' : c.ok ? 'ok' : 'no'}">${name ? `<span>${name}</span>` : ''}<b>${c.v}</b><p>${esc(c.ai)} ${c.said}, 정부 자료 ${c.real}.${c.two ? ' 이틀 치로 말했을 수 있어 가릴 수 없습니다.' : c.na ? ` 평균과 다르지만 가장 높은 방이 가장 낮은 방의 ${c.wide.toFixed(1)}배라 맞았는지 가릴 수 없습니다.` : ''}${c.k === '주차' && !c.ok ? ' 전화 확인 전입니다.' : ''} <a href="${Q(c.q)}">AI 답 원문</a>${wk(c.at)}</p></li>`;
// 빈소료와 주차를 따로 묶는다. list: [[판정, 이름]]
export const checkList = list => ['빈소료', '주차'].map(k => { const l = list.filter(([c]) => c.k === k); return l.length ? `<h4>${k} ${l.length}건</h4><ul>${l.map(x => check(...x)).join('')}</ul>` : ''; }).join('');
// AI가 말한 숫자가 정부 자료와 다르면 그 요금이나 주차 옆에 바로 적는다
const odd = (h, k) => checks(h).filter(c => c.k === k && !c.ok).map(c => `<small class="odd">${esc(josa(c.ai, '은/는'))} ${c.said}${/원$/.test(c.said) ? '이라고' : '라고'} 했습니다. 정부 자료와 다릅니다. <a href="${Q(c.q)}">AI 답 원문</a>${wk(c.at)}</small>`).join('');
// AI가 빈소 비용의 감면이나 할인이 있다고 한 말. 주차나 동문 혜택은 빼고, 사실인지는 전화로 묻는다
export const cut = h => phrases(h.q).find(p => (/감면/.test(p[1]) || (/할인/.test(p[1]) && !/동문|주차/.test(p[1]))) && p[3].some(t => t[0] === '비용'));
// 전화로 물을 것 다섯 가지 → [[짧은 이름, 질문, 입력 예시, 통화 중에 누를 답]]. 그곳의 공개 자료에 있는 숫자로 만든다. 답은 o.memo[k]의 0~4에, 전화한 사람은 5에, 빈소 말고 드는 돈 네 가지(MORE)는 6~9에 적고 주소의 # 뒤에 담아 가족에게 보낸다
export const ask = (h, o) => { const r = roomOf(h, o), c = checks(h).find(c => !c.ok), size = r && (r[2] ? r[2] + '평' : r[0]) + ' 방', less = cut(h), sizes = h.r.map(x => x[2]).filter(Boolean), min = Math.min(...sizes), max = Math.max(...sizes);
  return [['빈 방', `오늘 빈 방이 있나요${h.b ? `. 등록된 빈소는 ${h.b}곳입니다` : ''}`, r?.[2] ? `예: ${r[2]}평 방 있음` : '예: 있음', ['있음', '없음']],
    r ? ['방 값', `요금표의 ${size}은 하루 ${won(r[1])}, 삼일장 이틀 치면 ${won(r[1] * 2)}입니다. 이대로 받나요`, '예: 맞음, 이틀 치', ['요금표대로', '다름']] : ['방 값', '요금표가 공개되지 않았습니다. 50평쯤 방은 하루 얼마이고 삼일장이면 며칠 치를 받나요', '예: 48만 원, 이틀 치', []],
    c ? [c.k, `${josa(c.ai, '은/는')} ${c.k} ${c.said}, 정부 자료는 ${c.real}입니다. 어느 쪽이 맞나요`, '예: 정부 자료가 맞음', ['AI 숫자가 맞음', '정부 자료가 맞음', '둘 다 아님']] : ['주차', h.p != null ? `주차 ${h.p.toLocaleString()}대를 빈소 ${h.b || '여러 '}곳${h.hp ? '과 병원이 함께' : '이 나눠'} 씁니다. 우리 조문객은 몇 대까지 되나요` : '주차 대수가 공개되지 않았습니다. 몇 대까지 되나요', '예: 30대', ['30대쯤', '50대쯤', '100대쯤']],
    ['맞는 방', `${sizes.length ? `공개된 방은 ${min === max ? min : `${min}~${max}`}평입니다. ` : ''}조문객이 100명쯤이면 몇 평 방이 맞나요`, '예: 50평', [...new Set([30, 50, 80].map(n => sizes.length ? sizes.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a) : n))].map(n => n + '평')],
    less && !h.l ? ['감면', `${josa(less[0], '은/는')} 감면이나 할인이 있다고 했습니다. 우리도 받을 수 있나요`, '예: 주소지 확인 뒤 가능', ['받을 수 있음', '받을 수 없음']] : h.l ? ['주민 할인', '공개 요금표에 지역 주민 요금이 따로 있습니다. 고인 주소로 받을 수 있나요', '예: 받을 수 있음', ['받을 수 있음', '받을 수 없음']] : h.m ? ['안치료', `공개 요금표에 안치료는 하루 ${won(h.m)}부터입니다. 지금도 같나요`, '예: 같음', ['같음', '다름']] : ['안치료', '안치료가 공개되지 않았습니다. 하루 얼마인가요', '예: 하루 9만 원', []]]; };
// 빈소 말고 드는 돈 네 가지. 요금표에 없으면 전화로 들은 값을 적는다 → [이름, 무엇, 요금표 값의 열쇠, 물을 말, 입력 예시]
export const MORE = [['한 끼', '밥 한 공기와 육개장 한 그릇', 'm', '한 사람 식사는 얼마인가요. 반찬은 따로인가요', '예: 7천 원, 반찬 따로'], ['제단 꽃', '영정 둘레를 꾸미는 꽃', 'a', '제단 꽃은 얼마부터 있나요', '예: 40만 원부터'], ['염습·입관', '고인을 씻기고 옷을 입혀 관에 모시는 일', 'd', '염습과 입관 비용은 얼마인가요. 입관실은 따로 받나요', '예: 30만 원, 입관실 포함'], ['영구차', '장례식장에서 화장장이나 장지까지', 'l', '화장장까지 영구차는 얼마인가요. 버스도 있나요', '예: 리무진 50만 원']];
const told = (h, o) => MORE.map(([n], i) => [n, o.memo?.[h.k]?.[i + 6]?.trim()]).filter(x => x[1]);
// 가족에게 보낼 한 줄. 전화로 들은 답을 이어 붙인다
export const line = (h, o) => { const a = (o.memo?.[h.k] || []).map(x => x?.trim() || ''), said = ask(h, o).map(([n], i) => a[i] && `${n} ${a[i]}`).concat(told(h, o).map(x => x.join(' '))).filter(Boolean); return `${h.z}${a[5] ? `, ${a[5]} 통화` : ' 통화'}: ${said.join(', ') || '아직 적은 답 없음'}`; };
// 통화 중 화면. 질문을 하나씩 크게 보이고 답은 눌러서 적는다. step: 0 전화, 1~5 질문, 6 전화한 사람, 7 보내기. next: 방이 없을 때 전화할 다음 곳, left: 비교에 남은 후보 수(0이면 next는 비교 밖에서 새로 넣는 곳)
// 꼭 물을 것은 빈 방과 방 값 둘이다. 나머지 셋(3~5)은 통화가 길어질 때만 이어 묻는다
const KIN = ['큰딸', '큰아들', '막내', '배우자'];
export const fwd = n => n === 2 ? 6 : n + 1;
// 맡은 사람이 있으면 누가 통화했는지는 묻지 않는다. apart: 다른 가족이 권해 받을 곳과 겹치지 않게 고른 다음 곳
export const talk = (h, o, step, next, r, left, apart) => { const q = ask(h, o), a = o.memo?.[h.k] || [], n = step === 6 ? 5 : step - 1, none = step === 2 && a[0]?.trim() === '없음', big = (t, d, on) => `<button type="button" class="big${on ? ' on' : ''}" ${d}>${esc(t)}</button>`;
  const own = hint => `<form><label>${hint[0]}<input maxlength="24" value="${esc(a[n])}" placeholder="${esc(hint[1])}"></label><button>다음</button></form>`;
  return `<header><b>${esc(h.z)}</b><button type="button" data-go="x">닫기</button></header>` + (step === 0 ? `<h2 tabindex="-1">전화해서<br>빈 방부터<br>물어보세요</h2><p>방이 없으면 다음 곳을 바로 보여 줍니다. 들은 답은 가족이 이어 적을 수 있습니다.</p>${h.t ? `<a class="big call" data-go="1" href="tel:${h.t.replace(/[^\d+]/g, '')}"><span>전화 걸기</span> ${esc(h.t)}</a>` : '<p class="none">전화번호 미공개</p>'}${big('이미 통화 중', 'data-go="1"')}${h.hp ? '<p>병원 대표번호일 수 있습니다. 받으면 장례식장으로 연결해 달라고 하세요.</p>' : ''}`
    : none ? `<h2 tabindex="-1">빈 방이<br>없습니다</h2>${next ? `<p>${apart ? '다른 가족과 겹치지 않는 다음 곳' : left > 1 ? '남은 후보 중 덜 드는 곳' : left ? '남은 후보' : '이 지역에서 다음으로 덜 드는 곳'}${cost(next, o) ? `. ${base(next, o)} ${won(cost(next, o))}` : ''}</p>${big(left || apart ? `${next.z}에 전화하기` : `${josa(next.z, '으로/로')} 바꾸기`, 'data-swap')}` : '<p>이 지역에는 대신 넣을 곳이 더 없습니다.</p>'}${big('그래도 계속 묻기', 'data-go="3"')}`
    : step === 7 ? `<h2 tabindex="-1">가족에게<br>이렇게 보냅니다</h2><p class="line1">${esc(line(h, o))}</p>${big('가족에게 보내기', 'data-go="send"')}<p>받은 가족은 이 답 아래에 이어 적습니다.</p>${big('여기로 정하기', 'data-go="pick"', o.final === h.k)}${o.who?.[h.k] ? '<button type="button" class="else" data-go="3">아직 통화 중이면 세 가지 더 묻기</button>' : ''}`
    : step === 6 ? `<h2 tabindex="-1">누가<br>통화했나요</h2>${KIN.map(x => big(x, `data-a="${x}"`, a[5] === x)).join('')}${own(['다른 사람', '예: 둘째'])}<button type="button" class="else" data-go="3">아직 통화 중이면 세 가지 더 묻기</button>`
    : `<p class="step">${step < 3 ? `${step} / 2` : `더 묻기 ${step - 2} / 3`}</p><h2 tabindex="-1">${esc(n ? q[n][1] : q[n][1].split('. ')[0])}</h2>${n || !h.b ? '' : `<p>${esc(q[0][1].split('. ')[1])}</p>`}${q[n][3].map(x => big(x, `data-a="${esc(x)}"`, a[n] === x)).join('')}${own(['직접 적기', q[n][2]])}`)
    + (step ? `<footer><button type="button" data-go="${none ? 1 : step === 6 ? 2 : step - 1}">이전</button>${step < 7 && !none ? `<button type="button" data-go="${fwd(step)}">건너뛰기</button>` : ''}</footer>` : ''); };
// 나눠 걸기: 한 곳씩 누가 전화할지 고르고(step 0~), 마지막에 나눈 것을 보고 보낸다. 맡은 사람은 o.who[k]에 담는다
export const crew = (hs, o) => hs.filter(h => o.who?.[h.k]);
export const deal = (hs, o, step) => { const h = hs[step], l = crew(hs, o), big = (t, d, on) => `<button type="button" class="big${on ? ' on' : ''}" ${d}>${esc(t)}</button>`;
  return `<header><b>나눠 걸기</b><button type="button" data-go="x">닫기</button></header>` + (h ? `<p class="step">${step + 1} / ${hs.length}</p><h2 tabindex="-1">${esc(h.z)}에<br>누가 전화할까요</h2>${KIN.map(x => big(x, `data-w="${x}"`, o.who?.[h.k] === x)).join('')}<form><label>다른 사람<input maxlength="10" value="${esc(o.who?.[h.k])}" placeholder="예: 둘째"></label><button>다음</button></form>`
    : `<h2 tabindex="-1">${l.length ? '이렇게<br>나눴습니다' : '맡은 사람이<br>없습니다'}</h2>${l.length ? `<ul class="crew">${l.map(h => `<li><b>${esc(o.who[h.k])}</b> ${esc(h.z)}</li>`).join('')}</ul>${big('가족 대화방에 보내기', 'data-go="send"')}<p>받은 가족의 화면 맨 위에 자기가 걸 곳이 나옵니다.</p>` : ''}`)
    + `<footer>${step ? `<button type="button" data-go="${step - 1}">이전</button>` : '<span></span>'}${h ? `<button type="button" data-go="${step + 1}">건너뛰기</button>` : ''}</footer>`; };
// 가족 대화방에 보낼 글. 링크를 열지 않아도 누가 어디에 거는지 보인다
export const plan = (hs, o) => ['장례식장에 나눠 전화해요. 빈 방이 있는지부터 물어봐 주세요.', ...crew(hs, o).map(h => `${o.who[h.k]}: ${h.z}${h.t ? ' ' + h.t : ''}`)].join('\n');
// 받은 화면 맨 위: 당신이 걸 곳. 누구인지 모르면 이름을 먼저 고르고, 제 몫이 끝나면 나머지 가족의 형편을, 모두 끝나면 방이 있는 곳 중 덜 드는 곳을 보인다
export const duty = (hs, o) => { const l = crew(hs, o), f = hs.find(h => h.k === o.final);
  if (f) return `<section class="duty"><h2>정한 곳</h2><strong><i class="lit"></i>${esc(f.z)}</strong><p>${cost(f, o) ? `${base(f, o)} ${won(cost(f, o))}. ` : ''}${parking(f, o)}</p><button type="button" class="big call" data-tell>가족에게 알리기</button><button type="button" class="drop" data-pick="${f.k}">정한 것 취소</button></section>`;
  if (!l.length) return '';
  const got = h => o.memo?.[h.k]?.[0]?.trim(), names = [...new Set(l.map(h => o.who[h.k]))], me = names.includes(o.me) && o.me, now = me && l.find(h => o.who[h.k] === me && !got(h)), rest = l.filter(h => h !== now);
  const list = (t, x) => x.length ? `<h3>${t}</h3><ul class="crew">${x.map(h => `<li><b>${esc(o.who[h.k])}</b> ${esc(h.z)} <span>${got(h) ? '빈 방 ' + esc(got(h)) : '아직 답 없음'}</span></li>`).join('')}</ul>` : '', not = '<button type="button" class="drop" data-me="">다른 사람으로 보기</button>', note = o.joined ? '<p class="sub">이 휴대폰에 적어 둔 답과 합쳤습니다.</p>' : '';
  if (l.every(got)) { const ok = l.filter(h => got(h) !== '없음'), best = thrift(ok, o.room)[0] || ok[0]; return `<section class="duty"><h2>모두 통화했습니다</h2>${best ? `<p>${ok.length > 1 ? '빈 방이 있는 곳 중 덜 드는 곳' : '빈 방이 있는 곳'}</p><strong>${esc(best.z)}</strong><p>${cost(best, o) ? `${base(best, o)} ${won(cost(best, o))}. ` : ''}${parking(best, o)}</p><button type="button" class="big call" data-pick="${best.k}">여기로 정하기</button>` : '<p>빈 방이 있는 곳이 없습니다.</p>'}${me ? '<button type="button" class="big" data-tell>가족에게 답 보내기</button>' : ''}${list('들은 답', l)}${note}</section>`; }
  if (!me) return `<section class="duty"><h2>당신이 걸 곳</h2><p>내 이름을 누르세요.</p>${names.map(n => `<button type="button" class="big" data-me="${esc(n)}"><span>${esc(n)}</span> <small>${esc(l.filter(h => o.who[h.k] === n).map(h => h.z).join(', '))}</small></button>`).join('')}${note}</section>`;
  return `<section class="duty">${now ? `<p class="you">${esc(me)} 님</p><h2>당신이 걸 곳</h2><strong>${esc(now.z)}</strong><p>${cost(now, o) ? `${base(now, o)} ${won(cost(now, o))}. ` : ''}${parking(now, o)}</p>${now.t ? `<a class="big call" data-call="${now.k}" href="tel:${now.t.replace(/[^\d+]/g, '')}"><span>전화 걸기</span> <span>${esc(now.t)}</span></a>` : '<p class="none">전화번호 미공개</p>'}<button type="button" class="big" data-call="${now.k}" data-at="1">이미 통화 중</button>`
    : `<h2>당신 몫은 끝났습니다</h2><p>답을 보내야 다른 가족 화면에도 보입니다.</p><button type="button" class="big call" data-tell>가족에게 답 보내기</button>`}${list(now ? '다른 가족이 걸 곳' : '나눠 건 곳', rest)}${note}${not}</section>`; };
const TAGS = ['주차', '교통', '비용', '시설', '음식'];
const tally = (h, tag) => { const p = phrases(h.q); return [0, 2, 1].map(b => [COUNT[b], p.filter(x => x[3].some(t => t[0] === tag && t[1] === b)).length]).filter(x => x[1]).map(x => x.join(' ') + '문장').join(', ') || '없음'; };

// 빈소 한 곳 몫의 주차를 한 말로. 화면 어디서나 같은 문장을 쓴다. 다 댈 수 있다고 단정하지 않는다
export const NOPARK = '주차 대수 미공개';
export const parking = (h, o) => share(h) == null ? NOPARK : torn(h) ? '주차 대수가 엇갈림. 전화로 확인' : `빈소 몫 약 ${share(h)}대${h.hp ? '(병원 이용객과 함께 씀)' : ''}${share(h) < o.cars ? `. 조문 차 ${o.cars}대면 ${o.cars - share(h)}대 모자람` : ''}`;
const base = (h, o) => { const r = roomOf(h, o); return r ? `${r[2] ? r[2] + '평 방' : '평수 미공개'} ${LONG(o)} 요금` : ''; };
export const counted = (h, o) => { const n = (o.memo?.[h.k] || []).filter((x, i) => i !== 5 && x?.trim()).length, who = o.memo?.[h.k]?.[5]?.trim(); return n ? `${who ? who + ', ' : ''}답 ${n}개` : o.who?.[h.k] ? `${o.who[h.k]} 님이 걸 곳` : '아직 적지 않음'; };
const tel = h => h.t ? `<a class="tel" data-call="${h.k}" href="tel:${h.t.replace(/[^\d+]/g, '')}"><span>${esc(h.z)}에 전화</span> <span>${esc(h.t)}</span></a>` : '<span class="none">전화번호 미공개</span>';
const decide = (h, o, many) => `<button type="button" class="pick" data-pick="${h.k}" aria-pressed="${o.final === h.k}">${o.final === h.k ? '정한 곳. 누르면 취소' : '여기로 정하기'}</button>${o.final === h.k ? '<button type="button" class="pick" data-guide>안내 보내기</button>' : ''}${many ? `<button type="button" class="drop" data-drop="${h.k}" aria-label="${esc(h.n)}, 후보에서 지우기">후보에서 지우기</button>` : ''}`;
// GenRank.com에 이름이 둘 이상으로 나뉘어 있는 곳은 모두 잇는다
export const split = l => `GenRank.com에는 ${l.length}개 이름으로 나뉘어 있습니다: ${l.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(' ')}`;
// 가족이 받을 화면: 누가 어디에 전화해 무엇을 들었는지. 보내기 전에 미리 보고, 받은 사람에게는 맨 위에 그대로 나온다
const heard = (h, o) => (o.memo?.[h.k] || []).some(x => x?.trim());
export const preview = (hs, o) => `<h2>가족이 보낸 장례식장 비교</h2><ul>${hs.map((h, i) => `<li class="c${i}"><b>${esc(h.z)}</b>${o.final === h.k ? ' <strong class="final">정한 곳</strong>' : ''}<p>${cost(h, o) ? `${won(cost(h, o))}, ${base(h, o)}` : '요금 미공개'}</p><p>${parking(h, o)}</p>${heard(h, o) ? `<p class="ans call"><span>전화한 사람</span> ${esc(o.memo[h.k][5]?.trim() || o.who?.[h.k] || '적지 않음')}${h.t ? `<br><span>전화한 곳</span> <b class="num">${esc(h.t)}</b>` : ''}</p>` : o.who?.[h.k] ? `<p class="ans"><span>걸 사람</span> ${esc(o.who[h.k])}</p>` : ''}${ask(h, o).map(([name], n) => o.memo?.[h.k]?.[n]?.trim() ? `<p class="ans"><span>${name}</span> ${esc(o.memo[h.k][n])}</p>` : '').join('')}${told(h, o).map(([n, v]) => `<p class="ans"><span>${n}</span> ${esc(v)}</p>`).join('')}</li>`).join('')}</ul>${o.full?.length ? `<p class="ans"><span>빈 방 없음</span> ${o.full.map(h => esc(h.z)).join(', ')}</p>` : ''}`;
const memos = (hs, o) => hs.map((h, i) => { const f = ask(h, o).map(([, q, hint], n) => `<label>${esc(q)}<input data-memo="${h.k}" data-n="${n}" maxlength="24" value="${esc(o.memo?.[h.k]?.[n])}" placeholder="${esc(hint)}"></label>`);
  return `<details class="memo c${i}" name="memo" id="memo-${h.k}"${i ? '' : ' open'}><summary>${esc(h.z)}<span data-count="${h.k}">${counted(h, o)}</span></summary>${tel(h)}<div class="picks"><button type="button" class="pick" data-call="${h.k}">통화하면서 적기</button><button type="button" class="pick none" data-full="${h.k}" aria-label="${esc(h.n)}, 빈 방이 없어 다른 곳으로 바꾸기">방 없으면 다음 곳</button></div><details class="how" id="ask-${h.k}"><summary>직접 적기: 두 가지 먼저, 세 가지 더</summary>${f.join('')}<label>전화한 사람<input data-memo="${h.k}" data-n="5" maxlength="24" value="${esc(o.memo?.[h.k]?.[5])}" placeholder="예: 큰딸"></label></details>${decide(h, o, hs.length > 2)}</details>`; }).join('');
// 빈 방이 없어 뺀 곳. 되돌릴 수 있다
const gone = o => o.full?.length ? `<div class="gone" role="status">${o.note ? `<p>${esc(o.note)}</p>` : ''}<p>빈 방 없음: ${o.full.map(h => `${esc(h.z)} <button type="button" data-back="${h.k}" aria-label="${esc(h.n)}, 다시 넣기">다시 넣기</button>`).join(' ')}</p></div>` : '';
const acts = (hs, o) => `<p class="acts2"><button type="button" id="send">가족에게 보내기</button><button type="button" id="keep">미리 알아 두기: 이 ${['', '한', '두', '세'][hs.length]} 곳 저장</button></p>`;

// AI 추천의 뿌리: 이곳을 말한 AI마다 선을 하나 긋고, 같은 사이트를 근거로 붙인 AI의 선은 한 점에 모은다(모으는 규칙은 sources.mjs)
export const rootLine = h => !h.d ? '' : h.d.n ? `말한 AI ${h.d.l.length}개 중 ${h.d.n}개가 같은 사이트를 근거로 붙임` : h.d.l.length > 1 ? `말한 AI ${h.d.l.length}개가 함께 붙인 사이트 없음` : `AI ${h.d.l[0][0]}만 말함`;
export const rooted = h => { const { s, t, n, l } = h.d, H = 30, y = i => i * H + 18, m = y((n - 1) / 2);
  return `<p>${rootLine(h)}.</p><svg class="roots" viewBox="0 0 360 ${l.length * H + 6}" role="img" aria-label="${esc(rootLine(h))}">${l.map(([ai, u, k], i) => `<text x="0" y="${y(i) + 5}">${esc(ai)}</text>${u ? `<path class="on" d="M116 ${y(i)}C170 ${y(i)} 160 ${m} 214 ${m}"/>` : `<path d="M116 ${y(i)}H${k ? 214 : 150}"/>${k ? `<circle cx="214" cy="${y(i)}" r="3.5"/>` : ''}<text class="far" x="${k ? 228 : 160}" y="${y(i) + 5}">${k ? `다른 사이트 ${k}곳` : '붙인 주소 없음'}</text>`}`).join('')}${n ? `<circle class="on" cx="214" cy="${m}" r="${5 + n * 1.5}"/><text class="hub" x="${228 + n}" y="${m + (s === t ? 5 : -1)}">${esc(s.length > 14 ? s.slice(0, 13) + '…' : s)}</text>${s === t ? '' : `<text class="far" x="${228 + n}" y="${m + 15}">${esc(t)}</text>`}` : ''}</svg>${n ? `<p class="sub">${l.filter(x => x[1]).map(([ai, u]) => `<a href="${esc(u)}" rel="nofollow noopener">${esc(ai)}가 붙인 주소</a>`.replace(`${esc(ai)}가`, esc(josa(ai, '이/가')))).join(' ')}</p>` : ''}`; };

// 한 번에 한 묶음만 펼친다. 같은 name의 details는 하나를 열면 나머지가 닫힌다. 접혀 있어도 결론 한 줄은 보인다
export const fold = (id, cls, title, sum, body, open) => `<details class="fold ${cls}" name="fold" id="f-${id}"${open ? ' open' : ''}><summary><h2>${title}</h2><span>${sum}</span></summary>${body}</details>`;
// 세 곳 요약: 한 곳이 한 줄. 금액, 빈소 몫 주차, 말한 AI 수
export const cards = (hs, o, up = '') => `<table class="top"><thead><tr><th>장례식장</th><th>${o.room}평쯤 ${LONG(o)}</th><th>주차</th><th>AI</th></tr></thead><tbody>${hs.map((h, i) => { const r = roomOf(h, o); return `<tr class="c${i}"><td>${o.final === h.k ? '<i class="lit" role="img" aria-label="정한 곳"></i>' : ''}<a href="${up}h/${h.k}.html">${esc(h.z)}</a></td><td>${r ? `<b>${won(cost(h, o))}</b> <small>${r[2] ? r[2] + '평' : '평수 미공개'}</small>` : '미공개'}</td><td>${share(h) == null ? '미공개' : torn(h) ? '엇갈림' : `약 ${share(h)}대`}</td><td>${h.c || h.j ? `<a href="${esc(h.c ? h.c[2] : h.j[0])}" aria-label="AI ${h.c ? h.c[1] : h.j[1]}개 중 ${h.c ? h.c[0] : 0}개가 말함">${h.c ? h.c[0] : 0}/${h.c ? h.c[1] : h.j[1]}</a>` : '없음'}</td></tr>`; }).join('')}</tbody></table>`;
// 빈소 말고 드는 돈: 네 가지를 한 가지씩, 한 곳이 한 줄. 요금표에 있는 가장 낮은 값이다. 견줄 잣대로 전국 요금표의 보통 값을 함께 적는다
const span = (a, b) => a === b ? won(a) : `${won(a).replace(/ 원$/, '')}~${won(b)}`;
export function more(hs, o) {
  const v = { m: h => h.y?.m && [won(h.y.m[0] * o.eat), `한 사람 ${won(h.y.m[0])}${h.y.m[1] ? '. 밥, 국, 반찬이 한 상' : ''}`], a: h => h.y?.a && [won(h.y.a[0]) + (h.y.a[1] > h.y.a[0] ? '부터' : ''), h.y.a[1] > h.y.a[0] ? `가장 큰 것은 ${won(h.y.a[1])}` : ''],
    d: h => h.y?.d ? [won(h.y.d), h.y.i ? `입관실 사용료 ${won(h.y.i[0])}도 요금표에 있음${h.y.i[1] ? '(상조로 할 때)' : ''}` : ''] : h.y?.i && ['', `입관실 사용료 ${won(h.y.i[0])}만 요금표에 있음`],
    l: h => (h.y?.l || h.y?.b) && [[h.y.l && `리무진 ${won(h.y.l[0])}`, h.y.b && `버스 ${won(h.y.b[0])}`].filter(Boolean).join('<br>'), [...new Set([h.y.l?.[1], h.y.b?.[1]].filter(Boolean))].join(' / ')] };
  const at = (k, f) => { const l = hs.map(f).filter(Boolean); return l.length > 1 ? `${k} ${span(Math.min(...l), Math.max(...l))}` : ''; }, norm = o.typ, usual = k => { const t = norm?.[k]; return t && `${span(t[1], t[2])}(${t[0]}곳의 가운데 절반)`; };
  const sum = [at('염습·입관', h => h.y?.d), at('제단 꽃', h => h.y?.a?.[0]), at('한 끼', h => h.y?.m?.[0])].filter(Boolean).slice(0, 2).join(', ') || '요금표에 없는 것은 전화로 물어 적기';
  return fold('more', 'more4', '식사, 꽃, 염습·입관, 영구차', sum, `${MORE.map(([n, what, k, q, hint], i) => `<section><h3>${n}${k === 'd' ? ' <small>(장례지도사가 하는 일)</small>' : ''}</h3><p class="sub">${what}${norm ? `. 전국에서 보통 ${k === 'l' ? `리무진 ${usual('l')}, 버스 ${usual('b')}` : usual(k)}` : ''}</p>${k === 'm' ? `<div class="set"><span role="group" aria-label="조문객 수">${EAT.map(x => `<button type="button" data-set="eat" data-v="${x}" aria-pressed="${o.eat === x}">${x}명</button>`).join('')}</span></div>` : ''}
${hs.map((h, c) => { const [a, b] = v[k](h) || []; return `<div class="cost1 c${c}"><b class="nm">${esc(h.z)}</b>${a ? `<strong>${a}</strong>` : `<input data-memo="${h.k}" data-n="${i + 6}" maxlength="24" value="${esc(o.memo?.[h.k]?.[i + 6])}" placeholder="요금표에 없음. 듣고 적기" aria-label="${esc(h.z)} ${n}, 전화로 들은 값. ${hint}">`}${b ? `<small>${esc(b)}</small>` : ''}</div>`; }).join('')}${hs.every(h => v[k](h)?.[0]) ? '' : `<p class="sub">전화로 물을 말: “${q}”</p>`}</section>`).join('')}
<p class="sub">요금표에 적힌 가장 낮은 값입니다. 한 끼에 반찬, 고기, 떡은 들어 있지 않습니다. 영구차는 거리에 따라 달라 금액 옆에 요금표의 기준을 그대로 옮겼습니다. 상조에 들었다면 염습·입관을 하는 장례지도사와 영구차가 상품에 들어 있는지 먼저 확인하세요.</p>`);
}
// 조문객에게 보낼 안내문. 링크를 열지 않아도 되도록 글로 다 적는다. 이름과 시각은 주소에도 서버에도 남기지 않는다
export const guide = (h, g = {}) => ['[조문 안내]', g.who?.trim() && `고인과 상주: ${g.who.trim()}`, `빈소: ${h.n}${g.room?.trim() ? ' ' + g.room.trim() : ''}`, `주소: ${h.a.replace(/ *\(.*?\)/g, '')}`, h.t && `전화: ${h.t}`, g.out?.trim() && `발인: ${g.out.trim()}`, g.fire?.trim() && `화장장: ${g.fire.trim()}`, g.rest?.trim() && `장지: ${g.rest.trim()}`,
  `주차: ${h.p == null || torn(h) ? '주차 대수는 장례식장에 확인해 주세요.' : `전체 ${h.p.toLocaleString()}대를 빈소 ${h.b || '여러 '}곳이 함께 씁니다.${share(h) != null && share(h) < 50 ? ' 붐비면 자리가 모자랄 수 있습니다.' : ''}`}`].filter(Boolean).join('\n');
const ASKS = [['who', '고인과 상주 이름', '예: 고 김○○, 상주 김○○'], ['room', '빈소 호실', '예: 3호실'], ['out', '발인 날짜와 시각', '예: 12월 28일 오전 7시'], ['fire', '화장장', '예: 수원시연화장 승화원'], ['rest', '장지', '예: 국립기억의숲']];
// 장례식장을 정한 뒤 챙길 것: 화장장 요금, 조문객 안내
function after(hs, o) {
  const f = hs.find(h => h.k === o.final), at = new Set(hs.map(h => h.g.split(' ')[0])), city = new Set(hs.map(h => h.g.split(' ')[1])), near = (o.fires || []).filter(x => at.has(x[0])).sort((a, b) => city.has(b[1].split(' ')[0]) - city.has(a[1].split(' ')[0]) || !!(b[4] && b[5]) - !!(a[4] && a[5]));
  const row = x => `<tr><td>${esc(x[2])}<small>${esc(x[1])}${x[3] ? ` <a href="tel:${x[3].replace(/[^\d+]/g, '')}">화장장 번호 ${esc(x[3])}</a>` : ''}</small></td><td>${x[4] ? won(x[4]) : '전화로 확인'}</td><td>${x[5] ? won(x[5]) : '전화로 확인'}</td></tr>`, table = l => `<table class="fires"><tr><th>화장시설</th><th>관내</th><th>관외</th></tr>${l.map(row).join('')}</table>`;
  return fold('after', 'after', '정한 뒤 챙길 것', '화장장 요금, 가족·지인에게 보낼 안내', `${near.length ? `<h3>화장장 요금</h3><p>고인의 주소가 그 화장시설의 관내인지에 따라 달라집니다. 15세 이상 일반 요금입니다.</p>${table(near.slice(0, 3))}${near.length > 3 ? `<details class="how" id="how-fires"><summary>${[...at].join('·')}의 다른 화장시설 ${near.length - 3}곳</summary>${table(near.slice(3))}</details>` : ''}<p class="sub">어디까지 관내로 보는지는 시설마다 다릅니다. 예약하기 전에 전화로 확인하세요.</p>` : ''}
<h3>가족·지인에게 보낼 안내</h3>${f ? `<p>${esc(f.z)}의 주소와 주차를 담았습니다. 나머지를 적으면 아래 글에 들어갑니다.</p>${ASKS.map(([k, q, hint]) => `<label>${q}<input data-guest="${k}" maxlength="40" value="${esc(o.g?.[k])}" placeholder="${hint}"></label>`).join('')}<pre id="guide">${esc(guide(f, o.g))}</pre><button type="button" id="invite">가족·지인에게 안내 보내기</button><p class="sub">적은 이름과 시각은 주소나 서버에 남지 않습니다. 계좌번호는 받지 않습니다.</p>` : '<p>위에서 “여기로 정하기”를 누르면 빈소 위치, 발인 시각, 화장장과 장지, 주차를 담은 안내문을 여기서 만들 수 있습니다.</p>'}`);
}

export function compare(hs, o, up = '') {
  const max = Math.max(1, ...hs.map(h => (cost(h, o) || 0) / 1e5)), tall = Math.max(1, ...hs.map(h => height(h, o.cars))), t = notes(hs, o);
  const cols = (f, named) => `<div class="cols">${hs.map((h, i) => `<div class="col c${i}">${named ? `<b class="nm">${esc(h.z)}</b>` : ''}${f(h, i)}</div>`).join('')}</div>`;
  const press = (k, list) => list.map(([v, s]) => `<button type="button" data-set="${k}" data-v="${v}" aria-pressed="${String(o[k]) === String(v)}">${s}</button>`).join('');
  const label = r => `${r[2] ? r[2] + '평 ' : ''}${won(r[1]).replace('만 원', '만')}${r[2] ? '' : ' ' + r[0]}`;
  const one = hs.length > 1 && new Set(hs.map(h => h.g)).size === 1, at = hs.find(h => h.c)?.c[3], quiet = hs.filter(h => !h.c && !h.j), nums = hs.flatMap(h => checks(h).map(c => [c, esc(h.z)])), lines = hs.reduce((n, h) => n + phrases(h.q).length, 0);
  const share3 = hs.length > 1 ? `<button type="button" id="deal">${crew(hs, o).length ? '나눈 것 고치기, 다시 보내기' : '가족이 나눠 걸기'}</button>` : '';
  return `${o.shared ? `${duty(hs, o)}<section class="sent"><div class="view">${preview(hs, o)}</div><h3>이어서 전화하고 적어 주세요</h3>${gone(o)}${memos(hs, o)}${share3}${acts(hs, o)}</section>` : ''}${cards(hs, o, up)}
<div class="told"><p class="sub">주차는 전체 대수를 빈소 수로 나눈 한 빈소 몫, AI는 물은 AI 중 이곳을 말한 수입니다${wk(at)}.</p>${hs.map(h => [h, checks(h).filter(c => !c.ok)]).filter(x => x[1].length).map(([h, l]) => `<p><a class="flag" href="${up}h/${h.k}.html">${esc(h.z)}: AI가 말한 ${[...new Set(l.map(c => c.k))].join('·')}와 정부 자료가 다름</a></p>`).join('')}${one ? `<p class="sub">${['', '', '두', '세'][hs.length]} 곳 모두 ${esc(hs[0].g)}에 있습니다.</p>` : `<p class="sub">${hs.map(h => `${esc(h.z)}(${esc(h.g)})`).join(', ')}</p>`}${quiet.length ? `<p class="gov">${quiet.length === hs.length ? '이 지역은 AI에 묻지 않아 정부 공개 자료로만 비교합니다.' : `${quiet.map(h => esc(h.z)).join(', ')}: AI에 묻지 않은 지역이라 정부 공개 자료로만 비교합니다.`}</p>` : ''}</div>
${o.shared ? '' : fold('call', 'ask', '전화하고 적기', '한 곳씩 나눠 걸고, 방 없으면 다음 곳', `${gone(o)}${share3}${memos(hs, o)}
<details class="how" id="peek"><summary>가족이 받을 화면 미리 보기</summary><div class="sent view">${preview(hs, o)}</div></details>`, 1)}
${hs.some(h => h.d) ? fold('root', 'root', 'AI 추천의 뿌리', (l => l.length ? '같은 사이트를 붙인 AI: ' + l.map(h => `${esc(h.z)} ${h.d.l.length}개 중 ${h.d.n}개`).join(', ') : '함께 붙인 사이트 없음')(hs.filter(h => h.d?.n)), `<p>여러 AI가 말한 곳도, 같은 사이트를 함께 근거로 붙였다면 그 수만큼 따로 확인된 것은 아닙니다.</p>${hs.map((h, i) => `<div class="root1 c${i}"><h3>${esc(h.z)}</h3>${h.d ? rooted(h) : '<p class="sub">AI가 말하지 않은 곳입니다.</p>'}</div>`).join('')}<p class="sub">주소는 답 전체에 붙은 것이라 이곳을 두고 읽었는지는 알 수 없습니다. 내용이 틀렸다거나 광고라는 뜻은 아닙니다. 요금과 주차는 정부 자료로 견주고, 빈 방은 전화로 확인하세요. <a href="${up}check.html#root">전국은 어떤지 보기</a>${wk(at)}</p>`) : ''}
${fold('cost', 'cost', `${SPAN[o.days]} 빈소 요금`, t.cost, `<div class="set"><span role="group" aria-label="방 크기">${press('room', [[30, '30평쯤'], [50, '50평쯤'], [80, '80평쯤']])}</span></div>
<label class="tick"><input type="checkbox" data-set="days"${o.days === 3 ? ' checked' : ''}>사흘 치로 보기</label><p class="sub tip">삼일장은 이틀 치로 셉니다. 전화해 보니 사흘 치를 받는다고 하면 켜세요.</p>
${cols(h => { const r = roomOf(h, o); return r ? `${blocks(cost(h, o) / 1e5, max)}<strong>${won(cost(h, o))}</strong><select data-room="${h.k}" aria-label="${esc(h.n)} 방 고르기. 평수와 하루 요금">${h.r.map((x, i) => `<option value="${i}"${x === r ? ' selected' : ''}>${esc(label(x))}</option>`).join('')}</select>${odd(h, '빈소료')}${r[2] ? '' : '<small>평수 미공개</small>'}${[h.e, h.l, h.i ? '분향실 값만 있음. 접객실은 따로일 수 있음' : ''].filter(Boolean).map(s => `<small>${s}</small>`).join('')}${h.m || h.s ? `<dl>${h.m ? `<dt>안치 ${LONG(o)}</dt><dd>${won(h.m * o.days)}</dd>` : ''}${h.s ? `<dt>육개장 100그릇</dt><dd>${won(h.s * 100)}</dd>` : ''}</dl>` : ''}` : '<p class="none">요금 미공개. 전화로 물어보세요.</p>'; }, 1)}
${sum(hs, o)}
${(l => l.length ? `<details class="how" id="how-cut"><summary>AI가 말한 감면 ${l.length}곳</summary>${l.map(([h, p]) => `<p class="sub"><b>${esc(h.z)}</b> AI가 말한 감면: “${esc(p[1])}” <a href="${Q(p[2])}">${esc(p[0])}의 답</a>${wk(h.c?.[3])}<br>받을 수 있는지 전화로 확인하세요.</p>`).join('')}</details>` : '')(hs.map(h => [h, cut(h)]).filter(x => x[1]))}
<details class="how" id="how-cost"><summary>한 칸은 10만 원, 빈소 사용료만. 계산 방법</summary><p class="sub">총 장례비가 아닙니다. 고르는 칸의 금액은 하루 요금입니다. 고른 크기에 가장 가까운 방끼리 견줍니다. 삼일장은 이틀 치로 셉니다. 요금표에 삼일장 값을 따로 적은 곳들이 그렇게 받습니다. 사흘 치를 받는 곳도 있으니 전화로 확인하세요.</p></details>`)}
${more(hs, o)}
${fold('cars', 'guests', '조문객 차를 댈 자리', t.cars, `<div class="set"><b>한꺼번에 오는 차</b><span role="group" aria-label="한꺼번에 오는 차">${press('cars', CARS.map(n => [n, n + '대']))}</span></div>
${cols(h => share(h) == null ? `<p class="none">${NOPARK}</p>` : `${lot(share(h), o.cars, tall)}<strong>빈소 몫<br>약 ${share(h)}대</strong><small>${torn(h) ? '정부 자료대로면 ' : ''}전체 ${h.p.toLocaleString()}대, 빈소 ${h.b}곳${h.hp ? '. 병원 이용객과 함께 씀' : ''}</small>${odd(h, '주차')}`, 1)}
${cols(h => `<p class="fac">${F.filter((_, i) => h.f[i]).join(', ') || '편의시설 미공개'}${F.some((_, i) => h.f[i]) ? ' 있음 ' : ''}${F.some((_, i) => !h.f[i]) && F.some((_, i) => h.f[i]) ? `<b>${F.filter((_, i) => !h.f[i]).join(', ')} 없음</b>` : ''}</p>`)}
<details class="how" id="how-cars"><summary>주차 칸 계산 방법</summary><p class="sub">모든 빈소가 찼을 때 빈소 한 곳에 돌아오는 칸입니다. 주차 대수를 빈소 수로 나누고 소수점 아래는 버립니다. 병원 이용객이 함께 쓰는 곳은 더 적을 수 있습니다. 그림은 100칸까지만 그립니다.</p></details>`)}
${after(hs, o)}
${fold('words', 'words', 'AI가 한 말', lines ? `${['', '한', '두', '세'][hs.length]} 곳을 두고 한 말 ${lines}문장${wk(at)}` : '옮길 말 없음', `${hs.map((h, i) => `<div class="say c${i}"><h3>${esc(h.z)}</h3>${said(h, 99)}<p class="more">${h.c?.[4] ? `${split(h.c[4])}<br>` : h.c ? `<a href="${esc(h.c[2])}">${h.c[2].includes('/e/') ? 'GenRank.com의 장례식장 기록' : 'AI 답 원문'}</a> ` : ''}<a href="${esc(h.v)}">네이버에서 방문자 리뷰 찾기</a></p></div>`).join('')}
${hs.some(h => h.q.length) ? `<details class="how" id="how-tags"><summary>무엇을 두고 한 말인지 세어 보기</summary>${TAGS.filter(g => hs.some(h => h.q.some(q => q[2] === g))).map(g => `<div class="row"><h4>${g}</h4>${cols(h => tally(h, g))}</div>`).join('')}<p class="sub">숫자는 문장 수입니다. 한 문장이 시설과 음식처럼 두 가지를 함께 말하면 양쪽에 세어, 더한 수가 위의 문장 수보다 클 수 있습니다.</p></details>` : ''}
${nums.length ? `<details class="how" id="how-check"><summary>위 ${['', '한', '두', '세'][hs.length]} 곳을 두고 AI가 말한 빈소료와 주차 대수 ${nums.length}건을 정부 자료와 견주기</summary>${checkList(nums)}<p class="sub"><a href="${up}check.html#rule">판정 기준 보기</a></p></details>` : ''}
<p class="sub">이용자 후기가 아니라 AI 답변에서 옮긴 말입니다. 사실인지는 방문자 리뷰와 전화로 확인하세요.</p>`)}
${o.shared ? '' : acts(hs, o)}`;
}
