# 🧪 Guia de Testes - Lista+ v1.0.0

Versão do app: **1.0.0** (ver `package.json`).

## ⚡ Teste Rápido (5 minutos)

### 1. Abrir o App
- Suba um servidor local na pasta do projeto:
  ```bash
  npm run dev      # ou: npm run preview
  ```
  e abra o endereço mostrado no terminal (ex.: `http://localhost:5173`)
- ✅ Deve carregar sem erros no console (F12)
- ✅ Na tela inicial, os botões ficam 2 por linha (Comprados + Despensa, Salvar Lista + Abrir Lista) e o Apagar Lista ocupa a linha toda (sem canto vazio) — vale no celular, não só no PC
- ✅ Ao abrir o app, a splash aparece e fica no mínimo 1,5s (não passa voando): como o fundo e o ícone são os mesmos da splash do sistema, a abertura parece uma splash só que continua com o nome e a barrinha; no recarregamento ela aparece também; não há mais recarregamento automático na troca de versão — a versão nova avisa pelo banner e entra na próxima abertura ou ao tocar Atualizar/🔄
- ✅ Com o app instalado, o botão mostra 🔄 e vira botão de atualizar: tocar verifica e aplica a versão nova; no navegador, ele mostra 📲 e instala o app
- ✅ Não aparece o banner de atualização quando já está na versão mais recente
- ✅ Depois de uma nova versão publicada, aparece o banner "✨ Nova versão disponível" no topo; tocar Atualizar recarrega o app com a versão nova
- ✅ Reabrir o app depois de uma atualização também atualiza sozinho (sem desinstalar)

> Não abra `index.html` direto no navegador (`file://`): os scripts são módulos ES (`type="module"`) e são bloqueados por CORS nesse modo — o app nem inicia.

### 2. Adicionar item com autocomplete
1. Digite "arroz" no campo "Nome do Produto"
2. ✅ Devem aparecer sugestões do catálogo (726 produtos)
3. Clique numa sugestão
4. Clique "Adicionar Produto"
5. ✅ O item deve aparecer na lista

### 3. Total oculto no planejamento
- [ ] Estar no modo planejamento
- [ ] ✅ **NÃO** deve mostrar "Total da compra"
- [ ] Clicar "Ir para Mercado"
- [ ] ✅ Agora deve mostrar o total

### 4. Marcar item como comprado
1. No Modo Mercado, toque num item da lista (nome + qtd preenchem o formulário)
2. Digite o preço e a quantidade
3. ✅ O total já deve mostrar o valor ao vivo, antes de confirmar (ex.: "Total: R$ 51,80 (inclui R$ 51,80 deste item)")
4. Clique "Marcar como Comprado"
5. ✅ O item deve sair da lista de planejamento e ir para a seção "Itens comprados" (é intencional: comprado some da lista para não comprar de novo por engano)
6. ✅ O total da compra deve continuar somando o item
7. Saia do mercado ("Voltar para Planejamento") e volte ("Ir para Mercado")
8. ✅ O total deve continuar o mesmo no mesmo dia (a sessão só recomeça no dia seguinte ou ao apagar a lista)

### 5. Toast de erro
1. Clique "Adicionar Produto" sem digitar nenhum nome
2. ✅ Deve mostrar um toast vermelho com erro

> O toast de **erro** funciona. Os toasts de **sucesso** (ao adicionar item ou exportar dados) estão silenciados de propósito no código — não espere toast verde nesses casos.

### 6. Tema claro/escuro
1. Clique no botão de tema (🌙/☀️) no cabeçalho
2. ✅ O tema deve alternar e o ícone trocar
3. Recarregue a página
4. ✅ O tema escolhido deve ser mantido

---

## 🔍 Teste Completo (15 minutos)

### Fluxos principais (21)

#### 1. Pendências de peso
- [ ] Adicionar produto "Banana" com unidade "kg"
- [ ] Ir para mercado, selecionar o item e marcar comprado
- [ ] **NÃO** informar peso (ou clicar "Finalizar peso depois")
- [ ] ✅ O item deve ficar como pendência de peso (total 0, com aviso)
- [ ] Clicar no filtro "Pendências"
- [ ] ✅ Só os itens com peso pendente devem aparecer
- [ ] Tocar no item, preencher o peso e confirmar
- [ ] ✅ A pendência deve ser resolvida e o total atualizado

#### 2. Total oculto no planejamento
- [ ] Estar no modo planejamento
- [ ] ✅ **NÃO** deve mostrar "Total da compra"
- [ ] Ir para mercado
- [ ] ✅ Agora deve mostrar o total

#### 3. Exportar dados
- [ ] Menu ⋯ → Exportar Dados
- [ ] ✅ Deve baixar um arquivo JSON (ou abrir o compartilhamento no celular)
- [ ] O arquivo deve conter lista, comprados, preços e base local
- [ ] ⚠️ Não espere toast verde "✅ Dados exportados": o download acontece em silêncio (o toast de sucesso está comentado no código)

#### 4. Sistema de feedback
- [ ] Tentar adicionar item sem nome
- [ ] ✅ Deve mostrar toast vermelho com erro
- [ ] Adicionar item válido
- [ ] ✅ O item entra na lista (sem toast verde — os toasts de sucesso estão silenciados de propósito)

#### 5. Comprados filtrados
- [ ] Adicionar produto no planejamento
- [ ] Ir para mercado, marcar como comprado
- [ ] Voltar para planejamento
- [ ] ✅ Produto **NÃO** deve aparecer na lista de planejamento

#### 6. Toggle da seção de comprados
- [ ] Marcar ao menos um item como comprado
- [ ] Clicar no botão "Itens comprados ▼" (abaixo da tabela)
- [ ] ✅ A tabela de comprados deve aparecer; clicar de novo deve recolhê-la
- [ ] ⚠️ Não existe botão "▼ Ocultar" para a tabela principal — o único toggle é o da seção de comprados

#### 7. Abrir listas salvas
- [ ] Salvar a lista atual com o botão "💾 Salvar Lista" (na barra abaixo do formulário) e dar um nome
- [ ] Clicar em "📂 Abrir Lista"
- [ ] ✅ Deve abrir o modal de listas salvas com a lista que você salvou
- [ ] Clicar nela para carregar
- [ ] ✅ A lista deve ser carregada

> O botão "Abrir Comprados Salvos" existe no código, mas está numa barra oculta — use sempre "📂 Abrir Lista".

#### 8. Modo Mercado completo
- [ ] Ir para Mercado
- [ ] Selecionar um item por kg, digitar preço e peso
- [ ] ✅ O total deve ser preço × peso
- [ ] Usar os filtros "Todos" / "Por kg" / "Pendências"
- [ ] ✅ Cada filtro deve mostrar só os itens correspondentes
- [ ] No campo de preço, verificar a dica "Última: R$ X/kg" (último preço pago, quando houver histórico)

#### 9. Orçamento com teto + alerta
- [ ] No Modo Mercado, digitar um teto no campo "Orçamento (R$)"
- [ ] Adicionar itens até passar do teto
- [ ] ✅ Deve aparecer o alerta "Acima do orçamento" em vermelho no total
- [ ] Recarregar a página e ir ao mercado
- [ ] ✅ O teto deve ter sido mantido

#### 10. Relatórios + gráfico + CSV
- [ ] Menu ⋯ → Configurações → botão "📊 Abrir Relatórios"
- [ ] ✅ Deve mostrar os gastos por categoria (7/30/90 dias ou tudo)
- [ ] ✅ O gráfico de barras deve aparecer
- [ ] Exportar o CSV
- [ ] ✅ O arquivo deve conter os totais por categoria
- [ ] ⚠️ Os rótulos do gráfico são cortados em 8 caracteres ("Frios e Laticínios" vira "Frios e ") — comportamento conhecido, não é erro de teste

#### 11. Rollover + conferência antes de sair
- [ ] No mercado, marcar alguns itens como comprados e deixar outros sem comprar
- [ ] Clicar "Voltar para Planejamento"
- [ ] ✅ Deve aparecer a conferência listando o que faltou
- [ ] Clicar "Sair assim mesmo"
- [ ] ✅ Os comprados saem da lista; os não comprados voltam na próxima compra (rollover)

#### 12. Repetir última compra e Itens esquecidos
- [ ] Menu ⋯ → "🔁 Repetir última compra"
- [ ] ✅ Os itens da última compra devem voltar para a lista
- [ ] Menu ⋯ → "❓ Itens esquecidos"
- [ ] ✅ Devem aparecer os itens da última compra que não estão na lista atual
- [ ] Clicar "+ lista" num item esquecido
- [ ] ✅ O item deve entrar na lista atual

#### 13. Modo rápido
- [ ] Menu ⋯ → "⚡ Modo rápido"
- [ ] Digitar um item por linha (ex.: "Arroz 2", "Feijão 1 kg")
- [ ] Clicar "Adicionar todos"
- [ ] ✅ Todos os itens devem entrar na lista de uma vez
- [ ] ✅ Linhas vazias e itens já na lista devem ser ignorados

#### 14. Despensa
- [ ] Clicar no botão "📦 Despensa"
- [ ] Adicionar um item com quantidade
- [ ] ✅ O item deve aparecer no estoque de casa
- [ ] Usar os botões − / + para ajustar a quantidade
- [ ] ✅ A quantidade deve mudar e o aviso de "acabando" aparece quando o estoque fica baixo
- [ ] Adicionar um item informando a validade (campo de data)
- [ ] ✅ A validade deve aparecer no item e os itens devem ficar ordenados pela validade mais próxima (ver item 20)
- [ ] Digitar "arr" no campo do item
- [ ] ✅ Deve aparecer a sugestão "🍚 Arroz"; tocar nela preenche o nome e aplica a unidade do catálogo (pacote)
- [ ] ✅ O campo do item ocupa a largura toda; Qtd, Mín. e "+ Adicionar" ficam numa linha só; a validade fica numa linha própria com rótulo
- [ ] ✅ Os botões − / + têm 48px de altura e 52px de largura (fáceis de tocar); os demais botões da linha têm 48px de altura
- [ ] ✅ O modal explica como usar: cadastrar com Qtd e Mín., ajustar com + e −, no mínimo aparece ⚠️ baixo e Comprar joga o item pra lista
- [ ] ✅ O modal tem uma caixa "❓ Como usar" com 4 passos (cadastrar, +/−, ⚠️ baixo + Comprar, validade/🗑️)
- [ ] ✅ Os campos têm rótulo visível: "Qtd em casa" e "Mínimo (avisa aqui)"

#### 15. Sincronização em tempo real (precisa de 2 celulares + internet)
- [ ] Num celular, clicar em "🔗 Conectar casal" (botão no formulário de planejamento, **não** no menu ⋯) → "Gerar código"
- [ ] **Os dois** digitam o mesmo código de 8 caracteres
- [ ] **Os dois** clicam em "Conectar"
- [ ] ✅ A lista ativa deve sincronizar em tempo real entre os dois
- [ ] ⚠️ Só a **lista ativa** sincroniza: itens comprados, histórico de preços e despensa ficam locais e **não** aparecem no outro celular

#### 16. Importar dados com prévia
- [ ] Exportar os dados (item 3) para ter um arquivo
- [ ] Menu ⋯ → Importar Dados e escolher o arquivo
- [ ] ✅ Deve aparecer a prévia com as contagens do que será importado
- [ ] Escolher o modo "Merge" e aplicar
- [ ] ✅ Os dados devem ser juntados sem apagar a lista atual
- [ ] ⚠️ No modo "replace", seções ausentes no arquivo são apagadas — confira a prévia antes de aplicar

#### 17. Fotos de produto
- [ ] Tocar no botão ✏️ (editar) de um item da lista
- [ ] Clicar em "📷 Tirar foto" e tirar/escolher uma foto
- [ ] ✅ A miniatura da foto deve aparecer no modal de edição
- [ ] Salvar e reabrir a edição
- [ ] ✅ A foto deve ter sido mantida

#### 18. Lojas próximas / Mapas (precisa de localização)
- [ ] Clicar no botão de mapas (📍) no cabeçalho
- [ ] Permitir a localização quando o navegador pedir
- [ ] ✅ Deve mostrar os supermercados próximos
- [ ] Clicar num deles
- [ ] ✅ Deve abrir o Google Maps externo com a rota

#### 19. Lembrete de recompra ("Hora de recomprar")
O lembrete usa o histórico de compras: só aparece para produto comprado pelo menos 2 vezes nos últimos 90 dias, quando o intervalo médio entre as compras já passou ou falta 1 dia. Para testar sem esperar semanas, semeie o histórico no console (F12) — exporte seus dados antes (item 3) para não perder o histórico real:
```javascript
// Arroz comprado há 16 e há 8 dias: intervalo médio de 8 dias, última compra há 8 dias → na hora de recomprar
const agora = Date.now(), dia = 86400000;
localStorage.setItem('boughtItems_v3', JSON.stringify([
  { nome: 'Arroz', date: new Date(agora - 16*dia).toISOString(), preco: 20, qtd: 1, unidade: 'un' },
  { nome: 'Arroz', date: new Date(agora - 8*dia).toISOString(), preco: 21, qtd: 1, unidade: 'un' }
]));
```
- [ ] Recarregar a página
- [ ] ✅ Deve aparecer a seção "⏰ Hora de recomprar" na tela inicial com o Arroz: "última compra há 8 dias · a cada ~8 dias"
- [ ] Clicar "+ lista" no Arroz
- [ ] ✅ O Arroz entra na lista e some da seção de lembretes
- [ ] Apagar o Arroz da lista (sem comprar)
- [ ] ✅ O lembrete **NÃO** volta — só reaparece depois da próxima compra do Arroz
- [ ] Semear o histórico de novo e clicar no ✕ ("Não agora")
- [ ] ✅ O lembrete some e não volta até a próxima compra
- [ ] ⚠️ Produto comprado só 1 vez, ou com intervalo menor que 3 dias, nunca aparece no lembrete
- [ ] ⚠️ O lembrete é só no seu celular: não sincroniza para o outro celular (só a lista ativa sincroniza — ver item 15)

#### 20. Validade da despensa
A validade é opcional: item sem data continua funcionando como antes. Para testar sem esperar dias, semeie a despensa no console (F12) — exporte seus dados antes (item 3) para não perder a despensa real:
```javascript
const agora = Date.now(), dia = 86400000;
const iso = (d) => new Date(agora + d*dia).toISOString().slice(0, 10);
localStorage.setItem('despensa_v1', JSON.stringify([
  { nome: 'Leite', qtd: 1, unidade: 'un', min: 1, validade: iso(-2) },
  { nome: 'Iogurte', qtd: 2, unidade: 'un', min: 1, validade: iso(3) },
  { nome: 'Arroz', qtd: 5, unidade: 'un', min: 1, validade: iso(30) },
  { nome: 'Feijão', qtd: 2, unidade: 'un', min: 1, validade: null }
]));
```
- [ ] Recarregar a página e abrir a "📦 Despensa"
- [ ] ✅ Deve aparecer o selo "⏰ Vencendo: 1 vencido · 1 vence em até 7 dias" no topo
- [ ] ✅ Ordem: Leite, Iogurte, Arroz, Feijão (validade mais próxima primeiro; sem validade por último)
- [ ] ✅ Leite em vermelho: "⛔ vencido há 2 dias" · Iogurte em laranja: "⏰ vence em 3 dias" · Arroz discreto: "validade dd/mm/aaaa" · Feijão sem texto de validade
- [ ] Tocar no 📅 do Arroz — deve abrir um editor com campo de data na própria linha (sem janela de pergunta)
- [ ] Escolher uma data daqui a 2 dias e tocar "Salvar"
- [ ] ✅ O Arroz sobe para o topo do selo de vencendo
- [ ] Tocar no 📅 do Leite e tocar "Limpar"
- [ ] ✅ A validade do Leite some e ele desce para o fim da lista
- [ ] Tocar 1 vez no 🗑️ do Feijão
- [ ] ✅ O botão vira "Confirmar?" e o Feijão continua lá; tocar de novo exclui
- [ ] Adicionar um item novo informando a validade no campo de data
- [ ] ✅ O item entra já com a validade registrada
- [ ] Exportar os dados (item 3) e importar de volta (item 16)
- [ ] ✅ As validades devem ser mantidas
- [ ] ⚠️ A validade é só no seu celular: não sincroniza para o outro celular (só a lista ativa sincroniza — ver item 15)

#### 21. Histórico de preço do comprado + compra sem corromper
1. No Modo Mercado, compre o Arroz (ex.: R$ 25,90 × 2 = R$ 51,80)
2. Toque na linha do Arroz em "Itens comprados" (o formulário preenche com Arroz e R$ 25,90)
3. Toque em "📈 Ver histórico de preço"
4. ✅ O modal deve abrir mostrando "Arroz" e o preço R$ 25,90 (antes pedia para selecionar um item mesmo com ele selecionado)
5. Feche o modal, adicione o Feijão na lista e compre-o no mercado (R$ 9,00 × 1)
6. ✅ A compra do Feijão deve entrar com 1 clique, e o Arroz deve continuar em "Itens comprados" com R$ 51,80 (antes o 1º clique editava o Arroz por engano e o preço dele virava R$ 9,00)
7. Toque na linha do Feijão comprado, mude o preço para R$ 10,00 e toque "Marcar como Comprado"
8. ✅ O Feijão deve ser atualizado para R$ 20,00 (editar um comprado continua funcionando)

---

## 🐛 Checklist de Erros Comuns

### Console (F12)
- [ ] ✅ Sem erros vermelhos
- [ ] ✅ Scripts carregados: **só** `produtos.js` e `main.clean.js` (são os dois únicos scripts do app)

### LocalStorage
```javascript
// Verificar dados no console
localStorage.getItem('shoppingList_v3')
localStorage.getItem('boughtItems_v3')
localStorage.getItem('priceHistory_v3')
```
- [ ] ✅ Dados devem estar salvos corretamente
- [ ] Outras chaves do app: `despensa_v1`, `budget_v1`, `sync_code_v1`, `savedLists_v3`, `savedPurchases_v1`, `ultimaCompra_v1`, `lembretesDispensados_v1`

### Permissões
- [ ] ✅ Localização permitida (para mapas)
- [ ] Não há pedido de microfone nem de notificações: o app não tem entrada por voz nem notificações

### Offline
- [ ] Ativar modo avião (ou DevTools → Network → Offline)
- [ ] ✅ A lista continua funcionando: adicionar, editar e marcar comprados funcionam offline (tudo é localStorage)
- [ ] ⚠️ Não há indicador "📡 Modo Offline" nem toast "Sincronizando..." ao voltar online — o app não mostra status de rede
- [ ] ⚠️ Sincronização e mapas precisam de internet e ficam indisponíveis offline

---

## 📱 Teste Mobile

Se tiver Android/iOS:

1. **PWA Install**
   - O botão 📲 fica sempre visível no cabeçalho
   - **Android:** tocar nele — se o navegador oferecer, instala direto; se não, abre as instruções manuais ("menu ⋮ → Instalar app")
     - [ ] ✅ Deve adicionar à tela inicial ou mostrar as instruções
   - **iOS:** tocar no botão 📲 abre as instruções (Safari → Compartilhar → Adicionar à Tela de Início)
     - [ ] ✅ Deve mostrar as instruções; o atalho é criado pelo Safari

2. **Offline Mode**
   - [ ] Ativar modo avião
   - [ ] ✅ App deve continuar funcionando (lista local)

3. **Tabela em tela pequena**
   - [ ] Em 360 px, a tabela rola horizontalmente dentro da tela (não estoura a largura)
   - [ ] ⚠️ Não existe gesto de swipe para deletar — para excluir, use o botão 🗑️/lixeira do item

---

## 🎯 Resultado Esperado

**Tudo funcionando**: 27/27 ✅ (6 do teste rápido + 21 do teste completo)
**Alguns problemas**: Anote quais falharam
**Muitos erros**: Verifique console do navegador

> Os itens 15 (sincronização) e 18 (mapas) só podem ser testados com 2 celulares e com localização permitida, respectivamente. Se não der para testá-los agora, o resultado é "25/25 ✅ + 2 pendentes de teste".

---

## 📞 Se algo não funcionar

**Anote:**
1. Qual funcionalidade
2. O que aconteceu
3. Mensagem de erro (se houver)
4. Navegador e versão

**Comunique**: Me passe os erros que eu corrijo! 🔧

---

## ✅ Checklist Visual Rápido

```
[ ] App abre sem erro (via npm run dev / preview)
[ ] Autocomplete aparece ao digitar
[ ] Toast vermelho de erro aparece ao adicionar sem nome
[ ] Total aparece só no Modo Mercado
[ ] Seção "Itens comprados" abre e fecha
[ ] 💾 Dados salvam no localStorage
[ ] 📲 Botão de instalar aparece no cabeçalho (abre a instalação ou as instruções)
[ ] 📦 Despensa, ⚡ Modo rápido e 🔁 Repetir última compra estão no menu/tela
[ ] ⏰ Seção "Hora de recomprar" aparece quando um produto está na hora (ver item 19)
[ ] 📅 Despensa mostra a validade e o selo de vencendo (ver item 20)
```

**Tempo estimado**: 15-20 minutos para teste completo

Boa sorte! 🚀

---

## 🗑️ Itens removidos deste guia (não existem no app)

Estes testes estavam na versão anterior do guia e foram removidos porque os recursos não existem no código — quem os seguisse concluiria, errado, que o app estava quebrado:

- Entrada por voz (🎤), campo de notas (📝), indicador offline ("📡 Modo Offline" / "✅ Online"), notificações (🔔), atalhos de teclado (Ctrl+N/M/P, ESC), QR Code, swipe para deletar, estilos para notas
- "Buscar produto online" e "Ver minha lista" (o modal de busca foi removido da UI)
- Tooltips sobre botões (não há `data-tooltip` no app; só `title=` nativos)
- Botão "Editar pendências" (não existe; o fluxo real é filtro "Pendências" → tocar no item → preencher peso — ver item 1)
- Botão "▼ Ocultar" da tabela principal (não existe; só o toggle da seção de comprados — ver item 6)
- Botão "Abrir Comprados Salvos" no fim da página (existe, mas está numa barra oculta; use "📂 Abrir Lista" — ver item 7)
- Verificação de scripts que não existem (`lista-handlers.js`, `free-features.js`, `free-features-extra.js`, `offline-mode.js`) e de chaves antigas de localStorage (`boughtItems_v2`, `priceHistory_v1`)
