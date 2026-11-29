# Guia para ajustes visuais (ChatGPT / beta)

Objetivo: mudar **só a aparência** (temas, cores, ícones, espaçamentos, tipografia) sem quebrar o funcionamento.
Regra de ouro: se tiver dúvida, **não mexa em `.js`, em `servidor/` nem em `testes/`**.

## Pode mexer (seguro)
- `app/css/tema-dossie.css` — tokens de cor/tipografia (`:root { --acento, --acento-fundo, --painel, --borda ... }`) e sobrescritas de aparência. É o arquivo certo para um tema novo (crie `tema-xxx.css` e carregue **depois** de `estilo.css` em `app/index.html`).
- `app/css/estilo.css` — apenas valores visuais (cores, fontes, raios, sombras, margens, paddings).
- `app/icons/*.png` e `ferramentas/gerar-icones.js` — ícones do app (mantenha os mesmos nomes e tamanhos: 192 e 512).
- `app/manifest.webmanifest` — só `theme_color`/`background_color`/nome curto.

## Não mexer (quebra o app)
- **Nomes de `id` e `class` usados pelo JavaScript.** Os scripts criam a tela com `h('div', { class: '...', id: '...' })` e procuram elementos por `id`. Não renomeie nem remova: `secao-*`, `atalho-*`, `ficha-barra-superior`, `ficha-barra-inferior`, `ficha-pv/sa/bi`, `resumo-ficha`, `avisos-ficha`, `modo-manual`, `modo-auto`, `descanso-parcial/completo`, `btn-*`, `campo-*`, `fi-*`, `item-*`, `cond-*`, `origem-*`, `avulso-*`, `grade-espacos`, `bloco*`, `balao*`, `exame*`, `recolher`, `lixeira`. Pode **estilizar** (CSS) qualquer um deles.
- Propriedades que o layout exige:
  - `.barra-superior` e `.barra-inferior`: `position: fixed` e `z-index: 40` (balões = 30, janelas `.exame-fundo` = 50). A barra superior usa `env(safe-area-inset-top)` para o entalhe da câmera: **mantenha** o `padding-top` com `env(...)` e o `padding-top` do `.editor-ficha`.
  - `.balao { position: absolute }` (é posicionado por JavaScript em `posicionarBalao`).
  - `.secao { scroll-margin-top }` (os atalhos rolam até a seção).
  - `details.recolher` / `summary`: são o recolher/expandir das seções.
  - `[hidden] { display: none }` — não use `display` que anule o atributo `hidden`.
  - atributo `inert`: a Ficha Ativa trava campos com ele (não o remova).
- `app/index.html`: ordem dos `<script>` (dependências em ordem), ids dos formulários e cartões.
- `app/sw.js`: se criar/renomear arquivo (CSS novo, ícone novo), adicione na lista `ARQUIVOS` e **aumente `VERSAO`**, senão o celular continua com a versão antiga.
- Não adicione bibliotecas, fontes externas, CDN, `npm` nem imagens por URL (o app funciona sem internet).
- Não use `innerHTML` (a tela é montada por `h()`); não mude textos que os testes procuram (rótulos dos botões: Manual, Auto, Parcial, Completo, Atacar, Recarregar, Aprovar, Recusar…).

## Como conferir
1. `npm test` (só Node) deve terminar com "TUDO OK".
2. Abra o app no celular e no PC: Laboratório, Mesa, Ficha (rascunho e Ativa), Inventário com balão, Painel do Mestre.
3. Confira o entalhe: a barra superior não pode cobrir PV/SA/BI no celular com câmera embutida.
4. Entregue as mudanças em um branch próprio, listando os arquivos tocados; quem faz o merge confere contra este guia.
