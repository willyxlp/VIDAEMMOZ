# Arquitetura — Vida em Moz

Site estático (HTML + JavaScript puro) publicado no GitHub Pages, com o backend no Supabase (Postgres + Auth + Realtime).
**Não há bundler**: o navegador carrega os ficheiros `js/*.js` como scripts clássicos, por ordem, e eles partilham variáveis globais.

## Como arranca
1. `index.html` (cerca de 230 linhas): estrutura HTML e a lista de scripts. O CSS vem de `css/base.css`, `css/tema.css`; `telemovel.css` e `apps_fone.css` são carregados por `js/telemovel_tier.js`.
2. `config.js` define o URL e a chave pública (publishable) do Supabase. **Nunca** pôr chaves secretas aqui (`scripts/verificar.mjs` falha se aparecerem).
3. `js/jogo.js` cria o cliente `sb`, trata do login (`sb.auth`), carrega o estado com `sb.rpc('estado')` / `arranque_tudo` e arranca o ciclo de desenho.
4. O 3D (`mundo3d.js`, `viagem3d.js`, `entrada3d.js`…) é `import`ado só quando preciso; se falhar, o jogo cai para o 2D.

## Ordem de carregamento (importa!)
Cada ficheiro pode usar o que os anteriores declararam. Grupos, de cima para baixo no `index.html`:

| Grupo | Ficheiros | Papel |
| --- | --- | --- |
| Base | `vendor/supabase-js`, `config.js`, `erros.js`, `idioma.js`, `medir.js`, `icones.js` | cliente, erros, traduções `tr()`, métricas, ícones `icone()` |
| Motor e arte | `motor.js`, `arte.js`, `arte_listas.js`, `cidade.js`, `interiores.js` | mapa, edifícios, mobília, desenho 2D |
| Ecrãs de ajuda e viagem | `viagem.js`, `*_ui.js`, `ajuda_*.js` | viagens, tycoon, jetski, kart, guias de dinheiro |
| Telefone | `telemovel.js`, `telemovel2.js`, `telemovel_tier.js`, `ui2.js`, `procurar.js` | apps do telemóvel por nível (tier 1–5) |
| Núcleo | `jogo.js`, `vida.js`, `janelas.js`, `dinheiro.js`, `empresas.js` | estado do jogador, HUD, chat, vida social, banco |
| Mundo | `clima.js`, `crime.js`, `governo.js`, `governadores.js`, `eventos_moz.js`, `estudo.js`, `moda.js`, `objetivos.js`, `escolhas.js` | tempo, crime, política, estudos, objetivos |
| Jogos e social | `minijogos.js`, `mesa.js`, `ludo.js`, `media.js`, `posses.js`, `vida_boa.js`, `radio.js`, `canal.js`, `guia.js` | minijogos, Mbilu/Muxima (rede social), rádio |
| Admin | `financas.js`, `admin.js` | painéis de administração |

## Fluxo de uma ação (exemplo: enviar Mola a alguém)
`clique no botão` → `acao('enviar_mola', {p_nome, p_valor})` (em `jogo.js`) → `sb.rpc('enviar_mola', …)` →
função SQL `SECURITY DEFINER` no Supabase valida (login, saldo, limites) e escreve → devolve o novo estado →
`J` é atualizado → `hud()` e o painel aberto voltam a desenhar-se.
**Regra de ouro:** o cliente nunca decide dinheiro nem regras; o servidor decide.

## Glossário
| Nome | O que é |
| --- | --- |
| `J` | dados do jogador atual (nome, `mola`, `ouro` = Rubi, bairro, casa…) |
| `mola` | dinheiro do jogo, em MT (metical). Mostrado com `fmtMt()` |
| `ouro` | moeda premium **Rubi** (nome interno antigo `ouro`) |
| `sb` | cliente Supabase |
| `acao(fn, args)` | chama uma função do servidor e trata erros e avisos |
| `eu`, `outros`, `npcs`, `cena` | a minha personagem, outros jogadores, NPCs, cena atual desenhada |
| `tr('texto')` | traduz o texto para o idioma do jogador |
| `esc(s)` | escapa HTML. **Obrigatório** para qualquer texto de jogador antes de `innerHTML` |
| `icone(nome, tam)` | ícone de linha do jogo (não usar emojis) |
| `toast()`, `sheet()` | aviso curto / folha deslizante de baixo |
| tier | nível do telemóvel (1 básico … 5 Imperial) |

## Segurança (resumo)
- Só jogadores com conta (`authenticated`) executam funções do jogo. Exceção: poucas funções pré-login (ver `supabase/migrations/20261214_seguranca_fase1.sql`).
- Todas as funções têm `search_path` fixo; tabelas têm RLS.
- Texto de jogadores passa sempre por `esc()`.
- Chaves privadas nunca no cliente.

## Backend
- `supabase/migrations/`: migrações versionadas; `supabase/rollback/`: como desfazer cada uma; `supabase/backup/`: cópia das funções e políticas antes da auditoria.
- `docs/backend_contract.md`: lista das RPCs.

## Publicar
`node scripts/hash.mjs` (atualiza `?v=hash`) → `npm run verificar` → commit → push em `main`. O GitHub Pages publica sozinho; o workflow `verificar` corre os testes.

## Como comentar o código (norma da casa)
1. **Cabeçalho em cada ficheiro** (`/** @file … */` ou o bloco `/* ==== … */`): o que faz, o que exporta, de que depende.
2. **JSDoc nas funções que outros ficheiros usam**: `@param`, `@returns` e, se chama o servidor, qual função (RPC).
3. **Comentário «porquê»**, não «o quê»: limites, truques de desempenho, regras do jogo, decisões que não são óbvias. Nada de repetir o código.
4. **Ficheiros longos** (como `jogo.js`) têm um ÍNDICE no topo e secções com títulos em maiúsculas.
5. **Notas antigas com data** («9 nov: …») podem ficar enquanto explicarem o porquê; se só contam história, apagar.
6. **Provisórios** (ex.: `ajuda_dados.js`, `tycoon.js`) levam um aviso `ATENÇÃO` no topo a dizer o que falta.
7. `catch {}` vazio só com comentário a dizer porque é seguro ignorar.

## Para o futuro: «Operação Completa» (refator grande, adiada)
Quando fizer sentido (jogo mais estável e com testes de ponta a ponta):
1. Passar os scripts clássicos a módulos ES (`import`/`export`), ficheiro a ficheiro, com um objeto `Estado` no lugar das 1.700 globais.
2. Dividir `jogo.js` (3.700 linhas) por área: HUD, chat, viagens, cenas, login.
3. Partir as funções com mais de 100 linhas (`quadroMovel`, `abrirTycoon`, `_makeMovel`, `construir`, `pessoa`).
4. Build com `esbuild` (minificar + hash) e publicar `dist/` via GitHub Actions.
5. Função `html\`…\`` com escape automático; ESLint com `no-undef` ligado; Playwright com testes de ponta a ponta.
