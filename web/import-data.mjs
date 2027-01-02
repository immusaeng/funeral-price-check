// 복지부 "전국 장사시설 및 장례용품 가격정보"(data.go.kr 15178866)를 data/funeral 에 준비: node web/import-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const dir = process.argv[2] || path.join(import.meta.dirname, '..', 'data', 'funeral');
const zip = path.join(dir, 'funeral.zip');
fs.mkdirSync(path.join(dir, 'x'), { recursive: true });
if (!fs.existsSync(zip)) {
  const r = await fetch('https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007773328&fileDetailSn=1', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error('내려받기 실패 ' + r.status);
  fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
}
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-xf', 'funeral.zip'], { cwd: dir });
const find = n => fs.readdirSync(dir).find(f => f.startsWith(n + '.'));
fs.copyFileSync(path.join(dir, find(1)), path.join(dir, 'x', 'list.xlsx'));
execFileSync(tar, ['-xf', 'list.xlsx'], { cwd: path.join(dir, 'x') });
fs.copyFileSync(path.join(dir, find(2)), path.join(dir, 'prices.csv'));

const d = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#10;/g, ' ').replace(/&amp;/g, '&');
const read = f => fs.readFileSync(path.join(dir, 'x', 'xl', f), 'utf8');
const strings = [...read('sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => d([...m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(a => a[1]).join('')));
const sheet = n => [...read(`worksheets/sheet${n}.xml`).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r => {
  const o = [];
  for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const i = [...c[1]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, v = (c[3] || '').match(/<v>([\s\S]*?)<\/v>/);
    o[i] = v ? (c[2].includes('t="s"') ? strings[+v[1]] : d(v[1])) : '';
  }
  return o;
});
const rows = sheet(1), fire = sheet(2); // 장례식장, 화장시설
if (rows[0]?.[2] !== '시설명' || rows.length < 1000) throw new Error('시설 목록 형식이 달라졌습니다');
if (fire[0]?.[2] !== '시설명' || fire.length < 40) throw new Error('화장시설 목록 형식이 달라졌습니다');
fs.writeFileSync(path.join(dir, 'funeral-list.json'), JSON.stringify(rows));
fs.writeFileSync(path.join(dir, 'fire-list.json'), JSON.stringify(fire));
// 모실 곳: 자연장지, 봉안시설. 묘지는 AI가 말한 이름을 잇는 데만 쓴다. [종류, 시도, 시군구, 이름, 주소, 전화, 누리집, 공설|사설]
const rest = [3, 4, 5].flatMap(n => {
  const l = sheet(n);
  if (l[0]?.[2] !== '시설명' || l.length < 100 || !l.some(r => r[13] === '공설')) throw new Error('모실 곳 목록 형식이 달라졌습니다 ' + n);
  return l.slice(1).filter(r => r[2]).map(r => [['자연장', '봉안', '묘지'][n - 3], r[0], r[1], r[2].replace(/\s+/g, ' ').trim(), r[3], r[4] || '', r[6] || '', r[13]]);
});
fs.writeFileSync(path.join(dir, 'rest-list.json'), JSON.stringify(rest));
console.log('장례식장', rows.length - 1, '곳, 가격 파일', (fs.statSync(path.join(dir, 'prices.csv')).size / 1e6).toFixed(1), 'MB');
