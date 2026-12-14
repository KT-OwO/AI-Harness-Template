import { execFileSync } from 'node:child_process';
import { criteria, main, root } from './validate.mjs';

export function impact(protectedPaths, cwd = root, base = process.env.HARNESS_BASE || 'HEAD') {
  const git = (...args) => execFileSync('git', ['--no-optional-locks', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe'], timeout: 15000, maxBuffer: 8 * 1024 * 1024
  });
  if (git('rev-parse','--show-prefix').trim()) throw new Error('Not repo root');
  const revision = git('rev-parse','--verify','--end-of-options',base + '^{commit}').trim();
  const paths = [
    git('diff','--name-only','--no-renames','--no-ext-diff','-z',revision,'--'),
    git('diff','--cached','--name-only','--no-renames','--no-ext-diff','-z',revision,'--'),
    git('ls-files','--others','--exclude-standard','-z')
  ].flatMap(s => s.split('\0').filter(Boolean));
  const changed = [...new Set(paths)].sort();
  const blocked = changed.filter(file => protectedPaths.some(p =>
    (file.toLowerCase() + '/').startsWith(p.toLowerCase() + '/')));
  return {revision, changed, blocked};
}

if (main(import.meta.url)) {
  try {
    const result = impact(criteria().guardrails.protectedPaths);
    console.log(JSON.stringify(result,null,2));
    if (result.blocked.length) process.exitCode = 1;
  } catch {
    console.error('Check criteria, Git ownership, repository root and HARNESS_BASE.');
    process.exitCode = 2;
  }
}
