'use strict';
/*
 * Baú Compartilhado (um por Mesa). Guarda em dados/bau.json: { mesaId: { versao, atualizadoEm, itens, permissoes, historico } }.
 *   - Um só Baú para a Mesa; todas as trocas passam por aqui (o servidor atende um pedido por vez), então
 *     dois Jogadores nunca pegam o mesmo item. Cada alteração aumenta `versao` e grava o horário no `historico`.
 *   - Acesso individual: o Jogador pede, o Mestre permite ou nega (sem limite de pedidos). "Fechar" revoga todos.
 *   - Enviar/Retirar mexem na Ficha Ativa do Jogador pelo servidor (fichas.mexerNoInventario), de forma atômica.
 *   - Itens do Mestre ("exclusivos"): `infinito` não acaba quando alguém retira (ex.: munição); só o Mestre vê a marca.
 * Entradas: { id, tipo: 'item'|'municao'|'moedas', item?, municao?, qtd?, infinito?, por, quando }
 */
const crypto = require('crypto');
const REGRAS = require('../app/js/regras.js');
const ARSENAL = require('../app/js/dados-arsenal.js');

const mesmo = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const erro = (status, mensagem) => ({ ok: false, status, erro: mensagem });
const HISTORICO_MAX = 200;
const HISTORICO_PAINEL = 3; // últimas movimentações mostradas ao Mestre; o resto fica só no log do servidor
const ITENS_MAX = 500;

function criarBau({ carregar, salvar, infoMesa, fichas, logar }) {
  const dados = carregar() || {};
  const gravar = () => salvar(dados);

  function doBau(mesaId) {
    if (!dados[mesaId]) dados[mesaId] = { versao: 0, atualizadoEm: null, itens: [], permissoes: {}, historico: [] };
    return dados[mesaId];
  }

  // Cada movimento vai ao histórico curto (o Painel mostra só os últimos) e, inteiro, ao log do servidor (arquivo por login do Mestre).
  function registrar(mesaId, b, usuario, texto, publico = false) {
    const agora = new Date().toISOString();
    if (logar) { try { logar(mesaId, `${agora} | ${usuario} | ${texto}`); } catch { /* log é auxiliar: nunca derruba o Baú */ } }
    b.versao++;
    b.atualizadoEm = agora;
    b.historico.push({ quando: agora, usuario, texto, ...(publico ? { publico: true } : {}) });
    if (b.historico.length > HISTORICO_MAX) b.historico.splice(0, b.historico.length - HISTORICO_MAX);
  }

  // Nome e Espaços mostrados no bloco (o Jogador não vê descrição, só o nome).
  function rotulo(e) {
    if (e.tipo === 'item') return { nome: e.item.nome, espacos: REGRAS.espacosDoItem(e.item) };
    if (e.tipo === 'municao') {
      const m = ARSENAL.municaoPorId(e.municao);
      return { nome: `${m ? m.nome : e.municao} ×${e.qtd}`, espacos: m ? Math.ceil(e.qtd / m.porEspaco) : 1 };
    }
    return { nome: `Moedas Antigas ×${e.qtd}`, espacos: Math.ceil(e.qtd / 3) };
  }

  function acesso(mesaId, usuario) {
    const info = infoMesa(mesaId);
    if (!info) return { falha: erro(404, 'Mesa não encontrada ou encerrada.') };
    if (mesmo(info.mestre, usuario)) return { info, papel: 'mestre' };
    if (!info.aprovados.some((u) => mesmo(u, usuario))) return { falha: erro(403, 'Você não está aprovado nesta Mesa.') };
    return { info, papel: 'jogador' };
  }

  const permitidos = (b) => Object.values(b.permissoes).filter((p) => p.estado === 'permitido').map((p) => p.usuario);
  const todos = (info, b) => [info.mestre, ...permitidos(b)];

  function visao(b, papel, estadoDoJogador) {
    const itens = b.itens.map((e) => {
      const r = rotulo(e);
      const pilha = e.tipo === 'municao' ? { qtd: e.qtd, porEspaco: (ARSENAL.municaoPorId(e.municao) || { porEspaco: 1 }).porEspaco } : e.tipo === 'moedas' ? { qtd: e.qtd, porEspaco: 3 } : {};
      return { id: e.id, tipo: e.tipo, nome: r.nome, espacos: r.espacos, ...pilha, ...(papel === 'mestre' ? { infinito: !!e.infinito, por: e.por, quando: e.quando } : {}) };
    });
    const ult = b.historico[b.historico.length - 1] || null;
    // O Jogador só lê o texto de trocas feitas por Jogadores (não revela "infinito", decisões de acesso nem importações).
    const ultima = ult && (papel === 'mestre' ? ult : { quando: ult.quando, texto: ult.publico ? ult.texto : 'O Mestre alterou o Baú.' });
    const base = { versao: b.versao, atualizadoEm: b.atualizadoEm, ultima, itens };
    if (papel === 'mestre') {
      return { ...base, permissoes: Object.values(b.permissoes), historico: b.historico.slice(-HISTORICO_PAINEL).reverse() };
    }
    return { acesso: estadoDoJogador, ...(estadoDoJogador === 'permitido' ? base : {}) };
  }

  function estadoDe(b, usuario) {
    const p = b.permissoes[String(usuario).toLowerCase()];
    return p ? p.estado : 'nenhum';
  }

  function exigirPermitido(mesaId, usuario) {
    const a = acesso(mesaId, usuario);
    if (a.falha) return { falha: a.falha };
    const b = doBau(mesaId);
    if (a.papel === 'jogador' && estadoDe(b, usuario) !== 'permitido') return { falha: erro(403, 'O Mestre não liberou o Baú Compartilhado para você.') };
    return { ...a, b };
  }

  // Monta uma entrada validada (usada pelo Mestre e pela importação).
  function montarEntrada(corpo, por) {
    const tipo = corpo && corpo.tipo;
    const base = { id: crypto.randomUUID(), por, quando: new Date().toISOString(), ...(corpo.infinito ? { infinito: true } : {}) };
    if (tipo === 'item') {
      const ent = corpo.item && typeof corpo.item === 'object' ? corpo.item : {};
      const n = REGRAS.normalizar({ itens: [{ ...ent, equip: false, inicial: false, deOrigem: false }] }).itens[0];
      if (!n || !n.nome) return { erro: 'Dê um nome ao item.' };
      return { entrada: { ...base, tipo, item: n } };
    }
    if (tipo === 'municao') {
      if (!ARSENAL.municaoPorId(corpo.municao)) return { erro: 'Munição inválida.' };
      const qtd = Math.trunc(Number(corpo.qtd));
      if (!(qtd >= 1 && qtd <= 9999)) return { erro: 'Quantidade de munição inválida (1 a 9999).' };
      return { entrada: { ...base, tipo, municao: corpo.municao, qtd } };
    }
    if (tipo === 'moedas') {
      const qtd = Math.trunc(Number(corpo.qtd));
      if (!(qtd >= 1 && qtd <= 99)) return { erro: 'Quantidade de Moedas inválida (1 a 99).' };
      return { entrada: { ...base, tipo, qtd } };
    }
    return { erro: 'Tipo de entrada inválido.' };
  }

  return {
    // GET: Mestre vê tudo; Jogador vê o Baú só se estiver permitido (senão, só o estado do pedido).
    ver(mesaId, usuario) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      const b = doBau(mesaId);
      return { ok: true, status: 200, bau: visao(b, a.papel, estadoDe(b, usuario)), papel: a.papel };
    },

    // Jogador toca no botão do Baú: se ainda não está permitido, o pedido aparece no Painel do Mestre.
    pedir(mesaId, usuario, corpo) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      if (a.papel === 'mestre') return erro(409, 'O Mestre já tem acesso ao Baú.');
      const b = doBau(mesaId);
      const chave = String(usuario).toLowerCase();
      if (estadoDe(b, usuario) !== 'permitido') {
        b.permissoes[chave] = { usuario, personagem: String((corpo && corpo.personagem) || '').trim().slice(0, 40), estado: 'pendente', quando: new Date().toISOString() };
        gravar();
      }
      return { ok: true, status: 200, bau: visao(b, 'jogador', estadoDe(b, usuario)), avisar: [a.info.mestre] };
    },

    decidir(mesaId, usuario, alvo, permitir) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      if (a.papel !== 'mestre') return erro(403, 'Só o Mestre decide o acesso ao Baú.');
      const b = doBau(mesaId);
      const p = b.permissoes[String(alvo).toLowerCase()];
      if (!p) return erro(404, 'Não há pedido deste Jogador.');
      p.estado = permitir ? 'permitido' : 'negado';
      p.quando = new Date().toISOString();
      registrar(mesaId, b, usuario, `${permitir ? 'Permitiu' : 'Negou'} o acesso de ${p.usuario} ao Baú.`);
      gravar();
      return { ok: true, status: 200, bau: visao(b, 'mestre'), avisar: [a.info.mestre, p.usuario] };
    },

    // Fecha o Baú: revoga o acesso de todos e LIMPA a lista de pedidos e permissões (o conteúdo do Baú permanece).
    // Quem pedir de novo entra na lista outra vez; o Mestre libera um por vez.
    fechar(mesaId, usuario) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      if (a.papel !== 'mestre') return erro(403, 'Só o Mestre fecha o Baú.');
      const b = doBau(mesaId);
      const afetados = Object.values(b.permissoes);
      b.permissoes = {};
      registrar(mesaId, b, usuario, 'Fechou o Baú Compartilhado: acesso de todos os Jogadores revogado e lista de pedidos limpa.');
      gravar();
      return { ok: true, status: 200, bau: visao(b, 'mestre'), avisar: [a.info.mestre, ...afetados.map((p) => p.usuario)] };
    },

    // Jogador manda algo do Inventário para o Baú (sai da Ficha e entra no Baú no mesmo passo).
    enviar(mesaId, usuario, corpo) {
      const x = exigirPermitido(mesaId, usuario);
      if (x.falha) return x.falha;
      if (x.papel !== 'jogador') return erro(403, 'Só Jogadores enviam itens do próprio Inventário.');
      const { b } = x;
      if (b.itens.length >= ITENS_MAX) return erro(409, 'O Baú está cheio (500 entradas).');
      const tipo = corpo && corpo.tipo;
      const r = fichas.mexerNoInventario(mesaId, usuario, corpo && corpo.fichaId, (d) => {
        if (tipo === 'item') {
          const idx = Math.trunc(Number(corpo.indice));
          const it = d.itens[idx];
          if (!it || it.nome !== corpo.nome) return { erro: 'Seu Inventário mudou. Reabra o Baú e escolha de novo.' };
          if (!it.nome) return { erro: 'Dê um nome ao item antes de enviá-lo ao Baú.' };
          if (it.deClasse) return { erro: 'Item de Classe (Item Característico) não pode ser descartado nem guardado no Baú.' };
          d.itens.splice(idx, 1);
          const { inicial, deOrigem, ...limpo } = it; // no Baú o item deixa de ser "inicial"/"da Origem"
          return { extra: { tipo, item: { ...limpo, equip: false } } };
        }
        if (tipo === 'municao') {
          const m = ARSENAL.municaoPorId(corpo.municao);
          const qtd = Math.trunc(Number(corpo.qtd));
          if (!m || !(qtd >= 1) || (d.municoes[m.id] || 0) < qtd) return { erro: 'Você não tem essa quantidade de munição.' };
          d.municoes[m.id] -= qtd;
          return { extra: { tipo, municao: m.id, qtd } };
        }
        if (tipo === 'moedas') {
          const qtd = Math.trunc(Number(corpo.qtd));
          if (!(qtd >= 1) || d.moedas < qtd) return { erro: 'Você não tem tantas Moedas.' };
          d.moedas -= qtd;
          return { extra: { tipo, qtd } };
        }
        return { erro: 'Tipo inválido.' };
      });
      if (!r.ok) return r;
      const m = montarEntrada(r.extra, usuario);
      if (!m.entrada) return erro(409, m.erro || 'Não foi possível enviar este item.');
      b.itens.push(m.entrada);
      registrar(mesaId, b, usuario, `${usuario} enviou ${rotulo(m.entrada).nome} ao Baú.`, true);
      gravar();
      return { ok: true, status: 200, bau: visao(b, 'jogador', 'permitido'), ficha: r.dados, avisar: todos(x.info, b).filter((u) => !mesmo(u, usuario)) };
    },

    // Jogador tira uma entrada do Baú para o próprio Inventário (item "infinito" continua lá).
    // Munição e Moedas aceitam `qtd` (parte da pilha); sem `qtd`, leva tudo. Item comum sai inteiro.
    retirar(mesaId, usuario, corpo) {
      const x = exigirPermitido(mesaId, usuario);
      if (x.falha) return x.falha;
      if (x.papel !== 'jogador') return erro(403, 'Só Jogadores retiram itens para o Inventário.');
      const { b } = x;
      const e = b.itens.find((i) => i.id === (corpo && corpo.entradaId));
      if (!e) return erro(409, 'Este item já saiu do Baú. Alguém foi mais rápido.');
      let levar = e.qtd;
      if (e.tipo !== 'item' && corpo.qtd != null) {
        levar = Math.trunc(Number(corpo.qtd));
        if (!(levar >= 1 && levar <= e.qtd)) return erro(409, `Quantidade inválida: o Baú tem ${e.qtd}.`);
      }
      const r = fichas.mexerNoInventario(mesaId, usuario, corpo.fichaId, (d) => {
        if (e.tipo === 'item') { const { inicial, deOrigem, ...limpo } = e.item; d.itens.push({ ...limpo, equip: false }); }
        else if (e.tipo === 'municao') d.municoes[e.municao] = (d.municoes[e.municao] || 0) + levar;
        else {
          if (d.moedas + levar > 99) return { erro: 'Moedas demais (máximo 99).' };
          d.moedas += levar;
        }
        return {};
      });
      if (!r.ok) return r;
      const parcial = e.tipo !== 'item' && levar < e.qtd;
      const nome = e.tipo === 'item' ? rotulo(e).nome : rotulo({ ...e, qtd: levar }).nome;
      if (!e.infinito) {
        if (parcial) e.qtd -= levar;
        else b.itens.splice(b.itens.indexOf(e), 1);
      }
      registrar(mesaId, b, usuario, `${usuario} retirou ${nome} do Baú.`, true);
      gravar();
      return { ok: true, status: 200, bau: visao(b, 'jogador', 'permitido'), ficha: r.dados, avisar: todos(x.info, b).filter((u) => !mesmo(u, usuario)) };
    },

    // Mestre: coloca um item "exclusivo" (pode ser infinito) ou remove qualquer entrada.
    adicionar(mesaId, usuario, corpo) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      if (a.papel !== 'mestre') return erro(403, 'Só o Mestre adiciona itens ao Baú.');
      const b = doBau(mesaId);
      if (b.itens.length >= ITENS_MAX) return erro(409, 'O Baú está cheio (500 entradas).');
      const m = montarEntrada(corpo || {}, usuario);
      if (m.erro) return erro(400, m.erro);
      b.itens.push(m.entrada);
      registrar(mesaId, b, usuario, `Mestre colocou ${rotulo(m.entrada).nome}${m.entrada.infinito ? ' (infinito)' : ''} no Baú.`);
      gravar();
      return { ok: true, status: 200, bau: visao(b, 'mestre'), avisar: todos(a.info, b) };
    },

    remover(mesaId, usuario, entradaId) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      if (a.papel !== 'mestre') return erro(403, 'Só o Mestre remove itens do Baú.');
      const b = doBau(mesaId);
      const i = b.itens.findIndex((e) => e.id === entradaId);
      if (i < 0) return erro(404, 'Item não encontrado no Baú.');
      const [e] = b.itens.splice(i, 1);
      registrar(mesaId, b, usuario, `Mestre removeu ${rotulo(e).nome} do Baú.`);
      gravar();
      return { ok: true, status: 200, bau: visao(b, 'mestre'), avisar: todos(a.info, b) };
    },

    // Limpeza: imagens das cópias que estão no Baú e tamanho do histórico.
    imagensDaMesa(mesaId) {
      const b = dados[mesaId];
      return b ? b.itens.filter((e) => e.tipo === 'item' && e.item && e.item.especial && e.item.especial.imagemUrl).map((e) => e.item.especial.imagemUrl) : [];
    },
    tamanhoHistorico(mesaId) { const b = dados[mesaId]; return b ? b.historico.length : 0; },
    limparHistorico(mesaId, manter = 20) {
      const b = dados[mesaId];
      if (!b || b.historico.length <= manter) return 0;
      const removidos = b.historico.length - manter;
      b.historico.splice(0, removidos);
      gravar();
      return removidos;
    },

    // O Mestre apagou itens originais: as cópias que ainda estão no Baú saem também. Devolve true se algo mudou.
    removerCopiasEspeciais(mesaId, ids) {
      const alvo = new Set((ids || []).map(String));
      const b = dados[mesaId];
      if (!b || !alvo.size) return false;
      const antes = b.itens.length;
      b.itens = b.itens.filter((e) => !(e.tipo === 'item' && e.item && e.item.especial && alvo.has(String(e.item.especial.origemId))));
      if (b.itens.length === antes) return false;
      registrar(mesaId, b, 'Mestre', 'O Mestre apagou um item original; as cópias saíram do Baú.');
      gravar();
      return true;
    },

    // Backup da Mesa: só o conteúdo do Baú (permissões e histórico não vão: são da sessão).
    exportar(mesaId) { return doBau(mesaId).itens.map((e) => ({ ...e })); },
    importar(mesaId, usuario, itens) {
      const b = doBau(mesaId);
      const novos = [];
      for (const e of Array.isArray(itens) ? itens.slice(0, ITENS_MAX) : []) {
        const m = montarEntrada(e || {}, usuario);
        if (m.entrada) novos.push({ ...m.entrada, por: String(e.por || usuario).slice(0, 40) });
      }
      b.itens = novos;
      b.permissoes = {};
      registrar(mesaId, b, usuario, `Mestre importou a Mesa: ${novos.length} entrada(s) no Baú.`);
      gravar();
      return novos.length;
    },

    // Quem saiu ou foi removido da Mesa perde a permissão (se voltar, o Mestre decide de novo).
    revogar(mesaId, usuario) {
      const b = dados[mesaId];
      const chave = String(usuario).toLowerCase();
      if (b && b.permissoes[chave]) { delete b.permissoes[chave]; gravar(); }
    },

    apagar(mesaId) {
      if (Object.prototype.hasOwnProperty.call(dados, mesaId)) { delete dados[mesaId]; gravar(); }
    },
  };
}

module.exports = { criarBau };
