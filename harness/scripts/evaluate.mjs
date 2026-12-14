import { spawnSync } from 'node:child_process';
import { main, root } from './validate.mjs';

export function runCheck(check, cwd = root) {
  let {id, required, command, args, timeoutSeconds} = check;
  const start = Date.now();
  // Windows npm.cmd needs cmd.exe. Only allow simple script names.
  if (process.platform === 'win32' && /^npm(\.cmd)?$/i.test(command)) {
    if (!(args.length === 1 && args[0] === 'test') &&
        !(args.length === 2 && args[0] === 'run' && /^[a-zA-Z0-9_:.-]+$/.test(args[1]))) {
      return {id, required, status:'error', reason:'unsupported-npm-args', code:null, ms:0};
    }
    command = 'cmd.exe';
    args = ['/d','/c','npm.cmd',...args];
  }
  if (command === 'node') command = process.execPath;
  const result = spawnSync(command, args, {
    cwd, shell:false, stdio:'ignore', windowsHide:true,
    env:{...process.env, HARNESS_CHECK_ACTIVE:'1'},
    timeout:timeoutSeconds * 1000, killSignal:'SIGKILL'
  });
  const reason = result.error?.code || result.signal || null;
  const code = result.status ?? null;
  const status = reason || code === null ? 'error' : code === 0 ? 'passed' : 'failed';
  return {id, required, status, reason, code, ms:Date.now() - start};
}

export function evaluate(config, cwd = root) {
  const checks = [];
  for (const check of config.checks) {
    const attempts = [];
    do {
      attempts.push(runCheck(check, cwd));
    } while (attempts.at(-1).status === 'failed' && attempts.length < config.retry.maxAttempts);
    checks.push({...attempts.at(-1), attempts});
  }
  const required = checks.filter(x => x.required);
  const status = !required.length ? 'unconfigured' :
    required.some(x => x.status === 'error') ? 'error' :
    required.every(x => x.status === 'passed') ? 'passed' : 'failed';
  return {status, checks};
}

if (main(import.meta.url)) {
  import('./quality-gate.mjs').then(({ cli }) => cli());
}
