'use strict';
/* v0.17: Limpeza da Mesa (arquivos órfãos, histórico do Baú, trocas paradas). Servidor real em porta isolada. */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORTA = 3475;
const RAIZ = path.join(__dirname, '..');
let falhas = 0;
const confere = (nome, ok, detalhe = '') => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}${detalhe ? ' -> ' + detalhe : ''}`); if (!ok) falhas++; };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

function req(metodo, caminho, corpo, token, bruto) {
  return new Promise((resolve, reject) => {
    const dadosEnvio = bruto || (corpo != null ? Buffer.from(JSON.stringify(corpo)) : null);
    const headers = { 'Content-Type': bruto ? 'image/png' : 'application/json', ...(bruto ? { 'X-File-Name': 'a.png' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (dadosEnvio) headers['Content-Length'] = dadosEnvio.length;
    const q = http.request({ hostname: 'localhost', port: PORTA, path: caminho, method: metodo, headers }, (res) => {
      let t = ''; res.on('data', (x) => { t += x; });
      res.on('end', () => { try { resolve({ status: res.statusCode, corpo: JSON.parse(t) }); } catch { resolve({ status: res.statusCode, corpo: t }); } });
    });
    q.on('error', reject);
    if (dadosEnvio) q.write(dadosEnvio);
    q.end();
  });
}

(async () => {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-limpeza-'));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: (o) => !o.includes('.git') });
  fs.rmSync(path.join(copia, 'servidor', 'dados'), { recursive: true, force: true });
  fs.mkdirSync(path.join(copia, 'servidor', 'dados'));
  const filho = spawn('node', ['servidor/server.js'], { cwd: copia, env: { ...process.env, PORTA: String(PORTA) }, stdio: 'ignore' });
  await dorme(1000);
  try {
    const entrar = async (u) => (await req('POST', '/api/entrar', { usuario: u, senha: '1234' })).corpo.token;
    const tM = await entrar('Mestre'), tA = await entrar('Ana');
    const mesaId = (await req('POST', '/api/mesas', { nome: 'Mesa', limiteJogadores: 4, limiteNivel: 3 }, tM)).corpo.id;
    const L = `/api/mesas/${mesaId}/limpeza`;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const up1 = (await req('POST', `/api/mesas/${mesaId}/arquivos`, null, tM, png)).corpo;
    const up2 = (await req('POST', `/api/mesas/${mesaId}/arquivos`, null, tM, Buffer.concat([png, Buffer.alloc(1)]))).corpo;
    confere('Dois anexos enviados', !!up1.url && !!up2.url, JSON.stringify([up1, up2]).slice(0, 100));

    let r = await req('GET', L, null, tA);
    confere('Jogador não vê a limpeza (403/404)', r.status === 403 || r.status === 404, r.status);
    r = await req('GET', L, null, tM);
    confere('Relatório do Mestre', r.status === 200 && r.corpo.orfaos && r.corpo.historicoBau && r.corpo.trocas, JSON.stringify(r.corpo));
    confere('Anexo recém-enviado é poupado (1 hora)', r.corpo.orfaos.quantidade === 0);

    // Envelhece os arquivos (simula anexos antigos) e referencia um deles num item.
    const pasta = path.join(copia, 'servidor', 'dados', 'arquivos-mesas', mesaId);
    const velho = new Date(Date.now() - 3 * 3600 * 1000);
    for (const n of fs.readdirSync(pasta)) fs.utimesSync(path.join(pasta, n), velho, velho);
    const cont = (await req('GET', `/api/painel-mestre/${mesaId}/conteudo`, null, tM)).corpo.conteudo;
    r = await req('PUT', `/api/painel-mestre/${mesaId}/conteudo`, { ...cont, itens: [{ id: 'i1', nome: 'Chave', categoria: '', descricao: '', efeito: '', espacos: 1, imagemUrl: up1.url, visivel: false }] }, tM);
    confere('Item usa o primeiro anexo', r.status === 200, r.status);
    r = await req('GET', L, null, tM);
    confere('Só o anexo sem uso é órfão', r.corpo.orfaos.quantidade === 1 && r.corpo.orfaos.bytes > 0, JSON.stringify(r.corpo.orfaos));
    r = await req('POST', `${L}/orfaos`, {}, tA);
    confere('Jogador não apaga (403/404)', r.status === 403 || r.status === 404, r.status);
    r = await req('POST', `${L}/orfaos`, {}, tM);
    confere('Mestre apaga o órfão', r.status === 200 && r.corpo.apagados === 1, JSON.stringify(r.corpo));
    confere('O anexo em uso continua no disco', fs.readdirSync(pasta).length === 1 && up1.url.endsWith(fs.readdirSync(pasta)[0]));

    // Histórico do Baú
    const BAU = `/api/mesas/${mesaId}/bau`;
    for (let i = 0; i < 25; i++) await req('POST', `${BAU}/adicionar`, { tipo: 'moedas', qtd: 1 }, tM);
    r = await req('GET', L, null, tM);
    confere('Histórico do Baú tem mais de 20', r.corpo.historicoBau.registros > 20, r.corpo.historicoBau.registros);
    r = await req('POST', `${L}/historico-bau`, {}, tM);
    confere('Limpa o histórico', r.status === 200 && r.corpo.removidos > 0);
    r = await req('GET', L, null, tM);
    confere('Ficam só os 20 últimos', r.corpo.historicoBau.registros === 20);
    r = await req('GET', BAU, null, tM);
    confere('Os itens do Baú não são tocados', r.corpo.bau.itens.length === 25);

    r = await req('POST', `${L}/trocas`, {}, tM);
    confere('Zerar trocas sem trocas', r.status === 200 && r.corpo.removidas === 0);
    r = await req('POST', `${L}/xyz`, {}, tM);
    confere('Ação desconhecida (404)', r.status === 404);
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
