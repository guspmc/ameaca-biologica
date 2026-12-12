'use strict';
/*
 * Mini-ficha da Criatura no Combate do Painel do Mestre (v0.18).
 * Mostra tudo o que o Arquivo do Mestre traz na ficha (sem a descrição): Ameaça, Tamanho, Função, Movimento, Defesa,
 * Atributos, Iniciativa e Resistências, Ataques e Traços, mais − PV +. No modo Automático, cada valor vira um botão de rolagem.
 * Nada daqui é salvo no servidor: resultados e modificadores ficam só na tela (em memória).
 * Nomes globais deste arquivo começam com `cr`. Carregado depois de painel-mestre-conteudo.js (o catálogo vem de BESTIARIO_AB).
 */

const crResultados = new Map(); // `${idParticipante}:${chave}` -> texto da última rolagem
const crModificadores = new Map(); // idParticipante -> { modo: 'normal'|'vantagem'|'desvantagem', mod: número }
const crDados = /(\d+d\d+(?:\s*[+\-−]\s*\d+)?)/g;

const crSinal = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);

function crFicha(p) {
  const catalogo = window.BESTIARIO_AB || [];
  let base = catalogo.find((c) => c.id === p.criaturaId) || null;
  // Perseguidor na Forma de Combate usa a ficha da forma correspondente.
  if (base && p.perseguidor && p.fase === 'combate' && base.formaCombateId) base = catalogo.find((c) => c.id === base.formaCombateId) || base;
  return base;
}

// "Mordida. +2 • 1d6+2 • Corpo a Corpo. Em Dano: +2 BI." -> { nome, bonus, dano, resto }
function crAnalisarAtaque(texto) {
  const m = /^(.+?)\.\s+(.*)$/.exec(String(texto));
  const nome = m ? m[1] : String(texto);
  let resto = m ? m[2] : '';
  let bonus = null;
  let dano = null;
  const num = /^([+\-−]\d+)\s*(?:•\s*(\d+d\d+(?:[+\-]\d+)?)\s*)?•\s*/.exec(resto); // "+4 • 1d6+2 • ..." ou só "+4 • ..."
  if (num) {
    bonus = Number(num[1].replace('−', '-'));
    dano = num[2] || null;
    resto = resto.slice(num[0].length);
  }
  return { nome, bonus, dano, resto };
}

// "V-ACT: texto" / "Passos Pesados. texto" / "Aquático." -> { nome, texto }
function crAnalisarTraco(texto) {
  const sigla = /^((?:[A-Z]\.){3,})\s*(.*)$/.exec(String(texto)); // "S.T.A.R.S. Quando..."
  if (sigla) return { nome: sigla[1], texto: sigla[2] };
  const m = /^([^.:]{2,48}?)[.:]\s*(.*)$/.exec(String(texto));
  return m ? { nome: m[1], texto: m[2] } : { nome: '', texto: String(texto) };
}

const crExpressoes = (texto) => [...new Set([...String(texto).matchAll(crDados)].map((x) => x[1].replace(/\s+/g, '').replace('−', '-')))];

function crRolarD20(p, bonus) {
  const cfg = crModificadores.get(p.id) || { modo: 'normal', mod: 0 };
  const qtd = cfg.modo === 'normal' ? 1 : 2;
  const dados = Array.from({ length: qtd }, () => 1 + Math.floor(Math.random() * 20));
  const dado = cfg.modo === 'desvantagem' ? Math.min(...dados) : Math.max(...dados);
  const total = dado + bonus + (Number(cfg.mod) || 0);
  const quais = qtd > 1 ? `${cfg.modo === 'vantagem' ? 'Vantagem' : 'Desvantagem'} d20(${dados.join(', ')}) → ${dado}` : `d20(${dado})`;
  const extra = Number(cfg.mod) ? ` ${crSinal(Number(cfg.mod))} mod.` : '';
  return { dado, total, texto: `${quais} ${crSinal(bonus)}${extra} = ${total}` };
}

function crTextoDados(r) {
  const dados = r.partes.filter((x) => x.dados.length).map((x) => `${x.termo}(${x.dados.join('+')})`);
  const fixo = r.partes.filter((x) => !x.dados.length).reduce((s, x) => s + x.soma, 0);
  return dados.join(' + ') + (fixo ? ` ${crSinal(fixo)}` : '') + ` = ${r.total}`;
}

// Cria um botão que rola e escreve no elemento `saida` (e na memória, para sobreviver ao redesenho do Painel).
function crBotao(rotulo, titulo, chave, saida, acao, classe = 'botao pequeno') {
  return h('button', { type: 'button', class: classe, title: titulo, onclick: () => {
    const texto = acao();
    crResultados.set(chave, texto);
    saida.hidden = false;
    saida.textContent = texto;
  } }, rotulo);
}

function crSaida(chave) {
  const t = crResultados.get(chave);
  return h('div', { class: 'resultado-rolagem cr-saida', 'data-chave': chave, hidden: !t }, t || '');
}

/* ---------- − PV + ---------- */

function crAplicarPv(p, valor) {
  if (!Number.isInteger(valor) || valor < 0 || valor > p.pvMaximo) { desenharCombateMestre(); return; }
  if (p.perseguidor && p.fase === 'perseguicao' && p.aguardandoRetorno) return;
  const antes = p.pvAtual;
  p.pvAtual = valor;
  if (p.perseguidor && p.fase === 'perseguicao' && antes > 0 && valor === 0) {
    p.rodadasAtordoado = Math.floor(Math.random() * 4) + 1;
    p.aguardandoRetorno = true;
    p.rodadaInicioAtordoado = combateMestre.rodada;
  }
  salvarCombateMestre();
}

function crControlePv(p) {
  const persegue = p.perseguidor && p.fase === 'perseguicao';
  const travado = persegue && p.aguardandoRetorno;
  const campo = h('input', { type: 'number', min: '0', max: String(p.pvMaximo), value: p.pvAtual, disabled: travado, 'aria-label': 'PV atuais de ' + p.nome, class: 'cr-pv-campo',
    onchange: () => crAplicarPv(p, Number(campo.value)) });
  const botao = (rotulo, delta, nome) => h('button', { type: 'button', class: 'botao pequeno', disabled: travado, 'aria-label': nome + ' de ' + p.nome, onclick: () => crAplicarPv(p, Math.max(0, Math.min(p.pvMaximo, p.pvAtual + delta))) }, rotulo);
  const vulneravel = !persegue && p.pvAtual > 0 && p.pvAtual <= Math.floor(p.pvMaximo / 5);
  return h('div', { class: 'cr-pv' },
    h('strong', {}, persegue ? 'PV Perseguição' : 'PV'),
    botao('−', -1, 'Tirar 1 PV'), campo, botao('+', 1, 'Dar 1 PV'),
    h('span', { class: 'dica' }, `/ ${p.pvMaximo}`),
    p.pvAtual === 0 ? h('span', { class: 'cr-etiqueta cr-derrotada' }, persegue ? 'Atordoado' : 'Derrotada') : null,
    vulneravel ? h('span', { class: 'cr-etiqueta cr-vulneravel' }, 'Vulnerável') : null);
}

/* ---------- Mini-ficha ---------- */

function miniFichaCriatura(p) {
  const c = crFicha(p);
  if (!c) return null;
  const auto = typeof modoAuto === 'function' && modoAuto();
  const persegue = p.perseguidor && p.fase === 'perseguicao';
  const chave = (x) => p.id + ':' + x;
  const ficha = h('div', { class: 'criatura-ficha combate-ficha-detalhes' });

  // Resumo: Ameaça, Tamanho, Movimento, Defesa, Função e os limiares de Dano Massivo e Vulnerável.
  const ameaca = c.categoria + (c.pontos ? ` (${c.pontos})` : '');
  const massivo = Math.ceil(p.pvMaximo / 5);
  const chips = [
    ['Ameaça', ameaca], ['Tamanho', c.tamanho], ['Mov.', c.movimento], ['Defesa', String(p.defesa)],
    ...(persegue ? [] : [['Dano Massivo', `≥ ${massivo}`], ['Vulnerável', `≤ ${Math.floor(p.pvMaximo / 5)} PV`]]),
  ];
  ficha.append(h('div', { class: 'cr-resumo' },
    ...chips.map(([r, v]) => h('span', { class: 'cr-chip' }, h('small', {}, r), ' ', h('b', {}, v))),
    c.funcao ? h('span', { class: 'cr-funcao dica' }, 'Função: ' + c.funcao) : null));

  // Modificador de rolagem da Criatura (Vantagem, Desvantagem, bônus de situação como "Matilha +2").
  if (auto) {
    const cfg = crModificadores.get(p.id) || { modo: 'normal', mod: 0 };
    crModificadores.set(p.id, cfg);
    ficha.append(h('div', { class: 'cr-mods' },
      h('select', { 'aria-label': 'Vantagem ou Desvantagem de ' + p.nome, onchange: (e) => { cfg.modo = e.target.value; } },
        h('option', { value: 'normal', selected: cfg.modo === 'normal' }, 'Normal'),
        h('option', { value: 'vantagem', selected: cfg.modo === 'vantagem' }, 'Vantagem'),
        h('option', { value: 'desvantagem', selected: cfg.modo === 'desvantagem' }, 'Desvantagem')),
      h('input', { type: 'number', min: '-20', max: '20', step: '1', value: cfg.mod || 0, 'aria-label': 'Modificador extra nas rolagens de ' + p.nome, title: 'Modificador extra (ex.: +2 de Matilha)',
        onchange: (e) => { cfg.mod = Math.max(-20, Math.min(20, Math.trunc(Number(e.target.value)) || 0)); e.target.value = cfg.mod; } }),
      h('span', { class: 'dica' }, 'mod. extra nas rolagens')));
  }

  // Atributos e testes: 1d20 + valor (os valores da ficha já são totais).
  const valores = [
    ['FOR', c.atributos.for, 'Teste puro de FOR'], ['AGI', c.atributos.agi, 'Teste puro de AGI'],
    ['VIG', c.atributos.vig, 'Teste puro de VIG'], ['AST', c.atributos.ast, 'Teste puro de AST'],
    ['Iniciativa', c.iniciativa, 'Iniciativa'], ['Fortitude', c.resistencias.fortitude, 'Fortitude'],
    ['Reflexos', c.resistencias.reflexos, 'Reflexos'], ['Vontade', c.resistencias.vontade, 'Vontade'],
    ['Percepção', c.resistencias.percepcao, 'Percepção'],
  ];
  const saidaTestes = crSaida(chave('testes'));
  ficha.append(h('div', { class: 'cr-testes' },
    ...valores.map(([rotulo, v, nome]) => auto
      ? h('button', { type: 'button', class: 'cr-teste', title: `Rolar ${nome} de ${p.nome}: 1d20 ${crSinal(v)}`, onclick: () => {
        const r = crRolarD20(p, v);
        const texto = `${p.nome} · ${nome}: ${r.texto}`;
        crResultados.set(chave('testes'), texto); saidaTestes.hidden = false; saidaTestes.textContent = texto;
      } }, h('small', {}, rotulo), h('b', {}, crSinal(v)))
      : h('span', { class: 'cr-teste cr-teste-fixo' }, h('small', {}, rotulo), h('b', {}, crSinal(v))))));
  ficha.append(saidaTestes);

  // Ataques.
  ficha.append(h('h4', { class: 'cr-titulo' }, 'Ataques'));
  c.ataques.forEach((texto, i) => {
    const a = crAnalisarAtaque(texto);
    const saida = crSaida(chave('atq' + i));
    const k = chave('atq' + i);
    const linha = h('div', { class: 'cr-ataque' });
    const topo = h('div', { class: 'cr-ataque-topo' }, h('strong', {}, a.nome),
      a.bonus != null ? h('span', { class: 'cr-chip cr-bonus' }, crSinal(a.bonus)) : null,
      a.dano ? h('span', { class: 'cr-chip cr-dano' }, a.dano) : null);
    const botoes = [];
    if (auto && a.bonus != null) {
      botoes.push(crBotao('Atacar', `1d20 ${crSinal(a.bonus)} contra a Defesa do alvo`, k, saida, () => {
        const r = crRolarD20(p, a.bonus);
        const nota = r.dado === 20 ? ' · 20 natural: acerta e causa Crítico ×2' : r.dado === 1 ? ' · 1 natural: erra e a criatura fica Exposta até o fim do próximo turno dela' : '';
        return `${a.nome}: ${r.texto}${nota}`;
      }, 'botao pequeno primario'));
    }
    if (auto && a.dano) {
      botoes.push(crBotao('Dano', `Rolar ${a.dano}`, k, saida, () => {
        const r = REGRAS.rolarExpressao(a.dano);
        return `${a.nome} · Dano ${a.dano}: ${crTextoDados(r)} (Crítico ×2: ${r.total * 2})`;
      }));
    }
    // Outras expressões de dados citadas no texto (Dano de área, duração de condição...).
    if (auto) {
      for (const expr of crExpressoes(a.resto)) {
        botoes.push(crBotao('Rolar ' + expr, `Rolar ${expr}`, k, saida, () => `${a.nome} · ${expr}: ${crTextoDados(REGRAS.rolarExpressao(expr))}`));
      }
    }
    // Atenção: append(null) escreve o texto "null"; por isso só entram os elementos que existem.
    linha.append(...[topo, a.resto ? h('p', { class: 'cr-texto' }, a.resto) : null, botoes.length ? h('div', { class: 'cr-botoes' }, ...botoes) : null, saida].filter(Boolean));
    ficha.append(linha);
  });

  // Traços.
  if ((c.tracos || []).length) {
    ficha.append(h('h4', { class: 'cr-titulo' }, 'Traços'));
    c.tracos.forEach((texto, i) => {
      const t = crAnalisarTraco(texto);
      const k = chave('traco' + i);
      const saida = crSaida(k);
      const exprs = auto ? crExpressoes(t.texto) : [];
      ficha.append(h('div', { class: 'cr-traco' },
        h('p', { class: 'cr-texto' }, t.nome ? h('b', {}, t.nome + '. ') : null, t.texto),
        exprs.length ? h('div', { class: 'cr-botoes' }, ...exprs.map((expr) => crBotao('Rolar ' + expr, `Rolar ${expr}`, k, saida, () => `${t.nome || 'Traço'} · ${expr}: ${crTextoDados(REGRAS.rolarExpressao(expr))}`))) : null,
        exprs.length ? saida : null));
    });
  }
  return ficha;
}
