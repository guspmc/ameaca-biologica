'use strict';

// Regressão: a organização das páginas do Painel do Mestre falhava ao procurar
// o selo dentro de um <summary> que não existe. A exceção interrompia a criação
// da navegação inferior e deixava todas as páginas ocultas.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const layout = fs.readFileSync(path.join(__dirname, '../app/js/painel-layout.js'), 'utf8');
const mestre = fs.readFileSync(path.join(__dirname, '../app/js/painel-mestre.js'), 'utf8');

assert.match(layout, /convite\.querySelector\('\.painel-pagina-cabecalho \.secao-selo'\)/,
  'O selo deve ser buscado no cabeçalho real da página de Convite.');
assert.match(layout, /if\s*\(selo\)\s*\{/,
  'A atualização do selo deve tolerar sua ausência sem interromper o Painel.');
assert.doesNotMatch(layout, /querySelector\('summary \.secao-selo'\)/,
  'Não deve consultar um summary inexistente.');

assert.match(mestre, /renderizarMesaBase\(\);if\(estado\.tela==='mesa'&&estado\.mesaAtual\?\.papel==='mestre'\)\{if\(typeof organizarPainelMestre==='function'\)organizarPainelMestre\(\);/,
  'O Painel deve organizar as páginas explicitamente após renderizar uma Mesa do Mestre.');

console.log('Inicialização e navegação do Painel do Mestre: OK');
