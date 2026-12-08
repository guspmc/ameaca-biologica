'use strict';
/*
 * Testes do Baú Compartilhado (servidor/bau.js + rotas /api/mesas/:id/bau).
 * Sobe um servidor em porta isolada, cria uma Mesa com dois Jogadores de Ficha Ativa e percorre o fluxo do Baú.
 */
const R = require('../app/js/regras.js');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORTA = 3472;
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
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-bau-'));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: (o) => !o.includes('.git') });
  fs.rmSync(path.join(copia, 'servidor', 'dados'), { recursive: true, force: true });
  fs.mkdirSync(path.join(copia, 'servidor', 'dados'));
  const filho = spawn('node', ['servidor/server.js'], { cwd: copia, env: { ...process.env, PORTA: String(PORTA) }, stdio: 'ignore' });
  await dorme(1000);
  try {
    const entrar = async (u) => (await req('POST', '/api/entrar', { usuario: u, senha: '1234' })).corpo.token;
    const tM = await entrar('Mestre'), tA = await entrar('Ana'), tB = await entrar('Bia'), tC = await entrar('Caio');
    const mesaId = (await req('POST', '/api/mesas', { nome: 'Mesa do Baú', limiteJogadores: 4, limiteNivel: 1 }, tM)).corpo.id;
    const codigo = (await req('GET', `/api/mesas/${mesaId}`, null, tM)).corpo.mesa.codigoFormatado;
    for (const [nome, tok] of [['Ana', tA], ['Bia', tB]]) {
      await req('POST', '/api/mesas/entrar', { codigo }, tok);
      await req('POST', `/api/mesas/${mesaId}/jogadores/${nome}/aprovar`, {}, tM);
    }
    await req('POST', '/api/mesas/entrar', { codigo }, tC); // Caio fica pendente

    const dados = {
      nome: 'Teste', conceito: 'x', origem: 'policial', origemTreino: 'pontaria', classe: 'agente', nivel: 1,
      atributos: { FOR: 3, AGI: 2, VIG: 1, AST: 1 }, pericias: { furtividade: 1, reflexos: 1, percepcao: 1, luta: 1 },
      habilidades: ['rolamento'], equipamentoInicial: 'A', itens: R.equipamentoInicial('agente', 'A').itens,
    };
    async function fichaAtiva(tok, nome) {
      const id = (await req('POST', `/api/mesas/${mesaId}/fichas`, {}, tok)).corpo.id;
      await req('PUT', `/api/mesas/${mesaId}/fichas/${id}`, { ...dados, nome }, tok);
      await req('POST', `/api/mesas/${mesaId}/fichas/${id}/solicitar`, {}, tok);
      await req('POST', `/api/mesas/${mesaId}/solicitacoes-fichas/${id}/aprovar`, {}, tM);
      return id;
    }
    const fA = await fichaAtiva(tA, 'Ana'), fB = await fichaAtiva(tB, 'Bia');
    const ficha = async (tok, id) => (await req('GET', `/api/mesas/${mesaId}/fichas/${id}`, null, tok)).corpo.ficha.dados;
    const bauUrl = (acao) => `/api/mesas/${mesaId}/bau${acao ? '/' + acao : ''}`;

    // ---- Acesso
    let r = await req('GET', bauUrl(), null, tA);
    confere('Antes de pedir: acesso "nenhum" e sem itens', r.corpo.bau.acesso === 'nenhum' && !r.corpo.bau.itens);
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'item', indice: 0, nome: 'x' }, tA);
    confere('Sem permissão não envia (403)', r.status === 403);
    r = await req('POST', bauUrl('pedir'), {}, tC);
    confere('Jogador não aprovado na Mesa não pede (403)', r.status === 403);
    r = await req('POST', bauUrl('pedir'), {}, tM);
    confere('Mestre não precisa pedir (409)', r.status === 409);
    r = await req('POST', bauUrl('pedir'), {}, tA);
    confere('Ana pede: pendente', r.status === 200 && r.corpo.bau.acesso === 'pendente');
    r = await req('GET', bauUrl(), null, tM);
    confere('Mestre vê o pedido de Ana', r.corpo.bau.permissoes.some((p) => p.usuario === 'Ana' && p.estado === 'pendente'));
    r = await req('POST', bauUrl('decidir'), { usuario: 'Ana', permitir: true }, tB);
    confere('Jogador não decide (403)', r.status === 403);
    r = await req('POST', bauUrl('decidir'), { usuario: 'Ana', permitir: false }, tM);
    confere('Mestre nega', r.status === 200);
    r = await req('GET', bauUrl(), null, tA);
    confere('Ana vê "negado"', r.corpo.bau.acesso === 'negado');
    r = await req('POST', bauUrl('pedir'), {}, tA);
    confere('Sem limite de pedidos: Ana pede de novo', r.corpo.bau.acesso === 'pendente');
    await req('POST', bauUrl('decidir'), { usuario: 'Ana', permitir: true }, tM);
    r = await req('GET', bauUrl(), null, tA);
    confere('Ana permitida vê o Baú vazio', r.corpo.bau.acesso === 'permitido' && r.corpo.bau.itens.length === 0);

    // ---- Enviar e Retirar
    const antes = await ficha(tA, fA);
    const idx = antes.itens.findIndex((i) => /Erva/.test(i.nome));
    const idxHat = antes.itens.findIndex((i) => i.deClasse && i.ref === 'hatchet');
    confere('Ficha Ativa do Agente já tem o Hatchet de Classe (sem Espaços)', idxHat >= 0 && antes.itens[idxHat].espacos === 0);
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'item', indice: idxHat, nome: antes.itens[idxHat].nome }, tA);
    confere('Item de Classe não vai para o Baú (409)', r.status === 409 && (await ficha(tA, fA)).itens.some((i) => i.deClasse));
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'item', indice: idx, nome: 'Outro nome' }, tA);
    confere('Índice desatualizado é recusado (409)', r.status === 409);
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'item', indice: idx, nome: antes.itens[idx].nome }, tA);
    confere('Ana envia a Erva ao Baú', r.status === 200 && r.corpo.bau.itens.length === 1 && r.corpo.ficha.itens.length === antes.itens.length - 1);
    const depois = await ficha(tA, fA);
    confere('A Ficha salva perdeu o item', depois.itens.length === antes.itens.length - 1 && !depois.itens.some((i) => /Erva/.test(i.nome)));
    confere('Jogador não vê descrição nem marca de infinito', !('descricao' in r.corpo.bau.itens[0]) && !('infinito' in r.corpo.bau.itens[0]));
    const entradaId = r.corpo.bau.itens[0].id;

    await req('POST', bauUrl('pedir'), {}, tB);
    await req('POST', bauUrl('decidir'), { usuario: 'Bia', permitir: true }, tM);
    r = await req('POST', bauUrl('retirar'), { fichaId: fB, entradaId }, tB);
    confere('Bia retira a Erva para o Inventário', r.status === 200 && r.corpo.ficha.itens.some((i) => /Erva/.test(i.nome)) && r.corpo.bau.itens.length === 0);
    r = await req('POST', bauUrl('retirar'), { fichaId: fA, entradaId }, tA);
    confere('Ana não pega o mesmo item de novo (409)', r.status === 409);

    // ---- Itens do Mestre (infinitos) e Espaços
    r = await req('POST', bauUrl('adicionar'), { tipo: 'municao', municao: '9mm', qtd: 30, infinito: true }, tA);
    confere('Jogador não adiciona ao Baú (403)', r.status === 403);
    r = await req('POST', bauUrl('adicionar'), { tipo: 'municao', municao: '9mm', qtd: 30, infinito: true }, tM);
    confere('Mestre põe munição infinita', r.status === 200 && r.corpo.bau.itens[0].infinito === true);
    const infId = r.corpo.bau.itens[0].id;
    r = await req('GET', bauUrl(), null, tB);
    confere('Bia vê a munição sem marca de infinito', r.corpo.bau.itens.length === 1 && !('infinito' in r.corpo.bau.itens[0]) && /9 mm ×30/.test(r.corpo.bau.itens[0].nome), JSON.stringify(r.corpo.bau.itens));
    r = await req('POST', bauUrl('retirar'), { fichaId: fB, entradaId: infId }, tB);
    confere('Bia retira 30 de 9 mm', r.status === 200 && r.corpo.ficha.municoes['9mm'] === 30);
    r = await req('POST', bauUrl('retirar'), { fichaId: fB, entradaId: infId }, tB);
    confere('A munição infinita continua no Baú', r.status === 200 && r.corpo.bau.itens.length === 1 && r.corpo.ficha.municoes['9mm'] === 60);
    // Lota o Inventário de Bia: itens livres de 1 Espaço até o limite
    const lotar = await req('POST', bauUrl('adicionar'), { tipo: 'item', item: { nome: 'Pedra', espacos: 1 } }, tM);
    const pedra = lotar.corpo.bau.itens.find((i) => i.nome === 'Pedra').id;
    let ultimo = null;
    for (let i = 0; i < 8; i++) { ultimo = await req('POST', bauUrl('adicionar'), { tipo: 'item', item: { nome: 'Pedra ' + i, espacos: 1 } }, tM); }
    let recusou = null;
    for (const e of ultimo.corpo.bau.itens.filter((x) => /Pedra/.test(x.nome))) {
      const x = await req('POST', bauUrl('retirar'), { fichaId: fB, entradaId: e.id }, tB);
      if (x.status === 409) { recusou = x; break; }
    }
    confere('Inventário cheio: Retirar recusa (409) e o item fica no Baú', !!recusou && /Espaço/.test(recusou.corpo.erro));
    const baulivre = await req('GET', bauUrl(), null, tM);
    confere('Mestre vê só as 3 últimas movimentações, com horário', baulivre.corpo.bau.historico.length === 3 && !!baulivre.corpo.bau.historico[0].quando);
    r = await req('POST', bauUrl('remover'), { entradaId: infId }, tM);
    confere('Mestre remove a munição infinita', r.status === 200 && !r.corpo.bau.itens.some((i) => i.id === infId));

    // ---- Moedas
    await req('PUT', `/api/mesas/${mesaId}/fichas/${fA}`, { moedas: 5 }, tA);
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'moedas', qtd: 9 }, tA);
    confere('Não envia mais Moedas do que tem (409)', r.status === 409);
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'moedas', qtd: 3 }, tA);
    confere('Envia 3 Moedas', r.status === 200 && r.corpo.ficha.moedas === 2);

    // ---- Retirar parte de uma pilha (v0.18)
    r = await req('POST', bauUrl('adicionar'), { tipo: 'moedas', qtd: 6 }, tM);
    const pilhaMoedas = r.corpo.bau.itens.filter((i) => i.tipo === 'moedas').pop();
    confere('Mestre põe 6 Moedas e a visão traz qtd e porEspaco', !!pilhaMoedas && pilhaMoedas.qtd === 6 && pilhaMoedas.porEspaco === 3);
    r = await req('POST', bauUrl('retirar'), { fichaId: fA, entradaId: pilhaMoedas.id, qtd: 0 }, tA);
    confere('Quantidade zero é recusada (409)', r.status === 409);
    r = await req('POST', bauUrl('retirar'), { fichaId: fA, entradaId: pilhaMoedas.id, qtd: 7 }, tA);
    confere('Quantidade maior que a pilha é recusada (409)', r.status === 409);
    r = await req('POST', bauUrl('retirar'), { fichaId: fA, entradaId: pilhaMoedas.id, qtd: 2 }, tA);
    const sobrou = r.corpo.bau && r.corpo.bau.itens.find((i) => i.id === pilhaMoedas.id);
    confere('Ana retira 2 de 6 Moedas: 4 ficam no Baú', r.status === 200 && r.corpo.ficha.moedas === 4 && !!sobrou && sobrou.qtd === 4, JSON.stringify(r.corpo).slice(0, 160));
    r = await req('POST', bauUrl('retirar'), { fichaId: fA, entradaId: pilhaMoedas.id }, tA);
    confere('Sem quantidade, leva a pilha toda (compatível com antes)', r.status === 200 && r.corpo.ficha.moedas === 8 && !r.corpo.bau.itens.some((i) => i.id === pilhaMoedas.id));

    // ---- Log completo no servidor (um arquivo por Mesa e por login do Mestre)
    const pastaLogs = path.join(copia, 'servidor', 'dados', 'logs');
    const arquivosLog = fs.existsSync(pastaLogs) ? fs.readdirSync(pastaLogs).filter((n) => n.startsWith('bau-' + mesaId)) : [];
    const textoLog = arquivosLog.length ? fs.readFileSync(path.join(pastaLogs, arquivosLog[0]), 'utf8') : '';
    confere('Log do Baú gravado no servidor com todas as movimentações', arquivosLog.length === 1 && textoLog.split('\n').filter(Boolean).length > 10 && /Ana retirou Moedas Antigas ×2/.test(textoLog), arquivosLog.join(','));

    // ---- Fechar
    r = await req('POST', bauUrl('fechar'), {}, tA);
    confere('Jogador não fecha o Baú (403)', r.status === 403);
    r = await req('POST', bauUrl('fechar'), {}, tM);
    confere('Mestre fecha o Baú', r.status === 200 && r.corpo.bau.permissoes.length === 0);
    r = await req('GET', bauUrl(), null, tB);
    confere('Bia perdeu o acesso (lista de pedidos limpa)', r.corpo.bau.acesso === 'nenhum' && !r.corpo.bau.itens);
    r = await req('POST', bauUrl('retirar'), { fichaId: fB, entradaId: pedra }, tB);
    confere('Depois de fechado, Retirar é recusado (403)', r.status === 403);

    // ---- Exportar Mesa / Importar Mesa (conteúdo do Painel, Mapas, Baú e anexos)
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const subir = await new Promise((resolve, reject) => {
      const q = http.request({ hostname: 'localhost', port: PORTA, path: `/api/mesas/${mesaId}/arquivos`, method: 'POST',
        headers: { Authorization: `Bearer ${tM}`, 'Content-Type': 'image/png', 'X-File-Name': 'mapa.png', 'Content-Length': png.length } }, (res) => {
        let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => resolve(JSON.parse(t)));
      });
      q.on('error', reject); q.end(png);
    });
    const cont0 = (await req('GET', `/api/painel-mestre/${mesaId}/conteudo`, null, tM)).corpo.conteudo;
    r = await req('PUT', `/api/painel-mestre/${mesaId}/conteudo`, { ...cont0, anotacoes: 'Segredo do porão',
      mapas: [{ titulo: 'Térreo', descricao: 'Planta', arquivoUrl: subir.url, visivel: true }, { titulo: 'Porão', arquivoUrl: '', visivel: false }],
      itens: [{ nome: 'Chave', categoria: 'Chave', descricao: 'Abre o porão', efeito: '', espacos: 0, imagemUrl: subir.url, visivel: false }] }, tM);
    confere('Conteúdo com Mapas salvo (200)', r.status === 200 && r.corpo.conteudo.mapas.length === 2, JSON.stringify(r.corpo).slice(0, 120));
    r = await req('GET', `/api/mesas/${mesaId}/publicacoes`, null, tA);
    confere('Jogador vê só o Mapa publicado', r.corpo.mapas.length === 1 && r.corpo.mapas[0].titulo === 'Térreo');
    r = await req('GET', subir.url, null, tA);
    confere('Jogador abre o arquivo do Mapa publicado', r.status === 200);
    r = await req('GET', `/api/mesas/${mesaId}/exportar`, null, tA);
    confere('Jogador não exporta a Mesa (403)', r.status === 403);
    const exp = await req('GET', `/api/mesas/${mesaId}/exportar`, null, tM);
    confere('Exportar Mesa traz conteúdo, Baú e anexo', exp.status === 200 && exp.corpo.ab === 'mesa-ameaca-biologica' && exp.corpo.bau.length >= 1
      && exp.corpo.arquivos.length === 1 && exp.corpo.conteudo.anotacoes === 'Segredo do porão' && JSON.stringify(exp.corpo.conteudo).includes('{MESA}/arquivos/'));
    // Outra Mesa recebe o pacote
    const mesa2 = (await req('POST', '/api/mesas', { nome: 'Cópia', limiteJogadores: 3, limiteNivel: 1 }, tM)).corpo.id;
    r = await req('POST', `/api/mesas/${mesa2}/importar`, { ab: 'outra-coisa' }, tM);
    confere('Arquivo que não é de Mesa é recusado (400)', r.status === 400);
    r = await req('POST', `/api/mesas/${mesa2}/importar`, exp.corpo, tA);
    confere('Quem não é Mestre da Mesa não importa (403/404)', [403, 404].includes(r.status));
    r = await req('POST', `/api/mesas/${mesa2}/importar`, exp.corpo, tM);
    confere('Importar Mesa (200)', r.status === 200 && r.corpo.anexos === 1, JSON.stringify(r.corpo).slice(0, 150));
    const c2 = (await req('GET', `/api/painel-mestre/${mesa2}/conteudo`, null, tM)).corpo.conteudo;
    confere('Conteúdo importado (anotação, Mapas, item)', c2.anotacoes === 'Segredo do porão' && c2.mapas.length === 2 && c2.itens[0].nome === 'Chave');
    confere('Anexos apontam para a nova Mesa', c2.mapas[0].arquivoUrl.startsWith(`/api/mesas/${mesa2}/arquivos/`) && c2.itens[0].imagemUrl === c2.mapas[0].arquivoUrl);
    r = await req('GET', c2.mapas[0].arquivoUrl, null, tM);
    confere('O anexo importado abre na nova Mesa', r.status === 200);
    r = await req('GET', `/api/mesas/${mesa2}/bau`, null, tM);
    confere('Baú importado na nova Mesa', r.corpo.bau.itens.length === exp.corpo.bau.length && r.corpo.bau.permissoes.length === 0);

    // ---- Auditoria v0.14
    // JSON malformado numa rota do Baú não derruba o servidor
    await new Promise((resolve) => {
      const pedido = http.request({ hostname: 'localhost', port: PORTA, path: bauUrl('pedir'), method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tA}` } }, (res) => { res.resume(); res.on('end', resolve); });
      pedido.on('error', resolve); pedido.write('{malformado'); pedido.end();
    });
    r = await req('GET', '/api/status');
    confere('JSON malformado no Baú não derruba o servidor', r.status === 200);
    // O Jogador não lê "infinito" nem decisões de acesso pelo "última alteração"
    await req('POST', bauUrl('pedir'), {}, tA);
    await req('POST', bauUrl('decidir'), { usuario: 'Ana', permitir: true }, tM);
    await req('POST', bauUrl('adicionar'), { tipo: 'municao', municao: '9mm', qtd: 30, infinito: true }, tM);
    r = await req('GET', bauUrl(), null, tA);
    confere('Jogador não vê "infinito" na última alteração', r.corpo.bau.ultima && !/infinit|Permitiu|Negou/i.test(JSON.stringify(r.corpo.bau.ultima)));
    // Item sem nome não é enviado nem some da Ficha
    const dBefore = await ficha(tA, fA);
    // Importar com conteúdo nulo é recusado e não deixa anexos novos
    r = await req('POST', `/api/mesas/${mesa2}/importar`, { ab: 'mesa-ameaca-biologica', versao: 1, conteudo: null }, tM);
    confere('Importar com conteúdo nulo é recusado (400)', r.status === 400);
    r = await req('POST', `/api/mesas/${mesa2}/importar`, { ...exp.corpo, mesa: { missoes: 'abc' } }, tM);
    confere('Importar com progressão inválida é recusado (400) e nada muda', r.status === 400
      && (await req('GET', `/api/painel-mestre/${mesa2}/conteudo`, null, tM)).corpo.conteudo.mapas.length === 2);
    // URL externa que imita o caminho interno é descartada (não vaza o token de sessão)
    let cx = (await req('GET', `/api/painel-mestre/${mesaId}/conteudo`, null, tM)).corpo.conteudo;
    cx.itens = [{ id: 'x1', nome: 'Isca', imagemUrl: `http://atacante.example/api/mesas/${mesaId}/arquivos/` + '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12) + '.png' }];
    r = await req('PUT', `/api/painel-mestre/${mesaId}/conteudo`, cx, tM);
    confere('URL externa com caminho da API é descartada', r.status === 200 && r.corpo.conteudo.itens[0].imagemUrl === '');
    // Salvamento atrasado não devolve item que já saiu (Inventário velho é ignorado)
    const dA0 = await ficha(tA, fA);
    const velho = JSON.stringify([dA0.itens, dA0.moedas, dA0.municoes]);
    await req('POST', bauUrl('decidir'), { usuario: 'Ana', permitir: true }, tM);
    r = await req('POST', bauUrl('enviar'), { fichaId: fA, tipo: 'item', indice: 0, nome: dA0.itens[0].nome }, tA);
    const dA1 = await ficha(tA, fA);
    confere('Enviar tirou o item da Ficha', r.status === 200 && dA1.itens.length === dA0.itens.length - 1);
    r = await req('PUT', `/api/mesas/${mesaId}/fichas/${fA}`, { jogo: { ...dA1.jogo, pv: 1 }, itens: dA0.itens, moedas: dA0.moedas, municoes: dA0.municoes, invBase: velho }, tA);
    const dA2 = await ficha(tA, fA);
    confere('Salvamento atrasado: Inventário velho é ignorado, PV vale', r.status === 200 && r.corpo.desatualizada === true && dA2.itens.length === dA1.itens.length && dA2.jogo.pv === 1);
    r = await req('PUT', `/api/mesas/${mesaId}/fichas/${fA}`, { jogo: dA2.jogo, itens: dA2.itens, moedas: dA2.moedas, municoes: dA2.municoes, invBase: r.corpo.invBase }, tA);
    confere('Salvamento em dia continua valendo', r.status === 200 && !r.corpo.desatualizada);
    // Quem é removido da Mesa perde a permissão do Baú
    await req('POST', bauUrl('decidir'), { usuario: 'Bia', permitir: true }, tM).catch(() => {});
    await req('POST', bauUrl('pedir'), {}, tB);
    await req('POST', bauUrl('decidir'), { usuario: 'Bia', permitir: true }, tM);
    r = await req('GET', bauUrl(), null, tB);
    const tinha = r.corpo.bau.acesso === 'permitido';
    await req('POST', `/api/mesas/${mesaId}/jogadores/Bia/remover`, {}, tM);
    await req('POST', '/api/mesas/entrar', { codigo }, tB);
    await req('POST', `/api/mesas/${mesaId}/jogadores/Bia/aprovar`, {}, tM);
    r = await req('GET', bauUrl(), null, tB);
    confere('Removido e reaprovado: o Baú volta a exigir permissão', tinha && r.corpo.bau.acesso === 'nenhum', JSON.stringify(r.corpo.bau).slice(0, 80));
  } catch (e) {
    console.error(e);
    falhas++;
  } finally {
    filho.kill();
    fs.rmSync(copia, { recursive: true, force: true });
  }
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nBaú: tudo OK');
  process.exit(falhas ? 1 : 0);
})();
