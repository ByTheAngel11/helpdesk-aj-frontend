import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}
const modules = [...files('js').filter(file => file.endsWith('.js')), 'server.mjs'];
for (const file of modules) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
const pages = ['index.html', ...files('pages').filter(file => file.endsWith('.html'))];
for (const file of pages) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(/(?:src|href)="(\/(?:js|css|pages)\/[^"?#]+)"/g)) {
    if (!existsSync(`.${match[1]}`)) {
      throw new Error(`${file}: recurso ausente ${match[1]}`);
    }
  }
}
console.log(`${modules.length} módulos y ${pages.length} páginas verificados.`);
