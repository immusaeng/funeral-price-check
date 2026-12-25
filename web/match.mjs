// GenRank 이름 ↔ 복지부 장례식장 목록 이름 매칭
const norm = s => s.replace(/\([^)]*\)|주식회사|의료법인|재단법인|학교법인|사회복지법인|[\s·]/g, '');
const core = s => norm(s).replace(/대(?=병원)/, '').replace(/(전문)?장례(식장|예식장|문화원|원)|대학교|대학|학교|광역시|특별자치도|의료원$/g, x => x === '의료원' ? x : '');
// 눈검사로 같은 곳이라 판단한 표기(자동 규칙 밖)
export const alias = { '인제대학교 일산백병원 장례식장': '일산백장례서비스(주)', '인제대학교 일산백병원': '일산백장례서비스(주)', '국민건강보험 일산병원 장례식장': '국민건강보험공단일산병원장례식장', '보훈공단 중앙보훈병원 장례식장': '한국보훈복지의료공단중앙보훈병원', '양산부산대학교병원 장례식장': '보람상조개발(주)양산부산대병원장례식장', '한림대학교 강남성심병원 장례식장': '한림대 강남성심병원장례식장', '서울은평성모장례식장': '가톨릭대학교 은평성모장례식장', '온병원 장례식장': '온종합병원 장례식장', '고신대 복음병원 장례식장': '고신대병원 장례식장', '쉴낙원 빌리브세웅병원장례식장': '빌리브 세웅병원 쉴낙원 장례식장', '대구가톨릭대학교병원 장례식장': '대구가톨릭대학교의료원 장례식장', '케이병원 장례식장 예지원': 'k병원장례식장 예지원', '영남대학교병원': '영남대학교의료원 장례식장', '원주 바른장례식장': '(주)서원 바른장례식장' };
const notHome = /네이버 예약|화장장/;
export function match(name, list) {
  const n = norm(name), c = core(name);
  const exact = list.filter(r => norm(r[2]) === n);
  if (exact.length) return { how: '정확', hit: exact };
  const same = list.filter(r => core(r[2]) === c);
  if (same.length) return { how: '표기차', hit: same };
  const part = c.length >= 3 ? list.filter(r => { const d = core(r[2]); return d.length >= 3 && (d.includes(c) || c.includes(d)); }) : [];
  return part.length ? { how: '부분(눈검사)', hit: part } : { how: '없음', hit: [] };
}
console.assert(match('가나 장례식장', [[, , '가나장례식장']]).how === '정확' && match('없는곳', [[, , '가나장례식장']]).how === '없음');
