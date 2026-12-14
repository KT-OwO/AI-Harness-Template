import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, main } from './validate.mjs';

export function metrics(reports) {
  const groups = new Map();
  for (const r of reports) {
    const key = r.version + '/' + (r.criteriaHash ?? 'invalid');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return Array.from(groups, ([key, rows]) => {
    rows.sort((a,b) => a.at.localeCompare(b.at));
    const first = new Map();
    for (const row of rows) if (!first.has(row.task)) first.set(row.task,row);
    const passed = rows.filter(r => r.status === 'passed').length;
    const retries = r => r.checks.reduce((n,c) => n+c.attempts.length-1,0);
    return {key,runs:rows.length,passed,passRate:passed/rows.length,tasks:first.size,
      firstPassRate:[...first.values()].filter(r => r.status === 'passed' && !retries(r)).length/first.size,
      retries:rows.reduce((n,r) => n+retries(r),0),
      meanMs:Math.round(rows.reduce((n,r) => n+r.ms,0)/rows.length)};
  });
}

if (main(import.meta.url)) {
  const dir = join(root,'harness/reports/history');
  try {
    const files = readdirSync(dir).filter(n => n.endsWith('.json'));
    console.log(JSON.stringify(metrics(files.map(f => JSON.parse(readFileSync(join(dir,f),'utf8')))),null,2));
  } catch (e) {
    if (e.code === 'ENOENT') console.log('[]');
    else {
      console.error('Cannot aggregate history');
      process.exitCode = 2;
    }
  }
}
