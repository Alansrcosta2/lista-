# Lista + – Lista de Compras Inteligente

Versão **1.0.0** (ver `package.json`).

## 🌟 Visão geral
PWA completo para planejar, comprar e controlar gastos no mercado. A lista funciona offline, instalável como app no celular. Sincronização em tempo real entre celulares (Android + iPhone) via código de 8 caracteres.

> ⚠️ A lista em si funciona offline depois da primeira visita, mas sincronização, mapas e fontes precisam de internet — por isso o app não é "100% offline".

## 📦 Tecnologias
- **HTML5 / CSS3 / JavaScript** – estrutura, estilos, lógica
- **localStorage** – dados ficam no dispositivo
- **Supabase** (plano grátis) – sincronização em tempo real entre celulares
- **Capacitor** – build Android (opcional)
- **Vite** – servidor de desenvolvimento e build (`npm run dev`, `npm run build`, `npm run preview`)

## 🛠️ Recursos
- Lista de compras com autocomplete (**726 produtos**) e unidade do catálogo
- Modo Mercado: registrar preço, qtd real, kg, marcar comprado, total em tempo real
- Pendências de peso (itens por kg não pesados)
- Histórico de preços ("quanto paguei da última vez") — consulte pelo botão 📈 no modo mercado
- Relatórios por categoria + gráfico + exportar CSV
- ⏰ Hora de recomprar: lembra os produtos que você compra sempre quando chega a hora (intervalo médio entre compras, a partir do histórico) — aparece na tela inicial com 1 toque para adicionar; some quando o item entra na lista, é comprado ou é dispensado (✕), e só volta no próximo ciclo. Lembrete só no seu celular, não sincroniza
- Rollover: itens não comprados voltam na próxima compra
- Conferência antes de sair (avisa o que faltou)
- Orçamento com teto de gasto + alerta
- Sincronização em tempo real (código de 8 caracteres) — sincroniza a lista ativa; comprados, histórico de preços e despensa ficam locais
- Lembrete de backup a cada 7 dias (download manual) — backup completo: lista, comprados, preços, despensa, listas salvas, orçamento e mais — + exportar/importar
- Despensa (estoque de casa, com aviso quando está acabando e controle de validade: registra a data, ordena pelo vencimento e avisa o que vence em até 7 dias ou já venceu — só no seu celular, não sincroniza)
- Lojas próximas / Mapas (supermercados próximos, abre o Google Maps)
- Fotos de produto (tirar foto no botão ✏️ de editar)
- Modo rápido (vários itens de uma vez, um por linha)
- Repetir última compra
- Itens esquecidos (itens da última compra que não estão na lista atual)
- Salvar / Abrir listas
- Tema claro/escuro, PWA offline, instalável

## ▶️ Como rodar localmente
```bash
npm install
npm run dev      # servidor de desenvolvimento
# ou
npm run preview  # serve o build de produção
```
> Não abra `index.html` direto no navegador (`file://`): os scripts são módulos ES (`type="module"`) e são bloqueados por CORS nesse modo — o app nem inicia. Use sempre um servidor local.

## 📲 Instalação como app (PWA)
- **Android:** toque no botão 📲 no cabeçalho — se o navegador oferecer a instalação, instala direto; se não, o botão mostra as instruções manuais (menu ⋮ → "Instalar app").
- **iPhone:** toque no botão 📲 para ver as instruções (Safari → **Compartilhar → Adicionar à Tela de Início**).

## 📤 Sincronização (casal)
O botão é o **"🔗 Conectar casal"**, no formulário de planejamento (não fica no menu ⋯).

1. Um dos celulares: "🔗 Conectar casal" → "Gerar código" → anotar os 8 caracteres (ou enviar por WhatsApp)
2. **Os dois** digitam o mesmo código
3. **Os dois** clicam em "Conectar"
4. A partir daí, a lista ativa sincroniza em tempo real. Comprados, histórico de preços e despensa **não** sincronizam — ficam só no celular onde foram registrados.

Dados ficam no Supabase — a privacidade depende das regras de acesso (RLS) configuradas no projeto. Sem RLS confirmado no painel do Supabase, não dá para afirmar que os dados são privados.

> Alternativa sem internet: Menu ⋯ → Exportar Dados, enviar o arquivo pelo WhatsApp e importar no outro celular (modo "Merge" junta as listas sem apagar nada).

## 🤖 Build Android (opcional)
Não há pasta `android/` no repo. Para gerar o projeto nativo:

```bash
npm run build
npx cap add android
npx cap sync
npx cap open android   # abre no Android Studio para compilar/instalar
```

O `capacitor.config.json` aponta `webDir: "dist"` (o build do Vite).

## 📄 Licença
MIT – livre para uso, modificação e distribuição.

---
*Feito por **Alan Costa***
