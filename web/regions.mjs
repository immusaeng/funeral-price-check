// GenRank 지역 ↔ 복지부 시설 목록의 시도·시군구
const merged = { '광주광역시': '전남광주통합특별시', '전라남도': '전남광주통합특별시' };
export function inRegion(region, parentName, row) {
  const [sido, sigungu, , addr] = row;
  if (region.level === 'sido') {
    if (region.name_ko === '광주광역시') return sido === '전남광주통합특별시' && /^(동구|서구|남구|북구|광산구)$/.test(sigungu);
    return sido === region.name_ko;
  }
  if (sido !== (merged[parentName] || parentName)) return false;
  const [city, gu] = region.name_ko.split(' ');
  return (sigungu === city || sigungu.startsWith(city + ' ')) && (!gu || sigungu.includes(gu) || addr.includes(gu));
}
