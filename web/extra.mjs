// 빈소 말고 드는 돈 네 가지를 복지부 요금표에서 읽는다: 한 끼, 제단 꽃, 장례지도사(염습·입관), 영구차
// 행 p: [시설종류, 순번, 이름, 항목, 품종, 품명, 세부내용, 금액]. 읽지 못하는 단위는 추정하지 않고 뺀다
// → { m: [한 끼, 1 반찬까지 든 한 상], a: [제단 꽃 최저, 최고], d: 염습·입관비, i: [입관실 사용료, 1 상조로 할 때의 값], l: [리무진, 기준], b: [버스, 기준] }. 없는 것은 넣지 않는다
const text = p => `${p[5]} ${p[6]}`.replace(/\s+/g, ' ').trim(), low = l => l.length ? Math.min(...l) : 0, first = l => [...l].sort((x, y) => x[0] - y[0])[0];
// 한 사람 몫 값. '50인분', '30인', '30人', '1그릇'처럼 몇 사람 것인지 적힌 행만
const head = p => { const n = +(text(p).match(/(\d+) *(?:인분|인(?![가-힣])|人|그릇)/)?.[1] || (/1식(?! *\d*찬)/.test(p[6]) ? 1 : 0)); return n ? Math.round(p[7] / n) : 0; };
const LOCAL = /관내|주민|[시군도]민(?!장례)|수급자|감면|할인|유공/, OUT = /관외|타 ?시|타 ?지역|외부/;
// 주민에게만 주는 값은 다른 값이 있으면 뺀다
const open = l => { const o = l.filter(p => !LOCAL.test(text(p)) || OUT.test(text(p))); return o.length ? o : l; };
const ODD = /야간|심야|시간 ?외|이후|특수|사고|변사|부패|부검|감염|확진|코로나|중대|아동|소아|영아|유아|\d+세 ?(이하|미만)|소[렴염]|초[렴염]|수시|용품|물품|꽃|처치|수습|폐기|위생|발인|추가|유공자|개장|부속|세트|예식|검안|소독|종교|외국|메이크업|목욕|시트|쓰레기|영결|고깔|자가|소인|아기|인건비|안치|빈소|접객|관보|염베|횡대|액자|결관|화장관|매장관|관리비/;
export function extra(rows) {
  const l = rows.filter(p => +p[7] > 0).map(p => p.map((x, i) => i === 7 ? +x : x)), out = {};
  const food = l.filter(p => p[3] === '식사' || p[4] === '밥류' || p[4] === '국/찌개');
  const isSet = p => /국밥|밥.*(국|개장|찬)|(국|개장).*밥|\d식 *\d찬|반찬.*포함/.test(text(p).replace(/국내산|국산|미국|중국|한국/g, '')) && !/김밥|비빔밥|도시락/.test(text(p));
  const rice = food.filter(p => p[4] === '밥류' && !isSet(p) && /밥|백미|쌀|일반미/.test(p[5]) && !/떡|죽/.test(p[5])).map(head).filter(n => n >= 500 && n <= 3000), soup = food.filter(p => /육[개계]장/.test(text(p)) && !isSet(p)).map(head).filter(n => n >= 1000 && n <= 10000), set = food.filter(isSet).map(head).filter(n => n >= 3000 && n <= 20000);
  if (rice.length && soup.length) out.m = [low(rice) + low(soup), 0]; else if (set.length) out.m = [low(set), 1];
  const altar = l.filter(p => (p[3] === '제단' && p[4] !== '영정장식' || /제단/.test(p[5]) && p[3] !== '제사음식' && p[3] !== '시설임대료') && p[7] >= 200000 && p[7] <= 1e7 && !/송이|꽃관|관 ?(장식|꽃)|염베|입관|차량|리무진|대여|풀세트|수의|효도/.test(text(p))).map(p => p[7]);
  if (altar.length) out.a = [low(altar), Math.max(...altar)];
  const wash = l.filter(p => /염습|입관|대[렴염]|염사/.test(p[5] + p[6] + (p[3] === '염습/입관' ? p[3] : '')) && !/^(입관용품|수의|상주용품|관|제사음식|기타용품)$/.test(p[3]) && !/폐기물|청소비/.test(p[4]) && !ODD.test(text(p)) && p[7] >= 80000 && p[7] <= 1000000), room = p => p[4] === '염습실/입관실' && !/염습[료비]|입관[료비]|대[렴염]/.test(text(p)) || /(염습|입관)실/.test(text(p));
  const work = open(wash.filter(p => !room(p) && !/상조/.test(text(p)))), halls = wash.filter(room), own = halls.filter(p => !/상조|외부|유족/.test(text(p))), hall = open(own.length ? own : halls);
  if (work.length) out.d = low(work.map(p => p[7])); if (hall.length) out.i = [low(hall.map(p => p[7])), own.length ? 0 : 1];
  const car = l.filter(p => (p[3] === '운구차량' || /영구(차|버스)|장의(차|버스)|운구차/.test(p[5])) && p[7] >= 150000 && p[7] <= 1500000 && !/앰뷸|엠블|앰블|구급|이송|리본|현장|명정|장갑|띠|추가 ?(요금|운임)$|초과요금|임종|수습|작업|처치|스타렉스|스타리아|승합|지원/.test(p[4] + text(p)));
  const bus = p => /(?<!트래)버스|(1[2-9]|[2-4]\d)인승/.test(text(p)) || p[4] === '버스' && !/리무진|캐딜락/.test(text(p)), limo = p => !bus(p) && (/리무진|캐[딜디]락|링컨/.test(text(p)) || p[4] === '리무진'), note = p => text(p).slice(0, 40);
  const lim = first(car.filter(limo).map(p => [p[7], note(p)])), b = first(car.filter(bus).map(p => [p[7], note(p)]));
  if (lim) out.l = lim; if (b) out.b = b;
  return out;
}
const row = (c, k, n, d, w) => ['장례식장', '1', 'x', c, k, n, d, String(w)];
console.assert(JSON.stringify(extra([row('식사', '밥류', '밥', '50인분', 50000), row('식사', '국/찌개', '육개장', '25인분', 75000), row('제단', '제단장식', '제단화', '1호', 300000), row('제단', '제단장식', '제단화', '5호', 1000000), row('제단', '제단장식', '제단', '헌화1송이', 1000), row('염습/입관', '일반', '염습실 사용료', '상조 입관', 200000), row('염습/입관', '일반', '입관료', '자체 입관', 300000), row('운구차량', '버스', '영구버스', '수원승화원 왕복 기준', 490000), row('운구차량', '리무진', '캐딜락', '수원승화원 편도 기준', 480000)])) === '{"m":[4000,0],"a":[300000,1000000],"d":300000,"i":[200000,1],"l":[480000,"캐딜락 수원승화원 편도 기준"],"b":[490000,"영구버스 수원승화원 왕복 기준"]}');
console.assert(extra([row('시설임대료', '염습실/입관실', '입관실 사용료(관내)', '관내/1일기준', 150000), row('시설임대료', '염습실/입관실', '입관실 사용료(관외)', '관외/1일기준', 250000)]).i[0] === 250000 && extra([row('식사', '밥류', '국+밥(한우육개장)', '1인분', 6000)]).m[1] === 1 && !extra([row('식사', '밥류', '밥', '10kg', 60000)]).m);
