// AI 추천의 뿌리: AI가 답에 근거로 붙인 웹 주소(GenRank.com API의 responses[].citations)를 사이트별로 묶는다
// 여러 AI가 같은 사이트를 붙였다면, 추천 수만큼 따로 확인된 것이 아니다.
// 주소는 답 전체에 붙은 것이라 어느 장례식장을 두고 읽었는지는 알 수 없다. 베꼈다거나 광고라고 말하지 않는다
import { domainToUnicode } from 'node:url';

// 여러 사람이 글을 올리거나 검색 결과를 모은 곳은 주소가 같아도 같은 근거가 아니라서 세지 않는다. GenRank.com도 뺀다
const MANY = /(^|\.)(naver\.com|naver\.me|google\.com|google\.co\.kr|youtube\.com|youtu\.be|tistory\.com|daum\.net|kakao\.com|brunch\.co\.kr|instagram\.com|facebook\.com|threads\.com|x\.com|namu\.wiki|wikipedia\.org|genrank\.com)$/;
// 이름을 확인한 사이트. 나머지는 주소를 그대로 적는다
const NAME = { 'goifuneral.co.kr': ['고이장례연구소', '장례 서비스 회사'] };

// www.goifuneral.co.kr, parlor.goifuneral.co.kr → goifuneral.co.kr
export const site = url => { let h; try { const u = new URL(url); if (!/^https?:$/.test(u.protocol)) return ''; h = u.hostname; } catch { return ''; }
  const p = h.split('.'); return p.slice(/^(co|or|go|ac|ne|re|pe)$/.test(p.at(-2)) && p.at(-1) === 'kr' ? -3 : -2).join('.'); };
export const label = s => NAME[s]?.[0] || domainToUnicode(s) || s;
export const about = s => NAME[s]?.[1] || '';
export const shared = s => s && !MANY.test(s);

// 답 하나가 붙인 사이트 → Map(사이트 → 처음 나온 주소)
export const cited = answer => { const m = new Map(); for (const c of answer.citations || []) { const s = site(c.url); if (s && !m.has(s)) m.set(s, c.url); } return m; };

// 고른 답들이 가장 많이 함께 붙인 사이트 → [사이트, 붙인 답의 자리]. 둘 이상이 함께 붙인 곳이 없으면 null
export function common(maps, among = maps.map((_, i) => i)) {
  const by = new Map();
  for (const i of among) for (const s of maps[i].keys()) if (shared(s)) by.set(s, [...(by.get(s) || []), i]);
  const best = [...by].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0];
  return best && best[1].length > 1 ? best : null;
}

console.assert(site('https://parlor.goifuneral.co.kr/a') === 'goifuneral.co.kr' && site('https://www.xbugo.com/') === 'xbugo.com' && site('javascript:alert(1)') === '' && !shared(site('https://blog.naver.com/x')));
{ const m = l => cited({ citations: l.map(url => ({ url })) }), a = [m(['https://a.com/1', 'https://a.com/2', 'https://blog.naver.com/1']), m(['https://www.a.com/3', 'https://blog.naver.com/2']), m(['https://b.kr'])];
  console.assert(common(a).join() === 'a.com,0,1' && common(a, [0, 2]) === null); }
