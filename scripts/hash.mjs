#!/usr/bin/env node
/**
 * Atualiza os números `?v=hash` (cache-busting) de todos os ficheiros referenciados em
 * index.html e js/*.js, usando o hash do conteúdo. Corre antes de cada publicação:
 *   node scripts/hash.mjs
 * Substitui o antigo script /tmp/edits/hash2.py que vivia fora do repositório.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const hash = (p) => createHash('md5').update(readFileSync(p)).digest('hex');
const alvos = ['index.html', ...readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => `js/${f}`)];
let mudou = 0;
for (const f of alvos) {
  const antes = readFileSync(f, 'utf8');
  const depois = antes.replace(/((?:js|css|img|modelos)\/[\w./-]+\.(?:js|css|webp|png|json))\?v=([0-9a-f]+)/g, (m, p, v) =>
    existsSync(p) ? `${p}?v=${hash(p).slice(0, v.length < 7 ? 7 : v.length)}` : m);
  if (depois !== antes) { writeFileSync(f, depois); mudou++; console.log('atualizado', f); }
}
console.log(`${mudou} ficheiro(s) atualizado(s)`);
