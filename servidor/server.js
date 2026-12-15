'use strict';
/*
 * Servidor local do Laboratório · Ameaça Biológica
 * Sem dependências: só o Node.js. Faz três coisas:
 *   1. Serve o app (pasta /app) para o navegador.
 *   2. Guarda dados em arquivos JSON (pasta /servidor/dados).
 *   3. Avisa todos os aparelhos em tempo real (SSE) quando algo muda.
 *
 * Segurança: só identifica jogadores numa rede local. Não use para
 * proteger nada importante e não use uma senha que você usa em outros lugares.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { qrSvg } = require('./qr');
const { criarMesas } = require('./mesas');
const { criarFichas } = require('./fichas');
const { criarBau } = require('./bau');
const { criarTrocas } = require('./trocas');
const { criarPainelMestre } = require('./painel-mestre');
const { criarConteudoMestre } = require('./painel-mestre-conteudo');
const { criarResumoFichasMestre } = require('./painel-mestre-fichas');
const { criarArquivosMestre } = require('./arquivos-mestre');
const { criarRetratos } = require('./retratos');

const NOME_DO_JOGO = 'Ameaça Biológica';
// Porta preferida. Se estiver ocupada, o servidor tenta as seguintes (até 11 portas: 3000 a 3010).
let PORTA = Number(process.env.PORTA) || 3000;
const PORTA_PREFERIDA = PORTA;
const TENTATIVAS_DE_PORTA = 11;
const MAX_PESSOAS = 10; // 1 Mestre + 9 Jogadores
const PASTA_APP = path.join(__dirname, '..', 'app');
const PASTA_DADOS = path.join(__dirname, 'dados');
const VERSAO = require('../package.json').version;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// Permite que o app, aberto de outro endereço, converse com este servidor.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-File-Name',
  'Access-Control-Allow-Private-Network': 'true',
};

/* ---------- Armazenamento em JSON ---------- */

fs.mkdirSync(PASTA_DADOS, { recursive: true });

function lerDados(nome, padrao) {
  try {
    return JSON.parse(fs.readFileSync(path.join(PASTA_DADOS, nome), 'utf8'));
  } catch {
    return padrao;
  }
}

function salvarDados(nome, dados) {
  const alvo = path.join(PASTA_DADOS, nome);
  const temporario = alvo + '.tmp';
  fs.writeFileSync(temporario, JSON.stringify(dados, null, 2));
  fs.renameSync(temporario, alvo); // troca atômica: não corrompe se faltar luz
}

/* ---------- Usuários e sessões ---------- */

const usuarios = lerDados('usuarios.json', {}); // chave: nome em minúsculas
const sessoes = new Map(); // token -> nome do usuário

const REGEX_NOME = /^[\p{L}\p{N} _.-]{2,20}$/u;

function entrar(nome, senha) {
  nome = String(nome ?? '').trim();
  senha = String(senha ?? '');
  if (!REGEX_NOME.test(nome)) {
    return { ok: false, status: 400, erro: 'Nome de usuário inválido (use de 2 a 20 letras, números ou espaços).' };
  }
  if (senha.length < 4 || senha.length > 40) {
    return { ok: false, status: 400, erro: 'A senha deve ter de 4 a 40 caracteres.' };
  }

  const chave = nome.toLowerCase();
  let usuario = usuarios[chave];
  let criado = false;
  if (!usuario) {
    usuario = usuarios[chave] = { nome, senha, criadoEm: new Date().toISOString() };
    salvarDados('usuarios.json', usuarios);
    criado = true;
  } else if (usuario.senha !== senha) {
    return { ok: false, status: 401, erro: 'Senha incorreta para este usuário neste servidor.' };
  }

  const token = crypto.randomBytes(16).toString('hex');
  sessoes.set(token, usuario.nome);
  return { ok: true, token, usuario: usuario.nome, criado };
}

/* ---------- Tempo real (Server-Sent Events) ---------- */

const conexoes = new Map(); // id -> { res, usuario }

function conectados() {
  const nomes = new Set([...conexoes.values()].map((c) => c.usuario));
  return [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function transmitir(evento, dados) {
  const mensagem = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;
  for (const c of conexoes.values()) c.res.write(mensagem);
}

// Avisa só os usuários indicados (ex.: quem faz parte de uma Mesa que mudou).
function avisarUsuarios(nomes, evento, dados) {
  const alvos = new Set(nomes.map((n) => n.toLowerCase()));
  const mensagem = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;
  for (const c of conexoes.values()) {
    if (alvos.has(c.usuario.toLowerCase())) c.res.write(mensagem);
  }
}

function abrirEventos(req, res, url) {
  const usuario = sessoes.get(url.searchParams.get('token'));
  if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });

  const jaEstaNaLista = conectados().includes(usuario);
  if (!jaEstaNaLista && conectados().length >= MAX_PESSOAS) {
    return json(res, 409, { erro: `Servidor cheio (máximo de ${MAX_PESSOAS} pessoas).` });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    ...CORS,
  });
  res.write('retry: 3000\n\n');

  const id = crypto.randomUUID();
  conexoes.set(id, { res, usuario });
  transmitir('presenca', { conectados: conectados() });

  req.on('close', () => {
    conexoes.delete(id);
    transmitir('presenca', { conectados: conectados() });
  });
}

// Mantém as conexões vivas atrás de roteadores e navegadores impacientes.
setInterval(() => {
  for (const c of conexoes.values()) c.res.write(': batimento\n\n');
}, 25000).unref();

/* ---------- Utilidades HTTP ---------- */

function json(res, status, objeto) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...CORS,
  });
  res.end(JSON.stringify(objeto));
}

function lerCorpo(req, limite = 100_000) {
  return new Promise((resolve, reject) => {
    let texto = '';
    if (Number(req.headers['content-length']) > limite) { reject(new Error('Corpo grande demais')); req.destroy(); return; }
    req.setEncoding('utf8'); // evita quebrar acentos na fronteira dos blocos
    req.on('data', (parte) => {
      texto += parte;
      if (texto.length > limite) {
        reject(new Error('Corpo grande demais'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(texto ? JSON.parse(texto) : {});
      } catch (erro) {
        reject(erro);
      }
    });
    req.on('error', reject);
  });
}

// No Android (Termux 11+), os.networkInterfaces() pode falhar com "permissão negada".
// Nesse caso usamos o endereço descoberto por `descobrirEnderecoAlternativo` (ou nenhum).
let enderecoAlternativo = null;

function enderecosLocais() {
  const lista = [];
  try {
    for (const interfaces of Object.values(os.networkInterfaces())) {
      for (const i of interfaces || []) {
        if ((i.family === 'IPv4' || i.family === 4) && !i.internal) {
          lista.push(`http://${i.address}:${PORTA}`);
        }
      }
    }
  } catch {
    if (enderecoAlternativo) lista.push(`http://${enderecoAlternativo}:${PORTA}`);
  }
  return lista;
}

// Plano B sem consultar as interfaces: um socket UDP "conectado" a um endereço de teste não envia
// nada, mas faz o sistema escolher a rede padrão, e o socket revela o IP local dessa rede.
// Se o celular for o ponto de acesso (hotspot), a rede padrão pode ser a de dados móveis; nesse
// caso o Mestre confere o IP em Configurações do Android e o jogador digita o endereço.
function descobrirEnderecoAlternativo() {
  return new Promise((resolve) => {
    let encerrado = false;
    let socket = null;
    const fim = (ip) => {
      if (encerrado) return;
      encerrado = true;
      try { socket && socket.close(); } catch { /* já fechado */ }
      resolve(ip);
    };
    try {
      socket = require('dgram').createSocket('udp4');
      socket.on('error', () => fim(null));
      socket.connect(9, '192.0.2.1', () => {
        let ip = null;
        try { ip = socket.address().address; } catch { /* sem rede */ }
        fim(ip && ip !== '0.0.0.0' && !ip.startsWith('127.') ? ip : null);
      });
      setTimeout(() => fim(null), 1500).unref();
    } catch {
      fim(null);
    }
  });
}

async function prepararEnderecos() {
  try {
    os.networkInterfaces();
  } catch {
    enderecoAlternativo = await descobrirEnderecoAlternativo();
  }
}

function servirArquivo(req, res, url) {
  let relativo;
  try {
    relativo = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Endereço inválido');
  }
  if (relativo.endsWith('/')) relativo += 'index.html';

  const arquivo = path.normalize(path.join(PASTA_APP, relativo));
  if (!arquivo.startsWith(PASTA_APP + path.sep)) {
    res.writeHead(403);
    return res.end('Acesso negado');
  }

  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Não encontrado');
    }
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : conteudo);
  });
}

/* ---------- Mesas ---------- */

const mesas = criarMesas({
  carregar: () => lerDados('mesas.json', {}),
  salvar: (dados) => salvarDados('mesas.json', dados),
});

// Dados operacionais do Mestre ficam separados dos dados e das Fichas dos Jogadores.
const painelMestre = criarPainelMestre({
  carregar: () => lerDados('painel-mestre.json', {}),
  salvar: (dados) => salvarDados('painel-mestre.json', dados),
  ehMestre: (usuario, id) => {
    const r = mesas.detalhe(usuario, id);
    return Boolean(r.ok && r.mesa && r.mesa.papel === 'mestre');
  },
});

const conteudoMestre = criarConteudoMestre({
  carregar: () => lerDados('painel-mestre-conteudo.json', {}),
  salvar: (dados) => salvarDados('painel-mestre-conteudo.json', dados),
  ehMestre: (usuario, id) => {
    const r = mesas.detalhe(usuario, id);
    return Boolean(r.ok && r.mesa && r.mesa.papel === 'mestre');
  },
});

const arquivosMestre = criarArquivosMestre({ pasta: path.join(PASTA_DADOS, 'arquivos-mesas') });

function lerArquivoUpload(req, limite) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let total = 0;
    req.on('data', parte => {
      total += parte.length;
      if (total > limite) {
        reject(Object.assign(new Error('Arquivo grande demais.'), { status: 413 }));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => resolve(Buffer.concat(partes)));
    req.on('error', reject);
  });
}
 
// Projeção operacional: somente dados necessários ao Mestre, nunca a Ficha completa.
const REGRAS = require('../app/js/regras.js');
const CONDICOES = require('../app/js/dados-livro.js').CONDICOES;
const resumoFichasMestre = criarResumoFichasMestre({
  carregar: () => lerDados('fichas.json', {}),
  infoMesa: (mesaId) => mesas.info(mesaId),
  calcular: REGRAS.calcular,
  condicoesCatalogo: CONDICOES,
});


// Rotas: GET/POST /api/mesas, POST /api/mesas/entrar, GET /api/mesas/:id e ações do Mestre/Jogador.
async function rotasMesas(req, res, url) {
  const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });

  const partes = url.pathname.split('/').filter(Boolean).slice(2).map(decodeURIComponent);
  const metodo = req.method;
  const [id, acao] = partes;
  let r = null;

  if (partes.length === 0) {
    if (metodo === 'GET') r = mesas.listar(usuario);
    else if (metodo === 'POST') r = mesas.criar(usuario, await lerCorpo(req));
  } else if (id === 'entrar' && partes.length === 1 && metodo === 'POST') {
    r = mesas.entrar(usuario, (await lerCorpo(req)).codigo);
  } else if (partes.length === 1 && metodo === 'GET') {
    r = mesas.detalhe(usuario, id);
  } else if (partes.length === 2 && metodo === 'POST') {
    if (acao === 'configurar') r = mesas.configurar(usuario, id, await lerCorpo(req));
    else if (acao === 'novo-codigo') r = mesas.novoCodigo(usuario, id);
    else if (acao === 'encerrar') {
      r = mesas.encerrar(usuario, id);
      if (r && r.ok) {
        fichas.purgar(id);
        painelMestre.apagar(id);
        conteudoMestre.apagar(id);
        bau.apagar(id);
        trocas.apagar(id);
        arquivosMestre.apagarMesa(id);
      }
    }
    else if (acao === 'sair') {
      r = mesas.sair(usuario, id);
      if (r && r.ok) { bau.revogar(id, usuario); avisarUsuarios(trocas.sairDe(id, usuario), 'troca', { id }); }
    }
  } else if (partes.length === 4 && partes[1] === 'jogadores' && metodo === 'POST') {
    r = mesas.decidir(usuario, id, partes[2], partes[3]);
    if (r && r.ok && partes[3] !== 'aprovar') { bau.revogar(id, partes[2]); avisarUsuarios(trocas.sairDe(id, partes[2]), 'troca', { id }); }
  }

  if (!r) return json(res, 404, { erro: 'Rota não encontrada.' });
  if (!r.ok) return json(res, r.status, { erro: r.erro });
  if (r.avisar) avisarUsuarios(r.avisar, 'mesa', { id: r.id });
  const { ok, status, avisar, ...resposta } = r;
  return json(res, status, resposta);
}

/* ---------- Fichas ---------- */

const retratos = criarRetratos({ pasta: path.join(PASTA_DADOS, 'retratos') });

const fichas = criarFichas({
  carregar: () => lerDados('fichas.json', {}),
  salvar: (dados) => salvarDados('fichas.json', dados),
  infoMesa: (mesaId) => mesas.info(mesaId),
  retratos,
});

// Log do Baú: um arquivo por Mesa e por login do Mestre (dados/logs/bau-<mesa>-<AAAAMMDD-HHMMSS>.log), com todas as movimentações.
const PASTA_LOGS = path.join(PASTA_DADOS, 'logs');
const inicioSessaoMestre = new Map(); // usuário (minúsculo) -> carimbo do último login
const carimbo = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const inicioDoServidor = carimbo();
function logarBau(mesaId, linha) {
  const info = mesas.info(mesaId);
  const sessao = (info && inicioSessaoMestre.get(String(info.mestre).toLowerCase())) || inicioDoServidor;
  fs.mkdirSync(PASTA_LOGS, { recursive: true });
  fs.appendFileSync(path.join(PASTA_LOGS, `bau-${String(mesaId).replace(/[^\w-]/g, '_')}-${sessao}.log`), linha + '\n', 'utf8');
}

// Baú Compartilhado (um por Mesa; ver servidor/bau.js).
const bau = criarBau({
  carregar: () => lerDados('bau.json', {}),
  salvar: (dados) => salvarDados('bau.json', dados),
  infoMesa: (mesaId) => mesas.info(mesaId),
  fichas,
  logar: logarBau,
});

// Troca de itens entre Jogadores (ver servidor/trocas.js).
const trocas = criarTrocas({ infoMesa: (mesaId) => mesas.info(mesaId), fichas });

// Rotas: /api/mesas/:mesaId/trocas[/:acao]  (GET ver; POST convidar|responder|oferta|confirmar|cancelar|dispensar)
async function rotasTrocas(req, res, url) {
  const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
  const partes = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const mesaId = partes[2];
  const acao = partes[4];
  let r = null;
  if (partes.length === 4 && req.method === 'GET') r = trocas.ver(mesaId, usuario);
  else if (partes.length === 5 && req.method === 'POST') {
    const corpo = await lerCorpo(req);
    if (acao === 'convidar') r = trocas.convidar(mesaId, usuario, corpo);
    else if (acao === 'responder') r = trocas.responder(mesaId, usuario, corpo);
    else if (acao === 'oferta') r = trocas.oferta(mesaId, usuario, corpo);
    else if (acao === 'confirmar') r = trocas.confirmar(mesaId, usuario, corpo);
    else if (acao === 'cancelar') r = trocas.cancelar(mesaId, usuario, corpo);
    else if (acao === 'dispensar') r = trocas.dispensar(mesaId, usuario);
  }
  if (!r) return json(res, 404, { erro: 'Rota de trocas não encontrada.' });
  if (!r.ok) return json(res, r.status, { erro: r.erro });
  if (r.avisar) avisarUsuarios([...new Set(r.avisar)], 'troca', { id: mesaId });
  const { ok, status, avisar, ...resposta } = r;
  return json(res, status, resposta);
}

// Rotas: /api/mesas/:mesaId/bau[/:acao]  (GET ver; POST pedir|decidir|fechar|enviar|retirar|adicionar|remover)
async function rotasBau(req, res, url) {
  const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
  const partes = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const mesaId = partes[2];
  const acao = partes[4];
  let r = null;
  if (partes.length === 4 && req.method === 'GET') r = bau.ver(mesaId, usuario);
  else if (partes.length === 5 && req.method === 'POST') {
    const corpo = acao === 'fechar' ? {} : await lerCorpo(req);
    if (acao === 'pedir') r = bau.pedir(mesaId, usuario, corpo);
    else if (acao === 'decidir') r = bau.decidir(mesaId, usuario, corpo.usuario, !!corpo.permitir);
    else if (acao === 'fechar') r = bau.fechar(mesaId, usuario);
    else if (acao === 'enviar') r = bau.enviar(mesaId, usuario, corpo);
    else if (acao === 'retirar') r = bau.retirar(mesaId, usuario, corpo);
    else if (acao === 'adicionar') r = bau.adicionar(mesaId, usuario, corpo);
    else if (acao === 'remover') r = bau.remover(mesaId, usuario, corpo.entradaId);
  }
  if (!r) return json(res, 404, { erro: 'Rota do Baú não encontrada.' });
  if (!r.ok) return json(res, r.status, { erro: r.erro });
  if (r.avisar) avisarUsuarios([...new Set(r.avisar)], 'bau', { id: mesaId });
  const { ok, status, avisar, ...resposta } = r;
  return json(res, status, resposta);
}

// Limpeza da Mesa (só o Mestre): /api/mesas/:mesaId/limpeza  (GET relatório) e /limpeza/:acao (POST orfaos | historico-bau | trocas).
// Nada é apagado sozinho. Arquivos enviados na última hora são poupados (o Mestre pode ainda não ter salvo o formulário).
const LIMPEZA_POUPA_MS = 60 * 60 * 1000;
const LIMPEZA_HISTORICO_MANTER = 20;
function arquivosOrfaos(mesaId) {
  const usados = new Set();
  const marca = (url) => { const m = /\/arquivos\/([0-9a-f-]{36}\.[a-z]+)/i.exec(String(url || '')); if (m) usados.add(m[1].toLowerCase()); };
  const c = conteudoMestre.exportar(mesaId);
  for (const i of c.itens) marca(i.imagemUrl);
  for (const d of c.documentos) marca(d.arquivoUrl);
  for (const m of c.mapas) marca(m.arquivoUrl);
  fichas.imagensDaMesa(mesaId).forEach(marca);
  bau.imagensDaMesa(mesaId).forEach(marca);
  const agora = Date.now();
  return arquivosMestre.listar(mesaId).filter((a) => !usados.has(a.arquivo.toLowerCase()) && agora - a.modificadoEm > LIMPEZA_POUPA_MS);
}
async function rotasLimpeza(req, res, url) {
  const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
  const partes = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const mesaId = partes[2];
  const acesso = mesas.detalhe(usuario, mesaId);
  if (!acesso.ok) return json(res, acesso.status || 403, { erro: acesso.erro || 'Você não faz parte desta Mesa.' });
  if (acesso.mesa.papel !== 'mestre') return json(res, 403, { erro: 'Só o Mestre limpa a Mesa.' });
  if (partes.length === 4 && req.method === 'GET') {
    const orfaos = arquivosOrfaos(mesaId);
    return json(res, 200, {
      orfaos: { quantidade: orfaos.length, bytes: orfaos.reduce((t, a) => t + a.tamanho, 0) },
      historicoBau: { registros: bau.tamanhoHistorico(mesaId), manter: LIMPEZA_HISTORICO_MANTER },
      trocas: { paradas: trocas.paradas(mesaId).length },
    });
  }
  if (partes.length === 5 && req.method === 'POST') {
    const acao = partes[4];
    if (acao === 'orfaos') {
      const lista = arquivosOrfaos(mesaId);
      let bytes = 0, apagados = 0;
      for (const a of lista) if (arquivosMestre.apagarArquivo(mesaId, a.arquivo)) { apagados++; bytes += a.tamanho; }
      return json(res, 200, { apagados, bytes });
    }
    if (acao === 'historico-bau') {
      const removidos = bau.limparHistorico(mesaId, LIMPEZA_HISTORICO_MANTER);
      if (removidos) avisarUsuarios([usuario], 'bau', { id: mesaId });
      return json(res, 200, { removidos });
    }
    if (acao === 'trocas') {
      const r = trocas.limparParadas(mesaId);
      if (r.avisar.length) avisarUsuarios(r.avisar, 'troca', { id: mesaId });
      return json(res, 200, { removidas: r.removidas });
    }
  }
  return json(res, 404, { erro: 'Rota de limpeza não encontrada.' });
}

// Rotas: /api/mesas/:mesaId/fichas[/:fichaId[/:acao]]
// e      /api/mesas/:mesaId/solicitacoes-fichas[/:fichaId/:acao]
async function rotasFichas(req, res, url) {
  const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });

  // partes: ['api','mesas', mesaId, secao, fichaId?, acao?]
  const partes = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  // índice 0='api', 1='mesas', 2=mesaId, 3=secao, 4=fichaId, 5=acao
  const mesaId = partes[2];
  const secao = partes[3]; // 'fichas' | 'solicitacoes-fichas'
  const fichaId = partes[4];
  const acao = partes[5];
  const metodo = req.method;
  let r = null;

  if (secao === 'fichas') {
    if (!fichaId) {
      if (metodo === 'GET') r = fichas.listar(mesaId, usuario);
      else if (metodo === 'POST') r = fichas.criar(mesaId, usuario, (await lerCorpo(req)).dados);
    } else if (!acao) {
      if (metodo === 'GET') r = fichas.obter(mesaId, usuario, fichaId);
      else if (metodo === 'PUT') r = fichas.salvar(mesaId, usuario, fichaId, await lerCorpo(req));
      else if (metodo === 'DELETE') r = fichas.excluir(mesaId, usuario, fichaId);
    } else {
      if (acao === 'retrato') {
        // Retrato 9:16 da personagem: PUT (corpo = a imagem) e DELETE só do dono; GET do dono e do Mestre (somente leitura).
        if (metodo === 'PUT') {
          if (Number(req.headers['content-length'] || 0) > retratos.MAX_BYTES) { req.resume(); return json(res, 413, { erro: 'A imagem é grande demais (máximo 1,5 MB depois da redução).' }); }
          const dados = await lerArquivoUpload(req, retratos.MAX_BYTES);
          r = fichas.definirRetrato(mesaId, usuario, fichaId, req.headers['content-type'], dados);
        } else if (metodo === 'DELETE') r = fichas.removerRetrato(mesaId, usuario, fichaId);
        else if (metodo === 'GET') {
          const lido = fichas.lerRetrato(mesaId, usuario, fichaId);
          if (!lido.ok) return json(res, lido.status, { erro: lido.erro });
          res.writeHead(200, { 'Content-Type': lido.arquivo.mime, 'Content-Length': lido.arquivo.dados.length, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff', ...CORS });
          return res.end(lido.arquivo.dados);
        }
      } else if (metodo === 'POST') {
        if (acao === 'solicitar') r = fichas.solicitar(mesaId, usuario, fichaId);
        else if (acao === 'retirar') r = fichas.retirar(mesaId, usuario, fichaId);
        else if (acao === 'desativar') r = fichas.desativar(mesaId, usuario, fichaId);
        else if (acao === 'duplicar') r = fichas.copiar(mesaId, usuario, fichaId, false);
        else if (acao === 'evoluir') r = fichas.subirNivel(mesaId, usuario, fichaId);
        else if (acao === 'concluir-evolucao') r = fichas.concluirEvolucao(mesaId, usuario, fichaId);
        else if (acao === 'cancelar-evolucao') r = fichas.cancelarEvolucao(mesaId, usuario, fichaId);
        else if (acao === 'morte') r = fichas.registrarMorte(mesaId, usuario, fichaId);
        else if (acao === 'reverter-morte') r = fichas.reverterMorte(mesaId, usuario, fichaId, (await lerCorpo(req)).modo);
      }
    }
  } else if (secao === 'solicitacoes-fichas') {
    if (!fichaId) {
      if (metodo === 'GET') r = fichas.solicitacoes(mesaId, usuario);
    } else if (acao && metodo === 'POST') {
      r = fichas.decidir(mesaId, usuario, fichaId, acao);
    }
  }

  if (!r) return json(res, 404, { erro: 'Rota não encontrada.' });
  if (!r.ok) return json(res, r.status, { erro: r.erro });
  if (r.avisar) avisarUsuarios(r.avisar, 'ficha', { mesaId, fichaId: r.id });
  const { ok, status, avisar, ...resposta } = r;
  return json(res, status, resposta);
}

/* ---------- Rotas ---------- */

// Uma falha numa requisição nunca deve derrubar o servidor da mesa: registra e segue.
process.on('unhandledRejection', (erro) => console.error('Erro não tratado:', erro && erro.message));

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS);
      return res.end();
    }

    if (url.pathname === '/api/status' && req.method === 'GET') {
      return json(res, 200, {
        nome: NOME_DO_JOGO,
        modo: 'local',
        versao: VERSAO,
        porta: PORTA,
        enderecos: enderecosLocais(),
        conectados: conectados(),
      });
    }

    if (url.pathname === '/api/qr' && req.method === 'GET') {
      const texto = url.searchParams.get('texto') || '';
      if (!/^https?:\/\/\S{4,110}$/i.test(texto)) return json(res, 400, { erro: 'Texto inválido para o QR Code.' });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600', ...CORS });
      return res.end(qrSvg(texto));
    }

    if (url.pathname === '/api/entrar' && req.method === 'POST') {
      const corpo = await lerCorpo(req);
      const resultado = entrar(corpo.usuario, corpo.senha);
      if (!resultado.erro && corpo.usuario) inicioSessaoMestre.set(String(corpo.usuario).trim().toLowerCase(), carimbo());
      return json(res, resultado.status || 200, resultado);
    }

    if (url.pathname === '/api/eventos' && req.method === 'GET') {
      return abrirEventos(req, res, url);
    }

    if (url.pathname.startsWith('/api/painel-mestre/')) {
      const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
      const partesPainel = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (partesPainel.length !== 4 || partesPainel[1] !== 'painel-mestre' || !['combate', 'conteudo', 'fichas'].includes(partesPainel[3])) {
        return json(res, 404, { erro: 'Rota do Painel do Mestre não encontrada.' });
      }
      if (partesPainel[3] === 'fichas') {
        if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
        const resultado = resumoFichasMestre.listar(partesPainel[2], usuario);
        if (!resultado.ok) return json(res, resultado.status, { erro: resultado.erro });
        return json(res, 200, { fichas: resultado.fichas });
      }
      const corpoPainel = req.method === 'PUT' ? await lerCorpo(req) : undefined;
      const modulo = partesPainel[3] === 'combate' ? painelMestre : conteudoMestre;
      const idsItensAntes = partesPainel[3] === 'conteudo' && req.method === 'PUT' ? conteudoMestre.exportar(partesPainel[2]).itens.map((i) => i.id) : [];
      const resultadoPainel = modulo.atender(usuario, req.method, partesPainel[2], corpoPainel);
      if (resultadoPainel.status === 200 && req.method === 'PUT') {
        const destinatarios = partesPainel[3] === 'conteudo'
          ? [usuario, ...(mesas.detalhe(usuario, partesPainel[2]).mesa?.jogadores || []).filter(j => j.status === 'aprovado').map(j => j.usuario)]
          : [usuario];
        avisarUsuarios(destinatarios, 'mesa', { id: partesPainel[2] });
        // Item original apagado pelo Mestre: as cópias saem das Fichas e do Baú.
        if (partesPainel[3] === 'conteudo' && idsItensAntes.length) {
          const restantes = new Set((resultadoPainel.dados?.conteudo?.itens || []).map((i) => i.id));
          const apagados = idsItensAntes.filter((id) => !restantes.has(id));
          for (const a of fichas.removerCopiasEspeciais(partesPainel[2], apagados)) avisarUsuarios([a.usuario], 'ficha', { mesaId: partesPainel[2], fichaId: a.fichaId });
          if (bau.removerCopiasEspeciais(partesPainel[2], apagados)) avisarUsuarios(destinatarios, 'bau', { id: partesPainel[2] });
        }
        // Efeitos aplicados aos personagens em combate passam a valer nas Fichas deles (e saem quando o Mestre remove).
        if (partesPainel[3] === 'combate') {
          for (const a of fichas.sincronizarEfeitos(partesPainel[2], resultadoPainel.dados?.combate?.participantes)) {
            avisarUsuarios([a.usuario], 'ficha', { mesaId: partesPainel[2], fichaId: a.fichaId });
          }
        }
      }
      return json(res, resultadoPainel.status, resultadoPainel.dados);
    }

    if (url.pathname.startsWith('/api/mesas/') && url.pathname.includes('/arquivos')) {
      const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
      const partesArquivo = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (partesArquivo.length < 4 || partesArquivo.length > 5 || partesArquivo[0] !== 'api' || partesArquivo[1] !== 'mesas' || partesArquivo[3] !== 'arquivos') {
        return json(res, 404, { erro: 'Rota de arquivos não encontrada.' });
      }
      const mesaId = partesArquivo[2];
      const acesso = mesas.detalhe(usuario, mesaId);
      if (!acesso.ok) return json(res, acesso.status || 403, { erro: acesso.erro || 'Você não faz parte desta Mesa.' });
      if (acesso.mesa.papel === 'jogador' && acesso.mesa.status !== 'aprovado') return json(res, 403, { erro: 'Aguarde a aprovação do Mestre.' });

      if (partesArquivo.length === 4 && req.method === 'POST') {
        if (acesso.mesa.papel !== 'mestre') return json(res, 403, { erro: 'Somente o Mestre pode enviar arquivos.' });
        const tamanho = Number(req.headers['content-length'] || 0);
        if (tamanho > arquivosMestre.MAX_BYTES) return json(res, 413, { erro: 'O arquivo excede o limite de 10 MB.' });
        const buffer = await lerArquivoUpload(req, arquivosMestre.MAX_BYTES);
        const salvo = arquivosMestre.salvar(mesaId, decodeURIComponent(String(req.headers['x-file-name'] || 'arquivo')), req.headers['content-type'], buffer);
        if (!salvo.ok) return json(res, salvo.status, { erro: salvo.erro });
        return json(res, 201, { arquivo: salvo.arquivo, nome: salvo.nome, tamanho: salvo.tamanho, url: '/api/mesas/' + encodeURIComponent(mesaId) + '/arquivos/' + encodeURIComponent(salvo.arquivo) });
      }

      if (partesArquivo.length === 5 && req.method === 'GET') {
        const arquivo = arquivosMestre.ler(mesaId, partesArquivo[4]);
        if (!arquivo) return json(res, 404, { erro: 'Arquivo não encontrado.' });
        if (acesso.mesa.papel === 'jogador') {
          const publicacoes = conteudoMestre.publicacoes(mesaId);
          const publicados = [...publicacoes.documentos.map(doc => doc.arquivoUrl), ...publicacoes.itens.map(item => item.imagemUrl), ...(publicacoes.mapas || []).map(mapa => mapa.arquivoUrl), ...fichas.imagensEspeciais(mesaId, usuario)];
          const rota = '/api/mesas/' + encodeURIComponent(mesaId) + '/arquivos/' + encodeURIComponent(partesArquivo[4]);
          const protocolo = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
          const origemRequisicao = protocolo + '://' + String(req.headers.host || '');
          const autorizado = publicados.some(urlArquivo => {
            if (typeof urlArquivo !== 'string') return false;
            if (urlArquivo === rota) return true;
            try {
              const publicada = new URL(urlArquivo);
              return publicada.origin === origemRequisicao && publicada.pathname === rota &&
                !publicada.search && !publicada.hash;
            } catch { return false; }
          });
          if (!autorizado) return json(res, 404, { erro: 'Arquivo não encontrado.' });
        }
        res.writeHead(200, { 'Content-Type': arquivo.mime, 'Content-Length': arquivo.dados.length, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline', ...CORS });
        return res.end(arquivo.dados);
      }
      return json(res, 405, { erro: 'Método não permitido.' });
    }

    // Backup da Mesa (só o Mestre): conteúdo do Painel (anotações, encontros, documentos, itens, mapas), Baú, progressão e anexos.
    const rotaBackup = /^\/api\/mesas\/([^/]+)\/(exportar|importar)$/.exec(url.pathname);
    if (rotaBackup) {
      const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
      const mesaId = decodeURIComponent(rotaBackup[1]);
      const acesso = mesas.detalhe(usuario, mesaId);
      if (!acesso.ok) return json(res, acesso.status || 403, { erro: acesso.erro || 'Você não faz parte desta Mesa.' });
      if (acesso.mesa.papel !== 'mestre') return json(res, 403, { erro: 'Somente o Mestre exporta ou importa a Mesa.' });
      const ANEXO = /\/api\/mesas\/[^/]+\/arquivos\/([0-9a-f-]{36}\.(?:pdf|png|jpe?g|webp|txt))/gi;
      if (rotaBackup[2] === 'exportar' && req.method === 'GET') {
        const conteudo = conteudoMestre.exportar(mesaId);
        const anexos = new Map();
        const texto = JSON.stringify(conteudo).replace(ANEXO, (_, nome) => {
          if (!anexos.has(nome)) { const a = arquivosMestre.ler(mesaId, nome); if (a) anexos.set(nome, a.dados.toString('base64')); }
          return '{MESA}/arquivos/' + nome;
        });
        const m = acesso.mesa;
        return json(res, 200, {
          ab: 'mesa-ameaca-biologica', versao: 1, exportadoEm: new Date().toISOString(),
          mesa: { nome: m.nome, limiteNivel: m.limiteNivel, missoes: m.missoes, nivelMarco: m.nivelMarco, itensLiberados: m.itensLiberados },
          conteudo: JSON.parse(texto), bau: JSON.parse(JSON.stringify(bau.exportar(mesaId)).replace(ANEXO, (_, nome) => {
            if (!anexos.has(nome)) { const a = arquivosMestre.ler(mesaId, nome); if (a) anexos.set(nome, a.dados.toString('base64')); }
            return '{MESA}/arquivos/' + nome;
          })),
          arquivos: [...anexos].map(([nome, base64]) => ({ nome, base64 })),
        });
      }
      if (rotaBackup[2] === 'importar' && req.method === 'POST') {
        const pacote = await lerCorpo(req, 150_000_000);
        if (!pacote || pacote.ab !== 'mesa-ameaca-biologica' || pacote.versao !== 1 || !pacote.conteudo || typeof pacote.conteudo !== 'object' || Array.isArray(pacote.conteudo)) {
          return json(res, 400, { erro: 'Este não é um arquivo de Mesa do Laboratório (Exportar Mesa).' });
        }
        // 1) Confere tudo ANTES de gravar qualquer coisa (conteúdo e progressão da Mesa); se algo falhar, nada muda.
        const valida = conteudoMestre.validarImportacao(mesaId, pacote.conteudo);
        if (valida.erro) return json(res, 400, { erro: valida.erro });
        const p = pacote.mesa || {};
        const config = mesas.configurar(usuario, mesaId, { missoes: p.missoes, nivelMarco: p.nivelMarco, itensLiberados: p.itensLiberados });
        if (!config.ok) return json(res, config.status || 400, { erro: 'O arquivo tem uma progressão da Mesa inválida: ' + config.erro });
        // 2) Grava só os anexos que o conteúdo realmente usa, com nomes novos nesta Mesa.
        const usados = new Set();
        const REF = /\{MESA\}\/arquivos\/([0-9a-f-]{36}\.(?:pdf|png|jpe?g|webp|txt))/gi;
        const textoOriginal = JSON.stringify(pacote.conteudo);
        const textoBauOriginal = JSON.stringify(Array.isArray(pacote.bau) ? pacote.bau : []);
        for (const m of textoOriginal.matchAll(REF)) usados.add(m[1]);
        for (const m of textoBauOriginal.matchAll(REF)) usados.add(m[1]); // imagens das cópias de itens do Mestre que estavam no Baú
        const novos = new Map(); // nome antigo -> nome novo
        for (const a of (Array.isArray(pacote.arquivos) ? pacote.arquivos.slice(0, 300) : [])) {
          const m = /^[0-9a-f-]{36}(\.(pdf|png|jpe?g|webp|txt))$/i.exec(String(a && a.nome));
          if (!m || !usados.has(a.nome) || novos.has(a.nome)) continue;
          const mime = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain' }[m[1].toLowerCase()];
          const salvo = arquivosMestre.salvar(mesaId, 'anexo' + m[1], mime, Buffer.from(String(a.base64 || ''), 'base64'));
          if (salvo.ok) novos.set(a.nome, salvo.arquivo);
        }
        const texto = textoOriginal.replace(REF, (_, nome) => novos.has(nome) ? '/api/mesas/' + mesaId + '/arquivos/' + novos.get(nome) : '');
        const r = conteudoMestre.importar(mesaId, JSON.parse(texto));
        if (r.erro) return json(res, 400, { erro: r.erro });
        const bauTexto = textoBauOriginal.replace(REF, (_, nome) => novos.has(nome) ? '/api/mesas/' + mesaId + '/arquivos/' + novos.get(nome) : '');
        const noBau = bau.importar(mesaId, usuario, JSON.parse(bauTexto));
        // Todos da Mesa recarregam: publicações, progressão e Baú mudaram.
        avisarUsuarios(config.avisar || [usuario], 'mesa', { id: mesaId });
        avisarUsuarios(config.avisar || [usuario], 'bau', { id: mesaId });
        return json(res, 200, { ok: true, anexos: novos.size, bau: noBau, conteudo: r.conteudo });
      }
      return json(res, 405, { erro: 'Método não permitido.' });
    }

    if (url.pathname.startsWith('/api/mesas/') && url.pathname.endsWith('/publicacoes') && req.method === 'GET') {
      const usuario = sessoes.get((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      if (!usuario) return json(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
      const partesPublicacoes = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (partesPublicacoes.length !== 4 || partesPublicacoes[0] !== 'api' || partesPublicacoes[1] !== 'mesas') {
        return json(res, 404, { erro: 'Rota de publicações não encontrada.' });
      }
      const acesso = mesas.detalhe(usuario, partesPublicacoes[2]);
      if (!acesso.ok) return json(res, acesso.status || 403, { erro: acesso.erro || 'Você não faz parte desta Mesa.' });
      if (acesso.mesa.papel === 'jogador' && acesso.mesa.status !== 'aprovado') return json(res, 403, { erro: 'Aguarde a aprovação do Mestre para acessar as publicações da Mesa.' });
      return json(res, 200, conteudoMestre.publicacoes(partesPublicacoes[2]));
    }

    if (/^\/api\/mesas\/[^/]+\/bau(\/[a-z]+)?$/.test(url.pathname)) return await rotasBau(req, res, url);
    if (/^\/api\/mesas\/[^/]+\/limpeza(\/[a-z-]+)?$/.test(url.pathname)) return await rotasLimpeza(req, res, url);
    if (/^\/api\/mesas\/[^/]+\/trocas(\/[a-z]+)?$/.test(url.pathname)) return await rotasTrocas(req, res, url);

    // Fichas: /api/mesas/:mesaId/fichas[/...] ou /api/mesas/:mesaId/solicitacoes-fichas[/...]
    if (url.pathname.startsWith('/api/mesas/') && url.pathname.includes('/fichas')) {
      return await rotasFichas(req, res, url);
    }
    if (url.pathname.startsWith('/api/mesas/') && url.pathname.includes('/solicitacoes-fichas')) {
      return await rotasFichas(req, res, url);
    }

    if (url.pathname === '/api/mesas' || url.pathname.startsWith('/api/mesas/')) {
      return await rotasMesas(req, res, url);
    }

    if (url.pathname.startsWith('/api/')) {
      return json(res, 404, { erro: 'Rota não encontrada.' });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      return res.end();
    }
    return servirArquivo(req, res, url);
  } catch {
    if (!res.headersSent) json(res, 400, { erro: 'Requisição inválida.' });
  }
});

/* ---------- Início: testa as portas antes de subir ---------- */

// Pergunta a uma porta ocupada se quem está lá já é um servidor desta aplicação.
function jaEhNossoServidor(porta) {
  return new Promise((resolve) => {
    const pedido = http.get({ host: '127.0.0.1', port: porta, path: '/api/status', timeout: 1500 }, (resposta) => {
      let texto = '';
      resposta.on('data', (parte) => { texto += parte; });
      resposta.on('end', () => {
        try { resolve(JSON.parse(texto).nome === NOME_DO_JOGO); } catch { resolve(false); }
      });
    });
    pedido.on('timeout', () => { pedido.destroy(); resolve(false); });
    pedido.on('error', () => resolve(false));
  });
}

// O Node do Termux se declara "android"; a variável TERMUX_VERSION cobre builds que dizem "linux".
function ehAndroid() {
  return process.platform === 'android' || !!process.env.TERMUX_VERSION;
}

// O iniciar.bat liga ABRIR_NAVEGADOR=1 para abrir o Laboratório na porta que realmente ficou valendo.
function abrirNavegador(endereco) {
  if (process.env.ABRIR_NAVEGADOR !== '1') return;
  const [comando, argumentos] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', endereco]]
      : process.platform === 'darwin' ? ['open', [endereco]]
        : ehAndroid() ? ['termux-open-url', [endereco]]
          : ['xdg-open', [endereco]];
  try {
    const filho = spawn(comando, argumentos, { detached: true, stdio: 'ignore' });
    filho.on('error', () => {});
    filho.unref();
  } catch {
    /* sem navegador: o endereço continua aparecendo na janela */
  }
}

function anunciar() {
  console.log('\n  AMEAÇA BIOLÓGICA · Laboratório (servidor local)');
  console.log(`  Versão ${VERSAO}\n`);
  if (PORTA !== PORTA_PREFERIDA) {
    console.log(`  A porta ${PORTA_PREFERIDA} estava ocupada. Usando a porta ${PORTA}.\n`);
  }
  console.log(`  Neste computador:  http://localhost:${PORTA}`);
  const enderecos = enderecosLocais();
  if (enderecos.length) {
    console.log('  Jogadores (mesma rede Wi-Fi):');
    for (const e of enderecos) console.log(`    ${e}`);
  } else {
    console.log(ehAndroid()
      ? '  Não foi possível descobrir o IP do celular. Veja-o em Configurações do Android > Wi-Fi\n  (toque na rede) e passe aos jogadores o endereço http://IP:' + PORTA
      : '  Nenhuma rede encontrada: só este computador consegue acessar.');
  }
  console.log(ehAndroid()
    ? '\n  Android: mantenha o Termux aberto (ou com a notificação ativa) e a tela de bateria sem restrições.\n'
    : process.platform === 'win32'
    ? '\n  Se o Windows perguntar sobre o Firewall, permita o acesso em "Redes privadas".\n'
    : process.platform === 'linux'
      ? `\n  Se os celulares não conectarem, libere a porta no firewall (ex.: "sudo ufw allow ${PORTA}/tcp").\n`
      : '\n  Se o firewall perguntar, permita o acesso à rede local.\n');
  abrirNavegador(`http://localhost:${PORTA}`);
}

function ouvir(porta, restantes) {
  // Os dois avisos são registrados a cada tentativa e removidos juntos: um callback deixado
  // por uma tentativa que falhou dispararia depois, anunciando a porta errada.
  const aoOuvir = async () => {
    servidor.removeListener('error', aoFalhar);
    PORTA = porta;
    await prepararEnderecos();
    anunciar();
  };
  const aoFalhar = async (erro) => {
    servidor.removeListener('listening', aoOuvir);
    // Porta em uso (EADDRINUSE) ou reservada pelo Windows (EACCES): tenta a próxima.
    if (erro.code !== 'EADDRINUSE' && erro.code !== 'EACCES') {
      console.error(erro);
      process.exit(1);
    }
    if (await jaEhNossoServidor(porta)) {
      console.log(`\n  O servidor já está ligado em http://localhost:${porta}. Não é preciso abrir outro.\n`);
      abrirNavegador(`http://localhost:${porta}`);
      setTimeout(() => process.exit(0), 1000);
      return;
    }
    if (restantes <= 1) {
      console.error(`\n  Nenhuma porta livre de ${PORTA_PREFERIDA} a ${porta}. Feche algum programa ou escolha outra faixa:`);
      console.error('  set PORTA=4000 && node servidor\\server.js\n');
      process.exit(1);
    }
    ouvir(porta + 1, restantes - 1);
  };
  servidor.once('error', aoFalhar);
  servidor.once('listening', aoOuvir);
  servidor.listen(porta, '0.0.0.0');
}

ouvir(PORTA, TENTATIVAS_DE_PORTA);
