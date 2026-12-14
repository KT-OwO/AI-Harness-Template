import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const main = url => resolve(process.argv[1] || '.') === fileURLToPath(url);
const read = path => readFileSync(resolve(root, path), 'utf8').replace(/^\uFEFF/, '');
export const json = path => JSON.parse(read(path));
export const token = s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(s);

function requireValue(ok, field) {
  if (!ok) throw new Error('Invalid: ' + field);
}

function fields(obj, names) {
  requireValue(obj && Object.keys(obj).sort().join(' ') === names.split(' ').sort().join(' '), names);
}

export function validate(c) {
  fields(c, 'version project checks guardrails retry');
  fields(c.guardrails, 'protectedPaths');
  fields(c.retry, 'maxAttempts');
  requireValue(c.version === 1 && (c.project === '' || token(c.project)), 'version/project');
  const paths = c.guardrails.protectedPaths;
  requireValue(Array.isArray(paths) && paths.every(p => typeof p === 'string' &&
    !/[\\:*?"<>|\x00-\x1f]/.test(p) && p.split('/').every(x => x.trim() && x !== '..' && x !== '.')), 'protectedPaths');
  requireValue([1, 2, 3].includes(c.retry.maxAttempts), 'maxAttempts');
  requireValue(Array.isArray(c.checks), 'checks');
  const ids = new Set();
  for (const [i, check] of c.checks.entries()) {
    fields(check, 'id command args required timeoutSeconds');
    const { id, command, args, required, timeoutSeconds } = check;
    requireValue(token(id) && !ids.has(id) && typeof required === 'boolean' &&
      typeof command === 'string' && command.trim() && !command.includes('\0') &&
      Array.isArray(args) && args.every(a => typeof a === 'string' && !a.includes('\0')) &&
      Number.isInteger(timeoutSeconds) && timeoutSeconds > 0 && timeoutSeconds <= 3600, 'checks[' + i + ']');
    ids.add(id);
  }
  requireValue(c.checks.length === 0 || (c.project && c.checks.some(x => x.required)), 'project/required');
  return c;
}

export const criteria = () => validate(json('harness/evaluations/criteria.json'));

export function verifyTemplate() {
  for (const path of ['AGENTS.md', 'harness/evaluations/rubric.md',
    ...['project','constraints','architecture','coding-rules','design-system'].map(n => 'harness/context/' + n + '.md')]) {
    requireValue(read(path).trim(), path);
  }
  const cases = json('harness/evaluations/test-cases.json');
  const names = new Set(cases.map(c => c.expectedSkill));
  for (const name of ['project-setup','implementation','impact-analysis','testing','code-review','debugging','harness-improvement']) {
    const path = '.agents/skills/' + name + '/SKILL.md';
    const skill = read(path).replaceAll('\r\n', '\n');
    requireValue(names.has(name) && skill.startsWith('---\nname: ' + name + '\n') &&
      /\ndescription: .+\n---\n[\s\S]*\S/.test(skill), path);
  }
  requireValue(names.has(null) && cases.every(c => c.prompt?.trim()), 'test-cases');
  json('harness/evaluations/result.schema.json');
}

if (main(import.meta.url)) {
  try {
    verifyTemplate();
    console.log(criteria().checks.length ? 'Configuration OK' : 'Template OK / project unconfigured');
  } catch (e) {
    console.error(e.message.startsWith('Invalid:') ? e.message : 'Missing or malformed template file');
    process.exitCode = 2;
  }
}
