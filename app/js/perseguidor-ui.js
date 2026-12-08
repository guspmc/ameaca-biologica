'use strict';
/*
 * v0.19 — Barras de contagem e seção "Perseguidor".
 *  - Barra de Bio-Infecção (Ficha): faixa de 1 linha logo abaixo da barra superior; "Bio-Infecção" vira "Infectado(a)" no máximo.
 *  - Barra de Perseguição (Painel do Mestre): faixa fixa logo acima da barra inferior, com −1/+1 e o nome do Perseguidor.
 *    Ela mostra os Marcadores de Som (Arquivo do Mestre, "Construindo Encontros"): régua que começa em 0, +1/+2/−1 por evento;
 *    a chegada do Perseguidor é a Verificação 1d6 (chega se o resultado for ≤ Marcadores). Por isso o máximo é 6 (6 = chegada certa).
 *  - Seção "Perseguidor" do Painel: escolha do Perseguidor (Bestiário), controles dos Marcadores e ficha simplificada.
 * O estado (Perseguidor escolhido, Marcadores, aba da ficha) fica neste aparelho, por Mesa (localStorage), como o modo Manual/Auto.
 * Nomes globais deste arquivo começam com `bc` (barras) e `pg` (Perseguidor).
 */

const PG_MAX = 6; // 1d6: com 6 Marcadores a chegada é certa

/* ---------- Cor por percentual (igual nas duas barras) ---------- */
// 0% vazia · até 39% verde · 40–59% amarela · 60–79% laranja · 80% ou mais vermelha
function bcCor(pct) {
  if (!(pct > 0)) return 'vazia';
  if (pct < 40) return 'verde';
  if (pct < 60) return 'amarela';
  if (pct < 80) return 'laranja';
  return 'vermelha';
}
function bcPintar(el, pct, texto, titulo) {
  el.dataset.cor = bcCor(pct);
  el.querySelector('.bc-fundo').style.width = Math.max(0, Math.min(100, pct)) + '%';
  el.querySelector('.bc-texto').textContent = texto;
  el.title = titulo || '';
}

/* ---------- Barra de Bio-Infecção (Ficha) ---------- */
function bcAtualizarBI(el) {
  if (typeof fichaAtual === 'undefined' || !fichaAtual || typeof calc === 'undefined' || !calc) { el.hidden = true; return; }
  const bi = fichaAtual.dados.jogo.bi;
  const max = calc.biMax;
  const pct = max > 0 ? (bi / max) * 100 : 0;
  const infectado = max > 0 && bi >= max;
  el.hidden = false;
  const fase = calc.faseBI && !calc.faseBI.colapso ? ` · Fase ${calc.faseBI.fase}` : ' · Colapso';
  bcPintar(el, pct, infectado ? 'Infectado(a)' : 'Bio-Infecção', `Bio-Infecção ${bi}/${max}` + (max > 0 ? fase : ''));
  el.setAttribute('aria-valuenow', String(bi));
  el.setAttribute('aria-valuemax', String(Math.max(0, max)));
}
function criarBarraBI() {
  const el = h('div', { id: 'ficha-barra-bi', class: 'barra-contagem barra-bi', role: 'meter', 'aria-label': 'Bio-Infecção', 'aria-valuemin': '0' },
    h('span', { class: 'bc-fundo' }), h('span', { class: 'bc-texto' }, 'Bio-Infecção'));
  bcAtualizarBI(el);
  requestAnimationFrame(bcMedirBarraSuperior);
  return el;
}
function atualizarBarraBI() {
  const el = document.getElementById('ficha-barra-bi');
  if (el) bcAtualizarBI(el);
}
// A barra de BI fica logo abaixo da barra superior (cuja altura muda com o entalhe da câmera).
function bcMedirBarraSuperior() {
  const topo = document.getElementById('ficha-barra-superior');
  if (topo && !topo.hidden) document.documentElement.style.setProperty('--altura-barra-sup', topo.offsetHeight + 'px');
}
window.addEventListener('resize', bcMedirBarraSuperior);

/* ---------- Estado do Perseguidor (por Mesa, neste aparelho) ---------- */
const pgPadrao = () => ({ criaturaId: '', marcadores: 0, forma: 'perseguicao' });
function pgLer() {
  try {
    const v = JSON.parse(localStorage.getItem('ab-perseguidor:' + String(estado.mesaId || '')));
    return {
      criaturaId: typeof v?.criaturaId === 'string' ? v.criaturaId : '',
      marcadores: Math.max(0, Math.min(PG_MAX, Math.trunc(Number(v?.marcadores)) || 0)),
      forma: v?.forma === 'combate' ? 'combate' : 'perseguicao',
    };
  } catch { return pgPadrao(); }
}
function pgGravar(e) {
  try { localStorage.setItem('ab-perseguidor:' + String(estado.mesaId || ''), JSON.stringify(e)); } catch { /* sem armazenamento: vale só nesta tela */ }
}
const pgPerseguidores = () => (window.BESTIARIO_AB || []).filter((c) => c.categoria === 'Perseguidor');
const pgNome = (c) => String(c.nome).replace(/\s+[—-]\s+Perseguidor$/, '');
const pgEscolhido = () => { const e = pgLer(); return pgPerseguidores().find((c) => c.id === e.criaturaId) || null; };

let pgVerificacao = ''; // texto da última Verificação (1d6), só na tela
let pgTentouCatalogo = false;

/* ---------- Barra de Perseguição (fixa acima da barra inferior do Painel) ---------- */
function pgAjustar(delta) {
  const e = pgLer();
  e.marcadores = Math.max(0, Math.min(PG_MAX, e.marcadores + delta));
  pgGravar(e);
  pgVerificacao = '';
  pgAtualizarBarra();
  pgRefazerCartao();
}
function pgDefinir(valor) {
  const e = pgLer();
  e.marcadores = Math.max(0, Math.min(PG_MAX, valor));
  pgGravar(e);
  pgVerificacao = '';
  pgAtualizarBarra();
  pgRefazerCartao();
}

function pgAtualizarBarra() {
  const raiz = document.getElementById('conteudo-mesa');
  const eMestre = estado.tela === 'mesa' && estado.mesaAtual?.papel === 'mestre';
  const c = eMestre ? pgEscolhido() : null;
  let barra = document.getElementById('barra-perseguicao');
  if (!c) {
    barra?.remove();
    raiz?.classList.remove('com-barra-perseguicao');
    return;
  }
  const e = pgLer();
  const pct = (e.marcadores / PG_MAX) * 100;
  if (!barra) {
    barra = h('div', { id: 'barra-perseguicao', class: 'barra-perseguicao' },
      h('button', { type: 'button', id: 'pg-menos', class: 'bc-botao', title: 'Menos 1 Marcador de Som', 'aria-label': 'Menos 1 Marcador de Som', onclick: () => pgAjustar(-1) }, '−1'),
      h('div', { id: 'pg-trilho', class: 'barra-contagem', role: 'meter', 'aria-label': 'Perseguição', 'aria-valuemin': '0', 'aria-valuemax': String(PG_MAX) },
        h('span', { class: 'bc-fundo' }), h('span', { class: 'bc-texto' })),
      h('button', { type: 'button', id: 'pg-mais', class: 'bc-botao', title: 'Mais 1 Marcador de Som', 'aria-label': 'Mais 1 Marcador de Som', onclick: () => pgAjustar(1) }, '+1'));
    document.getElementById('tela-mesa').append(barra);
  }
  const trilho = barra.querySelector('#pg-trilho');
  bcPintar(trilho, pct, pgNome(c), `Marcadores de Som ${e.marcadores}/${PG_MAX} · chance de o Perseguidor chegar: ${Math.round(pct)}% (1d6 ≤ ${e.marcadores})`);
  trilho.setAttribute('aria-valuenow', String(e.marcadores));
  barra.querySelector('#pg-menos').disabled = e.marcadores <= 0;
  barra.querySelector('#pg-mais').disabled = e.marcadores >= PG_MAX;
  raiz?.classList.add('com-barra-perseguicao');
  pgPosicionarBarra();
}
// Logo acima da barra inferior do Painel (a altura dela é medida, não suposta).
function pgPosicionarBarra() {
  const barra = document.getElementById('barra-perseguicao');
  if (!barra) return;
  const nav = document.getElementById('painel-barra-inferior');
  const altura = nav && nav.getClientRects().length ? nav.offsetHeight : 0; // (offsetParent é nulo em elementos fixos)
  barra.style.bottom = altura + 'px';
}
window.addEventListener('resize', pgPosicionarBarra);

/* ---------- Seção "Perseguidor" ---------- */
function pgRefazerCartao() {
  const vivo = document.getElementById('cartao-perseguidor-mestre');
  if (vivo) vivo.replaceWith(cartaoPerseguidorMestre());
}

// Participante "de mentira" só para desenhar a ficha (a mini-ficha da Criatura lê estes campos).
function pgParticipante(c, forma) {
  const catalogo = window.BESTIARIO_AB || [];
  const f = forma === 'combate' ? catalogo.find((x) => x.id === c.formaCombateId) : null;
  const ficha = f || c;
  return {
    id: 'pg-' + c.id + '-' + (f ? 'combate' : 'perseguicao'), tipo: 'criatura',
    nome: f ? f.nome : pgNome(c), criaturaId: c.id, perseguidor: true, fase: f ? 'combate' : 'perseguicao',
    pvMaximo: f ? f.pv : c.pvPerseguicao, pvAtual: f ? f.pv : c.pvPerseguicao, defesa: ficha.defesa,
  };
}

function cartaoPerseguidorMestre() {
  const lista = pgPerseguidores();
  const e = pgLer();
  const c = lista.find((x) => x.id === e.criaturaId) || null;
  const auto = typeof modoAuto === 'function' && modoAuto();

  // O catálogo é carregado pelo Painel de conteúdo; se ainda não chegou, tenta uma vez e redesenha.
  if (!lista.length && !pgTentouCatalogo && typeof carregarBestiarioMestre === 'function') {
    pgTentouCatalogo = true;
    carregarBestiarioMestre().then(() => { pgTentouCatalogo = false; if (pgPerseguidores().length) { pgAtualizarBarra(); pgRefazerCartao(); } });
  }

  const seletor = h('select', { id: 'perseguidor-escolha', 'aria-label': 'Perseguidor' },
    h('option', { value: '' }, lista.length ? 'Nenhum Perseguidor' : 'Carregando catálogo…'),
    ...lista.map((x) => h('option', { value: x.id, selected: x.id === e.criaturaId }, pgNome(x))));
  seletor.addEventListener('change', () => {
    const n = pgLer(); n.criaturaId = seletor.value; n.forma = 'perseguicao'; pgGravar(n);
    pgVerificacao = '';
    pgAtualizarBarra(); pgRefazerCartao();
  });

  const partes = [
    h('h2', {}, 'Perseguidor'),
    h('p', { class: 'dica' }, 'Escolha o Perseguidor da Missão. A barra de Perseguição fica fixa acima da barra de atalhos e acompanha os Marcadores de Som.'),
    h('label', { for: 'perseguidor-escolha' }, 'Perseguidor'), seletor,
  ];

  if (c) {
    const forma = e.forma === 'combate' && c.formaCombateId ? 'combate' : 'perseguicao';
    const f = (window.BESTIARIO_AB || []).find((x) => x.id === c.formaCombateId);

    // Marcadores de Som (régua 0–6).
    const chance = Math.round((e.marcadores / PG_MAX) * 100);
    const evento = (rotulo, delta, dica) => h('button', { type: 'button', class: 'botao pequeno', title: dica,
      disabled: delta > 0 ? e.marcadores >= PG_MAX : e.marcadores <= 0, onclick: () => pgAjustar(delta) }, rotulo);
    partes.push(
      h('div', { class: 'pg-marcadores' },
        h('strong', {}, `Marcadores de Som ${e.marcadores}/${PG_MAX}`),
        h('span', { class: 'dica' }, `chance de chegada ${chance}%`)),
      h('div', { class: 'cr-botoes' },
        evento('−1', -1, 'Aproximadamente 10 minutos de silêncio ou entrada em setor isolado'),
        evento('+1', 1, 'Disparo, porta forçada ou grito prolongado'),
        evento('+2', 2, 'Rajada, explosão, arma pesada ou alarme'),
        h('button', { type: 'button', class: 'botao pequeno', disabled: e.marcadores === 0, title: 'Os Marcadores podem voltar a 0 quando a ficção justificar', onclick: () => pgDefinir(0) }, 'Zerar'),
        auto ? h('button', { type: 'button', id: 'pg-verificar', class: 'botao pequeno primario', title: 'Verificação do Perseguidor: role 1d6; se for igual ou menor que os Marcadores, ele chega ao setor',
          onclick: () => {
            const r = REGRAS.rolarExpressao('1d6');
            pgVerificacao = `Verificação 1d6 = ${r.total} · Marcadores ${e.marcadores} → ` + (r.total <= e.marcadores ? 'o Perseguidor CHEGA ao setor' : 'ele não chega agora');
            pgRefazerCartao();
          } }, 'Verificar chegada (1d6)') : null),
      pgVerificacao ? h('div', { class: 'resultado-rolagem cr-saida' }, pgVerificacao) : null,
      h('p', { class: 'dica' }, '+1: disparo, porta forçada ou grito prolongado · +2: rajada, explosão, arma pesada ou alarme · −1: cerca de 10 minutos de silêncio ou entrada em setor isolado. Enquanto o grupo é perseguido, após evento barulhento ou nova área, role 1d6: se for igual ou menor que os Marcadores, o Perseguidor chega por uma rota plausível.'));

    // Ficha simplificada (Fase de Perseguição ou Forma de Combate).
    const aba = (id, rotulo) => h('button', { type: 'button', class: 'botao pequeno' + (forma === id ? ' ativo' : ''), 'aria-pressed': String(forma === id),
      onclick: () => { const n = pgLer(); n.forma = id; pgGravar(n); pgRefazerCartao(); } }, rotulo);
    partes.push(
      h('h3', { class: 'pg-titulo' }, pgNome(c)),
      h('div', { class: 'cr-botoes' }, aba('perseguicao', 'Fase de Perseguição'), f ? aba('combate', 'Forma de Combate') : null),
      h('p', { class: 'dica' }, `PV na Perseguição: ${c.pvPerseguicao}` + (f ? ` · Forma de Combate: ${f.nome}, ${f.pv} PV` : '') + '. PV, Atordoamento e Iniciativa se acompanham em Combate e iniciativa (adicione o Perseguidor lá).'));
    const mini = typeof miniFichaCriatura === 'function' ? miniFichaCriatura(pgParticipante(c, forma)) : null;
    if (mini) partes.push(mini);
  }

  return h('div', { id: 'cartao-perseguidor-mestre', class: 'cartao' }, ...partes);
}
