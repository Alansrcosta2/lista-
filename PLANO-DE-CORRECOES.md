# Plano de correções — Lista+

Auditoria completa em `AUDITORIA-LISTA-MAIS.md` (2026-12-07, HEAD `793c9f9`): **88 achados — 7 críticos, 24 altos, 37 médios, 20 baixos**. Relatório local completo em `~/workspace/lista-mais/auditoria-lista-mais.md`, com os 5 relatórios por frente em `~/workspace/lista-mais/auditoria-frentes/`.

Regras que não podem quebrar: nunca apagar dados do usuário sem confirmação e sem snapshot; o app continua 100% funcional offline com os dados locais; nada de custo (só ferramentas grátis); não inventar dados.

## Fase 0 — Decisões (só o Alan resolve)

- [ ] **D1 — Capacitor 8: migrar agora ou só o patch 7.6.9?** O patch `7.6.9` fecha a CVE (C1) sem trocar de major, mas o suporte do v7 acaba em 08/12/2026 (C2) e a API 35 não entra na Play (A1). Migrar para o 8 exige Node 22+, JDK 21, Android Studio Otter e a pasta `android/` (A2). Recomendado: migrar para o 8 (e avaliar o 9 em 2027). Junto: destino da pasta `android/` — commitar no repo (recomendado, um só dev com build manual) ou manter fora com ritual reproduzível.
- [ ] **D2 — RLS no Supabase: confirmar no painel.** Não dá para verificar pelo código. Se o RLS estiver desligado, ativar com policies restritas; corrigir o texto "privado" até a confirmação. A médio prazo, trocar o código de 6 dígitos por segredo de alta entropia ou autenticar via Edge Function.
- [ ] **D3 — Supabase pausado: aceitar a reativação manual?** O plano grátis pausa após 7 dias sem uso; a reativação é manual no painel. O app é 100% funcional offline e os dados locais sobrevivem — o custo é só a divergência silenciosa entre celulares até reativar e recarregar.
- [ ] **D4 — Analytics (`visitas`): manter com consentimento ou remover?** Hoje envia user agent completo sem aviso. Opções: pedir opt-in, ou remover o `registrarVisita()` inteiro (o insert de visitas também é o que mantém o projeto Supabase "acordado" — ver A7).
- [ ] **D5 — Publicação na Play: vale a pena?** Hoje só existe APK debug, sem keystore, sem `versionCode`, sem build de release. Se for publicar: gerar keystore (guardar fora do repo, com backup!), configurar `signingConfigs`, versionar `versionCode`/`versionName`, gerar AAB. Se a distribuição continuar sendo APK direto, não é urgente.
- [ ] **D6 — Unidade inteligente: ligar ou remover?** O código existe (SmartUnitAI, SMART_RULES, histórico, perfil) mas nunca é chamado (C6). Ligar exige: aplicar a sugestão no select/hint, persistir a base aprendida (M19), alimentar o histórico (M20), corrigir a recência invertida, unificar unidades (A16). Remover exige: apagar o código morto e as promessas do README.
- [ ] **D7 — Toasts de sucesso: ligar ou manter silenciados?** O comentário "UI Functions (Silenciadas a pedido do usuário)" (`main.clean.js:2176`) sugere que foi desligado de propósito. Se for para manter silenciado, o guia é que precisa ser corrigido (A24).
- [ ] **D8 — Escopo do sync: só a lista, ou também comprados/preços/despensa?** Hoje só a lista sincroniza (M3). Sincronizar `boughtItems` e `priceHistory` junto é o passo mínimo para os dois celulares concordarem nos relatórios e no "quanto paguei da última vez".

## Fase 1 — Críticos (ordem de correção)

- [ ] **C1+C2** — patch Capacitor 7.6.9 agora (travar no lock via `npm update` no PC); planejar migração para o 8 (D1).
- [ ] **C4** — confirmar/ativar RLS no painel do Supabase; corrigir o "privado" (D2).
- [ ] **C3** — confirmação antes de adotar lista remota + entropia maior do código + snapshot de segurança.
- [ ] **C5** — precachear JS/CSS no SW + splash com fallback + `response.ok` no ramo HTML (M13) + bypass do SW para a API (M2).
- [ ] **C6** — ligar a unidade inteligente (D6) ou remover o código morto e as promessas.
- [ ] **C7** — corrigir o passo 1 do TESTING-GUIDE (servidor local em vez de `file://`).

## Fase 2 — Altos

- [ ] **A1** — migrar para o Capacitor 8 (targetSdk 36) — D1.
- [ ] **A2** — decidir o destino da pasta `android/` (D1).
- [ ] **A3** — corrigir `install-android.ps1` (pacote `com.lista.mercado`, `cap add` se faltar, `npm ci`, `adb -s`).
- [ ] **A4** — tirar `.npm-cache` do repo (PC: `git rm -r --cached .npm-cache` + `.gitignore`).
- [ ] **A5** — merge por item no sync (ou ao menos comparação de `updated_at` + aviso).
- [ ] **A6+A7** — fila/retry offline, não cachear falha do SDK, status visível de sync/pausa.
- [ ] **A8+A9** — quarentena de JSON corrompido + `try/catch` no `salvar()` + poda de `boughtItems`.
- [ ] **A10+A11** — backup completo (20 chaves) + "recusar ≠ feito" + nome com data+hora.
- [ ] **A12** — recolocar o botão e o modal de histórico de preços (o JS já existe).
- [ ] **A13** — contraste dos cartões no tema claro.
- [ ] **A14** — Esc fecha modais; backdrop em Editar e Importar.
- [ ] **A15** — `start_url`/`scope`/`id` relativos no manifest.
- [ ] **A16+A20** — unificar unidades do catálogo + remover as 8 duplicatas + corrigir o README (707 → 726).
- [ ] **A17+A18+M18+M25** — `parseValor` único (BR com milhar) em todos os pontos de parse + preencher edição em formato ponto + arredondar centavos.
- [ ] **A19** — CSV para Excel BR (`;`, decimal `,`, BOM, escape completo).
- [ ] **A21+A22** — reescrever o TESTING-GUIDE para o app real (voz, notas, offline, notificações, atalhos, busca online não existem).
- [ ] **A23** — corrigir "100% offline" no README.
- [ ] **A24** — toasts de sucesso: ligar (ou corrigir o guia) — D7.

## Fase 3 — Médios e baixos

- [ ] **M1+M4+M15+M16+B4+B5** — import: validação de schema, modo por botões, confirmação em `replace`, snapshot antes de apagar, packSize válido, confirmação ao sobrescrever lista salva.
- [ ] **M2** — bypass do SW para `*.supabase.co` e `cdn.jsdelivr.net` (junto com C5).
- [ ] **M3+M5+M6+B1** — sync: escopo declarado (D8), consentimento do analytics (D4), SDK pinado com SRI, botão Desconectar.
- [ ] **M7+M8+M9+M11+M12+M17** — UI: checagem de duplicata ao adicionar, cores distintas nos botões, zoom liberado, preço 0 barrado/confirmado, dica de instalação iOS, tabela e alvos de toque em 360px.
- [ ] **M10** — conferência ao sair também por `beforeunload` e botão voltar do Capacitor.
- [ ] **M13** — `response.ok` no ramo HTML do SW (junto com C5).
- [ ] **M14** — despensa: campo de mínimo + baixa proporcional à quantidade/peso.
- [ ] **M19+M20+M21+M22+M23+M24** — unidade inteligente e histórico: persistir base aprendida, alimentar `smartHistory`, corrigir recência, intervalo mínimo de recompra, id estável por produto, rótulo no último preço, unificar categorias.
- [ ] **M26+M27+M28** — build: Vite 6/7 quando mexer no build; keystore/release (D5); `@capacitor/assets` para ícone/splash.
- [ ] **M29** — precache do SW gerado no build (ou plugin reescrevendo o SW com os hashes).
- [ ] **M30–M37** — docs: versão única, chaves `_v3`, 2 scripts reais, fluxos reais no guia ("Editar pendências", "Abrir Comprados Salvos", toggle da tabela, instalação mobile), unificar instruções de sync.
- [ ] **B2+B3+B6+B7+B8+B9+B10+B11+B12+B13+B14+B15+B16+B17+B18+B19+B20+B21+B22** — baixos: e-mail no HTML, pendências antigas, flash branco do manifest, onboarding por baixo da splash, rótulos do gráfico, `position: relative` explícito, código morto, `itensDaSessao` sem data, `prompt()` nativos, fonte Inter, ramos feira/açougue, rótulo pack/unidade, centavos, `formatBoughtForShare`, `engines`, `.gitignore`, `bundledWebRuntime`, favicons, disciplina `npm ci`.

## Passos no PC do Alan (não dá para fazer pelo GitHub)

1. `git rm -r --cached .npm-cache` (A4) — depois `git commit` + `git push`.
2. `npm update @capacitor/core @capacitor/cli @capacitor/android` para travar o 7.6.9 no lock (C1) — depois `git commit` + `git push`.
3. Confirmar o RLS no painel do Supabase (C4/D2) e reativar o projeto se estiver pausado (A7/D3).
4. Para gerar o APK: `git pull`, `npm ci`, `npx cap add android` (se não existir a pasta), `npx cap sync android`, abrir no Android Studio e gerar o APK; testar no celular.

## Definição de pronto

- [ ] Todos os 7 críticos resolvidos ou com decisão registrada (D1–D8).
- [ ] Nenhum recurso que funcionava quebrou (fluxo principal testado no celular: criar lista → mercado → preço → total → salvar → reabrir).
- [ ] `TESTING-GUIDE.md` reescrito para o app real e passando.
- [ ] README sem promessas falsas (offline, 707, backup automático, unidade inteligente).
- [ ] APK gerado no PC e testado no celular.
