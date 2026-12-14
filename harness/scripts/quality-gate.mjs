import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { criteria, main, root, token, validate, verifyTemplate } from './validate.mjs';
import { impact } from './impact-analysis.mjs';
import { evaluate } from './evaluate.mjs';

export function gate(report, config, cwd = root) {
  validate(config);
  report.criteriaHash = createHash('sha256').update(JSON.stringify(config)).digest('hex');
  if (!config.checks.length) return 'unconfigured';
  report.stage = 'git-before';
  report.diff = impact(config.guardrails.protectedPaths, cwd);
  if (report.diff.blocked.length) return 'blocked';
  report.stage = 'checks';
  const result = evaluate(config, cwd);
  report.checks = result.checks;
  report.stage = 'git-after';
  report.diff = impact(config.guardrails.protectedPaths, cwd, report.diff.revision);
  if (report.diff.blocked.length) return 'blocked';
  report.stage = 'checks';
  return result.status;
}

export function summary(r) {
  return [
    '# ' + r.status,
    '', r.at + ' / ' + r.task + ' / ' + r.stage + ' / ' + r.ms + ' ms', '',
    ...r.checks.map(c => '- ' + c.id + ' (' + (c.required ? 'required' : 'optional') + ') ' +
      c.status + ' / ' + (c.reason || c.code) + ' / attempts ' + c.attempts.length),
    '', 'Changed files: ' + (r.diff?.changed.length ?? 'unknown'),
    'Protected files: ' + (r.diff?.blocked.length ?? 'unknown'), ''
  ].join('\n');
}

export function save(report, cwd = root) {
  const dir = join(cwd,'harness/reports');
  mkdirSync(join(dir,'history'), {recursive:true});
  const body = JSON.stringify(report,null,2) + '\n';
  writeFileSync(join(dir,'history',report.id + '.json'),body,{flag:'wx'});
  for (const [ext,data] of [['md',summary(report)],['json',body]]) {
    const tmp = join(dir,report.id + '.' + ext);
    writeFileSync(tmp,data,{flag:'wx'});
    renameSync(tmp,join(dir,'latest.' + ext));
  }
}

export function cli() {
  if (process.env.HARNESS_CHECK_ACTIVE === '1') {
    console.error('Recursive gate invocation');
    process.exitCode = 2;
    return;
  }
  const start = Date.now();
  const id = randomUUID();
  const task = process.env.HARNESS_TASK || id;
  const report = {version:1,id,task:token(task) ? task : id,at:new Date().toISOString(),
    stage:'configuration', status:'error', checks:[], criteriaHash:null, diff:null};
  try {
    verifyTemplate();
    report.status = gate(report,criteria());
  } catch {
    console.error('Cannot evaluate at ' + report.stage + '. Check template, Git access and base commit.');
  }
  report.ms = Date.now() - start;
  console.log(summary(report));
  process.exitCode = {passed:0,failed:1,blocked:1,error:2,unconfigured:2}[report.status];
  try {
    save(report);
  } catch {
    console.error('Report write failed. Ignore previous reports.');
    process.exitCode = 2;
  }
}

if (main(import.meta.url)) cli();
