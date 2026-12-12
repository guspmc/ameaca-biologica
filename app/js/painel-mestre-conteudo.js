'use strict';

// Módulo de conteúdo do Mestre. Não lê nem altera Fichas de Personagem.
const CONTEUDO_MESTRE_VAZIO = () => ({ versao: 0, anotacoes: '', encontros: [], documentos: [], itens: [], mapas: [] });
let BESTIARIO_AB = [];
let CRIATURAS_AB = [];
let carregandoBestiarioMestre = false;

async function carregarBestiarioMestre() {
  if (BESTIARIO_AB.length || carregandoBestiarioMestre) return;
  carregandoBestiarioMestre = true;
  try {
    // Em Offline, usa o arquivo estático do próprio PWA (pré-cacheado pelo service worker).
    const origem = estado.modo === 'local' && estado.base ? estado.base : '';
    const dados = await buscar(origem + '/dados/bestiario.json');
    BESTIARIO_AB = Array.isArray(dados) ? dados : [];
    CRIATURAS_AB = BESTIARIO_AB.map(c => ({ id: c.id, nome: c.nome, categoria: c.categoria, pontos: c.pontos }));
    window.BESTIARIO_AB = BESTIARIO_AB;
    if (typeof preencherSeletorCriaturasCombate === 'function') preencherSeletorCriaturasCombate();
    desenharBestiarioMestre();
  } catch (e) {
    const lista = $('bestiario-lista');
    if (lista) lista.textContent = 'Não foi possível carregar o catálogo de B.O.Ws.';
  } finally { carregandoBestiarioMestre = false; }
}
const ORCAMENTO_AB = {
  '1-2': [4, 6, 8], '3-4': [6, 9, 12], '5-6': [8, 12, 16],
  '7-8': [10, 15, 20], '9-10': [12, 18, 24]
};
let conteudoMestre = CONTEUDO_MESTRE_VAZIO();
let carregandoConteudoMestre = false;
let salvandoConteudoMestre = false;
let salvarConteudoPendente = false;
let itemImagemPreviewUrl = null;
let itemImagemPreviewRequisicao = 0;

// Cache isolado por Mesa; o conteúdo privado nunca é gravado no cache público.
function chaveConteudoMestreOffline() { return 'ab-conteudo-mestre:' + String(estado.mesaId || ''); }
function guardarConteudoMestreOffline(pendente = true, mesaId = estado.mesaId, conteudo = conteudoMestre) {
  if (!mesaId || !conteudo) return false;
  try {
    localStorage.setItem('ab-conteudo-mestre:' + String(mesaId), JSON.stringify({
      conteudo, pendente: Boolean(pendente), atualizadoEm: new Date().toISOString()
    }));
    return true;
  } catch { return false; }
}
function envelopeConteudoMestreOffline() {
  try {
    const bruto = localStorage.getItem(chaveConteudoMestreOffline());
    if (!bruto) return null;
    const salvo = JSON.parse(bruto);
    // Migração transparente de snapshots antigos sem envelope de sincronização.
    return salvo && salvo.conteudo && typeof salvo.conteudo === 'object'
      ? salvo : { conteudo: salvo, pendente: true };
  } catch { return null; }
}
function lerConteudoMestreOffline() { return envelopeConteudoMestreOffline()?.conteudo || null; }
function conteudoMestreOfflinePendente() { return envelopeConteudoMestreOffline()?.pendente === true; }

// Caminhos internos ("/api/...") ganham o endereço do servidor atual; links externos ficam como estão.
// O token de sessão só vai para caminhos internos do próprio servidor (começam com /); nunca para endereços externos.
function cabecalhoMesa(u) { return typeof u === 'string' && u.startsWith('/') ? { Authorization: 'Bearer ' + estado.token } : {}; }
function resolverUrl(u) { return typeof u === 'string' && u.startsWith('/') ? estado.base + u : u; }
// Imagens de itens: reduz para no máximo 640 px no lado maior (WebP/JPEG) antes de enviar.
// Economiza espaço no servidor e a imagem cabe na tela do celular. Imagem já pequena vai como está.
const IMAGEM_LADO_MAX = 640;
async function reduzirImagem(arquivo, ladoMax = IMAGEM_LADO_MAX) {
  if (!/^image\/(png|jpeg|webp)$/.test(arquivo.type)) return arquivo;
  let bitmap;
  try { bitmap = await createImageBitmap(arquivo); } catch { throw new Error('Não foi possível ler esta imagem. Use PNG, JPG ou WebP.'); }
  const escala = Math.min(1, ladoMax / Math.max(bitmap.width, bitmap.height));
  if (escala === 1 && arquivo.size <= (ladoMax > IMAGEM_LADO_MAX ? 1024 : 200) * 1024) { bitmap.close(); return arquivo; }
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(bitmap.width * escala));
  tela.height = Math.max(1, Math.round(bitmap.height * escala));
  tela.getContext('2d').drawImage(bitmap, 0, 0, tela.width, tela.height);
  bitmap.close();
  let blob = await new Promise((ok) => tela.toBlob(ok, 'image/webp', 0.85));
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((ok) => tela.toBlob(ok, 'image/jpeg', 0.85)); // navegador sem WebP
  if (!blob) return arquivo;
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], arquivo.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: blob.type });
}

async function enviarArquivoMestre(arquivo) {
  if (!arquivo) throw new Error('Selecione um arquivo.');
  if (arquivo.size > 10 * 1024 * 1024) throw new Error('O arquivo excede o limite de 10 MB.');
  const rota = estado.base + '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/arquivos';
  const resposta = await fetch(rota, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + estado.token, 'Content-Type': arquivo.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(arquivo.name) },
    body: arquivo
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível enviar o arquivo.');
  return dados.url; // caminho relativo: vale em qualquer endereço do servidor (localhost ou rede)
}
async function abrirArquivoMesa(url) {
  const janela = window.open('about:blank', '_blank');
  try {
    const resposta = await fetch(resolverUrl(url), { headers: cabecalhoMesa(url) });
    if (!resposta.ok) throw new Error('Não foi possível abrir o anexo.');
    const temporario = URL.createObjectURL(await resposta.blob());
    if (janela) janela.location.href = temporario;
    else window.location.href = temporario;
    setTimeout(() => URL.revokeObjectURL(temporario), 60000);
  } catch (erro) {
    if (janela) janela.close();
    mensagem($('conteudo-msg') || $('aviso-mesa'), erro.message, 'erro');
  }
}

// Mapas: lado maior de até 2000 px (precisam de mais detalhe que a imagem de um item).
const MAPA_LADO_MAX = 2000;
const EH_IMAGEM_URL = /\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i;

// "Abrir em nova guia": mostra um item, documento ou mapa do Mestre em outra guia, para exibir à mesa (puzzles, pistas, mapas).
// Não entrega nada aos Jogadores. Precisa ser chamado direto de um clique (senão o navegador bloqueia a guia).
async function abrirNovaGuia({ titulo, subtitulo = '', textos = [], arquivoUrl = '' }) {
  const guia = window.open('about:blank', '_blank');
  if (!guia) { mensagem($('conteudo-msg') || $('aviso-mesa'), 'O navegador bloqueou a nova guia. Permita pop-ups para este endereço.', 'aviso'); return; }
  try {
    let imagem = '', anexo = '';
    if (arquivoUrl) {
      if (arquivoUrl.startsWith('/')) {
        const r = await fetch(resolverUrl(arquivoUrl), { headers: cabecalhoMesa(arquivoUrl) });
        if (!r.ok) throw new Error('Não foi possível abrir o arquivo.');
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        setTimeout(() => URL.revokeObjectURL(url), 600000);
        if (/^image\//.test(blob.type)) imagem = url; else anexo = url;
      } else if (EH_IMAGEM_URL.test(arquivoUrl)) imagem = arquivoUrl;
      else anexo = arquivoUrl;
    }
    const textosValidos = textos.filter(Boolean);
    if (anexo && !textosValidos.length && !titulo) { guia.location.href = anexo; return; }
    const d = guia.document;
    d.title = titulo || 'Ameaça Biológica';
    const estilo = d.createElement('style');
    estilo.textContent = 'body{margin:0 auto;padding:24px;max-width:60rem;background:#111;color:#eee;font:16px/1.5 system-ui,sans-serif}h1{font-size:1.6rem;margin:0 0 4px}.sub{color:#9a9a9a;margin:0 0 16px}img{display:block;max-width:100%;height:auto;margin:16px auto;cursor:zoom-in}img.cheia{max-width:none;cursor:zoom-out}p{white-space:pre-wrap}a{color:#e66}';
    d.head.append(estilo);
    const h1 = d.createElement('h1'); h1.textContent = titulo || '';
    d.body.append(h1);
    if (subtitulo) { const sub = d.createElement('p'); sub.className = 'sub'; sub.textContent = subtitulo; d.body.append(sub); }
    if (imagem) {
      const img = d.createElement('img'); img.src = imagem; img.alt = titulo || 'Imagem';
      img.addEventListener('click', () => img.classList.toggle('cheia'));
      d.body.append(img);
    }
    for (const t of textosValidos) { const p = d.createElement('p'); p.textContent = t; d.body.append(p); }
    if (anexo) { const a = d.createElement('a'); a.href = anexo; a.textContent = 'Abrir arquivo anexo'; d.body.append(a); }
  } catch (erro) {
    guia.close();
    mensagem($('conteudo-msg') || $('aviso-mesa'), erro.message, 'erro');
  }
}

function apiConteudoMestre(metodo = 'GET', corpo) {
  return buscar(estado.base + '/api/painel-mestre/' + encodeURIComponent(estado.mesaId) + '/conteudo', {
    method: metodo,
    headers: { Authorization: 'Bearer ' + estado.token, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
}

async function carregarConteudoMestre(silencioso = true) {
  if (!estado.mesaId || estado.mesaAtual?.papel !== 'mestre' || carregandoConteudoMestre) return;
  const raiz = $('bloco-conteudo-mestre');
  if (raiz && raiz.contains(document.activeElement)) {
    mensagem($('conteudo-msg'), 'O conteúdo foi atualizado em outra sessão. Suas alterações locais foram preservadas; salve para verificar conflito ou carregue a versão do servidor.', 'aviso');
    if ($('conteudo-conflito')) $('conteudo-conflito').hidden = false;
    return;
  }
  const local = lerConteudoMestreOffline();
  if (estado.modo !== 'local') {
    if (local) { conteudoMestre = local; desenharConteudoMestre(); }
    return;
  }
  if (local && conteudoMestreOfflinePendente()) {
    conteudoMestre = local;
    desenharConteudoMestre();
    await salvarConteudoMestre();
    return;
  }
  carregandoConteudoMestre = true;
  try {
    const r = await apiConteudoMestre();
    conteudoMestre = r.conteudo || CONTEUDO_MESTRE_VAZIO();
    guardarConteudoMestreOffline(false);
    if ($('conteudo-conflito')) $('conteudo-conflito').hidden = true;
    desenharConteudoMestre();
  } catch (e) {
    if (local) { conteudoMestre = local; desenharConteudoMestre(); }
    if (!silencioso) mensagem($('aviso-mesa'), e.message, local ? 'aviso' : 'erro');
  } finally { carregandoConteudoMestre = false; }
}

async function salvarConteudoMestre() {
  if (salvandoConteudoMestre) { salvarConteudoPendente = true; return; }
  const mesaIdDaOperacao = estado.mesaId;
  if (!mesaIdDaOperacao) return;
  if (estado.modo !== 'local') {
    const salvo = guardarConteudoMestreOffline(true, mesaIdDaOperacao);
    desenharConteudoMestre();
    mensagem($('conteudo-msg'), salvo ? 'Alterações guardadas neste aparelho. Serão sincronizadas quando o servidor voltar.' : 'Não foi possível guardar as alterações offline neste navegador.', 'aviso');
    return;
  }
  salvandoConteudoMestre = true;
  let erro = null;
  let ultimaCopiaEnviada = null;
  let mesaMudouDuranteGravacao = false;
  try {
    do {
      salvarConteudoPendente = false;
      const copia = JSON.parse(JSON.stringify(conteudoMestre));
      ultimaCopiaEnviada = copia;
      const r = await apiConteudoMestre('PUT', copia);
      if (estado.mesaId !== mesaIdDaOperacao) {
        guardarConteudoMestreOffline(false, mesaIdDaOperacao, copia);
        mesaMudouDuranteGravacao = true;
        break;
      }
      const houveEdicaoDuranteEnvio = JSON.stringify(conteudoMestre) !== JSON.stringify(copia);
      if (houveEdicaoDuranteEnvio) {
        conteudoMestre.versao = r.conteudo.versao;
        salvarConteudoPendente = true;
        guardarConteudoMestreOffline(true, mesaIdDaOperacao, conteudoMestre);
      } else {
        conteudoMestre = r.conteudo;
        guardarConteudoMestreOffline(false, mesaIdDaOperacao, conteudoMestre);
      }
    } while (salvarConteudoPendente);
  } catch (e) {
    erro = e;
    guardarConteudoMestreOffline(true, mesaIdDaOperacao,
      estado.mesaId === mesaIdDaOperacao ? conteudoMestre : (ultimaCopiaEnviada || conteudoMestre));
  }
  finally {
    salvandoConteudoMestre = false;
    if (estado.mesaId === mesaIdDaOperacao) {
      desenharConteudoMestre();
      globalThis.restaurarPaginaPainelMestre?.(mesaIdDaOperacao);
      if (erro) {
        mensagem($('conteudo-msg'), erro.status === 409 ? erro.message : 'Não foi possível sincronizar. As alterações permanecem guardadas neste aparelho.', erro.status === 409 ? 'erro' : 'aviso');
        if (erro.status === 409 && $('conteudo-conflito')) $('conteudo-conflito').hidden = false;
      } else if (!mesaMudouDuranteGravacao) {
        if ($('conteudo-conflito')) $('conteudo-conflito').hidden = true;
        mensagem($('conteudo-msg'), 'Alterações salvas e sincronizadas.', 'info');
      }
    }
  }
}

function calcularOrcamentoAB(nivel, jogadores, dificuldade) {
  const faixa = nivel <= 2 ? '1-2' : nivel <= 4 ? '3-4' : nivel <= 6 ? '5-6' : nivel <= 8 ? '7-8' : '9-10';
  const base = ORCAMENTO_AB[faixa][dificuldade];
  return Math.max(1, Math.round(base * (1 + (jogadores - 4) * 0.25)));
}

function avaliarUsoOrcamentoAB(pontos, limite) {
  const percentual = limite > 0 ? Math.round((pontos / limite) * 100) : 0;
  let leitura;
  if (pontos === 0) leitura = 'Nenhuma criatura foi selecionada.';
  else if (percentual >= 90) leitura = 'Orçamento bem aproveitado.';
  else if (percentual >= 70) leitura = 'Encontro abaixo do orçamento; há margem para reforçar a composição.';
  else leitura = 'Encontro consideravelmente abaixo do orçamento; considere adicionar ameaças ou assumir um combate mais leve.';
  return { percentual, leitura };
}

function sortearEncontroAB(nivel, jogadores, dificuldade) {
  const limite = calcularOrcamentoAB(nivel, jogadores, dificuldade);
  const escolhidas = [];
  let pontos = 0;
  const elegiveis = CRIATURAS_AB.filter(c => c.categoria !== 'Perseguidor' && c.categoria !== 'Chefe' && c.pontos <= limite);
  for (let i = 0; i < 12; i++) {
    const disponiveis = elegiveis.filter(c => pontos + c.pontos <= limite);
    if (!disponiveis.length) break;
    const c = disponiveis[Math.floor(Math.random() * disponiveis.length)];
    escolhidas.push(c.id);
    pontos += c.pontos;
    if (pontos >= limite || Math.random() < 0.28) break;
  }
  const contagem = {};
  for (const id of escolhidas) contagem[id] = (contagem[id] || 0) + 1;
  const criaturas = Object.entries(contagem).map(([id, quantidade]) => ({ id, quantidade }));
  return { pontos, limite, ...avaliarUsoOrcamentoAB(pontos, limite), criaturas,
    composicao: criaturas.map(x => x.quantidade + ' × ' + (CRIATURAS_AB.find(c => c.id === x.id)?.nome || x.id)).join(', ') };
}

function elemento(tag, texto, classe) {
  const e = document.createElement(tag);
  if (texto !== undefined) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}
function campoConteudo(rotulo, id, tipo = 'input', valor = '') {
  const l = elemento('label', rotulo);
  const e = elemento(tipo);
  e.id = id;
  e.value = valor;
  if (tipo === 'input') e.maxLength = 100;
  return [l, e];
}
// Campos lado a lado: cada par (rótulo + controle) vira uma célula; células seguidas dividem a linha.
function parCampos(...pares) {
  return pares.map(([r, c]) => { const d = elemento('div', '', 'campo-celula'); d.append(...[].concat(r, c)); return d; });
}
function linhaBotoes(...botoes) { const d = elemento('div', '', 'linha botoes-form'); d.append(...botoes); return d; }
function novoIdConteudo() { return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); }

let documentoEmEdicao = null;
let itemEmEdicao = null;
let mapaEmEdicao = null;
let abaConteudoMestre = 'itens'; // a aba escolhida sobrevive a um redesenho da Mesa

function cancelarEdicaoDocumento() {
  documentoEmEdicao = null;
  $('doc-titulo').value = '';
  $('doc-tipo').selectedIndex = 0;
  $('doc-conteudo').value = '';
  $('doc-arquivo').value = '';
  $('doc-visivel').checked = false;
  $('doc-guardar').textContent = 'Salvar documento';
  $('doc-cancelar').hidden = true;
}
function editarDocumentoMestre(id) {
  const doc = conteudoMestre.documentos.find(x => x.id === id);
  if (!doc) return;
  documentoEmEdicao = id;
  $('doc-titulo').value = doc.titulo;
  $('doc-tipo').value = doc.tipo;
  $('doc-conteudo').value = doc.conteudo;
  $('doc-arquivo').value = doc.arquivoUrl || '';
  $('doc-visivel').checked = Boolean(doc.visivel);
  $('doc-guardar').textContent = 'Salvar alterações';
  $('doc-cancelar').hidden = false;
  $('doc-titulo').focus();
}
function cancelarEdicaoItem() {
  itemEmEdicao = null;
  $('item-nome').value = '';
  $('item-categoria').selectedIndex = 0;
  $('item-descricao').value = '';
  $('item-efeito').value = '';
  $('item-espacos').value = '1';
  $('item-imagem').value = '';
  $('item-imagem-preview').hidden = true;
  $('item-publicar').checked = false;
  $('item-guardar').textContent = 'Salvar item';
  $('item-cancelar').hidden = true;
}
function editarItemMestre(id) {
  const item = conteudoMestre.itens.find(x => x.id === id);
  if (!item) return;
  itemEmEdicao = id;
  $('item-nome').value = item.nome;
  $('item-categoria').value = item.categoria;
  $('item-descricao').value = item.descricao;
  $('item-efeito').value = item.efeito;
  $('item-espacos').value = String(Number.isInteger(item.espacos) ? item.espacos : 1);
  $('item-imagem').value = item.imagemUrl || '';
  atualizarPreviewImagemItem();
  $('item-publicar').checked = Boolean(item.visivel);
  $('item-guardar').textContent = 'Salvar alterações';
  $('item-cancelar').hidden = false;
  $('item-nome').focus();
}

function cancelarEdicaoMapa() {
  mapaEmEdicao = null;
  $('mapa-titulo').value = '';
  $('mapa-descricao').value = '';
  $('mapa-arquivo').value = '';
  $('mapa-publicar').checked = false;
  $('mapa-guardar').textContent = 'Salvar mapa';
  $('mapa-cancelar').hidden = true;
}
function editarMapaMestre(id) {
  const mapa = (conteudoMestre.mapas || []).find(x => x.id === id);
  if (!mapa) return;
  mapaEmEdicao = id;
  $('mapa-titulo').value = mapa.titulo;
  $('mapa-descricao').value = mapa.descricao || '';
  $('mapa-arquivo').value = mapa.arquivoUrl || '';
  $('mapa-publicar').checked = Boolean(mapa.visivel);
  $('mapa-guardar').textContent = 'Salvar alterações';
  $('mapa-cancelar').hidden = false;
  $('mapa-titulo').focus();
}

function atualizarPreviewImagemItem() {
  const preview = $('item-imagem-preview');
  const url = $('item-imagem')?.value.trim() || '';
  const requisicao = ++itemImagemPreviewRequisicao;
  if (itemImagemPreviewUrl) {
    URL.revokeObjectURL(itemImagemPreviewUrl);
    itemImagemPreviewUrl = null;
  }
  try {
    const parsed = new URL(url, estado.base);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('URL inválida');
    preview.hidden = false;
    if (url.startsWith('/api/mesas/')) {
      preview.removeAttribute('src');
      fetch(resolverUrl(url), { headers: cabecalhoMesa(url) })
        .then(resposta => resposta.ok ? resposta.blob() : Promise.reject())
        .then(blob => {
          if (requisicao !== itemImagemPreviewRequisicao) return;
          itemImagemPreviewUrl = URL.createObjectURL(blob);
          preview.src = itemImagemPreviewUrl;
        })
        .catch(() => { if (requisicao === itemImagemPreviewRequisicao) preview.hidden = true; });
    } else preview.src = url;
  } catch { preview.removeAttribute('src'); preview.hidden = true; }
}

function desenharBestiarioMestre(filtro = '') {
  const lista = $('bestiario-lista');
  if (!lista) return;
  lista.replaceChildren();
  const termo = String(filtro).trim().toLocaleLowerCase('pt-BR');
  const criaturas = BESTIARIO_AB.filter(c => !termo || [c.nome,c.categoria,c.funcao,c.tamanho].join(' ').toLocaleLowerCase('pt-BR').includes(termo));
  if (!criaturas.length) { lista.append(elemento('p', BESTIARIO_AB.length ? 'Nenhuma criatura encontrada.' : 'Carregando catálogo…', 'dica')); return; }
  for (const c of criaturas) {
    const detalhe = elemento('details', '', 'bestiario-criatura');
    const resumo = elemento('summary', c.nome + ' · ' + c.categoria + (c.categoria === 'Perseguidor' ? ' · ameaça especial' : ' (' + c.pontos + ' pts)'));
    detalhe.append(resumo);
    detalhe.append(elemento('p', c.funcao + ' · ' + c.tamanho, 'dica'));
    detalhe.append(elemento('p', 'PV ' + c.pv + ' · Defesa ' + c.defesa + ' · Movimento ' + c.movimento));
    detalhe.append(elemento('p', 'FOR ' + c.atributos.for + ' · AGI ' + c.atributos.agi + ' · VIG ' + c.atributos.vig + ' · AST ' + c.atributos.ast + ' · Iniciativa +' + c.iniciativa));
    detalhe.append(elemento('p', 'Fortitude +' + c.resistencias.fortitude + ' · Reflexos +' + c.resistencias.reflexos + ' · Vontade +' + c.resistencias.vontade + ' · Percepção +' + c.resistencias.percepcao));
    const ataques = elemento('div'); ataques.append(elemento('strong','Ataques'));
    for (const ataque of c.ataques) ataques.append(elemento('p',ataque));
    detalhe.append(ataques);
    const tracos = elemento('div'); tracos.append(elemento('strong','Traços'));
    for (const traco of c.tracos) tracos.append(elemento('p',traco));
    detalhe.append(tracos);
    lista.append(detalhe);
  }
  const rodape = elemento('p', criaturas.length + ' de ' + BESTIARIO_AB.length + ' criaturas', 'dica');
  lista.append(rodape);
}

function desenharConteudoMestre() {
  const raiz = $('bloco-conteudo-mestre');
  if (!raiz) return;
  if (!Array.isArray(conteudoMestre.mapas)) conteudoMestre.mapas = [];
  $('anotacoes-mestre').value = conteudoMestre.anotacoes || '';
  const encontros = $('encontros-mestre'); encontros.replaceChildren();
  for (const item of conteudoMestre.encontros) {
    const li = elemento('li', '', 'registro-mestre');
    li.append(elemento('strong', item.nome || 'Encontro sem título'));
    li.append(elemento('p', 'Nível ' + (item.nivel || '—') + ' · ' + (item.jogadores || '—') + ' personagens · ' + (item.dificuldade || '—')));
    const avaliacao = avaliarUsoOrcamentoAB(item.pontos || 0, item.orcamento || 0);
    li.append(elemento('p', (item.pontos || 0) + ' / ' + (item.orcamento || '—') + ' pontos (' + avaliacao.percentual + '%) · ' + (item.composicao || 'Sem composição')));
    li.append(elemento('p', avaliacao.leitura, 'dica'));
    if (item.cenario) li.append(elemento('p', 'Cenário: ' + item.cenario));
    if (item.direcao) li.append(elemento('p', 'Direção: ' + item.direcao));
    const acoes = elemento('div', '', 'linha');
    const editar = elemento('button', 'Editar encontro', 'botao pequeno');
    editar.type = 'button';
    const duplicar = elemento('button', 'Duplicar', 'botao pequeno');
    duplicar.type = 'button';
    duplicar.addEventListener('click', () => {
      const copia = JSON.parse(JSON.stringify(item));
      copia.id = novoIdConteudo();
      copia.nome = (item.nome || 'Encontro sem título') + ' (cópia)';
      const indice = conteudoMestre.encontros.findIndex(x => x.id === item.id);
      conteudoMestre.encontros.splice(indice < 0 ? 0 : indice + 1, 0, copia);
      salvarConteudoMestre();
    });
    const remover = elemento('button', 'Excluir', 'botao pequeno perigo');
    remover.type = 'button'; remover.addEventListener('click', () => { if (!confirm('Excluir este encontro preparado?')) return; conteudoMestre.encontros = conteudoMestre.encontros.filter(x => x.id !== item.id); salvarConteudoMestre(); });
    const editor = elemento('form', '', 'editor-encontro-mestre'); editor.hidden = true;
    const campos = {};
    const adicionarCampo = (chave, rotulo, tipo = 'text') => {
      const label = elemento('label', rotulo);
      const input = elemento('input'); input.type = tipo; input.value = item[chave] ?? '';
      input.maxLength = chave === 'composicao' || chave === 'cenario' || chave === 'direcao' ? 12000 : 100;
      if (tipo === 'number') { input.min = '0'; input.max = '100'; input.step = '1'; }
      label.append(input); editor.append(label); campos[chave] = input;
    };
    adicionarCampo('nome','Nome do encontro');
    adicionarCampo('nivel','Nível','number');
    adicionarCampo('jogadores','Quantidade de personagens','number');
    const labelDificuldade = elemento('label','Intensidade');
    const selectDificuldade = elemento('select');
    for (const valor of ['Tenso','Difícil','Brutal']) { const op = elemento('option',valor); op.value = valor; selectDificuldade.append(op); }
    selectDificuldade.value = item.dificuldade || 'Tenso'; labelDificuldade.append(selectDificuldade); editor.append(labelDificuldade); campos.dificuldade = selectDificuldade;
    adicionarCampo('pontos','Pontos da composição','number');
    adicionarCampo('orcamento','Orçamento','number');
    adicionarCampo('composicao','Composição');
    adicionarCampo('cenario','Cenário');
    adicionarCampo('direcao','Direção / comportamento');
    const salvar = elemento('button','Salvar alterações','botao pequeno primario'); salvar.type = 'submit';
    const cancelar = elemento('button','Cancelar','botao pequeno'); cancelar.type = 'button'; cancelar.addEventListener('click',()=>{editor.hidden=true;});
    editor.append(salvar,cancelar);
    editar.addEventListener('click',()=>{editor.hidden=!editor.hidden;});
    editor.addEventListener('submit',e=>{
      e.preventDefault();
      for (const chave of ['nome','composicao','cenario','direcao']) item[chave] = campos[chave].value.trim();
      for (const chave of ['nivel','jogadores','pontos','orcamento']) {
        const valor = Number(campos[chave].value);
        if (!Number.isInteger(valor) || valor < 0 || valor > 100) { mensagem($('conteudo-msg'),'Informe valores inteiros entre 0 e 100 nos campos numéricos.','aviso'); campos[chave].focus(); return; }
        item[chave] = valor;
      }
      item.dificuldade = campos.dificuldade.value;
      if (!item.nome) { mensagem($('conteudo-msg'),'Informe um nome para o encontro.','aviso'); campos.nome.focus(); return; }
      salvarConteudoMestre();
    });
    if (Array.isArray(item.criaturas) && item.criaturas.length) {
      const preparar = elemento('button', 'Preparar combate', 'botao pequeno primario'); preparar.type = 'button';
      preparar.addEventListener('click', () => {
        if (typeof window.prepararEncontroNoCombate !== 'function') { mensagem($('conteudo-msg'), 'O módulo de combate ainda não está pronto nesta tela.', 'aviso'); return; }
        window.prepararEncontroNoCombate(item);
      });
      acoes.append(preparar);
    }
    acoes.append(editar,duplicar,remover);
    li.append(acoes,editor); encontros.append(li);
  }
  const documentos = $('documentos-mestre'); documentos.replaceChildren();
  for (const item of conteudoMestre.documentos) {
    const li = elemento('li', '', 'registro-mestre');
    li.append(elemento('strong', item.titulo), elemento('p', item.tipo + (item.visivel ? ' · marcado para compartilhar' : ' · privado')));
    const editarDoc = elemento('button', 'Editar', 'botao pequeno');
    editarDoc.type = 'button'; editarDoc.addEventListener('click', () => editarDocumentoMestre(item.id));
    const publicar = elemento('button', item.visivel ? 'Retirar publicação' : 'Publicar', 'botao pequeno');
    publicar.type = 'button'; publicar.addEventListener('click', () => { item.visivel = !item.visivel; salvarConteudoMestre(); });
    const remover = elemento('button', 'Excluir', 'botao pequeno perigo');
    remover.type = 'button'; remover.addEventListener('click', () => { if (!confirm('Excluir este documento?')) return; conteudoMestre.documentos = conteudoMestre.documentos.filter(x => x.id !== item.id); salvarConteudoMestre(); });
    if (item.arquivoUrl) { const link = elemento('a', 'Abrir arquivo anexo'); link.href = resolverUrl(item.arquivoUrl); if (item.arquivoUrl.includes('/api/mesas/')) link.addEventListener('click', e => { e.preventDefault(); abrirArquivoMesa(item.arquivoUrl); }); else { link.target = '_blank'; link.rel = 'noopener noreferrer'; } li.append(link); }
    const guiaDoc = elemento('button', 'Abrir em nova guia', 'botao pequeno'); guiaDoc.type = 'button'; guiaDoc.dataset.acao = 'nova-guia';
    guiaDoc.addEventListener('click', () => abrirNovaGuia({ titulo: item.titulo, subtitulo: item.tipo, textos: [item.conteudo], arquivoUrl: item.arquivoUrl }));
    li.append(guiaDoc, editarDoc, publicar, remover); documentos.append(li);
  }
  const itens = $('itens-mestre'); itens.replaceChildren();
  for (const item of conteudoMestre.itens) {
    const li = elemento('li', '', 'registro-mestre');
    li.append(elemento('strong', item.nome), elemento('p', (item.categoria || 'Item') + ' · ' + (item.efeito || item.descricao || 'Sem efeito descrito')));
    if (item.imagemUrl) {
      const img = elemento('img'); img.alt = 'Imagem de ' + item.nome; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.className = 'item-imagem-mestre';
      if (item.imagemUrl.startsWith('/api/mesas/')) fetch(resolverUrl(item.imagemUrl), { headers: cabecalhoMesa(item.imagemUrl) }).then(r => r.ok ? r.blob() : Promise.reject()).then(blob => {
              if (!img.isConnected) return;
              const url = URL.createObjectURL(blob);
              urlsImagemPublicaMesa.add(url);
              img.src = url;
            }).catch(() => {});
      else img.src = item.imagemUrl;
      li.append(img);
    }
    const estadoPublicacao = elemento('span', item.visivel ? 'Publicado para Jogadores' : 'Privado', 'dica');
    const editar = elemento('button', 'Editar', 'botao pequeno');
    editar.type = 'button'; editar.addEventListener('click', () => editarItemMestre(item.id));
    const publicar = elemento('button', item.visivel ? 'Retirar publicação' : 'Publicar', 'botao pequeno');
    publicar.type = 'button'; publicar.addEventListener('click', () => { item.visivel = !item.visivel; salvarConteudoMestre(); });
    const remover = elemento('button', 'Excluir', 'botao pequeno perigo');
    remover.type = 'button'; remover.addEventListener('click', () => { if (!confirm('Excluir este item personalizado? As cópias que os Jogadores já têm nas Fichas e no Baú também serão apagadas.')) return; conteudoMestre.itens = conteudoMestre.itens.filter(x => x.id !== item.id); salvarConteudoMestre(); });
    const guiaItem = elemento('button', 'Abrir em nova guia', 'botao pequeno'); guiaItem.type = 'button'; guiaItem.dataset.acao = 'nova-guia';
    guiaItem.addEventListener('click', () => abrirNovaGuia({ titulo: item.nome, subtitulo: item.categoria, textos: [item.descricao, item.efeito ? 'Efeito / regra: ' + item.efeito : ''], arquivoUrl: item.imagemUrl }));
    li.append(estadoPublicacao, guiaItem, editar, publicar, remover); itens.append(li);
  }
  const mapas = $('mapas-mestre'); mapas.replaceChildren();
  for (const item of conteudoMestre.mapas) {
    const li = elemento('li', '', 'registro-mestre');
    li.append(elemento('strong', item.titulo), elemento('p', (item.descricao || 'Sem descrição') + (item.visivel ? ' · compartilhado com os Jogadores' : ' · privado')));
    const guia = elemento('button', 'Abrir em nova guia', 'botao pequeno'); guia.type = 'button'; guia.dataset.acao = 'nova-guia';
    guia.addEventListener('click', () => abrirNovaGuia({ titulo: item.titulo, subtitulo: 'Mapa', textos: [item.descricao], arquivoUrl: item.arquivoUrl }));
    const editarMapa = elemento('button', 'Editar', 'botao pequeno'); editarMapa.type = 'button'; editarMapa.addEventListener('click', () => editarMapaMestre(item.id));
    const publicarMapa = elemento('button', item.visivel ? 'Retirar publicação' : 'Enviar aos Jogadores', 'botao pequeno'); publicarMapa.type = 'button';
    publicarMapa.addEventListener('click', () => { item.visivel = !item.visivel; salvarConteudoMestre(); });
    const removerMapa = elemento('button', 'Excluir', 'botao pequeno perigo'); removerMapa.type = 'button';
    removerMapa.addEventListener('click', () => { if (!confirm('Excluir este mapa?')) return; conteudoMestre.mapas = conteudoMestre.mapas.filter(x => x.id !== item.id); salvarConteudoMestre(); });
    li.append(guia, editarMapa, publicarMapa, removerMapa); mapas.append(li);
  }
}

function montarConteudoMestre() {
  if (estado.mesaAtual?.papel !== 'mestre' || $('bloco-conteudo-mestre')) return;
  const raiz = $('conteudo-mesa');
  const card = elemento('section', '', 'cartao painel-conteudo'); card.id = 'bloco-conteudo-mestre';
  card.append(elemento('h2', 'Conteúdo Personalizado'));
  const menu = elemento('nav', '', 'menu-conteudo-mestre'); menu.setAttribute('aria-label', 'Seções do Painel do Mestre');
  const abas = [['itens','Itens'],['documentos','Docs / Files'],['mapas','Mapas'],['bestiario','Bestiário'],['encontros','Encontros e notas']];
  const paineis = {};
  const trocarAba = (nome) => { abaConteudoMestre = nome; for (const [chave] of abas) { if (paineis[chave]) paineis[chave].hidden = chave !== nome; const botao = menu.querySelector('[data-aba="' + chave + '"]'); if (botao) { botao.setAttribute('aria-selected', String(chave === nome)); botao.tabIndex = chave === nome ? 0 : -1; } } };
  for (const [chave, rotulo] of abas) { const botao = elemento('button', rotulo, 'botao pequeno'); botao.type = 'button'; botao.dataset.aba = chave; botao.setAttribute('role','tab'); botao.setAttribute('aria-selected',String(chave==='itens')); botao.addEventListener('click',()=>trocarAba(chave)); menu.append(botao); }
  card.append(menu);
  const msg = elemento('p', '', 'mensagem'); msg.id = 'conteudo-msg'; msg.hidden = true;
  const conflito = elemento('button', 'Descartar alterações locais e carregar a versão do servidor', 'botao pequeno');
  conflito.id = 'conteudo-conflito'; conflito.type = 'button'; conflito.hidden = true;
  conflito.addEventListener('click', () => {
    if (!confirm('Isso substituirá o conteúdo local desta Mesa pela versão salva no servidor. Deseja continuar?')) return;
    carregarConteudoMestre(false);
  });
  card.append(msg, conflito);

  const encontro = elemento('section', '', 'subpainel-mestre'); encontro.dataset.secao = 'encontros'; paineis.encontros = encontro;
  encontro.append(elemento('h3', 'Criador de encontros'));
  const form = elemento('form', '', 'form-encontro-mestre');
  const [ln, nivel] = campoConteudo('Nível da Mesa', 'encontro-nivel', 'select');
  for (let i = 1; i <= 10; i++) { const o = elemento('option', 'Nível ' + i); o.value = i; nivel.append(o); }
  nivel.value = estado.mesaAtual.limiteNivel || 1;
  const [lj, jogadores] = campoConteudo('Quantidade de personagens', 'encontro-jogadores', 'select');
  for (let i = 1; i <= 9; i++) { const o = elemento('option', String(i)); o.value = i; jogadores.append(o); }
  jogadores.value = Math.max(1, (estado.mesaAtual.jogadores || []).filter(j => j.status === 'aprovado').length);
  const [ld, dificuldade] = campoConteudo('Intensidade', 'encontro-dificuldade', 'select');
  for (const [v, t] of [[0, 'Tenso'], [1, 'Difícil'], [2, 'Brutal']]) { const o = elemento('option', t); o.value = v; dificuldade.append(o); }
  const resultado = elemento('p', 'Defina nível, tamanho do grupo e intensidade para calcular o orçamento.', 'dica'); resultado.id = 'encontro-resultado';
  const gerar = elemento('button', 'Sortear composição', 'botao primario'); gerar.type = 'button';
  gerar.addEventListener('click', () => {
    const n = Number(nivel.value), j = Number(jogadores.value), d = Number(dificuldade.value);
    const r = sortearEncontroAB(n, j, d);
    resultado.textContent = 'Orçamento: ' + r.limite + ' pontos · Sorteio: ' + r.pontos + ' pontos (' + r.percentual + '%) · ' + r.composicao + '. ' + r.leitura + ' Perseguidores e Chefes não entram no sorteio automático. A leitura do aproveitamento é apenas uma referência prática, não uma regra adicional do livro.';
    form.dataset.sorteio = JSON.stringify({ nivel: n, jogadores: j, dificuldade: ['Tenso', 'Difícil', 'Brutal'][d], ...r });
  });
  const manual = elemento('fieldset','','composicao-manual-mestre');
  manual.append(elemento('legend','Montagem manual da composição'));
  manual.append(elemento('p','Escolha criaturas, chefes e Perseguidores. Perseguidores não consomem pontos do orçamento e não entram no sorteio automático.', 'dica'));
  const linhasManual = elemento('div'); linhasManual.id='encontro-composicao-linhas';
  const adicionarLinhaManual = (id='',qtd=1) => {
    const linha=elemento('div','','linha composicao-manual-linha');
    const seletor=elemento('select'); seletor.setAttribute('aria-label','Criatura da composição');
    const vazio=elemento('option','Selecione uma criatura');vazio.value='';seletor.append(vazio);
    for(const criatura of BESTIARIO_AB){const op=elemento('option',criatura.nome+' · '+criatura.categoria);op.value=criatura.id;seletor.append(op);}
    seletor.value=id;
    const quantidade=elemento('input');quantidade.type='number';quantidade.min='1';quantidade.max='20';quantidade.value=String(qtd);quantidade.setAttribute('aria-label','Quantidade');
    const remover=elemento('button','Remover','botao pequeno perigo');remover.type='button';remover.addEventListener('click',()=>linha.remove());
    linha.append(seletor,quantidade,remover);linhasManual.append(linha);
  };
  adicionarLinhaManual();
  const mais=elemento('button','Adicionar criatura','botao pequeno');mais.type='button';mais.addEventListener('click',()=>adicionarLinhaManual());
  const calcularManual=elemento('button','Calcular composição manual','botao');calcularManual.type='button';
  calcularManual.addEventListener('click',()=>{
    const criaturas=[];let pontos=0;let erro=false;
    for(const linha of linhasManual.children){
      const id=linha.querySelector('select').value,qtd=Number(linha.querySelector('input').value);
      if(!id)continue;
      const criatura=BESTIARIO_AB.find(x=>x.id===id);
      if(!criatura||!Number.isInteger(qtd)||qtd<1||qtd>20){erro=true;break;}
      const atual=criaturas.find(x=>x.id===id);
      if(atual)atual.quantidade+=qtd;else criaturas.push({id,quantidade:qtd});
      if(criatura.categoria!=='Perseguidor')pontos+=criatura.pontos*qtd;
    }
    if(erro||!criaturas.length){mensagem(msg,'Selecione ao menos uma criatura e use quantidades inteiras entre 1 e 20.','aviso');return;}
    const n=Number(nivel.value),j=Number(jogadores.value),d=Number(dificuldade.value),limite=calcularOrcamentoAB(n,j,d);
    const nomes=criaturas.map(x=>x.quantidade+' × '+BESTIARIO_AB.find(c=>c.id===x.id).nome);
    const perseguidores=criaturas.filter(x=>BESTIARIO_AB.find(c=>c.id===x.id).categoria==='Perseguidor').length;
    const resumo=nomes.join(', ');
    const avaliacao=avaliarUsoOrcamentoAB(pontos,limite);
    resultado.textContent='Composição manual: '+resumo+'. Pontos: '+pontos+' / '+limite+' ('+avaliacao.percentual+'%).'+(perseguidores?' Perseguidores incluídos fora do orçamento comum.':'')+' '+avaliacao.leitura;
    form.dataset.sorteio=JSON.stringify({nivel:n,jogadores:j,dificuldade:['Tenso','Difícil','Brutal'][d],pontos,limite,criaturas,composicao:resumo});
  });
  manual.append(linhasManual,mais,calcularManual);
  const [lc, cenario] = campoConteudo('Cenário', 'encontro-cenario');
  const [ldir, direcao] = campoConteudo('Direção / comportamento', 'encontro-direcao', 'textarea');
  const salvarEncontro = elemento('button', 'Guardar encontro', 'botao'); salvarEncontro.type = 'submit';
  gerar.id = 'encontro-sortear'; gerar.hidden = !modoAuto();
  form.append(...parCampos([ln, nivel], [lj, jogadores], [ld, dificuldade]), gerar, resultado, manual, ...parCampos([lc, cenario], [ldir, direcao]), salvarEncontro);
  form.addEventListener('submit', e => {
    e.preventDefault();
    let s; try { s = JSON.parse(form.dataset.sorteio || 'null'); } catch {}
    if (!s) { mensagem(msg, 'Faça um sorteio antes de guardar o encontro.', 'aviso'); return; }
    conteudoMestre.encontros.unshift({ id: novoIdConteudo(), nome: 'Encontro · Nível ' + s.nivel, nivel: s.nivel, jogadores: s.jogadores, dificuldade: s.dificuldade, pontos: s.pontos, orcamento: s.limite, composicao: s.composicao, criaturas: s.criaturas || [], cenario: cenario.value, direcao: direcao.value });
    form.dataset.sorteio = ''; salvarConteudoMestre();
  });
  encontro.append(form); card.append(encontro);

  const anotacoes = elemento('section', '', 'subpainel-mestre'); anotacoes.dataset.secao = 'encontros'; anotacoes.append(elemento('h3', 'Anotações da Mesa'));
  const notas = elemento('textarea'); notas.id = 'anotacoes-mestre'; notas.rows = 5; notas.maxLength = 12000; notas.placeholder = 'Pistas, decisões, nomes, acontecimentos…';
  const salvarNotas = elemento('button', 'Salvar anotações', 'botao'); salvarNotas.type = 'button';
  salvarNotas.addEventListener('click', () => { conteudoMestre.anotacoes = notas.value; salvarConteudoMestre(); });
  anotacoes.append(notas, salvarNotas); encontro.append(anotacoes);

  const bestiario = elemento('section', '', 'subpainel-mestre'); bestiario.dataset.secao = 'bestiario'; paineis.bestiario = bestiario;
  bestiario.append(elemento('h3', 'Bestiário de B.O.Ws.'));
  bestiario.append(elemento('p', 'Catálogo do Arquivo do Mestre v1.0. Os valores são referências da ficha impressa; ajustes de cena ficam a cargo do Mestre.', 'dica'));
  const buscaBestiario = elemento('input'); buscaBestiario.type = 'search'; buscaBestiario.id = 'bestiario-busca'; buscaBestiario.placeholder = 'Buscar criatura, categoria ou função…'; buscaBestiario.maxLength = 80;
  buscaBestiario.addEventListener('input', () => desenharBestiarioMestre(buscaBestiario.value));
  const listaBestiario = elemento('div', '', 'lista-bestiario'); listaBestiario.id = 'bestiario-lista';
  bestiario.append(buscaBestiario, listaBestiario); card.append(bestiario);

  const docs = elemento('section', '', 'subpainel-mestre'); docs.dataset.secao = 'documentos'; paineis.documentos = docs; docs.append(elemento('h3', 'Documentos narrativos'));
  const fd = elemento('form', '', 'form-encontro-mestre');
  const [ldt, tituloDoc] = campoConteudo('Título', 'doc-titulo');
  const [ldtipo, tipoDoc] = campoConteudo('Tipo', 'doc-tipo', 'select');
  for (const t of ['Relatório', 'E-mail', 'Bilhete', 'Arquivo', 'Pista', 'Outro']) { const o = elemento('option', t); o.value = t; tipoDoc.append(o); }
  const [ldc, conteudoDoc] = campoConteudo('Conteúdo', 'doc-conteudo', 'textarea');
  conteudoDoc.rows = 6; conteudoDoc.maxLength = 12000;
  const [larq, arquivoDoc] = campoConteudo('Link para arquivo anexo (opcional)', 'doc-arquivo');
  arquivoDoc.type = 'url'; arquivoDoc.placeholder = 'https://… ou envie um arquivo';
  const uploadDoc = elemento('input'); uploadDoc.type = 'file'; uploadDoc.accept = '.pdf,.png,.jpg,.jpeg,.webp,.txt';
  const enviarDoc = elemento('button', 'Enviar arquivo', 'botao pequeno'); enviarDoc.type = 'button';
  enviarDoc.addEventListener('click', async () => {
    const arquivo = uploadDoc.files?.[0]; if (!arquivo) { mensagem(msg, 'Selecione um arquivo para enviar.', 'aviso'); return; }
    enviarDoc.disabled = true; enviarDoc.textContent = 'Enviando…';
    try { arquivoDoc.value = await enviarArquivoMestre(arquivo); mensagem(msg, 'Arquivo enviado e anexado ao documento.', 'info'); }
    catch (erro) { mensagem(msg, erro.message, 'erro'); }
    finally { enviarDoc.disabled = false; enviarDoc.textContent = 'Enviar arquivo'; }
  });
  const visivel = elemento('input'); visivel.type = 'checkbox'; visivel.id = 'doc-visivel';
  const lv = elemento('label', 'Preparar para compartilhar com os Jogadores'); lv.prepend(visivel);
  const guardarDoc = elemento('button', 'Salvar documento', 'botao'); guardarDoc.type = 'submit'; guardarDoc.id = 'doc-guardar';
  const cancelarDoc = elemento('button', 'Cancelar edição', 'botao pequeno'); cancelarDoc.type = 'button'; cancelarDoc.id = 'doc-cancelar'; cancelarDoc.hidden = true; cancelarDoc.addEventListener('click', cancelarEdicaoDocumento);
  const celulaUploadDoc = elemento('div', '', 'campo-celula'); celulaUploadDoc.append(elemento('label', 'Arquivo do computador'), uploadDoc, enviarDoc);
  fd.append(...parCampos([ldt, tituloDoc], [ldtipo, tipoDoc]), ldc, conteudoDoc, ...parCampos([larq, arquivoDoc]), celulaUploadDoc, lv, linhaBotoes(guardarDoc, cancelarDoc));
  fd.addEventListener('submit', e => { e.preventDefault(); if (!tituloDoc.value.trim() || !conteudoDoc.value.trim()) return;
    const dados = { titulo: tituloDoc.value.trim(), tipo: tipoDoc.value, conteudo: conteudoDoc.value, arquivoUrl: arquivoDoc.value.trim(), visivel: visivel.checked };
    if (documentoEmEdicao) { const doc = conteudoMestre.documentos.find(x => x.id === documentoEmEdicao); if (doc) Object.assign(doc, dados); }
    else conteudoMestre.documentos.unshift({ id: novoIdConteudo(), ...dados });
    cancelarEdicaoDocumento(); salvarConteudoMestre(); });
  docs.append(fd, elemento('ul', '', 'lista')); docs.lastChild.id = 'documentos-mestre'; card.append(docs);

  const itensSec = elemento('section', '', 'subpainel-mestre'); itensSec.dataset.secao = 'itens'; paineis.itens = itensSec; itensSec.append(elemento('h3', 'Itens personalizados'));
  const fi = elemento('form', '', 'form-encontro-mestre');
  const [li, nomeItem] = campoConteudo('Nome do item', 'item-nome');
  const [lic, catItem] = campoConteudo('Categoria', 'item-categoria', 'select');
  for (const t of ['Arma', 'Proteção', 'Consumível', 'Chave', 'Equipamento', 'Outro']) { const o = elemento('option', t); o.value = t; catItem.append(o); }
  const [lid, descItem] = campoConteudo('Descrição', 'item-descricao', 'textarea'); descItem.rows = 3;
  const [lie, efeitoItem] = campoConteudo('Efeito / regra', 'item-efeito', 'textarea'); efeitoItem.rows = 3;
  const [les, espacosItem] = campoConteudo('Espaços no Inventário (0 a 20)', 'item-espacos', 'input', '1'); espacosItem.type = 'number'; espacosItem.min = '0'; espacosItem.max = '20'; espacosItem.step = '1';
  const [lim, imagemItem] = campoConteudo('Imagem do item (escolha um arquivo abaixo)', 'item-imagem');
  // type "text": o envio de arquivo devolve um caminho do servidor (/api/...), que um campo type="url" recusaria.
  imagemItem.type = 'text'; imagemItem.placeholder = 'Preenchido ao escolher o arquivo; apague para tirar a imagem';
  const uploadImagem = elemento('input'); uploadImagem.type = 'file'; uploadImagem.accept = '.png,.jpg,.jpeg,.webp'; uploadImagem.id = 'item-imagem-arquivo';
  let enviandoImagem = false;
  // Escolher o arquivo já envia (reduzida) e preenche o campo: não precisa de outro botão.
  uploadImagem.addEventListener('change', async () => {
    const arquivo = uploadImagem.files?.[0]; if (!arquivo) return;
    enviandoImagem = true; guardarItemBtn().disabled = true; mensagem(msg, 'Preparando e enviando a imagem…', 'info');
    try { imagemItem.value = await enviarArquivoMestre(await reduzirImagem(arquivo)); atualizarPreviewImagemItem(); mensagem(msg, 'Imagem enviada (reduzida para até ' + IMAGEM_LADO_MAX + ' px).', 'info'); }
    catch (erro) { mensagem(msg, erro.message, 'erro'); }
    finally { enviandoImagem = false; guardarItemBtn().disabled = false; uploadImagem.value = ''; }
  });
  const guardarItemBtn = () => document.getElementById('item-guardar');
  const previewItem = elemento('img'); previewItem.id = 'item-imagem-preview'; previewItem.alt = 'Prévia da imagem do item'; previewItem.hidden = true; previewItem.loading = 'lazy'; previewItem.referrerPolicy = 'no-referrer';
  imagemItem.addEventListener('input', atualizarPreviewImagemItem);
  const publicarItem = elemento('input'); publicarItem.type = 'checkbox'; publicarItem.id = 'item-publicar';
  const labelPublicarItem = elemento('label', 'Compartilhar item com os Jogadores'); labelPublicarItem.prepend(publicarItem);
  const guardarItem = elemento('button', 'Salvar item', 'botao'); guardarItem.type = 'submit'; guardarItem.id = 'item-guardar';
  const cancelarItem = elemento('button', 'Cancelar edição', 'botao pequeno'); cancelarItem.type = 'button'; cancelarItem.id = 'item-cancelar'; cancelarItem.hidden = true; cancelarItem.addEventListener('click', cancelarEdicaoItem);
  const celulaUploadItem = elemento('div', '', 'campo-celula'); celulaUploadItem.append(elemento('label', 'Arquivo do computador'), uploadImagem);
  fi.append(...parCampos([li, nomeItem], [lic, catItem]), ...parCampos([lid, descItem], [lie, efeitoItem]), ...parCampos([les, espacosItem], [lim, imagemItem]), celulaUploadItem, previewItem, labelPublicarItem, linhaBotoes(guardarItem, cancelarItem));
  fi.addEventListener('submit', e => { e.preventDefault(); if (!nomeItem.value.trim()) return;
    if (enviandoImagem) { mensagem(msg, 'Aguarde o envio da imagem terminar.', 'aviso'); return; }
    const espacos = Number(espacosItem.value);
    if (!Number.isInteger(espacos) || espacos < 0 || espacos > 20) { mensagem(msg, 'Os Espaços devem ser um número inteiro entre 0 e 20.', 'aviso'); espacosItem.focus(); return; }
    if (imagemItem.value.trim() && !imagemItem.value.trim().startsWith('/api/mesas/')) { mensagem(msg, 'A imagem precisa ser um arquivo do computador (links da Internet não são aceitos). Apague o campo ou escolha um arquivo.', 'aviso'); imagemItem.focus(); return; }
    const dados = { nome: nomeItem.value.trim(), categoria: catItem.value, descricao: descItem.value, efeito: efeitoItem.value, espacos, imagemUrl: imagemItem.value.trim(), visivel: publicarItem.checked };
    if (itemEmEdicao) { const item = conteudoMestre.itens.find(x => x.id === itemEmEdicao); if (item) Object.assign(item, dados); }
    else conteudoMestre.itens.unshift({ id: novoIdConteudo(), ...dados });
    cancelarEdicaoItem(); salvarConteudoMestre(); });
  itensSec.append(fi, elemento('ul', '', 'lista')); itensSec.lastChild.id = 'itens-mestre'; card.append(itensSec);

  const mapasSec = elemento('section', '', 'subpainel-mestre'); mapasSec.dataset.secao = 'mapas'; paineis.mapas = mapasSec; mapasSec.append(elemento('h3', 'Mapas'));
  mapasSec.append(elemento('p', 'Guarde mapas (imagem ou PDF), envie aos Jogadores quando quiser e abra em outra guia para mostrar à mesa. Imagens grandes são reduzidas para até ' + MAPA_LADO_MAX + ' px.', 'dica'));
  const fmapa = elemento('form', '', 'form-encontro-mestre');
  const [lmt, tituloMapa] = campoConteudo('Nome do mapa', 'mapa-titulo');
  const [lmd, descMapa] = campoConteudo('Descrição (opcional)', 'mapa-descricao', 'textarea'); descMapa.rows = 2; descMapa.maxLength = 12000;
  const [lma, arquivoMapa] = campoConteudo('Mapa (escolha um arquivo abaixo)', 'mapa-arquivo');
  arquivoMapa.type = 'text'; arquivoMapa.maxLength = 1000; arquivoMapa.placeholder = 'Preenchido ao escolher o arquivo; apague para tirar o mapa';
  const uploadMapa = elemento('input'); uploadMapa.type = 'file'; uploadMapa.accept = '.png,.jpg,.jpeg,.webp,.pdf'; uploadMapa.id = 'mapa-arquivo-upload';
  let enviandoMapa = false;
  uploadMapa.addEventListener('change', async () => {
    const arquivo = uploadMapa.files?.[0]; if (!arquivo) return;
    enviandoMapa = true; $('mapa-guardar').disabled = true; mensagem(msg, 'Preparando e enviando o mapa…', 'info');
    try { arquivoMapa.value = await enviarArquivoMestre(await reduzirImagem(arquivo, MAPA_LADO_MAX)); mensagem(msg, 'Mapa enviado.', 'info'); }
    catch (erro) { mensagem(msg, erro.message, 'erro'); }
    finally { enviandoMapa = false; $('mapa-guardar').disabled = false; uploadMapa.value = ''; }
  });
  const publicarMapaCk = elemento('input'); publicarMapaCk.type = 'checkbox'; publicarMapaCk.id = 'mapa-publicar';
  const lpm = elemento('label', 'Compartilhar mapa com os Jogadores'); lpm.prepend(publicarMapaCk);
  const guardarMapa = elemento('button', 'Salvar mapa', 'botao'); guardarMapa.type = 'submit'; guardarMapa.id = 'mapa-guardar';
  const cancelarMapa = elemento('button', 'Cancelar edição', 'botao pequeno'); cancelarMapa.type = 'button'; cancelarMapa.id = 'mapa-cancelar'; cancelarMapa.hidden = true; cancelarMapa.addEventListener('click', cancelarEdicaoMapa);
  const celulaUploadMapa = elemento('div', '', 'campo-celula'); celulaUploadMapa.append(elemento('label', 'Arquivo do computador'), uploadMapa);
  fmapa.append(...parCampos([lmt, tituloMapa], [lmd, descMapa]), ...parCampos([lma, arquivoMapa]), celulaUploadMapa, lpm, linhaBotoes(guardarMapa, cancelarMapa));
  fmapa.addEventListener('submit', e => { e.preventDefault(); if (!tituloMapa.value.trim()) return;
    if (enviandoMapa) { mensagem(msg, 'Aguarde o envio do mapa terminar.', 'aviso'); return; }
    if (!Array.isArray(conteudoMestre.mapas)) conteudoMestre.mapas = [];
    if (arquivoMapa.value.trim() && !arquivoMapa.value.trim().startsWith('/api/mesas/')) { mensagem(msg, 'O mapa precisa ser um arquivo do computador (links da Internet não são aceitos). Apague o campo ou escolha um arquivo.', 'aviso'); arquivoMapa.focus(); return; }
    const dados = { titulo: tituloMapa.value.trim(), descricao: descMapa.value, arquivoUrl: arquivoMapa.value.trim(), visivel: publicarMapaCk.checked };
    if (mapaEmEdicao) { const m = conteudoMestre.mapas.find(x => x.id === mapaEmEdicao); if (m) Object.assign(m, dados); }
    else conteudoMestre.mapas.unshift({ id: novoIdConteudo(), ...dados });
    cancelarEdicaoMapa(); salvarConteudoMestre(); });
  mapasSec.append(fmapa, elemento('ul', '', 'lista')); mapasSec.lastChild.id = 'mapas-mestre'; card.append(mapasSec);

  const ulE = elemento('ul', '', 'lista'); ulE.id = 'encontros-mestre';
  const eSec = elemento('section', '', 'subpainel-mestre'); eSec.dataset.secao = 'encontros'; eSec.append(elemento('h3', 'Encontros preparados'), ulE); encontro.append(eSec);
  raiz.append(card);
  trocarAba(abas.some(([k]) => k === abaConteudoMestre) ? abaConteudoMestre : 'itens');
  desenharConteudoMestre();
}

let documentosPublicosMesa = [];
let itensPublicosMesa = [];
let mapasPublicosMesa = [];
let carregandoDocumentosPublicos = false;
const urlsImagemPublicaMesa = new Set();
function liberarImagensPublicasMesa() {
  for (const url of urlsImagemPublicaMesa) URL.revokeObjectURL(url);
  urlsImagemPublicaMesa.clear();
}
async function carregarDocumentosPublicos() {
  if (!estado.mesaId || estado.modo !== 'local' || estado.mesaAtual?.papel !== 'jogador' || estado.mesaAtual?.status !== 'aprovado' || carregandoDocumentosPublicos) return; // jogador pendente ainda não acessa as publicações
  carregandoDocumentosPublicos = true;
  try {
    const r = await buscar(estado.base + '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/publicacoes', {
      headers: { Authorization: 'Bearer ' + estado.token }
    });
    documentosPublicosMesa = r.documentos || [];
    itensPublicosMesa = r.itens || [];
    mapasPublicosMesa = r.mapas || [];
  } catch { documentosPublicosMesa = []; itensPublicosMesa = []; mapasPublicosMesa = []; }
  finally { carregandoDocumentosPublicos = false; }
}
function montarDocumentosPublicos() {
  if (estado.mesaAtual?.papel !== 'jogador' || $('documentos-publicos-mesa')) return;
  const card = elemento('section', '', 'cartao'); card.id = 'documentos-publicos-mesa';
  card.append(elemento('h2', 'Documentos compartilhados pelo Mestre'));
  if (!documentosPublicosMesa.length && !itensPublicosMesa.length && !mapasPublicosMesa.length) card.append(elemento('p', 'Nenhum documento, mapa ou item foi compartilhado nesta Mesa.', 'dica'));
  for (const doc of documentosPublicosMesa) {
    const sec = elemento('article', '', 'subpainel-mestre');
    sec.append(elemento('h3', doc.titulo), elemento('p', doc.tipo, 'dica'));
    const corpo = elemento('p', doc.conteudo); corpo.style.whiteSpace = 'pre-wrap'; sec.append(corpo);
    if (doc.arquivoUrl) { const link = elemento('a', 'Abrir arquivo anexo'); link.href = resolverUrl(doc.arquivoUrl); link.addEventListener('click', e => { if (doc.arquivoUrl.includes('/api/mesas/')) { e.preventDefault(); abrirArquivoMesa(doc.arquivoUrl); } }); sec.append(link); }
    card.append(sec);
  }
  if (mapasPublicosMesa.length) {
    card.append(elemento('h2', 'Mapas compartilhados pelo Mestre'));
    for (const mapa of mapasPublicosMesa) {
      const sec = elemento('article', '', 'subpainel-mestre');
      sec.append(elemento('h3', mapa.titulo));
      if (mapa.descricao) sec.append(elemento('p', mapa.descricao));
      if (mapa.arquivoUrl) { const b = elemento('button', 'Abrir em nova guia', 'botao pequeno'); b.type = 'button'; b.dataset.acao = 'nova-guia'; b.addEventListener('click', () => abrirNovaGuia({ titulo: mapa.titulo, subtitulo: 'Mapa', textos: [mapa.descricao], arquivoUrl: mapa.arquivoUrl })); sec.append(b); }
      card.append(sec);
    }
  }
  if (itensPublicosMesa.length) {
    card.append(elemento('h2', 'Itens disponibilizados pelo Mestre'));
    for (const item of itensPublicosMesa) {
      const sec = elemento('article', '', 'subpainel-mestre');
      sec.append(elemento('h3', item.nome), elemento('p', item.categoria || 'Item', 'dica'));
      if (item.imagemUrl) {
        const img = elemento('img'); img.alt = 'Imagem de ' + item.nome; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.className = 'item-imagem-mestre';
        if (item.imagemUrl.startsWith('/api/mesas/')) {
          fetch(resolverUrl(item.imagemUrl), { headers: cabecalhoMesa(item.imagemUrl) })
            .then(resposta => resposta.ok ? resposta.blob() : Promise.reject())
            .then(blob => { const url = URL.createObjectURL(blob); urlsImagemPublicaMesa.add(url); img.src = url; }).catch(() => {});
        } else img.src = item.imagemUrl;
        sec.append(img);
      }
      if (item.descricao) sec.append(elemento('p', item.descricao));
      if (item.efeito) sec.append(elemento('p', item.efeito));
      card.append(sec);
    }
  }
  $('conteudo-mesa').append(card);
}
const renderizarMesaConteudoOriginal = window.renderizarMesa;
const carregarMesaConteudoOriginal = window.carregarMesaAtual;
window.renderizarMesa = function () {
  renderizarMesaConteudoOriginal();
  if (estado.tela !== 'mesa') return;
  if (estado.mesaAtual?.papel === 'mestre') montarConteudoMestre();
  else montarDocumentosPublicos();
};
let mesaConteudoCarregada = null;
window.carregarMesaAtual = async function () {
  if (estado.mesaId !== mesaConteudoCarregada) {
    liberarImagensPublicasMesa();
    conteudoMestre = CONTEUDO_MESTRE_VAZIO();
    documentosPublicosMesa = [];
    itensPublicosMesa = [];
    mapasPublicosMesa = [];
    mesaConteudoCarregada = estado.mesaId;
  }
  await carregarMesaConteudoOriginal();
  if (estado.tela !== 'mesa') return;
  if (estado.mesaAtual?.papel === 'mestre') await carregarBestiarioMestre();
  if (estado.mesaAtual?.papel === 'mestre') await carregarConteudoMestre(true);
  else {
    documentosPublicosMesa = []; itensPublicosMesa = []; mapasPublicosMesa = [];
    await carregarDocumentosPublicos();
    window.renderizarMesa();
  }
};
