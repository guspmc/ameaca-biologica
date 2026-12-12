# Guia para o ChatGPT · identidade visual e temas (beta)

> **Atualização (v0.20, dezembro/2026):** o beta visual foi entregue com uma arquitetura **por área** (não um tema único). O que vale hoje: `<html data-area="lab|mestre|jogador" data-tema="<id>" [data-tema-global="amoled"]>`; temas em `app/css/tema-identidades.css` e `app/css/tema-mestre.css`; seletor em `app/js/temas.js`; preferências `ab-tema-lab`, `ab-tema-mestre`, `ab-tema-jogador` e `ab-tema-global` (AMOLED). Leia também `docs/IDENTIDADE-VISUAL-MESTRE.md` e `docs/PAINEL-MESTRE-NAVEGACAO.md` e o `RELATORIO-VISUAL.md`. As seções 4, 5.3, 5.4, 7, 8 e o Anexo A abaixo continuam valendo (tokens, contraste, `id`/`class` que o JavaScript usa); as seções 5.1, 5.5 e 5.6 descrevem o desenho original e estão **superadas** pela arquitetura por área.


Este documento é o **contrato** da última rodada antes do beta. Leia inteiro antes de mexer em qualquer arquivo. Quem recebe o trabalho (o Claude, que mantém o código) vai conferir cada item abaixo antes do merge.

## 1. O que se espera

1. **Refinar a identidade visual "Dossiê"** na **Ficha de Personagem** e no **Painel do Mestre** (e, por coerência, no login, no Laboratório e nas Mesas). O Dossiê continua sendo o **tema padrão**.
2. **Criar a escolha de temas**: o usuário escolhe, no próprio aparelho, entre o Dossiê e novos temas; a escolha vale para o app inteiro (Ficha, Painel, Laboratório) e é lembrada.
3. **Preparar o CSS para temas**: toda cor que ainda está fixa no CSS passa a vir de um token (variável CSS). Sem isso nenhum tema funciona direito.

Fora do escopo: regras do jogo, servidor, dados, textos de regra, comportamento dos botões. Mudou o jeito de **parecer**, não o de **funcionar**.

## 2. Sobre o app (para você entender o que está desenhando)

- PWA para um RPG de horror/sobrevivência inspirado em Resident Evil: **Ameaça Biológica**. Clima de **dossiê/arquivo secreto da Umbrella**: papel escuro, carimbos vermelhos, fonte de máquina de escrever.
- **Quem usa:** o Mestre, em geral num **PC** (tela larga), e os Jogadores, em **celulares** (≈390 px de largura) durante a sessão, muitas vezes no escuro ou em luz fraca.
- **Funciona sem internet e sem bibliotecas.** Por isso: **nada de fontes externas, CDN, ícones por URL ou imagens remotas**. Fonte = a do sistema (`system-ui` e a mono do sistema, em `--mono`).
- Dois jeitos de ler a tela: leitura rápida no meio do jogo (números grandes e claros: PV, SA, BI, Defesa) e consulta (textos de regras, listas de itens, fichas de Criaturas).
- O app tem **modo Manual/Auto** (mostra ou esconde botões de rolagem): os dois modos precisam ficar bonitos.

## 3. Como rodar e ver as telas

```
node servidor/server.js        # abre em http://localhost:3000 (precisa do Node.js 18+)
npm test                       # deve terminar com "TUDO OK"
```

Para ver tudo, crie dois usuários (qualquer nome e senha de 4+ caracteres; o login cria a conta). Com o primeiro, **Criar Mesa** (ele vira o Mestre). Com o segundo (outra janela anônima), **Entrar em uma Mesa** com o código, e o Mestre **Aprova** no Painel. O Jogador cria uma Ficha, envia para aprovação, o Mestre aprova. Peça ao dono ou ao Claude um **conjunto de capturas de tela de referência** se não conseguir rodar o app.

Telas a revisar, em **celular (390×844)** e **PC (1280×900)**:

| Área | Telas |
|---|---|
| Entrada | Login · Laboratório (Status, Servidor local, Mesas) · Criar Mesa · ajuda de instalação |
| Jogador | Mesa (lista e status) · Lista de Fichas · Ficha em **rascunho**, **pendente** e **Ativa** · Resumo e Descanso · Atributos e Perícias · Combate (ataques, Manobras, Reanimação com 0 PV) · Inventário em blocos com balões · **Baú Compartilhado** e **Troca** (janelas) · Itens do Mestre · exame de item (imagem) |
| Mestre | Painel inteiro com **todas** as seções abertas · Convite e QR Code · Fichas (aprovação) · Baú · **Perseguidor** · **Combate e iniciativa** (mini-ficha da Criatura, Condições) · Painel de conteúdo (abas Encontros, Documentos, Itens, Mapas, Bestiário) · Backup e Limpeza |
| Barras fixas | Barra superior da Ficha (PV, SA, BI) **+ faixa de Bio-Infecção** · barra inferior da Ficha (só celular) · barra inferior do Painel **+ faixa de Perseguição** acima dela · barra "Personagens da Mesa" |

## 4. Regras de ouro

- **Dúvida? Não mexa em `.js`, em `servidor/` nem em `testes/`.** As poucas exceções estão na seção 7.
- **Não renomeie nem remova `id`, `class` ou atributo `data-*`** usados pelo JavaScript (lista no **Anexo A**). Você pode **estilizar** qualquer um deles.
- **Não use `innerHTML`**, não adicione bibliotecas, `npm`, CDN, fontes ou imagens por URL.
- Não mude textos que os testes e o código procuram (rótulos como Manual, Auto, Parcial, Completo, Atacar, Recarregar, Aprovar, Recusar).
- **Mantenha o app utilizável no escuro e no sol**: contraste mínimo **4,5:1** para texto e **3:1** para bordas e controles, em **todos** os temas.
- **Cor nunca é a única informação.** Ex.: as barras de Perseguição e de Bio-Infecção têm **tamanho** (preenchimento) além de cor; estados (Vulnerável, Desacordado, Excede o limite) têm também texto ou ícone. Pense em daltonismo.

## 5. Arquitetura de temas (o contrato)

### 5.1 Como funciona

- Um **tema é um conjunto de tokens** (variáveis CSS) mais, se quiser, decoração puramente visual. O **Dossiê** é o padrão e fica em `app/css/tema-dossie.css`, definido em `:root`, **sem** o atributo.
- O tema ativo é gravado no atributo **`data-tema`** do elemento `<html>`: `<html data-tema="claro">`. Sem atributo (ou `data-tema="dossie"`) = Dossiê.
- Cada tema novo vai em **`app/css/tema-<id>.css`** (`<id>` em minúsculas, sem acento) e só redefine tokens dentro de `:root[data-tema="<id>"] { ... }`. Esse seletor vence o `:root` do Dossiê sem precisar de `!important` e **independe da ordem** dos arquivos. Ajustes além de tokens (sombras, textura, bordas) também entram sob `:root[data-tema="<id>"] ...`.
- **Um tema não mexe em layout** (posições, tamanhos, `display`, grades). Layout é de `estilo.css` e `tema-dossie.css`. Se um tema precisar de mudança de layout, o problema está no CSS base: corrija lá.
- Todos os arquivos CSS de tema são carregados **sempre** (`<link>` em `app/index.html`, depois de `tema-dossie.css`); o atributo decide qual vale. Sem JS para trocar de arquivo.

### 5.2 Tokens

**Existentes** (valores do Dossiê, definidos em `tema-dossie.css`):

| Token | Papel | Dossiê |
|---|---|---|
| `--fundo` | fundo da página | `#120f0b` |
| `--painel` | cartões, barras | `#1c1812` |
| `--painel-2` | cartões internos, campos, destaque do turno | `#262017` |
| `--borda` | bordas e separadores | `#3b3226` |
| `--texto` | texto principal | `#eadfc8` |
| `--suave` | texto secundário, dicas | `#a89d86` |
| `--acento` | cor de destaque (texto, contornos, item ativo) | `#e0584a` |
| `--acento-fundo` | fundo de botão primário e carimbos | `#b3382c` |
| `--acento-escuro` | **texto sobre** `--acento-fundo` | `#fff3e2` |
| `--aviso` | avisos | `#e6b23c` |
| `--erro` | erros | `#ff9066` |
| `--raio` | arredondamento padrão | `4px` |
| `--mono` | fonte "máquina de escrever" | fontes mono do sistema |

Atenção: `--acento-escuro` é **cor de texto sobre o vermelho** no Dossiê, apesar do nome. Não use como fundo do turno atual (o destaque do turno é `--painel-2` + barra vermelha).

**Já usados no CSS mas sem definição** (têm fallback hoje): `--ok` (fallback `#5ec27a`, usado em `.rea-slot.sucesso`); `--seta` e `--altura-barra-sup` são **posicionamento calculado pelo JavaScript**: **nunca** defina nem sobrescreva.

**Tokens novos que você deve criar** (e definir em **todos** os temas, inclusive o Dossiê):

| Token | Uso |
|---|---|
| `--ok` | sucesso, online (hoje `#6fbf73` fixo em `.ponto.on`) |
| `--barra-verde`, `--barra-amarela`, `--barra-laranja`, `--barra-vermelha` | os quatro níveis das barras de **Perseguição** e **Bio-Infecção** (`.barra-contagem[data-cor=...] .bc-fundo`); hoje fixos em `estilo.css` (`#2f7d3a`, `#a98a1c`, `#c0611b`, `#b3261e`) |
| `--barra-texto` | texto sobre as barras (hoje `#fff3e2` com sombra preta) |
| `--perigo` / `--perigo-fundo` | itens "vulnerável", "excede o limite", "derrotada" (hoje `#7a2e00`, `#444`, `#e0584a` espalhados) |
| `--campo` | fundo de campos de texto (hoje `#0e0c09` fixo) |
| `--categoria-protecao`, `--categoria-consumivel`, `--categoria-expansao`, `--categoria-municao` | cores da borda lateral dos blocos do Inventário (hoje `#6a8caf`, `#6aaf7c`, `#b59a5a`) |
| `--sombra` | sombras e fundo de janelas (hoje `rgba(0,0,0,...)` fixos) |

Você pode criar outros tokens, desde que **documente** cada um no relatório (seção 9).

### 5.3 Cores que **não** viram tema

- O **QR Code** (`.qr`, fundo branco): precisa de contraste preto/branco para a câmera ler. Fica fixo.
- A **folha de impressão/PDF** (`body.imprimindo`, `#folha-impressao`): sempre preto no branco, independente do tema.

### 5.4 Cores fixas encontradas hoje (lista inicial para tokenizar)

Rode `grep -nE '#[0-9a-fA-F]{3,8}\b|rgba?\(' app/css/estilo.css app/css/tema-dossie.css` e ignore as definições de token, o QR e a impressão. Os principais: `estilo.css` (`.painel-combate` `#365a43` sobra do tema verde antigo, `.regua-perseguidor`/`.regua-trilho`, `.cr-vulneravel`, `.cr-derrotada`, `.bc-*`), `tema-dossie.css` (`input, select, textarea`, `.botao.primario:hover`, `.ponto.on`, `.bloco-*`, `.bloco.excede`, `.seletor-item:hover`, `.balao`, `progress`, sombras).

### 5.5 O seletor de temas (JavaScript permitido, em um arquivo novo)

Você pode criar **um único arquivo novo**, `app/js/temas.js`, com estas regras:

1. **Lista de temas** no próprio arquivo: `[{ id, nome, descricao, corBarra }]` (`corBarra` é a cor do `<meta name="theme-color">` do tema, que colore a barra do navegador no celular).
2. **Aplicar antes de a tela aparecer** (sem "piscar" o tema errado): carregue `temas.js` no `<head>` (sem `defer`), leia `localStorage['ab-tema']` dentro de `try/catch` e ponha `document.documentElement.dataset.tema`. Se o id não existir na lista, use o Dossiê.
3. **Escolha no aparelho**: grave em `localStorage['ab-tema']` (sempre em `try/catch`; o app precisa funcionar se o armazenamento falhar). **Nada vai para o servidor.** Cada aparelho tem o seu tema: o do Mestre pode ser diferente do dos Jogadores.
4. **Onde fica o seletor**: um cartão **"Aparência"** no **Laboratório** (`#tela-lab`), com a lista de temas (nome, descrição curta e uma amostra de cores), troca **imediata** (sem recarregar). Opcional: atalho pequeno no topo da Mesa. Quem estiver na Ficha troca de tema voltando ao Laboratório; **não** coloque controles na barra superior da Ficha.
5. **Montagem do cartão**: crie os elementos com `document.createElement` (ou com `h()`, que existe depois que `mesas.js` carrega, então monte o cartão em `DOMContentLoaded`). Sem `innerHTML`.
6. **Nomes globais**: todos os scripts compartilham o mesmo escopo. Comece **todo** nome global do arquivo com `tm` (ex.: `tmTemas`, `tmAplicar`). Antes de criar qualquer função: `grep -rn "function nome" app/js`.
7. Atualize `app/sw.js`: acrescente `js/temas.js` e cada `css/tema-<id>.css` à lista `ARQUIVOS` e **aumente `VERSAO`** (hoje `ab-lab-v37`; use a próxima). Sem isso o celular continua com a versão antiga.
8. Acessibilidade: o seletor deve funcionar por teclado, indicar o tema atual (`aria-pressed`/`aria-current`) e ter alvo de toque de pelo menos 44 px.

### 5.6 Temas a entregar

Mantenha o **Dossiê** como padrão e entregue **pelo menos três** temas novos. Obrigatórios: um **claro** (para sol e para quem prefere fundo branco) e um de **alto contraste**. Sugestões (você pode propor outros): "Papel" (dossiê impresso, claro, carimbos vermelhos), "Umbrella" (clínico: branco/cinza-azulado e vermelho), "RPD/S.T.A.R.S." (azul-marinho policial), "Terminal" (verde sobre preto: é a paleta original do `:root` de `estilo.css`).

Cada tema define **todos** os tokens da seção 5.2, atende o contraste da seção 4 e tem as **quatro cores de barra** distinguíveis entre si e do fundo.

## 6. Identidade visual: o que melhorar (livre dentro do contrato)

Há liberdade, mas sem quebrar funcionamento nem layout. Ideias:

- Hierarquia: números de PV/SA/BI, Defesa e Iniciativa mais "carimbados" e fáceis de ler; títulos de seção com personalidade (já há `h2` mono com borda tracejada).
- Cartões, botões primários/secundários/perigo, campos e foco (`:focus-visible` bem visível), estados desativado e `inert` (a Ficha Ativa trava campos).
- Textura leve de papel/linhas, carimbos, cantos e bordas, **só com CSS** (gradientes, `box-shadow`, `border`, pseudo-elementos).
- Coerência entre **Ficha** (jogador) e **Painel** (Mestre): o Painel é denso; priorize leitura rápida e respiro.
- Ícones do app (`app/icons/icon-192.png` e `icon-512.png`): se criar novos, mantenha nomes e tamanhos. `ferramentas/gerar-icones.js` gera os atuais.
- `app/manifest.webmanifest`: apenas `theme_color`, `background_color` e `short_name`.

## 7. Propriedades que o layout exige (não quebre)

- `.barra-superior` e `.barra-inferior`: `position: fixed`, `z-index: 40` (balões = 30, janelas `.exame-fundo` = 50, aviso de troca = 45). A barra superior usa `env(safe-area-inset-top)` (entalhe da câmera): **mantenha** o `padding-top` com `env(...)` e o `padding-top` do `.editor-ficha`.
- **Faixa de Bio-Infecção** (`.barra-bi`): `position: fixed`, `top: var(--altura-barra-sup, ...)`. A variável é medida por JavaScript logo abaixo da barra superior. O `.editor-ficha` reserva espaço para as duas barras (≈ 90 px no celular, ≈ 100 px no PC): se mudar a altura das barras, ajuste esse `padding-top` **e** o `scroll-margin-top` de `.secao`.
- **Faixa de Perseguição** (`.barra-perseguicao`): `position: fixed`, `bottom` **definido em pixels por JavaScript** (altura da barra inferior do Painel). Não force `bottom`. O Painel reserva o fim da página com `.painel-mestre.com-barra-perseguicao { padding-bottom }`.
- `.balao { position: absolute }` (posicionado por JavaScript em `posicionarBalao`); `.secao { scroll-margin-top }`; `details.recolher` e `summary` (recolher/expandir); `[hidden] { display: none }` (não use `display` que anule o atributo `hidden`); atributo `inert` (a Ficha Ativa trava campos com ele).
- `.barra-personagens` precisa de `position: sticky`; `.barra-painel` herda `fixed` de `.barra-inferior`.
- Larguras: o app tem pontos de quebra em **700 px** e **980 px** (≥ 980 a Ficha vira 2 colunas, a barra inferior da Ficha some e o Laboratório vira 2 colunas). Revise nos dois.

### Exceções em JavaScript (pequenas e permitidas)

Além do `app/js/temas.js`, só estes ajustes mínimos, se necessários, descritos no relatório:

1. `app/index.html`: tags `<link>` dos temas, `<script>` do `temas.js` e o cartão "Aparência" (se não for criado por JS).
2. `app/js/painel-mestre.js` (≈ linha 433): a **régua de proximidade** do Perseguidor em combate pinta o fundo com `rgb(...)` calculado no JS. Se quiser que ela siga o tema, troque **só essa linha** por uma classe ou variável CSS (por exemplo, `data-nivel` de 0 a 10 e a cor no CSS). Não mexa no resto do arquivo.

## 8. Como conferir (antes de entregar)

1. `npm test` termina com "TUDO OK".
2. Abra o app no **celular** e no **PC**, em **cada tema**: percorra as telas da seção 3 (inclusive Manual e Auto).
3. Confira o **entalhe**: a barra superior da Ficha não pode cobrir PV/SA/BI no celular com câmera embutida; a faixa de Bio-Infecção fica logo abaixo, sem sobrepor a Identificação.
4. Confira o **fim das páginas**: nada fica atrás das barras fixas (inferior da Ficha, inferior do Painel e faixa de Perseguição).
5. Troque de tema com a Ficha **e** o Painel já abertos em outras abas: o app não pode quebrar; o tema vale na próxima abertura/recarga (o JavaScript não precisa sincronizar abas).
6. Procure o console do navegador: **nenhum erro de JavaScript**.
7. Confira contraste (texto 4,5:1, controles 3:1) e o foco por teclado.
8. `grep` de cores fixas (seção 5.4): só devem restar QR, impressão e definições de token.

## 9. Como entregar

- Trabalhe em um **branch próprio** (por exemplo, `visual/temas`), nunca direto na `main`.
- Entregue um arquivo **`RELATORIO-VISUAL.md`** com: lista de **arquivos tocados** (e por quê); **temas criados** (id, nome, ideia, tokens); **tokens novos** (nome, papel); **decisões** e coisas que você **não** fez; **pendências**; capturas de tela de cada tema (celular e PC) se puder.
- O Claude confere contra este guia, roda os testes e faz o merge. Itens fora do contrato voltam para ajuste.

---

## Anexo A · `id`, `class` e atributos que o JavaScript usa (não renomear)

Pode **estilizar** todos; **não** renomear nem remover. A Ficha, o Painel e as janelas são montados por JavaScript com esses nomes.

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

- **Mini-ficha da Criatura (v0.18, `app/js/criatura-ui.js`)**: classes `criatura-ficha`, `cr-resumo`, `cr-chip` (+ `cr-bonus`, `cr-dano`), `cr-funcao`, `cr-mods`, `cr-testes`, `cr-teste` (+ `cr-teste-fixo`), `cr-titulo`, `cr-ataque`, `cr-ataque-topo`, `cr-traco`, `cr-texto`, `cr-botoes`, `cr-saida`, `cr-pv`, `cr-pv-campo`, `cr-etiqueta` (+ `cr-derrotada`, `cr-vulneravel`). Condição compacta: `cond-grade`, `cond-esq`, `cond-dir`, `condicao-ref`. Layout em colunas: `lado-a-lado` (+ `alinhar-topo`), `campo-celula`, `convite-grade`, `itens-categorias`.
- **Barras de contagem (v0.19, `app/js/perseguidor-ui.js`)**: ids `ficha-barra-bi`, `barra-perseguicao`, `pg-trilho`, `pg-menos`, `pg-mais`, `pg-verificar`, `cartao-perseguidor-mestre`, `perseguidor-escolha`; classes `barra-contagem`, `barra-bi`, `barra-perseguicao`, `bc-fundo`, `bc-texto`, `bc-botao`, `pg-marcadores`, `pg-titulo`, `com-barra-perseguicao` (em `#conteudo-mesa`). **O JavaScript escolhe a cor pelo atributo `data-cor` (`vazia`, `verde`, `amarela`, `laranja`, `vermelha`) e a largura do preenchimento por `style.width` em `.bc-fundo`**: estilize cada `data-cor`, não mude o mecanismo. Faixas de cor: 0 % vazia, até 39 % verde, 40–59 % amarela, 60–79 % laranja, 80 % ou mais vermelha.
- **Instalar app (v0.18, `app/js/app.js`)**: classe `btn-instalar` (os botões somem sozinhos se o app já está instalado).

- `app/index.html`: ordem dos `<script>` (dependências em ordem), ids dos formulários e cartões.
- `app/sw.js`: se criar ou renomear arquivo (CSS, JS, ícone), adicione na lista `ARQUIVOS` e **aumente `VERSAO`**.
