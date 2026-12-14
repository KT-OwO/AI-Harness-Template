import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criteria, json, root, validate, verifyTemplate } from '../scripts/validate.mjs';
import { evaluate, runCheck } from '../scripts/evaluate.mjs';
import { gate } from '../scripts/quality-gate.mjs';
import { impact } from '../scripts/impact-analysis.mjs';
import { metrics } from '../scripts/metrics.mjs';

const check = {id:'unit',command:'node',args:['-e','process.exit(0)'],required:true,timeoutSeconds:5};
const config = {version:1,project:'fixture',checks:[check],guardrails:{protectedPaths:['private.txt']},retry:{maxAttempts:1}};

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(),'harness test '));
  t.after(() => rmSync(cwd,{recursive:true,force:true}));
  const git = (...args) => execFileSync('git',args,{cwd,stdio:'pipe'});
  git('init','-q');
  writeFileSync(join(cwd,'private.txt'),'original');
  git('add','private.txt');
  git('-c','user.name=Fixture','-c','user.email=test@example.invalid','-c','commit.gpgSign=false','commit','-qm','base');
  return {cwd,git};
}

test('template, examples, skill metadata and review cases', () => {
  verifyTemplate();
  criteria();
  for (const name of ['nodejs','python','dotnet']) validate(json('harness/examples/'+name+'/criteria.json'));
  assert.equal(json('harness/examples/hooks/hooks.json').hooks.SessionStart[0].hooks[0].timeout,10);
});

test('invalid settings fail closed', () => {
  for (const checks of [[check,check],[{...check,required:false}],[{...check,timeoutSeconds:0}],
    [{...check,args:'oops'}],[{...check,skipped:true}]]) assert.throws(() => validate({...config,checks}));
  assert.throws(() => validate({...config,retry:{maxAttempts:4}}));
  assert.throws(() => validate({...config,guardrails:{protectedPaths:['../path']}}));
});

const samples = {empty:[],missing:[{...check,command:'missing-harness-command-91c2'}],
  nonzero:[{...check,args:['-e','process.exit(9)']}],success:[check]};
for (const {id,expected} of json('harness/feedback/regression-cases.json')) {
  test('regression ' + id, () => {
    assert.equal(evaluate({...config,checks:samples[id]}).status,expected);
  });
}

test('timeout cannot pass', () => {
  const r = runCheck({...check,args:['-e','setTimeout(()=>{},5000)'],timeoutSeconds:1});
  assert.equal(r.status,'error');
  assert.equal(r.reason,'ETIMEDOUT');
});

test('bounded retries and optional failures', () => {
  const result = evaluate({...config,retry:{maxAttempts:2},
    checks:[check,{...samples.nonzero[0],id:'optional',required:false}]});
  assert.equal(result.status,'passed');
  assert.equal(result.checks[1].attempts.length,2);
});

test('staged rename, Unicode untracked paths and invalid base', t => {
  const {cwd,git} = fixture(t);
  renameSync(join(cwd,'private.txt'),join(cwd,'new.txt'));
  git('add','-A');
  writeFileSync(join(cwd,'日本語 file'),'');
  const report = {};
  assert.equal(gate(report,config,cwd),'blocked');
  assert.equal(report.stage,'git-before');
  assert.deepEqual(report.diff.blocked,['private.txt']);
  assert.ok(report.diff.changed.includes('日本語 file'));
  assert.throws(() => impact([],cwd,'invalid-revision'));
});

test('a check changing protected files cannot pass', t => {
  const {cwd} = fixture(t);
  const report = {};
  const args = ['-e',"require('fs').writeFileSync('private.txt','changed')"];
  assert.equal(gate(report,{...config,checks:[{...check,args}]},cwd),'blocked');
  assert.equal(report.stage,'git-after');
});

test('portable CLI, exit codes, report privacy and metrics', t => {
  const {cwd} = fixture(t);
  for (const file of ['AGENTS.md','.agents/skills','harness/scripts','harness/context','harness/evaluations']) {
    cpSync(join(root,file),join(cwd,file),{recursive:true});
  }
  const run = (c,code) => {
    writeFileSync(join(cwd,'harness/evaluations/criteria.json'),JSON.stringify(c));
    const r = spawnSync(process.execPath,['harness/scripts/quality-gate.mjs'],{
      cwd,encoding:'utf8',env:{...process.env,HARNESS_BASE:'HEAD',HARNESS_TASK:'trial',HARNESS_CHECK_ACTIVE:''}
    });
    assert.equal(r.status,code,r.stderr);
    const body = readFileSync(join(cwd,'harness/reports/latest.json'),'utf8');
    assert.ok(!body.includes('SECRET_MARKER'));
    const report = JSON.parse(body);
    assert.deepEqual(Object.keys(report).sort(),json('harness/evaluations/result.schema.json').required.sort());
    return report;
  };
  const success = run({...config,checks:[{...check,args:['-e',"console.log('SECRET_MARKER')"]}]},0);
  assert.equal(success.status,'passed');
  assert.equal(run({...config,checks:samples.nonzero},1).status,'failed');
  assert.equal(run({...config,checks:[{...check,args:['harness/scripts/evaluate.mjs']}]},1).checks[0].code,2);
  assert.equal(run({...config,checks:[]},2).status,'unconfigured');
  assert.equal(run({},2).status,'error');
  assert.equal(metrics([success,success])[0].tasks,1);
  assert.equal(metrics([success,success])[0].passRate,1);
});
