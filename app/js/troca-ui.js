'use strict';
/*
 * Troca de itens entre Jogadores (cliente). Carregado depois de bau-ui.js e antes de app.js.
 *   Botão "Trocar com Jogador" (acima do "Baú Compartilhado") → lista de personagens ativos → o outro Jogador aceita →
 *   cada um monta a sua oferta (os itens só mudam de mãos no fim) → os dois confirmam → o servidor grava as duas Fichas.
 * Nomes globais deste arquivo começam com `troca`. Evento SSE `troca` chama `aoEventoDeTroca`.
 */

let trocaAberta = false;
let trocaDados = null;        // { candidatos, troca } vindos do servidor
let trocaMenu = false;        // menu "+" (oferecer do Inventário) aberto
let trocaSel = null;          // oferta própria com o botão "Tirar" visível
let trocaMsg = '';
let trocaOcupada = false;
let trocaFichaAplicada = null; // id da troca cuja Ficha nova já foi aplicada na tela
const trocaQuantidades = {};

function trocaApi(acao, corpo) {
  const base = '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/trocas';
  return apiMesas(acao ? base + '/' + acao : base, acao ? 'POST' : 'GET', acao ? (corpo || {}) : undefined);
}

// Botão largo logo acima do Baú Compartilhado (só em Ficha Ativa, ligada ao servidor).
function botaoTroca() {
  if (!fichaAtual || fichaAtual.estado !== 'ativa' || estado.modo !== 'local' || !estado.mesaId) return null;
  return h('button', { type: 'button', id: 'btn-troca', class: 'botao largo', onclick: abrirTroca }, 'Trocar com Jogador');
}

async function abrirTroca() {
  if (typeof timerSalvarJogo !== 'undefined') clearTimeout(timerSalvarJogo);
  if (fichaAtual && typeof salvarFichaAgora === 'function') await salvarFichaAgora(); // o servidor lê a Ficha salva ao montar a oferta
  trocaAberta = true; trocaMenu = false; trocaSel = null; trocaMsg = '';
  desenharTroca();
  await recarregarTroca();
}

function fecharTroca() {
  trocaAberta = false;
  const e = document.getElementById('troca-popup');
  if (e) e.remove();
  const t = trocaDados && trocaDados.troca;
  if (t && !['pedido', 'aberta'].includes(t.estado)) trocaApi('dispensar').catch(() => {});
  trocaDados = null;
}

// Se a troca terminou, a Ficha nova (itens que chegaram e saíram) substitui a da tela, uma vez só.
function trocaAplicarConclusao() {
  const t = trocaDados && trocaDados.troca;
  if (!t || t.estado !== 'concluida' || !t.ficha || trocaFichaAplicada === t.id) return;
  trocaFichaAplicada = t.id;
  if (fichaAtual && fichaAtual.id === t.eu.fichaId) {
    if (typeof timerSalvarJogo !== 'undefined') clearTimeout(timerSalvarJogo);
    bauAplicarFicha(t.ficha);
  }
}

async function recarregarTroca() {
  try { trocaDados = await trocaApi(); trocaMsg = ''; trocaAplicarConclusao(); } catch (e) { trocaMsg = e.message; }
  if (trocaSel && !((trocaDados && trocaDados.troca && trocaDados.troca.eu.oferta) || []).some((o) => o.id === trocaSel)) trocaSel = null;
  desenharTroca();
}

async function trocaFazer(acao, corpo) {
  if (trocaOcupada) return;
  trocaOcupada = true; trocaMsg = '';
  desenharTroca();
  try {
    const r = await trocaApi(acao, { ...corpo });
    trocaDados = { candidatos: (trocaDados && trocaDados.candidatos) || [], troca: r.troca || null };
    trocaAplicarConclusao();
    if (acao !== 'oferta') trocaMenu = false;
    trocaSel = null;
  } catch (e) {
    trocaMsg = e.message;
    try { trocaDados = await trocaApi(); trocaAplicarConclusao(); } catch { /* mantém a visão anterior */ }
  } finally {
    trocaOcupada = false;
    desenharTroca();
  }
}

// Menu "+": o que o Jogador ainda pode pôr na oferta (itens, munição e Moedas que sobram).
function trocaMenuOferta(t) {
  const d = fichaAtual.dados;
  const jaItem = new Set(t.eu.oferta.filter((o) => o.tipo === 'item').map((o) => o.indice));
  const jaMun = (id) => t.eu.oferta.filter((o) => o.tipo === 'municao' && o.municao === id).reduce((s, o) => s + o.qtd, 0);
  const jaMoedas = t.eu.oferta.filter((o) => o.tipo === 'moedas').reduce((s, o) => s + o.qtd, 0);
  const linhas = [];
  d.itens.forEach((it, indice) => {
    if (jaItem.has(indice) || it.deClasse) return; // Item de Classe não se troca
    linhas.push(h('li', { class: 'bau-linha' },
      h('span', {}, it.nome, h('small', { class: 'dica' }, ` · ${REGRAS.espacosDoItem(it)} Esp.`)),
      h('button', { type: 'button', class: 'botao pequeno primario', disabled: trocaOcupada, onclick: () => trocaFazer('oferta', { id: t.id, acao: 'adicionar', tipo: 'item', indice, nome: it.nome }) }, 'Oferecer')));
  });
  const pilha = (chave, nome, total, tipo, extra) => {
    if (total < 1) return;
    if (!(trocaQuantidades[chave] >= 1 && trocaQuantidades[chave] <= total)) trocaQuantidades[chave] = total;
    linhas.push(h('li', { class: 'bau-linha' },
      h('span', {}, `${nome} (${total})`),
      h('input', { type: 'number', class: 'bau-qtd', min: '1', max: String(total), value: trocaQuantidades[chave], 'aria-label': 'Quantidade de ' + nome,
        oninput: (e) => { trocaQuantidades[chave] = Math.max(1, Math.min(total, Math.trunc(Number(e.target.value)) || 1)); } }),
      h('button', { type: 'button', class: 'botao pequeno primario', disabled: trocaOcupada, onclick: () => trocaFazer('oferta', { id: t.id, acao: 'adicionar', tipo, qtd: trocaQuantidades[chave], ...extra }) }, 'Oferecer')));
  };
  for (const m of ARSENAL.MUNICOES) pilha('mun-' + m.id, m.nome, (d.municoes[m.id] || 0) - jaMun(m.id), 'municao', { municao: m.id });
  pilha('moedas', 'Moedas Antigas', d.moedas - jaMoedas, 'moedas', {});
  return h('div', { class: 'bau-menu', id: 'troca-menu' },
    h('div', { class: 'balao-topo' }, h('strong', {}, 'Oferecer na troca'),
      h('button', { type: 'button', class: 'botao pequeno', onclick: () => { trocaMenu = false; desenharTroca(); } }, 'Voltar')),
    linhas.length ? h('ul', { class: 'lista' }, ...linhas) : h('p', { class: 'dica' }, 'Não há mais nada para oferecer.'));
}

const trocaBlocos = (oferta, proprio) => oferta.map((o) => h('button', { type: 'button', class: 'bloco' + (proprio && trocaSel === o.id ? ' selecionado' : ''), title: o.nome, 'data-id': o.id,
  onclick: proprio ? () => { trocaSel = trocaSel === o.id ? null : o.id; desenharTroca(); } : undefined, disabled: !proprio },
  h('span', { class: 'bloco-nome' }, o.nome), h('span', { class: 'bloco-esp' }, `${o.espacos} Esp.`)));

function trocaCorpo(t) {
  const aviso = trocaMsg ? h('p', { class: 'mensagem erro', id: 'troca-aviso' }, trocaMsg) : null;
  const cancelar = (rotulo) => h('button', { type: 'button', id: 'troca-cancelar', class: 'botao pequeno perigo', disabled: trocaOcupada, onclick: () => trocaFazer('cancelar', { id: t.id }) }, rotulo);
  const fechar = h('button', { type: 'button', id: 'troca-ok', class: 'botao primario', onclick: fecharTroca }, 'Fechar');

  if (!t) {
    const lista = (trocaDados && trocaDados.candidatos) || [];
    return [h('h3', {}, 'Com quem deseja trocar?'),
      lista.length ? h('ul', { class: 'lista', id: 'troca-candidatos' }, ...lista.map((c) => h('li', { class: 'bau-linha', 'data-usuario': c.usuario },
        h('span', {}, c.personagem, h('small', { class: 'dica' }, ` · ${c.usuario}`)),
        h('button', { type: 'button', class: 'botao pequeno primario', disabled: c.ocupado || trocaOcupada,
          onclick: () => trocaFazer('convidar', { fichaId: fichaAtual.id, alvoUsuario: c.usuario, alvoFichaId: c.fichaId }) }, c.ocupado ? 'Em troca' : 'Convidar'))))
        : h('p', { class: 'dica' }, 'Nenhum outro personagem ativo nesta Mesa.'),
      aviso];
  }
  if (t.estado === 'pedido') {
    if (t.sou === 'a') return [h('p', { id: 'troca-espera' }, `Convite enviado a ${t.outro.personagem}. Aguardando a resposta…`), cancelar('Cancelar convite'), aviso];
    return [h('p', { id: 'troca-convite' }, `${t.outro.personagem} (${t.outro.usuario}) quer trocar itens com ${t.eu.personagem}.`),
      h('div', { class: 'bau-acao' },
        h('button', { type: 'button', id: 'troca-aceitar', class: 'botao primario', disabled: trocaOcupada, onclick: () => trocaFazer('responder', { id: t.id, aceitar: true }) }, 'Aceitar'),
        h('button', { type: 'button', id: 'troca-recusar', class: 'botao', disabled: trocaOcupada, onclick: () => trocaFazer('responder', { id: t.id, aceitar: false }) }, 'Recusar')), aviso];
  }
  if (t.estado === 'aberta') {
    if (!fichaAtual || fichaAtual.id !== t.eu.fichaId) {
      return [h('p', { id: 'troca-outra-ficha' }, `Esta troca é do personagem ${t.eu.personagem}. Abra a Ficha dele para participar.`), cancelar('Cancelar troca'), aviso];
    }
    if (trocaMenu) return [trocaMenuOferta(t), aviso];
    const blocosEu = trocaBlocos(t.eu.oferta, true);
    blocosEu.push(h('button', { type: 'button', id: 'troca-mais', class: 'bloco bloco-vazio', 'aria-label': 'Oferecer item', onclick: () => { trocaMenu = true; desenharTroca(); } }, '+'));
    const sel = t.eu.oferta.find((o) => o.id === trocaSel);
    const semE = t.semEspaco || {};
    const vazio = t.eu.oferta.length + t.outro.oferta.length === 0;
    return [
      h('div', { class: 'troca-colunas' },
        h('div', { class: 'troca-coluna', id: 'troca-minha' }, h('h3', {}, `Você oferece (${t.eu.personagem})`), h('div', { class: 'grade-espacos' }, ...blocosEu),
          sel ? h('div', { class: 'bau-acao' }, h('strong', {}, sel.nome),
            h('button', { type: 'button', id: 'troca-tirar', class: 'botao pequeno', disabled: trocaOcupada, onclick: () => trocaFazer('oferta', { id: t.id, acao: 'remover', ofertaId: sel.id }) }, 'Tirar da oferta')) : null),
        h('div', { class: 'troca-coluna', id: 'troca-dele' }, h('h3', {}, `${t.outro.personagem} oferece`),
          t.outro.oferta.length ? h('div', { class: 'grade-espacos' }, ...trocaBlocos(t.outro.oferta, false)) : h('p', { class: 'dica' }, 'Ainda não ofereceu nada.'))),
      semE.eu ? h('p', { class: 'mensagem erro', id: 'troca-sem-espaco' }, 'Falta Espaço no seu Inventário para receber os itens. Libere Espaços ou ajuste a oferta.') : null,
      semE.outro ? h('p', { class: 'mensagem erro', id: 'troca-sem-espaco-dele' }, `Falta Espaço no Inventário de ${t.outro.personagem} para receber os itens.`) : null,
      h('p', { class: 'dica', id: 'troca-estado' }, (t.eu.confirmou ? 'Você confirmou. ' : '') + (t.outro.confirmou ? `${t.outro.personagem} confirmou.` : `Aguardando ${t.outro.personagem} confirmar.`)),
      h('div', { class: 'bau-acao' },
        t.eu.confirmou
          ? h('button', { type: 'button', id: 'troca-desfazer', class: 'botao', disabled: trocaOcupada, onclick: () => trocaFazer('confirmar', { id: t.id, confirmar: false }) }, 'Desfazer confirmação')
          : h('button', { type: 'button', id: 'troca-confirmar', class: 'botao primario', disabled: trocaOcupada || vazio || !!semE.eu || !!semE.outro, onclick: () => trocaFazer('confirmar', { id: t.id, versao: t.versao }) }, 'Confirmar troca'),
        cancelar('Cancelar troca')),
      aviso];
  }
  if (t.estado === 'concluida') {
    return [h('p', { id: 'troca-concluida' }, 'Troca concluída. Suas Fichas foram salvas.'),
      h('p', { class: 'dica' }, 'Você deu: ' + (t.eu.oferta.map((o) => o.nome).join(', ') || 'nada') + '. Você recebeu: ' + (t.outro.oferta.map((o) => o.nome).join(', ') || 'nada') + '.'), fechar];
  }
  return [h('p', { id: 'troca-fim' }, t.motivo || 'A troca foi encerrada.'), fechar];
}

function desenharTroca() {
  if (!trocaAberta) return;
  let fundo = document.getElementById('troca-popup');
  if (!fundo) {
    fundo = h('div', { id: 'troca-popup', class: 'exame-fundo bau-popup troca-popup', onclick: (e) => { if (e.target === e.currentTarget) fecharTroca(); } });
    document.body.append(fundo);
  }
  const topo = h('div', { class: 'balao-topo' }, h('strong', {}, 'Troca entre Jogadores'),
    h('button', { type: 'button', id: 'troca-fechar', class: 'botao pequeno', onclick: fecharTroca }, 'Fechar'));
  const corpo = trocaDados ? trocaCorpo(trocaDados.troca) : [h('p', { class: 'dica' }, trocaMsg || 'Carregando…')];
  fundo.replaceChildren(h('div', { class: 'exame', role: 'dialog', 'aria-label': 'Troca entre Jogadores' }, topo, ...corpo.filter(Boolean)));
}

// Aviso fixo no alto da tela quando alguém convida este Jogador e a janela da troca está fechada.
function trocaAviso(t) {
  const velho = document.getElementById('aviso-troca');
  if (velho) velho.remove();
  if (!t) return;
  const aviso = h('div', { id: 'aviso-troca', class: 'aviso-troca', role: 'alert' },
    h('span', {}, `${t.outro.personagem} quer trocar itens com ${t.eu.personagem}.`),
    h('button', { type: 'button', id: 'aviso-troca-abrir', class: 'botao pequeno primario', onclick: async () => {
      aviso.remove();
      if ((!fichaAtual || fichaAtual.id !== t.eu.fichaId) && estado.tela === 'mesa' && typeof abrirEditorFicha === 'function') await abrirEditorFicha(t.eu.fichaId);
      abrirTroca();
    } }, 'Responder'),
    h('button', { type: 'button', class: 'botao pequeno', 'aria-label': 'Dispensar aviso', onclick: () => aviso.remove() }, '✕'));
  document.body.append(aviso);
}

async function aoEventoDeTroca(dados) {
  if (dados.id !== estado.mesaId) return;
  if (trocaAberta) { if (!trocaOcupada) recarregarTroca(); return; }
  try {
    trocaDados = await trocaApi();
  } catch { return; }
  const t = trocaDados.troca;
  if (!t) { trocaAviso(null); return; }
  if (t.estado === 'pedido' && t.sou === 'b') trocaAviso(t);
  else {
    trocaAviso(null);
    if (t.estado === 'concluida') { trocaAplicarConclusao(); trocaAberta = true; trocaMenu = false; desenharTroca(); return; } // mostra o resultado
    if (t.estado !== 'pedido' && t.estado !== 'aberta') trocaApi('dispensar').catch(() => {});
  }
  trocaDados = null;
}
