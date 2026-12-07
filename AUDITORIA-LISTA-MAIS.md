# Auditoria completa — Lista+ (`Alansrcosta2/lista-`)

- **Data:** 2026-12-07
- **Repo:** `Alansrcosta2/lista-`, branch `master`, HEAD auditado `793c9f9` ("Fix PWA update: restore static assets at root, auto-reload on SW update, hide buttons-bar")
- **Método:** 5 frentes em paralelo, somente por leitura de arquivos (nada foi executado, instalado ou alterado no repo; nenhum teste em navegador/emulador foi rodado). Relatórios por frente em `~/workspace/lista-mais/auditoria-frentes/`: F1 dados/sincronização, F2 UI/mobile/PWA, F3 cálculos/produtos, F4 build/Capacitor, F5 docs vs código.
- **O que é o app:** PWA de lista de compras (HTML/CSS/JS puro + Vite + Capacitor 7.4.4), 100% local em `localStorage`, sincronização entre celulares via Supabase (código de 6 dígitos), 734 produtos no catálogo, modo mercado, histórico de preços, relatórios, orçamento, despensa, mapas, backup.

## Resumo executivo

O app funciona no fluxo principal (criar lista, ir ao mercado, registrar preços, totalizar, salvar/abrir listas), mas tem **7 achados críticos**, concentrados em três áreas: (1) **segurança do sync** — a chave anon do Supabase está num repo público sem nenhuma evidência de RLS, e o código de 6 dígitos não tem unicidade nem confirmação, de modo que um dígito errado faz o usuário adotar a lista de estranhos e perder a própria; (2) **Capacitor 7.4.4 com CVE crítica (9.3) e fim de suporte em 08/12/2026** — e mira a API 35, que a Play não aceita mais; (3) **service worker não pré-cacheia os 3 arquivos centrais do app** — após uma atualização o usuário pode rodar JS velho para sempre ou travar na splash offline. Além disso, o recurso mais anunciado ("unidade inteligente") é código morto, e o `TESTING-GUIDE.md` descreve um app que não existe mais (só 2 de 19 itens passam).

**Contagem: ~88 achados únicos (117 registros nas 5 frentes, com sobreposições unificadas) — 7 críticos, 24 altos, 37 médios, 20 baixos.**

| Severidade | Qtd |
|---|---|
| Crítico | 7 |
| Alto | 24 |
| Médio | 37 |
| Baixo | 20 |
| **Total** | **88** |

## Críticos

### C1 — Capacitor 7.4.4 vulnerável à CVE-2026-103922 (CVSS 9.3), sem patch na versão travada
- **Evidência:** `package.json:13-15` (`@capacitor/* ^7.4.4`); `package-lock.json` trava `7.4.4`. CVE-2026-103922 / GHSA-rvm3-566m-v7fv — conteúdo remoto carregado na origem do app via `/_capacitor_http_interceptor/` (o WebView valida host/scheme, não o path). Faixa afetada: `7.x < 7.6.9`. É a mesma CVE que afetava o Capacitor 6.2.1 no DG Entregas.
- **Na prática:** link malicioso pode fazer scripts rodarem na origem do app, com acesso ao storage e à ponte de plugins. Exige um toque do usuário; não há PoC público nem exploração confirmada.
- **Correção:** no mínimo travar `7.6.9` no lock; o correto é migrar para o Capacitor 8 (ver C2 e D1).

### C2 — Capacitor 7 sai de suporte em 08/12/2026 (amanhã)
- **Evidência:** política oficial de suporte do Capacitor — v7: manutenção encerrada 08/06/2026, suporte estendido termina **08/12/2026**. Atual: Capacitor 9.0.0 (30/11/2026); 8.x em manutenção até 30/05/2027.
- **Na prática:** depois dessa data nenhuma CVE nova no v7 será corrigida; plugins novos já exigem core ≥ 8 (o `@capacitor/camera@8.2.0` tentado em maio/2026 exigia core 8 — ver A4).
- **Correção:** migrar para o Capacitor 8 (decisão D1; exige Node 22+, JDK 21, Android Studio Otter, e a pasta `android/` — ver A2).

### C3 — Código de sync de 6 dígitos sem unicidade, expiração ou confirmação: colisão e perda da lista local
- **Evidência:** `main.clean.js:2998-3001` (`gerarCodigo()` com `Math.random`, 900 mil possibilidades, sem checar existência); `:2917-2919` (`upsert` com `onConflict: 'code'` — último push sobrescreve o outro casal); `:2930-2957` (`pullSync()` substitui a lista local integralmente pela remota, sem confirmação e sem backup prévio); `:2967-2987` (canal realtime `lista-sync-<código>` assinável por qualquer um com a anon key). Código vale para sempre (`sync_code_v1` persiste).
- **Na prática:** a esposa digita um dígito errado e cai na lista de outro casal — a lista da família é apagada do celular dela e ela passa a editar a lista dos estranhos. Dois casais com o mesmo código por acaso misturam as listas sem que ninguém perceba a causa. Qualquer pessoa com a anon key pode varrer 1 milhão de códigos e ler listas de desconhecidos.
- **Correção:** código com mais entropia (8–10 caracteres alfanuméricos com `crypto.getRandomValues`); checar existência no servidor e perguntar antes de adotar uma lista remota ("este código já tem uma lista com N itens — entrar nela ou criar outra?"); nunca substituir a lista local sem confirmação e sem snapshot; expiração do código; RLS (ver C4).

### C4 — Anon key do Supabase em repo público, sem nenhuma evidência de RLS; tabelas possivelmente abertas
- **Evidência:** `main.clean.js:2878-2879` — URL `https://khuhgcoivsmzttrarxpb.supabase.co` e chave anon hardcoded (JWT: `role: anon`, válida até 2036). Busca por `rls`, `policy`, `create table` em todo o repo: **zero ocorrências**; nenhum `.sql`, migration ou policy. O app afirma que os dados são privados (`index.html:461`, `README.md:30`).
- **Na prática:** a anon key é pública por design e só é segura **se** o RLS estiver ativado com policies corretas. Nada no repo prova que esteja. Se o RLS estiver desligado, qualquer pessoa com a chave do GitHub pode ler todas as listas de todos os casais, sobrescrever/apagar qualquer código e poluir/ler a tabela `visitas`. A promessa de "privado" seria falsa.
- **Correção:** confirmar **no painel do Supabase** se o RLS está ativado em `lista_compras_sync` e `visitas` e quais policies existem (não dá para verificar pelo código); se não houver, ativar com policies restritas; corrigir o texto "privado" até a confirmação (decisão D2).

### C5 — Service worker não pré-cacheia `main.clean.js`, `produtos.js` nem `style.css`: JS velho para sempre, ou splash travada offline
- **Evidência:** `service-worker.js:2-16` — `ASSETS` só tem `./`, `index.html`, `manifest.json`, ícones e `menu-icons/`; os 3 arquivos centrais não estão na lista. `:55-72` — tudo que não é HTML é **cache-first sem revalidação**. `index.html:524-525` referencia os scripts sem query string de versão. `index.html:27-35` + `main.clean.js:600-622` — a splash só some por JS (sem `<noscript>` nem fallback).
- **Na prática:** o HTML é network-first e atualiza, mas o JS/CSS são servidos do cache para sempre dentro da mesma versão do SW — um bug corrigido só chega ao usuário quando alguém lembrar de subir `CACHE_NAME` (hoje `v16`). Pior: após o bump do SW o cache antigo é apagado (`service-worker.js:30-37`) e os 3 arquivos só voltam mediante fetch com rede — abrir o app offline logo após uma atualização deixa a splash para sempre e o app não abre. Contradiz o "100% offline" do README.
- **Correção:** incluir os 3 arquivos no `ASSETS` do precache (ou trocar JS/CSS para stale-while-revalidate); esconder a splash com temporizador inline no `index.html`, independente do JS; disciplinar o bump de `CACHE_NAME` a cada deploy.

### C6 — "Unidade inteligente" é código morto: o recurso mais anunciado não funciona
- **Evidência:** `suggestUnits()` (`main.clean.js:1140`) é definida e **nunca chamada**; `reconhecerProduto()` (`:1297`) e `unidadeDe()` (`:1330`) também nunca são chamadas. `populateUnidadeOptions()` (`:1152-1162`) reconstrói o select e fixa `value = 'un'` a cada tecla digitada no campo nome; o `#unidade-hint` (`index.html:233`) é sempre escondido e esvaziado. O clique no autocomplete (`:1479`) chama `populateUnidadeOptions(p.nome)` ignorando `p.unidade` do catálogo.
- **Na prática:** todo produto entra na lista como `un` — arroz (`pct`), carne (`kg`), leite (`L`) — e o usuário que escolhe `kg` no select vê a unidade voltar para `un` ao digitar a próxima letra. Item por kg planejado como `un` nunca entra no fluxo de pesagem no mercado. O README promete "unidade sugerida (kg/un/pacote)" e "Unidade inteligente (aprende com seu histórico)".
- **Correção:** ligar o fluxo (`populateUnidadeOptions` chama `suggestUnits`/`unidadeDe` e pré-seleciona a unidade do catálogo/sugerida, mostrando a dica) — ou remover o recurso e a promessa do README (decisão D6).

### C7 — TESTING-GUIDE passo 1 não funciona: abrir `index.html` direto falha
- **Evidência:** `index.html:524-525` carrega os dois scripts como `type="module"`; o guia manda "Abra `index.html` no navegador (Edge/Chrome)" (`TESTING-GUIDE.md:6-9`) e espera "carregar sem erros no console".
- **Na prática:** módulos ES via `file://` são bloqueados por CORS no Chrome/Edge — o app nem inicia; o service worker também não registra em `file://`.
- **Correção:** no guia, trocar o passo 1 por servidor local (`npm run dev` / `npm run preview`, que já existem em `package.json:7-9`) ou `npx serve`.

## Altos

### A1 — Capacitor 7 mira API 35; a Play exige API 36 desde 31/08/2026
- **Evidência:** Capacitor 7.x → target SDK 35; "Capacitor Android does not support custom target SDK versions". Play: desde 31/08/2026, apps novos e atualizações precisam mirar API 36; a prorrogação única venceu em 01/11/2026. O target vive em `android/variables.gradle`, que não existe no repo.
- **Na prática:** hoje nenhum APK/AAB deste repo pode ser enviado à Play — nem app novo, nem atualização. (Se a distribuição for só APK direto, não bloqueia nada hoje.)
- **Correção:** migrar para o Capacitor 8 (targetSdk 36) — decisão D1.

### A2 — Não há pasta `android/` no repo: não existe projeto Android versionado
- **Evidência:** raiz sem `android/`; `.gitignore:5` a exclui; `install-android.ps1:8` roda `npx cap sync android`.
- **Na prática:** num clone limpo, `npx cap sync` falha (precisa de `npx cap add android` antes). Tudo que for customizado no nativo (manifest, ícones, splash, `versionCode`, assinatura) se perde a cada `cap add` e vive só no PC do Alan — sem backup no git. `versionCode`/`versionName` não existem em nenhum arquivo do repo: cada `cap add` novo zera o `versionCode` para 1.
- **Correção:** decidir e documentar: (a) commitar `android/` (recomendado para um só dev com build manual) ou (b) manter fora do repo com ritual reproduzível (`cap add` + script que reaplica customizações). Hoje não existe nem (a) nem (b) — decisão D1.

### A3 — `install-android.ps1` quebrado de dois jeitos (pacote errado + sem `cap add`)
- **Evidência:** `install-android.ps1` (20 linhas): usa `com.dualite.listacompras` em 3 lugares (linhas 14, 15, 19), mas o `appId` real é `com.lista.mercado` (`capacitor.config.json:2`) — o `am start` falha com `Activity class ... does not exist` e o app nunca abre sozinho. O script roda `npm run build` e `npx cap sync android` sem `npx cap add android` e sem `npm ci` — morre num clone limpo. O ramo sem `-Serial` usa `adb` sem `-s` (aborta com mais de um dispositivo).
- **Correção:** trocar as 3 ocorrências para `com.lista.mercado`; adicionar `if (-not (Test-Path android)) { npx cap add android }` antes do sync; `npm ci` antes do build; `adb -s` no ramo sem serial.

### A4 — `.npm-cache/` commitado: 102 arquivos, 29 MB (81% dos arquivos rastreados do repo)
- **Evidência:** `git ls-files .npm-cache` → 102 arquivos; 29 MB de `_cacache/` + `_logs/` com relatórios de erro de resolução de maio/2026. Contém tarballs de pacotes que **não estão** no `package.json` (`@capacitor/camera` 7.0.5 e 8.2.0, `@capacitor-community/image-to-text` 7/8 — tentativas fracassadas de instalar câmera/OCR; o `@capacitor/camera@8.2.0` exige core ≥ 8). Os logs expõem o caminho `C:\Users\Alan Costa\Documents\Apps\lista +\`. `.gitignore` não cobre a pasta.
- **Na prática:** 29 MB de lixo em cada clone; `git log`/`blame` poluídos; falsa sensação de "offline install".
- **Correção:** `git rm -r --cached .npm-cache` + adicionar `.npm-cache/` ao `.gitignore` + commit (passo no PC do Alan — a remoção de 102 arquivos rastreados precisa de `git rm`, não dá para fazer pelo conector de arquivos).

### A5 — Edição simultânea nos dois celulares: last-write-wins da lista inteira, sem merge
- **Evidência:** `main.clean.js:2913-2925` (`pushSyncNow()` envia a lista inteira por `upsert`); `:2942-2949`, `:2973-2984` (`pullSync()` e o handler realtime substituem `lista` integralmente); `:2919` (`updated_at` é escrito no push, mas **nunca lido nem comparado** em lugar nenhum).
- **Na prática:** Alan adiciona "arroz" e a esposa "feijão" ao mesmo tempo; o último push vence e o perdedor perde a própria edição também no seu celular, sem aviso e sem recuperação.
- **Correção:** merge por item (chave por nome normalizado ou id + `updated_at` por item); no mínimo, comparar `updated_at`/hash antes de sobrescrever e avisar; guardar snapshot da lista local antes de aceitar atualização remota.

### A6 — Offline: sem fila, sem re-push, sem re-pull; falha ao carregar o SDK fica cacheada na sessão
- **Evidência:** zero ocorrências de `addEventListener('online'`, `'offline'`, `navigator.onLine`, `visibilitychange` em todo o repo. Falha no push só vai para `console.log` (`:2921-2922`); push por debounce de 800 ms — se o app fechar antes, o push nunca acontece; `pullSync()` só roda ao clicar "Conectar" e ao carregar a página; `carregarSupabase()` (`:2883-2902`): se o CDN falhar na abertura, `supabaseLoading` resolve `null` **e fica cacheado** — o sync fica morto até recarregar a página; `.subscribe()` sem callback de status.
- **Na prática:** no mercado sem sinal a esposa adiciona itens; ao voltar o sinal, nada é enviado até ela fazer **outra** edição. Se ela só olhar e fechar o app, o Alan vai ao mercado com a lista desatualizada e ninguém avisou.
- **Correção:** listener `online` → re-push pendente + `pullSync()`; flag de mudança pendente; não cachear a falha do `carregarSupabase()`; status no `.subscribe()` com retry e backoff.

### A7 — Projeto Supabase pausado (plano grátis pausa após 7 dias sem uso): o app não detecta, não avisa e não se recupera sozinho
- **Evidência:** erros de push/pull caem em `console.log` apenas (`:2921`, `:2940`, `:2956`); `setSyncStatus()` **nunca** é chamado no caminho de erro; `createClient()` não valida conectividade; auto-reconnect só uma vez, no carregamento; nenhum texto no app/README/guia menciona a pausa.
- **Na prática:** o casal fica uma semana sem abrir o app; o projeto pausa; na volta a tela continua mostrando "✅ Sincronizado" enquanto nada sincroniza — os dois celulares divergem em silêncio. Ponto positivo: **os dados locais sobrevivem** (nada apaga o `localStorage` por erro de rede). A reativação é manual no painel do Supabase e o app só reconecta ao ser recarregado.
- **Correção:** status visível de sync/pausa ("Sincronização indisponível — seus dados locais estão seguros") + retry com backoff; re-pull automático ao detectar o projeto de volta; documentar no README/Ajuda que a reativação é manual (decisão D3).

### A8 — JSON corrompido no localStorage: falha silenciosa que vira perda permanente na próxima gravação
- **Evidência:** `main.clean.js:26-35` (`lerJSON()` retorna o padrão em caso de parse falhar, sem log, sem alerta, sem preservar o bruto); `:815-826` (`salvar()` grava os valores em memória por cima das chaves — na primeira gravação após a corrupção, o padrão vazio sobrescreve para sempre o conteúdo corrompido).
- **Na prática:** escrita interrompida deixa `shoppingList_v3` truncado; na próxima abertura a lista aparece vazia, sem aviso; ao adicionar o primeiro item, a chance de recuperação manual some.
- **Correção:** ao detectar parse error, mover o valor bruto para chave de quarentena (ex.: `shoppingList_v3_corrompido_<data>`), avisar o usuário e oferecer restaurar do último backup/export; nunca sobrescrever chave corrompida com o padrão sem confirmação.

### A9 — `salvar()` sem `try/catch`: quota estourada interrompe a ação no meio e deixa as 8 chaves inconsistentes
- **Evidência:** `main.clean.js:815-826` — 8 `setItem` sequenciais sem `try/catch`, chamado de 24 pontos do código. Zero ocorrências de `QuotaExceededError` ou aviso de "armazenamento cheio". `boughtItems` cresce sem limite (cada compra faz `unshift`, `:2089-2105`, sem poda); idem `savedLists_v3`, `savedPurchases_v1`, `localProducts_v1`, `suggestedProducts_v1`. (Mitigação existente: `priceHistory` podado para 5/produto; fotos redimensionadas para 120 px JPEG 0.8.)
- **Na prática:** com anos de uso ou muitas fotos, o `localStorage` (~5 MB no WebView) enche; ao marcar um item como comprado, o `setItem` do meio estoura — as primeiras chaves ficam com o dado novo e as demais com o velho — e a exceção interrompe o handler. O usuário vê o app "travar" sem explicação.
- **Correção:** `try/catch` em `salvar()` (e em todo `setItem` avulso) com aviso visível; poda de `boughtItems` antigos (ex.: manter 12 meses, com export antes); teto para `localProducts`/fotos; a médio prazo, migrar dados volumosos para IndexedDB.

### A10 — Backup "automático" e export são parciais: só 5 das 20 chaves; "Backup completo" é falso
- **Evidência:** `main.clean.js:2270-2276` (export) e `:3038` (backup) incluem só `lista`, `boughtItems`, `priceHistory`, `localProducts`, `theme`. Ficam de fora: `savedLists_v3`, `savedPurchases_v1`, `ultimaCompra_v1`, `despensa_v1`, `aisles_v1`, `barcodeMap_v1`, `avgWeightPerPiece_v1`, `suggestedProducts_v1`, `budget_v1`, `sync_code_v1`, `smartHistory_v1`, `smartProfile_v1`. `index.html:60` promete "**Backup completo**"; `README.md:24` promete "Backup automático a cada 7 dias".
- **Na prática:** o usuário perde o celular, restaura o arquivo — e descobre que perdeu todas as listas salvas, a despensa inteira e a "última compra" (que alimenta "Repetir última compra" e "Itens esquecidos").
- **Correção:** incluir as 20 chaves no export/backup, com campo de versão do formato; ou corrigir o texto para "backup parcial".

### A11 — O backup não é automático de verdade; recusar o lembrete é registrado como "backup feito"
- **Evidência:** `main.clean.js:3052-3065` (`checkBackup()`: só pergunta via `confirm()` 4 s após carregar, e só se `lista.length > 0`); `:3061` — clicar "Cancelar" seta `lastBackup_v1` para agora (próximo lembrete só daqui a 7 dias); `:3036-3051` (`fazerBackupAuto()` baixa por `a.click()` — no WebView Android o download por âncora não salva de forma confiável, sem Capacitor Filesystem, e o `catch` só loga); nome do arquivo só com a data (dois backups no mesmo dia se confundem).
- **Na prática:** o usuário clica "Cancelar" por 3 semanas achando que está adiando; cada "não" zera o contador. No Android, mesmo clicando "sim", o arquivo pode não ter sido salvo em lugar encontrável — e o app diz "💾 Backup salvo!".
- **Correção:** backup silencioso de verdade (cópia em chave `backup_v1` no `localStorage`, além do download); "recusar" agenda novo lembrete (snooze), nunca marca `lastBackup`; no Android, usar Capacitor Filesystem com confirmação; nome com data+hora.

### A12 — Histórico de preço é registrado, mas não existe nenhuma UI para vê-lo
- **Evidência:** `main.clean.js:2213-2243` — handler de `els.verHistoricoPreco` que abre `#modal-historico-preco`; `main.clean.js:68` — `verHistoricoPreco: document.getElementById('ver-historico-preco')`. **Nenhum** desses 4 ids existe em `index.html` (zero ocorrências). O histórico é gravado a cada compra (`:2075-2079`, últimos 5 por produto) e o README promete "Histórico de preços ('quanto paguei da última vez')".
- **Na prática:** o usuário nunca consegue consultar o histórico — nem botão nem modal existem. A dica "Última: R$ X/kg" no modo mercado é o único resíduo visível.
- **Correção:** recolocar o botão (junto ao campo de preço no modo mercado) e o modal `#modal-historico-preco` no `index.html` (o JS já está pronto), ou remover a função e a promessa do README.

### A13 — Cartões com fundo escuro fixo ficam ilegíveis no tema claro
- **Evidência:** `style.css:1025-1035` (`.feature-card { background: rgba(15, 23, 42, 0.55); color: var(--text-primary); }`); `style.css:963-972` (`.modal-maps-list .maps-item`, mesmo padrão). Em tema claro, `--text-primary` é `#111827` — texto quase preto sobre cartão azul-marinho escuro.
- **Na prática:** no tema claro, o modal de onboarding e a lista de supermercados próximos ficam praticamente ilegíveis.
- **Correção:** trocar o fundo fixo por `var(--bg-elevated)` (ou variante `[data-theme="light"]` com fundo claro).

### A14 — Nenhum modal fecha com Esc; dois modais também não fecham clicando fora (backdrop)
- **Evidência:** grep por `keydown|keyup|Escape` em `main.clean.js` retorna **zero** ocorrências — não existe nenhum handler de teclado no app. Sem fechamento por backdrop: `#modal-editar` e `#modal-import-preview`.
- **Na prática:** no desktop/teclado físico, o usuário não consegue fechar nenhum modal com Esc; em Editar e Importar, clicar fora também não faz nada.
- **Correção:** um único listener global `keydown` (Escape → fecha o modal visível, exceto o de conferência, bloqueante por desenho) + backdrop-click em Editar e Importar, no mesmo padrão dos demais modais.

### A15 — `manifest.json` com `start_url`/`scope` na raiz: o app instalado abre a página errada se a hospedagem for em subpath
- **Evidência:** `manifest.json:4-6` — `"start_url": "/"`, `"scope": "/"`, `"id": "/"`. Hospedagem típica seria GitHub Pages em `https://alansrcosta2.github.io/lista-/`.
- **Na prática:** instalado a partir de um subpath, o atalho abre `/` (404 ou página de outro projeto) e o `scope` fora do subpath pode impedir o SW de controlar a navegação. **Condicional:** se o app for servido sempre na raiz do domínio (ou só via Capacitor), não há problema — confirmar onde está hospedado.
- **Correção:** usar caminhos relativos (`"start_url": "./"`, `"scope": "./"`, `"id": "./"`); o `service-worker.js` já é registrado como `./service-worker.js`.

### A16 — O select de unidade não oferece `L`, `litro`, `pct` nem `pack` — 145 produtos sem unidade selecionável
- **Evidência:** `main.clean.js:903` (`baseUnits = ['un','kg','pacote','duzia','pente','garrafa','bandeja']`); catálogo usa 7 unidades: `un` 430, `kg` 155, `pct` 70, `L` 43, `pack` 27, `litro` 5, `pacote` 4. **145 produtos (20%) têm unidade fora do `baseUnits`**. `normalizeUnitName` (`:979-986`) reduz `L`→`l` e mantém `litro`→`litro` — unidades diferentes.
- **Na prática:** o usuário não consegue nem corrigir manualmente a unidade de "Leite" (`L`), "Arroz" (`pct`) ou "Cerveja pack" (`pack`) no planejamento.
- **Correção:** unificar o vocabulário de unidades no catálogo (ex.: só `L` e só `pacote`, eliminando `litro` e `pct`) e incluir todas as unidades do catálogo em `baseUnits` — ou mapear unidade do catálogo → opção do select.

### A17 — Parse BR quebra `"1.234,56"`: R$ 1.234,56 vira R$ 1,23
- **Evidência:** `main.clean.js:1997-1999`, `:2023`, `:2027`, `:2029`, `:2039` (mercado), `:696` (adição rápida). Não existe função `parseValor` — o parse é inline: `parseFloat(valor.replace(',', '.'))`. Verificado: `parseFloat("1.234,56".replace(',', '.'))` → `parseFloat("1.234.56")` → `1.234`. `"R$ 12,50"` → `NaN` → rejeitado (certo, mas a mensagem não diz que o `R$` não pode ser digitado).
- **Na prática:** R$ 1.234,56 é registrado como R$ 1,23 — prejuízo de R$ 1.233,33 no total, sem nenhum aviso. Os inputs são `type="number"`, então no Chrome desktop o navegador pode barrar antes do JS — mas o alvo real é o WebView Android, onde a vírgula chega ao JS.
- **Correção:** criar um `parseValor` único (remover `R$`, espaços e pontos de milhar, trocar a vírgula decimal por ponto) e usá-lo em todos os pontos de parse (mercado, orçamento, edição, adição rápida).

### A18 — Editar um item comprado apaga o preço e o peso do formulário
- **Evidência:** `main.clean.js:1840-1841` — o código escreve `"12,50"` e `"1,370"` em inputs `type="number"` (`index.html:258,262`). Pela sanitização do HTML, valor que não é float válido vira `""` — o preço pago e o peso somem do formulário de edição. Se salvar sem perceber, `parseFloat("")` → `NaN` → erro "Informe um preço válido" — a edição de um item comprado sempre começa quebrada. No mesmo bloco, `qtd-mercado` é preenchido **sem** o replace (`:1842`), que é o certo.
- **Correção:** preencher `valorMercado`/`pesoMercado` com o número em formato ponto (`String(it.preco)`), sem `.replace('.', ',')`.

### A19 — CSV exportado não abre certo no Excel BR e não pode ser reimportado
- **Evidência:** `main.clean.js:2678-2689` — separador `,`, decimal `.`, sem BOM (`\uFEFF`); escape só envolve em aspas o campo com `,` (não dobra aspas internas, não trata `;` nem quebra de linha). O import do app (`:2406-2591`) só aceita o JSON de backup.
- **Na prática:** o Excel em pt-BR espera `;` e vírgula decimal — o arquivo abre com tudo numa coluna só ou valores como texto; sem BOM, os acentos viram mojibake ("Açougue" → "AÃ§ougue").
- **Correção:** gerar com `;`, decimal `,` (`v.toFixed(2).replace('.', ',')`), prefixar `\uFEFF`, escapar dobrando aspas internas; documentar que o CSV não reimporta.

### A20 — Base tem 734 produtos, não 707 — e 8 nomes duplicados
- **Evidência:** `README.md:13` ("707 produtos"); `produtos.js` tem **734 entradas, 726 nomes únicos**. Duplicados exatos (mesmo nome + categoria): Achocolatado, Amido de milho, Couve-flor, Molho de tomate, Orégano, Água sanitária (esta com unidades diferentes: `L` vs `litro`); em categorias diferentes: Maionese (Mercearia × Condimentos e Temperos), Mostarda (idem). As 6 exatas + 2 cruzadas vieram do bloco final (`produtos.js:3811-3837`), concatenado sem checagem. Quase-duplicados: `Maizena` vs `Amido de milho`, `Toddy` vs `Achocolatado`.
- **Na prática:** o autocomplete não deduplica — "molho de tomate" aparece duas vezes, ocupando 2 dos 8 slots de sugestão. `catDe`/`unidadeDe` usam `.find` e pegam sempre a primeira ocorrência. Dois produtos com o mesmo nome compartilham o mesmo `priceHistory`.
- **Correção:** remover as 6 duplicatas exatas e decidir a categoria canônica de Maionese/Mostarda; corrigir o README para o número real (728 após a limpeza); deduplicar no `buildAutocomplete`/`getAllCatalog` como defesa.

### A21 — TESTING-GUIDE testa 5 recursos que não existem no código
- **Evidência:** zero ocorrências em `main.clean.js`/`index.html`/`style.css` de: `SpeechRecognition`/🎤 (voz); `notes`/"Notas"/📝 (campo de notas); listeners `online`/`offline`, "Modo Offline", "Sincronizando..." (indicador offline); API `Notification`/🔔 (notificações — só o comentário vazio `<!-- Notificações -->` em `index.html:399`); nenhum listener `keydown` (atalhos); `QRCode`; `touchstart`/`touchend` (swipe).
- **Na prática:** os itens 2–6 do teste rápido e 12–19 do teste completo descrevem botões, fluxos e mensagens que não existem. Quem seguir o guia conclui que o app está quebrado, quando o guia é que está desatualizado (provavelmente herdado de uma versão com `free-features.js`/`offline-mode.js`).
- **Correção:** remover esses itens do guia **ou** reimplementar os recursos.

### A22 — "Buscar produto online" foi removida; o guia ainda testa 3 itens dela
- **Evidência:** `main.clean.js` referencia `online-search-open`, `search-btn`, `search-*` via `getElementById`, mas nenhum desses ids existe em `index.html`; `main.clean.js:2397-2398` confirma: `// pesquisa removida da UI`. Não há nenhum `fetch(` de busca.
- **Na prática:** os itens 3, 4 e 9 do guia são impossíveis de executar.
- **Correção:** apagar os itens 3, 4 e 9 do guia e limpar as referências mortas a `search-*`/`online-search-open` em `main.clean.js` (ou restaurar o modal de busca, se for intenção).

### A23 — README diz "100% offline", mas o app depende de rede em vários pontos
- **Evidência:** `index.html:16-18` (fonte Roboto do Google Fonts, sem fallback local); `main.clean.js:2893` (Supabase via CDN em tempo de execução); mapas abrem Google Maps externo (`:366-372`); `service-worker.js:3-14` não inclui `style.css`/`main.clean.js`/`produtos.js` no precache.
- **Na prática:** a lista funciona offline após a primeira visita, mas sem rede não há fonte Roboto, sincronização, mapas, e a primeira instalação offline não tem os JS/CSS pré-cacheados.
- **Correção:** no README, trocar "100% offline" por "a lista funciona offline; sincronização, mapas e fontes precisam de internet"; incluir os 3 arquivos no precache (ver C5); considerar auto-hospedar a fonte.

### A24 — Toasts de sucesso que o guia exige estão comentados no código
- **Evidência:** `main.clean.js:1909` (`/* showToast(`✅ Adicionado: ${nome}`); */`); `:2323` (`// showToast('💾 Dados exportados com sucesso!');`); `:2291`, `:2306`, `:2019`, `:2170` (toasts de compartilhamento/atualização/comprado comentados). O sistema de toast **existe** (`window.showToast`, `:2837-2850`).
- **Na prática:** o guia exige "toast verde de sucesso" ao adicionar item válido (item 6) e "toast verde '✅ Dados exportados'" (item 5). Nenhum dos dois aparece. (O toast **vermelho** de erro ao adicionar sem nome funciona.)
- **Correção:** descomentar os `showToast` de sucesso em 1909 e 2323 — o comentário "UI Functions (Silenciadas a pedido do usuário)" (`:2176`) sugere que foi desligado de propósito; nesse caso o **guia** é que precisa ser corrigido para não exigir o toast. Decidir com o Alan (ver D7).

## Médios

### M1 — Import valida pouco: JSON válido mas fora do schema passa e, no modo `replace`, apaga tudo
- **Evidência:** `main.clean.js:2428-2444` (`validate()` só checa tipos das seções; **não checa se `data` é um objeto** — `"hello"`, `[]` ou `123` passam como válidos); `:2490-2494` (modo `replace`: seções ausentes viram `[]`/`{}` e `salvar()` grava a destruição); `:2466-2480` (a prévia não avisa que seções ausentes serão apagadas); `:2421-2422` (o `prompt()` do modo acontece **antes** da validação; cancelar cai silenciosamente no `merge`); `:2582-2586` (fallback sem modal diz "Aplicando diretamente" mas **não aplica nada**); sem limite de tamanho do arquivo; `prevApply.onclick` sem `try/catch`.
- **Na prática:** importar um `.json` qualquer em `replace` apaga lista, comprados, preços e base local sem aviso.
- **Correção:** exigir `data` objeto com ao menos uma chave conhecida; no `replace`, listar o que será apagado e pedir confirmação; validar itens de `boughtItems` e entradas de `priceHistory`; validar o modo antes da prévia; limite de tamanho; `try/catch` no aplicar. Trocar o `prompt()` por 3 botões na prévia (ver também F2-M10).

### M2 — Service worker com cache-first genérico pode servir o pull do Supabase desatualizado (e o SDK, velho)
- **Evidência:** `service-worker.js:47-76` — tudo que não é HTML vai por cache-first e **qualquer** `GET` com `response.ok` é guardado no cache, sem excluir a API do Supabase nem o CDN, e sem TTL. `main.clean.js:2935-2939` — `pullSync()` é um `GET` REST ao Supabase.
- **Na prática:** o Alan edita a lista no celular dele, a esposa abre o app (pull servido do cache, lista velha), edita por cima e dá push — a edição do Alan é sobrescrita (combina com A5). O SDK do Supabase do jsdelivr também fica congelado na versão cacheada.
- **Correção:** no SW, `network-only` (bypass) para `*.supabase.co` e `cdn.jsdelivr.net`; ou nunca dar `cache.put` em respostas de origem diferente da do app.

### M3 — O sync sincroniza só a lista; o resto não vai para o outro celular (e o escopo não é declarado)
- **Evidência:** `main.clean.js:2917-2919` — o push envia só `{ code, lista, updated_at }`. `boughtItems`, `priceHistory`, `despensa`, listas salvas e orçamento **não** sincronizam. `index.html:461` promete que "qualquer item adicionado, editado ou comprado em um celular aparece no outro em segundos".
- **Na prática:** item comprado aparece no outro celular, mas o **preço pago e o histórico não**: os dois celulares divergem em relatórios e no "quanto paguei da última vez".
- **Correção:** sincronizar `boughtItems` e `priceHistory` junto com a lista (mesmo registro, novos campos), ou ajustar o texto do modal para dizer exatamente o que sincroniza (decisão D8).

### M4 — "Apagar Lista" e "Carregar lista salva" apagam sem rede de segurança
- **Evidência:** `main.clean.js:2244-2255` ("Apagar Lista": um `confirm()` e depois zera **lista + `boughtItems` + `priceHistory`** — não só a lista — sem snapshot prévio); `:2357-2361` (carregar lista salva substitui a lista atual **sem confirmação**); `:770-792` ("Limpar Banco Local": `localStorage.clear()` apaga **tudo**, incluindo `sync_code_v1` — desconecta o sync sem avisar — e o registro remoto fica órfão).
- **Na prática:** um toque errado em "Apagar Lista" destrói lista, histórico de compras e histórico de preços de uma vez.
- **Correção:** snapshot automático antes de qualquer apagamento/substituição em massa; confirmação ao carregar lista salva por cima de lista não vazia; ao limpar o banco, avisar que o sync será desconectado (e, se possível, apagar a linha remota). Separar "Apagar lista atual" de "Limpar histórico".

### M5 — Analytics (`visitas`) sem consentimento nem aviso; envia user agent completo
- **Evidência:** `main.clean.js:3160-3177` (`registrarVisita()`: a cada nova sessão insere em `visitas`: `user_agent` completo, `referrer`, `created_at`). Nenhuma menção a analytics/privacidade/consentimento/LGPD em `index.html`, `README.md` ou `TESTING-GUIDE.md`; não há opt-out. Se o RLS estiver desligado (ver C4), qualquer pessoa pode ler e inserir em `visitas`.
- **Na prática:** todo uso do app envia o user agent (identifica aparelho/navegador — dado pessoal pela LGPD) para um banco de terceiro sem o usuário saber.
- **Correção:** pedir consentimento (opt-in) ou remover o analytics; no mínimo, avisar em Onboarding/Ajuda, oferecer opt-out e não enviar o user agent cru (decisão D4).

### M6 — Supabase carregado de CDN sem versão fixada e sem integridade (repetido em F1-M6, F2-M14, F4-07)
- **Evidência:** `main.clean.js:2893` — `script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'` (major flutuante, sem SRI, sem fallback local). Não há `@supabase/supabase-js` no `package.json`.
- **Na prática:** se o jsdelivr cair, ou se um `@2` futuro trouxer breaking change, o sync (e o analytics) quebra sem que nada no app mude. Dependência de supply-chain sem verificação de integridade.
- **Correção:** fixar a versão (ex.: `@2.44.4`) com SRI, ou preferencialmente empacotar o SDK localmente via npm/vite.

### M7 — Adicionar produto permite duplicatas (os outros fluxos de adição não permitem)
- **Evidência:** `main.clean.js:1876-1902` — o handler de `#adicionar` faz `lista.push(itemObj)` sem verificar se o nome já existe. Modo rápido (`:695-700`), "Itens esquecidos" (`:449-452`) e "Comprar" da despensa (`:3122-3126`) todos verificam duplicata antes de inserir.
- **Na prática:** digitar "Arroz" duas vezes cria duas linhas idênticas; no mercado elas competem na seleção e o total pode ser lançado duas vezes.
- **Correção:** mesma checagem `existe` dos outros fluxos (somar quantidade ou avisar "Já está na lista").

### M8 — Botões `.verde` / `.amarelo` / `.roxo` são visualmente idênticos
- **Evidência:** `style.css:461-476` — as três classes têm `background: var(--primary-color); color: #ffffff;`. (A classe `.vermelho`, usada nos botões legados de `#buttons-bar`, sequer está definida no CSS — só aparece no seletor `:active` em `style.css:1550`.)
- **Na prática:** "Adicionar Produto", "Ir para Mercado" e "Voltar para Planejamento" têm a mesma cor; não há hierarquia visual entre ação primária/secundária/perigosa.
- **Correção:** devolver cores distintas (ex.: verde `#22c55e`, amarelo `#f59e0b` com texto escuro, roxo `#8b5cf6`).

### M9 — `viewport` bloqueia zoom (`maximum-scale=1.0, user-scalable=no`) — e o JS reescreve isso a cada carregamento
- **Evidência:** `index.html:5-6` e `main.clean.js:2-8` (`updateAppHeight()` força o mesmo `content` no `DOMContentLoaded`).
- **Na prática:** usuário com baixa visão não consegue dar pinch-zoom em nenhuma tela (preços, relatórios, listas). O motivo usual (evitar zoom ao focar input no iOS) já é mitigado pelo `font-size: 1rem` dos inputs.
- **Correção:** remover `maximum-scale` e `user-scalable=no` (manter `width=device-width, initial-scale=1.0, viewport-fit=cover`).

### M10 — Conferência antes de sair só dispara pelo botão "Voltar para Planejamento"; fechar a aba/app sai sem aviso
- **Evidência:** `main.clean.js:1948-1958` — `mostrarConferencia()` só é chamada no handler de `#voltar-planejamento`; `:2810-2831` — o modal funciona (lista faltantes, "Continuar comprando" / "Sair assim mesmo"). Não há `beforeunload`/`pagehide` nem handler de botão voltar do Capacitor em lugar nenhum.
- **Na prática:** no uso real (celular), o usuário sai do mercado pelo botão voltar do Android ou fechando o app — a conferência nunca aparece e os itens não comprados voltam silenciosamente na próxima compra (rollover em `:1960-1985`).
- **Correção:** registrar `beforeunload` (Web) e `App.addListener('backButton', …)` (Capacitor) chamando a conferência quando `modoMercadoAtivo` e houver faltantes.

### M11 — Preço R$ 0,00 é aceito em "Marcar como Comprado" sem nenhum aviso
- **Evidência:** `main.clean.js:2024-2026` — a validação é `isNaN(preco) || preco < 0`; `preco === 0` passa. O item entra em `boughtItems` com `total: 0` e soma 0 ao total (`:1752`). Mas o histórico **não** registra (`:2073`: `if (preco > 0 && ...)`), então o "Última:" continua mostrando o preço antigo.
- **Na prática:** um toque acidental sem digitar o preço registra o item como comprado por R$ 0,00, remove-o da lista e corrompe o total e o relatório — o app diz que foi comprado por R$ 0,00 num lugar e mostra o preço anterior no outro.
- **Correção:** exigir `preco > 0` (ou confirmar explicitamente quando for 0), como já é feito no registro de histórico.

### M12 — Sem orientação de instalação para iPhone (o botão instalar nunca aparece no iOS)
- **Evidência:** `main.clean.js:2852-2871` — `#install-btn` só aparece no evento `beforeinstallprompt`, que não existe no Safari iOS. `index.html:207-209` — o botão nasce com `display:none`.
- **Na prática:** no iPhone (um dos dois celulares do casal, segundo o README) não há nenhum caminho visível para instalar o PWA — nem botão, nem instrução "Compartilhar → Adicionar à Tela de Início".
- **Correção:** detectar iOS sem `beforeinstallprompt` e mostrar uma dica de instalação (ou ao menos um texto de ajuda) na primeira visita.

### M13 — Service worker grava no cache até resposta de erro de HTML
- **Evidência:** `service-worker.js:44-56` — no ramo network-first (HTML), `cache.put(request, copy)` é feito sem verificar `response.ok`; só o ramo cache-first (`:64-72`) verifica antes de guardar.
- **Na prática:** se o servidor responder 404/500 com corpo HTML, essa página de erro sobrescreve o `index.html` bom no cache e passa a ser servida offline até a próxima visita com rede.
- **Correção:** só fazer `cache.put` quando `response.ok` (mesma guarda do outro ramo).

### M14 — Despensa: "quantidade mínima" não é configurável e a baixa é sempre de 1 unidade
- **Evidência:** `main.clean.js:3133` — `despAdd` grava sempre `{ min: 1 }`; o formulário (`index.html:502-508`) só tem nome e quantidade — não há campo de mínimo, embora a ajuda (`index.html:151`) diga "Adicione itens com quantidade mínima". `main.clean.js:2149` — ao comprar, `despensa[idxD].qtd` cai sempre 1, seja 1 un ou 5 kg.
- **Na prática:** o aviso "acabando na despensa" dispara com 1 unidade restante para tudo, e quem compra 3 pacotes de arroz vê o estoque cair só 1.
- **Correção:** campo de mínimo no formulário da despensa e baixa proporcional à quantidade comprada (ou ao peso, para kg).

### M15 — Total digitado é ignorado quando há peso (sem aviso)
- **Evidência:** `main.clean.js:2039-2044` — o peso só é derivado de `total/preco` quando `peso <= 0`; se ambos estiverem preenchidos, o peso vence e o total informado é descartado (o total final é recalculado como `preco * peso`, `:2049-2052`).
- **Na prática:** usuário digita peso da balança **e** total da etiqueta com valores divergentes (arredondamento) e o app usa só o peso, sem sinalizar a divergência.
- **Correção:** se ambos preenchidos e divergentes, mostrar o total calculado e avisar, ou priorizar o total digitado (valor da etiqueta).

### M16 — Pack/pente com tamanho inválido grava `NaN` no histórico e exibe "NaN" depois
- **Evidência:** `main.clean.js:2054` e `2062` — `packSize = Math.max(1, parseInt(raw || String(lastSize), 10))`; com `raw = "abc"`, `parseInt` é `NaN` e `Math.max(1, NaN)` é `NaN`. O `NaN` é gravado em `priceHistory` (`:2077-2078`) e relido em `:556-558` (`packInput.value = String(lastSize)` → `"NaN"`). Além disso, o `packSize` é registrado no histórico mas **não afeta o total** (`:2056`, `:2064`: `total = preco * q`) — coerente se o preço digitado for "por pack", mas nada na UI diz se o preço é por pack ou por unidade; se o usuário digitar o preço unitário, o total sai errado por um fator de 6 (pack) ou 30 (pente).
- **Correção:** `packSize = Number.isFinite(ps) && ps > 0 ? ps : lastSize`; deixar explícito no rótulo se o preço é por pack ou por unidade.

### M17 — Tabela de 4 colunas em 360 px exige rolagem horizontal; alvos de toque pequenos
- **Evidência:** `style.css:480-490` (≤480 px) — `th, td { padding: 12px 14px; font-size: 0.9rem; }` sem redução de colunas; `#lista` tem 4 colunas com controles de editar/excluir de 28×28 px embutidos na coluna Preço (`main.clean.js:1608-1616`). `#lista-wrapper` tem `overflow: auto` (`style.css:544-548`), então não estoura — rola. Na despensa, os botões `−`/`+` têm ~24 px de altura (`main.clean.js:3104-3105`) e o X dos modais não tem padding (~29 px).
- **Na prática:** em 360 px a tabela não cabe e rola para o lado; editar/excluir exigem mira precisa. Não é quebra — é atrito constante no uso principal (o telefone do Alan é um Galaxy S10 Plus em retrato).
- **Correção:** em ≤480 px, esconder a coluna Kg quando vazia (ou empilhar quantidade/kg sob o nome) e subir os alvos de toque para ≥40 px (`.btn-sm`, despensa, `.modal-close` com padding).

### M18 — Orçamento: parse sem vírgula, sem total no planejamento, e falso alarme por float
- **Evidência:** `main.clean.js:1170-1178` — o orçamento usa `parseFloat(orcamentoInput.value)` puro, sem o `.replace(',', '.')` dos campos do mercado: `parseFloat("100,50")` → `100` — um teto de R$ 100,50 vira R$ 100,00 silenciosamente (e é gravado errado em `budget_v1`). `atualizarInfoMercado` retorna no início se `!modoMercadoAtivo` (`:1729-1733`) — no planejamento não há total estimado. Comparação com float bruto (`:1758-1762`): `total = 0.07 * 3 = 0.21000000000000002`, `budget = 0.21` → `restante = -2.78e-17` → alerta "⚠️ Acima do orçamento em R$ 0,00" em vermelho, com total exato.
- **Correção:** usar o mesmo `parseValor` do A17 no orçamento; arredondar o total para centavos antes de comparar (`Math.round(total*100)/100`) ou comparar com epsilon (`restante < -0.005`); mostrar um total estimado (soma dos últimos preços) já no planejamento.

### M19 — Preferência de unidade aprendida manualmente se perde ao recarregar
- **Evidência:** `main.clean.js:1129-1136` (`registrarPreferencia` grava em `SMART_BASE` **em memória**); `salvarSmartUnit` persiste só `smartHistory_v1` e `smartProfile_v1`; `salvar()` persiste outras chaves — **ninguém persiste a base aprendida**. Ao recarregar, `SMART_BASE` volta ao literal do código.
- **Na prática:** o usuário tem a impressão de que o app "aprendeu", até fechar e abrir de novo.
- **Correção:** persistir `smartUnit.base` em `localStorage` (ex.: `smartBase_v1`) e carregá-lo na inicialização. (Só faz sentido se C6 for resolvido ligando o recurso.)

### M20 — Histórico de compras do SmartUnitAI nunca é alimentado (e a recência está invertida)
- **Evidência:** `main.clean.js:1115-1127` (`registrarCompra`); busca por `registrarCompra(`: só a definição — **nenhuma chamada**. `smartHistory` é carregado/salvo, mas nada dá `push` nele. Bug latente: o peso de recência está invertido (`:1034-1038`: `idx=0` na compra **mais antiga** ganha peso 1,0 e a mais recente 0,2); uma única compra já dá confiança 0,9 (`:1045-1048`).
- **Correção:** chamar `smartUnit.registrarCompra(...)` no fluxo de compra (`:2072`) e corrigir a recência; ou remover o `SmartUnitAI` inteiro (ver C6).

### M21 — Sugestão de recompra: duas compras no mesmo dia viram sugestão permanente
- **Evidência:** `main.clean.js:2739-2770` (`calcularSugestoes`). O lado certo: exige **≥2 compras** (`:2761`) e exclui itens já na lista. O problema: o intervalo é a média dos gaps e a sugestão dispara quando `agora - ultimo >= intervalo * 0.8` (`:2769`). Se as duas compras foram **no mesmo dia**, `intervalo = 0` e a condição é sempre verdadeira — o app sugere o item todos os dias, para sempre. Não há decaimento por antiguidade.
- **Correção:** impor intervalo mínimo (ex.: ≥3 dias) e exigir padrão em janela recente (ex.: descartar gaps com mais de 180 dias, ou exigir 2 compras nos últimos 90 dias); ignorar intervalo 0.

### M22 — Histórico de preço é chaveado pelo nome exato — renomear apaga o histórico
- **Evidência:** `main.clean.js:799-800`, `:2072-2076`, `:2217`, `:1593` — `priceHistory` é `{ "Nome exato": [...] }`, sem id de produto. Editar o nome, corrigir um acento ("Maçã" → "Maca") ou mudar capitalização faz o modal mostrar "Sem histórico para este produto" — o antigo fica órfão. `catDe`/`unidadeDe` usam igualdade após `toLowerCase()` mas **sem** normalizar acentos — "maca" não acha "Maçã" e a categoria vem vazia. Itens com o mesmo nome em categorias diferentes (Maionese/Mostarda) compartilham um único histórico.
- **Correção:** dar id estável ao produto (normalizado sem acento + categoria, ou id do catálogo) e chavear `priceHistory`, `catDe` e `unidadeDe` por ele; normalizar acentos nas buscas (o `normalizeText` de `:1182` já existe e não é usado nesses `.find`).

### M23 — Na tela de planejamento, o último preço aparece como se fosse o preço do item
- **Evidência:** `main.clean.js:1593-1597` — item planejado (`preco: null`, `total: null`) exibe o **último preço pago** na coluna de preço, sem rótulo. O `lastHist.price` pode ser preço **por kg**, por **pack** ou por **unidade**, e a unidade não é mostrada. No Modo Mercado o mesmo dado é mostrado corretamente, com rótulo: "Última: R$ 4,99/kg" (`:555-575`).
- **Na prática:** o usuário lê "R$ 4,99" e entende que é o preço atual — mas é o preço da última compra, que pode ser de meses atrás.
- **Correção:** no planejamento, mostrar o último preço com rótulo ("últ.: R$ 4,99/kg") ou não mostrar preço até a compra; padronizar a coluna para preço unitário + unidade.

### M24 — Categorias sobrepostas fragmentam relatório e gráfico
- **Evidência:** catálogo com **17 categorias**: `Laticínios` (21 itens) vs `Frios e Laticínios` (24 itens) — o mesmo corredor dividido em dois; `Bebês` 1 item, `Pet Shop` 1 item. O relatório agrupa por `i.categoria || 'Outros'` (`:2631`), então "Leite" e "Queijo prato" caem em linhas separadas. Produtos digitados à mão ganham `categoria: ''` (`:1899-1903`) e caem em "Outros". Gráfico: rótulos cortados em 8 caracteres (`:2671`) — "Condimentos e Temperos" vira "Condime", sem valores nas barras e sem eixo.
- **Correção:** unificar `Laticínios` e `Frios e Laticínios` numa só; decidir se `Bebês`/`Pet Shop` com 1 item valem como categoria; pedir categoria ao criar produto local; no gráfico, mostrar valor sobre a barra e usar rótulo completo ou abreviatura com legenda.

### M25 — Adição rápida: `500g` vira `500 un` e valor com milhar vira nome de item
- **Evidência:** `main.clean.js:691-710` — `"Farinha 500g"` → `qtd=500, uni='un'` (**500 unidades** em vez de 0,5 kg); `"Arroz 1.234,56 kg"` não casa o regex (`\d+[.,]?\d*` só aceita um separador) → a linha inteira vira o **nome** do item; `'l'/'ml'` mapeiam para `'litro'`, unidade que não existe em `baseUnits` (ver A16).
- **Correção:** converter `g` → kg (`qtd/1000`) e `ml` → L (`qtd/1000`); usar o mesmo `parseValor` do A17 no regex (aceitar milhar); mapear `l`/`ml` para a unidade canônica escolhida no A16.

### M26 — Vite 5.4.21 é o último patch da linha 5.x; CVEs de nov/2026 não têm correção upstream
- **Evidência:** `package.json:11` (`vite: ^5.2.0`); lock trava `vite@5.4.21`. Em 13/11/2026 a TuxCare publicou CLSA-2026-1794585226 com **4 CVEs novas** (CVE-2026-112942, CVE-2026-112944, CVE-2026-112945, CVE-2026-112946) que afetam o Vite 5.x **incluindo o 5.4.21**, corrigidas apenas no build de suporte estendido da TuxCare — não há correção upstream na linha 5.x. A linha atual do Vite é a 7.x.
- **Na prática:** pouco hoje — todas as CVEs conhecidas do Vite afetam **só o dev server** (`vite dev` exposto à rede com `--host`), não o artefato de `vite build`. O problema é estrutural: a linha 5 não recebe mais patches.
- **Correção:** subir para Vite 6 ou 7 quando for mexer no build (o `vite.config.js` atual usa só `publicDir` + um plugin de cópia, então a migração tende a ser simples — mas precisa testar o build). Enquanto ficar no 5.x, nunca rodar `vite dev --host` em rede não confiável.

### M27 — Não existe build de release/assinatura: só APK debug, sem keystore e sem versionamento de versão
- **Evidência:** `install-android.ps1:13` (`.\gradlew assembleDebug`); ausência de qualquer config de assinatura no repo (não há `android/`, nem keystore, nem `signingConfigs`).
- **Na prática:** o único artefato do fluxo atual é `app-debug.apk` — assinado com a chave debug, sem `versionCode`/`versionName` controlados (ver A2). APK debug **não** vai para a Play; para publicar é preciso `assembleRelease`/`bundleRelease` assinado com keystore próprio, e o keystore perdido = app novo na loja.
- **Correção:** quando (e se) for publicar: gerar o keystore com `keytool`, guardar fora do repo (com backup!), configurar `signingConfigs`, versionar `versionCode`/`versionName`, adicionar ramo release ao script (decisão D5).

### M28 — Ícone e splash nativos não são gerados por nada no repo
- **Evidência:** `icons/` só entra no `dist` para a PWA (via plugin do Vite). Para o APK, ícone launcher e splash vivem em `android/app/src/main/res/` — pasta que não existe no repo. Nada no fluxo gera ou copia esses arquivos; `package.json` não tem `@capacitor/assets`; `capacitor.config.json:6-12` referencia `androidSplashResourceName: "splash"`, que só funciona se o drawable existir.
- **Na prática:** sem geração, o APK sai com o **ícone e o splash padrão do template do Capacitor**, não com a marca Lista+. E mesmo copiando à mão no PC, some no próximo `npx cap add android` (ver A2).
- **Correção:** adicionar `@capacitor/assets` como devDependency + origem de assets, rodar `npx @capacitor/assets generate --android` após cada `cap add android` (idealmente dentro do `install-android.ps1`); ou commitar `android/` (ver A2).

### M29 — O precache do service worker não inclui os assets com hash que o Vite emite
- **Evidência:** `service-worker.js:1-14` (lista `ASSETS` manual e estática); `vite.config.js:5` (o plugin copia `icons`, `menu-icons`, `manifest.json`, `service-worker.js` — **não** copia `style.css`, `produtos.js`, `main.clean.js`). O Vite emite `style.css` como `dist/assets/index-[hash].css` e os scripts como `dist/assets/*-[hash].js`, e reescreve o `index.html`.
- **Na prática:** o app shell só fica disponível offline depois da primeira visita online, quando o handler `fetch` preenche o cache sozinho. Funciona por acidente, não por garantia — e a cada build os hashes mudam e os arquivos antigos ficam órfãos no cache até o `CACHE_NAME` ser bumpado à mão.
- **Correção:** gerar a lista de precache no build (ex.: `vite-plugin-pwa` com Workbox, que injeta os nomes com hash automaticamente) ou estender o plugin `copy-static-assets` para reescrever o `service-worker.js` com os nomes reais emitidos.

### M30 — Versão divergente entre os três lugares
- **Evidência:** `TESTING-GUIDE.md:1` diz **v2.1**; `index.html:154` (modal "Sobre") diz **Versão: 1.0**; `package.json:4` diz **1.0.0**. O README não traz versão.
- **Na prática:** não dá para saber qual é a versão real do app nem a qual versão o guia se refere — o que explica boa parte das divergências desta auditoria.
- **Correção:** fixar uma única fonte de versão (ex.: `package.json`) e alinhar guia + "Sobre" nela a cada release.

### M31 — Chaves de localStorage do guia estão defasadas
- **Evidência:** `TESTING-GUIDE.md:185-190` manda verificar `shoppingList_v3` ✓, `boughtItems_v2` ✗ e `priceHistory_v1` ✗. O código usa `boughtItems_v3` (`main.clean.js:797, 817`) e `priceHistory_v3` (`:799, 818`).
- **Na prática:** quem seguir o guia lê chaves antigas e conclui que os dados "não estão salvos corretamente".
- **Correção:** atualizar o guia para `_v3` nas três chaves (ou listar todas as chaves atuais).

### M32 — Guia lista 6 scripts; 4 arquivos não existem no repo
- **Evidência:** `TESTING-GUIDE.md:179`: "Scripts carregados: produtos.js, main.clean.js, lista-handlers.js, free-features.js, free-features-extra.js, offline-mode.js". Os 4 últimos **não existem**; os nomes só aparecem nessa linha do guia em todo o repo. `index.html:524-525` carrega só `produtos.js` e `main.clean.js`.
- **Na prática:** o checklist de console do guia é impossível de passar e indica que o guia foi escrito para uma arquitetura antiga (arquivos separados) que foi consolidada em `main.clean.js`.
- **Correção:** corrigir a linha para os 2 scripts reais.

### M33 — "Editar pendências" não existe; o guia descreve um fluxo inexistente
- **Evidência:** `main.clean.js:85` referencia `getElementById('editar-pendencias')`, mas não há esse elemento em `index.html` nem handler para ele. O recurso real existe de outra forma: filtro "Pendências" (`index.html:271`), contador (`:1740-1746`) e botão "Finalizar peso depois" (`index.html:270-272`).
- **Na prática:** o item 1 do guia ("Clicar 'Editar pendências' → item selecionado, foco no peso") não pode ser executado; o item 7 também exige tooltip sobre esse botão inexistente.
- **Correção:** reescrever o item 1 para o fluxo real (filtro "Pendências" → tocar no item → preencher peso) ou criar o botão "Editar pendências" com o comportamento descrito.

### M34 — "Abrir Comprados Salvos" existe, mas está oculto
- **Evidência:** o botão existe em `index.html:338`, mas dentro de `#buttons-bar` com `hidden style="display:none"` (`index.html:332-341` — o próprio HTML diz que a barra é legada e oculta). O handler existe (`main.clean.js:2391-2395`, abre o modal de listas salvas).
- **Na prática:** o item 11 do guia manda "rolar até o final da página" para achar o botão — ele nunca aparece. O mesmo modal é alcançável pelo botão visível "📂 Abrir Lista" (`index.html:232`).
- **Correção:** no guia, trocar o passo pelo botão "📂 Abrir Lista" (ou reexibir o botão legado, se for intenção).

### M35 — Toggle "▼ Ocultar" da tabela principal não existe
- **Evidência:** zero ocorrências de "Ocultar"/"Mostrar" como rótulo de botão em `main.clean.js`/`index.html`. O que existe é o toggle da seção de comprados (`index.html:318-322`, colapsa só a tabela de comprados) e um recolhimento automático da lista ao entrar no mercado sem botão visível (`main.clean.js:1986-1994`).
- **Na prática:** o item 10 do guia ("Clicar botão '▼ Ocultar' acima da tabela") descreve um controle que não existe.
- **Correção:** corrigir o item 10 para o toggle real (seção de comprados) ou implementar o botão de ocultar/mostrar a tabela principal.

### M36 — Instruções de sincronização divergem entre README, modal de ajuda e modal de sync
- **Evidência:** README.md:28-31: um celular gera o código e anota, o outro digita e conecta. Modal de sync (`index.html:461`): "Vocês dois digitam o mesmo código". Código (`main.clean.js:3012-3027`): "Gerar código" só preenche o campo — **quem gerou também precisa clicar "Conectar"**, o que o README omite. Modal de ajuda (`index.html:131`): manda ir em "Menu ⋯ → 🔗 Conectar casal", mas o menu (`index.html:219-228`) **não tem** ação de sync — o botão é `#sync-btn` no formulário (`index.html:239`). E a caixa "Sobre" do mesmo modal (`index.html:169-178`) descreve outro método ("Exportar → WhatsApp → Importar → Merge") como se fosse *a* forma de usar em família — contradizendo o sync em tempo real logo acima.
- **Na prática:** três versões diferentes do mesmo fluxo no mesmo app; um usuário novo não sabe qual seguir.
- **Correção:** unificar num único passo a passo (gerar → **os dois** digitam → **os dois** clicam "Conectar" → botão fica no formulário, não no menu) e reescrever a caixa "Sobre" deixando claro que export/import é alternativa offline, não o sync.

### M37 — Guia mobile: "Menu → Instalar aplicativo" não existe
- **Evidência:** `TESTING-GUIDE.md:200-203`. O menu ⋯ (`index.html:219-228`) não tem item de instalação. A instalação real é pelo botão `#install-btn` (📲) no cabeçalho (`index.html:193`), que só aparece após o evento `beforeinstallprompt` (`main.clean.js:2851-2873`).
- **Na prática:** o passo de instalação do PWA no mobile não pode ser seguido como escrito; em iOS, aliás, não há `beforeinstallprompt` — a instalação é via "Compartilhar → Adicionar à Tela de Início" do Safari, o que o guia nem menciona.
- **Correção:** reescrever o passo (Android: aguardar o ícone 📲 no cabeçalho; iOS: via Safari) ou adicionar o item ao menu.

## Baixos

### B1 — Não há como desconectar; o código vale para sempre
- **Evidência:** `main.clean.js:2904`, `:3019` — `sync_code_v1` persiste indefinidamente; não há botão "Desconectar" nem troca de código na UI; a única saída é "Limpar Banco Local", que apaga tudo. Sem expiração (ver C3).
- **Correção:** botão "Desconectar" (apaga só `sync_code_v1` e o canal) e, idealmente, expiração/rotatividade do código.

### B2 — E-mail pessoal exposto no código (repo público)
- **Evidência:** `index.html:168` — `Alansr79@hotmail.com` na seção "Sobre".
- **Correção:** nada urgente; se incomodar, trocar por formulário de contato ou remover do HTML público.

### B3 — Rollover: pendências de peso antigas contaminam o total da sessão e a "última compra"
- **Evidência:** `main.clean.js:1715-1725` (`itensDaSessao()`: pendências de peso retornam `true` sempre, mesmo de sessões antigas — o total da compra e a `ultimaCompra` podem incluir pendências velhas). O comportamento está documentado no comentário, mas distorce o total.
- **Correção:** limitar as pendências de peso à sessão corrente (ou marcá-las com a data da sessão).

### B4 — Editar item: quantidade inválida ou zero é ignorada em silêncio
- **Evidência:** `main.clean.js:1686-1688` — `if (!isNaN(q) && q > 0) item.qtd = q;` sem `else`. O modal fecha como se tivesse salvado.
- **Correção:** avisar "quantidade inválida" e não fechar, ou manter o valor antigo explicitamente.

### B5 — Salvar lista sobrescreve outra de mesmo nome sem aviso
- **Evidência:** `main.clean.js:2256-2264` — `listasSalvas[nome] = lista.slice()` direto, via `prompt('Nome da lista:')`.
- **Correção:** confirmar sobrescrita quando o nome já existe.

### B6 — `background_color` do manifest é claro e o app abre escuro: flash branco no splash do PWA instalado
- **Evidência:** `manifest.json:9-10` — `"background_color": "#F7F8FC"`; o app nasce com `data-theme="dark"` (`index.html:26`).
- **Correção:** alinhar `background_color` com o tema padrão (`#050b18`) — cosmético de 1 linha.

### B7 — Onboarding pode abrir por baixo da splash
- **Evidência:** `main.clean.js:307` — `setTimeout(showOnboarding, 2500)`; splash some no `load` + ~1 s ou no fallback de 6 s (`:600-622`); splash tem `z-index: 300`, modal `z-index: 200` (`style.css:814-824`).
- **Correção:** mostrar o onboarding só depois de esconder a splash (ou subir o `z-index` do overlay do onboarding).

### B8 — Relatório: rótulos do gráfico cortados em 8 caracteres e cores fixas com pouco contraste no tema claro; CSV sem escape total
- **Evidência:** `main.clean.js:2673-2678` (`label = d[0].slice(0, 8)`); cores `#999`/`#bbb` fixas (`:2663-2671`), inclusive no tema claro. CSV (`:2681-2689`) escapa vírgula mas não aspas nem quebras de linha em nomes de categoria.
- **Correção:** rótulos com quebra/legenda, cores derivadas das variáveis de tema, escape CSV completo.

### B9 — `#header-menu` e o X dos modais dependem de containing blocks implícitos (funcionam, mas são frágeis)
- **Evidência:** `#header-menu` é `position: absolute` (`style.css:278-286`) e `.container` não tem `position` — só funciona porque `.container` tem `backdrop-filter: blur(8px)` (`style.css:1561`), que o transforma em containing block. Idem `.modal-close` (`style.css:841-850`): `.modal-content` não tem `position`, mas tem `transform: scale(0.96)` + animação (`style.css:825-840`).
- **Correção:** declarar `position: relative` explicitamente em `.container` e `.modal-content` (1 linha cada).

### B10 — Código morto: ~25 ids referenciados no JS não existem no HTML (todos protegidos por guarda de `null`, sem crash)
- **Evidência:** `compra-kg` (`:66`), `ver-historico-preco` (A12), `modal-ai`/`gerar-ai`/`fechar-ai`/`ai-prompt`/`cancelar-ai`/`gerar-ai-confirm` (`:123-129`), `online-search-*`/`search-*` (`:114-121`, A22), `filter-toggle`/`filtro`/`pesquisa`/`lista-busca`/`categoria-filtro` (`:107-109`, `:1169`), `editar-pendencias`, `comprados-pending`, `comprados-total-badge` (`:79-82`), `config-btn` (`:96` — Configurações abre só pelo menu ⋯), `#coluna-mercado` (toggles em `:1936,1974,2403` são no-op), CSS sem uso: `.bottom-nav` (`style.css:652`), `.ai-scanner-*` (`style.css:1320+`), `.vermelho` (M8), `.saved-list-item`/`.field-hint`/`.splashing`. O `el()` tolerante e os `if (els.x)` evitam qualquer erro. Também: `perfil-local-select` (`index.html:358-364`) — **select morto: zero referências no JS**; trocar o local não faz nada.
- **Correção:** remover as referências mortas (ou recriar a UI que falta, no caso do histórico — A12).

### B11 — `itensDaSessao()` conta itens sem data como se fossem da sessão atual
- **Evidência:** `main.clean.js:1723-1732` — `if (!i.date) return true;`. Itens importados de backup antigo sem `date` entram no total da compra atual para sempre. O relatório também exclui itens sem data dos filtros por período (`:2627`) — só o filtro "tudo" os inclui.
- **Correção:** tratar sem-data como fora da sessão (ou carimbar `date` na importação).

### B12 — Diversos `prompt()`/`confirm()`/`alert()` nativos
- **Evidência:** `main.clean.js:2258`, `2417`, `776`, `2246`, `3131`, entre outros. No Capacitor funcionam, mas são feios, bloqueiam a thread e no iOS têm aparência de sistema; o fluxo de importar depende de o usuário digitar o modo exato (ver M1).
- **Correção:** trocar por modais próprios (a prévia de importação já existe — faltam só os botões de modo).

### B13 — Fonte `Inter` referenciada mas nunca carregada
- **Evidência:** `style.css:787-797` — `font-family: 'Inter', var(--font-family)`; o `index.html:17-19` só carrega Roboto do Google Fonts. Cai para Roboto via fallback — sem quebra, só referência morta.
- **Correção:** remover `'Inter'` ou carregar a fonte.

### B14 — `SMART_BASE` só casa nome exato; contextos feira/açougue não têm UI
- **Evidência:** `main.clean.js:1022-1024` (lookup por nome completo — "picanha" não casa "carne"); `:1064-1088` (`aplicarContexto` multiplica chaves ausentes por 0 — inócuo); `perfil.local` só existe como `'supermercado'` por padrão; não há UI que o altere — os ramos `feira` e `açougue` (`:1069-1078`) são inalcançáveis.
- **Correção:** ao ligar o recurso (ver C6), casar por palavra-chave/substring e expor a escolha de local nas configurações — ou remover os ramos mortos.

### B15 — `packSize` não entra no total e o rótulo não diz se o preço é por pack ou por unidade
- **Evidência:** `main.clean.js:2052-2068` — para `pente`/`pack`, `total = preco * q`; o `packSize` é registrado no histórico mas não afeta o total. A dica "Última:" divide `price/packSize` para mostrar o preço por unidade (`:563-567`), mas nada na UI diz se o preço é por pack ou por unidade.
- **Correção:** deixar explícito no placeholder/rótulo se o preço é por pack ou por unidade.

### B16 — Soma de centavos exibidos vs total exibido pode divergir em R$ 0,01
- **Evidência:** cada linha é arredondada só na exibição (`fmt`, `:832`) e o total soma os valores brutos (`:1741`). Ex.: `8,99 × 1,37 kg = 12,3163 → R$ 12,32` e `5,49 × 2 = R$ 10,98`; total bruto `23,2963 → R$ 23,30` (neste caso igual à soma dos arredondados, mas a divergência de 1 centavo é possível em outros valores).
- **Correção:** arredondar cada `it.total` para centavos na gravação (e ajuda o M18 item 3).

### B17 — `formatBoughtForShare` recalcula errado para kg quando `item.total` não é número
- **Evidência:** `main.clean.js:884` — quando `item.total` não é número, recalcula `preco × qtd` — para item por kg isso usaria a quantidade em peças, não o peso. Hoje `boughtItems` sempre tem `total` numérico, então é só um fallback frágil.
- **Correção:** usar o peso quando a unidade for kg no fallback.

### B18 — Sem `engines` no `package.json` (nem `.nvmrc`): nada trava a versão do Node
- **Evidência:** `package.json` não tem campo `engines`. Capacitor 7 exige Node 20+; Capacitor 8 exige Node 22+.
- **Correção:** adicionar `"engines": { "node": ">=20" }` (ou `>=22` ao migrar para o Cap 8) e, idealmente, um `.nvmrc`.

### B19 — `.gitignore` com BOM e sem cobrir `.npm-cache`
- **Evidência:** `.gitignore` (13 linhas) começa com BOM (`EF BB BF`) — sinal de edição no Bloco de Notas. Falta `.npm-cache/` (ver A4). Os `*.log` estão cobertos, mas os relatórios de erro do npm dentro de `.npm-cache/_logs/` são `.txt`. Também não há entradas para `*.apk`/`*.aab`.
- **Correção:** adicionar `.npm-cache/` (e, por precaução, `*.apk` e `*.aab`). Reescrever sem BOM é cosmético.

### B20 — `bundledWebRuntime: false` é opção legada no `capacitor.config.json:5`
- **Evidência:** opção do Capacitor 2/3 (runtime web embutido). No Capacitor 7 não faz nada. Inofensivo, só ruído de config herdada.
- **Correção:** remover na próxima edição do arquivo.

### B21 — `icon.png` (258×258) é declarado como favicon 192 e 512
- **Evidência:** `index.html:21-23` — três links de ícone apontando para `icons/icon.png` com `sizes="192x192"` e `sizes="512x512"`. Os ícones corretos existem (`icons/icon-192.png`, `icons/icon-512.png`) e são os usados no `manifest.json:14-25`.
- **Correção:** apontar cada `sizes` para o arquivo correspondente.

### B22 — Evidência de drift entre `package-lock.json` e o `node_modules` do PC
- **Evidência:** `.npm-cache/_logs/2026-05-14T13_06_35_395Z-eresolve-report.txt` — "Found: @capacitor/core@7.6.5" no `node_modules`, enquanto o lock trava `7.4.4`.
- **Na prática:** em maio/2026 o PC tinha 7.6.5 (o `^7.4.4` resolve para o último 7.x num `npm install`), mas o lock diz 7.4.4 — o APK gerado em maio pode ter sido construído com 7.6.5, não 7.4.4.
- **Correção:** disciplina de `npm ci` (não `npm install`) para builds, e commitar o lock sempre que ele mudar.

## TESTING-GUIDE — veredito item a item

| # | Item | Veredito |
|---|---|---|
| 1 (rápido) | Abrir o app sem erros | ⚠️ Parcial — `type="module"` em `file://` falha (C7) |
| 2 | Entrada por voz | ❌ Refutado — não existe (A21) |
| 3 | Campo de notas | ❌ Refutado — não existe (A21) |
| 4 | Indicador offline | ❌ Refutado — não existe (A21) |
| 5 | Notificações | ❌ Refutado — não existe (A21) |
| 6 | Atalhos (Ctrl+N/M, ESC) | ❌ Refutado — não existe (A21) |
| 1 | Editar pendências | ❌ Refutado — botão não existe (M33) |
| 2 | Total oculto no planejamento | ✅ OK |
| 3 | Modal de busca limpo | ❌ Refutado — modal removido (A22) |
| 4 | Busca online | ❌ Refutado — não existe (A22) |
| 5 | Exportar dados | ⚠️ Parcial — download funciona; toast verde comentado (A24) |
| 6 | Sistema de feedback | ⚠️ Parcial — toast de erro funciona; toast de sucesso comentado (A24) |
| 7 | Tooltips | ❌ Refutado — nenhum `data-tooltip`; só `title=` nativos |
| 8 | Comprados filtrados | ✅ OK |
| 9 | Ver lista no modal | ❌ Refutado — não existe (A22) |
| 10 | Toggle tabela | ⚠️ Parcial — só o toggle da seção de comprados existe (M35) |
| 11 | Botão Comprados Salvos | ⚠️ Parcial — botão existe mas oculto; modal acessível por "Abrir Lista" (M34) |
| 12 | Entrada por voz | ❌ Refutado (A21) |
| 13 | Campo de notas | ❌ Refutado (A21) |
| 14 | Swipe para deletar | ❌ Refutado (A21) |
| 15 | Notificações web | ❌ Refutado (A21) |
| 16 | QR Code | ❌ Refutado — `typeof QRCode` é `"undefined"` |
| 17 | Atalhos de teclado | ❌ Refutado (A21) |
| 18 | Estilos para notas | ❌ Refutado (A21) |
| 19 | Modo offline melhorado | ⚠️ Parcial — offline funciona (localStorage), mas sem indicador e sem toast "Sincronizando..." |

**Balanço dos 19: ✅ 2 · ⚠️ 5 · ❌ 12. O "Resultado Esperado: 19/19 ✅" (`TESTING-GUIDE.md:216`) não se sustenta.**

## README — veredito recurso a recurso

| Recurso (README) | Veredito |
|---|---|
| 100% offline | ⚠️ Exagerado (A23) |
| Instalável como app | ✅ OK* (*ressalvas: iOS sem orientação — M12; `start_url/scope "/"` — A15) |
| Sync em tempo real, código de 6 dígitos | ✅ OK* (*escopo só `lista` — M3; passos divergentes — M36) |
| Autocomplete (707 produtos) | ⚠️ Número errado — 734 entradas / 726 únicos (A20) |
| Unidade sugerida (kg/un/pacote) | ❌ Morto (C6) |
| Modo Mercado | ✅ OK |
| Pendências de peso | ✅ OK |
| Histórico de preços | ⚠️ Parcial — sem tela (A12) |
| Relatórios + gráfico + CSV | ✅ OK (*ressalvas: rótulos cortados — B8; CSV no Excel BR — A19) |
| Unidade inteligente | ❌ Morto (C6) |
| Sugestões de recompra | ✅ OK (*ressalva: intervalo 0 — M21) |
| Rollover | ✅ OK |
| Conferência antes de sair | ✅ OK (*só pelo botão Voltar — M10) |
| Orçamento com teto + alerta | ✅ OK (*parse e float — M18) |
| Backup automático a cada 7 dias + exportar/importar | ⚠️ Exagerado / ✅ (A10, A11) |
| Tema claro/escuro, PWA offline, instalável | ✅ OK* (*cartões ilegíveis no claro — A13) |

**Recursos que existem e o README omite:** Despensa, Lojas próximas/Mapas, fotos de produto, Modo rápido, Repetir última compra, Itens esquecidos, Salvar/Abrir listas.

## Inventário — armazenamento local (20 chaves de localStorage + 1 de sessionStorage)

`shoppingList_v3`, `boughtItems_v3`, `priceHistory_v3`, `suggestedProducts_v1`, `localProducts_v1` (inclui foto JPEG 120px em base64), `avgWeightPerPiece_v1`, `aisles_v1`, `barcodeMap_v1`, `savedLists_v3`, `savedPurchases_v1`, `ultimaCompra_v1`, `despensa_v1`, `sessaoInicio_v1`, `budget_v1`, `theme_v3`, `onboardingDone`, `sync_code_v1`, `lastBackup_v1`, `smartHistory_v1`, `smartProfile_v1`; sessionStorage: `visita_registrada`. Sem IndexedDB, sem SQLite, sem arquivo. O catálogo (`produtos.js`) é estático e não toca `localStorage` nem rede.

## Decisões que só o Alan resolve (D1–D8)

- **D1 — Capacitor 8: migrar agora ou só o patch 7.6.9?** O patch `7.6.9` fecha a CVE (C1) sem trocar de major, mas o suporte do v7 acaba em 08/12/2026 (C2) e a API 35 não entra na Play (A1). Migrar para o 8 exige Node 22+, JDK 21, Android Studio Otter e a pasta `android/` (A2). Recomendado: migrar para o 8 (e avaliar o 9 em 2027). Junto: decidir o destino da pasta `android/` — commitar no repo (recomendado, um só dev com build manual) ou manter fora com ritual reproduzível.
- **D2 — RLS no Supabase: confirmar no painel.** Não dá para verificar pelo código. Se o RLS estiver desligado, ativar com policies restritas; corrigir o texto "privado" até a confirmação. A médio prazo, trocar o código de 6 dígitos por segredo de alta entropia ou autenticar via Edge Function.
- **D3 — Supabase pausado: aceitar a reativação manual?** O plano grátis pausa após 7 dias sem uso; a reativação é manual no painel. Alternativa seria outro backend, mas o app é 100% funcional offline e os dados locais sobrevivem — o custo é só a divergência silenciosa entre celulares até reativar e recarregar.
- **D4 — Analytics (`visitas`): manter com consentimento ou remover?** Hoje envia user agent completo sem aviso. Opções: pedir opt-in, ou remover o `registrarVisita()` inteiro (o insert de visitas também é o que mantém o projeto Supabase "acordado" — ver A7).
- **D5 — Publicação na Play: vale a pena?** Hoje só existe APK debug, sem keystore, sem `versionCode`, sem build de release. Se for publicar: gerar keystore (guardar fora do repo, com backup!), configurar `signingConfigs`, versionar `versionCode`/`versionName`, gerar AAB. Se a distribuição continuar sendo APK direto, não é urgente.
- **D6 — Unidade inteligente: ligar ou remover?** O código existe (SmartUnitAI, SMART_RULES, histórico, perfil) mas nunca é chamado (C6). Ligar exige: aplicar a sugestão no select/hint, persistir a base aprendida (M19), alimentar o histórico (M20), corrigir a recência invertida, unificar unidades (A16). Remover exige: apagar o código morto e as promessas do README.
- **D7 — Toasts de sucesso: ligar ou manter silenciados?** O comentário "UI Functions (Silenciadas a pedido do usuário)" (`main.clean.js:2176`) sugere que foi desligado de propósito. Se for para manter silenciado, o guia é que precisa ser corrigido (A24).
- **D8 — Escopo do sync: só a lista, ou também comprados/preços/despensa?** Hoje só a lista sincroniza (M3). Sincronizar `boughtItems` e `priceHistory` junto é o passo mínimo para os dois celulares concordarem nos relatórios e no "quanto paguei da última vez".

## Lista priorizada de correções (18 itens, na ordem)

1. **C1+C2** — patch Capacitor 7.6.9 agora; planejar migração para o 8 (D1).
2. **C4** — confirmar/ativar RLS no painel do Supabase; corrigir o "privado" (D2).
3. **C3** — confirmação antes de adotar lista remota + entropia maior do código + snapshot de segurança.
4. **C5** — precachear JS/CSS no SW + splash com fallback + `response.ok` no ramo HTML (M13) + bypass do SW para a API (M2).
5. **A8+A9** — quarentena de JSON corrompido + `try/catch` no `salvar()` + poda de `boughtItems`.
6. **A10+A11** — backup completo (20 chaves) + "recusar ≠ feito" + nome com data+hora.
7. **A6+A7** — fila/retry offline, não cachear falha do SDK, status visível de sync/pausa.
8. **A5** — merge por item no sync (ou ao menos comparação de `updated_at` + aviso).
9. **C6** — ligar a unidade inteligente (D6) ou remover o código morto e as promessas.
10. **A17+A18+M18+M25** — `parseValor` único (BR com milhar) em todos os pontos de parse + preencher edição em formato ponto + arredondar centavos.
11. **A12** — recolocar o botão e o modal de histórico de preços (o JS já existe).
12. **A20+A16+M24** — limpar duplicatas do catálogo, unificar unidades e categorias, corrigir o README (707 → 728).
13. **A19+B8** — CSV para Excel BR (`;`, decimal `,`, BOM, escape completo) + rótulos do gráfico.
14. **A13+A14+A15+M7+M8+M9+M11+M12+M17** — UI: contraste no tema claro, Esc/backdrop nos modais, `start_url` relativo, checagem de duplicata, cores dos botões, zoom liberado, preço 0, dica de instalação iOS, tabela/alvos de toque em 360px.
15. **M1+M4+M15+M16+B4+B5** — import: validação de schema, modo por botões, confirmação em `replace`, snapshot antes de apagar, packSize válido.
16. **M3+M5+M6+B1** — sync: escopo declarado (D8), consentimento do analytics (D4), SDK pinado com SRI, botão Desconectar.
17. **A3+A4+M26+M27+M28+B18+B19+B20+B21+B22** — build/repo: corrigir `install-android.ps1`, tirar `.npm-cache` do repo (PC: `git rm -r --cached .npm-cache`), `engines`, `.gitignore`, `bundledWebRuntime`, favicons; Vite 6/7 quando mexer no build.
18. **A21+A22+A23+A24+C7+M30–M37** — docs: reescrever o `TESTING-GUIDE.md` para o app real (2/19 passam hoje), corrigir o README (100% offline, 707, backup automático, versão única, recursos omitidos), unificar as instruções de sync.

## Verificado e OK

- **Fluxo principal funciona:** criar lista, autocomplete (com normalização de acentos, sinônimos e limite de 8 sugestões), modo mercado (preço, qtd, kg, marcar comprado, total em tempo real, filtros Todos/Por kg/Pendências), pendências de peso com "Finalizar peso depois", rollover, conferência, repetir última compra, itens esquecidos, despensa, modo rápido, salvar/abrir listas, compartilhar no WhatsApp, mapas, tema claro/escuro persistido, onboarding e ajuda.
- **Todos os botões visíveis têm handler** (checagem id a id em `index.html` × `main.clean.js`); nenhuma tela sem saída (todo modal fecha por X, 11 de 14 também por backdrop); modais cabem em 360 px (`width: min(460px, 94%)`, `max-height` + rolagem interna; `--app-height` via `visualViewport`); layout 360 px não estoura (`overflow-x: hidden`, container 420 px, grids em 1 coluna no mobile); nenhum texto abaixo de 12 px nos componentes principais.
- **Cálculos:** o total soma certo (sem soma de strings nem `toFixed` encadeado); preço por kg sem peso entra como pendência com total 0 e não trava; relatório por categoria bate com o total por construção (mesmo loop); o indicador "Última:" no mercado mostra o último preço com a unidade certa; histórico guarda os últimos 5 por produto; sugestão de recompra exige ≥2 compras.
- **Dados:** leitura tolerante a JSON corrompido (o problema é a perda silenciosa — A8, não crash); `priceHistory` podado; fotos redimensionadas para 120 px JPEG 0.8; import com prévia e bloqueio por erro de schema; export/import falam o mesmo formato (round-trip OK para as 5 chaves cobertas); dados locais sobrevivem a qualquer falha do Supabase; `esc()` aplicado aos nomes vindos do sync nas renderizações verificadas; "Limpar Banco Local" pede confirmação.
- **PWA/build:** `package-lock.json` commitado (deve ficar); Vite 5.4.21 inclui os fixes de CVEs conhecidas até out/2025; `webDir: dist` bate com o build; o plugin do Vite cobre todos os assets referenciados; `produtos.js`/`main.clean.js` funcionam como dois entries via `window.produtos`; `.gitignore` cobre `node_modules/`, `dist/`, `android/`, `.env*`; SW usa `skipWaiting` + `clients.claim` + reload automático só quando já havia controller; `activate` limpa caches velhos; `addAll` trocado por `add` individual com catch; manifest com ícones 192/512 existentes; `icons/icon.png` e `icons/splash.png` existem; todos os 6 `menu-icons/` do `ASSETS` existem.
- **Base de produtos:** as 734 entradas têm `nome`, `categoria`, `unidade` e `emoji` preenchidos; nenhum nome vazio, nenhuma categoria inválida.
