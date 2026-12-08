'use strict';
/*
 * Baú Compartilhado (cliente). Carregado depois de inventario-ui.js e antes de app.js.
 *   - Jogador: botão "Baú Compartilhado" abaixo do Inventário (Ficha Ativa) → pede acesso ao Mestre → popup com os blocos
 *     do Baú, "+" para enviar itens do Inventário e "Retirar" nos itens do Baú. Quem troca os itens é o servidor.
 *   - Mestre: cartão no Painel (pedidos e permissões, Fechar Baú, itens exclusivos/infinitos, histórico).
 * Nomes globais deste arquivo começam com `bau`. Evento SSE `bau` chama `aoEventoDeBau`.
 */

let bauAberto = false;        // popup do Jogador aberto?
let bauDados = null;          // última visão do servidor (Jogador)
let bauSelecionado = null;    // entrada do Baú com o botão "Retirar" visível
let bauMenuEnviar = false;    // menu "+" (enviar do Inventário) aberto
let bauMensagem = '';         // aviso dentro do popup
let bauOcupado = false;
const bauQuantidades = {};    // munição/Moedas: quanto enviar (chave do menu)
let bauQtdRetirar = null;     // munição/Moedas: quanto retirar da pilha selecionada

const bauHora = (iso) => { try { return new Date(iso).toLocaleTimeString('pt-BR'); } catch { return ''; } };

function bauApi(acao, corpo) {
  const base = '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/bau';
  return apiMesas(acao ? base + '/' + acao : base, acao ? 'POST' : 'GET', acao ? (corpo || {}) : undefined);
}

/* ---------- Jogador ---------- */

// Botão largo abaixo do Inventário (só em Ficha Ativa, ligada ao servidor).
function botaoBau() {
  if (!fichaAtual || fichaAtual.estado !== 'ativa' || estado.modo !== 'local' || !estado.mesaId) return null;
  return h('button', { type: 'button', id: 'btn-bau', class: 'botao largo', onclick: abrirBau }, 'Baú Compartilhado');
}

async function abrirBau() {
  clearTimeout(timerSalvarJogo);
  await salvarFichaAgora(); // o servidor troca itens da Ficha salva: guarda a última edição antes
  bauAberto = true; bauDados = null; bauSelecionado = null; bauMenuEnviar = false; bauMensagem = '';
  desenharBau();
  try { bauDados = (await bauApi('pedir', { personagem: fichaAtual.dados.nome })).bau; } catch (e) { bauMensagem = e.message; }
  desenharBau();
}

function fecharBau() {
  bauAberto = false;
  const e = document.getElementById('bau-popup');
  if (e) e.remove();
}

async function recarregarBau() {
  try { bauDados = (await bauApi()).bau; } catch (e) { bauMensagem = e.message; }
  if (bauSelecionado && !(bauDados.itens || []).some((i) => i.id === bauSelecionado)) bauSelecionado = null;
  desenharBau();
}

// Aplica a Ficha devolvida pelo servidor (o Inventário mudou lá) sem perder a posição da tela.
function bauAplicarFicha(dados) {
  fichaAtual.dados = REGRAS.normalizar(dados);
  fichaAtual.invBase = JSON.stringify([fichaAtual.dados.itens, fichaAtual.dados.moedas, fichaAtual.dados.municoes]);
  calc = REGRAS.calcular(fichaAtual.dados);
  if (typeof limparAtaques === 'function') limparAtaques();
  invSelecionado = null; invBalao = null;
  atualizarBarraSuperior();
  redesenhar();
}

async function bauFazer(acao, corpo) {
  if (bauOcupado) return;
  bauOcupado = true; bauMensagem = '';
  desenharBau();
  clearTimeout(timerSalvarJogo);
  try {
    const r = await bauApi(acao, { fichaId: fichaAtual.id, ...corpo });
    bauDados = r.bau;
    bauAplicarFicha(r.ficha);
    bauSelecionado = null;
    bauMenuEnviar = acao === 'enviar' ? bauMenuEnviar : false;
  } catch (e) {
    bauMensagem = e.message;
    try { bauDados = (await bauApi()).bau; } catch { /* mantém a visão anterior */ }
  } finally {
    bauOcupado = false;
    desenharBau();
  }
}

function bauMenuDeEnvio() {
  const d = fichaAtual.dados;
  const linhas = [];
  d.itens.forEach((it, indice) => {
    if (it.deClasse) return; // Item de Classe não se guarda no Baú
    linhas.push(h('li', { class: 'bau-linha' },
      h('span', {}, it.nome, h('small', { class: 'dica' }, ` · ${REGRAS.espacosDoItem(it)} Esp.`)),
      h('button', { type: 'button', class: 'botao pequeno primario', disabled: bauOcupado, onclick: () => bauFazer('enviar', { tipo: 'item', indice, nome: it.nome }) }, 'Enviar')));
  });
  const pilha = (chave, nome, total, tipo, extra) => {
    if (!(bauQuantidades[chave] >= 1 && bauQuantidades[chave] <= total)) bauQuantidades[chave] = total;
    linhas.push(h('li', { class: 'bau-linha' },
      h('span', {}, `${nome} (${total})`),
      h('input', { type: 'number', class: 'bau-qtd', min: '1', max: String(total), value: bauQuantidades[chave], 'aria-label': 'Quantidade de ' + nome,
        oninput: (e) => { bauQuantidades[chave] = Math.max(1, Math.min(total, Math.trunc(Number(e.target.value)) || 1)); } }),
      h('button', { type: 'button', class: 'botao pequeno primario', disabled: bauOcupado, onclick: () => bauFazer('enviar', { tipo, qtd: bauQuantidades[chave], ...extra }) }, 'Enviar')));
  };
  for (const m of ARSENAL.MUNICOES) if ((d.municoes[m.id] || 0) > 0) pilha('mun-' + m.id, m.nome, d.municoes[m.id], 'municao', { municao: m.id });
  if (d.moedas > 0) pilha('moedas', 'Moedas Antigas', d.moedas, 'moedas', {});
  return h('div', { class: 'bau-menu' },
    h('div', { class: 'balao-topo' }, h('strong', {}, 'Enviar ao Baú'),
      h('button', { type: 'button', class: 'botao pequeno', onclick: () => { bauMenuEnviar = false; desenharBau(); } }, 'Voltar')),
    linhas.length ? h('ul', { class: 'lista' }, ...linhas) : h('p', { class: 'dica' }, 'Seu Inventário está vazio.'));
}

function desenharBau() {
  if (!bauAberto) return;
  let fundo = document.getElementById('bau-popup');
  if (!fundo) {
    fundo = h('div', { id: 'bau-popup', class: 'exame-fundo bau-popup', onclick: (e) => { if (e.target === e.currentTarget) fecharBau(); } });
    document.body.append(fundo);
  }
  const topo = h('div', { class: 'balao-topo' }, h('strong', {}, 'Baú Compartilhado'),
    h('button', { type: 'button', id: 'bau-fechar', class: 'botao pequeno', onclick: fecharBau }, 'Fechar'));
  const corpo = [topo];
  const acesso = bauDados && bauDados.acesso;
  const aviso = bauMensagem ? h('p', { class: 'mensagem erro', id: 'bau-aviso' }, bauMensagem) : null;

  if (!bauDados) {
    corpo.push(h('p', { class: 'dica' }, bauMensagem ? '' : 'Pedindo acesso ao Mestre…'), aviso);
  } else if (acesso === 'pendente') {
    corpo.push(h('p', { id: 'bau-espera' }, 'Pedido enviado. Aguardando o Mestre permitir o acesso ao Baú…'), aviso);
  } else if (acesso !== 'permitido') {
    const texto = acesso === 'negado' ? 'O Mestre não permitiu o acesso ao Baú agora.' : 'O Mestre fechou o Baú Compartilhado.';
    corpo.push(h('p', { id: 'bau-negado' }, texto),
      h('button', { type: 'button', id: 'bau-pedir', class: 'botao primario', onclick: async () => {
        try { bauDados = (await bauApi('pedir', { personagem: fichaAtual.dados.nome })).bau; bauMensagem = ''; } catch (e) { bauMensagem = e.message; }
        desenharBau();
      } }, 'Pedir acesso de novo'), aviso);
  } else if (bauMenuEnviar) {
    corpo.push(bauMenuDeEnvio(), aviso);
  } else {
    const u = bauDados.ultima;
    corpo.push(h('p', { class: 'dica', id: 'bau-ultima' }, u ? `Última alteração ${bauHora(u.quando)}: ${u.texto}` : 'O Baú ainda não foi usado.'));
    const blocos = bauDados.itens.map((i) => h('button', { type: 'button', class: 'bloco' + (bauSelecionado === i.id ? ' selecionado' : ''), 'data-id': i.id,
      title: i.nome, onclick: () => { bauSelecionado = bauSelecionado === i.id ? null : i.id; bauQtdRetirar = null; desenharBau(); } },
      h('span', { class: 'bloco-nome' }, i.nome), h('span', { class: 'bloco-esp' }, `${i.espacos} Esp.`)));
    blocos.push(h('button', { type: 'button', id: 'bau-mais', class: 'bloco bloco-vazio', 'aria-label': 'Enviar ao Baú', onclick: () => { bauMenuEnviar = true; desenharBau(); } }, '+'));
    corpo.push(h('div', { class: 'grade-espacos' }, ...blocos));
    const sel = bauDados.itens.find((i) => i.id === bauSelecionado);
    if (sel) {
      const pilhaSel = sel.tipo !== 'item' && sel.qtd > 1;
      if (!pilhaSel) bauQtdRetirar = null;
      else if (!(bauQtdRetirar >= 1 && bauQtdRetirar <= sel.qtd)) bauQtdRetirar = sel.qtd;
      const mudarQtd = (v) => { bauQtdRetirar = Math.max(1, Math.min(sel.qtd, Math.trunc(Number(v)) || 1)); desenharBau(); };
      corpo.push(h('div', { class: 'bau-acao', id: 'bau-acao' }, h('strong', {}, sel.nome),
        h('button', { type: 'button', id: 'bau-retirar', class: 'botao pequeno primario', disabled: bauOcupado,
          onclick: () => bauFazer('retirar', { entradaId: sel.id, ...(pilhaSel ? { qtd: bauQtdRetirar } : {}) }) }, 'Retirar')));
      if (pilhaSel) {
        corpo.push(h('div', { class: 'bau-acao bau-qtd-retirar', id: 'bau-qtd-retirar' },
          h('span', {}, 'Quanto retirar?'),
          h('span', { class: 'bau-qtd-controle' },
            h('button', { type: 'button', class: 'botao pequeno', id: 'bau-qtd-menos', 'aria-label': 'Retirar menos', onclick: () => mudarQtd(bauQtdRetirar - 1) }, '−'),
            h('input', { type: 'number', id: 'bau-qtd-campo', class: 'bau-qtd', min: '1', max: String(sel.qtd), value: bauQtdRetirar, 'aria-label': 'Quantidade a retirar',
              onchange: (e) => mudarQtd(e.target.value) }),
            h('button', { type: 'button', class: 'botao pequeno', id: 'bau-qtd-mais', 'aria-label': 'Retirar mais', onclick: () => mudarQtd(bauQtdRetirar + 1) }, '+')),
          h('small', { class: 'dica', id: 'bau-qtd-espacos' }, `de ${sel.qtd} · ocupa ${Math.ceil(bauQtdRetirar / (sel.porEspaco || 1))} Esp.`)));
      }
    }
    corpo.push(aviso);
  }
  fundo.replaceChildren(h('div', { class: 'exame', role: 'dialog', 'aria-label': 'Baú Compartilhado' }, ...corpo.filter(Boolean)));
}

/* ---------- Mestre ---------- */

let bauMestreSel = null; // entrada selecionada no cartão do Mestre (para Remover)

function cartaoBauMestre(m) {
  const lista = h('div', { id: 'bau-mestre-lista' }, h('p', { class: 'dica' }, 'Carregando o Baú…'));
  const cartao = h('div', { id: 'cartao-bau-mestre', class: 'cartao' },
    h('h2', {}, 'Baú Compartilhado'),
    lista,
    bauFormularioMestre(),
    h('h3', {}, 'Histórico (últimas 3 movimentações)'),
    h('ul', { class: 'lista bau-historico', id: 'bau-mestre-historico' }),
    h('p', { class: 'dica' }, 'O registro completo fica salvo no servidor, na pasta servidor/dados/logs (um arquivo por login do Mestre).'));
  atualizarCartaoBauMestre();
  return cartao;
}

async function atualizarCartaoBauMestre() {
  let bau;
  try { bau = (await bauApi()).bau; } catch (e) { const l = document.getElementById('bau-mestre-lista'); if (l) l.replaceChildren(h('p', { class: 'mensagem erro' }, e.message)); return; }
  const alvo = document.getElementById('bau-mestre-lista');
  if (alvo) alvo.replaceChildren(...bauListaMestre(bau));
  const hist = document.getElementById('bau-mestre-historico');
  if (hist) hist.replaceChildren(...bau.historico.slice(0, 3).map((x) => h('li', {}, h('small', { class: 'dica' }, bauHora(x.quando) + ' · '), x.texto)));
}

async function bauMestreFazer(acao, corpo) {
  try { await bauApi(acao, corpo); } catch (e) { const l = document.getElementById('bau-mestre-msg'); if (l) { l.hidden = false; l.textContent = e.message; } return; }
  bauMestreSel = null;
  atualizarCartaoBauMestre();
}

function bauListaMestre(bau) {
  const rotuloEstado = { pendente: 'pedindo acesso', permitido: 'permitido', negado: 'negado' };
  const pedidos = bau.permissoes.length
    ? h('ul', { class: 'lista', id: 'bau-pedidos' }, ...bau.permissoes.map((p) => h('li', { class: 'linha-jogador', 'data-usuario': p.usuario },
        h('div', {}, h('span', { class: 'nome' }, p.personagem ? `${p.personagem} (${p.usuario})` : p.usuario),
          h('span', { class: 'mesa-info' }, p.estado === 'pendente' ? ` — Personagem ${p.personagem || p.usuario} está tentando acessar o Baú, deseja permitir?` : ' — ' + (rotuloEstado[p.estado] || p.estado) + ' · ' + bauHora(p.quando))),
        h('span', { class: 'acoes' },
          p.estado !== 'permitido' ? h('button', { type: 'button', class: 'botao pequeno primario', 'data-acao': 'permitir', onclick: () => bauMestreFazer('decidir', { usuario: p.usuario, permitir: true }) }, 'Permitir') : null,
          p.estado === 'pendente' ? h('button', { type: 'button', class: 'botao pequeno', 'data-acao': 'negar', onclick: () => bauMestreFazer('decidir', { usuario: p.usuario, permitir: false }) }, 'Negar') : null,
          p.estado === 'permitido' ? h('button', { type: 'button', class: 'botao pequeno', 'data-acao': 'revogar', onclick: () => bauMestreFazer('decidir', { usuario: p.usuario, permitir: false }) }, 'Revogar') : null))))
    : h('p', { class: 'dica' }, 'Nenhum Jogador pediu acesso ao Baú ainda.');
  const fecharBotao = h('button', { type: 'button', id: 'bau-fechar-todos', class: 'botao perigo largo', disabled: bau.permissoes.length === 0,
    onclick: () => { if (window.confirm('Revogar o acesso de todos os Jogadores e limpar a lista de pedidos?')) bauMestreFazer('fechar'); } }, 'Fechar Baú Compartilhado');
  const blocos = bau.itens.map((i) => h('button', { type: 'button', class: 'bloco' + (bauMestreSel === i.id ? ' selecionado' : '') + (i.infinito ? ' bloco-infinito' : ''), title: i.nome, 'data-id': i.id,
    onclick: () => { bauMestreSel = bauMestreSel === i.id ? null : i.id; atualizarCartaoBauMestre(); } },
    h('span', { class: 'bloco-nome' }, i.nome), h('span', { class: 'bloco-esp' }, (i.infinito ? '∞ · ' : '') + `${i.espacos} Esp.`)));
  const sel = bau.itens.find((i) => i.id === bauMestreSel);
  return [
    h('h3', {}, 'Pedidos e permissões'), pedidos, fecharBotao,
    h('h3', {}, `Conteúdo do Baú (${bau.itens.length})`),
    bau.itens.length ? h('div', { class: 'grade-espacos', id: 'bau-mestre-grade' }, ...blocos) : h('p', { class: 'dica' }, 'O Baú está vazio.'),
    sel ? h('div', { class: 'bau-acao' }, h('strong', {}, sel.nome + (sel.infinito ? ' (infinito)' : '') + (sel.por ? ' · de ' + sel.por : '')),
      h('button', { type: 'button', id: 'bau-remover', class: 'botao pequeno perigo', onclick: () => bauMestreFazer('remover', { entradaId: sel.id }) }, 'Remover')) : null,
  ].filter(Boolean);
}

// Formulário fixo (não é redesenhado a cada evento, para não apagar o que o Mestre está digitando).
function bauFormularioMestre() {
  const tipo = h('select', { id: 'bau-tipo', 'aria-label': 'Tipo' },
    h('option', { value: 'catalogo' }, 'Item do catálogo'), h('option', { value: 'livre' }, 'Item livre'), h('option', { value: 'mestre' }, 'Item criado por mim'),
    h('option', { value: 'municao' }, 'Munição'), h('option', { value: 'moedas' }, 'Moedas Antigas'));
  const catalogo = h('select', { id: 'bau-catalogo', 'aria-label': 'Item do catálogo' },
    ...ARSENAL.CATEGORIAS.map((c) => h('optgroup', { label: c.nome }, ...c.itens.map((i) => h('option', { value: i.id }, i.nome)))));
  const meusItens = h('select', { id: 'bau-meus-itens', 'aria-label': 'Item criado por mim' });
  const nome = h('input', { id: 'bau-nome', type: 'text', maxlength: '60', placeholder: 'Nome do item', 'aria-label': 'Nome do item' });
  const espacos = h('input', { id: 'bau-espacos', type: 'number', min: '0', max: '20', value: '1', 'aria-label': 'Espaços' });
  const municao = h('select', { id: 'bau-municao', 'aria-label': 'Munição' }, ...ARSENAL.MUNICOES.map((m) => h('option', { value: m.id }, m.nome)));
  const qtd = h('input', { id: 'bau-quantidade', type: 'number', min: '1', max: '9999', value: '30', 'aria-label': 'Quantidade por retirada' });
  const infinito = h('input', { id: 'bau-infinito', type: 'checkbox' });
  const msg = h('p', { id: 'bau-mestre-msg', class: 'mensagem erro', hidden: true });
  // Campos soltos numa grade de 2 colunas (os ocultos saem do fluxo e os demais encaixam lado a lado).
  const dicaMeus = h('p', { class: 'dica largura-total' }, 'O Jogador recebe uma cópia (nome, texto e imagem). Depois de retirado, o item é dele: editar ou apagar o original não muda a cópia.');
  const linhaQtd = h('div', { hidden: true, title: 'Quantidade (por retirada, se infinito)' }, qtd);
  const linhaInf = h('label', { class: 'bau-infinito', title: 'Nunca acaba; só você vê esta marca' }, infinito, ' Infinito (só você vê)');
  const atualizar = () => {
    catalogo.hidden = tipo.value !== 'catalogo';
    nome.hidden = espacos.hidden = tipo.value !== 'livre';
    meusItens.hidden = dicaMeus.hidden = tipo.value !== 'mestre';
    if (tipo.value === 'mestre') { // lista os itens da aba "Itens" do Painel (atualiza a cada vez que o tipo é escolhido)
      const itens = (typeof conteudoMestre !== 'undefined' && Array.isArray(conteudoMestre.itens)) ? conteudoMestre.itens : [];
      meusItens.replaceChildren(...(itens.length ? itens.map((i) => h('option', { value: String(i.id) }, i.nome)) : [h('option', { value: '' }, '(nenhum item criado na aba Itens)')]));
    }
    municao.hidden = tipo.value !== 'municao';
    linhaQtd.hidden = !['municao', 'moedas'].includes(tipo.value);
    linhaInf.hidden = tipo.value === 'moedas';
  };
  tipo.addEventListener('change', atualizar);
  const adicionar = () => {
    msg.hidden = true;
    let corpo;
    if (tipo.value === 'catalogo') {
      const i = ARSENAL.itemPorId(catalogo.value);
      corpo = { tipo: 'item', item: { nome: i.nome, espacos: i.espacos, ref: i.id } };
    } else if (tipo.value === 'mestre') {
      const i = (conteudoMestre.itens || []).find((x) => String(x.id) === meusItens.value);
      if (!i) { msg.textContent = 'Crie um item na aba Itens do Painel primeiro.'; msg.hidden = false; return; }
      corpo = { tipo: 'item', item: { nome: i.nome, espacos: Number(i.espacos) || 0, especial: { origemId: String(i.id), categoria: i.categoria, descricao: i.descricao, efeito: i.efeito, imagemUrl: i.imagemUrl } } };
    } else if (tipo.value === 'livre') corpo = { tipo: 'item', item: { nome: nome.value.trim(), espacos: Number(espacos.value) } };
    else if (tipo.value === 'municao') corpo = { tipo: 'municao', municao: municao.value, qtd: Number(qtd.value) };
    else corpo = { tipo: 'moedas', qtd: Number(qtd.value) };
    if (tipo.value !== 'moedas') corpo.infinito = infinito.checked;
    bauMestreFazer('adicionar', corpo);
  };
  atualizar();
  return h('div', { id: 'bau-formulario' },
    h('h3', {}, 'Colocar item exclusivo no Baú'),
    h('div', { class: 'lado-a-lado' },
      tipo, catalogo, nome, espacos, meusItens, municao, dicaMeus, linhaQtd, linhaInf,
      h('button', { type: 'button', id: 'bau-adicionar', class: 'botao pequeno primario', onclick: adicionar }, 'Colocar no Baú')),
    msg);
}

/* ---------- Evento SSE ---------- */

function aoEventoDeBau(dados) {
  if (dados.id !== estado.mesaId) return;
  if (bauAberto && !bauOcupado) recarregarBau();
  if (document.getElementById('bau-mestre-lista')) atualizarCartaoBauMestre();
}

/* ---------- Backup da Mesa (Mestre): Exportar Mesa / Importar Mesa ---------- */

// Cartão no Painel do Mestre. O arquivo leva anotações, encontros, documentos, itens, mapas, anexos, Baú e progressão da Mesa.
let backupUltimoAviso = null;
function cartaoBackupMesa() {
  const aviso = h('p', { id: 'backup-msg', class: 'mensagem', hidden: true });
  // A Mesa pode ser redesenhada (eventos ao vivo); o aviso sobrevive guardado em `backupUltimoAviso`.
  const mostrar = (texto, tipo) => { aviso.hidden = false; aviso.className = 'mensagem ' + tipo; aviso.textContent = texto; };
  const dizer = (texto, tipo = 'info') => { backupUltimoAviso = { texto, tipo }; const vivo = document.getElementById('backup-msg'); mostrar(texto, tipo); if (vivo && vivo !== aviso) { vivo.hidden = false; vivo.className = aviso.className; vivo.textContent = texto; } };
  if (backupUltimoAviso) mostrar(backupUltimoAviso.texto, backupUltimoAviso.tipo);
  const seletor = h('input', { id: 'backup-arquivo', type: 'file', accept: '.json,application/json', hidden: true,
    onchange: (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) backupImportar(f, dizer); } });
  return h('div', { id: 'cartao-backup-mesa', class: 'cartao' },
    h('h2', {}, 'Backup da Mesa'),
    h('p', { class: 'dica' }, 'Guarda tudo o que é do Mestre: anotações, encontros, documentos, itens, mapas, anexos e o Baú Compartilhado. Fichas dos Jogadores e o combate em andamento não entram.'),
    h('div', { class: 'acoes' },
      h('button', { type: 'button', id: 'btn-exportar-mesa', class: 'botao', onclick: () => backupExportar(dizer) }, 'Exportar Mesa'),
      h('button', { type: 'button', id: 'btn-importar-mesa', class: 'botao discreto', onclick: () => seletor.click() }, 'Importar Mesa'),
      seletor),
    aviso);
}

async function backupExportar(dizer) {
  dizer('Preparando o arquivo…');
  try {
    const pacote = await buscar(estado.base + '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/exportar',
      { headers: { Authorization: 'Bearer ' + estado.token } }, 300000);
    const nome = (pacote.mesa?.nome || 'mesa').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'mesa';
    const data = new Date().toISOString().slice(0, 10);
    const url = URL.createObjectURL(new Blob([JSON.stringify(pacote)], { type: 'application/json' }));
    const a = h('a', { href: url, download: `mesa-${nome}-${data}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    dizer('Arquivo gerado. Guarde-o em local seguro (ele contém os anexos da Mesa).');
  } catch (e) { dizer(e.message, 'erro'); }
}

async function backupImportar(arquivo, dizer) {
  let pacote;
  try { pacote = JSON.parse(await arquivo.text()); } catch { dizer('Não consegui ler este arquivo.', 'erro'); return; }
  if (!pacote || pacote.ab !== 'mesa-ameaca-biologica') { dizer('Este não é um arquivo de Mesa (use o "Exportar Mesa").', 'erro'); return; }
  if (!confirm('Importar Mesa SUBSTITUI as anotações, encontros, documentos, itens, mapas e o Baú desta Mesa pelo conteúdo do arquivo. Deseja continuar?')) return;
  dizer('Importando…');
  try {
    const r = await buscar(estado.base + '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/importar', {
      method: 'POST', headers: { Authorization: 'Bearer ' + estado.token, 'Content-Type': 'application/json' }, body: JSON.stringify(pacote),
    }, 300000);
    dizer('Mesa importada (' + (r.anexos || 0) + ' anexo(s)).');
    if (typeof carregarConteudoMestre === 'function') carregarConteudoMestre(false);
    if (typeof atualizarCartaoBauMestre === 'function') atualizarCartaoBauMestre();
  } catch (e) { dizer(e.message, 'erro'); }
}

// Laboratório: cria uma Mesa nova a partir de um arquivo "Exportar Mesa" e importa o conteúdo nela.
async function importarMesaDoLaboratorio(arquivo) {
  const dizer = (texto, tipo = 'info') => mensagem($('msg-mesas'), texto, tipo);
  if (estado.modo !== 'local') { dizer('Conecte-se a um servidor local para importar uma Mesa.', 'aviso'); return; }
  let pacote;
  try { pacote = JSON.parse(await arquivo.text()); } catch { dizer('Não consegui ler este arquivo.', 'erro'); return; }
  if (!pacote || pacote.ab !== 'mesa-ameaca-biologica') { dizer('Este não é um arquivo de Mesa (use o "Exportar Mesa").', 'erro'); return; }
  const nome = String(pacote.mesa?.nome || 'Mesa importada').trim().slice(0, 40).padEnd(2, ' ');
  const nivel = Math.min(10, Math.max(1, Number(pacote.mesa?.limiteNivel) || 1));
  if (!confirm('Criar uma nova Mesa "' + nome.trim() + '" (até 5 jogadores, Nível ' + nivel + ') com o conteúdo deste arquivo? Você poderá mudar os limites no Painel.')) return;
  dizer('Criando a Mesa e importando…');
  let id = null;
  try {
    id = (await apiMesas('/api/mesas', 'POST', { nome, limiteJogadores: 5, limiteNivel: nivel })).id;
    const r = await buscar(estado.base + '/api/mesas/' + encodeURIComponent(id) + '/importar', {
      method: 'POST', headers: { Authorization: 'Bearer ' + estado.token, 'Content-Type': 'application/json' }, body: JSON.stringify(pacote),
    }, 300000);
    dizer('');
    await carregarMesas();
    abrirMesa(id);
    mensagem($('aviso-mesa'), 'Mesa importada (' + (r.anexos || 0) + ' anexo(s)). Convide os Jogadores pelo código ou QR Code.', 'info');
  } catch (e) {
    // Não deixa uma Mesa vazia pela metade.
    if (id) { try { await apiMesas('/api/mesas/' + encodeURIComponent(id) + '/encerrar', 'POST'); } catch {} carregarMesas(); }
    dizer(e.message, 'erro');
  }
}

/* ---------- Limpeza da Mesa (v0.17, Mestre) ---------- */

// Cada botão mostra o que será apagado e pede confirmação. Nada apaga sozinho; Fichas nunca entram.
let limpezaRelatorio = null;
let limpezaAviso = null;
const limpezaMB = (bytes) => (bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' MB';
function limpezaUrl(acao) { return estado.base + '/api/mesas/' + encodeURIComponent(estado.mesaId) + '/limpeza' + (acao ? '/' + acao : ''); }

async function limpezaProcurar() {
  try {
    limpezaRelatorio = await buscar(limpezaUrl(), { headers: { Authorization: 'Bearer ' + estado.token } });
  } catch (e) { limpezaAviso = { texto: e.message, tipo: 'erro' }; }
  const vivo = document.getElementById('cartao-limpeza-mesa');
  if (vivo) vivo.replaceWith(cartaoLimpezaMesa());
}

async function limpezaExecutar(acao, pergunta, resumo) {
  if (!confirm(pergunta)) return;
  try {
    const r = await buscar(limpezaUrl(acao), { method: 'POST', headers: { Authorization: 'Bearer ' + estado.token, 'Content-Type': 'application/json' }, body: '{}' });
    limpezaAviso = { texto: resumo(r), tipo: 'info' };
  } catch (e) { limpezaAviso = { texto: e.message, tipo: 'erro' }; }
  await limpezaProcurar();
}

function cartaoLimpezaMesa() {
  const rel = limpezaRelatorio;
  const linhas = [];
  if (rel) {
    const o = rel.orfaos, hb = rel.historicoBau, tr = rel.trocas;
    linhas.push(
      h('div', { class: 'limpeza-linha' },
        h('p', {}, o.quantidade ? `${o.quantidade} anexo(s) sem uso (${limpezaMB(o.bytes)}).` : 'Nenhum anexo sem uso.'),
        h('button', { type: 'button', id: 'limpeza-orfaos', class: 'botao pequeno perigo', disabled: !o.quantidade,
          onclick: () => limpezaExecutar('orfaos', `Apagar ${o.quantidade} anexo(s) que nenhum item, documento, mapa, Ficha ou Baú usa (${limpezaMB(o.bytes)})? Isso não pode ser desfeito.`, (r) => `${r.apagados} anexo(s) apagado(s) (${limpezaMB(r.bytes)}).`) }, 'Apagar anexos sem uso')),
      h('div', { class: 'limpeza-linha' },
        h('p', {}, hb.registros > hb.manter ? `O histórico do Baú tem ${hb.registros} registros; ficam os ${hb.manter} últimos.` : `Histórico do Baú: ${hb.registros} registro(s) (já está enxuto).`),
        h('button', { type: 'button', id: 'limpeza-historico', class: 'botao pequeno', disabled: hb.registros <= hb.manter,
          onclick: () => limpezaExecutar('historico-bau', `Apagar os registros antigos do histórico do Baú (ficam os ${hb.manter} últimos)? Os itens do Baú não são tocados.`, (r) => `${r.removidos} registro(s) removido(s).`) }, 'Limpar histórico do Baú')),
      h('div', { class: 'limpeza-linha' },
        h('p', {}, tr.paradas ? `${tr.paradas} troca(s) encerrada(s) ou parada(s).` : 'Nenhuma troca encerrada ou parada.'),
        h('button', { type: 'button', id: 'limpeza-trocas', class: 'botao pequeno', disabled: !tr.paradas,
          onclick: () => limpezaExecutar('trocas', 'Remover as trocas encerradas ou paradas? Trocas em andamento não são afetadas.', (r) => `${r.removidas} troca(s) removida(s).`) }, 'Limpar trocas')));
  }
  return h('div', { id: 'cartao-limpeza-mesa', class: 'cartao' },
    h('h2', {}, 'Limpeza da Mesa'),
    h('p', { class: 'dica' }, 'Nada é apagado sozinho: toque em "Procurar", veja o que seria liberado e confirme. Fichas nunca são limpas por aqui. Anexos enviados na última hora são poupados. Ao encerrar a Mesa, tudo dela já é apagado.'),
    h('div', { class: 'acoes' }, h('button', { type: 'button', id: 'limpeza-procurar', class: 'botao', onclick: limpezaProcurar }, rel ? 'Procurar de novo' : 'Procurar')),
    ...linhas,
    limpezaAviso ? h('p', { class: 'mensagem ' + limpezaAviso.tipo }, limpezaAviso.texto) : null);
}
