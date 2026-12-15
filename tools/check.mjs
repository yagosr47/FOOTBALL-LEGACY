// tools/check.mjs — verifica sintaxe de todos os módulos JS via node --check
import { execFileSync } from 'child_process';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';

const files = [];
function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.js') || f.endsWith('.mjs')) files.push(p);
  }
}
walk('js');
walk('tools');

let failed = 0;
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    console.log('OK  ', f);
  } catch (e) {
    console.error('FAIL', f, String(e.stderr || e.message));
    failed++;
  }
}
console.log(failed ? `${failed} arquivo(s) com erro` : 'Todos os arquivos OK');
process.exit(failed ? 1 : 0);
