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
- **Baú Compartilhado (v0.13, `app/js/bau-ui.js`)**: ids `btn-bau`, `bau-popup`, `bau-espera`, `bau-negado`, `bau-pedir`, `bau-mais`, `bau-retirar`, `bau-ultima`, `bau-fechar`, `cartao-bau-mestre`, `bau-pedidos`, `bau-fechar-todos`, `bau-mestre-grade`, `bau-remover`, `bau-tipo`, `bau-catalogo`, `bau-municao`, `bau-quantidade`, `bau-infinito`, `bau-adicionar`, `cartao-backup-mesa`, `btn-exportar-mesa`, `btn-importar-mesa`, `backup-arquivo`, `backup-msg`; botões com `data-acao` (permitir/negar/revogar/nova-guia). O popup usa `.exame-fundo` (z-index 50); os blocos reaproveitam `.bloco` do Inventário (`.bloco-infinito` e `.selecionado` são só visuais).
- **Troca entre Jogadores (v0.14, `app/js/troca-ui.js`)**: ids `btn-troca` (acima de `btn-bau`), `aviso-troca`, `aviso-troca-abrir`, `troca-popup`, `troca-candidatos`, `troca-espera`, `troca-convite`, `troca-aceitar`, `troca-recusar`, `troca-minha`, `troca-dele`, `troca-mais`, `troca-menu`, `troca-estado`, `troca-confirmar`, `troca-desfazer`, `troca-cancelar`, `troca-concluida`, `troca-fim`, `troca-ok`, `troca-sem-espaco*`. O popup reaproveita `.exame-fundo`, `.bloco` e `.bau-linha`.
- **Mapas e Abrir em nova guia (v0.13, `app/js/painel-mestre-conteudo.js`)**: ids `mapa-*`, `mapas-mestre`, atributos `data-secao`/`data-aba`. A nova guia monta o próprio estilo dentro de `abrirNovaGuia` (JavaScript); o visual dela não vem dos CSS do app.
- **Painel do Mestre (v0.15, `app/js/painel-layout.js`, `painel-mestre.js`)**: classes/ids `secao-painel` (`<details data-painel>`), `secao-corpo`, `secao-selo`, `sub-cartao`, `painel-barra-inferior` (+ `barra-painel`, `atalho`), `barra-personagens-mestre`, `personagens-fila`, `personagem-chip`, `personagem-resumo`, `modo-painel*`, `combate-form`, `combate-coluna`, `combate-criatura-catalogo`, `combate-personagem-catalogo`, `combate-iniciativa`, `combate-acoes`, `combate-ordenar`, `combate-avancar`, `condicao-linha`, `passo-duracao`, `encontro-sortear`, `campo-celula`, `botoes-form`. Pode estilizar; não renomear. `.barra-personagens` precisa de `position: sticky` e `.barra-painel` de `position: fixed` (herdado de `.barra-inferior`). O destaque do turno (`.turno-atual`) **não** pode usar `--acento-escuro` (no tema Dossiê é cor de texto).
- **Reanimação, Morte e efeitos do Mestre (v0.16, `app/js/reanimacao-ui.js`)**: ids `aviso-efeitos` (aviso padrão no topo da Ficha: efeitos do Mestre e Morte registrada), `secao-reanimacao` (só existe com 0 PV), `rea-ajuda`, `rea-registro`, `rea-sucesso`, `rea-falha`, `btn-registrar-morte`, `secao-reverter-morte`, `btn-reverter-morte`, `btn-reverter-morte-mestre` (Painel do Mestre); classes `rea-slots` (5 campos lado a lado, `grid` de 5 colunas), `rea-slot` (`.vez`, `.sucesso`, `.falha`), `rea-botoes` (2 colunas), `chip-morte`. Pode estilizar; não renomear.
- **Limpeza da Mesa (v0.17, `app/js/bau-ui.js`)**: ids `cartao-limpeza-mesa`, `limpeza-procurar`, `limpeza-orfaos`, `limpeza-historico`, `limpeza-trocas`; classe `limpeza-linha`; seção `data-painel="limpeza"` (`painel-layout.js`). Pode estilizar; não renomear.
- `app/index.html`: ordem dos `<script>` (dependências em ordem), ids dos formulários e cartões.
- `app/sw.js`: se criar/renomear arquivo (CSS novo, ícone novo), adicione na lista `ARQUIVOS` e **aumente `VERSAO`**, senão o celular continua com a versão antiga.
- Não adicione bibliotecas, fontes externas, CDN, `npm` nem imagens por URL (o app funciona sem internet).
- Não use `innerHTML` (a tela é montada por `h()`); não mude textos que os testes procuram (rótulos dos botões: Manual, Auto, Parcial, Completo, Atacar, Recarregar, Aprovar, Recusar…).

## Como conferir
1. `npm test` (só Node) deve terminar com "TUDO OK".
2. Abra o app no celular e no PC: Laboratório, Mesa, Ficha (rascunho e Ativa), Inventário com balão, Painel do Mestre.
3. Confira o entalhe: a barra superior não pode cobrir PV/SA/BI no celular com câmera embutida.
4. Entregue as mudanças em um branch próprio, listando os arquivos tocados; quem faz o merge confere contra este guia.
