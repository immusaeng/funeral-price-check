// 모실 곳(봉안당, 수목장): 고인 주소로 모실 수 있는지 가리는 규칙과 안치단 벽. build.mjs와 places.js가 함께 쓴다
// 주소는 '경기|수원시'처럼 적는다. '서울|'은 구를 고르지 않은 서울이다
// 한 곳: { k 열쇠, n 이름, g 있는 곳, o 공설 1|0, c AI 답 수, e GenRank.com 주소, w 마지막으로 나온 주, t 전화, u 공식 누리집, d 확인한 날, q [[AI, 주, 한 말]],
//   x 새로 모실 수 없게 된 때, y 그곳이 나온 답 가운데 만장을 알린 답 수, r { in 관내 주소들, mo 거주 기간, won 관내 요금, alt { in, won } 요금을 달리 받는 이웃, fam { won, who } 가족 주소로 되는 때, any 누구나, out 조건을 확인하지 못한 관외 요금 }, f 요금 줄들, s 덧붙일 말 }
import { esc, won, josa, day } from './compare.mjs';
export const CHIPS = [['경기|수원시', '수원'], ['서울|', '서울'], ['부산|', '부산'], ['대전|', '대전']];
const META = ['서울', '부산', '대구', '인천', '대전', '울산', '세종'];
export const md = w => `${+w.slice(5, 7)}.${+w.slice(8)}`;
export const covers = (list, home) => !!home && (list || []).some(u => u === home || (u.endsWith('|') && u.slice(0, -1) === home.split('|')[0]));
export const where = home => { const [a, b] = home.split('|'); return b ? (META.includes(a) || a === '광주' ? `${a} ${b}` : b) : a; };
const times = (a, b) => a && b && b > a ? (Math.round(b / a * 10) / 10).toLocaleString('ko-KR') + '배' : '';

// 이 주소로 모실 수 있는가 → { s: in 관내 | out 관외 요금으로 됨 | full 자리 없음 | no 자격 없음 | ask 전화로 확인 | pri 사설, a 꼬리표, b 작은 줄 }
export function verdict(p, home, fam) {
  const r = p.r, cost = r?.won ? won(r.won) : '';
  if (p.chg) return { s: 'ask', a: '공식 공지가 바뀜', b: '전화로 확인' };
  if (p.x) return { s: 'full', a: '새 자리 없음', b: p.x === '만장' ? '공식 공지' : p.x + ' 만장' };
  if (!p.o && !p.t) return { s: 'none', a: '공식 목록에서 찾지 못함', b: '계약 전에 확인' };
  if (!p.o) return { s: 'pri', a: '값과 자리는 전화로', b: p.m ? `등록 가격 ${won(p.m)}부터` : '' };
  // 공식 누리집에서 사는 곳 조건을 확인하지 못한 곳(국립기억의숲, 영광군)은 되는 곳으로 세지 않는다
  if (!r || r.any || !p.u) return { s: 'ask', a: '전화로 확인', b: r ? won(r.any || r.won) + '부터' : '' };
  if (covers(r.in, home)) return { s: 'in', a: '이 주소로 됨', b: cost };
  if (covers(r.alt?.in, home)) return { s: 'out', a: `이웃 시라 됨, 요금 ${times(r.won, r.alt.won)}`, b: won(r.alt.won) };
  if (r.fam && covers(r.in, fam)) return { s: 'out', a: `가족 주소로 됨${r.fam.won ? `, 요금 ${times(r.won, r.fam.won)}` : ''}`, b: r.fam.won ? won(r.fam.won) : '요금은 전화로' };
  if (covers(r.part, home)) return { s: 'ask', a: '일부 마을만 됨', b: '전화로 확인' };
  if (r.out) return { s: 'ask', a: `다른 지역은 요금 ${times(r.won, r.out)}`, b: won(r.out) + ', 조건은 전화로' };
  return { s: 'no', a: '이 주소는 안 됨', b: r.fam ? r.who.replace('주민만', '주민·가족만') : r.who };
}
export const TAIL = { in: '오늘 자리가 있는지는 전화로', out: '오늘 자리가 있는지는 전화로' };
export const open = s => s === 'in' || s === 'out';

// 수도권처럼 오가며 모시는 권역. 관내 공설이 없는 주소에서 보여 줄 가까운 곳을 고른다
const AREA = [['서울', '경기', '인천'], ['부산', '울산', '경남'], ['대구', '경북'], ['대전', '세종', '충남', '충북'], ['광주', '전남'], ['전북'], ['강원'], ['제주']];
const near = (g, home) => { const a = home.split('|')[0]; return AREA.find(l => l.includes(a))?.includes(g.split(' ')[0]) ? (g.split(' ')[0] === a ? 2 : 1) : 0; };
// AI가 꼽지 않은 공설: 관내인 곳을 먼저, 없으면 같은 권역에서 관외 요금을 정해 둔 곳
export function others(pub, home) {
  const mine = pub.filter(p => covers(p.in, home));
  const rest = pub.filter(p => !mine.includes(p) && p.f.some(f => f[2])).map(p => [p, near(p.g, home)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || Math.min(...a[0].f.map(f => f[2] || 1e12)) - Math.min(...b[0].f.map(f => f[2] || 1e12))).map(x => x[0]);
  return { mine, rest };
}
// 이 주소로 새로 모실 수 있는 공설 전체: AI가 꼽은 곳 가운데 되는 곳과 꼽지 않은 관내 공설
export const able = (d, home, fam) => [...d.ai.filter(p => p.o && open(verdict(p, home, fam).s)), ...others(d.pub, home).mine];
// 자리가 없거나 자격이 없는 칸에 대신 적는 가까운 한 곳
export const instead = (d, p, home, fam) => able(d, home, fam).filter(x => x !== p).sort((a, b) => near(b.g, home) - near(a.g, home))[0];

const H = (a, b) => `${a}${b ? ` <i>${b}</i>` : ''}`;
// 좁은 칸에서는 이름의 낱말 사이에서 줄을 바꾼다
const soft = n => esc(n).replace(/(?<=[가-힣]{3})(추모|수목장|메모리얼)|(?<=시립)(승화원)|(?<=시)(모란)/, '<wbr>$&');
export const cell = (p, home, fam) => { const v = verdict(p, home, fam); return `<li class="${v.s}" data-k="${p.k}"><button type="button" data-open="${p.k}"><b>${soft(p.n)}</b><span class="tag">${H(v.a, esc(v.b))}${v.s === 'full' ? ` <em>꼽은 답 ${p.c}개 중 만장이라고 말한 답 ${p.y}개</em>` : ''}</span></button><a href="${esc(p.e)}" aria-label="${esc(p.n)}, GenRank.com 기록. AI 답 ${p.c}개, 마지막으로 꼽힌 ${day(p.w)} 주"><u>GenRank.com</u> 4주 답 ${p.c}개<br>최근 ${md(p.w)} 주</a></li>`; };
export const tally = (d, home, fam) => { const n = Object.groupBy(d.ai, p => verdict(p, home, fam).s), c = k => n[k]?.length || 0; return `AI가 권한 ${d.ai.length}곳을 이 주소로 나누면 모실 수 있는 공설 <b>${c('in') + c('out')}곳</b>, 자리 없음 ${c('full')}곳, 이 주소로 안 되는 공설 ${c('no')}곳, 전화로 확인할 공설 ${c('ask')}곳, 사설 ${c('pri')}곳, 공식 목록에서 찾지 못한 이름 ${c('none')}곳입니다.`; };
// 큰 글씨: AI가 권한 곳 가운데 만장이 아니고 이 주소로 자격이 되는 공설. 사설은 자리를 확인할 자료가 없어 세지 않는다
export const fit = (d, home, fam) => d.ai.filter(p => p.o && open(verdict(p, home, fam).s));
export const count = (d, home, fam) => `<span>AI가 권한 ${d.ai.length}곳 중 이 주소로<br>새로 모실 수 있는 곳</span> <strong>${fit(d, home, fam).length}곳</strong>`;
// 먼저 전화할 한 곳: AI가 권한 곳 가운데 되는 곳 → AI가 꼽지 않았지만 이 주소로 되는 공설 → 요금을 더 내면 될 수 있는 가까운 공설
export const firstCall = (d, home, fam) => { const o = others(d.pub, home), l = fit(d, home, fam).filter(p => p.t).sort((a, b) => near(b.g, home) - near(a.g, home)); return l[0] ? [l[0], 0] : o.mine.find(p => p.t) ? [o.mine.find(p => p.t), 1] : [o.rest.find(p => p.t), 2]; };
export const callNow = (d, home, fam) => { const [p] = firstCall(d, home, fam); return p ? `<a class="tel" href="tel:${dial(p.t)}">${esc(p.n)}에 전화</a><button type="button" class="ln" data-open="${p.k}">물을 말 보기</button>` : ''; };
// 전화로 물을 말. 고인 주소와 가족 주소가 들어간다
export const asks = (p, home, fam) => [p.x ? '새로 모실 자리는 없는 것으로 압니다. 이미 모신 가족 곁에는 더 모실 수 있나요?' : `돌아가신 분 주소가 ${where(home)}입니다${fam ? `. 가족은 ${where(fam)}에 삽니다` : ''}. 새로 모실 수 있나요?`, ...(p.x ? [] : ['오늘 남은 자리가 있나요? 예약도 되나요?', '관리비까지 모두 얼마이고, 몇 년 동안인가요?', '어떤 서류를 가져가면 되나요?'])];
// 통화한 뒤 가족에게 보낼 한 줄
export const memo = (p, g) => `${p.n}에 전화했어요. ${[g[1] && g[1] + '.', g[2] && g[2].replace(/[.\s]*$/, '.')].filter(Boolean).join(' ') || '들은 말은 아직 적지 않았어요.'}${p.t ? ' ' + p.t : ''}`;
export const names = (d, home, fam) => { const l = fit(d, home, fam), [p, k] = firstCall(d, home, fam); return l.length ? `${l.map(p => p.n).join(', ')}. 오늘 자리는 전화로 물어보세요.` : k === 1 ? `AI가 꼽지 않은 ${josa(p.n, '은/는')} 이 주소에 주민 요금을 받습니다. 오늘 자리는 전화로 물어보세요.` : p ? `가까운 ${josa(p.n, '은/는')} 다른 지역 요금을 정해 두었습니다. 이 주소로 되는지 전화로 물어보세요.` : ''; };
// 요금 줄: [종류, 관내, 관외, 기간]
export const fee = f => `<tr><td>${esc(f[0])}${f[3] ? ` <small>${f[3]}년</small>` : ''}</td><td>${f[1] ? won(f[1]) : '전화로'}</td><td>${f[2] ? won(f[2]) : '없음'}</td></tr>`;
export const fees = l => l.length ? `<table class="fires"><tr><th>사용료</th><th>그 지역 주민</th><th>다른 지역</th></tr>${l.map(fee).join('')}</table>` : '';
export const band = (d, home) => { const { mine, rest } = others(d.pub, home), l = [...mine, ...rest].slice(0, Math.max(6, mine.length));
  const row = p => { const f = p.f.find(f => mine.includes(p) ? f[1] : f[2]); return `<li><button type="button" data-open="${p.k}"><b>${esc(p.n)}</b><span>${esc(p.g)}. ${mine.includes(p) ? `주민 요금${f ? ' ' + won(f[1]) : '은 전화로'}` : `다른 지역 요금 ${won(f[2])}, 조건은 전화로`}</span></button></li>`; };
  return `<p>${mine.length ? `${esc(where(home))} 주소에 주민 요금을 받는 공설 ${mine.length}곳이 AI 답에는 없었습니다.${l.length > mine.length ? ' 그 아래는 가까운 곳 중 다른 지역 요금을 정해 둔 곳입니다.' : ''}` : 'AI 답에 없던 공설 가운데 가까우면서 다른 지역 요금을 정해 둔 곳입니다.'}</p><ul class="band">${l.map(row).join('')}</ul>`; };
// 화장장: [시도, 시군구, 이름, 전화, 관내, 관외, 관내로 보는 주소들]
export const pyre = (d, home) => { const l = d.fires.filter(f => f[4] && covers(f[6], home)).sort((a, b) => a[4] - b[4]), far = d.fires.filter(f => f[5] && !covers(f[6], home) && near(f[0], home)).sort((a, b) => near(b[0], home) - near(a[0], home) || a[5] - b[5])[0];
  return `${l.length ? `${l.slice(0, 2).map(f => `${esc(f[2])} 주민 요금 <b>${won(f[4])}</b>`).join(', ')}.` : '이 주소에 주민 요금을 받는 화장장은 확인하지 못했습니다.'}${far ? ` ${esc(josa(far[2], '은/는'))} 다른 지역 요금 <b>${won(far[5])}</b>.` : ''} 화장 예약은 장례식장이 e하늘로 합니다.`; };

export const WHO = ['큰딸', '큰아들', '막내', '배우자'], ANS = ['자리 있음', '자리 없음', '다시 걸기'];
export const dial = t => String(t || '').replace(/^0\d+-(?=1[5-9]\d\d-)/, '').replace(/[^\d+]/g, '');
// 칸을 눌렀을 때: 자격과 요금 → 전화와 맡을 사람 → AI가 한 말
export function sheet(d, p, st) {
  const ai = d.ai.includes(p), v = ai ? verdict(p, st.h, st.f) : covers(p.in, st.h) ? { s: 'in', a: '이 주소는 주민 요금', b: '' } : { s: 'ask', a: '다른 지역 요금 있음', b: '조건은 전화로' }, r = p.r, g = st.g[p.k] || [], alt = ['full', 'no'].includes(v.s) && instead(d, p, st.h, st.f);
  return `<header><button type="button" data-x>닫기</button></header><h2 tabindex="-1">${esc(p.n)}</h2><p class="sub">${esc(p.g)}, ${p.o === 0 ? '사설' : '공설'}</p>
<p class="state ${v.s}">${v.a}${v.b ? `<small>${esc(v.b)}</small>` : ''}${TAIL[v.s] ? `<small>${TAIL[v.s]}</small>` : ''}</p>
${alt ? `<p>대신 이 주소로 되는 곳: <button type="button" class="ln" data-open="${alt.k}">${esc(alt.n)}</button></p>` : ''}
${r?.say ? `<p>${esc(r.say)}</p>` : ''}${p.s ? `<p>${esc(p.s)}</p>` : ''}${fees(p.f || [])}
<p class="sub">${p.d ? `<a href="${esc(p.u)}">공식 누리집</a> ${p.d} 확인. ` : ''}${p.f?.length ? '요금은 보건복지부 2026-11-17 자료나 공식 누리집의 개인 한 분 사용료입니다. 관리비는 따로일 수 있습니다.' : p.o === 0 ? '사설은 자리와 위치마다 값이 다릅니다. 전화로 견적을 받으세요.' : ''}</p>
<p class="picks">${p.t ? `<a class="tel" href="tel:${dial(p.t)}"><span>전화하기</span> <span>${esc(p.t)}</span></a>` : '<span class="none">정부 목록에서 전화번호를 찾지 못했습니다.</span>'}</p>
<h3>전화로 물을 말</h3><ol class="asks">${asks(p, st.h, st.f).map(t => `<li>${esc(t)}</li>`).join('')}</ol>
<h3>누가 맡을까요</h3><p class="set">${WHO.map(w => `<button type="button" data-who="${w}" aria-pressed="${g[0] === w}">${w}</button>`).join('')}<input maxlength="10" aria-label="맡을 사람 직접 적기" placeholder="직접 적기" value="${esc(g[0] && !WHO.includes(g[0]) ? g[0] : '')}"></p>
<h3>전화해 보니</h3><p class="set">${ANS.map(w => `<button type="button" data-ans="${w}" aria-pressed="${g[1] === w}">${w}</button>`).join('')}</p>
<p><input class="note" maxlength="40" aria-label="들은 말 적기" placeholder="들은 말 적기: 32만 원, 서류 두 가지" value="${esc(g[2] || '')}"></p>
${g[1] || g[2] ? `<p class="heard">${esc(memo(p, g))}</p><p><button type="button" class="pick" data-line>이 한 줄 가족에게 보내기</button></p>` : ''}
<p><button type="button" class="pick" data-site aria-pressed="${st.s === p.k}">${st.s === p.k ? '장지로 정한 곳. 누르면 취소' : '장지로 정하기'}</button></p>
${ai ? `<h3>AI가 한 말</h3>${p.q.map(([who, w, t]) => `<blockquote><p>${esc(t)}</p><cite>${esc(who)}, ${esc(w)} 측정</cite></blockquote>`).join('') || '<p class="sub">이름만 꼽고 따로 한 말은 없습니다.</p>'}<p class="more"><a href="${esc(p.e)}">GenRank.com에서 이곳 보기</a> <a href="p/${p.k}.html">이곳만 따로 보기</a> <small>${day(d.stat.last)} 주까지 최근 4주 답 ${p.c}개, 마지막으로 꼽힌 ${day(p.w)} 주</small></p>` : '<p class="sub">최근 네 주 AI 답에 없던 곳입니다. 출처는 보건복지부 자료입니다.</p>'}`;
}
// 전화할 곳 목록. 가족에게 보내는 글과 같은 내용이다
export const calls = (d, st) => { const all = [...d.ai, ...d.pub]; return Object.entries(st.g).map(([k, g]) => [all.find(p => p.k === k), g]).filter(x => x[0]); };
export const list = (d, st) => calls(d, st).map(([p, [who, ans, note]]) => `<li><button type="button" data-open="${p.k}"><b>${esc(p.n)}</b><span>${st.s === p.k ? '장지로 정한 곳. ' : ''}${who ? esc(who) + ' 님이 맡음' : '맡을 사람 없음'}${ans ? `, ${esc(ans)}` : ''}${note ? `. ${esc(note)}` : ''}</span></button>${p.t ? `<a href="tel:${dial(p.t)}">${esc(p.t)}</a>` : ''}</li>`).join('');
export const text = (d, st) => [`모실 곳을 나눠 전화해요. 고인이 사시던 곳: ${where(st.h)}`, ...calls(d, st).map(([p, [who, ans, note]]) => `${who ? who + ': ' : ''}${p.n} ${p.t || ''}${ans || note ? ` (${[ans, note].filter(Boolean).join(', ')})` : ''}`.trim())].join('\n');
