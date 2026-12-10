'use strict';
/*
 * Fichas de Personagem no app.
 * Carregado DEPOIS de dados-livro.js, regras.js e mesas.js (que definem LIVRO, REGRAS e h).
 * Usa `estado`, `$`, `buscar`, `mensagem` de app.js.
 *
 * Fluxo do Jogador:
 *   Mesa (visaoDoJogador) → lista de fichas → editor (4 seções)
 *   barra superior: PV / SA / BI (atualizados em tempo real)
 *   barra inferior: Identificação | Atributos | Combate | Inventário
 *
 * Fluxo do Mestre:
 *   painelDoMestre → cartão "Fichas" → solicitações → aprovar / recusar
 */

/* ---------- API ---------- */

function apiFichas(rota, metodo = 'GET', corpo) {
  if (!estado.base || !estado.token || estado.modo !== 'local') {
    throw new Error('Conecte-se a um servidor local primeiro.');
  }
  const mesaId = encodeURIComponent(estado.mesaId);
  return buscar(estado.base + '/api/mesas/' + mesaId + rota, {
    method: metodo,
    headers: {
      Authorization: 'Bearer ' + estado.token,
      ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
}

/* ---------- Estado das Fichas ---------- */

// Fichas do Jogador (array) ou solicitações do Mestre (array) — carregadas ao entrar na Mesa.
let fichasDoJogador = [];
// true enquanto o Jogador usa as Fichas Offline (guardadas só neste aparelho, sem Mesa nem aprovação).
let fichasOffline = false; // sempre false: as Fichas Offline foram removidas na v0.12 (Ficha só na Mesa; Exportar PDF depois de aprovada)
// Ficha sendo editada agora.
let fichaAtual = null; // { id, estado, dados }
let secaoAtual = 'identificacao';
// Resultado de REGRAS.calcular(fichaAtual.dados) — recomputado após cada mudança.
let calc = null;
// Modo de rolagem: 'manual' (mostra modificador) | 'automatico' (rola 1d20)
let modoRolagem = (() => {
  try { return localStorage.getItem('ab-modo-rolagem') || 'manual'; } catch { return 'manual'; }
})();
// Timer de debounce para salvar jogo automaticamente.
let timerSalvarJogo = null;

// Ficha Manual (dados físicos na mesa: sem roladores) ou Automática (com roladores e Rolagem Avulsa).
const modoAuto = () => modoRolagem === 'automatico';
function definirModoRolagem(modo) {
  modoRolagem = modo;
  try { localStorage.setItem('ab-modo-rolagem', modoRolagem); } catch {}
  redesenhar();
}
// Em edição livre (rascunho ou Ficha Offline) as seções começam abertas; depois da aprovação, recolhidas.
const emEdicaoLivre = () => !!fichaAtual && (fichaAtual.estado === 'rascunho' || fichaAtual.estado === 'offline');

/* ---------- Helpers de DOM ---------- */

const botaoFicha = (texto, classe, onclick) =>
  h('button', { type: 'button', class: 'botao pequeno ' + (classe || ''), onclick }, texto);

// Perícias em ordem alfabética nas listas da Ficha (a ordem de LIVRO.PERICIAS é a do livro e não muda).
const PERICIAS_ALFA = [...LIVRO.PERICIAS].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

function barraIndicador(id, label, valor, max, classe) {
  return h('div', { class: 'indicador ' + (classe || '') },
    h('span', { class: 'ind-label' }, label),
    h('span', { id, class: 'ind-valor' }, `${valor}/${max}`));
}

/* ---------- Barra Superior: PV / SA / BI ---------- */

function atualizarBarraSuperior() {
  if (!fichaAtual || !calc) return;
  const pv = fichaAtual.dados.jogo.pv == null ? calc.pvMax : Math.min(fichaAtual.dados.jogo.pv, calc.pvMax);
  const sa = fichaAtual.dados.jogo.sa == null ? calc.saMax : Math.min(fichaAtual.dados.jogo.sa, calc.saMax);
  const bi = fichaAtual.dados.jogo.bi;

  const eBarra = $('ficha-barra-superior');
  if (!eBarra) return;

  // PV
  const pvEl = $('ficha-pv');
  if (pvEl) pvEl.textContent = pv + '/' + calc.pvMax;
  const pvPai = pvEl && pvEl.closest('.indicador');
  if (pvPai) {
    pvPai.classList.toggle('vulneravel', calc.vulneravel);
    pvPai.classList.toggle('desacordado', calc.desacordado);
    pvPai.title = calc.desacordado ? 'Desacordado' : (calc.vulneravel ? 'Vulnerável' : '');
  }

  // SA
  const saEl = $('ficha-sa');
  if (saEl) saEl.textContent = sa + '/' + calc.saMax;

  // BI
  const biEl = $('ficha-bi');
  if (biEl) {
    const fase = calc.faseBI;
    biEl.textContent = bi + '/' + calc.biMax;
    const rot = $('ficha-bi-rotulo');
    if (rot) rot.textContent = fase.colapso ? 'BI · Colapso' : `BI · Fase ${fase.fase}`;
    biEl.closest && biEl.closest('.indicador') && biEl.closest('.indicador').classList.toggle('colapso', fase.colapso);
  }
  atualizarBarraBI(); // faixa de Bio-Infecção (perseguidor-ui.js)

  // Painel de resumo (mesmos valores, em texto)
  const texto = (id, t) => { const e = $(id); if (e) e.textContent = t; };
  texto('res-pv', pv + '/' + calc.pvMax);
  texto('res-pvtemp', String(fichaAtual.dados.jogo.pvTemp));
  texto('res-sa', sa + '/' + calc.saMax);
  texto('res-bi', bi + '/' + calc.biMax);
  texto('res-bi-rotulo', calc.faseBI.colapso ? 'BI · Colapso' : `BI · Fase ${calc.faseBI.fase}`);
}

function criarBarraSuperior() {
  if (!fichaAtual || !calc) return h('div', { id: 'ficha-barra-superior', class: 'barra-superior', hidden: true });
  const pv = fichaAtual.dados.jogo.pv == null ? calc.pvMax : fichaAtual.dados.jogo.pv;
  const sa = fichaAtual.dados.jogo.sa == null ? calc.saMax : fichaAtual.dados.jogo.sa;
  const bi = fichaAtual.dados.jogo.bi;
  const fase = calc.faseBI;

  function ajuste(campo, delta) {
    const d = fichaAtual.dados;
    const atual = d.jogo[campo] == null ? calc[campo + 'Max'] : d.jogo[campo];
    const max = calc[campo + 'Max'];
    // Em 0 PV (Ficha Ativa) a cura não desperta: fica acumulada até o 3º Sucesso da Reanimação.
    if (campo === 'pv' && atual === 0 && delta > 0 && fichaAtual.estado === 'ativa') {
      REGRAS.curaEmZeroPV(d, delta);
      agendarSalvarJogo();
      redesenhar();
      return;
    }
    const novo = Math.min(max, Math.max(0, atual + delta));
    fichaAtual.dados.jogo[campo] = novo;
    calc = REGRAS.calcular(fichaAtual.dados);
    atualizarBarraSuperior();
    agendarSalvarJogo();
    if (campo === 'pv' && (atual === 0) !== (novo === 0) && fichaAtual.estado === 'ativa') redesenhar(); // a seção Reanimação aparece/some
  }

  function ajusteBi(delta) {
    const d = fichaAtual.dados;
    const atual = d.jogo.bi;
    const novo = Math.min(Math.max(calc.biMax, 0), Math.max(0, atual + delta));
    fichaAtual.dados.jogo.bi = novo;
    const aviso = delta > 0 ? REGRAS.aoAumentarBI(fichaAtual.dados, atual) : ''; // Desgarrado: PV Temporários
    calc = REGRAS.calcular(fichaAtual.dados);
    atualizarBarraSuperior();
    if (aviso && typeof avisoOrigem === 'function') avisoOrigem(aviso);
    agendarSalvarJogo();
  }

  const btn = (texto, onclick, titulo) =>
    h('button', { type: 'button', class: 'ajuste', onclick, title: titulo || texto }, texto);

  const grupo = (id, label, rotulo, val, max, classeExtra, menos, mais) =>
    h('div', { class: 'indicador ' + (classeExtra || '') },
      btn('-', menos, 'Diminuir ' + label),
      h('span', { class: 'ind-centro' },
        h('span', { id: id + '-rotulo', class: 'ind-label' }, rotulo),
        h('span', { id, class: 'ind-valor' }, val + '/' + max)),
      btn('+', mais, 'Aumentar ' + label));

  return h('div', { id: 'ficha-barra-superior', class: 'barra-superior' },
    grupo('ficha-pv', 'PV', 'PV', pv, calc.pvMax,
      (calc.desacordado ? 'desacordado' : (calc.vulneravel ? 'vulneravel' : '')),
      () => ajuste('pv', -1), () => ajuste('pv', 1)),
    grupo('ficha-sa', 'SA', 'SA', sa, calc.saMax, '',
      () => ajuste('sa', -1), () => ajuste('sa', 1)),
    grupo('ficha-bi', 'BI', fase.colapso ? 'BI · Colapso' : `BI · Fase ${fase.fase}`, bi, calc.biMax,
      (fase.colapso ? 'colapso' : ''),
      () => ajusteBi(-1), () => ajusteBi(1)));
}

/* ---------- Barra Inferior: atalhos de seção ---------- */

function criarBarraInferior() {
  const secoes = [
    { id: 'identificacao', label: 'Identificação', icone: '▤' },
    { id: 'atributos', label: 'Atributos', icone: '◈' },
    { id: 'combate', label: 'Combate', icone: '◎' },
    { id: 'inventario', label: 'Inventário', icone: '▦' },
  ];
  return h('div', { id: 'ficha-barra-inferior', class: 'barra-inferior' },
    secoes.map((s) =>
      h('button', {
        type: 'button',
        class: 'atalho' + (secaoAtual === s.id ? ' ativo' : ''),
        id: 'atalho-' + s.id,
        onclick: () => irParaSecao(s.id),
      }, h('span', { class: 'atalho-icone', 'aria-hidden': 'true' }, s.icone),
         h('span', { class: 'atalho-texto' }, s.label))));
}

// O atalho destacado acompanha a seção que está na tela enquanto a pessoa rola a Ficha.
const SECOES_ATALHO = ['identificacao', 'atributos', 'combate', 'inventario'];
function atualizarAtalhoAtivo() {
  if (!document.getElementById('ficha-barra-inferior')) return;
  const corte = window.innerHeight * 0.4;
  let ativo = SECOES_ATALHO[0];
  for (const id of SECOES_ATALHO) {
    const el = document.getElementById('secao-' + id);
    if (el && el.getBoundingClientRect().top <= corte) ativo = id;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) ativo = SECOES_ATALHO[SECOES_ATALHO.length - 1];
  if (ativo === secaoAtual) return;
  secaoAtual = ativo;
  document.querySelectorAll('#ficha-barra-inferior .atalho').forEach((b) => b.classList.toggle('ativo', b.id === 'atalho-' + ativo));
}
let rastreioAgendado = false;
window.addEventListener('scroll', () => {
  if (rastreioAgendado) return;
  rastreioAgendado = true;
  requestAnimationFrame(() => { rastreioAgendado = false; atualizarAtalhoAtivo(); });
}, { passive: true });

function irParaSecao(id) {
  secaoAtual = id;
  // Atualiza estado visual dos atalhos.
  document.querySelectorAll('#ficha-barra-inferior .atalho').forEach((b) => {
    b.classList.toggle('ativo', b.id === 'atalho-' + id);
  });
  // Scroll suave até a seção.
  const el = document.getElementById('secao-' + id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- Rolador de Dados ---------- */

function painelRolagem(pericias) {
  const resultado = h('div', { id: 'resultado-rolagem', class: 'resultado-rolagem', hidden: true });
  const linhas = PERICIAS_ALFA.map((p) => {
    const val = pericias[p.id];
    return h('div', { class: 'linha-pericia' },
      h('span', { class: 'per-nome' }, p.nome),
      h('span', { class: 'per-val' }, (val >= 0 ? '+' : '') + val),
      h('button', { type: 'button', class: 'botao pequeno', onclick: () => rolar(p.nome, val, resultado) }, 'Rolar'));
  });
  return h('div', { class: 'painel-rolagem' }, resultado, ...linhas);
}

function rolar(nome, modificador, saida) {
  const dado = Math.ceil(Math.random() * 20);
  saida.hidden = false;
  saida.textContent = `${nome}: d20(${dado}) ${modificador >= 0 ? '+' : '−'} ${Math.abs(modificador)} = ${dado + modificador}`;
}

// Rolagem de Dados Avulsa (Modo Automático): escolhe o dado e a quantidade; mostra só o resultado puro.
const avulso = { lados: 20, qtd: 1 };
function painelDadosAvulsos() {
  const saida = h('div', { id: 'resultado-avulso', class: 'resultado-rolagem', hidden: true });
  const rolarAgora = () => {
    const dados = Array.from({ length: avulso.qtd }, () => 1 + Math.floor(Math.random() * avulso.lados));
    saida.hidden = false;
    saida.textContent = `${avulso.qtd}d${avulso.lados}: ` + dados.join(' + ') + (dados.length > 1 ? ' = ' + dados.reduce((x, y) => x + y, 0) : '');
  };
  return h('div', { class: 'dados-avulsos' },
    h('div', { class: 'linha-avulsa' },
      h('input', { id: 'avulso-qtd', type: 'number', min: '1', max: '20', value: avulso.qtd, 'aria-label': 'Quantidade de dados',
        onchange: (e) => { avulso.qtd = Math.min(20, Math.max(1, Math.trunc(Number(e.target.value)) || 1)); e.target.value = avulso.qtd; } }),
      h('select', { id: 'avulso-dado', 'aria-label': 'Tipo de dado', onchange: (e) => { avulso.lados = Number(e.target.value); } },
        ...[4, 6, 8, 10, 12, 20, 100].map((n) => h('option', { value: String(n), selected: n === avulso.lados }, 'd' + n))),
      h('button', { type: 'button', id: 'avulso-rolar', class: 'botao primario', onclick: rolarAgora }, 'Rolar')),
    saida);
}

/* ---------- Seção: Identificação ---------- */

function secaoIdentificacao(d) {
  const origem = REGRAS.origemPorId(d.origem);
  const classe = REGRAS.classePorId(d.classe);
  const origens = LIVRO.ORIGENS.map((o) => h('option', { value: o.id, selected: o.id === d.origem }, o.nome));
  const classes = LIVRO.CLASSES.map((c) => h('option', { value: c.id, selected: c.id === d.classe }, c.nome));

  // Perícias das origens não-amnésicas.
  function opcoesOrigemTreino(origemId) {
    const o = REGRAS.origemPorId(origemId);
    if (!o) return [];
    const pericias = o.pericias || d.origemPericias;
    return pericias.filter(Boolean).map((pid) => {
      const p = LIVRO.PERICIAS.find((x) => x.id === pid);
      return p ? h('option', { value: p.id, selected: p.id === d.origemTreino }, p.nome) : null;
    }).filter(Boolean);
  }

  const nivelTeto = () => Math.min(fichasOffline ? REGRAS.LIMITES.nivelMax : (estado.mesaAtual ? estado.mesaAtual.limiteNivel : 1), REGRAS.LIMITES.nivelMax);

  function mudou(campo, valor) {
    if (campo === 'nivel') valor = Math.min(nivelTeto(), Math.max(1, Math.trunc(Number(valor)) || 1));
    fichaAtual.dados[campo] = valor;
    if (campo === 'nome') {
      const titulo = document.querySelector('.ficha-identidade-nome');
      if (titulo) titulo.textContent = valor || 'Personagem sem nome';
    }
    if (campo === 'origem') {
      // Resetar escolhas de perícia da origem quando a origem muda.
      fichaAtual.dados.origemTreino = '';
      fichaAtual.dados.origemArma = '';
      fichaAtual.dados.origemPericias = ['', ''];
    }
    if (['origem', 'classe', 'nivel', 'origemTreino'].includes(campo)) REGRAS.ajustarAosLimites(fichaAtual.dados);
    if (['origem', 'origemArma'].includes(campo) && fichaAtual.estado === 'rascunho' && !emEvolucao()) REGRAS.aplicarArmaOrigem(fichaAtual.dados);
    agendarSalvarFicha();
    if (['origem', 'classe', 'nivel', 'origemTreino', 'origemArma'].includes(campo)) redesenhar();
  }

  const isAmnesia = origem && !origem.pericias;
  const periciaIds = PERICIAS_ALFA.map((p) => ({ value: p.id, label: p.nome }));

  const campos = h('div', { class: 'campos-identificacao' },
    h('label', { for: 'fi-nome' }, 'Nome do personagem'),
    h('input', { id: 'fi-nome', type: 'text', maxlength: '40', value: d.nome, oninput: (e) => mudou('nome', e.target.value) }),
    h('label', { for: 'fi-conceito' }, 'Conceito'),
    h('input', { id: 'fi-conceito', type: 'text', maxlength: '120', value: d.conceito, oninput: (e) => mudou('conceito', e.target.value) }),
    h('label', { for: 'fi-origem' }, 'Origem'),
    h('select', { id: 'fi-origem', onchange: (e) => mudou('origem', e.target.value) },
      h('option', { value: '' }, '— escolha —'), ...origens),

    // Amnésico escolhe duas Perícias.
    isAmnesia ? h('div', { id: 'fi-amnesia' },
      h('label', { for: 'fi-amnesia-p1' }, 'Perícia amnésica 1'),
      h('select', { id: 'fi-amnesia-p1', onchange: (e) => { fichaAtual.dados.origemPericias[0] = e.target.value; agendarSalvarFicha(); redesenhar(); } },
        h('option', { value: '' }, '— escolha —'),
        ...periciaIds.map((p) => h('option', { value: p.value, selected: p.value === d.origemPericias[0] }, p.label))),
      h('label', { for: 'fi-amnesia-p2' }, 'Perícia amnésica 2'),
      h('select', { id: 'fi-amnesia-p2', onchange: (e) => { fichaAtual.dados.origemPericias[1] = e.target.value; agendarSalvarFicha(); redesenhar(); } },
        h('option', { value: '' }, '— escolha —'),
        ...periciaIds.map((p) => h('option', { value: p.value, selected: p.value === d.origemPericias[1] }, p.label))),
    ) : null,

    origem && origem.id === 'operario' ? h('div', {},
      h('label', { for: 'fi-origem-arma' }, 'Arma-ferramenta do Operário (+1 no Ataque e 2 × FOR no Dano)'),
      h('select', { id: 'fi-origem-arma', onchange: (e) => mudou('origemArma', e.target.value) },
        h('option', { value: '' }, '— escolha —'),
        ...REGRAS.ARMAS_OPERARIO.map((id) => { const a = ARSENAL.armaPorId(id); return h('option', { value: id, selected: id === d.origemArma }, `${a.nome} (${a.dano})`); }))) : null,

    origem ? h('div', {},
      h('label', { for: 'fi-origem-treino' }, 'Treinamento gratuito da Origem'),
      h('select', { id: 'fi-origem-treino', onchange: (e) => mudou('origemTreino', e.target.value) },
        h('option', { value: '' }, '— escolha —'),
        ...opcoesOrigemTreino(d.origem))) : null,

    h('label', { for: 'fi-classe' }, 'Classe'),
    h('select', { id: 'fi-classe', onchange: (e) => mudou('classe', e.target.value) },
      h('option', { value: '' }, '— escolha —'), ...classes),

    h('label', { for: 'fi-nivel' }, 'Nível'),
    h('input', { id: 'fi-nivel', type: 'number', min: '1', max: String(nivelTeto()), value: d.nivel,
      onchange: (e) => mudou('nivel', Number(e.target.value)) }),

    h('label', { for: 'fi-historia' }, 'História e anotações gerais'),
    h('textarea', { id: 'fi-historia', rows: '5', maxlength: '3000',
      oninput: (e) => mudou('historia', e.target.value) }, d.historia));

  return h('div', { id: 'secao-identificacao', class: 'secao' },
    recolher('identificacao', 'Identificação' + (d.nome ? ` · ${d.nome}` : ''), travar(campos), true));
}

/* ---------- Seção: Atributos e Perícias ---------- */

/* ---------- Subir de Nível guiado ---------- */

// "Subir de Nível": a própria Ficha Ativa (ou, em dados antigos, um rascunho de evolução) tem `base`; só o que o Nível concede pode mudar.
const emEvolucao = () => !!(fichaAtual && fichaAtual.base && (fichaAtual.estado === 'rascunho' || fichaAtual.estado === 'ativa'));
const ganhosEvolucao = () => REGRAS.ganhosDoNivel(fichaAtual.dados.nivel);

// Habilidade que a pessoa pode marcar agora na evolução (tipo do Nível, ramo com a anterior, vaga livre).
function habilidadeLiberada(hab) {
  const d = fichaAtual.dados;
  const jaTinha = fichaAtual.base.habilidades.includes(hab.id);
  if (jaTinha) return false; // já escolhida: não se troca
  const g = ganhosEvolucao();
  if (hab.tier !== g.habilidade) return false;
  const novas = d.habilidades.filter((id) => !fichaAtual.base.habilidades.includes(id));
  if (!d.habilidades.includes(hab.id) && novas.length >= 1) return false; // uma Habilidade nova por Nível
  const doRamo = (tier) => d.habilidades.some((id) => { const x = REGRAS.habilidadePorId(id); return x && x.ramo === hab.ramo && x.tier === tier; });
  if (hab.tier === 'avancada' && !doRamo('basica')) return false;
  if (hab.tier === 'superior' && !doRamo('avancada')) return false;
  return true;
}

// Cartão no topo da evolução: o que este Nível concede e como a Ficha muda.
function cartaoEvolucao(d) {
  const g = ganhosEvolucao();
  const tiers = { basica: 'Básica', avancada: 'Avançada', superior: 'Superior', avassaladora: 'Avassaladora' };
  const itens = [];
  if (g.atributo) itens.push('+1 ponto de Atributo (máximo 5)');
  if (g.pontoPericia) itens.push('+1 Ponto de Perícia (dentro das Perícias da Classe, até Mestre)');
  if (g.habilidade) itens.push(`1 Habilidade ${tiers[g.habilidade]}` + (g.habilidade === 'basica' ? ' (pode ser de outro ramo)' : ' (do mesmo ramo da anterior)'));
  const antes = REGRAS.calcular(REGRAS.normalizar({ ...d, ...JSON.parse(JSON.stringify(fichaAtual.base)) }));
  const depois = calc || REGRAS.calcular(d);
  const linha = (rot, a, b) => h('span', { class: 'evo-valor' }, `${rot} ${a}`, a !== b ? ` → ${b}` : '');
  return h('div', { class: 'cartao-evolucao' },
    h('h3', {}, `Subindo para o Nível ${d.nivel}`),
    h('ul', {}, ...itens.map((t) => h('li', {}, t))),
    h('div', { class: 'evo-valores' },
      linha('PV máx.', antes.pvMax, depois.pvMax), linha('SA máx.', antes.saMax, depois.saMax),
      linha('BI máx.', antes.biMax, depois.biMax), linha('Defesa', antes.defesa, depois.defesa)),
    h('p', { class: 'dica' }, 'Só o que este Nível concede pode ser mudado; o resto fica travado. Os valores acima são recalculados sozinhos. Ao terminar, toque em "Salvar Alterações".'));
}

// Contador de Missões da Mesa: quantas já foram concluídas e quantas faltam para o próximo Nível (tabela do capítulo 6).
function cartaoMissoes(d) {
  const m = estado.mesaAtual;
  if (fichasOffline || !m || m.missoes == null) return null;
  const tabela = LIVRO.PROGRESSAO.missoes;
  const teto = Math.min(m.limiteNivel, REGRAS.LIMITES.nivelMax);
  const nivel = d.nivel;
  let texto;
  let barra = null;
  if (nivel >= teto) texto = `Nível ${nivel}: o máximo permitido nesta Mesa.`;
  else if ((m.nivelLiberado || 1) > nivel) texto = `Nível ${nivel + 1} liberado! A subida é aplicada num Descanso Completo em Sala de Descanso.`;
  else {
    const exige = tabela[nivel];
    const inicio = tabela[nivel - 1];
    texto = `Faltam ${Math.max(0, exige - m.missoes)} Missão(ões) para o Nível ${nivel + 1} (exige ${exige}). O Mestre também pode liberar por Marco Narrativo.`;
    barra = h('progress', { max: String(Math.max(1, exige - inicio)), value: String(Math.min(exige - inicio, Math.max(0, m.missoes - inicio))), 'aria-label': 'Progresso para o próximo Nível' });
  }
  return h('div', { id: 'cartao-missoes', class: 'secao cartao-missoes' },
    h('h3', {}, `Missões concluídas: ${m.missoes}`),
    barra,
    h('p', { class: 'dica' }, texto));
}

function secaoAtributos(d) {
  // Limites do livro: 1 em cada + 3 pontos (um pode cair a 0); máximo 3 na criação, +1 nos Níveis 3/5/7/9, teto 5.
  const ganhosAtrib = LIVRO.PROGRESSAO.atributo.filter((n) => n <= d.nivel).length;
  const maxPorAtributo = Math.min(5, 3 + ganhosAtrib);
  const totalPermitido = 7 + ganhosAtrib;
  const somaAtual = LIVRO.ATRIBUTOS.reduce((s2, a) => s2 + d.atributos[a.id], 0);

  function podeMudarAtributo(id, delta) {
    const v = d.atributos[id];
    if (delta > 0) {
      if (v >= maxPorAtributo || somaAtual >= totalPermitido) return false;
      return !emEvolucao() || ganhosEvolucao().atributo;
    }
    if (emEvolucao()) return v > fichaAtual.base.atributos[id];
    if (v <= 0) return false;
    if (v === 1 && LIVRO.ATRIBUTOS.some((a) => a.id !== id && d.atributos[a.id] === 0)) return false; // só um Atributo pode ir a 0
    return true;
  }

  function mudouAtributo(id, delta) {
    if (!podeMudarAtributo(id, delta)) return;
    fichaAtual.dados.atributos[id] = d.atributos[id] + delta;
    agendarSalvarFicha();
    redesenhar();
  }

  function mudouPericia(id, grau) {
    fichaAtual.dados.pericias[id] = grau;
    agendarSalvarFicha();
    redesenhar();
  }

  const atributoEl = (a) => h('div', { class: 'atributo-linha' },
    h('span', { class: 'atributo-nome', id: 'rot-at-' + a.id }, a.nome),
    h('div', { class: 'stepper', role: 'group', 'aria-labelledby': 'rot-at-' + a.id },
      h('button', { type: 'button', id: 'at-' + a.id + '-menos', class: 'botao pequeno', 'aria-label': 'Diminuir ' + a.nome,
        disabled: !podeMudarAtributo(a.id, -1), onclick: () => mudouAtributo(a.id, -1) }, '−'),
      h('output', { id: 'at-' + a.id, class: 'stepper-valor' }, String(d.atributos[a.id])),
      h('button', { type: 'button', id: 'at-' + a.id + '-mais', class: 'botao pequeno', 'aria-label': 'Aumentar ' + a.nome,
        disabled: !podeMudarAtributo(a.id, 1), onclick: () => mudouAtributo(a.id, 1) }, '+')),
    h('span', { class: 'atributo-dica' }, LIVRO.PERICIAS.filter((p) => p.atributo === a.id).map((p) => p.nome).join(', ')));

  const pericias = calc ? calc.pericias : {};
  const graus = calc ? calc.graus : {};
  const livres = REGRAS.periciasGratuitas(d);

  // Perícias que podem receber pontos: lista da Classe + a outra Perícia da Origem.
  const classeAtual = REGRAS.classePorId(d.classe);
  const permitidas = new Set(classeAtual ? [...classeAtual.permitidas, REGRAS.outraPericiaDaOrigem(d)].filter(Boolean) : []);
  const sobra = calc ? calc.pontosPericia.total - calc.pontosPericia.gastos : 0;

  // O grau i está liberado? Bloqueia o que passa da lista da Classe ou dos pontos que sobram.
  function grauLiberado(pid, i, atual, livre) {
    const piso = livre ? 1 : 0;
    if (i === atual) return true;
    if (i < piso) return false; // Treinamento gratuito não se perde
    if (emEvolucao() && i < fichaAtual.base.pericias[pid]) return false;
    const aumento = (Math.max(i, piso) - piso) - (atual - piso);
    if (aumento <= 0) return true; // só devolve pontos
    if (!permitidas.has(pid)) return false;
    if (emEvolucao() && !ganhosEvolucao().pontoPericia) return false;
    return aumento <= sobra;
  }

  const periciaEl = (p) => {
    const val = pericias[p.id] ?? 0;
    const grau = graus[p.id] ?? 0;
    const livre = livres.has(p.id);
    // Rascunho/subida de Nível: a Perícia que a Classe não treina (e que ainda não tem Treinamento) aparece riscada e esmaecida.
    const fora = (emEdicaoLivre() || emEvolucao()) && !!classeAtual && !permitidas.has(p.id) && !livre && p.id !== d.treinoExtra && grau === 0;
    return h('div', { class: 'pericia-linha' + (fora ? ' fora' : ''), title: fora ? 'Fora da lista da sua Classe: não pode receber pontos.' : null },
      h('span', { class: 'per-nome' }, p.nome, livre ? h('span', { class: 'etiqueta' }, 'Gratuita') : null),
      h('span', { class: 'per-val' }, (val >= 0 ? '+' : '') + val),
      h('div', { class: 'grau-opcoes', role: 'group', 'aria-label': 'Grau de ' + p.nome },
        LIVRO.GRAUS.map((g, i) => h('label', { class: 'grau-label' + (grau === i ? ' ativo' : '') },
          h('input', {
            type: 'radio',
            name: 'grau-' + p.id,
            value: String(i),
            checked: grau === i,
            disabled: !grauLiberado(p.id, i, grau, livre),
            onchange: () => mudouPericia(p.id, i),
          }),
          g.nome === 'Não Treinada' ? 'Não' : g.nome))));
  };

  // Contador de pontos: na criação (rascunho novo) é gastos/total. Depois da aprovação o que já foi decidido
  // não volta a ser escolhido: Ficha Ativa mostra 0/0; na evolução só conta o ponto ganho no Nível (0/1 nos Níveis 4 e 8).
  let pontosTotal = calc ? calc.pontosPericia.total : 0;
  let pontosGastos = calc ? calc.pontosPericia.gastos : 0;
  if (fichaAtual.estado === 'ativa' && !emEvolucao()) { pontosTotal = 0; pontosGastos = 0; }
  else if (emEvolucao() && calc) {
    const antes = REGRAS.calcular(REGRAS.normalizar({ ...d, ...JSON.parse(JSON.stringify(fichaAtual.base)) }));
    pontosTotal = ganhosEvolucao().pontoPericia ? 1 : 0;
    pontosGastos = Math.max(0, calc.pontosPericia.gastos - antes.pontosPericia.gastos);
  }

  // Habilidades disponíveis para a classe.
  const classe = REGRAS.classePorId(d.classe);
  const habilidadesClasse = classe
    ? LIVRO.HABILIDADES.filter((hab) => hab.classe === classe.id)
    : [];
  const vagas = REGRAS.vagasDeHabilidade(d.nivel);

  function toggleHabilidade(id) {
    const idx = fichaAtual.dados.habilidades.indexOf(id);
    if (idx >= 0) fichaAtual.dados.habilidades.splice(idx, 1);
    else fichaAtual.dados.habilidades.push(id);
    if (!fichaAtual.dados.habilidades.includes('tentativa-e-erro')) fichaAtual.dados.treinoExtra = '';
    agendarSalvarFicha();
    redesenhar();
  }

  const ORDEM_TIER = LIVRO.TIERS.map((t) => t.id);
  const escolhidas = d.habilidades.map(REGRAS.habilidadePorId).filter(Boolean);
  const doTier = (tier) => escolhidas.filter((x) => x.tier === tier);

  // Fora da evolução: só marca se há vaga no tipo e o ramo anterior já foi escolhido; só desmarca se nada depende dela.
  function habilidadeLivre(hab) {
    if (emEvolucao()) return habilidadeLiberada(hab);
    if (d.habilidades.includes(hab.id)) {
      const proximo = ORDEM_TIER[ORDEM_TIER.indexOf(hab.tier) + 1];
      return !escolhidas.some((x) => x.ramo === hab.ramo && x.tier === proximo && x.tier !== 'avassaladora');
    }
    if (doTier(hab.tier).length >= vagas[hab.tier]) return false;
    if (hab.tier === 'avancada') return escolhidas.some((x) => x.ramo === hab.ramo && x.tier === 'basica');
    if (hab.tier === 'superior') return escolhidas.some((x) => x.ramo === hab.ramo && x.tier === 'avancada');
    return true;
  }

  const habilidadeEl = (h2) => {
    const temela = d.habilidades.includes(h2.id);
    const exige = h2.tier === 'avancada' ? 'Exige uma Habilidade Básica do mesmo ramo.' : h2.tier === 'superior' ? 'Exige uma Habilidade Avançada do mesmo ramo.' : '';
    return h('label', { class: 'hab-label' + (temela ? ' ativo' : ''), title: exige },
      h('input', { type: 'checkbox', checked: temela, disabled: !habilidadeLivre(h2), onchange: () => toggleHabilidade(h2.id) }),
      h('span', { class: 'hab-nome' }, h2.nome),
      h2.ramo ? h('span', { class: 'etiqueta' }, h2.ramo) : null,
      h2.texto ? h('span', { class: 'hab-desc' }, h2.texto) : null);
  };

  // Só aparecem os tipos que o Nível já concede; os demais ficam ocultos até subir de Nível.
  const tiersVisiveis = LIVRO.TIERS.filter((t) => vagas[t.id] > 0 || doTier(t.id).length > 0);
  // Depois da aprovação só aparecem as Habilidades já escolhidas; a lista completa só na criação ou quando o Nível concede uma.
  const g = emEvolucao() ? ganhosEvolucao() : null;
  const mostrarEscolha = (emEdicaoLivre() || emEvolucao()) && (!emEvolucao() || !!g.habilidade);
  const nomeTier = Object.fromEntries(LIVRO.TIERS.map((t) => [t.id, t.nome]));
  const blocoHabilidades = !classe
    ? h('p', { class: 'dica' }, 'Escolha uma Classe para ver as Habilidades disponíveis.')
    : !mostrarEscolha
    ? (escolhidas.length
      ? h('div', { class: 'lista-habilidades' }, ...escolhidas.map((hb) => h('div', { class: 'hab-label ativo' },
          h('span', { class: 'hab-nome' }, hb.nome), h('span', { class: 'etiqueta' }, nomeTier[hb.tier] || hb.tier),
          hb.texto ? h('span', { class: 'hab-desc' }, hb.texto) : null)))
      : h('p', { class: 'dica' }, 'Nenhuma Habilidade de Classe escolhida.'))
    : h('div', { class: 'lista-habilidades' }, ...tiersVisiveis.map((t) => h('div', { class: 'grupo-habilidades' },
        h('h4', {}, `${t.nome}s — ${doTier(t.id).length}/${vagas[t.id]}`),
        ...habilidadesClasse.filter((x) => x.tier === t.id).map(habilidadeEl))));

  // Treinamento extra (Tentativa e Erro).
  const temTentativaErro = d.habilidades.includes('tentativa-e-erro');
  const periciasPorId = Object.fromEntries(LIVRO.PERICIAS.map((p) => [p.id, p.nome]));
  const permiteExtra = classe
    ? h('select', {
        id: 'fi-treino-extra',
        disabled: emEvolucao() && fichaAtual.base.habilidades.includes('tentativa-e-erro'),
        onchange: (e) => { fichaAtual.dados.treinoExtra = e.target.value; agendarSalvarFicha(); redesenhar(); },
      },
        h('option', { value: '' }, '— escolha —'),
        ...(classe.permitidas || []).map((pid) =>
          h('option', { value: pid, selected: pid === d.treinoExtra }, periciasPorId[pid] || pid)))
    : null;

  // Seções centrais começam visíveis como no protótipo; continuam recolhíveis e lembram a escolha.
  const abertoAtr = emEvolucao() ? !!g.atributo : true;
  const abertoPer = emEvolucao() ? !!g.pontoPericia : true;
  const abertoHab = emEvolucao() ? !!g.habilidade : true;
  const evolucaoEmFoco = emEvolucao();

  return h('div', { id: 'secao-atributos', class: 'secao' },
    recolher('atributos', `Atributos (${somaAtual}/${totalPermitido})`, travarAtiva(h('div', {},
      h('p', { class: 'dica' }, `Máximo ${maxPorAtributo} por Atributo neste Nível`),
      h('div', { class: 'atributos-grade' }, ...LIVRO.ATRIBUTOS.map(atributoEl)))), abertoAtr),

    recolher('pericias', `Perícias (${pontosGastos}/${pontosTotal} pontos)`, travarAtiva(h('div', {},
      (emEdicaoLivre() || emEvolucao()) && classeAtual ? h('p', { class: 'dica' }, 'Perícias riscadas ficam fora da lista da sua Classe e não podem receber pontos.') : null,
      h('div', { class: 'pericias-grade' }, ...PERICIAS_ALFA.map(periciaEl)))), abertoPer),

    // Rolador logo abaixo das Perícias (só no Modo Automático)
    modoAuto() && calc ? recolher('rolador', 'Rolador de Perícias', painelRolagem(calc.pericias), false) : null,

    recolher('habilidades', `Habilidades de Classe (${d.habilidades.length})`, travarAtiva(h('div', {},
      blocoHabilidades,
      temTentativaErro && permiteExtra && mostrarEscolha || (temTentativaErro && permiteExtra && evolucaoEmFoco)
        ? h('div', {}, h('label', { for: 'fi-treino-extra' }, 'Tentativa e Erro: Perícia extra'), permiteExtra)
        : null)), abertoHab));
}

/* ---------- Seção: Combate ---------- */

// Bloco recolhível para o que se usa pouco; lembra se estava aberto ao redesenhar a Ficha.
const detalhesAbertos = {};
function recolher(chave, titulo, conteudo, abertoPadrao) {
  const aberto = chave in detalhesAbertos ? detalhesAbertos[chave] : abertoPadrao;
  return h('details', { class: 'recolher', open: aberto, ontoggle: (e) => { detalhesAbertos[chave] = e.target.open; } },
    h('summary', {}, titulo), conteudo);
}

function secaoCombate(d) {
  if (!calc) return h('div', { id: 'secao-combate', class: 'secao' }, h('p', { class: 'dica' }, 'Preencha Atributos e Classe para ver os valores de combate.'));


  // Condições: menu para escolher + "Adicionar"; as ativas aparecem abaixo, cada uma com "Remover".
  const ativas = fichaAtual.dados.jogo.condicoes;
  function adicionarCondicao() {
    const sel = document.getElementById('cond-escolha');
    const id = sel ? sel.value : '';
    if (!id || ativas.includes(id)) return;
    ativas.push(id);
    detalhesAbertos.condicoes = true; // a lista abre sozinha para mostrar a nova Condição
    agendarSalvarJogo();
    redesenhar();
  }
  function removerCondicao(id) {
    const i = ativas.indexOf(id);
    if (i >= 0) ativas.splice(i, 1);
    agendarSalvarJogo();
    redesenhar();
  }
  const disponiveis = LIVRO.CONDICOES.filter((c) => !ativas.includes(c.id));
  const condicoesEl = h('div', { class: 'condicoes' },
    h('div', { class: 'cond-adicionar' },
      h('select', { id: 'cond-escolha', 'aria-label': 'Condição' },
        h('option', { value: '' }, '— escolha a Condição —'),
        ...disponiveis.map((c) => h('option', { value: c.id }, c.nome))),
      h('button', { type: 'button', id: 'cond-adicionar', class: 'botao pequeno primario', onclick: adicionarCondicao }, 'Adicionar')),
    ativas.length
      ? h('ul', { class: 'cond-lista' }, ...ativas.map((id) => {
          const c = LIVRO.CONDICOES.find((x) => x.id === id);
          return h('li', { class: 'cond-item' },
            h('div', {}, h('strong', {}, c ? c.nome : id), c && c.texto ? h('span', { class: 'dica' }, c.texto) : null),
            h('button', { type: 'button', class: 'botao pequeno perigo', onclick: () => removerCondicao(id) }, 'Remover'));
        }))
      : h('p', { class: 'dica' }, 'Nenhuma Condição ativa.'));

  // Defesa, Iniciativa, Deslocamento e PV Temporário ficam no painel de resumo, no topo da Ficha.
  // Modo Automático: Iniciativa = 1d20 + Iniciativa da Ficha (o total vai para o Mestre colocar na ordem do Combate).
  const saidaIniciativa = h('div', { id: 'resultado-iniciativa', class: 'resultado-rolagem', hidden: true });
  const rolarIniciativa = modoAuto()
    ? h('div', { id: 'painel-iniciativa', class: 'painel-iniciativa' },
      h('button', { type: 'button', id: 'btn-rolar-iniciativa', class: 'botao primario', onclick: () => rolar('Iniciativa', calc.iniciativa, saidaIniciativa) }, 'Rolar Iniciativa'),
      saidaIniciativa)
    : null;

  return h('div', { id: 'secao-combate', class: 'secao' },
    rolarIniciativa,
    h('h3', {}, 'Ataques'),
    painelAtaques(d),

    cartaoOrigem(d),

    recolher('condicoes', `Condições (${ativas.length})`, condicoesEl, false));
}

/* ---------- Receitas conhecidas (capítulo 3, "Fabricação e Receitas") ---------- */

function secaoReceitas(d) {
  const sabidas = d.receitas;
  const alternar = (id, marcado) => {
    const i = sabidas.indexOf(id);
    if (marcado && i < 0) sabidas.push(id);
    if (!marcado && i >= 0) sabidas.splice(i, 1);
    agendarSalvarFicha();
    redesenhar();
  };
  return h('div', { id: 'secao-receitas', class: 'secao' },
    recolher('receitas', `Receitas conhecidas (${sabidas.length}/${ARSENAL.RECEITAS.length})`,
      h('div', { class: 'receitas' },
        h('p', { class: 'dica' }, 'Marque as Receitas que a personagem conhece. A fabricação é narrada na mesa.'),
        ...ARSENAL.RECEITAS.map((r) => h('div', { class: 'receita' },
          h('label', { class: 'cond-label' + (sabidas.includes(r.id) ? ' ativa' : '') },
            h('input', { type: 'checkbox', checked: sabidas.includes(r.id), onchange: (e) => alternar(r.id, e.target.checked) }),
            ' ', h('strong', {}, r.nome), h('span', { class: 'etiqueta' }, r.categoria)),
          h('p', { class: 'dica' }, `${r.ingredientes} · ${r.teste} · ${r.tempo}. ${r.resultado} ${r.requisito}.`)))),
      false));
}

/* ---------- Equipamento de Classe (Itens Característicos) ---------- */

// Lista simples dos Itens Característicos da Classe (capítulo 1 e "Inventário", capítulo 3): não ocupam Espaços e não se descartam.
// Hatchet e Colete Kendo existem de verdade no Inventário (item `deClasse`): o Hatchet aparece nos ataques Corpo a Corpo;
// o Colete Kendo entra na Defesa quando equipado. Os demais são só texto (a Gazua tem um Teste de AGI no modo Automático).
function painelEquipamentoClasse(d) {
  const classe = REGRAS.classePorId(d.classe);
  const lista = classe ? LIVRO.EQUIPAMENTO_CLASSE[d.classe] : null;
  if (!lista || !lista.length) return null;
  const linhas = lista.map((e) => {
    const idx = e.ref ? d.itens.findIndex((i) => i.deClasse && i.ref === e.ref) : -1;
    const extra = [];
    if (e.teste && modoAuto()) {
      const saida = h('div', { class: 'resultado-rolagem', hidden: true });
      const mod = d.atributos[e.teste] + (d.jogo.morte && d.jogo.morte.nivel1 ? -2 : 0);
      extra.push(h('button', { type: 'button', class: 'botao pequeno', onclick: () => rolar(`${e.nome} (Teste de ${e.teste})`, mod, saida) }, `Testar ${e.teste}`), saida);
    }
    if (idx >= 0) extra.push(recolher('eqc-' + e.id, 'Detalhes, Peças e Equipar', linhaItemArsenal(d.itens[idx], idx, null, true), false));
    return h('li', {},
      h('div', { class: 'eqc-topo' }, h('strong', {}, e.nome), h('span', { class: 'etiqueta' }, 'sem Espaço')),
      h('p', { class: 'dica' }, e.texto),
      ...extra);
  });
  return h('div', { id: 'equipamento-classe' },
    h('h3', {}, 'Equipamento de Classe'),
    h('p', { class: 'dica' }, `Itens Característicos do ${classe.nome}: não ocupam Espaços do Inventário e não podem ser descartados.`),
    h('ul', { class: 'equip-classe' }, ...linhas));
}

/* ---------- Seção: Inventário ---------- */

function secaoInventario(d) {
  const usado = calc ? calc.inventarioUsado : 0;
  const maximo = calc ? calc.inventarioMax : 4;

  // Equipamento inicial: dá para trocar de ideia enquanto é rascunho; depois da aprovação o menu some.
  const mostraEq = fichaAtual.estado === 'rascunho' && !emEvolucao() && REGRAS.classePorId(d.classe);
  const classe = REGRAS.classePorId(d.classe);

  function aplicarEquipamento(opcao) {
    if (!REGRAS.aplicarEquipamentoInicial(fichaAtual.dados, opcao)) return;
    invSelecionado = null; invBalao = null;
    limparAtaques();
    agendarSalvarFicha();
    redesenhar();
  }

  return h('div', { id: 'secao-inventario', class: 'secao' },
    painelEquipamentoClasse(d),
    h('h3', {}, `Inventário (${usado}/${maximo} Espaços usados)`),

    mostraEq && classe
      ? h('div', { class: 'equipamento-inicial' },
          h('p', { class: 'dica' }, d.equipamentoInicial ? 'Equipamento inicial (pode trocar enquanto for rascunho):' : 'Escolha o equipamento inicial:'),
          ...['A', 'B', 'C'].map((op) => {
            const eq = classe.equipamento && classe.equipamento[op];
            if (!eq) return null;
            const descricao = eq.itens.map((i) => i.nome).join(', ') + (eq.moedas ? ` + ${eq.moedas} Moedas` : '');
            return h('button', { type: 'button', class: 'botao pequeno' + (d.equipamentoInicial === op ? ' primario' : ''), 'aria-pressed': String(d.equipamentoInicial === op),
              onclick: () => aplicarEquipamento(op) }, `Opção ${op}: ${descricao}`);
          }).filter(Boolean))
      : null,

    avisoDoArsenal(),
    painelEspacos(d),

    typeof botaoTroca === 'function' ? botaoTroca() : null,
    botaoBau(),

    painelItensDoMestre(),

    h('label', { for: 'fi-anotacoes' }, 'Anotações'),
    h('textarea', { id: 'fi-anotacoes', rows: '4', maxlength: '3000',
      oninput: (e) => { fichaAtual.dados.anotacoes = e.target.value; agendarSalvarFicha(); } }, d.anotacoes));
}

/* ---------- Salvamento ---------- */

// Redesenha o editor mantendo a posição da rolagem (usado quando uma escolha muda valores de outras seções).
function redesenhar() {
  const y = window.scrollY;
  renderizarEditor();
  window.scrollTo(0, y);
}


// Salva dados completos (rascunho) ou só jogo (ativa).
async function salvarFichaAgora() {
  if (!fichaAtual || (!estado.mesaId && !fichasOffline)) return;
  const dd = fichaAtual.dados;
  const corpo = fichaAtual.estado === 'ativa'
    ? { jogo: dd.jogo, itens: dd.itens, municoes: dd.municoes, kendo: dd.kendo, moedas: dd.moedas, anotacoes: dd.anotacoes, receitas: dd.receitas, invBase: fichaAtual.invBase,
        ...(emEvolucao() ? { atributos: dd.atributos, pericias: dd.pericias, habilidades: dd.habilidades, treinoExtra: dd.treinoExtra } : {}) }
    : fichaAtual.dados;
  try {
    const id = fichaAtual.id;
    const r = await apiFichas('/fichas/' + encodeURIComponent(id), 'PUT', corpo);
    if (fichaAtual && fichaAtual.id === id && r) {
      if (r.invBase) fichaAtual.invBase = r.invBase;
      // O Baú ou uma Troca mexeu no Inventário enquanto isto era salvo: vale o que está no servidor.
      if (r.desatualizada && r.dados && typeof bauAplicarFicha === 'function') bauAplicarFicha(r.dados);
    }
  } catch (e) {
    // Silencioso: o campo já mostra o valor; um erro de rede não deve interromper a digitação.
    console.error('Erro ao salvar ficha:', e.message);
  }
}

function agendarSalvarFicha() {
  calc = REGRAS.calcular(fichaAtual.dados);
  atualizarBarraSuperior();
  atualizarAvisos();
  clearTimeout(timerSalvarJogo);
  timerSalvarJogo = setTimeout(salvarFichaAgora, 800);
}

function agendarSalvarJogo() {
  clearTimeout(timerSalvarJogo);
  timerSalvarJogo = setTimeout(salvarFichaAgora, 600);
}

/* ---------- Editor de Ficha ---------- */

// Em Ficha Ativa, Identificação e Atributos não mudam (só os valores de jogo e o inventário).
function travar(el) {
  if (fichaAtual.estado === 'ativa' || emEvolucao()) el.setAttribute('inert', '');
  return el;
}
function travarAtiva(el) {
  if (fichaAtual.estado === 'ativa' && !emEvolucao()) el.setAttribute('inert', '');
  return el;
}
// Na evolução, Combate e Inventário só são consultados: o jogo continua na Ficha Ativa de origem.
function travarEvolucao(el) {
  if (emEvolucao()) el.setAttribute('inert', '');
  return el;
}

// O Mestre liberou Nível ou itens com a Ficha aberta: atualiza o botão "Subir de Nível" e o seletor de itens.
let marcaLiberacao = '';
function aoMesaMudouComFicha() {
  const m = estado.mesaAtual;
  if (!m) return;
  const marca = JSON.stringify([m.nivelLiberado, m.itensLiberados]);
  if (marca === marcaLiberacao) return;
  const primeira = marcaLiberacao === '';
  const ativo = document.activeElement;
  if (!primeira && fichaAtual && ativo && /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName)) return; // tenta de novo no próximo aviso
  marcaLiberacao = marca;
  if (!primeira && fichaAtual) redesenhar();
}

// Enquanto a Ficha está aberta, a Mesa não redesenha por cima dela.
function emFicha() { return fichaAtual !== null || naListaDeFichas; }
let naListaDeFichas = false;


// Valida a Ficha aberta (rascunho): erros, pendências. Evolução e Ficha Offline não exigem o equipamento inicial.
function validarAtual() {
  const v = REGRAS.validar(fichaAtual.dados, {
    limiteNivel: fichasOffline ? REGRAS.LIMITES.nivelMax : estado.mesaAtual && estado.mesaAtual.limiteNivel,
    semEquipamentoInicial: fichasOffline || emEvolucao(),
  });
  if (emEvolucao()) v.erros.push(...REGRAS.validarEvolucao(fichaAtual.dados, fichaAtual.base));
  return v;
}

function elementosDeAviso(v) {
  const lista = [];
  if (v.erros.length) lista.push(h('div', { class: 'mensagem erro' }, h('strong', {}, 'Problemas a corrigir: '), v.erros.join(' | ')));
  if (v.pendencias.length) lista.push(h('div', { class: 'mensagem aviso' }, h('strong', {}, 'Falta completar: '), v.pendencias.join(' | ')));
  return lista;
}

// Atualiza os avisos e o botão "Enviar para aprovação" a cada edição (sem redesenhar a Ficha).
// Só o rascunho (e a Ficha Offline) mostra avisos; depois do envio ou da aprovação eles somem.
function atualizarAvisos() {
  const alvo = $('avisos-ficha');
  if (!alvo || !fichaAtual) return;
  if (!emEdicaoLivre() && !emEvolucao()) { alvo.replaceChildren(); return; }
  const v = validarAtual();
  alvo.replaceChildren(...elementosDeAviso(v));
  const botao = $('btn-enviar') || $('btn-salvar-evolucao');
  if (botao) {
    const pronto = v.erros.length === 0 && v.pendencias.length === 0;
    botao.disabled = !pronto;
    botao.classList.toggle('primario', pronto);
  }
}

function renderizarEditor() {
  const raiz = $('conteudo-mesa');
  if (!fichaAtual || !raiz) return;

  const d = fichaAtual.dados;
  calc = REGRAS.calcular(d);

  const v = emEdicaoLivre() || emEvolucao() ? validarAtual() : { erros: [], pendencias: [] };
  const podeEnviar = fichaAtual.estado === 'rascunho' && v.erros.length === 0 && v.pendencias.length === 0;
  const prontoSubida = v.erros.length === 0 && v.pendencias.length === 0;

  const botoesEstado = [];
  if (fichaAtual.estado === 'rascunho') {
    botoesEstado.push(h('button', { type: 'button', id: 'btn-enviar', class: 'botao pequeno' + (podeEnviar ? ' primario' : ''), disabled: !podeEnviar, onclick: enviarParaAprovacao }, 'Enviar para aprovação'));
  }
  if (fichaAtual.estado === 'pendente') {
    botoesEstado.push(botaoFicha('Retirar pedido', '', retirarPedido));
  }
  if (fichaAtual.estado === 'ativa') {
    const teto = Math.min(estado.mesaAtual ? estado.mesaAtual.limiteNivel : 1, REGRAS.LIMITES.nivelMax);
    const liberado = estado.mesaAtual && estado.mesaAtual.nivelLiberado != null ? estado.mesaAtual.nivelLiberado : 1;
    if (emEvolucao()) {
      // Subindo de Nível: só concluir ou desistir.
      botoesEstado.push(h('button', { type: 'button', id: 'btn-salvar-evolucao', class: 'botao pequeno' + (prontoSubida ? ' primario' : ''), disabled: !prontoSubida, onclick: concluirSubida }, 'Salvar Alterações'),
        h('button', { type: 'button', id: 'btn-cancelar-evolucao', class: 'botao pequeno', onclick: cancelarSubida }, 'Cancelar subida'));
    } else {
      if (d.jogo.morte) {
        // Quem morreu não sobe de Nível: recupera o que tinha antes (Ficha Auto reverte sozinha no Descanso Completo).
        if (!modoAuto() && !d.jogo.morte.definitiva) botoesEstado.push(h('button', { type: 'button', id: 'btn-reverter-morte-topo', class: 'botao pequeno primario', onclick: () => reverterMorteFicha('manual') }, 'Reverter Morte'));
      } else if (d.nivel < teto && d.nivel < liberado) botoesEstado.push(h('button', { type: 'button', id: 'btn-subir-nivel', class: 'botao pequeno primario', onclick: evoluirFicha }, `Subir para o Nível ${d.nivel + 1}`));
      botoesEstado.push(botaoFicha('Desativar', 'perigo', desativarFicha));
    }
  }
  if (fichaAtual.estado !== 'pendente' && !emEvolucao()) botoesEstado.push(botaoFicha('Duplicar', '', duplicarFicha));
  botoesEstado.push(botaoFicha('Exportar arquivo', '', exportarFicha));
  if (fichaAtual.estado === 'ativa') botoesEstado.push(botaoFicha('Exportar PDF', '', exportarPDF));
  if (fichaAtual.estado !== 'ativa') {
    botoesEstado.push(botaoFicha('Excluir', 'perigo', excluirFicha));
  }

  const estadoLabel = { rascunho: 'Rascunho', pendente: 'Aguardando aprovação', ativa: 'Ficha Ativa', offline: 'Ficha Offline' };
  const origemIdentidade = REGRAS.origemPorId(d.origem);
  const classeIdentidade = REGRAS.classePorId(d.classe);
  const bloqueado = fichaAtual.estado === 'pendente';

  const interruptorModo = h('div', { class: 'modo-ficha', role: 'group', 'aria-label': 'Modo da Ficha' },
    h('button', { type: 'button', id: 'modo-manual', class: 'botao pequeno' + (!modoAuto() ? ' ativo' : ''), 'aria-pressed': String(!modoAuto()),
      title: 'Manual: você rola os dados na mesa; a Ficha só mostra os valores.', onclick: () => definirModoRolagem('manual') }, 'Manual'),
    h('button', { type: 'button', id: 'modo-auto', class: 'botao pequeno' + (modoAuto() ? ' ativo' : ''), 'aria-pressed': String(modoAuto()),
      title: 'Auto: a Ficha rola os dados e mostra o resultado.', onclick: () => definirModoRolagem('automatico') }, 'Auto'));

  const subiu = fichaAtual.estado === 'ativa' && !d.jogo.morte && !emEvolucao() && estado.mesaAtual && d.nivel < Math.min(estado.mesaAtual.limiteNivel, REGRAS.LIMITES.nivelMax)
    && !(d.nivel < (estado.mesaAtual.nivelLiberado != null ? estado.mesaAtual.nivelLiberado : 1));

  raiz.replaceChildren(
    // Barra superior (PV/SA/BI).
    criarBarraSuperior(),
    criarBarraBI(), // v0.19: faixa de Bio-Infecção logo abaixo (perseguidor-ui.js)

    h('div', { class: 'editor-ficha' + (bloqueado ? ' bloqueado' : '') },
      h('div', { class: 'editor-topo' },
        h('button', { type: 'button', class: 'botao pequeno', onclick: voltarParaListaFichas }, '← Fichas'),
        h('span', { class: 'etiqueta' }, estadoLabel[fichaAtual.estado] || fichaAtual.estado),
        interruptorModo),

      h('div', { class: 'ficha-identidade' },
        h('div', { class: 'ficha-identidade-linha' },
          h('span', { class: 'ficha-identidade-marca' }, 'AMEAÇA BIOLÓGICA'),
          h('span', { class: 'ficha-identidade-edicao' }, 'ARQUIVO DO JOGADOR · V1.0')),
        h('div', { class: 'ficha-identidade-corpo' },
          h('div', {},
            h('p', { class: 'ficha-identidade-capitulo' }, 'REGISTRO DE PERSONAGEM'),
            h('h1', { class: 'ficha-identidade-nome' }, d.nome || 'Personagem sem nome'),
            h('p', { class: 'ficha-identidade-meta' },
              [classeIdentidade && classeIdentidade.nome, 'NÍVEL ' + d.nivel, origemIdentidade && origemIdentidade.nome].filter(Boolean).join(' · '))),
          h('span', { class: 'ficha-identidade-selo', 'aria-hidden': 'true' }, 'DADOS\nRESTRITOS')),
      ),
      h('div', { class: 'acoes-ficha' }, ...botoesEstado),
      // Aviso padrão de efeitos do Mestre e de Morte registrada (reanimacao-ui.js).
      avisoEfeitosDaFicha(d),
      // Avisos logo abaixo dos botões e acima do resumo (a barra superior fixa não os cobre).
      h('div', { id: 'avisos-ficha' }, ...elementosDeAviso(v)),
      subiu ? h('p', { class: 'dica' }, `Subir de Nível: aguardando o Mestre liberar o Nível ${d.nivel + 1} (Missões Completadas ou Marco Narrativo).`) : null,

      fichaAtual.evolucao && fichaAtual.estado !== 'ativa'
        ? h('p', { class: 'mensagem info' }, 'Evolução de uma Ficha Ativa: escolha o que o novo Nível concede e envie. Quando o Mestre aprovar, esta Ficha substitui a de Nível menor, mantendo itens, munição e anotações.')
        : null,
      fichasOffline ? h('p', { class: 'mensagem info' }, 'Ficha Offline: fica só neste aparelho, sem aprovação do Mestre. Tudo é editável.') : null,
      bloqueado ? h('p', { class: 'mensagem aviso' }, 'Esta ficha está aguardando aprovação do Mestre. Retire o pedido para editá-la.') : null,

      emEvolucao() ? cartaoEvolucao(d) : null,
      secaoReanimacao(d), // só aparece com 0 PV
      painelResumo(d),
      fichaAtual.estado === 'ativa' || fichaAtual.estado === 'offline' ? h('div', { class: 'secao secao-descanso' }, painelDescanso(d)) : null,
      cartaoMissoes(d),

      // Duas colunas no PC (Identificação + Atributos | Combate + Inventário); uma só no celular.
      h('div', { class: 'ficha-colunas' },
        h('div', { class: 'ficha-coluna' }, secaoIdentificacao(d), travarEvolucao(secaoReceitas(d)), secaoAtributos(d)),
        h('div', { class: 'ficha-coluna' }, travarEvolucao(secaoCombate(d)),
          modoAuto() ? h('div', { id: 'secao-avulsa', class: 'secao' }, recolher('avulsa', 'Rolagem de Dados Avulsa', painelDadosAvulsos(), false)) : null,
          travarEvolucao(secaoInventario(d)))),
      fimDaFichaMorte(d)), // Ficha Manual com Morte registrada: botão "Reverter Morte"

    // Barra inferior (atalhos de seção).
    criarBarraInferior());
  atualizarAtalhoAtivo();
}

// Painel no topo da Ficha: tudo o que se acompanha fora de combate.
function painelResumo(d) {
  if (!calc) return null;
  const pv = d.jogo.pv == null ? calc.pvMax : Math.min(d.jogo.pv, calc.pvMax);
  const sa = d.jogo.sa == null ? calc.saMax : Math.min(d.jogo.sa, calc.saMax);
  const fase = calc.faseBI;
  const cel = (rotulo, valor, id, idRotulo) => h('div', { class: 'resumo-cel' },
    h('span', { class: 'resumo-rot', id: idRotulo || null }, rotulo), h('strong', { class: 'resumo-valor', id: id || null }, valor));
  const mudarTemp = (delta) => {
    const j = fichaAtual.dados.jogo;
    j.pvTemp = Math.max(0, Math.min(999, j.pvTemp + delta));
    const e = $('res-pvtemp'); if (e) e.textContent = String(j.pvTemp);
    agendarSalvarJogo();
  };
  const treinadas = PERICIAS_ALFA.filter((p) => (calc.graus[p.id] || 0) > 0);
  return h('div', { id: 'resumo-ficha', class: 'secao resumo-ficha' },
    h('h3', {}, 'Resumo'),
    h('div', { class: 'resumo-grade' },
      cel('PV', `${pv}/${calc.pvMax}`, 'res-pv'),
      h('div', { class: 'resumo-cel' }, h('span', { class: 'resumo-rot' }, 'PV Temporário'),
        h('span', { class: 'stepper' },
          h('button', { type: 'button', class: 'botao pequeno', 'aria-label': 'Diminuir PV Temporário', onclick: () => mudarTemp(-1) }, '−'),
          h('strong', { class: 'resumo-valor', id: 'res-pvtemp' }, String(d.jogo.pvTemp)),
          h('button', { type: 'button', class: 'botao pequeno', 'aria-label': 'Aumentar PV Temporário', onclick: () => mudarTemp(1) }, '+'))),
      cel('SA', `${sa}/${calc.saMax}`, 'res-sa'),
      cel(fase.colapso ? 'BI · Colapso' : `BI · Fase ${fase.fase}`, `${d.jogo.bi}/${calc.biMax}`, 'res-bi', 'res-bi-rotulo'),
      cel('Defesa', String(calc.defesa) + (calc.rd ? ` · RD ${calc.rd}` : '')),
      cel('Iniciativa', String(calc.iniciativa)),
      cel('Deslocamento', calc.movimento + ' m')),
    h('h4', { class: 'resumo-subtitulo' }, 'Perícias Treinadas'),
    treinadas.length
      ? h('div', { class: 'resumo-pericias' }, ...treinadas.map((p) => h('span', { class: 'etiqueta', title: LIVRO.GRAUS[calc.graus[p.id]].nome },
          `${p.nome} ${calc.pericias[p.id] >= 0 ? '+' : ''}${calc.pericias[p.id]}` + (calc.graus[p.id] === 2 ? ' ★' : ''))))
      : h('p', { class: 'dica' }, 'Nenhuma Perícia Treinada.'));
}

/* ---------- Lista de Fichas ---------- */

async function carregarFichas() {
  try {
    const r = await apiFichas('/fichas');
    fichasDoJogador = r.fichas;
  } catch (e) {
    fichasDoJogador = [];
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

async function abrirEditorFicha(id) {
  try {
    const r = await apiFichas('/fichas/' + encodeURIComponent(id));
    fichaAtual = r.ficha;
    if (fichaAtual.dados) fichaAtual.invBase = JSON.stringify([fichaAtual.dados.itens, fichaAtual.dados.moedas, fichaAtual.dados.municoes]);
    secaoAtual = 'identificacao';
    for (const k of Object.keys(detalhesAbertos)) delete detalhesAbertos[k]; // cada Ficha começa com os blocos no padrão do estado dela
    invSelecionado = null; invBalao = null; invSeletorAberto = false; invMestre = null;
    renderizarEditor();
    window.scrollTo(0, 0);
    carregarItensDaMesa();
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

// Volta à lista já recarregada (a lista guardada pode estar velha: aprovação, evolução, exclusão...).
async function voltarParaListaFichas() {
  fichaAtual = null;
  calc = null;
  naListaDeFichas = true;
  await carregarFichas();
  renderizarListaFichas();
}

async function criarNovaFicha() {
  try {
    const r = await apiFichas('/fichas', 'POST');
    await carregarFichas();
    await abrirEditorFicha(r.id);
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

async function enviarParaAprovacao() {
  try {
    // Salva já o que ainda esperava o salvamento automático; senão a última edição se perderia.
    clearTimeout(timerSalvarJogo);
    await apiFichas('/fichas/' + encodeURIComponent(fichaAtual.id), 'PUT', fichaAtual.dados);
    await apiFichas('/fichas/' + encodeURIComponent(fichaAtual.id) + '/solicitar', 'POST');
    fichaAtual.estado = 'pendente';
    renderizarEditor();
    await carregarFichas();
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

async function retirarPedido() {
  try {
    await apiFichas('/fichas/' + encodeURIComponent(fichaAtual.id) + '/retirar', 'POST');
    fichaAtual.estado = 'rascunho';
    renderizarEditor();
    await carregarFichas();
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

async function desativarFicha() {
  if (!confirm('Desativar esta ficha? Ela volta para rascunho e os valores de jogo são mantidos.')) return;
  try {
    await apiFichas('/fichas/' + encodeURIComponent(fichaAtual.id) + '/desativar', 'POST');
    fichaAtual.estado = 'rascunho';
    renderizarEditor();
    await carregarFichas();
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

async function excluirFicha() {
  if (!confirm('Excluir este rascunho? Esta ação não pode ser desfeita.')) return;
  try {
    await apiFichas('/fichas/' + encodeURIComponent(fichaAtual.id), 'DELETE');
    await voltarParaListaFichas();
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

// Grava agora o que ainda esperava o salvamento automático (antes de copiar, evoluir ou exportar).
async function gravarPendencias() {
  clearTimeout(timerSalvarJogo);
  if (fichaAtual && fichaAtual.estado !== 'pendente') await salvarFichaAgora();
}

async function duplicarFicha() {
  try {
    await gravarPendencias();
    const r = await apiFichas('/fichas/' + encodeURIComponent(fichaAtual.id) + '/duplicar', 'POST', {});
    await carregarFichas();
    await abrirEditorFicha(r.id);
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

// Subir de Nível: a própria Ficha libera só os campos que o Nível concede (sem rascunho e sem aprovação do Mestre).
async function evoluirFicha() {
  try {
    await gravarPendencias();
    const id = fichaAtual.id;
    await apiFichas('/fichas/' + encodeURIComponent(id) + '/evoluir', 'POST', {});
    await abrirEditorFicha(id);
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

// "Salvar Alterações": o servidor confere as regras do Nível; PV e SA voltam ao máximo e os campos voltam a ficar fixos.
async function concluirSubida() {
  try {
    await gravarPendencias();
    const id = fichaAtual.id;
    await apiFichas('/fichas/' + encodeURIComponent(id) + '/concluir-evolucao', 'POST', {});
    await abrirEditorFicha(id);
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
    window.scrollTo(0, 0);
  }
}

async function cancelarSubida() {
  try {
    clearTimeout(timerSalvarJogo);
    const id = fichaAtual.id;
    await apiFichas('/fichas/' + encodeURIComponent(id) + '/cancelar-evolucao', 'POST', {});
    await abrirEditorFicha(id);
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
}

// Exporta a Ficha como arquivo .json (backup, ou levar para outra Mesa / o modo Offline).
async function exportarFicha() {
  await gravarPendencias();
  const arquivo = { ab: 'ficha-ameaca-biologica', versao: 1, exportadaEm: new Date().toISOString(), dados: fichaAtual.dados };
  const nome = (fichaAtual.dados.nome || 'personagem').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'personagem';
  const url = URL.createObjectURL(new Blob([JSON.stringify(arquivo, null, 2)], { type: 'application/json' }));
  const a = h('a', { href: url, download: `ficha-${nome}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Importa uma Ficha de arquivo: entra como rascunho (ou Ficha Offline) e passa pelas mesmas regras de sempre.
async function importarFicha(arquivo) {
  try {
    if (arquivo.size > 100000) throw new Error('Arquivo grande demais para ser uma Ficha.');
    const json = JSON.parse(await arquivo.text());
    const dados = json && json.ab === 'ficha-ameaca-biologica' ? json.dados : null;
    if (!dados || typeof dados !== 'object') throw new Error('Este arquivo não é uma Ficha exportada pelo Laboratório.');
    const r = await apiFichas('/fichas', 'POST', { dados });
    await carregarFichas();
    await abrirEditorFicha(r.id);
  } catch (e) {
    mensagem($('aviso-mesa'), e instanceof SyntaxError ? 'Este arquivo não é uma Ficha exportada pelo Laboratório.' : e.message, 'erro');
  }
}

function renderizarListaFichas() {
  const raiz = $('conteudo-mesa');
  if (!raiz) return;

  const mesa = estado.mesaAtual;
  const limNivel = fichasOffline ? REGRAS.LIMITES.nivelMax : mesa ? mesa.limiteNivel : 1;
  const rascunhos = fichasDoJogador.filter((f) => f.estado === 'rascunho' || f.estado === 'offline').length;
  const podeNova = fichasOffline ? rascunhos < LIMITE_FICHAS_OFFLINE : rascunhos < 5;

  raiz.replaceChildren(
    h('div', { class: 'lista-fichas' },
      h('div', { class: 'linha' },
        h('h2', {}, fichasOffline ? 'Fichas Offline' : 'Fichas de Personagem'),
        h('button', { type: 'button', class: 'botao pequeno' + (podeNova ? ' primario' : ''), onclick: podeNova ? criarNovaFicha : null, disabled: !podeNova }, '+ Nova ficha')),
      h('p', { class: 'dica' }, fichasOffline
        ? `Fichas neste aparelho: ${rascunhos}/${LIMITE_FICHAS_OFFLINE} · sem Mesa e sem aprovação · Nível até ${limNivel}`
        : `Rascunhos: ${rascunhos}/5 · Fichas ativas: ${fichasDoJogador.filter((f) => f.estado === 'ativa').length}/3 · Nível máximo: ${limNivel}`),
      h('input', { id: 'arquivo-ficha', type: 'file', accept: '.json,application/json', hidden: true,
        onchange: (e) => { const a = e.target.files[0]; e.target.value = ''; if (a) importarFicha(a); } }),
      h('button', { type: 'button', class: 'botao pequeno', onclick: () => $('arquivo-ficha').click() }, 'Importar ficha de arquivo'),

      fichasDoJogador.length === 0
        ? h('p', { class: 'dica' }, 'Você ainda não tem fichas. Crie uma nova acima.')
        : h('ul', { class: 'lista' }, fichasDoJogador.map((f) => {
            const estadoLabel = { rascunho: 'Rascunho', pendente: 'Aguardando aprovação', ativa: 'Ativa', offline: 'Offline' };
            return h('li', {},
              h('button', { type: 'button', class: 'botao mesa-item', onclick: () => abrirEditorFicha(f.id) },
                h('span', { class: 'mesa-nome' }, f.personagem || '(sem nome)'),
                h('span', { class: 'mesa-info' }, (estadoLabel[f.estado] || f.estado) + (f.dados ? ` · Nível ${f.dados.nivel}` : '') + (f.evolucao ? ' · evolução' : ''))));
          })),

      h('button', { type: 'button', class: 'botao pequeno', onclick: voltarParaMesa }, fichasOffline ? '← Voltar ao Laboratório' : '← Voltar para a Mesa')));
}

// Sai das Fichas (usada ao voltar ao Laboratório): zera o que ficou aberto.
function sairDeFichas() {
  fichaAtual = null;
  calc = null;
  naListaDeFichas = false;
  fichasOffline = false;
}

function voltarParaMesa() {
  if (fichasOffline) {
    sairDeFichas();
    voltarAoLaboratorio();
    return;
  }
  fichaAtual = null;
  calc = null;
  naListaDeFichas = false;
  // Recarrega a visão da Mesa (que inclui mesas.js).
  if (typeof carregarMesaAtual === 'function') carregarMesaAtual();
}

/* ---------- Visão do Jogador (injeta na Mesa) ---------- */

// Substituição do cartão "Em breve" em mesas.js.
// Chamada por `visaoDoJogador` em mesas.js quando o estado for 'aprovado'.
function cartaoFichas(mesa) {
  return h('div', { class: 'cartao' },
    h('h2', {}, 'Fichas de Personagem'),
    h('p', { class: 'dica' }, `Até 5 rascunhos e 3 fichas ativas. Nível máximo: ${mesa.limiteNivel}.`),
    h('button', { type: 'button', class: 'botao primario', onclick: abrirListaFichasDaMesa }, 'Ver Fichas'));
}

async function abrirListaFichasDaMesa() {
  naListaDeFichas = true;
  await carregarFichas();
  renderizarListaFichas();
}

/* ---------- Painel do Mestre: solicitações ---------- */

async function carregarSolicitacoesFichas() {
  try {
    const r = await apiFichas('/solicitacoes-fichas');
    return r.solicitacoes;
  } catch {
    return [];
  }
}

async function decidirFicha(fichaId, acao) {
  try {
    await apiFichas('/solicitacoes-fichas/' + encodeURIComponent(fichaId) + '/' + acao, 'POST');
  } catch (e) {
    mensagem($('aviso-mesa'), e.message, 'erro');
  }
  if (typeof carregarMesaAtual === 'function') carregarMesaAtual();
}

// Cartão de fichas para o Painel do Mestre: solicitações pendentes.
async function cartaoFichasMestre() {
  const solic = await carregarSolicitacoesFichas();
  if (solic.length === 0) {
    return h('div', { class: 'cartao' },
      h('h2', {}, 'Fichas de Personagem'),
      h('p', { class: 'dica' }, 'Nenhuma solicitação de aprovação pendente.'));
  }
  return h('div', { class: 'cartao' },
    h('h2', {}, `Fichas aguardando aprovação (${solic.length})`),
    h('ul', { class: 'lista' }, solic.map((s) =>
      h('li', { class: 'linha-jogador' },
        h('div', {},
          h('span', { class: 'nome' }, s.personagem || '(sem nome)'),
          h('span', { class: 'mesa-info' }, ' — ' + s.usuario + (s.evolucao ? ' (evolução de Nível)' : '')),
          s.resumo ? h('div', { class: 'dica resumo-pedido' }, `Nível ${s.resumo.nivel} · ${s.resumo.classe || 'sem Classe'} · ${s.resumo.origem || 'sem Origem'}`) : null),
        h('span', { class: 'acoes' },
          botaoFicha('Aprovar', 'primario', () => decidirFicha(s.id, 'aprovar')),
          botaoFicha('Recusar', '', () => decidirFicha(s.id, 'recusar')))))));
}

/* ---------- Evento SSE de ficha ---------- */

// Chamado por app.js quando chega um evento 'ficha' do servidor.
function aoEventoDeFicha(dados) {
  if (dados.mesaId !== estado.mesaId) return;
  // Ficha aberta: se o Mestre aprovou ou recusou, o editor acompanha o novo estado.
  if (fichaAtual) {
    const id = fichaAtual.id;
    apiFichas('/fichas/' + encodeURIComponent(id)).then((r) => {
      if (!fichaAtual || fichaAtual.id !== id) return;
      if (r.ficha.estado === fichaAtual.estado) { sincronizarComServidor(r.ficha); return; } // efeitos do Mestre, Morte revertida
      fichaAtual = r.ficha;
      if (fichaAtual.dados) fichaAtual.invBase = JSON.stringify([fichaAtual.dados.itens, fichaAtual.dados.moedas, fichaAtual.dados.municoes]);
      for (const k of Object.keys(detalhesAbertos)) delete detalhesAbertos[k]; // aprovada: blocos recolhidos
      redesenhar();
    }).catch(() => {});
  }
  // Se o jogador está na lista de fichas, atualiza.
  if (!fichaAtual) {
    carregarFichas().then(() => {
      if (!fichaAtual && naListaDeFichas) renderizarListaFichas();
    });
  }
  // Recarrega a Mesa (para atualizar solicitações no Painel do Mestre).
  if (typeof carregarMesaAtual === 'function') carregarMesaAtual();
}

/* ---------- Exportar para mesas.js e app.js ---------- */

// Substituição do cartão "Em breve" em mesas.js:
// visaoDoJogador usa cartaoFichas(m) em vez do placeholder.
// painelDoMestre usa cartaoFichasMestre() em vez do placeholder.
// Ambas funções estão disponíveis como globais aqui.
