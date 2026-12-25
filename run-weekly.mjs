// 작업 스케줄러용: 수집 → 화면 생성, 결과를 data/collect.log 에 남긴다
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
const log = s => fs.appendFileSync(new URL('data/collect.log', import.meta.url), s);
for (const script of ['collect.mjs', 'web/build.mjs']) {
  const r = spawnSync(process.execPath, [script], { cwd: import.meta.dirname, encoding: 'utf8' });
  const out = (r.stdout + r.stderr).split('\n').filter(l => !l.startsWith('{')).join('\n');
  log(`[${new Date().toLocaleString('ko-KR')}] ${script} 종료 ${r.status}\n${out}`);
  if (r.status !== 0) process.exit(1);
}
