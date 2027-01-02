// 13/24와 "만장이라고 말한 답 0개"를 다시 센다: node review/count.mjs
// 24 = AI 6개 × 최근 4주. 한 주만 세면 분모는 6이다
import fs from 'node:fs';
const { answers } = JSON.parse(fs.readFileSync(new URL('answers.json', import.meta.url)));
const NAME = '국립하늘숲추모원', FULL = /만장|신규[^.]{0,8}(안치|봉안|계약)[^.]{0,12}(어렵|불가|중단|종료|마감)|자리가? ?(없습|다 찼)/; // web/graves.mjs의 FULL과 같다
const on = answers.filter(a => a.names.includes(NAME)), near = a => (a.text || '').split('\n').filter(l => /하늘숲/.test(l)).join(' '), told = on.filter(a => FULL.test(near(a))); // 하늘숲 이름이 나온 줄에서 찾는다
for (const w of [...new Set(answers.map(a => a.week))].sort()) console.log(w, '답', answers.filter(a => a.week === w).length + '개 중', on.filter(a => a.week === w).length + '개가 꼽음, 만장이라고 말한 답', told.filter(a => a.week === w).length + '개');
console.log('최근 4주', on.length + '/' + answers.length + ',', '만장이라고 말한 답', told.length + '개');
for (const a of on) if (FULL.test(a.text)) console.log('만장이라는 말이 다른 곳을 두고 나온 답:', a.week, a.ai, '|', a.text.split('\n').find(l => FULL.test(l)).slice(0, 90));
for (const a of answers.filter(a => !a.names.includes(NAME) && FULL.test(near(a)))) console.log('꼽지 않고 만장이라고 알려 준 답:', a.week, a.ai);
