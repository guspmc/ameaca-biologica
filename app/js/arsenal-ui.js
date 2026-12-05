'use strict';
/*
 * Arsenal na tela da Ficha (carregado depois de ficha.js; usa h, REGRAS, ARSENAL, fichaAtual, calc, redesenhar...).
 *   - Inventário: itens do Arsenal (armas com carregador e Peças, coletes, consumíveis), reserva de munição.
 *   - Combate: cartões de ataque com teste, dano, Vantagem/Desvantagem, modos e consumo de munição.
 */

const opcoesAtaque = {};     // chave do ataque -> escolhas da pessoa (modo, Mirar, Vantagem...)
const resultadosAtaque = {}; // chave do ataque -> linhas do último resultado
let avisoArsenal = '';
const escolhaRecarga = {};   // chave do ataque -> true quando a escolha de munição está aberta

function limparAtaques() {
  for (const k of Object.keys(opcoesAtaque)) delete opcoesAtaque[k];
  for (const k of Object.keys(resultadosAtaque)) delete resultadosAtaque[k];
}

// Salva e redesenha depois de qualquer mudança no Arsenal.
function mudouArsenal(aviso = '') {
  avisoArsenal = aviso;
  agendarSalvarFicha();
  redesenhar();
}

const sinal = (n) => (n >= 0 ? '+' : '') + n;

// Ícone de lixeira (SVG montado por código, sem innerHTML). Remover = lixeira; o "✕" fica só para fechar janelas.
function iconeLixeira() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '18'); svg.setAttribute('height', '18'); svg.setAttribute('aria-hidden', 'true');
  const caminho = document.createElementNS(ns, 'path');
  caminho.setAttribute('d', 'M9 3h6l1 2h4v2H4V5h4l1-2zM6 9h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z');
  caminho.setAttribute('fill', 'currentColor');
  svg.append(caminho);
  return svg;
}
function botaoLixeira(rotulo, aoConfirmar, pergunta) {
  return h('button', { type: 'button', class: 'botao pequeno perigo lixeira', title: rotulo, 'aria-label': rotulo,
    onclick: () => { if (!pergunta || confirm(pergunta)) aoConfirmar(); } }, iconeLixeira());
}
const textoCrit = (m) => (m.crit < 20 ? `${m.crit}–20` : '20') + ` ×${m.mult}`;

/* ---------- Inventário ---------- */

// `fixo` = Item Característico da Classe: sem Espaços, sem lixeira e sem "Fechar" (aparece em "Equipamento de Classe").
function linhaItemArsenal(item, idx, remover, fixo = false) {
  const cat = ARSENAL.itemPorId(item.ref);
  const d = fichaAtual.dados;
  const esp = REGRAS.espacosDoItem(item);
  const partes = [];

  if (cat.tipo === 'arma') {
    const grau = ARSENAL.GRAUS.find((g) => g.id === cat.grau);
    const resumo = [grau ? grau.nome : null, cat.dano ? `Dano ${cat.dano}` : 'Sem dano', `Crít. ${cat.crit < 20 ? cat.crit + '–20' : 20} ×${cat.mult}`, cat.alcance, `${cat.maos} mão(s)`, cat.preco ? `${cat.preco} Moeda(s)` : null]
      .filter(Boolean).join(' · ');
    partes.push(h('p', { class: 'dica' }, resumo));
    if (cat.pente != null && cat.municao) {
      const cap = REGRAS.capacidadeDaArma(item);
      const mun = ARSENAL.municaoPorId(cat.municao);
      partes.push(h('div', { class: 'linha-municao' },
        h('span', {}, `Carregador (${(item.munTipo ? ARSENAL.municaoPorId(item.munTipo) : mun).nome}):`),
        h('input', { type: 'number', min: '0', max: String(cap), value: item.mun, class: 'item-espacos',
          onchange: (e) => { item.mun = Math.min(cap, Math.max(0, Number(e.target.value) || 0)); mudouArsenal(); } }),
        h('span', {}, `/ ${cap}`),
        item.munTipo ? h('span', { class: 'dica' }, `Carregada: ${ARSENAL.municaoPorId(item.munTipo).nome}. Recarregue pelo Combate.`) : h('span', { class: 'dica' }, 'Recarregue pelo Combate.')));
    }
    if (cat.pecas > 0) {
      const instaladas = item.pecas.map(ARSENAL.pecaPorId).filter(Boolean);
      const livres = ARSENAL.pecasDaArma(cat).filter((p) => !item.pecas.includes(p.id));
      partes.push(h('div', { class: 'pecas' },
        h('span', { class: 'dica' }, `Peças Extras (${instaladas.length}/${cat.pecas}):`),
        ...instaladas.map((p) => h('div', { class: 'peca-linha' },
          h('span', {}, h('strong', {}, p.nome), ' · ', p.efeito),
          botaoLixeira('Remover Peça', () => { item.pecas = item.pecas.filter((x) => x !== p.id); mudouArsenal(); }, `Remover a Peça "${p.nome}"?`))),
        instaladas.length < cat.pecas && livres.length
          ? h('select', { class: 'sel-peca', 'aria-label': 'Instalar Peça Extra',
              onchange: (e) => { if (e.target.value) { item.pecas.push(e.target.value); mudouArsenal(); } } },
              h('option', { value: '' }, '+ Instalar Peça Extra...'),
              ...livres.map((p) => h('option', { value: p.id }, p.nome)))
          : null));
    }
    if (cat.props) partes.push(h('p', { class: 'dica' }, cat.props));
  } else if (cat.tipo === 'protecao') {
    const v = cat.kendo ? ARSENAL.KENDO[d.kendo.placas] : cat;
    partes.push(h('p', { class: 'dica' },
      `Defesa +${v.def} · RD ${v.rd} · ` + (v.capAgi == null ? 'AGI total' : v.capAgi === 0 ? 'sem AGI na Defesa' : `AGI limitada a +${v.capAgi}`)));
    partes.push(h('label', { class: 'cond-label' + (item.equip ? ' ativa' : '') },
      h('input', { type: 'checkbox', checked: item.equip,
        onchange: (e) => { d.itens.forEach((i) => { i.equip = false; }); item.equip = e.target.checked; mudouArsenal(); } }),
      ' Equipado'));
    if (cat.kendo) {
      partes.push(h('label', {}, 'Placas instaladas (1 Moeda cada)'));
      partes.push(h('select', { onchange: (e) => { d.kendo.placas = Number(e.target.value); mudouArsenal(); } },
        ...[0, 1, 2, 3].map((n) => h('option', { value: String(n), selected: d.kendo.placas === n }, `${n} placa(s)`))));
    }
  } else if (cat.tipo === 'consumivel') {
    partes.push(h('p', { class: 'dica' }, cat.efeito));
    if (cat.uso !== false) {
      partes.push(h('button', { type: 'button', class: 'botao pequeno primario', onclick: () => usarItem(idx) }, 'Usar'));
    }
  } else if (cat.tipo === 'expansao') {
    partes.push(h('p', { class: 'dica' }, cat.efeito + ' Não acumula com outra Expansão (vale a maior).'));
  }

  return h('div', { class: 'item-arsenal' },
    h('div', { class: 'item-topo' },
      h('strong', {}, item.nome),
      h('span', { class: 'etiqueta' }, fixo ? 'Item de Classe' : `${esp} Esp.`),
      fixo ? null : botaoLixeira('Remover item', remover, `Remover "${item.nome}" do Inventário?`)),
    ...partes,
    h('input', { class: 'item-nota', type: 'text', placeholder: 'Nota', value: item.nota, maxlength: '200',
      oninput: (e) => { item.nota = e.target.value; agendarSalvarFicha(); } }),
    fixo ? null : h('button', { type: 'button', class: 'botao pequeno', onclick: () => { invSelecionado = null; redesenhar(); } }, 'Fechar'));
}

// Usa um consumível: Manual pergunta o resultado rolado na mesa; Automático rola sozinho.
function usarItem(idx) {
  const d = fichaAtual.dados;
  const cat = ARSENAL.itemPorId(d.itens[idx].ref);
  const manual = {};
  if (!modoAuto()) {
    for (const [chave, expr] of [['cura', cat.cura], ['bi', cat.bi], ['pvTemp', cat.pvTemp]]) {
      if (!expr) continue;
      const r = window.prompt(`${cat.nome}: role ${expr} e informe o resultado.`, '');
      if (r === null) return;
      manual[chave] = r;
    }
  }
  const rel = REGRAS.usarConsumivel(d, idx, { manual });
  if (!rel) return;
  limparAtaques();
  mudouArsenal(`${rel.nome}: ${rel.texto.join(', ') || 'usado'}.`);
}

const avisoDoArsenal = () => (avisoArsenal ? h('div', { class: 'mensagem aviso' }, avisoArsenal) : null);

/* ---------- Combate: ataques ---------- */

// Arma escolhida em cada campo (chave do ataque). Trocar de arma é decisão de jogo: o Jogador escolhe no seletor.
const armaEscolhida = { corpo: '', distancia: '' };
const NOME_BASICO = { desarmado: 'Ataque Desarmado', improvisada: 'Arma Improvisada' };

function painelAtaques(d) {
  const armas = REGRAS.armasDaFicha(d).map((a) => ({ chave: 'i' + a.idx, item: a.item, cat: a.cat }));
  const corpo = [...armas.filter((f) => f.cat.familia === 'corpo'),
    { chave: 'b-desarmado', basico: 'desarmado' }, { chave: 'b-improvisada', basico: 'improvisada' }];
  const distancia = armas.filter((f) => f.cat.familia !== 'corpo');

  // Nome no seletor; repetidos ganham número (Faca 1, Faca 2).
  const nomeDe = (f, lista) => {
    const nome = f.basico ? NOME_BASICO[f.basico] : f.item.nome;
    const iguais = lista.filter((x) => !x.basico && !f.basico && x.item.nome === nome);
    return iguais.length > 1 ? `${nome} ${iguais.indexOf(f) + 1}` : nome;
  };
  const campo = (id, titulo, lista) => {
    if (!lista.length) return h('p', { class: 'dica' }, `${titulo}: nenhuma arma no Inventário.`);
    let atual = lista.find((f) => f.chave === armaEscolhida[id]);
    if (!atual) { atual = lista[0]; armaEscolhida[id] = atual.chave; }
    return h('div', { class: 'campo-ataque', id: 'ataque-' + id },
      h('div', { class: 'campo-ataque-topo' },
        h('h4', {}, titulo),
        lista.length > 1 ? h('select', { class: 'sel-arma', id: 'arma-' + id, 'aria-label': 'Arma de ' + titulo,
          onchange: (e) => { armaEscolhida[id] = e.target.value; redesenhar(); } },
          ...lista.map((f) => h('option', { value: f.chave, selected: f.chave === atual.chave }, nomeDe(f, lista)))) : null),
      cartaoAtaque(d, atual));
  };
  return h('div', { class: 'ataques-bloco' },
    h('div', { class: 'ataques' }, campo('corpo', 'Corpo a Corpo', corpo), campo('distancia', 'À Distância', distancia)),
    recolher('manobras', 'Manobras de SA', painelManobras(d), false));
}

/* ---------- Combate: Manobras que usam SA (capítulo 4: "SA e Esforço", "Ações e Manobras Universais") ---------- */

const MANOBRAS_SA = [
  { nome: 'Esforço: Movimento, Ação Bônus ou Reação extra', custo: 1, texto: 'Ação Livre. 1 SA compra um Movimento, uma Ação Bônus ou uma Reação. Interação Gratuita com Objeto não pode ser comprada.' },
  { nome: 'Esforço: Ação extra', custo: 2, texto: 'Ação Livre. 2 SA compram uma Ação (por exemplo, um segundo Ataque). Não existe Ataque Extra básico.' },
  { nome: 'Mirar', custo: 1, texto: 'Declare antes do Ataque: +2 no Teste de Ataque e escolha uma região do alvo. Marque "Mirar" no cartão do ataque, que já desconta o SA.', semBotao: true },
  { nome: 'Fuga', custo: 1, texto: 'Depois de uma Disparada (Ação convertida em Movimento), gaste 1 SA para receber um terceiro Movimento (27 m com Movimento 9 m).' },
  { nome: 'Contra-Ataque', custo: 1, texto: 'Depois de Aparar ou Esquivar com sucesso: 1 SA + Reação para um Ataque normal contra a Defesa do agressor. Pode ser preciso comprar uma Reação por Esforço.' },
  { nome: 'Finalizar', custo: 3, texto: 'Manobra que não gasta sua Ação nem Movimento: Ataque contra a Defesa, podendo se deslocar até seu Movimento só para alcançar o alvo. Em acerto, Fortitude do alvo com DT = resultado do Ataque; em falha, Dano normal +3d6. Vulnerável que possa sofrer Morte Instantânea é morto.' },
  { nome: 'Finalização Dupla', custo: 3, texto: 'Reação + 3 SA, depois que um aliado Finalizar e o alvo sobreviver (para quem ainda não agiu na rodada). Compromete a Ação e o Movimento do seu próximo turno.' },
];

function gastarSA(n, nome) {
  if (calc.sa < n) { resultadosAtaque['manobras'] = [`Sem SA para ${nome} (precisa de ${n}, você tem ${calc.sa}).`]; redesenhar(); return; }
  fichaAtual.dados.jogo.sa = calc.sa - n;
  resultadosAtaque['manobras'] = [`${nome}: gastou ${n} SA (restam ${calc.sa - n}).`];
  agendarSalvarFicha();
  redesenhar();
}

function painelManobras(d) {
  const linhas = resultadosAtaque['manobras'] || [];
  return h('div', { class: 'manobras' },
    h('p', { class: 'dica' }, 'Lembrete: Janela de 3 SA. Do fim de um turno seu até o fim do próximo, no máximo 3 SA em Esforço e Manobras (custos de Habilidades não entram). O Painel do Mestre acompanha turnos e rodadas; aqui não há contagem.'),
    ...MANOBRAS_SA.map((m) => h('div', { class: 'manobra' },
      h('div', {}, h('strong', {}, m.nome), h('span', { class: 'etiqueta' }, `${m.custo} SA`), h('span', { class: 'dica' }, m.texto)),
      m.semBotao ? null : h('button', { type: 'button', class: 'botao pequeno', disabled: calc.sa < m.custo,
        onclick: () => gastarSA(m.custo, m.nome) }, `−${m.custo} SA`))),
    linhas.length ? h('div', { class: 'resultado-rolagem' }, ...linhas.map((l) => h('div', {}, l))) : null);
}

const ROTULO_MODO = { rajada: 'Rajada', cadenciado: 'Cadenciado', carregado: 'Carregado', continuado: 'Continuado' };

function cartaoAtaque(d, f) {
  const op = opcoesAtaque[f.chave] || (opcoesAtaque[f.chave] = { mirar: false, vantagem: false, desvantagem: false, arremesso: false, acumulo: 0 });
  const fonte = f.basico || f.item;
  const montar = (modo) => REGRAS.montarAtaque(d, calc, fonte, { ...op, modo });
  const m = montar(f.cat && f.cat.soRajada ? 'rajada' : 'normal');
  if (!m) return null;
  const cat = f.cat;
  const pecas = f.item ? f.item.pecas.map(ARSENAL.pecaPorId).filter(Boolean) : [];

  // Botões ao lado de Atacar: só os modos que a arma, as Peças e a Proficiência da personagem permitem.
  const modos = f.item ? REGRAS.modosDaArma(d, f.item) : [{ id: 'normal', rotulo: 'Atacar' }];
  const arremessavel = f.basico ? f.basico === 'improvisada' : /Arremess/.test(cat.props || '');
  const aDistancia = m.pericia === 'pontaria';

  const caixa = (campo, rotulo) => h('label', { class: 'cond-label' + (op[campo] ? ' ativa' : '') },
    h('input', { type: 'checkbox', checked: op[campo], onchange: (e) => { op[campo] = e.target.checked; redesenhar(); } }), ' ' + rotulo);

  const linhas = resultadosAtaque[f.chave] || [];
  const temMiraLaser = pecas.some((p) => p.id === 'mira-laser');
  const cap = f.item ? REGRAS.capacidadeDaArma(f.item) : 0;

  // Modo Manual: os dados são físicos. Só armas de fogo mantêm "Atacar", para descontar a munição.
  const semAtacar = !modoAuto() && (!f.item || cat.familia === 'corpo');
  const botoesModo = (semAtacar ? [] : modos).map((md, k) => {
    const mm = montar(md.id);
    const principal = k === 0;
    const extra = md.id === 'continuado' ? ` (${mm.dados})` : mm.consumo > 1 && md.id !== 'normal' ? ` (−${mm.consumo})` : '';
    const nomeModo = md.rotulo.replace('Disparo ', '');
    const rotulo = md.id === 'normal' && mm.disparos > 1 ? `Atacar (${mm.disparos} virotes)` : (mm.semMunicao ? `${nomeModo}: sem munição` : nomeModo + extra);
    return h('button', { type: 'button', class: 'botao pequeno' + (principal ? ' primario' : ''), disabled: mm.semMunicao,
      onclick: () => atacar(d, f, mm, op) }, rotulo);
  });
  const dicasModos = modos.filter((md) => md.id !== 'normal').map((md) => {
    const mm = montar(md.id);
    const partes = [`${md.rotulo}:`];
    if (mm.consumo) partes.push(`−${mm.consumo} de munição`);
    if (!mm.semDano) partes.push(`Dano ${mm.formula}`);
    if (!mm.rolaAtaque) partes.push('Reflexos DT 12 dos alvos');
    return h('p', { class: 'dica' }, partes.join(' · '));
  });

  return h('div', { class: 'cartao-ataque' },
    h('div', { class: 'item-topo' },
      h('strong', {}, m.nome),
      m.modo !== 'normal' ? h('span', { class: 'etiqueta' }, ROTULO_MODO[m.modo]) : null),
    h('div', { class: 'combate-stats' },
      h('div', { class: 'stat-linha' }, h('span', {}, m.rolaAtaque ? LIVRO.PERICIAS.find((p) => p.id === m.pericia).nome : 'Teste'),
        h('strong', {}, m.rolaAtaque ? sinal(m.bonus) : 'Reflexos'))
      , h('div', { class: 'stat-linha' }, h('span', {}, 'Dano'), h('strong', {}, m.semDano ? '—' : m.formula))
      , h('div', { class: 'stat-linha' }, h('span', {}, 'Crítico'), h('strong', {}, m.rolaAtaque ? textoCrit(m) : '—'))
      , m.consumo ? h('div', { class: 'stat-linha' }, h('span', {}, 'Munição'), h('strong', {}, `${m.municaoAtual} (−${m.consumo})`)) : null),
    m.municaoNome ? h('p', { class: 'dica' }, `Carregada: ${m.municaoNome}.`) : null,
    m.partes.length > 1 ? h('p', { class: 'dica' }, m.partes.map((p) => `${p.nome} ${sinal(p.valor)}`).join(' · ')) : null,
    m.vantagem !== 'normal' ? h('p', { class: 'dica' }, (m.vantagem === 'vantagem' ? 'Vantagem' : 'Desvantagem') + (m.motivosDesv.length && m.vantagem === 'desvantagem' ? ': ' + m.motivosDesv.join(', ') : '')) : null,
    m.vantagem === 'normal' && m.motivosDesv.length && op.vantagem ? h('p', { class: 'dica' }, 'Vantagem e Desvantagem se anulam (' + m.motivosDesv.join(', ') + ').') : null,
    ...m.avisos.map((a) => h('p', { class: 'dica' }, a)),
    ...dicasModos,
    cat && cat.continuado ? h('p', { class: 'dica' }, `Chama Contínua: sequência atual ${op.acumulo} (+${Math.min(3, op.acumulo)}d6 no próximo Ataque Continuado). Se mover ou errar o Teste, encerre a sequência.`) : null,
    h('div', { class: 'opcoes-ataque' },
      aDistancia ? caixa('mirar', 'Mirar (+2, 1 SA' + (temMiraLaser ? '; Mira Laser: 1/turno grátis' : '') + ')') : null,
      arremessavel ? caixa('arremesso', 'Arremesso') : null,
      caixa('vantagem', 'Vantagem'),
      caixa('desvantagem', 'Desvantagem')),
    h('div', { class: 'acoes-ataque' },
      ...botoesModo,
      cat && cat.continuado ? h('button', { type: 'button', class: 'botao pequeno', disabled: !op.acumulo, onclick: () => { op.acumulo = 0; redesenhar(); } }, 'Encerrar sequência') : null,
      botaoRecarregar(d, f, cap)),
    escolhaRecarga[f.chave] ? painelEscolhaMunicao(d, f) : null,
    linhas.length ? h('div', { class: 'resultado-rolagem' }, ...linhas.map((l) => h('div', {}, l))) : null);
}

// Tipos de munição que dá para usar agora: o que está na reserva do Inventário (comum e variantes) e o que já está na arma.
function opcoesDeMunicao(d, item) {
  const cat = ARSENAL.itemPorId(item.ref);
  const atual = item.munTipo || cat.municao;
  return REGRAS.tiposDeMunicao(cat).filter((t) => (d.municoes[t.id] || 0) > 0 || (t.id === atual && item.mun > 0));
}

function recarregarCom(d, f, tipo) {
  const cap = REGRAS.capacidadeDaArma(f.item);
  const r = REGRAS.recarregar(d, f.item, tipo);
  delete escolhaRecarga[f.chave];
  if (r.erro) { resultadosAtaque[f.chave] = [r.erro]; redesenhar(); return; }
  const t = ARSENAL.municaoPorId(r.tipo);
  resultadosAtaque[f.chave] = [`Recarregou ${r.n} (${t.nome}): carregador ${f.item.mun}/${cap}. Reserva restante: ${d.municoes[r.tipo] || 0}.`];
  mudouArsenal();
}

// Puxa da reserva (Inventário) a munição que falta; se houver munição variante no Inventário, pergunta qual usar.
function botaoRecarregar(d, f, cap) {
  const cat = f.cat;
  if (!f.item || !cat || cat.pente == null || !cat.municao) return null;
  const reservaTotal = REGRAS.tiposDeMunicao(cat).reduce((s, t) => s + (d.municoes[t.id] || 0), 0);
  const cheio = f.item.mun >= cap;
  return h('button', { type: 'button', class: 'botao pequeno recarregar', disabled: cheio || reservaTotal === 0,
    title: cheio ? 'O carregador já está cheio.' : reservaTotal === 0 ? 'Sem munição na reserva do Inventário.' : '',
    onclick: () => {
      const op = opcoesDeMunicao(d, f.item);
      if (op.length > 1) { escolhaRecarga[f.chave] = true; redesenhar(); }
      else recarregarCom(d, f, op.length ? op[0].id : undefined);
    } }, `Recarregar (${reservaTotal})`);
}

function painelEscolhaMunicao(d, f) {
  const atual = f.item.munTipo || f.cat.municao;
  return h('div', { class: 'escolha-municao' },
    h('p', { class: 'dica' }, 'Qual munição usar? O que sobrou no carregador volta para a reserva.'),
    ...opcoesDeMunicao(d, f.item).map((t) => h('button', { type: 'button', class: 'botao pequeno' + (t.id === atual ? ' primario' : ''),
      onclick: () => recarregarCom(d, f, t.id) }, `${t.nome} (reserva ${d.municoes[t.id] || 0})`)),
    h('button', { type: 'button', class: 'botao pequeno', onclick: () => { delete escolhaRecarga[f.chave]; redesenhar(); } }, 'Cancelar'));
}

// Linhas de resultado de um ataque (um Teste e um Dano), no Modo Automático.
function linhasAutomaticas(m, r, vant) {
  const linhas = [];
  if (m.rolaAtaque) {
    linhas.push(`d20 (${r.d20.join(', ')})${vant} → ${r.escolhido} ${sinal(m.bonus)} = ${r.total}` +
      (r.critico ? ' · CRÍTICO!' : r.critSeAcertar ? ' · crítico se o ataque acertar a Defesa' : ''));
  }
  if (r.dano) {
    const detalhe = r.dano.partes.filter((p) => p.dados.length).map((p) => p.dados.join('+')).join(' | ');
    let t = `Dano ${m.formula}: ${r.dano.total} [${detalhe}]`;
    if (r.critico) t += ` → crítico ×${m.mult} = ${r.danoCritico}`;
    else if (r.critSeAcertar) t += ` (se crítico: ${r.danoCritico})`;
    linhas.push(t);
  } else if (m.mortal) linhas.push('Morte Instantânea: veja a regra no livro (Chefes e criaturas com regra própria avançam de fase).');
  return linhas;
}

function atacar(d, f, m, op) {
  const mirou = op.mirar && m.partes.some((p) => p.nome === 'Mirar');
  const miraLaser = f.item && f.item.pecas.includes('mira-laser');
  if (mirou && !miraLaser && calc.sa < 1) {
    resultadosAtaque[f.chave] = ['Sem SA para Mirar.'];
    redesenhar();
    return;
  }
  if (mirou && !miraLaser) d.jogo.sa = calc.sa - 1;
  if (f.item && m.consumo) REGRAS.gastarMunicao(f.item, m.consumo);
  if (m.militar) delete d.jogo.usosOrigem.militar; // a Vantagem do Militar vale para um Ataque

  const linhas = [];
  const vant = m.vantagem === 'vantagem' ? ' (Vantagem)' : m.vantagem === 'desvantagem' ? ' (Desvantagem)' : '';
  if (m.modo !== 'normal') linhas.push(`${ROTULO_MODO[m.modo]}:`);
  if (modoAuto()) {
    const r = REGRAS.resolverAtaque(m);
    if (r.multi) r.multi.forEach((x, k) => linhas.push(...linhasAutomaticas(m, x, vant).map((l, j) => (j === 0 ? `Virote ${k + 1}: ` : '   ') + l)));
    else linhas.push(...linhasAutomaticas(m, r, vant));
  } else {
    const n = m.disparos || 1;
    for (let k = 0; k < n; k++) {
      const pre = n > 1 ? `Virote ${k + 1}: ` : '';
      if (m.rolaAtaque) linhas.push(`${pre}Role 1d20 ${sinal(m.bonus)}${vant}. Crítico no ${textoCrit(m)}.`);
      if (!m.semDano) linhas.push(`${n > 1 ? '   ' : ''}Dano: ${m.formula}${m.rolaAtaque ? ` (crítico: multiplique o total por ${m.mult})` : ''}`);
      else if (m.mortal && k === 0) linhas.push('Morte Instantânea: veja a regra no livro.');
    }
    if (m.explode) linhas.push('Cada 6 no dano gera mais um dado.');
  }
  if (m.salvamento) linhas.push(m.salvamento);
  if (m.consumo) linhas.push(`Gastou ${m.consumo} de munição (restam ${m.municaoAtual - m.consumo}).`);
  if (mirou && !miraLaser) linhas.push('Gastou 1 SA ao Mirar.');
  // Lança-Chamas: o ataque comum inicia a Chama Contínua; cada Ataque Continuado acumula +1d6 (até 6d6).
  if (f.cat && f.cat.continuado) {
    if (m.modo === 'continuado') op.acumulo = Math.min(3, op.acumulo + 1);
    else op.acumulo = 1;
  }
  resultadosAtaque[f.chave] = linhas;
  agendarSalvarFicha();
  redesenhar();
}

/* ---------- Descanso (capítulo 6, "Descanso") ---------- */

function painelDescanso(d) {
  const classe = REGRAS.classePorId(d.classe);
  const linhas = resultadosAtaque['descanso'] || [];
  const completo = () => {
    REGRAS.descansoCompleto(d);
    resultadosAtaque['descanso'] = ['Descanso Completo: PV e SA no máximo; PV Temporários encerrados. BI e Condições continuam como estavam (o Mestre decide o que mais se resolve).'];
    agendarSalvarFicha();
    redesenhar();
    // Ficha Automática: com Morte registrada, o Descanso Completo tenta reverter sozinho (se já houve nova Missão/Marco).
    if (modoAuto() && d.jogo.morte && typeof tentarReversaoAutomatica === 'function') tentarReversaoAutomatica();
  };
  const parcial = () => {
    if (!classe) return;
    const expr = `${d.nivel}d${classe.pvPorNivel}`;
    const opcoes = {};
    if (!modoAuto()) {
      const r = window.prompt(`Descanso Parcial: role ${expr} e informe o total recuperado em PV.`, '');
      if (r === null) return;
      opcoes.manual = r;
    }
    const rel = REGRAS.descansoParcial(d, opcoes);
    if (!rel) return;
    resultadosAtaque['descanso'] = [`Descanso Parcial (${rel.expr}${rel.dados ? ': ' + rel.dados.join('+') : ''} = ${rel.total}): recuperou ${rel.ganho} PV. SA e Condições não mudam.`];
    agendarSalvarFicha();
    redesenhar();
  };
  return h('div', { class: 'descanso' },
    h('h3', {}, 'Descanso'),
    h('div', { class: 'acoes-ataque' },
      h('button', { type: 'button', id: 'descanso-parcial', class: 'botao pequeno', disabled: !classe, onclick: parcial }, 'Parcial'),
      h('button', { type: 'button', id: 'descanso-completo', class: 'botao pequeno primario', onclick: completo }, 'Completo')),
    h('p', { class: 'dica' }, classe
      ? `Parcial (30 min): ${d.nivel}d${classe.pvPorNivel} em PV, sem SA. Completo (1 h): todos os PV e SA. Só em Sala de Descanso ou Sala Segura (Completo: só Sala de Descanso).`
      : 'Escolha a Classe para usar o Descanso Parcial.'),
    linhas.length ? h('div', { class: 'resultado-rolagem' }, ...linhas.map((l) => h('div', {}, l))) : null);
}
