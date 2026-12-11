'use strict';

// Regressão: a organização das páginas do Painel do Mestre falhava ao procurar
// o selo dentro de um <summary> que não existe. A exceção interrompia a criação
// da navegação inferior e deixava todas as páginas ocultas.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const layout = fs.readFileSync(path.join(__dirname, '../app/js/painel-layout.js'), 'utf8');
const mestre = fs.readFileSync(path.join(__dirname, '../app/js/painel-mestre.js'), 'utf8');
const ficha = fs.readFileSync(path.join(__dirname, '../app/js/ficha.js'), 'utf8');
const conteudo = fs.readFileSync(path.join(__dirname, '../app/js/painel-mestre-conteudo.js'), 'utf8');

assert.match(layout, /convite\.querySelector\('\.painel-pagina-cabecalho \.secao-selo'\)/,
  'O selo deve ser buscado no cabeçalho real da página de Convite.');
assert.match(layout, /if\s*\(selo\)\s*\{/,
  'A atualização do selo deve tolerar sua ausência sem interromper o Painel.');
assert.doesNotMatch(layout, /querySelector\('summary \.secao-selo'\)/,
  'Não deve consultar um summary inexistente.');

assert.match(mestre, /renderizarMesaBase\(\);if\(estado\.tela==='mesa'&&estado\.mesaAtual\?\.papel==='mestre'\)\{if\(typeof organizarPainelMestre==='function'\)organizarPainelMestre\(\);/,
  'O Painel deve organizar as páginas explicitamente após renderizar uma Mesa do Mestre.');

console.log('Inicialização e navegação do Painel do Mestre: OK');


// Auditoria de roteamento: todos os destinos oficiais precisam ter chave estável e
// o estado ativo deve sobreviver a redesenhos do conteúdo da Mesa.
const secoes = ['convite','config','fichas','nivel','bau','perseguidor','combate','itens','conteudo','backup','limpeza'];
for (const chave of secoes) {
  assert.match(layout, new RegExp("chave: ['\\\"]" + chave + "['\\\"]"), 'Destino ausente: ' + chave);
}
assert.match(layout, /raiz\.dataset\.painelAtivo\s*=\s*chave/, 'A página ativa deve ficar registrada no elemento raiz.');
assert.match(layout, /raiz\.dataset\.painelMesaId\s*===\s*String\(estado\.mesaId\s*\|\|\s*''\)/, 'O estado no elemento raiz deve pertencer à Mesa atual.');
assert.match(layout, /presentes\.some\(\(d\)\s*=>\s*d\.chave\s*===\s*paginaNoPainel\)/, 'Redesenhos devem priorizar a página ativa preservada no elemento raiz.');
assert.match(layout, /localStorage\.getItem\(chavePaginaPainel\(\)\)/, 'A página ativa também deve sobreviver a F5.');
for (const id of ['bau','perseguidor','backup','limpeza','combate','conteudo']) {
  assert.match(layout, new RegExp("el\\.id === '" + (id==='bau'?'cartao-bau-mestre':id==='perseguidor'?'cartao-perseguidor-mestre':id==='backup'?'cartao-backup-mesa':id==='limpeza'?'cartao-limpeza-mesa':id==='combate'?'bloco-combate-mestre':'bloco-conteudo-mestre') + "'"), 'Cartão sem roteamento: ' + id);
}
const barraFicha = ficha.slice(ficha.indexOf('function criarBarraInferior()'), ficha.indexOf('// O atalho destacado'));
assert.doesNotMatch(barraFicha, /atalho-icone|icone:/, 'A barra da Ficha não deve duplicar os ícones definidos no CSS.');
assert.match(barraFicha, /atalho-texto/, 'Os rótulos da barra da Ficha devem permanecer.');


// A renderização final precisa ocorrer depois dos wrappers de Combate e Conteúdo,
// e os salvamentos dessas duas áreas devem restaurar a página ativa.
assert.match(layout, /const renderizarMesaComLayoutOriginal = window\.renderizarMesa;[\s\S]*?organizarPainelMestre\(\);[\s\S]*?return resultado;/,
  'A organização deve ser a última etapa do ciclo completo de renderização.');
assert.match(layout, /globalThis\.restaurarPaginaPainelMestre = function/,
  'Deve existir restauração explícita da página ativa após atualizações assíncronas.');
assert.match(mestre, /desenharCombateMestre\(\);\s*globalThis\.restaurarPaginaPainelMestre\?\.\(mesaIdDaOperacao\)/,
  'Salvar Combate deve manter a página ativa.');
assert.match(conteudo, /desenharConteudoMestre\(\);\s*globalThis\.restaurarPaginaPainelMestre\?\.\(mesaIdDaOperacao\)/,
  'Salvar Conteúdo deve manter a página ativa.');


// Personagens e Criaturas devem usar o mesmo invólucro visual no Combate;
// pictogramas decorativos não substituem os rótulos textuais dos dados.
const criaturaUi = fs.readFileSync(path.join(__dirname, '../app/js/criatura-ui.js'), 'utf8');
const temaMestre = fs.readFileSync(path.join(__dirname, '../app/css/tema-mestre.css'), 'utf8');
const temaDossie = fs.readFileSync(path.join(__dirname, '../app/css/tema-dossie.css'), 'utf8');

assert.match(temaMestre, /\.combate-lista\{grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,390px\),1fr\)\)/,
  'Os cards de Combate devem aproveitar a largura em colunas responsivas.');
assert.match(temaMestre, /\.personagens-fichas-lista\{grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,340px\),1fr\)\)/,
  'Os cards de Fichas devem aproveitar a largura em colunas responsivas.');

assert.match(temaMestre, /data-painel="convite"\] \.secao-corpo\{\s*display:grid/,'Convite e seus cartões relacionados devem usar composição lado a lado em telas largas.');
assert.match(temaMestre, /#cartao-bau-mestre\{\s*display:grid/,'O Baú deve separar conteúdo e formulário em colunas.');
assert.match(temaMestre, /#cartao-limpeza-mesa\{\s*display:grid/,'A Limpeza deve distribuir seus blocos em colunas.');
assert.match(temaMestre, /#cartao-perseguidor-mestre\{\s*display:grid/,'O Perseguidor deve aproveitar o espaço em telas largas.');

assert.match(criaturaUi, /class: 'criatura-ficha combate-ficha-detalhes'/,
  'A mini-ficha da Criatura deve usar o cartão compartilhado de Combate.');
assert.match(mestre, /classe:'combate-card-compartilhado/,
  'Personagens e Criaturas devem usar o mesmo cartão expansível no Combate.');
assert.match(temaMestre, /\.combate-participante \.combate-ficha-detalhes[\s\S]*?background:var\(--painel-2\)/,
  'Personagens e Criaturas devem receber a mesma superfície visual no Combate.');
assert.match(temaMestre, /\.combate-participante \.tm-condicao-icone \{ display:none !important; \}/,
  'Ícones decorativos não devem aparecer nos cartões de Combate.');


assert.match(mestre, /className = 'personagens-fichas-lista'/,
  'As Fichas do Mestre devem ser apresentadas em uma lista própria de cards.');

assert.match(mestre, /function criarCartaoMestreExpansivel/,
  'Fichas e Combate devem usar o mesmo construtor de cartão expansível.');
assert.match(mestre, /aberto:Boolean\(combateMestre\.combateAtivo&&p\.id===combateMestre\.turnoAtual\)/,
  'Somente o card do turno atual deve abrir automaticamente durante o combate.');
assert.match(mestre, /conteudoCard\.append\(crControlePv\(p\)\)/,
  'O controle de PV editável da Criatura deve permanecer dentro do card de Combate.');
assert.match(mestre, /preencherResumoOperacionalFicha\(corpo,ficha\)/,
  'O resumo operacional autorizado deve ser compartilhado entre as páginas.');
assert.match(mestre, /fichaDoPersonagem\.pv\?\.atual/,
  'O PV da Personagem deve continuar vindo do resumo somente leitura.');


assert.doesNotMatch(layout, /painel-barra-lateral|painel-lateral-links/, 'O Painel não deve introduzir navegação lateral.');
assert.match(layout, /id = 'painel-barra-inferior'/, 'A navegação inferior persistente deve permanecer.');
assert.doesNotMatch(temaMestre, /#painel-barra-inferior\s*\{[^}]*display\s*:\s*none/, 'A barra inferior não deve ser ocultada no desktop.');
assert.match(temaMestre, /#tela-mesa:not\(\[hidden\]\) > \.topo\{position:sticky/, 'O cabeçalho superior deve permanecer visível.');

assert.match(temaMestre, /\.menu-conteudo-mestre \[role="tab"\]\[aria-selected="true"\]/,
  'As abas contextuais devem destacar a seleção atual como no protótipo.');
assert.match(temaMestre, /\.subpainel-mestre\{min-width:0;padding:14px/,
  'Os painéis internos devem usar superfícies de cartão coerentes com o protótipo.');

assert.match(temaMestre, /\.ficha-mestre-card\{border-left:3px solid var\(--acento\)\}/,
  'Os cards devem manter o detalhe editorial do protótipo.');
assert.match(temaMestre, /\.combate-participante \.cr-testes \.cr-teste small::before\{content:none!important/,
  'Os pictogramas dos testes de Criaturas devem ser removidos em Combate.');
assert.match(temaMestre, /\.combate-participante \.resumo-grade-mestre > div > span\.dica::before\{content:none!important/,
  'Os pictogramas dos indicadores de Personagens devem ser removidos em Combate.');


assert.match(mestre, /const estadoExpansaoCartoesMestre = new Map\(\)/,
  'O estado manual de expansão dos cartões deve sobreviver a redesenhos.');
assert.match(mestre, /card\.addEventListener\('toggle',[\s\S]*?estadoExpansaoCartoesMestre\.set\(chave,card\.open\)/,
  'Abrir e fechar cartões deve ser uma ação manual persistente.');
assert.match(mestre, /chaveEstado:'ficha:'\+String\(ficha\.id\)/,
  'Cada Ficha deve preservar seu próprio estado de expansão.');
assert.match(mestre, /chaveEstado:'combate:'\+String\(p\.id\)/,
  'Cada participante do Combate deve preservar seu próprio estado de expansão.');
assert.match(mestre, /\['Ameaça',String\(categoriaAmeaca\|\|'—'\)/,
  'O nível de Ameaça da Criatura deve aparecer no cabeçalho do card de Combate.');
assert.match(temaDossie, /:root\[data-area="mestre"\]\s*#cartao-perseguidor-mestre\s+\.cr-testes\s+\.cr-teste\s+small::before\s*\{\s*content\s*:\s*none\s*!important/,
  'Os ícones dos testes devem ser removidos especificamente no cartão Perseguidor.');
assert.match(temaDossie, /#cartao-perseguidor-mestre \.cr-pv > strong::before/,
  'O ícone de PV deve ser removido especificamente no cartão Perseguidor.');
