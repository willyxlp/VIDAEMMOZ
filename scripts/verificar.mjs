#!/usr/bin/env node
/**
 * Verificação rápida antes de publicar. Corre com `npm run verificar`.
 * 1. Sintaxe de todos os ficheiros JS (node --check).
 * 2. Todos os <script src> e <link href> locais do index.html existem.
 * 3. Procura segredos óbvios (chaves privadas) no código do cliente.
 * Sai com código 1 se algo falhar — o CI bloqueia a publicação.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

let erros = 0;
const falha = (msg) => { console.error('✗ ' + msg); erros++; };

// 1. Sintaxe
const ficheiros = readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => join('js', f));
for (const f of ficheiros) {
  try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
  catch (e) { falha(`Sintaxe inválida em ${f}\n${e.stderr}`); }
}
console.log(`✓ ${ficheiros.length} ficheiros JS com sintaxe válida`);

// 2. Referências do index.html
const html = readFileSync('index.html', 'utf8');
const refs = [...html.matchAll(/(?:src|href)="([^"#?]+)(?:\?[^"]*)?"/g)].map((m) => m[1].replace(/^\/VIDAEMMOZ\//, ''))
  .filter((r) => !/^(https?:|data:|mailto:|\/\/)/.test(r));
for (const r of new Set(refs)) if (!existsSync(r)) falha(`index.html refere ficheiro inexistente: ${r}`);
console.log(`✓ ${new Set(refs).size} referências locais do index.html existem`);

// 3. Segredos
const suspeitos = [/service_role\s*[:=]\s*['"]/i, /sb_secret_[A-Za-z0-9]+/, /-----BEGIN (RSA |EC )?PRIVATE KEY-----/];
for (const f of [...ficheiros, 'config.js', 'index.html']) {
  const txt = readFileSync(f, 'utf8');
  for (const re of suspeitos) if (re.test(txt)) falha(`Possível segredo em ${f} (${re})`);
}
console.log('✓ Sem segredos óbvios no cliente');

if (erros) { console.error(`\n${erros} problema(s).`); process.exit(1); }
console.log('\nTudo certo.');
