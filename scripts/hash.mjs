#!/usr/bin/env node
/**
 * Atualiza os números `?v=hash` (cache-busting) de todos os ficheiros referenciados em
 * index.html e js/*.js, usando o hash do conteúdo. Corre antes de cada publicação:
 *   node scripts/hash.mjs
 * Substitui o antigo script /tmp/edits/hash2.py que vivia fora do repositório.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';

const hash = (p) => createHash('md5').update(readFileSync(p)).digest('hex');
const alvos = ['index.html', ...readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => `js/${f}`)];
let mudou = 0;
for (const f of alvos) {
  const antes = readFileSync(f, 'utf8');
  // caminhos «js/x.js?v=», «css/…», «img/…», «modelos/…» e também relativos ao próprio ficheiro («./mundo3d.js?v=» dentro de js/):
  // antes só os primeiros eram renovados, e o import() do mundo3d ficava preso à versão antiga em cache
  const depois = antes.replace(/((?:\.\/)?(?:js|css|img|modelos)?\/?[\w./-]+\.(?:js|css|webp|png|json))\?v=([0-9a-f]+)/g, (m, p, v) => {
    const alvo = p.startsWith('./') ? `${dirname(f)}/${p.slice(2)}` : p;
    return existsSync(alvo) ? `${p}?v=${hash(alvo).slice(0, v.length < 7 ? 7 : v.length)}` : m;
  });
  if (depois !== antes) { writeFileSync(f, depois); mudou++; console.log('atualizado', f); }
}
console.log(`${mudou} ficheiro(s) atualizado(s)`);
