// Builds apps-script/Code.gs = js/rules.js + apps-script/server.js
// Usage: node scripts/build.mjs        (writes Code.gs)
//        node scripts/build.mjs --check (fails if Code.gs is out of date)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export function buildCode() {
  const rules = readFileSync(join(root, 'js/rules.js'), 'utf8');
  const server = readFileSync(join(root, 'apps-script/server.js'), 'utf8');
  return [
    '// ==================================================================',
    '// Four Colleges, One Wallet: Code.gs (GENERATED, do not edit by hand)',
    '// Made by `node scripts/build.mjs` from js/rules.js + apps-script/server.js.',
    '// Paste this whole file into Extensions > Apps Script > Code.gs.',
    '// ==================================================================',
    '',
    rules.replace(/\r\n/g, '\n'),
    '',
    server.replace(/\r\n/g, '\n')
  ].join('\n');
}
export const CODE_PATH = join(root, 'apps-script/Code.gs');

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  const code = buildCode();
  if (process.argv.includes('--check')) {
    const cur = existsSync(CODE_PATH) ? readFileSync(CODE_PATH, 'utf8') : '';
    if (cur !== code) { console.error('Code.gs is out of date. Run: node scripts/build.mjs'); process.exit(1); }
    console.log('Code.gs is up to date.');
  } else {
    writeFileSync(CODE_PATH, code);
    console.log('Wrote apps-script/Code.gs (' + code.length + ' characters).');
  }
}
