'use strict';
/*
 * Troca de itens entre Jogadores (um par de Fichas Ativas por vez). Fica só na memória do servidor: é uma conversa de
 * poucos minutos; o que vale é o resultado, gravado nas duas Fichas de uma vez (fichas.trocarEntre).
 *
 * Fluxo: A convida B (escolhendo uma Ficha Ativa dele) → B aceita ou recusa → os dois montam as ofertas (os itens continuam
 * nos Inventários até o fim) → qualquer mudança nas ofertas zera as duas confirmações → os dois confirmam → o servidor
 * confere se cada lado tem Espaço para receber e grava as duas Fichas. Cancelar é possível a qualquer momento.
 *
 * Estados: 'pedido' (aguardando B) | 'aberta' | 'concluida' | 'cancelada' | 'recusada' | 'expirada'.
 * Oferta: { id, tipo: 'item'|'municao'|'moedas', indice+nome | municao+qtd | qtd }.
 */
const crypto = require('crypto');
const REGRAS = require('../app/js/regras.js');
const ARSENAL = require('../app/js/dados-arsenal.js');

const mesmo = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const erro = (status, mensagem) => ({ ok: false, status, erro: mensagem });
const OFERTA_MAX = 30;
const PEDIDO_VALE_MS = 10 * 60 * 1000; // um convite sem resposta expira
const ABERTA_VALE_MS = 60 * 60 * 1000; // uma troca aberta sem nenhum movimento por 1 hora expira

function criarTrocas({ infoMesa, fichas }) {
  const trocas = new Map();      // id -> troca
  const atuais = new Map();      // `${mesaId}|${usuarioMinusculo}` -> id da troca que a pessoa está vendo

  const chave = (mesaId, usuario) => `${mesaId}|${String(usuario).toLowerCase()}`;
  const ativa = (t) => t.estado === 'pedido' || t.estado === 'aberta';

  function minha(mesaId, usuario) {
    const t = trocas.get(atuais.get(chave(mesaId, usuario)));
    if (!t) return null;
    if (t.estado === 'pedido' && Date.now() - t.criadaEm > PEDIDO_VALE_MS) { t.estado = 'expirada'; t.motivo = 'O convite expirou.'; t.versao++; }
    if (t.estado === 'aberta' && Date.now() - (t.movidaEm || t.criadaEm) > ABERTA_VALE_MS) { t.estado = 'expirada'; t.motivo = 'A troca expirou por falta de movimento.'; t.versao++; }
    return t;
  }

  function acesso(mesaId, usuario) {
    const info = infoMesa(mesaId);
    if (!info) return { falha: erro(404, 'Mesa não encontrada ou encerrada.') };
    if (mesmo(info.mestre, usuario)) return { falha: erro(403, 'O Mestre não participa de trocas entre Jogadores.') };
    if (!info.aprovados.some((u) => mesmo(u, usuario))) return { falha: erro(403, 'Você não está aprovado nesta Mesa.') };
    return { info };
  }

  const lado = (t, usuario) => (mesmo(t.a.usuario, usuario) ? { eu: t.a, outro: t.b } : { eu: t.b, outro: t.a });

  function rotulo(e) {
    if (e.tipo === 'item') return { nome: e.item.nome, espacos: REGRAS.espacosDoItem(e.item) };
    if (e.tipo === 'municao') {
      const m = ARSENAL.municaoPorId(e.municao);
      return { nome: `${m ? m.nome : e.municao} ×${e.qtd}`, espacos: m ? Math.ceil(e.qtd / m.porEspaco) : 1 };
    }
    return { nome: `Moedas Antigas ×${e.qtd}`, espacos: Math.ceil(e.qtd / 3) };
  }

  // Passa o que cada lado oferece de uma Ficha para a outra (nas CÓPIAS). Confere tudo antes de mexer.
  function aplicar(t, ca, cb) {
    const cop = { a: ca, b: cb };
    const plano = {};
    for (const k of ['a', 'b']) {
      const dono = cop[k], oferta = t[k].oferta;
      const receptor = cop[k === 'a' ? 'b' : 'a'];
      const indices = [], mun = {};
      let moedas = 0;
      for (const e of oferta) {
        if (e.tipo === 'item') {
          const it = dono.itens[e.indice];
          if (it && it.deClasse) return { erro: `${t[k].personagem} não pode trocar Item de Classe. Refaçam a oferta.` };
          if (!it || JSON.stringify({ ...it, equip: false }) !== JSON.stringify(e.item) || indices.includes(e.indice)) return { erro: `O Inventário de ${t[k].personagem} mudou. Refaçam a oferta.` };
          indices.push(e.indice);
        } else if (e.tipo === 'municao') mun[e.municao] = (mun[e.municao] || 0) + e.qtd;
        else moedas += e.qtd;
      }
      for (const [id, q] of Object.entries(mun)) if ((dono.municoes[id] || 0) < q) return { erro: `${t[k].personagem} não tem mais essa munição. Refaçam a oferta.` };
      if (dono.moedas < moedas) return { erro: `${t[k].personagem} não tem mais essas Moedas. Refaçam a oferta.` };
      if (receptor.moedas + moedas > 99) return { erro: `${t[k === 'a' ? 'b' : 'a'].personagem} ficaria com mais de 99 Moedas.` };
      plano[k] = { indices, mun, moedas };
    }
    // Tudo conferido: tira de cada dono (índices de trás para frente) e entrega ao outro.
    const chegando = { a: [], b: [] };
    for (const k of ['a', 'b']) {
      const dono = cop[k], alvo = k === 'a' ? 'b' : 'a';
      for (const i of [...plano[k].indices].sort((x, y) => y - x)) {
        const [it] = dono.itens.splice(i, 1);
        const { inicial, deOrigem, ...limpo } = it; // o item deixa de ser "da Origem/inicial" nas mãos do outro
        chegando[alvo].push({ ...limpo, equip: false });
      }
      for (const [id, q] of Object.entries(plano[k].mun)) { dono.municoes[id] -= q; cop[alvo].municoes[id] = (cop[alvo].municoes[id] || 0) + q; }
      dono.moedas -= plano[k].moedas; cop[alvo].moedas += plano[k].moedas;
    }
    ca.itens.push(...chegando.a); cb.itens.push(...chegando.b);
    return {};
  }

  // Confere se a troca como está daria certo (sem gravar). Devolve { ok } ou { aviso, semEspaco }.
  function simular(mesaId, t) {
    const r = fichas.trocarEntre(mesaId, t.a, t.b, (ca, cb) => aplicar(t, ca, cb), { aplicar: false });
    return r.ok ? { ok: true } : { ok: false, aviso: r.erro, semEspaco: r.semEspaco || null };
  }

  function visao(mesaId, t, usuario, fichaDados) {
    const { eu, outro } = lado(t, usuario);
    // Do próprio lado a tela também precisa saber o que já está na oferta (para não oferecer duas vezes).
    const mostrar = (l, meu) => ({ usuario: l.usuario, personagem: l.personagem, confirmou: l.confirmou, ...(meu ? { fichaId: l.fichaId } : {}),
      oferta: l.oferta.map((e) => ({ id: e.id, tipo: e.tipo, ...rotulo(e), ...(meu ? { indice: e.indice, municao: e.municao, qtd: e.qtd } : {}) })) });
    const v = { id: t.id, estado: t.estado, versao: t.vo, motivo: t.motivo || '', sou: eu === t.a ? 'a' : 'b', eu: mostrar(eu, true), outro: mostrar(outro, false) };
    if (t.estado === 'aberta') {
      const s = simular(mesaId, t);
      v.confere = s;
      if (s.semEspaco) v.semEspaco = { eu: !!s.semEspaco[eu === t.a ? 'a' : 'b'], outro: !!s.semEspaco[eu === t.a ? 'b' : 'a'] };
    }
    if (t.estado === 'concluida' && fichaDados) v.ficha = fichaDados;
    return v;
  }

  const finalizar = (t, estado, motivo) => { t.estado = estado; t.motivo = motivo || ''; t.versao++; };
  const envolvidos = (t) => [t.a.usuario, t.b.usuario];

  // Troca ativa onde o usuário aparece (como convidante ou convidado) para a leitura das rotas.
  function daMesa(mesaId, usuario, id) {
    const t = trocas.get(id);
    if (!t || t.mesaId !== mesaId || !(mesmo(t.a.usuario, usuario) || mesmo(t.b.usuario, usuario))) return null;
    if (acesso(mesaId, usuario).falha) return null; // quem saiu ou foi removido da Mesa não age mais
    return t;
  }

  return {
    // Quem está disponível para trocar + a troca em andamento (ou a última, até ser dispensada).
    ver(mesaId, usuario) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      const lista = fichas.ativasDosOutros(mesaId, usuario);
      if (!lista.ok) return lista;
      const ocupado = new Set([...trocas.values()].filter((t) => t.mesaId === mesaId && ativa(t)).flatMap((t) => envolvidos(t).map((u) => u.toLowerCase())));
      const t = minha(mesaId, usuario);
      let ficha = null;
      if (t && t.estado === 'concluida') {
        const meu = lado(t, usuario).eu;
        const f = fichas.obter(mesaId, usuario, meu.fichaId);
        ficha = f.ok ? f.ficha.dados : null;
      }
      return { ok: true, status: 200,
        candidatos: lista.lista.map((c) => ({ ...c, ocupado: ocupado.has(c.usuario.toLowerCase()) })),
        troca: t ? visao(mesaId, t, usuario, ficha) : null };
    },

    convidar(mesaId, usuario, corpo) {
      const a = acesso(mesaId, usuario);
      if (a.falha) return a.falha;
      const meu = fichas.ativaDe(mesaId, corpo && corpo.fichaId, usuario);
      if (!meu) return erro(409, 'Escolha uma das suas Fichas Ativas para trocar.');
      const alvoUsuario = String((corpo && corpo.alvoUsuario) || '');
      const alvo = fichas.ativaDe(mesaId, corpo && corpo.alvoFichaId, alvoUsuario);
      if (!alvo || mesmo(alvo.usuario, usuario)) return erro(404, 'Esse personagem não está disponível para troca.');
      for (const u of [usuario, alvo.usuario]) {
        const t = minha(mesaId, u);
        if (t && ativa(t)) return erro(409, mesmo(u, usuario) ? 'Você já está em uma troca. Termine ou cancele antes.' : `${alvo.personagem} já está em uma troca. Tente daqui a pouco.`);
      }
      for (const [tid, antiga] of trocas) {
        if (!ativa(antiga) && Date.now() - antiga.criadaEm > 60 * 60 * 1000) { // limpa trocas velhas já encerradas
          trocas.delete(tid);
          for (const [k, v] of atuais) if (v === tid) atuais.delete(k);
        }
      }
      const t = {
        id: crypto.randomUUID(), mesaId, estado: 'pedido', versao: 1, vo: 1, criadaEm: Date.now(), motivo: '',
        a: { usuario: meu.usuario, fichaId: corpo.fichaId, personagem: meu.personagem, oferta: [], confirmou: false },
        b: { usuario: alvo.usuario, fichaId: corpo.alvoFichaId, personagem: alvo.personagem, oferta: [], confirmou: false },
      };
      trocas.set(t.id, t);
      atuais.set(chave(mesaId, t.a.usuario), t.id);
      atuais.set(chave(mesaId, t.b.usuario), t.id);
      return { ok: true, status: 200, troca: visao(mesaId, t, usuario), avisar: envolvidos(t) };
    },

    responder(mesaId, usuario, corpo) {
      const t = daMesa(mesaId, usuario, corpo && corpo.id);
      if (!t || t.estado !== 'pedido') return erro(409, 'Este convite não está mais valendo.');
      if (!mesmo(t.b.usuario, usuario)) return erro(403, 'Só quem foi convidado responde.');
      if (Date.now() - t.criadaEm > PEDIDO_VALE_MS) { finalizar(t, 'expirada', 'O convite expirou.'); return erro(409, 'O convite expirou.'); }
      if (corpo.aceitar) { t.estado = 'aberta'; t.vo++; } else t.estado = 'recusada';
      if (!corpo.aceitar) t.motivo = `${t.b.personagem} recusou a troca.`;
      t.versao++;
      return { ok: true, status: 200, troca: visao(mesaId, t, usuario), avisar: envolvidos(t) };
    },

    // Mexe na própria oferta: { id, acao: 'adicionar', tipo, ... } | { id, acao: 'remover', ofertaId }
    oferta(mesaId, usuario, corpo) {
      const t = daMesa(mesaId, usuario, corpo && corpo.id);
      if (!t || t.estado !== 'aberta') return erro(409, 'Esta troca não está aberta.');
      const { eu } = lado(t, usuario);
      if (corpo.acao === 'remover') {
        const i = eu.oferta.findIndex((e) => e.id === corpo.ofertaId);
        if (i < 0) return erro(409, 'Esse item já não está na sua oferta.');
        eu.oferta.splice(i, 1);
      } else if (corpo.acao === 'adicionar') {
        if (eu.oferta.length >= OFERTA_MAX) return erro(409, 'Oferta cheia.');
        const f = fichas.ativaDe(mesaId, eu.fichaId, usuario);
        if (!f) return erro(409, 'Sua Ficha não está mais ativa.');
        const ficha = fichas.obter(mesaId, usuario, eu.fichaId).ficha.dados;
        const tipo = corpo.tipo;
        if (tipo === 'item') {
          const indice = Math.trunc(Number(corpo.indice));
          const it = ficha.itens[indice];
          if (!it || it.nome !== corpo.nome) return erro(409, 'Seu Inventário mudou. Escolha de novo.');
          if (it && it.deClasse) return erro(409, 'Item de Classe (Item Característico) não pode ser trocado.');
          if (eu.oferta.some((e) => e.tipo === 'item' && e.indice === indice)) return erro(409, 'Esse item já está na oferta.');
          eu.oferta.push({ id: crypto.randomUUID(), tipo, indice, item: { ...it, equip: false } });
        } else if (tipo === 'municao') {
          const m = ARSENAL.municaoPorId(corpo.municao);
          const qtd = Math.trunc(Number(corpo.qtd));
          const jaOferecido = eu.oferta.filter((e) => e.tipo === 'municao' && e.municao === (m && m.id)).reduce((s, e) => s + e.qtd, 0);
          if (!m || !(qtd >= 1) || (ficha.municoes[m.id] || 0) < qtd + jaOferecido) return erro(409, 'Você não tem essa quantidade de munição.');
          eu.oferta.push({ id: crypto.randomUUID(), tipo, municao: m.id, qtd });
        } else if (tipo === 'moedas') {
          const qtd = Math.trunc(Number(corpo.qtd));
          const jaOferecido = eu.oferta.filter((e) => e.tipo === 'moedas').reduce((s, e) => s + e.qtd, 0);
          if (!(qtd >= 1) || ficha.moedas < qtd + jaOferecido) return erro(409, 'Você não tem tantas Moedas.');
          eu.oferta.push({ id: crypto.randomUUID(), tipo, qtd });
        } else return erro(400, 'Tipo inválido.');
      } else return erro(400, 'Ação inválida.');
      t.a.confirmou = false; t.b.confirmou = false; // qualquer mudança zera as confirmações
      t.versao++; t.vo++; t.movidaEm = Date.now();
      return { ok: true, status: 200, troca: visao(mesaId, t, usuario), avisar: envolvidos(t) };
    },

    // Confirma (ou desfaz a confirmação). `versao` é a que a pessoa viu: se a oferta mudou, ela precisa conferir de novo.
    confirmar(mesaId, usuario, corpo) {
      const t = daMesa(mesaId, usuario, corpo && corpo.id);
      if (!t || t.estado !== 'aberta') return erro(409, 'Esta troca não está aberta.');
      const { eu } = lado(t, usuario);
      if (corpo.confirmar === false) { eu.confirmou = false; t.versao++; return { ok: true, status: 200, troca: visao(mesaId, t, usuario), avisar: envolvidos(t) }; }
      if (corpo.versao !== t.vo) return erro(409, 'A oferta mudou. Confira de novo antes de confirmar.');
      const s = simular(mesaId, t);
      if (!s.ok) {
        if (!s.semEspaco) return erro(409, s.aviso);
        const quem = ['a', 'b'].filter((k) => s.semEspaco[k]).map((k) => t[k].personagem).join(' e ');
        return erro(409, `Falta Espaço no Inventário de ${quem} para receber os itens. Libere Espaços ou ajuste a oferta.`);
      }
      eu.confirmou = true;
      t.versao++;
      const { outro } = lado(t, usuario);
      if (!outro.confirmou) return { ok: true, status: 200, troca: visao(mesaId, t, usuario), avisar: envolvidos(t) };
      // Os dois confirmaram: grava as duas Fichas de uma vez.
      const r = fichas.trocarEntre(mesaId, t.a, t.b, (ca, cb) => aplicar(t, ca, cb));
      if (!r.ok) {
        t.a.confirmou = false; t.b.confirmou = false; t.versao++;
        if (/não está mais ativa/.test(r.erro)) finalizar(t, 'cancelada', r.erro); // uma das Fichas saiu de cena: não há como continuar
        return r;
      }
      finalizar(t, 'concluida', 'Troca concluída.');
      const meuDados = eu === t.a ? r.dadosA : r.dadosB;
      return { ok: true, status: 200, troca: visao(mesaId, t, usuario, meuDados), avisar: envolvidos(t) };
    },

    cancelar(mesaId, usuario, corpo) {
      const t = daMesa(mesaId, usuario, corpo && corpo.id);
      if (!t || !ativa(t)) return erro(409, 'Esta troca já terminou.');
      finalizar(t, 'cancelada', `${lado(t, usuario).eu.personagem} cancelou a troca.`);
      return { ok: true, status: 200, troca: visao(mesaId, t, usuario), avisar: envolvidos(t) };
    },

    // A pessoa fecha a tela de uma troca já terminada.
    dispensar(mesaId, usuario) {
      const t = minha(mesaId, usuario);
      if (t && !ativa(t)) atuais.delete(chave(mesaId, usuario));
      return { ok: true, status: 200 };
    },

    // A pessoa saiu ou foi removida da Mesa: as trocas em andamento dela são canceladas. Devolve quem deve ser avisado.
    sairDe(mesaId, usuario) {
      const avisar = [];
      for (const t of trocas.values()) {
        if (t.mesaId !== mesaId || !ativa(t) || !(mesmo(t.a.usuario, usuario) || mesmo(t.b.usuario, usuario))) continue;
        finalizar(t, 'cancelada', `${mesmo(t.a.usuario, usuario) ? t.a.personagem : t.b.personagem} saiu da Mesa. A troca foi cancelada.`);
        avisar.push(...envolvidos(t));
      }
      return avisar;
    },

    // Limpeza: trocas já encerradas (concluídas, canceladas, expiradas, recusadas) ou paradas além do prazo. Devolve quem precisa ser avisado.
    paradas(mesaId) {
      const agora = Date.now();
      return [...trocas.values()].filter((t) => t.mesaId === mesaId && (!ativa(t)
        || (t.estado === 'pedido' && agora - t.criadaEm > PEDIDO_VALE_MS)
        || (t.estado === 'aberta' && agora - (t.movidaEm || t.criadaEm) > ABERTA_VALE_MS)));
    },
    limparParadas(mesaId) {
      const lista = this.paradas(mesaId);
      const avisar = [];
      for (const t of lista) {
        trocas.delete(t.id);
        for (const [k, v] of [...atuais]) if (v === t.id) atuais.delete(k);
        avisar.push(t.a.usuario, t.b.usuario);
      }
      return { removidas: lista.length, avisar: [...new Set(avisar)] };
    },
    apagar(mesaId) {
      for (const [id, t] of trocas) if (t.mesaId === mesaId) trocas.delete(id);
      for (const k of [...atuais.keys()]) if (k.startsWith(mesaId + '|')) atuais.delete(k);
    },
  };
}

module.exports = { criarTrocas };
