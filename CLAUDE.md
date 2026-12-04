# Inventário Aurora — coletor web

App de coleta de inventário para **tablets Android** (Chrome), usado no depósito da Aurora.
Roda direto no navegador, **sem instalar nada**, e funciona **offline**.
Idioma do usuário, da interface, dos comentários e dos commits: **português (pt-BR)**.

## Estrutura
| Arquivo | Papel |
|---|---|
| `aurora_inv.html` | O app inteiro: HTML + CSS + JS num único arquivo, sem build e sem dependências |
| `index.html` | Só redireciona para `aurora_inv.html` |
| `manifest.json` | Instalação na tela inicial (`display: fullscreen`) |
| `sw.js` | Service worker: cache do app para uso offline (stale-while-revalidate) |
| `icons/` | Ícones 192/512/180 (gerados com PIL) |

Não introduzir framework, bundler nem bibliotecas externas: o app precisa continuar sendo arquivos estáticos que abrem offline.

## Publicação
- GitHub Pages: https://auroradev1931.github.io/aurora_inventory/ (repo `auroradev1931/aurora_inventory`, branch `main`, raiz).
- **Publicar = `git push` na `main`.** Só fazer commit/push quando o usuário pedir.
- A conta git local (`jeanwieczorek`) é colaboradora: consegue dar push, mas **não** altera Settings/Pages (isso exige logar como `auroradev1931`).
- **Toda alteração publicada: aumente `VERSAO` em `sw.js`** (`aurora-inv-v2` → `v3`...). Sem isso, os tablets continuam com a versão antiga em cache.
- Atualize também o rótulo de versão na tela (`Coleta de Dados - v1.8`), para o operador conferir se a atualização chegou.
- O repositório é **público**: nunca commitar CSVs (lista de itens/leituras da empresa), senhas ou tokens. O `.gitignore` já bloqueia `*.csv`.
- Arquivo novo que precisa funcionar offline deve entrar na lista `ARQUIVOS` do `sw.js`.

## Banco de dados (IndexedDB `DB_WEB360`, versão 4)
- `itens` (pk auto): `id, des, um, indLote, ean, ean13, fP, fC`. Índices: `idx_id`, `idx_ean`, `idx_ean13`.
- `movs` (pk auto): leituras `estab, data_inv, dep, loc, item, lote, qtd` (qtd como string com 3 casas).
- `locs` (keyPath `nome`): localizações fixas PAV01..PAV09 (`carregarLocs`).
- **`movs` são as contagens do inventário: nunca apagar nem migrar de forma destrutiva.** `itens` pode ser recriada, porque o usuário reimporta o CSV.
- Mudança de schema: suba a versão em `indexedDB.open` e trate em `onupgradeneeded`. **Não converter `itens` registro a registro** (140 mil linhas levaram ~6,5 min); prefira recriar a store e marcar `precisaReimportar`.
- `ean13De()`: EAN de 14 posições perde o 1º caractere. É a regra de comparação herdada do sistema.

## Regras de negócio importantes
- **Busca (`buscarItem`) usa SOMENTE índices** (`idx_id`, `idx_ean`, `idx_ean13`). Nunca voltar a usar `getAll()` + `find()` em `itens`: com a lista real passava de 3 s por leitura no tablet.
- O mesmo código pode estar em mais de um item (há ~223 casos na lista real): `escolherItem` abre a janela para o operador escolher.
- Leitura no formato `CODIGO$LOTE` já preenche o lote.
- Fluxo de Enter/Tab: há um `keydown` global em captura que chama `simularEnter()` e segue a ordem `scan_item → num_lote → fact_p → in_p → in_c → qtd_total → salvar`. Ele é ignorado enquanto uma janela modal está aberta (`confirmacaoAberta`, `escolhaAberta`).
- Teclado virtual próprio (`num`, `bs`): os campos usam `inputmode="none"` e o último campo focado fica em `focusEl`.
- Exportação: agrupa por `DEP|LOC|ITEM|LOTE` e gera `dep;loc;cont;item;lote;qtd` (decimal com vírgula). Usa `FullyKiosk.saveFile` quando existir; senão, faz download pelo navegador.

## CSV de itens (exportado do ERP)
- Separador `;`, 7 colunas: `it-codigo;desc-item;un;tipo-con-est;cod-ean;i-nro-caixas;i-itens-caixa` (`tipo-con-est = 1` → controla lote).
- Codificação **Windows-1252**, quebra de linha CRLF. A importação tenta UTF-8 (`fatal`) e cai para `windows-1252`.
- Tamanho real: ~140 mil linhas / 9,6 MB / ~14 mil itens distintos. Muitos "EANs" são alfanuméricos de 14 posições (ex.: `2026061050080A`).
- A importação **substitui** a lista (`clear`) e grava em lotes de 5.000 com barra de progresso.

## UI / tablet
- Proibido usar `alert()`, `confirm()` e `prompt()` nativos: eles derrubam a tela cheia no Android. Use `mostrarAlerta(msg)` e `confirmar(msg, textoBotao, callback)`.
- A altura vem de `--app-h` (= `window.innerHeight`, atualizado em `ajustarAltura()`). Não usar alturas fixas em `vh` no `body`.
- Layout em 3 colunas (config | coleta | teclado), com ajuste para tablet em pé em `@media (max-width: 900px)`.
- Abrir o arquivo pela pasta Downloads do Android (`content://`) não funciona (ERR_FILE_NOT_FOUND) e não preserva os dados. O uso correto é pelo endereço https instalado na tela inicial.
- Barra de progresso: `progressoAbrir(titulo)`, `progresso(pct, texto)`, `progressoFechar()`; use `await pausa()` em laços longos para a tela redesenhar.

## Como testar
- Sintaxe do JS: extraia o `<script>` e rode `node --check`.
- Testes de navegador: Playwright com `channel: 'chrome'` (o Chrome instalado no Mac), usando `Emulation.setCPUThrottlingRate` com `rate: 4` para simular o tablet. A variável `db` é declarada com `let`, então espere por `typeof db !== 'undefined' && !!db`, e não por `window.db`.
- Service worker só registra em http(s); em `file://` o resto do app funciona normalmente.
- Referência de desempenho com a lista real (CPU 4×): importação ~5,6 s; busca 2–9 ms.
