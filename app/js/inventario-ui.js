'use strict';
/*
 * Inventário em blocos de Espaço (carregado depois de arsenal-ui.js).
 * Um bloco por Espaço de Inventário (4 + FOR + bônus); o "+" abre a lista de itens.
 * Item com 2 ou mais Espaços ocupa blocos lado a lado. Modo Offline: todo o catálogo do livro.
 * Modo Local: só o que o Mestre liberou (mesa.itensLiberados) + itens personalizados publicados (itensPersonalizadosDaMesa).
 */

let invSelecionado = null;   // índice do item aberto nos detalhes
let invSeletorAberto = false;
let invCategoria = '';
let invBusca = '';
let invBalao = null;         // balão aberto: 'i<idx>' (item), 'm<grupo>' (munição) ou 'moedas'
let invMestre = null;        // id do item do Mestre com o balão aberto (seção "Itens do Mestre")
let invExame = null;         // id do item do Mestre aberto em tamanho maior (imagem + texto)

// Itens personalizados que o Mestre publicou (Painel do Mestre): [{ id, nome, categoria, descricao, efeito, espacos? }].
// Quem carrega a lista (painel-mestre-conteudo) preenche esta variável; sem Painel, fica vazia.
let itensPersonalizadosMesa = [];
const itensPersonalizadosDaMesa = () => (fichasOffline ? [] : itensPersonalizadosMesa);

// Busca os itens que o Mestre publicou (rota de publicações da Mesa). Chamado ao abrir a Ficha e a cada evento da Mesa.
async function carregarItensDaMesa() {
  if (fichasOffline || estado.modo !== 'local' || !estado.mesaId || !estado.token) return;
  if (estado.mesaAtual && estado.mesaAtual.papel === 'jogador' && estado.mesaAtual.status !== 'aprovado') return;
  const mesaId = estado.mesaId;
  try {
    const r = await buscar(estado.base + '/api/mesas/' + encodeURIComponent(mesaId) + '/publicacoes', {
      headers: { Authorization: 'Bearer ' + estado.token },
    });
    if (mesaId !== estado.mesaId) return;
    const novos = Array.isArray(r.itens) ? r.itens : [];
    if (JSON.stringify(novos) === JSON.stringify(itensPersonalizadosMesa)) return;
    itensPersonalizadosMesa = novos;
    const ativo = document.activeElement;
    const digitando = ativo && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ativo.tagName);
    if (fichaAtual && !digitando) redesenhar();
  } catch { /* sem rede ou sem permissão: mantém a lista anterior */ }
}

// Imagens guardadas no servidor exigem o token da sessão, que um <img src> comum não envia: baixa e mostra como blob.
const imagensDaMesa = new Map();
function imagemDoMestre(url, alt, classe) {
  const img = h('img', { class: classe, alt });
  if (!url.startsWith('/')) { img.src = url; return img; }
  if (imagensDaMesa.has(url)) { img.src = imagensDaMesa.get(url); return img; }
  fetch(estado.base + url, { headers: { Authorization: 'Bearer ' + estado.token } })
    .then((r) => (r.ok ? r.blob() : Promise.reject()))
    .then((b) => { const o = URL.createObjectURL(b); imagensDaMesa.set(url, o); img.src = o; })
    .catch(() => {});
  return img;
}

// null = todos os itens do livro.
function idsLiberados() {
  if (fichasOffline) return null;
  const m = estado.mesaAtual;
  return m && Array.isArray(m.itensLiberados) ? new Set(m.itensLiberados) : null;
}

function espacosDoCatalogo(id) {
  return REGRAS.espacosDoItem({ nome: '', espacos: 1, nota: '', ref: id, mun: 0, pecas: [], equip: false });
}

// Categorias do seletor: [{ id, nome, entradas: [{ chave, nome, detalhe, espacos, aoEscolher() }] }]
function categoriasDoSeletor(d, livres) {
  const lib = idsLiberados();
  const cats = [];
  for (const c of ARSENAL.CATEGORIAS) {
    const itens = c.itens.filter((i) => !lib || lib.has(i.id));
    if (!itens.length) continue;
    cats.push({
      id: c.id, nome: c.nome,
      entradas: itens.map((i) => {
        const g = ARSENAL.GRAUS.find((x) => x.id === i.grau);
        return {
          chave: i.id, nome: i.nome, detalhe: g ? g.nome : '', espacos: espacosDoCatalogo(i.id),
          aoEscolher: () => d.itens.push({ nome: i.nome, espacos: i.espacos, nota: '', ref: i.id, mun: 0, pecas: [], equip: false }),
        };
      }),
    });
  }
  // Munição: cada toque soma um lote de compra (ou uma pilha cheia de um Espaço).
  const municoes = ARSENAL.MUNICOES.map((m) => {
    const soma = m.lote || m.porEspaco;
    const antes = REGRAS.blocosInventario(d).usados;
    const depois = REGRAS.blocosInventario({ ...d, municoes: { ...d.municoes, [m.id]: (d.municoes[m.id] || 0) + soma } }).usados;
    return {
      chave: 'mun-' + m.id, nome: m.nome, detalhe: `+${soma}`, espacos: depois - antes,
      aoEscolher: () => { d.municoes[m.id] = (d.municoes[m.id] || 0) + soma; },
    };
  });
  const moeda = (n) => {
    const antes = REGRAS.blocosInventario(d).usados;
    const depois = REGRAS.blocosInventario({ ...d, moedas: Math.min(99, d.moedas + n) }).usados;
    return { chave: 'moeda' + n, nome: n === 1 ? 'Moeda Antiga' : `${n} Moedas Antigas`, detalhe: 'até 3 por Espaço', espacos: depois - antes,
      aoEscolher: () => { d.moedas = Math.min(99, d.moedas + n); } };
  };
  cats.push({ id: 'municao', nome: 'Munição', entradas: municoes });
  cats.push({ id: 'moedas', nome: 'Moedas Antigas', entradas: [moeda(1), moeda(3)] });
  if (fichasOffline) {
    cats.push({ id: 'livre', nome: 'Item livre', entradas: [{
      chave: 'livre', nome: 'Item livre (você define nome e Espaços)', detalhe: '', espacos: 0,
      aoEscolher: () => d.itens.push({ nome: 'Novo item', espacos: 1, nota: '', ref: '', mun: 0, pecas: [], equip: false }),
    }] });
  }
  return cats;
}

function escolherNoSeletor(entrada, d) {
  const antes = d.itens.length;
  entrada.aoEscolher();
  if (d.itens.length > antes) invSelecionado = d.itens.length - 1; // abre os detalhes do item novo
  invSeletorAberto = false;
  invBusca = '';
  limparAtaques();
  mudouArsenal(`${entrada.nome} adicionado.`);
}

function seletorDeItens(d, livres) {
  const cats = categoriasDoSeletor(d, livres);
  if (!cats.some((c) => c.id === invCategoria)) invCategoria = cats[0].id;
  const cat = cats.find((c) => c.id === invCategoria);
  const busca = ARSENAL.semAcento(invBusca);
  const lista = busca ? cats.flatMap((c) => c.entradas).filter((e) => ARSENAL.semAcento(e.nome).includes(busca)) : cat.entradas;
  return h('div', { class: 'seletor-itens', role: 'dialog', 'aria-label': 'Escolher item' },
    h('div', { class: 'seletor-topo' },
      h('strong', {}, `Adicionar ao Inventário (${livres} Espaço${livres === 1 ? '' : 's'} livre${livres === 1 ? '' : 's'})`),
      h('button', { type: 'button', class: 'botao pequeno', onclick: () => { invSeletorAberto = false; invBusca = ''; redesenhar(); } }, 'Fechar')),
    h('input', { type: 'search', class: 'seletor-busca', placeholder: 'Buscar item…', value: invBusca,
      oninput: (e) => { invBusca = e.target.value; const pos = e.target.selectionStart; redesenhar(); const el = document.querySelector('.seletor-busca'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } } }),
    busca ? null : h('div', { class: 'seletor-abas' }, ...cats.map((c) =>
      h('button', { type: 'button', class: 'botao pequeno' + (c.id === invCategoria ? ' ativo' : ''), onclick: () => { invCategoria = c.id; redesenhar(); } }, c.nome))),
    h('ul', { class: 'seletor-lista' }, lista.length ? lista.map((e) => {
      const cabe = e.espacos <= livres;
      return h('li', {}, h('button', { type: 'button', class: 'seletor-item', disabled: !cabe, title: cabe ? '' : 'Não cabe: faltam Espaços no Inventário.',
        onclick: () => escolherNoSeletor(e, d) },
        h('span', { class: 'si-nome' }, e.nome), e.detalhe ? h('span', { class: 'si-detalhe' }, e.detalhe) : null,
        h('span', { class: 'si-esp' }, e.espacos === 0 ? 'sem Espaço' : `${e.espacos} Esp.`)));
    }) : h('li', { class: 'dica' }, idsLiberados() && !busca ? 'O Mestre ainda não liberou itens desta categoria.' : 'Nada encontrado.')));
}

/* ---------- Balão com a descrição do item e quantidade de Moedas/Munição ---------- */

const TEXTO_MUNICAO = {
  '9mm': 'Cartuchos leves e comuns, usados pelas Pistolas 9 mm. Variante Alto Impacto: +1d6 de Dano em um acerto.',
  calibre12: 'Cartuchos de escopeta, volumosos e eficientes a curta distância. Variante Incendiária: Queimadura por 1 turno em acerto.',
  submetralhadora: 'Munição das Submetralhadoras, guardada em grande quantidade por Espaço.',
  rifle: 'Usada por Rifles, Rifles de Precisão e Redemption.',
  magnum: 'Cartuchos de alto calibre, raros e poderosos. Economizar é decisão de sobrevivência.',
  cargas: 'Cargas elétricas da Spark Shot. Bateria = pente; Carga = cartucho.',
  gm79: 'Cartuchos da GM 79 (Ácido, Explosivo ou Incendiário). As variantes dividem a mesma pilha de 10 por Espaço.',
  virotes: 'Projéteis reutilizáveis de besta; podem ser recuperados quando a regra da arma permitir.',
  combustivel: 'Combustível do Lança-Chamas Químico; cada ataque consome 10 unidades.',
  foguete: 'Projétil do RPG-7. Cada foguete ocupa um Espaço inteiro.',
};
const TEXTO_MOEDAS = 'Moeda estranha encontrada em áreas afetadas pelos incidentes: tesouro físico usado em mecanismos, Armários e Gaiolas e para comprar equipamento. Até 3 por Espaço.';

const textosDoItemMestre = (def) => [def.categoria, def.descricao, def.efeito].filter(Boolean);

function descricaoDoItem(item) {
  const cat = ARSENAL.itemPorId(item.ref);
  const linhas = [];
  if (cat) {
    if (cat.tipo === 'arma') {
      const grau = ARSENAL.GRAUS.find((g) => g.id === cat.grau);
      linhas.push([grau ? grau.nome : null, cat.dano ? `Dano ${cat.dano}` : 'Sem dano', `Crítico ${cat.crit < 20 ? cat.crit + '–20' : 20} ×${cat.mult}`, cat.alcance, `${cat.maos} mão(s)`].filter(Boolean).join(' · '));
      if (cat.props) linhas.push(cat.props);
    } else if (cat.tipo === 'protecao') {
      const v = cat.kendo ? ARSENAL.KENDO[fichaAtual.dados.kendo.placas] : cat;
      linhas.push(`Defesa +${v.def} · RD ${v.rd} · ` + (v.capAgi == null ? 'AGI total' : v.capAgi === 0 ? 'sem AGI na Defesa' : `AGI limitada a +${v.capAgi}`));
    } else if (cat.efeito) linhas.push(cat.efeito);
    return linhas;
  }
  if (item.especial) return [item.especial.categoria, item.especial.descricao, item.especial.efeito, item.nota].filter(Boolean); // item que veio do Mestre (cópia)
  return [item.nota || 'Item sem descrição.'];
}

// Cabe no Inventário depois da mudança? (aumentar só vale se sobrar Espaço)
function cabeNoInventario(d, mudanca) {
  return REGRAS.blocosInventario({ ...d, ...mudanca }).usados <= (calc ? calc.inventarioMax : 4);
}

function mudarMoedas(d, novo) {
  let n = Math.min(99, Math.max(0, Math.trunc(Number(novo)) || 0));
  while (n > d.moedas && !cabeNoInventario(d, { moedas: n })) n--;
  d.moedas = n;
  mudouArsenal();
}

function mudarMunicao(d, id, novo) {
  let n = Math.min(9999, Math.max(0, Math.trunc(Number(novo)) || 0));
  const atual = d.municoes[id] || 0;
  const com = (q) => ({ municoes: { ...d.municoes, [id]: q } });
  while (n > atual && !cabeNoInventario(d, com(n))) n--;
  if (n > 0) d.municoes[id] = n; else delete d.municoes[id];
  mudouArsenal();
}

function controleQuantidade(rotulo, valor, aoMudar, passos = [1]) {
  const botao = (delta) => h('button', { type: 'button', class: 'botao pequeno', 'aria-label': `${delta > 0 ? 'Somar' : 'Tirar'} ${Math.abs(delta)} em ${rotulo}`,
    disabled: delta < 0 && valor <= 0, onclick: () => aoMudar(valor + delta) }, (delta > 0 ? '+' : '−') + Math.abs(delta));
  return h('div', { class: 'quantidade' },
    h('span', { class: 'quantidade-nome' }, rotulo),
    h('div', { class: 'stepper' },
      ...passos.slice().reverse().map((p) => botao(-p)),
      h('input', { type: 'number', class: 'stepper-entrada', min: '0', value: valor, 'aria-label': 'Quantidade de ' + rotulo, onchange: (e) => aoMudar(e.target.value) }),
      ...passos.map((p) => botao(p))));
}

function chaveDoBloco(b) { return b.tipo === 'item' ? 'i' + b.idx : b.tipo === 'municao' ? 'm' + b.grupo : 'moedas'; }

function balaoDoInventario(d, blocos) {
  const b = [...blocos.blocos, ...blocos.semEspaco].find((x) => chaveDoBloco(x) === invBalao);
  if (!b) return null;
  const fechar = () => { invBalao = null; redesenhar(); };
  let titulo; let corpo;
  if (b.tipo === 'moedas') {
    titulo = 'Moedas Antigas';
    corpo = [h('p', {}, TEXTO_MOEDAS), controleQuantidade('Moedas', d.moedas, (n) => mudarMoedas(d, n), [1])];
  } else if (b.tipo === 'municao') {
    titulo = ARSENAL.municaoPorId(b.grupo).nome;
    corpo = [h('p', {}, TEXTO_MUNICAO[b.grupo] || 'Munição guardada na reserva.'),
      ...b.partes.map((pt) => controleQuantidade(b.partes.length > 1 || pt.id !== b.grupo ? ARSENAL.municaoPorId(pt.id).nome : 'Munição', pt.q, (n) => mudarMunicao(d, pt.id, n), [1, 5]))];
  } else {
    const item = d.itens[b.idx];
    titulo = item.nome;
    corpo = [
      item.especial && item.especial.imagemUrl ? h('button', { type: 'button', class: 'miniatura', title: 'Ver em tamanho maior', onclick: () => { invExame = 'inv:' + b.idx; redesenhar(); } },
        imagemDoMestre(String(item.especial.imagemUrl), item.nome, 'balao-imagem')) : null,
      ...descricaoDoItem(item).map((t) => h('p', {}, t)),
      h('div', { class: 'balao-acoes' },
        h('button', { type: 'button', class: 'botao pequeno', onclick: () => { invSelecionado = b.idx; invBalao = null; redesenhar(); } }, 'Opções do item'))];
  }
  return h('div', { class: 'balao', role: 'dialog', 'aria-label': titulo },
    h('div', { class: 'balao-topo' }, h('strong', {}, titulo), h('button', { type: 'button', class: 'botao pequeno', 'aria-label': 'Fechar', onclick: fechar }, '✕')),
    ...corpo);
}

// Põe o balão logo abaixo do bloco tocado, sem sair da largura da grade (Inventário e Itens do Mestre).
function posicionarBalao() {
  requestAnimationFrame(() => {
    document.querySelectorAll('.inventario-espacos').forEach((raiz) => {
      const balao = raiz.querySelector('.balao');
      const ancora = raiz.querySelector('[data-ancora]');
      if (!balao || !ancora) return;
      const r = raiz.getBoundingClientRect();
      const a = ancora.getBoundingClientRect();
      const largura = balao.offsetWidth;
      const esquerda = Math.max(0, Math.min(a.left - r.left, r.width - largura));
      balao.style.top = (a.bottom - r.top + 6) + 'px';
      balao.style.left = esquerda + 'px';
      balao.style.setProperty('--seta', Math.max(8, Math.min(largura - 24, a.left - r.left + a.width / 2 - esquerda - 6)) + 'px');
    });
  });
}

function nomeDoBloco(b, d) {
  if (b.tipo === 'moedas') return { titulo: 'Moedas Antigas', sub: `${b.total}` };
  if (b.tipo === 'municao') return { titulo: ARSENAL.municaoPorId(b.grupo).nome, sub: `${b.total}` + (b.partes.length > 1 ? ' (várias)' : '') };
  const item = d.itens[b.idx];
  const cat = ARSENAL.itemPorId(item.ref);
  let sub = '';
  if (cat && cat.tipo === 'arma' && cat.pente != null) sub = `${item.mun}/${REGRAS.capacidadeDaArma(item)}`;
  else if (cat && cat.tipo === 'protecao' && item.equip) sub = 'equipado';
  return { titulo: item.nome, sub };
}

function painelEspacos(d) {
  const max = calc ? calc.inventarioMax : 4;
  const { blocos, semEspaco, usados } = REGRAS.blocosInventario(d);
  const livres = Math.max(0, max - usados);
  let acumulado = 0;

  const celulas = blocos.map((b) => {
    acumulado += b.espacos;
    const excede = acumulado > max;
    const { titulo, sub } = nomeDoBloco(b, d);
    const cat = b.tipo === 'item' ? ARSENAL.itemPorId(d.itens[b.idx].ref) : null;
    const tipo = b.tipo === 'item' ? (cat ? cat.tipo : 'livre') : b.tipo;
    const sel = (b.tipo === 'item' && invSelecionado === b.idx) || invBalao === chaveDoBloco(b);
    return h('button', {
      type: 'button',
      class: `bloco bloco-${tipo}` + (excede ? ' excede' : '') + (sel ? ' selecionado' : ''),
      style: `grid-column: span ${Math.min(b.espacos, 4)}`,
      title: `${titulo} · ${b.espacos} Espaço${b.espacos === 1 ? '' : 's'}`,
      'data-ancora': invBalao === chaveDoBloco(b) ? '1' : null,
      onclick: () => { invBalao = invBalao === chaveDoBloco(b) ? null : chaveDoBloco(b); invSelecionado = null; invSeletorAberto = false; redesenhar(); },
    }, h('span', { class: 'bloco-nome' }, titulo), sub ? h('span', { class: 'bloco-sub' }, sub) : null,
    h('span', { class: 'bloco-esp' }, `${b.espacos} Esp.`));
  });
  const vazias = Array.from({ length: livres }, () => h('button', {
    type: 'button', class: 'bloco bloco-vazio', 'aria-label': 'Adicionar item', title: 'Adicionar item',
    onclick: () => { invSeletorAberto = true; invSelecionado = null; invBalao = null; invBusca = ''; redesenhar(); },
  }, '+'));

  const itemAberto = invSelecionado != null ? d.itens[invSelecionado] : null;
  function remover(idx) {
    d.itens.splice(idx, 1);
    invSelecionado = null;
    invBalao = null;
    limparAtaques();
    mudouArsenal();
  }
  const detalhe = itemAberto
    ? (itemAberto.ref
      ? linhaItemArsenal(itemAberto, invSelecionado, () => remover(invSelecionado))
      : h('div', { class: 'item-linha' },
        h('input', { class: 'item-nome', type: 'text', placeholder: 'Nome do item', value: itemAberto.nome, maxlength: '60',
          oninput: (e) => { itemAberto.nome = e.target.value; agendarSalvarFicha(); } }),
        h('input', { class: 'item-espacos', type: 'number', min: '0', max: '20', value: itemAberto.espacos, title: 'Espaços',
          onchange: (e) => { itemAberto.espacos = Math.max(0, Number(e.target.value) || 0); mudouArsenal(); } }),
        h('input', { class: 'item-nota', type: 'text', placeholder: 'Nota', value: itemAberto.nota, maxlength: '200',
          oninput: (e) => { itemAberto.nota = e.target.value; agendarSalvarFicha(); } }),
        botaoLixeira('Remover item', () => remover(invSelecionado), `Remover "${itemAberto.nome || 'item'}" do Inventário?`),
        h('button', { type: 'button', class: 'botao pequeno', onclick: () => { invSelecionado = null; redesenhar(); } }, 'Fechar')))
    : null;

  if (invBalao) posicionarBalao();
  return h('div', { class: 'inventario-espacos' },
    h('div', { class: 'grade-espacos' }, ...celulas, ...vazias),
    usados > max ? h('p', { class: 'mensagem erro' }, `Inventário acima do limite: ${usados} Espaços para ${max}. Remova ${usados - max} Espaço(s).`) : null,
    semEspaco.length ? h('div', { class: 'sem-espaco' },
      h('span', { class: 'dica' }, 'Sem Espaço (0 Espaços): '),
      ...semEspaco.map((b) => h('button', { type: 'button', class: 'botao pequeno' + (invBalao === chaveDoBloco(b) ? ' ativo' : ''),
        'data-ancora': invBalao === chaveDoBloco(b) ? '1' : null,
        onclick: () => { invBalao = invBalao === chaveDoBloco(b) ? null : chaveDoBloco(b); invSelecionado = null; redesenhar(); } }, d.itens[b.idx].nome))) : null,
    balaoDoInventario(d, { blocos, semEspaco }),
    (() => { // imagem de item do Mestre em tamanho maior (a cópia vive na Ficha, o Mestre não a altera mais)
      const it = invExame && String(invExame).startsWith('inv:') ? d.itens[Number(String(invExame).slice(4))] : null;
      return it && it.especial ? janelaDeExame({ ...it.especial, nome: it.nome }) : null;
    })(),
    invSeletorAberto ? seletorDeItens(d, livres) : null,
    detalhe);
}

/* ---------- Itens do Mestre: blocos como os do Inventário, sem botão de adicionar ---------- */

// Os itens que o Mestre publica na Mesa aparecem aqui sozinhos (não ocupam Espaços do Inventário).
// Toque no bloco: balão com a descrição e a imagem reduzida; toque na imagem: tamanho maior.
function painelItensDoMestre() {
  const lista = itensPersonalizadosDaMesa();
  if (!lista.length) return null;
  const aberto = lista.find((i) => String(i.id) === invMestre) || null;
  const blocos = lista.map((i) => {
    const sel = String(i.id) === invMestre;
    return h('button', { type: 'button', class: 'bloco bloco-mestre' + (sel ? ' selecionado' : ''), title: i.nome,
      'data-ancora': sel ? '1' : null,
      onclick: () => { invMestre = sel ? null : String(i.id); redesenhar(); } },
      h('span', { class: 'bloco-nome' }, i.nome), i.categoria ? h('span', { class: 'bloco-sub' }, i.categoria) : null);
  });
  let balao = null;
  if (aberto) {
    balao = h('div', { class: 'balao', role: 'dialog', 'aria-label': aberto.nome },
      h('div', { class: 'balao-topo' }, h('strong', {}, aberto.nome),
        h('button', { type: 'button', class: 'botao pequeno', 'aria-label': 'Fechar', onclick: () => { invMestre = null; redesenhar(); } }, '✕')),
      aberto.imagemUrl ? h('button', { type: 'button', class: 'miniatura', title: 'Ver em tamanho maior', onclick: () => { invExame = String(aberto.id); redesenhar(); } },
        imagemDoMestre(String(aberto.imagemUrl), aberto.nome, 'balao-imagem')) : null,
      ...textosDoItemMestre(aberto).map((t) => h('p', {}, t)));
    posicionarBalao();
  }
  const examinado = lista.find((i) => String(i.id) === invExame) || null;
  return h('div', { id: 'itens-do-mestre' },
    h('h3', {}, `Itens do Mestre (${lista.length})`),
    h('div', { class: 'inventario-espacos' }, h('div', { class: 'grade-espacos' }, ...blocos), balao),
    examinado ? janelaDeExame(examinado) : null);
}

function janelaDeExame(def) {
  const fechar = () => { invExame = null; redesenhar(); };
  return h('div', { class: 'exame-fundo', onclick: (e) => { if (e.target === e.currentTarget) fechar(); } },
    h('div', { class: 'exame', role: 'dialog', 'aria-label': 'Examinar ' + def.nome },
      h('div', { class: 'balao-topo' }, h('strong', {}, def.nome), h('button', { type: 'button', class: 'botao pequeno', onclick: fechar }, 'Fechar')),
      def.imagemUrl ? imagemDoMestre(String(def.imagemUrl), def.nome, 'exame-imagem') : null,
      ...textosDoItemMestre(def).map((t) => h('p', {}, t))));
}
