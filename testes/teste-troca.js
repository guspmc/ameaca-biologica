'use strict';
/*
 * Testes da Troca entre Jogadores (servidor/trocas.js + rotas /api/mesas/:id/trocas).
 * Sobe um servidor em porta isolada, cria uma Mesa com dois Jogadores de Ficha Ativa e percorre o fluxo da troca.
 */
const R = require('../app/js/regras.js');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORTA = 3473;
const RAIZ = path.join(__dirname, '..');
let falhas = 0;
const confere = (nome, ok, detalhe = '') => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}${detalhe ? ' -> ' + detalhe : ''}`); if (!ok) falhas++; };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

function req(metodo, caminho, corpo, token) {
  return new Promise((resolve, reject) => {
    const pedido = http.request({ hostname: 'localhost', port: PORTA, path: caminho, method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, (res) => {
      let texto = '';
      res.on('data', (d) => { texto += d; });
      res.on('end', () => { try { resolve({ status: res.statusCode, corpo: JSON.parse(texto) }); } catch { resolve({ status: res.statusCode, corpo: texto }); } });
    });
    pedido.on('error', reject);
    if (corpo != null) pedido.write(JSON.stringify(corpo));
    pedido.end();
  });
}

(async () => {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-troca-'));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: (o) => !o.includes('.git') });
  fs.rmSync(path.join(copia, 'servidor', 'dados'), { recursive: true, force: true });
  fs.mkdirSync(path.join(copia, 'servidor', 'dados'));
  const filho = spawn('node', ['servidor/server.js'], { cwd: copia, env: { ...process.env, PORTA: String(PORTA) }, stdio: 'ignore' });
  await dorme(1000);
  try {
    const entrar = async (u) => (await req('POST', '/api/entrar', { usuario: u, senha: '1234' })).corpo.token;
    const tM = await entrar('Mestre'), tA = await entrar('Ana'), tB = await entrar('Bia'), tC = await entrar('Caio'), tD = await entrar('Dora');
    const mesaId = (await req('POST', '/api/mesas', { nome: 'Mesa da Troca', limiteJogadores: 4, limiteNivel: 1 }, tM)).corpo.id;
    const codigo = (await req('GET', `/api/mesas/${mesaId}`, null, tM)).corpo.mesa.codigoFormatado;
    for (const [nome, tok] of [['Ana', tA], ['Bia', tB], ['Dora', tD]]) {
      await req('POST', '/api/mesas/entrar', { codigo }, tok);
      await req('POST', `/api/mesas/${mesaId}/jogadores/${nome}/aprovar`, {}, tM);
    }
    await req('POST', '/api/mesas/entrar', { codigo }, tC); // Caio fica pendente

    const dados = {
      nome: 'Teste', conceito: 'x', origem: 'policial', origemTreino: 'pontaria', classe: 'agente', nivel: 1,
      atributos: { FOR: 3, AGI: 2, VIG: 1, AST: 1 }, pericias: { furtividade: 1, reflexos: 1, percepcao: 1, luta: 1 },
      habilidades: ['rolamento'], equipamentoInicial: 'C', moedas: 3, itens: R.equipamentoInicial('agente', 'C').itens,
    };
    async function fichaAtiva(tok, nome) {
      const id = (await req('POST', `/api/mesas/${mesaId}/fichas`, {}, tok)).corpo.id;
      await req('PUT', `/api/mesas/${mesaId}/fichas/${id}`, { ...dados, nome }, tok);
      await req('POST', `/api/mesas/${mesaId}/fichas/${id}/solicitar`, {}, tok);
      await req('POST', `/api/mesas/${mesaId}/solicitacoes-fichas/${id}/aprovar`, {}, tM);
      return id;
    }
    const fA = await fichaAtiva(tA, 'Ana'), fB = await fichaAtiva(tB, 'Bia'), fD = await fichaAtiva(tD, 'Dora');
    const ficha = async (tok, id) => (await req('GET', `/api/mesas/${mesaId}/fichas/${id}`, null, tok)).corpo.ficha.dados;
    const url = (acao) => `/api/mesas/${mesaId}/trocas${acao ? '/' + acao : ''}`;
    const post = (acao, corpo, tok) => req('POST', url(acao), corpo, tok);
    const livre = (d) => { const c = R.calcular(d); return c.inventarioMax - c.inventarioUsado; };
    let r;

    // ---- Quem pode trocar
    r = await req('GET', url(), null, tM);
    confere('Mestre não troca (403)', r.status === 403);
    r = await req('GET', url(), null, tC);
    confere('Jogador pendente não troca (403)', r.status === 403);
    r = await req('GET', url(), null, tA);
    confere('Ana vê Bia e Dora (não vê Caio pendente nem ela mesma)', r.status === 200 && r.corpo.candidatos.map((c) => c.usuario).sort().join() === 'Bia,Dora', JSON.stringify(r.corpo.candidatos));
    confere('Lista só traz id, dono e personagem', Object.keys(r.corpo.candidatos[0]).sort().join() === 'fichaId,ocupado,personagem,usuario');

    // ---- Convite, recusa, convite de novo
    r = await post('convidar', { fichaId: fA, alvoFichaId: fA, alvoUsuario: 'Ana' }, tA);
    confere('Não troca com a própria Ficha (404)', r.status === 404);
    r = await post('convidar', { fichaId: fA, alvoFichaId: fB, alvoUsuario: 'Bia' }, tA);
    confere('Ana convida Bia', r.status === 200 && r.corpo.troca.estado === 'pedido');
    const id1 = r.corpo.troca.id;
    r = await req('GET', url(), null, tB);
    confere('Bia vê o convite de Ana', r.corpo.troca && r.corpo.troca.estado === 'pedido' && r.corpo.troca.outro.personagem === 'Ana');
    r = await post('oferta', { id: id1, acao: 'adicionar', tipo: 'moedas', qtd: 1 }, tA);
    confere('Antes do aceite não há oferta (409)', r.status === 409);
    r = await post('responder', { id: id1, aceitar: true }, tA);
    confere('Quem convidou não aceita o próprio convite (403)', r.status === 403);
    r = await post('convidar', { fichaId: fD, alvoFichaId: fA, alvoUsuario: 'Ana' }, tD);
    confere('Quem já está em troca não recebe outro convite (409)', r.status === 409);
    r = await post('responder', { id: id1, aceitar: false }, tB);
    confere('Bia recusa', r.status === 200 && r.corpo.troca.estado === 'recusada');
    r = await req('GET', url(), null, tA);
    confere('Ana vê a recusa', r.corpo.troca.estado === 'recusada' && /recusou/.test(r.corpo.troca.motivo));
    await post('dispensar', {}, tA);
    r = await req('GET', url(), null, tA);
    confere('Depois de dispensar, a tela some', r.corpo.troca === null);

    r = await post('convidar', { fichaId: fA, alvoFichaId: fB, alvoUsuario: 'Bia' }, tA);
    const id = r.corpo.troca.id;
    r = await post('responder', { id, aceitar: true }, tB);
    confere('Bia aceita: troca aberta', r.status === 200 && r.corpo.troca.estado === 'aberta');

    // ---- Ofertas
    const antesA = await ficha(tA, fA), antesB = await ficha(tB, fB);
    const nomeA = antesA.itens[0].nome, nomeB = antesB.itens[0].nome;
    const idxHatT = antesA.itens.findIndex((i) => i.deClasse);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: idxHatT, nome: antesA.itens[idxHatT].nome }, tA);
    confere('Item de Classe não entra na oferta da Troca (409)', idxHatT >= 0 && r.status === 409);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: 0, nome: 'Item que não existe' }, tA);
    confere('Oferta com nome errado é recusada (409)', r.status === 409);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: 0, nome: nomeA }, tA);
    confere('Ana oferece um item', r.status === 200 && r.corpo.troca.eu.oferta.length === 1);
    const ofA = r.corpo.troca.eu.oferta[0].id;
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: 0, nome: nomeA }, tA);
    confere('Não oferece o mesmo item duas vezes (409)', r.status === 409);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'moedas', qtd: 9999 }, tB);
    confere('Não oferece mais Moedas do que tem (409)', r.status === 409);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: 0, nome: nomeB }, tB);
    confere('Bia oferece um item', r.status === 200);
    const ofB = r.corpo.troca.eu.oferta[0].id;
    r = await req('GET', url(), null, tA);
    confere('Ana vê a oferta de Bia (nome e Espaços)', r.corpo.troca.outro.oferta.length === 1 && r.corpo.troca.outro.oferta[0].nome === nomeB);
    confere('Os itens continuam nos Inventários até o fim', (await ficha(tA, fA)).itens.length === antesA.itens.length);

    // ---- Confirmação: versão velha, zerar ao mudar
    const v0 = r.corpo.troca.versao;
    r = await post('confirmar', { id, versao: v0 - 1 }, tA);
    confere('Confirmar com a oferta velha é recusado (409)', r.status === 409);
    r = await post('confirmar', { id, versao: v0 }, tA);
    confere('Ana confirma (ainda não conclui)', r.status === 200 && r.corpo.troca.estado === 'aberta' && r.corpo.troca.eu.confirmou);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'moedas', qtd: 1 }, tB);
    confere('Bia muda a oferta e as confirmações zeram', r.status === 200 && !r.corpo.troca.outro.confirmou);
    const ofMoeda = r.corpo.troca.eu.oferta[1].id;
    r = await post('oferta', { id, acao: 'remover', ofertaId: ofMoeda }, tB);
    confere('Bia tira a Moeda da oferta', r.status === 200 && r.corpo.troca.eu.oferta.length === 1);

    // ---- Falta de Espaço: Ana oferece TUDO e Bia nada
    r = await post('oferta', { id, acao: 'remover', ofertaId: ofB }, tB);
    const A = await ficha(tA, fA);
    for (let i = A.itens.length - 1; i >= 1; i--) await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: i, nome: A.itens[i].nome }, tA);
    r = await req('GET', url(), null, tB);
    const falta = livre(antesB) < A.itens.reduce((s, i) => s + R.espacosDoItem(i), 0);
    confere('A troca avisa quando falta Espaço para Bia', !falta || (r.corpo.troca.semEspaco && r.corpo.troca.semEspaco.eu === true), JSON.stringify(r.corpo.troca.semEspaco));
    if (falta) {
      r = await post('confirmar', { id, versao: r.corpo.troca.versao }, tB);
      confere('Sem Espaço, Bia não consegue confirmar (409)', r.status === 409 && /Espaço/.test(r.corpo.erro));
    }
    // Volta a uma troca 1 por 1
    const atual = (await req('GET', url(), null, tA)).corpo.troca;
    for (const o of atual.eu.oferta) if (o.id !== ofA) await post('oferta', { id, acao: 'remover', ofertaId: o.id }, tA);
    r = await post('oferta', { id, acao: 'adicionar', tipo: 'item', indice: 0, nome: nomeB }, tB);
    confere('Bia oferece o item de novo', r.status === 200);

    // ---- Os dois confirmam: as duas Fichas são gravadas
    let v = (await req('GET', url(), null, tA)).corpo.troca.versao;
    r = await post('confirmar', { id, versao: v }, tA);
    v = r.corpo.troca.versao;
    r = await post('confirmar', { id, versao: v }, tB);
    confere('Segunda confirmação conclui a troca', r.status === 200 && r.corpo.troca.estado === 'concluida' && r.corpo.troca.ficha, r.corpo.erro || '');
    const depoisA = await ficha(tA, fA), depoisB = await ficha(tB, fB);
    confere('Ana perdeu o item dela e recebeu o de Bia', depoisA.itens.length === antesA.itens.length && depoisA.itens[depoisA.itens.length - 1].nome === nomeB);
    confere('Bia perdeu o item dela e recebeu o de Ana', depoisB.itens.length === antesB.itens.length && depoisB.itens[depoisB.itens.length - 1].nome === nomeA);
    confere('Item recebido não vem equipado nem marcado como inicial', !depoisA.itens.at(-1).equip && !depoisA.itens.at(-1).inicial && !depoisB.itens.at(-1).inicial);
    r = await req('GET', url(), null, tA);
    confere('Ana vê a troca concluída com a Ficha nova', r.corpo.troca.estado === 'concluida' && r.corpo.troca.ficha && r.corpo.troca.ficha.itens.length === depoisA.itens.length);
    r = await post('confirmar', { id, versao: 99 }, tA);
    confere('Troca concluída não aceita mais nada (409)', r.status === 409);
    await post('dispensar', {}, tA); await post('dispensar', {}, tB);

    // ---- Inventário de Bia cheio: ela não pode receber
    const cheia = await ficha(tB, fB);
    const original = JSON.parse(JSON.stringify(cheia.itens));
    while (livre(cheia) > 0) cheia.itens.push({ nome: 'Pedra', espacos: 1, nota: '', ref: '', mun: 0, pecas: [], equip: false });
    r = await req('PUT', `/api/mesas/${mesaId}/fichas/${fB}`, cheia, tB);
    confere('Inventário de Bia ficou cheio', r.status === 200 && livre(await ficha(tB, fB)) === 0, String(r.status));
    r = await post('convidar', { fichaId: fA, alvoFichaId: fB, alvoUsuario: 'Bia' }, tA);
    const idc = r.corpo.troca.id;
    await post('responder', { id: idc, aceitar: true }, tB);
    const itemA = (await ficha(tA, fA)).itens[0];
    r = await post('oferta', { id: idc, acao: 'adicionar', tipo: 'item', indice: 0, nome: itemA.nome }, tA);
    confere('Ana vê que Bia não tem Espaço', r.corpo.troca.semEspaco && r.corpo.troca.semEspaco.outro === true, JSON.stringify(r.corpo.troca.semEspaco));
    r = await post('confirmar', { id: idc, versao: r.corpo.troca.versao }, tB);
    confere('Sem Espaço, Bia não confirma (409)', r.status === 409 && /Falta Espaço no Inventário de Bia/.test(r.corpo.erro), r.corpo.erro);
    const antesFalha = await ficha(tB, fB);
    confere('Nada foi gravado na Ficha de Bia', antesFalha.itens.length === cheia.itens.length);
    await post('cancelar', { id: idc }, tA);
    await post('dispensar', {}, tA); await post('dispensar', {}, tB);
    const devolve = await ficha(tB, fB); devolve.itens = original;
    await req('PUT', `/api/mesas/${mesaId}/fichas/${fB}`, devolve, tB);

    // ---- Moedas e munição, cancelamento, Mestre fora
    r = await post('convidar', { fichaId: fB, alvoFichaId: fA, alvoUsuario: 'Ana' }, tB);
    const id2 = r.corpo.troca.id;
    r = await post('responder', { id: id2, aceitar: true }, tA);
    const moedasA = (await ficha(tA, fA)).moedas, moedasB = (await ficha(tB, fB)).moedas;
    r = await post('oferta', { id: id2, acao: 'adicionar', tipo: 'moedas', qtd: 1 }, tB);
    confere('Bia oferece 1 Moeda', r.status === 200 && r.corpo.troca.eu.oferta[0].tipo === 'moedas');
    r = await post('oferta', { id: id2, acao: 'adicionar', tipo: 'municao', municao: '9mm', qtd: 5 }, tB);
    confere('Munição que não tem é recusada (409)', r.status === 409);
    v = (await req('GET', url(), null, tA)).corpo.troca.versao;
    await post('confirmar', { id: id2, versao: v }, tA);
    r = await post('confirmar', { id: id2, versao: v }, tB);
    confere('Troca só de Moeda conclui', r.status === 200 && r.corpo.troca.estado === 'concluida');
    confere('Moeda passou de Bia para Ana', (await ficha(tA, fA)).moedas === moedasA + 1 && (await ficha(tB, fB)).moedas === moedasB - 1);
    await post('dispensar', {}, tA); await post('dispensar', {}, tB);

    r = await post('convidar', { fichaId: fD, alvoFichaId: fA, alvoUsuario: 'Ana' }, tD);
    const id3 = r.corpo.troca.id;
    r = await post('cancelar', { id: id3 }, tA);
    confere('Convidado pode cancelar antes de aceitar', r.status === 200 && r.corpo.troca.estado === 'cancelada');
    r = await req('GET', url(), null, tD);
    confere('Dora vê o cancelamento', r.corpo.troca.estado === 'cancelada');
    r = await post('responder', { id: id3, aceitar: true }, tA);
    confere('Convite cancelado não pode ser aceito (409)', r.status === 409);
    r = await post('cancelar', { id: id3 }, tM);
    confere('Mestre não mexe em troca alheia (404/409)', r.status === 404 || r.status === 409 || r.status === 403);

    // ---- Ficha desativada no meio da troca não grava nada
    await post('dispensar', {}, tA); await post('dispensar', {}, tD);
    r = await post('convidar', { fichaId: fD, alvoFichaId: fB, alvoUsuario: 'Bia' }, tD);
    const id4 = r.corpo.troca.id;
    await post('responder', { id: id4, aceitar: true }, tB);
    const nD = (await ficha(tD, fD)).itens[0].nome;
    await post('oferta', { id: id4, acao: 'adicionar', tipo: 'item', indice: 0, nome: nD }, tD);
    // Dora mexe no Inventário por fora (joga fora o item): a oferta fica velha
    const fichaD = await ficha(tD, fD); fichaD.itens.shift();
    await req('PUT', `/api/mesas/${mesaId}/fichas/${fD}`, fichaD, tD);
    v = (await req('GET', url(), null, tB)).corpo.troca.versao;
    r = await post('confirmar', { id: id4, versao: v }, tB);
    r = await post('confirmar', { id: id4, versao: v }, tD);
    confere('Inventário mudou por fora: a troca não conclui e nada é gravado', r.status === 409 || r.corpo.troca?.estado !== 'concluida', r.corpo.erro || r.corpo.troca?.estado);

    // ---- Auditoria v0.14
    await post('cancelar', { id: id4 }, tB); await post('dispensar', {}, tB); await post('dispensar', {}, tD); await post('dispensar', {}, tA);
    await new Promise((resolve) => {
      const pedido = http.request({ hostname: 'localhost', port: PORTA, path: url('convidar'), method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tA}` } }, (res) => { res.resume(); res.on('end', resolve); });
      pedido.on('error', resolve); pedido.write('{malformado'); pedido.end();
    });
    r = await req('GET', '/api/status');
    confere('JSON malformado na Troca não derruba o servidor', r.status === 200);
    r = await post('convidar', { fichaId: fA, alvoFichaId: fD, alvoUsuario: 'Dora' }, tA);
    const id5 = r.corpo.troca && r.corpo.troca.id;
    r = await post('responder', { id: id5, aceitar: true }, tD);
    confere('Ana e Dora com troca aberta', r.status === 200 && r.corpo.troca.estado === 'aberta', JSON.stringify(r.corpo).slice(0, 100));
    await req('POST', `/api/mesas/${mesaId}/jogadores/Dora/remover`, {}, tM);
    r = await req('GET', url(), null, tA);
    confere('Dora removida da Mesa: a troca de Ana é cancelada', r.corpo.troca && r.corpo.troca.estado === 'cancelada' && /saiu da Mesa/.test(r.corpo.troca.motivo), JSON.stringify(r.corpo.troca || null).slice(0, 120));
    r = await post('confirmar', { id: id5, versao: 1 }, tD);
    confere('Dora removida não age mais na troca (403/404/409)', [403, 404, 409].includes(r.status), String(r.status));

  } finally {
    filho.kill();
    fs.rmSync(copia, { recursive: true, force: true });
  }
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTroca: tudo OK');
  process.exit(falhas ? 1 : 0);
})();
