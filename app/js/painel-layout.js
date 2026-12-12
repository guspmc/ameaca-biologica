'use strict';
/*
 * Navegação por páginas do Painel do Mestre.
 * Cada destino abre uma página independente; a barra não funciona como índice de rolagem.
 * Os cartões originais são apenas movidos: IDs, campos, eventos e lógica permanecem.
 */
// A ordem aqui é a ordem na tela e na barra inferior (decisão do dono, v0.18: do mais usado ao mais raro).
const SECOES_PAINEL = [
  { chave: 'mesa', titulo: 'Mesa', curto: 'Mesa' },
  { chave: 'fichas', titulo: 'Fichas de Personagem', curto: 'Fichas' },
  { chave: 'itens', titulo: 'Itens e Docs.', curto: 'Itens e Docs.' },
  { chave: 'perseguidor', titulo: 'Perseguidor', curto: 'Perseguidor' },
  { chave: 'combate', titulo: 'Combate e iniciativa', curto: 'Combate' },
  { chave: 'backup', titulo: 'Backup', curto: 'Backup' },
];
// v0.21: cada página reúne vários cartões. Aqui: a página de cada cartão e a ordem dentro da página.
const PAGINA_DO_CARTAO = {
  convite: 'mesa', 'sub:0:pedidos': 'mesa', 'sub:1:jogadores': 'mesa', config: 'mesa', nivel: 'mesa',
  fichas: 'fichas', itens: 'itens', bau: 'itens', conteudo: 'itens',
  perseguidor: 'perseguidor', combate: 'combate', backup: 'backup', limpeza: 'backup', encerrar: 'backup',
};
const ORDEM_DO_CARTAO = ['convite', 'sub:0:pedidos', 'sub:1:jogadores', 'config', 'nivel', 'fichas', 'itens', 'bau', 'conteudo', 'perseguidor', 'combate', 'backup', 'limpeza', 'encerrar'];
// Página "Mesa": coluna 1 = convite e jogadores; coluna 2 = configurações e progressão.
const COLUNA_DO_CARTAO = { convite: 'a', 'sub:0:pedidos': 'a', 'sub:1:jogadores': 'a', config: 'b', nivel: 'b' };
// Páginas guardadas por versões anteriores (11 destinos) seguem para a página que absorveu o cartão.
const PAGINA_LEGADA = { convite: 'mesa', config: 'mesa', nivel: 'mesa', bau: 'itens', conteudo: 'itens', limpeza: 'backup' };
const chaveDePagina = (k) => PAGINA_LEGADA[k] || k;
const CHAVE_PAGINA_PAINEL = 'ab-painel-pagina:';
let paginaPainelAtiva = 'mesa';
function chavePaginaPainel() { return CHAVE_PAGINA_PAINEL + String(estado.mesaId || ''); }
function guardarPaginaPainel(chave) {
  paginaPainelAtiva = chave;
  try { localStorage.setItem(chavePaginaPainel(), chave); } catch {}
}

// Descobre a que seção um elemento solto pertence.
function chaveDoCartaoPainel(el) {
  if (el.id === 'cartao-bau-mestre') return 'bau';
  if (el.id === 'cartao-perseguidor-mestre') return 'perseguidor';
  if (el.id === 'cartao-backup-mesa') return 'backup';
  if (el.id === 'cartao-limpeza-mesa') return 'limpeza';
  if (el.id === 'bloco-combate-mestre') return 'combate';
  if (el.id === 'bloco-conteudo-mestre') return 'conteudo';
  if (el.classList.contains('desativado')) return 'remover';
  if (el.tagName === 'BUTTON') return 'encerrar';
  if (el.id === 'aviso-offline' || (el.tagName === 'P' && el.classList.contains('mensagem'))) return 'aviso';
  const titulo = (el.querySelector(':scope > h2')?.textContent || '').trim();
  if (/^Convidar jogadores/.test(titulo)) return 'convite';
  if (/^Pedidos de entrada/.test(titulo)) return 'sub:0:pedidos';
  if (/^Jogadores \(/.test(titulo)) return 'sub:1:jogadores';
  if (/^Configura/.test(titulo)) return 'config';
  if (/^Fichas de Personagem/.test(titulo) || /Carregando fichas/.test(el.textContent)) return 'fichas';
  if (/^Progress/.test(titulo)) return 'nivel';
  if (/^Itens liberados/.test(titulo)) return 'itens';
  return null;
}

function criarSecaoPainel(def) {
  const pagina = document.createElement('section');
  pagina.className = 'painel-pagina';
  pagina.dataset.painel = def.chave;
  pagina.hidden = true;
  pagina.setAttribute('aria-labelledby', 'titulo-painel-' + def.chave);
  const cabecalho = document.createElement('header');
  cabecalho.className = 'painel-pagina-cabecalho';
  const titulo = document.createElement('h2');
  titulo.id = 'titulo-painel-' + def.chave;
  titulo.textContent = def.titulo;
  const selo = document.createElement('span');
  selo.className = 'secao-selo';
  selo.hidden = true;
  cabecalho.append(titulo, selo);
  const corpo = document.createElement('div');
  corpo.className = 'secao-corpo';
  pagina.append(cabecalho, corpo);
  return pagina;
}

let organizandoPainel = false;
function organizarPainelMestre() {
  if (organizandoPainel) return;
  const raiz = $('conteudo-mesa');
  const eMestre = estado.tela === 'mesa' && estado.mesaAtual?.papel === 'mestre';
  if (!raiz) return;
  if (!eMestre) {
    $('painel-barra-inferior')?.remove(); raiz.classList.remove('painel-mestre', 'com-barra-perseguicao');
    $('barra-perseguicao')?.remove(); // a barra de Perseguição é só do Mestre
    return;
  }
  organizandoPainel = true;
  observadorPainel?.disconnect();
  try {
    raiz.classList.add('painel-mestre');
    const soltos = [...raiz.children].filter((el) => !el.classList.contains('painel-pagina'));
    const itens = soltos.map((el) => ({ el, chave: chaveDoCartaoPainel(el) }));
    const secao = (chave) => raiz.querySelector(':scope > section.painel-pagina[data-painel="' + chave + '"]') || (() => {
      const def = SECOES_PAINEL.find((x) => x.chave === chave); const det = criarSecaoPainel(def); raiz.append(det); return det;
    })();
    for (const { el, chave } of itens) {
      if (chave === 'remover') { el.remove(); continue; }
      if (!chave || chave === 'aviso') continue;
      const pagina = PAGINA_DO_CARTAO[chave];
      if (!pagina) continue;
      const corpo = secao(pagina).querySelector('.secao-corpo');
      let destino = corpo;
      if (pagina === 'mesa') {
        const col = COLUNA_DO_CARTAO[chave];
        destino = corpo.querySelector(':scope > [data-coluna="' + col + '"]') || (() => {
          const c = document.createElement('div'); c.className = 'painel-coluna'; c.dataset.coluna = col;
          corpo.append(c); return c;
        })();
      }
      // Substitui o cartão anterior da mesma chave (os demais cartões da página ficam).
      destino.querySelector(':scope > [data-cartao="' + chave + '"]')?.remove();
      el.dataset.cartao = chave;
      if (chave.startsWith('sub:')) { el.dataset.sub = chave; el.classList.add('sub-cartao'); }
      else if (chave !== 'encerrar') el.classList.add('cartao-principal');
      destino.append(el);
    }
    // Ordem dentro de cada página (e de cada coluna): a definida em ORDEM_DO_CARTAO.
    for (const lugar of raiz.querySelectorAll('.painel-pagina .secao-corpo, .painel-pagina .painel-coluna')) {
      const filhos = [...lugar.children].filter((e) => e.dataset.cartao);
      const ordenados = [...filhos].sort((x, y) => ORDEM_DO_CARTAO.indexOf(x.dataset.cartao) - ORDEM_DO_CARTAO.indexOf(y.dataset.cartao));
      if (ordenados.some((e, i) => e !== filhos[i])) for (const e of ordenados) lugar.append(e);
    }
    // Ordem final: aviso, seções na ordem definida, "Encerrar Mesa".
    const aviso = [...raiz.children].filter((e) => e.tagName === 'P');
    const secoes = SECOES_PAINEL.map((d) => raiz.querySelector(':scope > section.painel-pagina[data-painel="' + d.chave + '"]')).filter(Boolean);
    const encerrar = [...raiz.children].filter((e) => e.tagName === 'BUTTON');
    const desejada = [...aviso, ...secoes, ...encerrar];
    const atual = [...raiz.children];
    if (desejada.length !== atual.length || desejada.some((e, i) => e !== atual[i])) raiz.append(...desejada);
    // Selo de pedidos de entrada pendentes na página Mesa.
    const mesa = raiz.querySelector(':scope > section.painel-pagina[data-painel="mesa"]');
    if (mesa) {
      const n = mesa.querySelector('[data-sub="sub:0:pedidos"] li')?.parentElement.children.length || 0;
      const selo = mesa.querySelector('.painel-pagina-cabecalho .secao-selo');
      if (selo) {
        selo.hidden = !n;
        selo.textContent = n ? n + (n === 1 ? ' pedido' : ' pedidos') : '';
      }
    }
    montarBarraInferiorPainel();
  } finally {
    organizandoPainel = false;
    observadorPainel?.observe($('conteudo-mesa'), { childList: true });
  }
}

/* ---------- Navegação persistente entre páginas ---------- */
function montarBarraInferiorPainel() {
  const raiz = $('conteudo-mesa');
  let barra = $('painel-barra-inferior');
  const presentes = SECOES_PAINEL.filter((d) => raiz.querySelector(':scope > section.painel-pagina[data-painel="' + d.chave + '"]'));
  if (!barra) {
    barra = document.createElement('nav');
    barra.id = 'painel-barra-inferior';
    barra.className = 'barra-inferior barra-painel';
    barra.setAttribute('aria-label', 'Navegação do Painel do Mestre');
    $('tela-mesa').append(barra);
  }
  if (barra.children.length !== presentes.length || presentes.some((d, i) => barra.children[i]?.dataset.pagina !== d.chave)) {
    barra.replaceChildren(...presentes.map((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'atalho';
      b.dataset.pagina = d.chave;
      b.id = 'atalho-painel-' + d.chave;
      b.textContent = d.curto;
      b.title = d.titulo;
      b.setAttribute('aria-label', d.titulo);
      b.addEventListener('click', () => abrirSecaoPainel(d.chave));
      return b;
    }));
  }

  // O estado no próprio nó sobrevive a redesenhos do conteúdo da Mesa (inclusive após salvar Combate/Conteúdo).
  const paginaNoPainel = chaveDePagina(raiz.dataset.painelMesaId === String(estado.mesaId || '') ? raiz.dataset.painelAtivo : '');
  try { paginaPainelAtiva = presentes.some((d) => d.chave === paginaNoPainel) ? paginaNoPainel : chaveDePagina(localStorage.getItem(chavePaginaPainel()) || 'mesa'); }
  catch { paginaPainelAtiva = presentes.some((d) => d.chave === paginaNoPainel) ? paginaNoPainel : 'mesa'; }
  if (!presentes.some((d) => d.chave === paginaPainelAtiva)) paginaPainelAtiva = presentes[0]?.chave || 'mesa';
  exibirPaginaPainel(paginaPainelAtiva, false);
  if (typeof pgPosicionarBarra === 'function') pgPosicionarBarra();
}
function exibirPaginaPainel(chave, rolar = true) {
  const raiz = $('conteudo-mesa');
  const paginas = [...raiz.querySelectorAll(':scope > section.painel-pagina')];
  if (!paginas.some((p) => p.dataset.painel === chave)) return;
  paginas.forEach((pagina) => {
    const ativa = pagina.dataset.painel === chave;
    pagina.hidden = !ativa;
    pagina.setAttribute('aria-hidden', String(!ativa));
  });
  const barra = $('painel-barra-inferior');
  document.querySelectorAll('#painel-barra-inferior .atalho').forEach((b) => {
    const ativa = b.dataset.pagina === chave;
    b.classList.toggle('ativo', ativa);
    if (ativa) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
    if (ativa && b.closest('#painel-barra-inferior')) {
      const alvo = b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2;
      barra.scrollTo({ left: Math.max(0, alvo), behavior: 'smooth' });
    }
  });
  raiz.dataset.painelMesaId = String(estado.mesaId || '');
  raiz.dataset.painelAtivo = chave;
  guardarPaginaPainel(chave);
  if (rolar) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const titulo = raiz.querySelector('[data-painel="' + chave + '"] .painel-pagina-cabecalho h2');
    titulo?.setAttribute('tabindex', '-1');
    titulo?.focus({ preventScroll: true });
  }
}
function abrirSecaoPainel(chave) { exibirPaginaPainel(chave, true); }

let observadorPainel = null;
if (typeof MutationObserver !== 'undefined') {
  let agendado = false;
  observadorPainel = new MutationObserver(() => {
    if (agendado) return; agendado = true;
    queueMicrotask(() => { agendado = false; organizarPainelMestre(); });
  });
  document.addEventListener('DOMContentLoaded', () => { const r = $('conteudo-mesa'); if (r) observadorPainel.observe(r, { childList: true }); });
}


// Última camada do ciclo de renderização: os módulos de Combate e Conteúdo
// acrescentam cartões depois do render base. Organize somente quando todos terminarem.
const renderizarMesaComLayoutOriginal = window.renderizarMesa;
window.renderizarMesa = function (...args) {
  const raiz = $('conteudo-mesa');
  const mesaId = String(estado.mesaId || '');
  const paginaAntes = chaveDePagina(raiz?.dataset.painelMesaId === mesaId ? raiz.dataset.painelAtivo : '');
  const resultado = renderizarMesaComLayoutOriginal.apply(this, args);
  if (estado.tela === 'mesa' && estado.mesaAtual?.papel === 'mestre') {
    if (paginaAntes && SECOES_PAINEL.some((d) => d.chave === paginaAntes)) {
      raiz.dataset.painelMesaId = mesaId;
      raiz.dataset.painelAtivo = paginaAntes;
      guardarPaginaPainel(paginaAntes);
    }
    organizarPainelMestre();
  }
  return resultado;
};

globalThis.restaurarPaginaPainelMestre = function (mesaId = estado.mesaId) {
  const raiz = $('conteudo-mesa');
  if (!raiz || estado.tela !== 'mesa' || estado.mesaAtual?.papel !== 'mestre' || String(estado.mesaId || '') !== String(mesaId || '')) return;
  const pagina = chaveDePagina(raiz.dataset.painelMesaId === String(mesaId || '') ? raiz.dataset.painelAtivo : '');
  const salva = (() => { try { return chaveDePagina(localStorage.getItem(chavePaginaPainel())); } catch { return ''; } })();
  const chave = SECOES_PAINEL.some((d) => d.chave === pagina) ? pagina : (SECOES_PAINEL.some((d) => d.chave === salva) ? salva : 'mesa');
  organizarPainelMestre();
  exibirPaginaPainel(chave, false);
};
