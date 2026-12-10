'use strict';
/*
 * Navegação por páginas do Painel do Mestre.
 * Cada destino abre uma página independente; a barra não funciona como índice de rolagem.
 * Os cartões originais são apenas movidos: IDs, campos, eventos e lógica permanecem.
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
const CHAVE_PAGINA_PAINEL = 'ab-painel-pagina:';
let paginaPainelAtiva = 'convite';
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
    $('painel-barra-inferior')?.remove(); $('painel-barra-lateral')?.remove(); $('tela-mesa')?.classList.remove('painel-mestre-layout'); raiz.classList.remove('painel-mestre', 'com-barra-perseguicao');
    $('barra-perseguicao')?.remove(); // a barra de Perseguição é só do Mestre
    return;
  }
  organizandoPainel = true;
  observadorPainel?.disconnect();
  try {
    raiz.classList.add('painel-mestre'); $('tela-mesa')?.classList.add('painel-mestre-layout');
    const soltos = [...raiz.children].filter((el) => !el.classList.contains('painel-pagina'));
    const itens = soltos.map((el) => ({ el, chave: chaveDoCartaoPainel(el) }));
    itens.sort((a, b) => (a.chave?.startsWith('sub:') ? 1 : 0) - (b.chave?.startsWith('sub:') ? 1 : 0));
    const secao = (chave) => raiz.querySelector(':scope > section.painel-pagina[data-painel="' + chave + '"]') || (() => {
      const def = SECOES_PAINEL.find((x) => x.chave === chave); const det = criarSecaoPainel(def); raiz.append(det); return det;
    })();
    for (const { el, chave } of itens) {
      if (chave === 'remover') { el.remove(); continue; }
      if (chave === 'encerrar') { secao('limpeza').querySelector('.secao-corpo').append(el); continue; }
      if (!chave || chave === 'aviso') continue;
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
    const secoes = SECOES_PAINEL.map((d) => raiz.querySelector(':scope > section.painel-pagina[data-painel="' + d.chave + '"]')).filter(Boolean);
    const encerrar = [...raiz.children].filter((e) => e.tagName === 'BUTTON');
    const desejada = [...aviso, ...secoes, ...encerrar];
    const atual = [...raiz.children];
    if (desejada.length !== atual.length || desejada.some((e, i) => e !== atual[i])) raiz.append(...desejada);
    // Selo de pedidos de entrada pendentes no Convite.
    const convite = raiz.querySelector(':scope > section.painel-pagina[data-painel="convite"]');
    if (convite) {
      const n = convite.querySelector('[data-sub="sub:0:pedidos"] li')?.parentElement.children.length || 0;
      const selo = convite.querySelector('.painel-pagina-cabecalho .secao-selo');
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

  // Navegação lateral no desktop, como no protótipo; no celular permanece a barra inferior.
  let lateral = $('painel-barra-lateral');
  if (!lateral) {
    lateral = document.createElement('aside');
    lateral.id = 'painel-barra-lateral';
    lateral.className = 'painel-lateral';
    lateral.setAttribute('aria-label', 'Navegação principal do Painel do Mestre');
    const marca = document.createElement('div'); marca.className = 'painel-lateral-marca';
    const sigla = document.createElement('strong'); sigla.textContent = 'AB';
    const marcaTexto = document.createElement('span');
    const nome = document.createElement('strong'); nome.textContent = 'AMEAÇA BIOLÓGICA';
    const subtitulo = document.createElement('small'); subtitulo.textContent = 'PAINEL DO MESTRE';
    marcaTexto.append(nome, subtitulo); marca.append(sigla, marcaTexto);
    const grupo = document.createElement('div'); grupo.className = 'painel-lateral-grupo';
    const rotulo = document.createElement('span'); rotulo.textContent = 'NAVEGAÇÃO / MESTRE';
    const nav = document.createElement('nav'); nav.id = 'painel-lateral-links';
    grupo.append(rotulo, nav); lateral.append(marca, grupo);
    $('tela-mesa').insertBefore(lateral, raiz);
  }
  const links = $('painel-lateral-links');
  if (links && (links.dataset.destinos !== presentes.map(d=>d.chave).join('|'))) {
    const grupos=[
      {titulo:'MESA',chaves:['convite','config','fichas','nivel','bau']},
      {titulo:'ENCONTROS',chaves:['perseguidor','combate']},
      {titulo:'ARQUIVOS',chaves:['itens','conteudo']},
      {titulo:'ADMINISTRAÇÃO',chaves:['backup','limpeza']}
    ];
    links.replaceChildren(...grupos.map((grupo)=>{
      const destinos=grupo.chaves.map(chave=>presentes.find(d=>d.chave===chave)).filter(Boolean);
      if(!destinos.length)return null;
      const bloco=document.createElement('section');bloco.className='painel-lateral-secao';
      const rotulo=document.createElement('span');rotulo.textContent=grupo.titulo;
      const lista=document.createElement('div');lista.className='painel-lateral-lista';
      for(const d of destinos){
        const bt=document.createElement('button');bt.type='button';bt.className='atalho';
        bt.dataset.pagina=d.chave;bt.id='atalho-lateral-'+d.chave;
        const titulo=document.createElement('span');titulo.textContent=d.titulo;
        const seta=document.createElement('span');seta.className='painel-lateral-seta';seta.textContent='›';
        bt.append(titulo,seta);bt.setAttribute('aria-label',d.titulo);bt.addEventListener('click',()=>abrirSecaoPainel(d.chave));
        lista.append(bt);
      }
      bloco.append(rotulo,lista);return bloco;
    }).filter(Boolean));
    links.dataset.destinos=presentes.map(d=>d.chave).join('|');
  }

  // O estado no próprio nó sobrevive a redesenhos do conteúdo da Mesa (inclusive após salvar Combate/Conteúdo).
  const paginaNoPainel = raiz.dataset.painelMesaId === String(estado.mesaId || '') ? raiz.dataset.painelAtivo : '';
  try { paginaPainelAtiva = presentes.some((d) => d.chave === paginaNoPainel) ? paginaNoPainel : (localStorage.getItem(chavePaginaPainel()) || 'convite'); }
  catch { paginaPainelAtiva = presentes.some((d) => d.chave === paginaNoPainel) ? paginaNoPainel : 'convite'; }
  if (!presentes.some((d) => d.chave === paginaPainelAtiva)) paginaPainelAtiva = presentes[0]?.chave || 'convite';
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
  document.querySelectorAll('#painel-barra-inferior .atalho, #painel-lateral-links .atalho').forEach((b) => {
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
  const paginaAntes = raiz?.dataset.painelMesaId === mesaId ? raiz.dataset.painelAtivo : '';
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
  const pagina = raiz.dataset.painelMesaId === String(mesaId || '') ? raiz.dataset.painelAtivo : '';
  const salva = (() => { try { return localStorage.getItem(chavePaginaPainel()); } catch { return ''; } })();
  const chave = SECOES_PAINEL.some((d) => d.chave === pagina) ? pagina : (SECOES_PAINEL.some((d) => d.chave === salva) ? salva : 'convite');
  organizarPainelMestre();
  exibirPaginaPainel(chave, false);
};
