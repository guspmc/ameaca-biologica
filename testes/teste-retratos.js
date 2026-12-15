'use strict';
/* v0.25: retratos das personagens (imagem 9:16 só estética). Servidor real em porta isolada. */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const R = require('../app/js/regras.js');

const PORTA = 3476;
const RAIZ = path.join(__dirname, '..');
let falhas = 0;
const confere = (nome, ok, detalhe = '') => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}${detalhe ? ' -> ' + detalhe : ''}`); if (!ok) falhas++; };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

function req(metodo, caminho, corpo, token, bruto, mime) {
  return new Promise((resolve, reject) => {
    const envio = bruto || (corpo != null ? Buffer.from(JSON.stringify(corpo)) : null);
    const headers = { 'Content-Type': bruto ? (mime || 'image/png') : 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (envio) headers['Content-Length'] = envio.length;
    const q = http.request({ hostname: 'localhost', port: PORTA, path: caminho, method: metodo, headers }, (res) => {
      const partes = []; res.on('data', (x) => partes.push(x));
      res.on('end', () => {
        const buf = Buffer.concat(partes);
        let corpoJson = null; try { corpoJson = JSON.parse(buf.toString()); } catch { /* binário */ }
        resolve({ status: res.statusCode, corpo: corpoJson, buf, tipo: res.headers['content-type'] });
      });
    });
    q.on('error', reject);
    if (envio) q.write(envio);
    q.end();
  });
}

(async () => {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-retratos-'));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: (o) => !o.includes('.git') });
  fs.rmSync(path.join(copia, 'servidor', 'dados'), { recursive: true, force: true });
  fs.mkdirSync(path.join(copia, 'servidor', 'dados'));
  const filho = spawn('node', ['servidor/server.js'], { cwd: copia, env: { ...process.env, PORTA: String(PORTA) }, stdio: 'ignore' });
  await dorme(1000);
  try {
    const entrar = async (u) => (await req('POST', '/api/entrar', { usuario: u, senha: '1234' })).corpo.token;
    const tM = await entrar('Mestre'), tA = await entrar('Ana'), tB = await entrar('Bia');
    const mesaId = (await req('POST', '/api/mesas', { nome: 'Mesa', limiteJogadores: 4, limiteNivel: 1 }, tM)).corpo.id;
    const codigo = (await req('GET', `/api/mesas/${mesaId}`, null, tM)).corpo.mesa.codigoFormatado;
    for (const [nome, tok] of [['Ana', tA], ['Bia', tB]]) {
      await req('POST', '/api/mesas/entrar', { codigo }, tok);
      await req('POST', `/api/mesas/${mesaId}/jogadores/${nome}/aprovar`, {}, tM);
    }
    const dados = {
      nome: 'Teste', conceito: 'x', origem: 'policial', origemTreino: 'pontaria', classe: 'agente', nivel: 1,
      atributos: { FOR: 3, AGI: 2, VIG: 1, AST: 1 }, pericias: { furtividade: 1, reflexos: 1, percepcao: 1, luta: 1 },
      habilidades: ['rolamento'], equipamentoInicial: 'A', itens: R.equipamentoInicial('agente', 'A').itens,
    };
    const F = (id, sufixo = '') => `/api/mesas/${mesaId}/fichas/${id}${sufixo}`;
    const rascunho = async (tok, nome) => {
      const id = (await req('POST', `/api/mesas/${mesaId}/fichas`, {}, tok)).corpo.id;
      await req('PUT', F(id), { ...dados, nome }, tok);
      return id;
    };
    const ativar = async (tok, id) => {
      await req('POST', F(id, '/solicitar'), {}, tok);
      await req('POST', `/api/mesas/${mesaId}/solicitacoes-fichas/${id}/aprovar`, {}, tM);
    };

    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x1a, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(20)]);
    const pasta = path.join(copia, 'servidor', 'dados', 'retratos', mesaId);

    const fA = await rascunho(tA, 'Ana');
    let r = await req('GET', F(fA, '/retrato'), null, tA);
    confere('Sem retrato: 404', r.status === 404, r.status);

    r = await req('PUT', F(fA, '/retrato'), null, tA, png, 'image/png');
    confere('Dono anexa o retrato (200)', r.status === 200 && r.corpo.retrato > 0, JSON.stringify(r.corpo));
    const v1 = r.corpo.retrato;
    r = await req('GET', F(fA, '/retrato'), null, tA);
    confere('Dono baixa a imagem igual à enviada', r.status === 200 && r.tipo === 'image/png' && r.buf.equals(png));
    confere('A Ficha do dono traz a versão do retrato', (await req('GET', F(fA), null, tA)).corpo.ficha.retrato === v1);
    confere('A lista do dono traz a versão do retrato', (await req('GET', `/api/mesas/${mesaId}/fichas`, null, tA)).corpo.fichas.find((x) => x.id === fA).retrato === v1);
    confere('O retrato não entra no JSON da Ficha', !JSON.stringify(fs.readFileSync(path.join(copia, 'servidor', 'dados', 'fichas.json'), 'utf8')).includes('iVBOR'));

    r = await req('GET', F(fA, '/retrato'), null, tB);
    confere('Outro Jogador não vê (403)', r.status === 403, r.status);
    r = await req('GET', F(fA, '/retrato'), null, tM);
    confere('Mestre não vê retrato de rascunho (403)', r.status === 403, r.status);
    r = await req('PUT', F(fA, '/retrato'), null, tB, png, 'image/png');
    confere('Outro Jogador não altera (403)', r.status === 403, r.status);
    r = await req('PUT', F(fA, '/retrato'), null, tM, png, 'image/png');
    confere('Mestre não altera (403)', r.status === 403, r.status);

    // Validações do arquivo
    r = await req('PUT', F(fA, '/retrato'), null, tA, Buffer.from('não sou imagem, mas estou tentando passar'), 'image/png');
    confere('Conteúdo que não é imagem é recusado (415)', r.status === 415, r.status);
    r = await req('PUT', F(fA, '/retrato'), null, tA, png, 'image/jpeg');
    confere('Tipo informado diferente do conteúdo é recusado (415)', r.status === 415, r.status);
    r = await req('PUT', F(fA, '/retrato'), null, tA, Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]), 'image/png');
    confere('Imagem acima de 1,5 MB é recusada (413)', r.status === 413, r.status);
    r = await req('GET', F(fA, '/retrato'), null, tA);
    confere('Falhas não estragam o retrato atual', r.status === 200 && r.buf.equals(png));

    // Troca por outro formato: o arquivo antigo some
    await dorme(5);
    r = await req('PUT', F(fA, '/retrato'), null, tA, webp, 'image/webp');
    confere('Troca por WebP (200) com nova versão', r.status === 200 && r.corpo.retrato > v1, JSON.stringify(r.corpo));
    confere('Só um arquivo por Ficha no disco', fs.readdirSync(pasta).length === 1 && fs.readdirSync(pasta)[0].endsWith('.webp'), fs.readdirSync(pasta).join());

    // Mestre vê retrato de Ficha Ativa (somente leitura)
    await ativar(tA, fA);
    r = await req('GET', F(fA, '/retrato'), null, tM);
    confere('Mestre vê o retrato de Ficha Ativa', r.status === 200 && r.tipo === 'image/webp' && r.buf.equals(webp), r.status);
    r = await req('GET', `/api/painel-mestre/${mesaId}/fichas`, null, tM);
    const resumo = (r.corpo.fichas || []).find((x) => x.id === fA);
    confere('Resumo do Mestre traz só a versão do retrato', resumo && resumo.retrato > 0 && !JSON.stringify(resumo).includes('UklGR'), JSON.stringify(resumo).slice(0, 80));
    r = await req('PUT', F(fA, '/retrato'), null, tA, png, 'image/png');
    confere('Dono troca o retrato mesmo com a Ficha Ativa', r.status === 200);

    // Duplicar leva o retrato; excluir apaga o arquivo
    r = await req('POST', F(fA, '/duplicar'), {}, tA);
    const cop = r.corpo.id;
    confere('Duplicar cria rascunho', r.status === 201 && !!cop);
    r = await req('GET', F(cop, '/retrato'), null, tA);
    confere('A cópia tem o mesmo retrato', r.status === 200 && r.buf.equals(png));
    confere('Dois arquivos no disco', fs.readdirSync(pasta).length === 2);
    r = await req('DELETE', F(cop, '/retrato'), null, tA);
    confere('Dono remove o retrato (200, versão nula)', r.status === 200 && r.corpo.retrato === null);
    confere('Retrato removido some do disco', fs.readdirSync(pasta).length === 1);
    r = await req('GET', F(cop, '/retrato'), null, tA);
    confere('Depois de remover: 404', r.status === 404);
    await req('PUT', F(cop, '/retrato'), null, tA, png, 'image/png');
    r = await req('DELETE', F(cop), null, tA);
    confere('Excluir a Ficha (200)', r.status === 200, r.status);
    confere('Excluir a Ficha apaga o retrato do disco', fs.readdirSync(pasta).length === 1);

    // Segurança do nome do arquivo (ids inválidos)
    r = await req('GET', F('../../x', '/retrato'), null, tA);
    confere('Id de Ficha inválido não chega ao disco', r.status >= 400 && r.status < 500, r.status);

    // Encerrar a Mesa apaga tudo
    r = await req('POST', `/api/mesas/${mesaId}/encerrar`, {}, tM);
    await dorme(100);
    confere('Encerrar a Mesa apaga a pasta de retratos', !fs.existsSync(pasta), `${r.status} ${fs.existsSync(pasta)}`);
  } finally {
    filho.kill();
    fs.rmSync(copia, { recursive: true, force: true });
  }
  console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
