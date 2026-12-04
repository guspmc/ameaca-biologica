'use strict';
/*
 * v0.16: Reanimação, Morte, reversão, efeitos do Mestre na Ficha e travas da Ficha Ativa.
 * Parte 1: regras (REGRAS). Parte 2: servidor real em porta isolada.
 */
const R = require('../app/js/regras.js');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORTA = 3474;
const RAIZ = path.join(__dirname, '..');
let falhas = 0;
const confere = (nome, ok, detalhe = '') => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}${detalhe ? ' -> ' + detalhe : ''}`); if (!ok) falhas++; };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

const base = () => R.normalizar({
  nome: 'Teste', conceito: 'x', origem: 'policial', origemTreino: 'pontaria', classe: 'agente', nivel: 1,
  atributos: { FOR: 3, AGI: 2, VIG: 1, AST: 1 }, pericias: { furtividade: 1, reflexos: 1, percepcao: 1, luta: 1 },
  habilidades: ['rolamento'], equipamentoInicial: 'C', moedas: 3, itens: R.equipamentoInicial('agente', 'C').itens,
});

/* ---------- Regras ---------- */
{
  const d = base();
  confere('Fora de 0 PV não há tentativa', !!R.registrarTentativa(d, { ok: true }).erro);
  d.jogo.pv = 0;
  R.curaEmZeroPV(d, 4);
  confere('Cura em 0 PV acumula e não desperta', R.calcular(d).pv === 0 && d.jogo.reanimacao.acumulado === 4);
  R.registrarTentativa(d, { ok: true }); R.registrarTentativa(d, { ok: false }); R.registrarTentativa(d, { ok: true });
  const r = R.registrarTentativa(d, { ok: true });
  confere('3 Sucessos reanimam com a cura acumulada (maior que 1)', r.reanimou && r.pv === 4 && R.calcular(d).pv === 4 && !d.jogo.reanimacao);
  d.jogo.pv = 0;
  R.registrarTentativa(d, { ok: true }); R.registrarTentativa(d, { ok: true }); R.registrarTentativa(d, { ok: true });
  confere('Sem cura acumulada: 1 PV', R.calcular(d).pv === 1);
  d.jogo.pv = 0;
  R.registrarTentativa(d, { ok: false }); R.registrarTentativa(d, { ok: false });
  const m = R.registrarTentativa(d, { ok: false });
  confere('3 Falhas: morreu', m.morreu === true && R.estadoReanimacao(d).morreu);
  confere('Depois da morte não há mais tentativas', !!R.registrarTentativa(d, { ok: true }).erro);
}
{
  // Nível 1: −2 nos Testes; reverter devolve.
  const d = base();
  const antes = R.calcular(d);
  const res = R.aplicarMorte(d, { missoes: 0, marco: 1 });
  const dep = R.calcular(d);
  confere('Morte no Nível 1 marca nivel1 e dá −2 em Perícia', d.jogo.morte.nivel1 && dep.pericias.reflexos === antes.pericias.reflexos - 2, JSON.stringify([antes.pericias.reflexos, dep.pericias.reflexos]));
  confere('Reversão exige nova Missão/Marco (auto)', !R.podeReverterMorte(d, { missoes: 0, marco: 1 }) && R.podeReverterMorte(d, { missoes: 1, marco: 1 }));
  R.reverterMorte(d);
  confere('Reverter Morte devolve tudo', !d.jogo.morte && R.calcular(d).pericias.reflexos === antes.pericias.reflexos);
  void res;
}
{
  // Nível 3: perde o Atributo ganho; reverter devolve Nível e Atributo.
  const d = base();
  d.nivel = 3; d.atributos.FOR = 4; d.habilidades = ['rolamento'];
  const forAntes = d.atributos.FOR;
  R.aplicarMorte(d, { missoes: 2, marco: 1 });
  confere('Morte no Nível 3: Nível 2 e −1 Atributo', d.nivel === 2 && d.atributos.FOR === forAntes - 1);
  R.reverterMorte(d);
  confere('Reverter: Nível 3 e Atributo de volta', d.nivel === 3 && d.atributos.FOR === forAntes);
}
{
  // Regra do dono (v0.17.x): as Mortes se somam; Morte definitiva = 2ª Morte seguida no Nível 1.
  const d = base();
  d.nivel = 3; d.atributos.FOR = 4; d.habilidades = ['rolamento'];
  const forAntes = d.atributos.FOR;
  R.aplicarMorte(d, { missoes: 2, marco: 1 });
  const r2 = R.aplicarMorte(d, { missoes: 2, marco: 1 });
  confere('2ª Morte com a 1ª registrada: perde outro Nível (Nível 1)', !r2.erro && d.nivel === 1 && R.contarMortes(d) === 2 && !d.jogo.morte.definitiva && !d.jogo.morte.nivel1);
  confere('Sem −2 enquanto a Morte não foi no Nível 1', R.calcular(d).penalidadeMorte === 0);
  const r3 = R.aplicarMorte(d, { missoes: 2, marco: 1 });
  confere('Morte no Nível 1 (ainda não definitiva): −2 e continua Nível 1', !r3.erro && d.nivel === 1 && d.jogo.morte.nivel1 && !d.jogo.morte.definitiva && R.calcular(d).penalidadeMorte === -2 && R.contarMortes(d) === 3);
  const r4 = R.aplicarMorte(d, { missoes: 2, marco: 1 });
  confere('2ª Morte seguida no Nível 1: definitiva', !r4.erro && r4.definitiva && d.jogo.morte.definitiva && R.contarMortes(d) === 4 && d.nivel === 1);
  confere('Depois da definitiva não empilha mais', !!R.aplicarMorte(d, { missoes: 2, marco: 1 }).erro && R.contarMortes(d) === 4);
  confere('Morte definitiva não volta sozinha', !R.podeReverterMorte(d, { missoes: 9, marco: 10 }));
  const n = R.normalizar(JSON.parse(JSON.stringify(d)));
  confere('normalizar mantém a pilha e a marca definitiva', R.contarMortes(n) === 4 && n.jogo.morte.definitiva === true);
  R.reverterMorte(d);
  confere('Reverter desfaz só a mais recente (volta a ser Morte no Nível 1 comum)', R.contarMortes(d) === 3 && !d.jogo.morte.definitiva && d.jogo.morte.nivel1 && d.nivel === 1);
  R.reverterMorte(d); R.reverterMorte(d);
  confere('Reverter tudo devolve Nível 2 depois Nível 3 e o Atributo', d.nivel === 2 || d.nivel === 3);
  R.reverterMorte(d);
  confere('Pilha vazia: Nível 3 e Atributo de volta', !d.jogo.morte && d.nivel === 3 && d.atributos.FOR === forAntes, JSON.stringify([d.nivel, d.atributos.FOR]));
}

{
  // Pontos de Perícia na evolução (Níveis 4 e 8): só 1 ponto novo; o que já foi decidido não diminui.
  const base3 = R.normalizar({ ...base(), nivel: 3 });
  const foto = R.fotoBase(base3);
  const d = R.normalizar({ ...base3, nivel: 4, pericias: { ...base3.pericias } });
  confere('Nível 4 sem gastar o ponto é válido', R.validarEvolucao(d, foto).length === 0);
  d.pericias.luta = 2;
  confere('Nível 4 com 1 ponto é válido', R.validarEvolucao(d, foto).length === 0);
  d.pericias.atletismo = 1; d.pericias.fortitude = 1;
  confere('Nível 4 com pontos demais é recusado', R.validarEvolucao(d, foto).some((e) => /só \+1 Ponto/.test(e)));
  const d5 = R.normalizar({ ...base3, nivel: 4, pericias: { ...base3.pericias, luta: 0 } });
  confere('Perícia já treinada não diminui', R.validarEvolucao(d5, foto).some((e) => /não pode diminuir/.test(e)));
}

/* ---------- Servidor ---------- */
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
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-rea-'));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: (o) => !o.includes('.git') });
  fs.rmSync(path.join(copia, 'servidor', 'dados'), { recursive: true, force: true });
  fs.mkdirSync(path.join(copia, 'servidor', 'dados'));
  const filho = spawn('node', ['servidor/server.js'], { cwd: copia, env: { ...process.env, PORTA: String(PORTA) }, stdio: 'ignore' });
  await dorme(1000);
  try {
    const entrar = async (u) => (await req('POST', '/api/entrar', { usuario: u, senha: '1234' })).corpo.token;
    const tM = await entrar('Mestre'), tA = await entrar('Ana');
    const mesaId = (await req('POST', '/api/mesas', { nome: 'Mesa', limiteJogadores: 4, limiteNivel: 3 }, tM)).corpo.id;
    const codigo = (await req('GET', `/api/mesas/${mesaId}`, null, tM)).corpo.mesa.codigoFormatado;
    await req('POST', '/api/mesas/entrar', { codigo }, tA);
    await req('POST', `/api/mesas/${mesaId}/jogadores/Ana/aprovar`, {}, tM);
    const F = `/api/mesas/${mesaId}/fichas`;
    const id = (await req('POST', F, {}, tA)).corpo.id;
    await req('PUT', `${F}/${id}`, base(), tA);
    await req('POST', `${F}/${id}/solicitar`, {}, tA);
    await req('POST', `/api/mesas/${mesaId}/solicitacoes-fichas/${id}/aprovar`, {}, tM);
    const ver = async () => (await req('GET', `${F}/${id}`, null, tA)).corpo.ficha.dados;
    const salvarJogo = async (jogo) => req('PUT', `${F}/${id}`, { jogo, invBase: undefined }, tA);

    // Morte sem Reanimação fracassada é recusada.
    let r = await req('POST', `${F}/${id}/morte`, {}, tA);
    confere('Morte sem 3 Falhas é recusada (409)', r.status === 409, r.status);

    // 0 PV + 3 Falhas salvos → Morte registrada pelo servidor.
    let d = await ver();
    d.jogo.pv = 0; d.jogo.reanimacao = { tentativas: [{ ok: false }, { ok: false }, { ok: false }], acumulado: 0 };
    r = await salvarJogo(d.jogo);
    confere('Salvar jogo com 0 PV', r.status === 200, r.status);
    r = await req('POST', `${F}/${id}/morte`, {}, tA);
    confere('Morte registrada pelo servidor', r.status === 200 && r.corpo.dados.jogo.morte && r.corpo.dados.jogo.morte.nivel1, JSON.stringify(r.corpo).slice(0, 120));
    d = await ver();
    confere('Morte persistiu e Reanimação foi limpa', d.jogo.morte && !d.jogo.reanimacao);

    // A Morte não some ao salvar o jogo pelo cliente.
    d.jogo.morte = null;
    await salvarJogo(d.jogo);
    d = await ver();
    confere('Cliente não consegue apagar a Morte salvando a Ficha', !!d.jogo.morte);

    // Auto sem nova Missão: não reverte; Manual: reverte; Mestre também.
    r = await req('POST', `${F}/${id}/reverter-morte`, { modo: 'auto' }, tA);
    confere('Auto sem nova Missão não reverte', r.status === 200 && r.corpo.revertido === false);
    r = await req('POST', `/api/mesas/${mesaId}/configurar`, { missoes: 1 }, tM);
    confere('Mestre registra nova Missão', r.status === 200, r.status);
    r = await req('POST', `${F}/${id}/reverter-morte`, { modo: 'auto' }, tA);
    confere('Auto: com nova Missão a Morte reverte', r.status === 200 && r.corpo.revertido === true, JSON.stringify(r.corpo).slice(0, 80));
    d = await ver();
    d.jogo.pv = 0; d.jogo.reanimacao = { tentativas: [{ ok: false }, { ok: false }, { ok: false }], acumulado: 0 };
    await salvarJogo(d.jogo);
    await req('POST', `${F}/${id}/morte`, {}, tA);
    r = await req('POST', `${F}/${id}/reverter-morte`, { modo: 'manual' }, tA);
    confere('Reverter Morte (Manual) pelo Jogador', r.status === 200 && r.corpo.revertido === true);
    d = await ver();
    confere('Ficha sem Morte depois de reverter', !d.jogo.morte);

    // Mestre reverte um erro.
    d.jogo.pv = 0; d.jogo.reanimacao = { tentativas: [{ ok: false }, { ok: false }, { ok: false }], acumulado: 0 };
    await salvarJogo(d.jogo);
    await req('POST', `${F}/${id}/morte`, {}, tA);
    r = await req('POST', `${F}/${id}/reverter-morte`, {}, tM);
    confere('Mestre pode reverter a Morte', r.status === 200 && r.corpo.revertido === true);
    confere('Mestre NÃO recebe os dados da Ficha ao reverter', r.corpo.dados === undefined && !JSON.stringify(r.corpo).includes('itens'), Object.keys(r.corpo).join(','));
    r = await req('POST', `${F}/${id}/morte`, {}, tM);
    confere('Mestre não registra Morte', r.status === 403 || r.status === 404, r.status);

    // Mortes empilhadas: 2ª Morte seguida no Nível 1 é definitiva; só o Mestre reverte, uma por vez.
    const morrer = async () => {
      const dd = await ver();
      dd.jogo.pv = 0; dd.jogo.reanimacao = { tentativas: [{ ok: false }, { ok: false }, { ok: false }], acumulado: 0 };
      await salvarJogo(dd.jogo);
      return req('POST', `${F}/${id}/morte`, {}, tA);
    };
    r = await morrer();
    confere('1ª Morte no Nível 1 (−2, não definitiva)', r.status === 200 && r.corpo.dados.jogo.morte.nivel1 && !r.corpo.dados.jogo.morte.definitiva);
    r = await morrer();
    confere('2ª Morte com a 1ª registrada é aceita e é definitiva', r.status === 200 && r.corpo.dados.jogo.morte.definitiva && !!r.corpo.dados.jogo.morte.anterior, r.status + ' ' + JSON.stringify(r.corpo).slice(0, 100));
    let proj = (await req('GET', `/api/painel-mestre/${mesaId}/fichas`, null, tM)).corpo;
    const pf = (proj.fichas || []).find((x) => x.id === id);
    confere('Painel do Mestre vê Morte definitiva e total 2 (sem o conteúdo)', pf && pf.morte && pf.morte.definitiva === true && pf.morte.total === 2 && !JSON.stringify(pf.morte).includes('antes'), JSON.stringify(pf && pf.morte));
    r = await morrer();
    confere('Depois da definitiva não registra outra', r.status === 409, r.status);
    r = await req('POST', `${F}/${id}/reverter-morte`, { modo: 'manual' }, tA);
    confere('Jogador não reverte Morte definitiva (manual)', r.status === 409, r.status);
    await req('POST', `/api/mesas/${mesaId}/configurar`, { missoes: 5 }, tM);
    r = await req('POST', `${F}/${id}/reverter-morte`, { modo: 'auto' }, tA);
    confere('Jogador não reverte Morte definitiva (auto)', r.status === 409, r.status);
    r = await req('POST', `${F}/${id}/reverter-morte`, {}, tM);
    confere('Mestre reverte uma Morte (a definitiva)', r.status === 200 && r.corpo.revertido === true);
    d = await ver();
    confere('Ficou 1 Morte (no Nível 1), não definitiva', d.jogo.morte && d.jogo.morte.nivel1 && !d.jogo.morte.definitiva && !d.jogo.morte.anterior);
    r = await req('POST', `${F}/${id}/reverter-morte`, { modo: 'manual' }, tA);
    confere('Jogador reverte a restante (manual)', r.status === 200 && r.corpo.revertido === true && !r.corpo.dados.jogo.morte);
    await req('POST', `/api/mesas/${mesaId}/configurar`, { missoes: 1 }, tM);

    // Efeitos do Mestre espelhados na Ficha (e removidos).
    const C = `/api/painel-mestre/${mesaId}/combate`;
    const atual = (await req('GET', C, null, tM)).corpo.combate;
    const part = { id: 'p1', nome: 'Ana', tipo: 'personagem', fichaId: id, agi: 2, bonusIniciativa: 2, d20: 0, condicoes: [{ id: 'c1', tipo: 'progressao', nome: 'Nível Negativo', rodadas: 0, duracao: 'até recuperar', observacao: 'x' }] };
    r = await req('PUT', C, { ...atual, participantes: [part] }, tM);
    confere('Combate com efeito aceito', r.status === 200, r.status + ' ' + JSON.stringify(r.corpo).slice(0, 150));
    d = await ver();
    confere('Efeito do Mestre aparece na Ficha', (d.jogo.efeitosMestre || []).some((e) => e.nome === 'Nível Negativo'));
    const v2 = (await req('GET', C, null, tM)).corpo.combate;
    await req('PUT', C, { ...v2, participantes: [{ ...part, condicoes: [] }] }, tM);
    d = await ver();
    confere('Mestre remove o efeito e some da Ficha', (d.jogo.efeitosMestre || []).length === 0);
    await req('PUT', C, { ...(await req('GET', C, null, tM)).corpo.combate, participantes: [part] }, tM);
    d = await ver();
    confere('Efeito reaplicado', (d.jogo.efeitosMestre || []).length === 1);
    await req('PUT', C, { ...(await req('GET', C, null, tM)).corpo.combate, participantes: [] }, tM);
    d = await ver();
    confere('Sair do combate NÃO remove o efeito da Ficha', (d.jogo.efeitosMestre || []).length === 1);
    await req('PUT', C, { ...(await req('GET', C, null, tM)).corpo.combate, participantes: [{ ...part, condicoes: [] }] }, tM);
    d = await ver();
    confere('Removido de novo pelo Mestre', (d.jogo.efeitosMestre || []).length === 0);
    // Jogador não consegue gravar efeitos por conta própria.
    d.jogo.efeitosMestre = [{ id: 'x', nome: 'Falso' }];
    await salvarJogo(d.jogo);
    d = await ver();
    confere('Cliente não grava efeitos do Mestre', (d.jogo.efeitosMestre || []).length === 0);

    // Painel do Mestre vê só o fato da Morte.
    const painel = await req('GET', `/api/painel-mestre/${mesaId}/fichas`, null, tM);
    confere('Projeção do Mestre traz "morte" (null sem Morte)', painel.status === 200 && painel.corpo.fichas[0] && painel.corpo.fichas[0].morte === null, JSON.stringify(painel.corpo).slice(0, 150));

    // Itens do Mestre no Baú: o Jogador recebe uma cópia (texto + imagem) que o Mestre não controla mais.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const up = await new Promise((resolve, reject) => {
      const q = http.request({ hostname: 'localhost', port: PORTA, path: `/api/mesas/${mesaId}/arquivos`, method: 'POST',
        headers: { Authorization: `Bearer ${tM}`, 'Content-Type': 'image/png', 'Content-Length': png.length, 'X-File-Name': 'chave.png' } }, (res) => {
        let t = ''; res.on('data', (x) => { t += x; }); res.on('end', () => resolve({ status: res.statusCode, corpo: JSON.parse(t) }));
      });
      q.on('error', reject); q.write(png); q.end();
    });
    confere('Mestre envia a imagem do item', up.status === 201, up.status);
    const imagemUrl = up.corpo.url;
    const BAU = `/api/mesas/${mesaId}/bau`;
    r = await req('POST', `${BAU}/adicionar`, { tipo: 'item', item: { nome: 'Chave Misteriosa', espacos: 1, especial: { origemId: 'item-chave-1', descricao: 'Abre a sala 3.', imagemUrl } } }, tM);
    confere('Mestre põe item criado por ele no Baú', r.status === 200 && r.corpo.bau.itens.length === 1 && r.corpo.bau.itens[0].nome === 'Chave Misteriosa', r.status);
    const entradaId = r.corpo.bau.itens[0].id;
    await req('POST', `${BAU}/pedir`, {}, tA);
    await req('POST', `${BAU}/decidir`, { usuario: 'Ana', permitir: true }, tM);
    let img = await req('GET', imagemUrl, null, tA);
    confere('Antes de retirar o Jogador não vê a imagem (404)', img.status === 404, img.status);
    r = await req('POST', `${BAU}/retirar`, { fichaId: id, entradaId }, tA);
    confere('Ana retira o item do Mestre', r.status === 200, r.status + JSON.stringify(r.corpo).slice(0, 100));
    d = await ver();
    const chave = d.itens.find((i) => i.nome === 'Chave Misteriosa');
    confere('A cópia (texto e imagem) está na Ficha da Ana', chave && chave.especial && chave.especial.descricao === 'Abre a sala 3.' && chave.especial.imagemUrl === imagemUrl);
    img = await req('GET', imagemUrl, null, tA);
    confere('Depois de retirar, a imagem abre para Ana mesmo sem publicação', img.status === 200, img.status);
    // O Mestre apaga o original do Baú/Painel: a cópia da Ana continua.
    d = await ver();
    // O Mestre apaga o item original: as cópias saem das Fichas e do Baú.
    r = await req('POST', `${BAU}/adicionar`, { tipo: 'item', item: { nome: 'Chave Misteriosa', espacos: 1, especial: { origemId: 'item-chave-1', descricao: 'Abre a sala 3.', imagemUrl } } }, tM);
    confere('Outra cópia no Baú', r.status === 200 && r.corpo.bau.itens.length === 1);
    const CONT = `/api/painel-mestre/${mesaId}/conteudo`;
    let cont = (await req('GET', CONT, null, tM)).corpo.conteudo;
    r = await req('PUT', CONT, { ...cont, itens: [{ id: 'item-chave-1', nome: 'Chave Misteriosa', categoria: '', descricao: 'x', efeito: '', espacos: 1, imagemUrl: '', visivel: false }, { id: 'item-outro', nome: 'Outro', categoria: '', descricao: '', efeito: '', espacos: 1, imagemUrl: '', visivel: false }] }, tM);
    confere('Mestre guarda os itens originais', r.status === 200, r.status);
    d = await ver();
    confere('Enquanto o original existe a cópia fica', d.itens.some((i) => i.nome === 'Chave Misteriosa'));
    cont = (await req('GET', CONT, null, tM)).corpo.conteudo;
    r = await req('PUT', CONT, { ...cont, itens: cont.itens.filter((i) => i.id !== 'item-chave-1') }, tM);
    confere('Mestre apaga o original', r.status === 200, r.status);
    d = await ver();
    confere('A cópia sai da Ficha da Ana', !d.itens.some((i) => i.nome === 'Chave Misteriosa'));
    r = await req('GET', BAU, null, tM);
    confere('A cópia sai do Baú', r.corpo.bau.itens.length === 0);

    // Backup da Mesa leva a imagem de cópias que estão no Baú.
    r = await req('POST', `${BAU}/adicionar`, { tipo: 'item', item: { nome: 'Cartão', espacos: 1, especial: { origemId: 'x9', descricao: 'd', imagemUrl } } }, tM);
    const exp = await req('GET', `/api/mesas/${mesaId}/exportar`, null, tM);
    const bauExp = JSON.stringify(exp.corpo.bau);
    confere('Exportar: o Baú aponta para {MESA}', bauExp.includes('{MESA}/arquivos/') && !bauExp.includes('/api/mesas/'), bauExp.slice(0, 120));
    confere('Exportar: a imagem do Baú vai no pacote', exp.corpo.arquivos.length >= 1);
    const imp = await req('POST', `/api/mesas/${mesaId}/importar`, exp.corpo, tM);
    confere('Importar aceita o pacote', imp.status === 200, imp.status);
    const entradaCartao = (await req('GET', BAU, null, tM)).corpo.bau.itens.find((e) => e.nome === 'Cartão');
    await req('POST', `${BAU}/pedir`, {}, tA);
    await req('POST', `${BAU}/decidir`, { usuario: 'Ana', permitir: true }, tM);
    r = await req('POST', `${BAU}/retirar`, { fichaId: id, entradaId: entradaCartao && entradaCartao.id }, tA);
    console.log('retirar', r.status, JSON.stringify(r.corpo).slice(0, 120));
    d = await ver();
    const cartao = d.itens.find((i) => i.nome === 'Cartão');
    img = cartao && cartao.especial && cartao.especial.imagemUrl ? await req('GET', cartao.especial.imagemUrl, null, tA) : { status: 0 };
    confere('Depois de importar, a imagem do item do Baú abre', img.status === 200, cartao ? cartao.especial.imagemUrl : 'sem item');

    // Evolução em andamento + Morte na Ficha de origem: o envio é recusado.
    r = await req('POST', `${F}/${id}/evoluir`, {}, tA);
    if (r.status === 200 || r.status === 201) {
      const idEvo = r.corpo.id;
      d = await ver();
      d.jogo.pv = 0; d.jogo.reanimacao = { tentativas: [{ ok: false }, { ok: false }, { ok: false }], acumulado: 0 };
      await salvarJogo(d.jogo);
      await req('POST', `${F}/${id}/morte`, {}, tA);
      r = await req('POST', `${F}/${idEvo}/solicitar`, {}, tA);
      confere('Enviar evolução com Morte na origem é recusado (409)', r.status === 409, r.status + ' ' + JSON.stringify(r.corpo).slice(0, 100));
    } else confere('Evolução criada para o teste', false, r.status + ' ' + JSON.stringify(r.corpo).slice(0, 100));


    // Auditoria: arquivo importado não traz Morte/efeitos; Ficha com Morte não desativa nem duplica.
    const forjada = base();
    forjada.jogo.morte = { nivelAntes: 10, nivel1: false, antes: { nivel: 10, atributos: { FOR: 5, AGI: 5, VIG: 5, AST: 5 } } };
    forjada.jogo.efeitosMestre = [{ id: 'z', nome: 'Falso' }];
    r = await req('POST', F, { dados: forjada }, tA);
    const idForjada = r.corpo.id;
    confere('Ficha importada é criada', r.status === 201, r.status);
    const lida = (await req('GET', `${F}/${idForjada}`, null, tA)).corpo.ficha.dados;
    confere('Importar não traz Morte nem efeitos forjados', !lida.jogo.morte && (lida.jogo.efeitosMestre || []).length === 0);
    d = await ver();
    confere('A Ficha de teste continua com Morte registrada', !!d.jogo.morte);
    r = await req('POST', `${F}/${id}/desativar`, {}, tA);
    confere('Ficha com Morte não pode ser desativada (409)', r.status === 409, r.status);
    r = await req('POST', `${F}/${id}/duplicar`, {}, tA);
    confere('Ficha com Morte não pode ser duplicada (409)', r.status === 409, r.status);
  } catch (e) {
    console.error(e);
    falhas++;
  } finally {
    filho.kill();
    fs.rmSync(copia, { recursive: true, force: true });
  }
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
  process.exit(falhas ? 1 : 0);
})();
