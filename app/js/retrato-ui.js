'use strict';
/*
 * Retrato da personagem (imagem em pé, 9:16; só estética).
 * - O Jogador anexa, troca e remove na seção Identificação (abaixo do nome); o Mestre só vê (miniatura que amplia).
 * - O app recorta no centro (9:16) e reduz para ~360×640 antes de enviar; o servidor confere o arquivo de novo.
 * - A Ficha guarda só a versão (`fichaAtual.retrato`); o arquivo fica em servidor/dados/retratos.
 * Carregado depois de ficha.js. Nomes globais começam com `rt`/`RT_`.
 */

const RT_LARGURA = 360;
const RT_ALTURA = 640;
const RT_MAX_ENVIO = 1200 * 1024;

const rtPromessas = new Map(); // 'mesa:ficha:versão' -> Promise<URL do blob | null>
const rtUrls = new Map();      // 'mesa:ficha:versão' -> URL do blob já baixado (desenha sem piscar)

const rtChave = (fichaId, versao) => estado.mesaId + ':' + fichaId + ':' + versao;
const rtRota = (fichaId) => '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/fichas/' + encodeURIComponent(fichaId) + '/retrato';

// Baixa a imagem com o token (um <img> comum não envia o cabeçalho) e guarda por versão.
function rtCarregar(fichaId, versao) {
  const chave = rtChave(fichaId, versao);
  if (!rtPromessas.has(chave)) {
    const p = fetch(estado.base + rtRota(fichaId), { headers: { Authorization: 'Bearer ' + estado.token } })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('sem retrato'))))
      .then((b) => { const url = URL.createObjectURL(b); rtUrls.set(chave, url); return url; })
      .catch(() => { rtPromessas.delete(chave); return null; });
    rtPromessas.set(chave, p);
  }
  return rtPromessas.get(chave);
}

function rtImagem(fichaId, versao, classe, alt) {
  const img = h('img', { class: classe, alt: alt || 'Retrato da personagem', draggable: 'false' });
  const pronta = rtUrls.get(rtChave(fichaId, versao));
  if (pronta) img.src = pronta;
  else rtCarregar(fichaId, versao).then((url) => { if (url) img.src = url; else img.hidden = true; });
  return img;
}

// Janela com a imagem inteira (leitura). Fecha ao tocar fora, em "Fechar" ou com Esc.
function rtAbrirGrande(fichaId, versao, nome) {
  const aoTeclar = (e) => { if (e.key === 'Escape') fechar(); };
  const fechar = () => { fundo.remove(); document.removeEventListener('keydown', aoTeclar); };
  const fundo = h('div', { class: 'exame-fundo retrato-grande-fundo', onclick: (e) => { if (e.target === e.currentTarget) fechar(); } },
    h('div', { class: 'exame retrato-grande', role: 'dialog', 'aria-label': 'Retrato de ' + (nome || 'personagem') },
      h('div', { class: 'balao-topo' }, h('strong', {}, nome || 'Personagem'), h('button', { type: 'button', class: 'botao pequeno', onclick: fechar }, 'Fechar')),
      rtImagem(fichaId, versao, 'retrato-grande-imagem', 'Retrato de ' + (nome || 'personagem'))));
  document.addEventListener('keydown', aoTeclar);
  document.body.append(fundo);
}

// Miniatura do Painel do Mestre (somente leitura): ao lado do nome; o toque amplia, sem abrir/fechar o cartão.
function rtMiniatura(fichaId, versao, nome) {
  return h('button', {
    type: 'button', class: 'retrato-mini', title: 'Ver retrato de ' + (nome || 'personagem'), 'aria-label': 'Ver retrato de ' + (nome || 'personagem'),
    onclick: (e) => { e.preventDefault(); e.stopPropagation(); rtAbrirGrande(fichaId, versao, nome); },
  }, rtImagem(fichaId, versao, 'retrato-mini-img', ''));
}

// Recorte central 9:16 (com leve preferência pela parte de cima, onde costuma estar o rosto) e redução.
async function rtPrepararImagem(arquivo) {
  if (!/^image\/(png|jpeg|webp)$/.test(arquivo.type)) throw new Error('Use uma imagem PNG, JPG ou WebP.');
  let bmp;
  try { bmp = await createImageBitmap(arquivo); } catch { throw new Error('Não foi possível ler esta imagem. Use PNG, JPG ou WebP.'); }
  const alvo = 9 / 16;
  let sw = bmp.width; let sh = bmp.height;
  if (sw / sh > alvo) sw = Math.max(1, Math.round(sh * alvo)); else sh = Math.max(1, Math.round(sw / alvo));
  const sx = Math.round((bmp.width - sw) / 2);
  const sy = Math.round((bmp.height - sh) * 0.3);
  const largura = Math.min(RT_LARGURA, sw);
  const altura = Math.round(largura * 16 / 9);
  const tela = document.createElement('canvas');
  tela.width = largura; tela.height = Math.min(RT_ALTURA, altura);
  tela.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, tela.width, tela.height);
  bmp.close();
  const gerar = async (q) => {
    let b = await new Promise((ok) => tela.toBlob(ok, 'image/webp', q));
    if (!b || b.type !== 'image/webp') b = await new Promise((ok) => tela.toBlob(ok, 'image/jpeg', q)); // navegador sem WebP
    return b;
  };
  let blob = await gerar(0.85);
  if (blob && blob.size > RT_MAX_ENVIO) blob = await gerar(0.6);
  if (!blob || blob.size > RT_MAX_ENVIO) throw new Error('Não foi possível reduzir esta imagem. Tente outra.');
  return blob;
}

async function rtEnviar(fichaId, arquivo) {
  const blob = await rtPrepararImagem(arquivo);
  const r = await buscar(estado.base + rtRota(fichaId), {
    method: 'PUT', headers: { Authorization: 'Bearer ' + estado.token, 'Content-Type': blob.type }, body: blob,
  }, 30000);
  return r.retrato;
}

async function rtRemover(fichaId) {
  await buscar(estado.base + rtRota(fichaId), { method: 'DELETE', headers: { Authorization: 'Bearer ' + estado.token } });
}

// Bloco da seção Identificação (fica logo abaixo do nome e recolhe junto com a seção).
function rtBlocoFicha() {
  const f = fichaAtual;
  let menuAberto = false;
  let ocupado = false;
  const msg = h('p', { class: 'mensagem', role: 'alert', hidden: true });
  const entrada = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, 'aria-label': 'Escolher imagem da personagem' });
  const area = h('div', { class: 'retrato-area' });
  const raiz = h('div', { class: 'retrato-bloco', id: 'retrato-bloco' }, area, msg, entrada);

  async function aoEscolher() {
    const arquivo = entrada.files && entrada.files[0];
    entrada.value = '';
    if (!arquivo || ocupado) return;
    ocupado = true; menuAberto = false; mensagem(msg, 'Enviando imagem…', 'info'); desenhar();
    try {
      f.retrato = await rtEnviar(f.id, arquivo);
      mensagem(msg, '', 'info');
    } catch (e) {
      mensagem(msg, e.message || 'Não foi possível enviar a imagem.', 'erro');
    }
    ocupado = false; desenhar();
  }
  entrada.addEventListener('change', aoEscolher);

  async function remover() {
    if (ocupado || !confirm('Remover a imagem desta personagem?')) return;
    ocupado = true; menuAberto = false; desenhar();
    try { await rtRemover(f.id); f.retrato = null; mensagem(msg, '', 'info'); } catch (e) { mensagem(msg, e.message || 'Não foi possível remover a imagem.', 'erro'); }
    ocupado = false; desenhar();
  }

  function desenhar() {
    area.replaceChildren();
    if (!f.retrato) {
      area.append(h('div', { class: 'retrato-moldura vazia' },
        h('button', { type: 'button', class: 'botao', id: 'btn-retrato-anexar', disabled: ocupado, onclick: () => entrada.click() }, 'Anexar Imagem da Personagem')));
      return;
    }
    const botaoImagem = h('button', { type: 'button', class: 'retrato-moldura', id: 'btn-retrato-imagem', 'aria-expanded': String(menuAberto), 'aria-label': 'Imagem da personagem: abrir opções',
        disabled: ocupado, onclick: () => { menuAberto = !menuAberto; desenhar(); } },
      rtImagem(f.id, f.retrato, 'retrato-img', 'Retrato de ' + (f.dados.nome || 'personagem')));
    area.append(botaoImagem);
    if (menuAberto) area.append(h('div', { class: 'retrato-menu' },
        h('button', { type: 'button', class: 'botao pequeno', onclick: () => { menuAberto = false; desenhar(); rtAbrirGrande(f.id, f.retrato, f.dados.nome); } }, 'Ver em tamanho maior'),
        h('button', { type: 'button', class: 'botao pequeno', id: 'btn-retrato-trocar', onclick: () => entrada.click() }, 'Trocar Imagem'),
        h('button', { type: 'button', class: 'botao pequeno', id: 'btn-retrato-remover', onclick: remover }, 'Remover Imagem')));
  }
  desenhar();
  return raiz;
}
