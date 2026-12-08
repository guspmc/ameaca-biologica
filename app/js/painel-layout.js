'use strict';
/*
 * Layout do Painel do Mestre: cada cartão vira um dropdown (<details>), "Convidar jogadores" fica no topo
 * (com Pedidos de entrada e Jogadores dentro) e a barra inferior leva a cada seção.
 * Roda depois de cada desenho da Mesa (MutationObserver) e é idempotente: só mexe no que ainda está solto.
 * Os cartões são apenas MOVIDOS (ids e eventos continuam valendo).
 */
// A ordem aqui é a ordem na tela e na barra inferior (decisão do dono, v0.18: do mais usado ao mais raro).
const SECOES_PAINEL = [
  { chave: 'convite', titulo: 'Convidar jogadores', curto: 'Convite' },
  { chave: 'config', titulo: 'Configurações da Mesa', curto: 'Mesa' },
  { chave: 'fichas', titulo: 'Fichas de Personagem', curto: 'Fichas' },
  { chave: 'nivel', titulo: 'Progressão de Nível', curto: 'Nível' },
  { chave: 'bau', titulo: 'Baú Compartilhado', curto: 'Baú' },
  { chave: 'perseguidor', titulo: 'Perseguidor', curto: 'Perseguidor' },
  { chave: 'combate', titulo: 'Combate e iniciativa', curto: 'Combate' },
  { chave: 'itens', titulo: 'Itens liberados para o Inventário', curto: 'Itens' },
  { chave: 'conteudo', titulo: 'Painel de conteúdo', curto: 'Conteúdo' },
  { chave: 'backup', titulo: 'Backup da Mesa', curto: 'Backup' },
  { chave: 'limpeza', titulo: 'Limpeza da Mesa', curto: 'Limpeza' },
];
const CHAVE_SECOES_ABERTAS = 'ab-painel-abertas';
let secoesAbertasPainel = (() => {
  try { return JSON.parse(localStorage.getItem(CHAVE_SECOES_ABERTAS)) || {}; } catch { return {}; }
})();
function guardarSecoesAbertas() { try { localStorage.setItem(CHAVE_SECOES_ABERTAS, JSON.stringify(secoesAbertasPainel)); } catch {} }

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
  const det = document.createElement('details');
  det.className = 'secao-painel';
  det.dataset.painel = def.chave;
  det.open = secoesAbertasPainel[def.chave] === true || (def.chave === 'convite' && secoesAbertasPainel.convite === undefined); // o convite começa aberto na primeira vez
  const sum = document.createElement('summary');
  const t = document.createElement('span'); t.textContent = def.titulo;
  const sel = document.createElement('span'); sel.className = 'secao-selo'; sel.hidden = true;
  sum.append(t, sel);
  const corpo = document.createElement('div'); corpo.className = 'secao-corpo';
  det.append(sum, corpo);
  det.addEventListener('toggle', () => { secoesAbertasPainel[def.chave] = det.open; guardarSecoesAbertas(); });
  return det;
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
    const soltos = [...raiz.children].filter((el) => !el.classList.contains('secao-painel'));
    const itens = soltos.map((el) => ({ el, chave: chaveDoCartaoPainel(el) }));
    itens.sort((a, b) => (a.chave?.startsWith('sub:') ? 1 : 0) - (b.chave?.startsWith('sub:') ? 1 : 0));
    const secao = (chave) => raiz.querySelector(':scope > details[data-painel="' + chave + '"]') || (() => {
      const def = SECOES_PAINEL.find((x) => x.chave === chave); const det = criarSecaoPainel(def); raiz.append(det); return det;
    })();
    for (const { el, chave } of itens) {
      if (chave === 'remover') { el.remove(); continue; }
      if (!chave || chave === 'aviso' || chave === 'encerrar') continue;
      if (chave.startsWith('sub:')) {
        const corpo = secao('convite').querySelector('.secao-corpo');
        corpo.querySelector(':scope > [data-sub="' + chave + '"]')?.remove();
        el.dataset.sub = chave; el.classList.add('sub-cartao');
        // Pedidos de entrada antes de Jogadores.
        const jogadores = corpo.querySelector(':scope > [data-sub="sub:1:jogadores"]');
        if (chave === 'sub:0:pedidos' && jogadores) jogadores.before(el); else corpo.append(el);
        continue;
      }
      const corpo = secao(chave).querySelector('.secao-corpo');
      // Substitui o cartão anterior da mesma seção (e preserva os sub-cartões do convite).
      for (const velho of [...corpo.children]) if (!velho.dataset.sub) velho.remove();
      el.classList.add('cartao-principal');
      corpo.prepend(el);
    }
    // Ordem final: aviso, seções na ordem definida, "Encerrar Mesa".
    const aviso = [...raiz.children].filter((e) => e.tagName === 'P');
    const secoes = SECOES_PAINEL.map((d) => raiz.querySelector(':scope > details[data-painel="' + d.chave + '"]')).filter(Boolean);
    const encerrar = [...raiz.children].filter((e) => e.tagName === 'BUTTON');
    const desejada = [...aviso, ...secoes, ...encerrar];
    const atual = [...raiz.children];
    if (desejada.length !== atual.length || desejada.some((e, i) => e !== atual[i])) raiz.append(...desejada);
    // Selo de pedidos de entrada pendentes no Convite.
    const convite = raiz.querySelector(':scope > details[data-painel="convite"]');
    if (convite) {
      const n = convite.querySelector('[data-sub="sub:0:pedidos"] li')?.parentElement.children.length || 0;
      const selo = convite.querySelector('summary .secao-selo');
      selo.hidden = !n; selo.textContent = n ? n + (n === 1 ? ' pedido' : ' pedidos') : '';
    }
    montarBarraInferiorPainel();
  } finally {
    organizandoPainel = false;
    observadorPainel?.observe($('conteudo-mesa'), { childList: true });
  }
}

/* ---------- Barra inferior ---------- */
function montarBarraInferiorPainel() {
  let barra = $('painel-barra-inferior');
  const presentes = SECOES_PAINEL.filter((d) => $('conteudo-mesa').querySelector(':scope > details[data-painel="' + d.chave + '"]'));
  if (!barra) {
    barra = document.createElement('nav');
    barra.id = 'painel-barra-inferior'; barra.className = 'barra-inferior barra-painel'; barra.setAttribute('aria-label', 'Seções do Painel do Mestre');
    $('tela-mesa').append(barra);
  }
  if (barra.children.length !== presentes.length) {
    barra.replaceChildren(...presentes.map((d) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'atalho'; b.id = 'atalho-painel-' + d.chave; b.textContent = d.curto; b.title = d.titulo;
      b.addEventListener('click', () => abrirSecaoPainel(d.chave));
      return b;
    }));
  }
  atualizarAtalhoPainel();
  if (typeof pgPosicionarBarra === 'function') pgPosicionarBarra(); // a barra de Perseguição fica logo acima desta
}
function abrirSecaoPainel(chave) {
  const det = $('conteudo-mesa')?.querySelector(':scope > details[data-painel="' + chave + '"]');
  if (!det) return;
  if (!det.open) det.open = true;
  det.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// O atalho destacado acompanha a seção que está na tela.
function atualizarAtalhoPainel() {
  const barra = $('painel-barra-inferior');
  if (!barra) return;
  let ativo = null;
  for (const d of SECOES_PAINEL) {
    const det = $('conteudo-mesa').querySelector(':scope > details[data-painel="' + d.chave + '"]');
    if (det && det.getBoundingClientRect().top <= 150) ativo = d.chave;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
    const ult = [...$('conteudo-mesa').querySelectorAll(':scope > details')].pop(); if (ult) ativo = ult.dataset.painel;
  }
  barra.querySelectorAll('.atalho').forEach((b) => {
    const on = b.id === 'atalho-painel-' + ativo;
    b.classList.toggle('ativo', on);
    if (on) { const alvo = b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2; barra.scrollLeft = alvo; }
  });
}
let quadroAtalhoPainel = 0;
window.addEventListener('scroll', () => {
  if (quadroAtalhoPainel || !$('painel-barra-inferior')) return;
  quadroAtalhoPainel = requestAnimationFrame(() => { quadroAtalhoPainel = 0; atualizarAtalhoPainel(); });
}, { passive: true });

let observadorPainel = null;
if (typeof MutationObserver !== 'undefined') {
  let agendado = false;
  observadorPainel = new MutationObserver(() => {
    if (agendado) return; agendado = true;
    queueMicrotask(() => { agendado = false; organizarPainelMestre(); });
  });
  document.addEventListener('DOMContentLoaded', () => { const r = $('conteudo-mesa'); if (r) observadorPainel.observe(r, { childList: true }); });
}
