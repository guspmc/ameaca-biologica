'use strict';
/*
 * Regras das Fichas de Personagem (sem HTTP).
 * Fichas ficam em dados/fichas.json: { mesaId: { fichaId: ficha } }
 * Estados: 'rascunho' | 'pendente' | 'ativa'
 *
 * Regras:
 *   - Mestre NÃO tem acesso ao conteúdo das Fichas; vê só nome do jogador + nome do personagem.
 *   - Jogador pode ter até LIMITES.rascunhos rascunhos e LIMITES.ativas fichas ativas.
 *   - Rascunho pode ser editado livremente; Ativa só permite alterar campos de jogo (pv, sa, bi...).
 *   - Pendente está bloqueada até o Mestre aprovar ou recusar.
 *   - Nível da Ficha não pode passar do limiteNivel da Mesa.
 */

const crypto = require('crypto');
const REGRAS = require('../app/js/regras.js');
const mesmo = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const erro = (status, mensagem) => ({ ok: false, status, erro: mensagem });

const info_aprovado = (info, usuario) => info.aprovados.some((u) => mesmo(u, usuario));

function criarFichas({ carregar, salvar, infoMesa, retratos }) {
  // fichas: { mesaId: { fichaId: ficha } }
  const fichas = carregar();
  const gravar = () => salvar(fichas);

  // Fichas antigas ganham os Itens Característicos da Classe (Hatchet, Colete Kendo) ao abrir o servidor.
  let migrou = false;
  for (const porMesaId of Object.values(fichas)) {
    for (const f of Object.values(porMesaId || {})) {
      if (!f || !f.dados || !Array.isArray(f.dados.itens)) continue;
      const antes = JSON.stringify(f.dados.itens);
      REGRAS.garantirEquipamentoDeClasse(f.dados);
      if (JSON.stringify(f.dados.itens) !== antes) migrou = true;
    }
  }
  if (migrou) gravar();

  function porMesa(mesaId) {
    return fichas[mesaId] || {};
  }

  function doJogador(mesaId, usuario) {
    return Object.values(porMesa(mesaId)).filter((f) => mesmo(f.usuario, usuario));
  }

  // Retrato: a Ficha guarda só { versao, mime }; o arquivo fica em servidor/dados/retratos (ver retratos.js).
  const versaoRetrato = (f) => (f && f.retrato && f.retrato.versao) || null;

  // "Foto" do Inventário: o aparelho devolve a que viu por último para o servidor saber se ficou velha.
  const impressaoInventario = (d) => JSON.stringify([d.itens, d.moedas, d.municoes]);

  function achar(mesaId, fichaId) {
    return (fichas[mesaId] || {})[fichaId] || null;
  }

  // Garante que a Mesa existe e o usuário é membro aprovado (ou o Mestre).
  function verificarAcesso(mesaId, usuario) {
    const info = infoMesa(mesaId);
    if (!info) return { falha: erro(404, 'Mesa não encontrada ou encerrada.') };
    // Mestre pode ver as fichas (mas só vê nome, não os dados completos — aplicado nas rotas).
    if (mesmo(info.mestre, usuario)) return { info, papel: 'mestre' };
    const estaAprovado = info.aprovados.some((u) => mesmo(u, usuario));
    if (!estaAprovado) return { falha: erro(403, 'Você não está aprovado nesta Mesa.') };
    return { info, papel: 'jogador' };
  }

  return {
    // ---- Leitura ----

    // Jogador lista suas fichas; Mestre lista só id+usuario+personagem (sem dados completos).
    listar(mesaId, usuario) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;

      if (r.papel === 'mestre') {
        // Mestre vê apenas identificação de cada ficha.
        const lista = Object.values(porMesa(mesaId)).map((f) => ({
          id: f.id,
          usuario: f.usuario,
          personagem: f.dados.nome,
          estado: f.estado,
          atualizadaEm: f.atualizadaEm,
        }));
        return { ok: true, status: 200, fichas: lista };
      }

      // Jogador vê suas fichas completas.
      const lista = doJogador(mesaId, usuario).map((f) => ({
        id: f.id,
        estado: f.estado,
        personagem: f.dados.nome,
        criadaEm: f.criadaEm,
        atualizadaEm: f.atualizadaEm,
        evolucao: !!f.substitui || !!f.base,
        retrato: versaoRetrato(f),
        dados: f.dados,
      }));
      return { ok: true, status: 200, fichas: lista };
    },

    obter(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');

      if (r.papel === 'mestre') {
        // Mestre só vê identificação.
        return { ok: true, status: 200, ficha: { id: f.id, usuario: f.usuario, personagem: f.dados.nome, estado: f.estado } };
      }
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      return { ok: true, status: 200, ficha: { id: f.id, estado: f.estado, evolucao: !!f.substitui, retrato: versaoRetrato(f), ...(f.base ? { base: f.base } : {}), dados: f.dados } };
    },

    // ---- Criação ----

    // entrada (opcional): dados de uma Ficha importada de arquivo; entra sempre como rascunho, normalizada.
    criar(mesaId, usuario, entrada) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não cria Fichas de Personagem.');

      const minhas = doJogador(mesaId, usuario);
      const rascunhos = minhas.filter((f) => f.estado === 'rascunho').length;
      if (rascunhos >= REGRAS.LIMITES.rascunhos) {
        return erro(409, `Você já tem ${REGRAS.LIMITES.rascunhos} rascunhos. Exclua um antes de criar outro.`);
      }

      const id = crypto.randomBytes(8).toString('hex');
      const agora = new Date().toISOString();
      if (!fichas[mesaId]) fichas[mesaId] = {};
      fichas[mesaId][id] = {
        id,
        usuario,
        estado: 'rascunho',
        criadaEm: agora,
        atualizadaEm: agora,
        dados: entrada && typeof entrada === 'object' && Object.keys(entrada).length ? REGRAS.normalizar(entrada) : REGRAS.novaFicha(),
      };
      // Estado de jogo (Morte, efeitos do Mestre, Reanimação, histórico de Níveis) é do servidor: um arquivo importado não o traz.
      const nova = fichas[mesaId][id];
      Object.assign(nova.dados.jogo, { efeitosMestre: [], reanimacao: null, morte: null });
      nova.dados.historico = {};
      gravar();
      return { ok: true, status: 201, id };
    },

    // Copia uma Ficha própria (qualquer estado) para um novo rascunho.
    // evoluir = true: só Fichas Ativas; o rascunho sobe 1 Nível e, aprovado, substitui a Ficha de origem.
    copiar(mesaId, usuario, fichaId, evoluir) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não tem Fichas de Personagem.');
      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');

      if (evoluir) {
        if (f.estado !== 'ativa') return erro(409, 'Só Fichas Ativas podem subir de Nível.');
        const teto = Math.min(r.info.limiteNivel, REGRAS.LIMITES.nivelMax);
        if (f.dados.nivel >= teto) return erro(409, `Esta Mesa só permite Nível até ${r.info.limiteNivel}.`);
        if (f.dados.nivel >= r.info.nivelLiberado) return erro(409, `O Mestre ainda não liberou o Nível ${f.dados.nivel + 1} (Missões Completadas ou Marco Narrativo).`);
        if (doJogador(mesaId, usuario).some((x) => x.substitui === f.id)) return erro(409, 'Esta Ficha já tem uma evolução em andamento.');
        if (f.dados.jogo.morte) return erro(409, 'Morte registrada: para recuperar o Nível é preciso uma nova Missão (ou Marco) e um Descanso Completo.');
      }
      const rascunhos = doJogador(mesaId, usuario).filter((x) => x.estado === 'rascunho').length;
      if (rascunhos >= REGRAS.LIMITES.rascunhos) {
        return erro(409, `Você já tem ${REGRAS.LIMITES.rascunhos} rascunhos. Exclua um antes de criar outro.`);
      }

      const dados = REGRAS.normalizar(JSON.parse(JSON.stringify(f.dados)));
      dados.jogo.efeitosMestre = []; dados.jogo.reanimacao = null; // cópia/evolução não herda efeitos nem Reanimação em andamento
      if (evoluir) dados.nivel = f.dados.nivel + 1;
      else {
        if (f.dados.jogo.morte) return erro(409, 'Esta Ficha tem Morte registrada. Reverta a Morte antes de duplicá-la.');
        if (f.base) return erro(409, 'Esta Ficha está subindo de Nível. Salve ou cancele a subida antes de duplicá-la.');
        dados.jogo.morte = null; dados.historico = {};
      }
      if (!evoluir) dados.nome = (dados.nome ? dados.nome + ' ' : '') + '(cópia)';
      const id = crypto.randomBytes(8).toString('hex');
      const agora = new Date().toISOString();
      fichas[mesaId][id] = { id, usuario, estado: 'rascunho', criadaEm: agora, atualizadaEm: agora, dados, ...(evoluir ? { substitui: f.id, base: REGRAS.fotoBase(f.dados) } : {}) };
      if (f.retrato && retratos) { // a cópia (ou a evolução) leva o mesmo retrato
        const c = retratos.copiar(mesaId, f.id, id);
        if (c) fichas[mesaId][id].retrato = { versao: Date.now(), mime: c.mime };
      }
      gravar();
      return { ok: true, status: 201, id };
    },

    // ---- Subir de Nível (v0.17.2): a própria Ficha Ativa entra em modo de evolução, sem rascunho e sem aprovação do Mestre ----

    // Inicia a subida: +1 Nível e `base` (foto do Nível anterior). Só Atributos, Perícias e Habilidades podem mudar até concluir.
    subirNivel(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não tem Fichas de Personagem.');
      const f = achar(mesaId, fichaId);
      if (!f || !mesmo(f.usuario, usuario)) return erro(404, 'Ficha não encontrada.');
      if (f.estado !== 'ativa') return erro(409, 'Só Fichas Ativas podem subir de Nível.');
      if (f.base) return erro(409, 'Esta Ficha já está subindo de Nível.');
      if (f.dados.jogo.morte) return erro(409, 'Esta Ficha tem Morte registrada: use "Reverter Morte" para recuperar o Nível perdido.');
      const teto = Math.min(r.info.limiteNivel, REGRAS.LIMITES.nivelMax);
      if (f.dados.nivel >= teto) return erro(409, `Esta Mesa só permite Nível até ${r.info.limiteNivel}.`);
      if (f.dados.nivel >= r.info.nivelLiberado) return erro(409, `O Mestre ainda não liberou o Nível ${f.dados.nivel + 1} (Missões Completadas ou Marco Narrativo).`);
      f.base = REGRAS.fotoBase(f.dados);
      f.dados = REGRAS.normalizar({ ...f.dados, nivel: f.dados.nivel + 1 });
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId, avisar: [r.info.mestre] };
    },

    // Conclui a subida ("Salvar Alterações"): confere as regras do Nível; PV e SA voltam ao máximo (Descanso Completo).
    concluirEvolucao(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não tem Fichas de Personagem.');
      const f = achar(mesaId, fichaId);
      if (!f || !mesmo(f.usuario, usuario)) return erro(404, 'Ficha não encontrada.');
      if (f.estado !== 'ativa' || !f.base) return erro(409, 'Esta Ficha não está subindo de Nível.');
      if (f.dados.jogo.morte) return erro(409, 'Esta Ficha tem Morte registrada: reverta a Morte antes de concluir a subida.');
      const v = REGRAS.validar(f.dados, { limiteNivel: r.info.limiteNivel, semEquipamentoInicial: true });
      v.erros.push(...REGRAS.validarEvolucao(f.dados, f.base));
      if (f.dados.nivel > r.info.nivelLiberado) v.erros.push(`O Mestre ainda não liberou o Nível ${f.dados.nivel}.`);
      if (v.erros.length > 0 || v.pendencias.length > 0) return erro(422, 'Faltam ajustes: ' + [...v.erros, ...v.pendencias].join(' | '));
      f.dados = REGRAS.normalizar({
        ...f.dados,
        jogo: { ...f.dados.jogo, pv: null, sa: null, reanimacao: null },
        historico: { ...(f.dados.historico || {}), ...REGRAS.historicoDoNivel(f.dados, f.base) },
      });
      delete f.base;
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId, dados: f.dados, avisar: [r.info.mestre] };
    },

    // Desiste da subida: volta ao Nível, Atributos, Perícias e Habilidades da foto.
    cancelarEvolucao(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não tem Fichas de Personagem.');
      const f = achar(mesaId, fichaId);
      if (!f || !mesmo(f.usuario, usuario)) return erro(404, 'Ficha não encontrada.');
      if (f.estado !== 'ativa' || !f.base) return erro(409, 'Esta Ficha não está subindo de Nível.');
      const b = f.base;
      f.dados = REGRAS.normalizar({ ...f.dados, nivel: b.nivel, atributos: b.atributos, pericias: b.pericias, habilidades: b.habilidades, treinoExtra: b.treinoExtra });
      delete f.base;
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId, dados: f.dados, avisar: [r.info.mestre] };
    },

    // ---- Edição ----

    // Rascunho: salva dados normalizados (tudo, exceto limite de nível).
    // Ativa: salva só campos de jogo (pv, pvTemp, sa, bi, condicoes) e inventário (itens, munições, Kendo, moedas, anotações).
    // Pendente: bloqueada.
    salvar(mesaId, usuario, fichaId, dadosEntrada) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não edita Fichas de Personagem.');

      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      if (f.estado === 'pendente') return erro(409, 'Esta ficha está aguardando aprovação. Retire a solicitação para editá-la.');

      let obsoleta = false;
      if (f.estado === 'rascunho' && f.base) {
        // Evolução guiada: só Atributos, Perícias e Habilidades mudam; o resto vem da Ficha de origem.
        const e = dadosEntrada || {};
        f.dados = REGRAS.travarEvolucao(REGRAS.normalizar({
          ...f.dados, atributos: e.atributos, pericias: e.pericias, habilidades: e.habilidades, treinoExtra: e.treinoExtra,
        }), f.base);
      } else if (f.estado === 'rascunho') {
        f.dados = REGRAS.normalizar(dadosEntrada);
        // Rascunho não tem estado de jogo nem histórico de Níveis (isso é do servidor, depois de aprovado).
        Object.assign(f.dados.jogo, { efeitosMestre: [], reanimacao: null, morte: null });
        f.dados.historico = {};
      } else {
        // Ativa: só campos de jogo.
        const j = dadosEntrada && dadosEntrada.jogo ? dadosEntrada.jogo : {};
        const atual = REGRAS.calcular(f.dados);
        const e = dadosEntrada || {};
        // Se o Baú ou uma Troca mexeu no Inventário depois do que o aparelho viu (invBase velho), o Inventário enviado é ignorado:
        // senão um salvamento atrasado devolveria um item que já saiu (e ele ficaria duplicado).
        obsoleta = typeof e.invBase === 'string' && e.invBase !== impressaoInventario(f.dados);
        const novo = REGRAS.normalizar({
          ...f.dados,
          // Efeitos do Mestre e Morte são do servidor: o aparelho não os altera por aqui.
          jogo: { ...j, efeitosMestre: f.dados.jogo.efeitosMestre, morte: f.dados.jogo.morte },
          itens: !obsoleta && Array.isArray(e.itens) ? e.itens : f.dados.itens,
          moedas: !obsoleta && e.moedas !== undefined ? e.moedas : f.dados.moedas,
          municoes: !obsoleta && e.municoes && typeof e.municoes === 'object' ? e.municoes : f.dados.municoes,
          kendo: e.kendo && typeof e.kendo === 'object' ? e.kendo : f.dados.kendo,
          anotacoes: e.anotacoes !== undefined ? e.anotacoes : f.dados.anotacoes,
          receitas: Array.isArray(e.receitas) ? e.receitas : f.dados.receitas,
        });
        // Garante que pv/sa não passam do máximo atual.
        if (novo.jogo.pv !== null) novo.jogo.pv = Math.min(novo.jogo.pv, atual.pvMax);
        if (novo.jogo.sa !== null) novo.jogo.sa = Math.min(novo.jogo.sa, atual.saMax);
        // Subindo de Nível (Ficha Ativa com `base`): só Atributos, Perícias e Habilidades mudam; Identificação e Nível ficam travados.
        f.dados = f.base ? REGRAS.travarEvolucao(REGRAS.normalizar({
          ...novo,
          atributos: e.atributos && typeof e.atributos === 'object' ? e.atributos : novo.atributos,
          pericias: e.pericias && typeof e.pericias === 'object' ? e.pericias : novo.pericias,
          habilidades: Array.isArray(e.habilidades) ? e.habilidades : novo.habilidades,
          treinoExtra: e.treinoExtra !== undefined ? e.treinoExtra : novo.treinoExtra,
        }), f.base) : novo;
      }

      f.atualizadaEm = new Date().toISOString();
      gravar();
      // Ficha Ativa: o Painel do Mestre (somente leitura) acompanha PV/SA/BI e Condições em tempo real.
      const avisar = f.estado === 'ativa' ? [r.info.mestre] : undefined;
      return { ok: true, status: 200, id: fichaId, avisar, invBase: impressaoInventario(f.dados), efeitosMestre: f.dados.jogo.efeitosMestre, ...(obsoleta ? { desatualizada: true, dados: f.dados } : {}) };
    },

    // Usado pelo Baú Compartilhado: altera itens/munição/moedas de uma Ficha Ativa do próprio Jogador, de uma vez só.
    // fn(dadosCopia) muda a cópia e devolve { erro } ou { extra }. Se o Inventário passar do limite (e piorar), nada muda.
    mexerNoInventario(mesaId, usuario, fichaId, fn) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não tem Ficha de Personagem.');
      const f = achar(mesaId, fichaId);
      if (!f || !mesmo(f.usuario, usuario)) return erro(404, 'Ficha não encontrada.');
      if (f.estado !== 'ativa') return erro(409, 'Só Fichas Ativas usam o Baú Compartilhado.');
      const copia = JSON.parse(JSON.stringify(f.dados));
      const antes = REGRAS.calcular(f.dados).inventarioUsado;
      const res = fn(copia);
      if (res && res.erro) return erro(409, res.erro);
      const novo = REGRAS.normalizar(copia);
      if (novo.itens.length !== copia.itens.length) return erro(409, 'O Inventário já está no limite de itens.');
      const c = REGRAS.calcular(novo);
      if (c.inventarioUsado > c.inventarioMax && c.inventarioUsado > antes) return erro(409, 'Sem Espaço no Inventário. Libere um Espaço e tente de novo.');
      f.dados = novo;
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, extra: res && res.extra, dados: novo, avisar: [r.info.mestre] };
    },

    // ---- Reanimação / Morte (capítulo 4, "0 PV") ----

    // Jogador registra a Morte (3 Falhas na Reanimação): perde 1 Nível ou, no Nível 1, fica com −2 nos Testes.
    registrarMorte(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'Só o Jogador registra a Morte da própria personagem.');
      const f = achar(mesaId, fichaId);
      if (!f || !mesmo(f.usuario, usuario)) return erro(404, 'Ficha não encontrada.');
      if (f.estado !== 'ativa') return erro(409, 'Só Fichas Ativas registram Morte.');
      if (f.base) return erro(409, 'Salve ou cancele a subida de Nível antes de registrar a Morte.');
      const re = REGRAS.estadoReanimacao(f.dados);
      if (REGRAS.calcular(f.dados).pv !== 0 || !re.morreu) return erro(409, 'A Morte só pode ser registrada depois de 3 Falhas na Reanimação.');
      const copia = JSON.parse(JSON.stringify(f.dados));
      const res = REGRAS.aplicarMorte(copia, { missoes: r.info.missoes, marco: r.info.nivelMarco });
      if (res.erro) return erro(409, res.erro);
      f.dados = REGRAS.normalizar(copia);
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId, dados: f.dados, perdeu: res.perdeu, avisar: [r.info.mestre] };
    },

    // Reverte a Morte. Mestre: sempre (desfaz erro). Jogador: modo 'manual' (botão) sempre; modo 'auto' (depois de um Descanso Completo)
    // só se houve nova Missão ou Marco desde a Morte.
    reverterMorte(mesaId, usuario, fichaId, modo) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      const f = achar(mesaId, fichaId);
      if (!f || f.estado !== 'ativa') return erro(404, 'Ficha ativa não encontrada.');
      const doMestre = r.papel === 'mestre';
      if (!doMestre && !mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      if (!f.dados.jogo.morte) return erro(409, 'Não há Morte registrada.');
      const avisar = doMestre ? [f.usuario] : [r.info.mestre];
      if (!doMestre && f.dados.jogo.morte.definitiva) return erro(409, 'Morte definitiva: só o Mestre pode reverter.');
      if (!doMestre && modo === 'auto' && !REGRAS.podeReverterMorte(f.dados, { missoes: r.info.missoes, marco: r.info.nivelMarco })) {
        return { ok: true, status: 200, id: fichaId, revertido: false, dados: f.dados };
      }
      const copia = JSON.parse(JSON.stringify(f.dados));
      const res = REGRAS.reverterMorte(copia);
      if (res.erro) return erro(409, res.erro);
      f.dados = REGRAS.normalizar(copia);
      f.atualizadaEm = new Date().toISOString();
      gravar();
      // O Mestre nunca recebe o conteúdo da Ficha: só o fato de que foi revertida.
      return { ok: true, status: 200, id: fichaId, revertido: true, ...(doMestre ? {} : { dados: f.dados }), avisar: [...avisar, r.info.mestre] };
    },

    // Painel do Mestre: espelha os efeitos (condições) dos personagens em combate nas Fichas Ativas ligadas a eles.
    // Quem não está mais no combate perde os efeitos. Devolve os Jogadores que precisam ser avisados.
    sincronizarEfeitos(mesaId, participantes) {
      const porFicha = new Map();
      for (const p of Array.isArray(participantes) ? participantes : []) {
        if (p.tipo === 'personagem' && p.fichaId) {
          porFicha.set(p.fichaId, (p.condicoes || []).map((c) => ({
            id: c.id, nome: c.nome, tipo: c.tipo === 'progressao' ? 'progressao' : 'condicao', observacao: c.observacao || '',
            duracao: c.rodadas > 0 ? c.rodadas + ' rodada(s)' : (c.duracao || ''),
          })));
        }
      }
      const avisar = [];
      let mudou = false;
      for (const f of Object.values(porMesa(mesaId))) {
        if (f.estado !== 'ativa') continue;
        // Efeito vale na Ficha até o Mestre removê-lo: quem saiu da lista de combate mantém os efeitos (a Ficha só muda se o personagem está no combate).
        if (!porFicha.has(f.id)) continue;
        const novos = REGRAS.normalizar({ jogo: { efeitosMestre: porFicha.get(f.id) } }).jogo.efeitosMestre;
        if (JSON.stringify(novos) === JSON.stringify(f.dados.jogo.efeitosMestre)) continue;
        f.dados.jogo.efeitosMestre = novos;
        f.atualizadaEm = new Date().toISOString();
        avisar.push({ usuario: f.usuario, fichaId: f.id });
        mudou = true;
      }
      if (mudou) gravar();
      return avisar;
    },

    // O Mestre apagou itens originais: as cópias (item.especial.origemId) saem de todas as Fichas da Mesa. Devolve quem precisa ser avisado.
    removerCopiasEspeciais(mesaId, ids) {
      const alvo = new Set((ids || []).map(String));
      const avisar = [];
      if (!alvo.size) return avisar;
      for (const f of Object.values(porMesa(mesaId))) {
        if (!f.dados || !Array.isArray(f.dados.itens)) continue;
        const resto = f.dados.itens.filter((it) => !(it.especial && alvo.has(String(it.especial.origemId))));
        if (resto.length === f.dados.itens.length) continue;
        f.dados.itens = resto;
        f.atualizadaEm = new Date().toISOString();
        avisar.push({ usuario: f.usuario, fichaId: f.id });
      }
      if (avisar.length) gravar();
      return avisar;
    },

    // Limpeza: todas as imagens de cópias de itens do Mestre guardadas em Fichas da Mesa (de qualquer Jogador).
    imagensDaMesa(mesaId) {
      const urls = [];
      for (const f of Object.values(porMesa(mesaId))) for (const it of (f.dados && f.dados.itens) || []) if (it.especial && it.especial.imagemUrl) urls.push(it.especial.imagemUrl);
      return urls;
    },

    // Imagens de itens do Mestre que o Jogador carrega nas próprias Fichas (a cópia fica com ele, mesmo se o Mestre despublicar o item).
    imagensEspeciais(mesaId, usuario) {
      const urls = [];
      for (const f of Object.values(porMesa(mesaId))) {
        if (!mesmo(f.usuario, usuario) || !f.dados) continue;
        for (const it of f.dados.itens || []) if (it.especial && it.especial.imagemUrl) urls.push(it.especial.imagemUrl);
      }
      return urls;
    },

    // Usado pela Troca entre Jogadores: Fichas Ativas dos outros Jogadores da Mesa (só id, dono e nome do personagem).
    ativasDosOutros(mesaId, usuario) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não troca itens.');
      const lista = Object.values(porMesa(mesaId))
        .filter((f) => f.estado === 'ativa' && !mesmo(f.usuario, usuario) && info_aprovado(r.info, f.usuario))
        .map((f) => ({ fichaId: f.id, usuario: f.usuario, personagem: f.dados.nome || '(sem nome)' }));
      return { ok: true, status: 200, lista };
    },

    // Ficha Ativa de um Jogador aprovado (para validar os dois lados de uma Troca). Devolve { usuario, personagem } ou null.
    ativaDe(mesaId, fichaId, usuario) {
      const f = achar(mesaId, fichaId);
      const info = infoMesa(mesaId);
      if (!f || !info || f.estado !== 'ativa' || !mesmo(f.usuario, usuario) || !info_aprovado(info, usuario)) return null;
      return { usuario: f.usuario, personagem: f.dados.nome || '(sem nome)' };
    },

    // Troca entre dois Jogadores: fn(copiaA, copiaB) altera as duas cópias e devolve { erro } ou {}.
    // Só grava se as DUAS Fichas continuarem cabendo no Inventário (ou não piorarem); grava as duas de uma vez.
    // Com { aplicar: false } só simula (para avisar "falta Espaço" antes de confirmar).
    trocarEntre(mesaId, A, B, fn, { aplicar = true } = {}) {
      const fa = achar(mesaId, A.fichaId), fb = achar(mesaId, B.fichaId);
      const infoT = infoMesa(mesaId);
      if (!fa || !fb || !infoT || fa.estado !== 'ativa' || fb.estado !== 'ativa' || !mesmo(fa.usuario, A.usuario) || !mesmo(fb.usuario, B.usuario) || !info_aprovado(infoT, fa.usuario) || !info_aprovado(infoT, fb.usuario)) {
        return erro(409, 'Uma das Fichas não está mais ativa. A troca foi cancelada.');
      }
      const ca = JSON.parse(JSON.stringify(fa.dados)), cb = JSON.parse(JSON.stringify(fb.dados));
      const antesA = REGRAS.calcular(fa.dados).inventarioUsado, antesB = REGRAS.calcular(fb.dados).inventarioUsado;
      const res = fn(ca, cb);
      if (res && res.erro) return erro(409, res.erro);
      const na = REGRAS.normalizar(ca), nb = REGRAS.normalizar(cb);
      if (na.itens.length !== ca.itens.length || nb.itens.length !== cb.itens.length) return erro(409, 'O Inventário de um dos lados já está no limite de itens.');
      const xa = REGRAS.calcular(na), xb = REGRAS.calcular(nb);
      const semA = xa.inventarioUsado > xa.inventarioMax && xa.inventarioUsado > antesA;
      const semB = xb.inventarioUsado > xb.inventarioMax && xb.inventarioUsado > antesB;
      if (semA || semB) return { ...erro(409, 'Falta Espaço no Inventário para receber os itens.'), semEspaco: { a: semA, b: semB } };
      if (aplicar) {
        const agora = new Date().toISOString();
        fa.dados = na; fa.atualizadaEm = agora;
        fb.dados = nb; fb.atualizadaEm = agora;
        gravar();
      }
      return { ok: true, status: 200, dadosA: na, dadosB: nb, avisar: [infoMesa(mesaId).mestre] };
    },

    excluir(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não exclui Fichas de Personagem.');

      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      if (f.estado === 'ativa') return erro(409, 'Desative a ficha antes de excluí-la.');

      delete fichas[mesaId][fichaId];
      if (retratos) retratos.apagar(mesaId, fichaId);
      gravar();
      return { ok: true, status: 200, id: fichaId };
    },

    // ---- Retrato (imagem 9:16 da personagem; só estética) ----
    // O dono troca/remove; o Mestre só lê (Fichas Ativas ou pendentes da própria Mesa).
    definirRetrato(mesaId, usuario, fichaId, mime, buffer) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não altera o retrato das personagens.');
      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      const s = retratos.salvar(mesaId, fichaId, mime, buffer);
      if (!s.ok) return erro(s.status, s.erro);
      f.retrato = { versao: Date.now(), mime: s.mime };
      gravar();
      return { ok: true, status: 200, id: fichaId, retrato: f.retrato.versao, avisar: [r.info.mestre] };
    },

    removerRetrato(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não altera o retrato das personagens.');
      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      retratos.apagar(mesaId, fichaId);
      delete f.retrato;
      gravar();
      return { ok: true, status: 200, id: fichaId, retrato: null, avisar: [r.info.mestre] };
    },

    lerRetrato(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      const f = achar(mesaId, fichaId);
      if (!f || !f.retrato) return erro(404, 'Esta personagem não tem retrato.');
      const dono = mesmo(f.usuario, usuario);
      const mestreVendo = r.papel === 'mestre' && (f.estado === 'ativa' || f.estado === 'pendente');
      if (!dono && !mestreVendo) return erro(403, 'Você não pode ver este retrato.');
      const arq = retratos.ler(mesaId, fichaId);
      if (!arq) return erro(404, 'Retrato não encontrado.');
      return { ok: true, status: 200, arquivo: arq };
    },

    // ---- Fluxo de aprovação ----

    solicitar(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não solicita aprovação de Fichas.');

      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      if (f.estado !== 'rascunho') return erro(409, 'Só rascunhos podem ser enviados para aprovação.');

      const origemMorta = f.substitui ? achar(mesaId, f.substitui) : null;
      if (origemMorta && origemMorta.dados.jogo.morte) return erro(409, 'A Ficha de origem tem Morte registrada: reverta a Morte antes de enviar a evolução.');
      // Validar segundo as regras do livro + limite de nível da Mesa.
      const info = r.info;
      const v = REGRAS.validar(f.dados, { limiteNivel: info.limiteNivel, semEquipamentoInicial: !!f.base });
      if (f.base) v.erros.push(...REGRAS.validarEvolucao(f.dados, f.base));
      if (f.dados.nivel > info.nivelLiberado) v.erros.push(`O Mestre ainda não liberou o Nível ${f.dados.nivel}.`);
      if (v.erros.length > 0 || v.pendencias.length > 0) {
        return erro(422, 'A ficha tem problemas: ' + [...v.erros, ...v.pendencias].join(' | '));
      }

      // Verificar limite de fichas ativas+pendentes.
      const minhas = doJogador(mesaId, usuario);
      const contagem = minhas.filter((x) => x.id !== fichaId && x.id !== f.substitui && (x.estado === 'ativa' || x.estado === 'pendente')).length;
      if (contagem >= REGRAS.LIMITES.ativas) {
        return erro(409, `Você já tem ${REGRAS.LIMITES.ativas} fichas ativas ou pendentes.`);
      }

      f.estado = 'pendente';
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId, avisar: info.membros };
    },

    // Jogador retira o pedido (volta para rascunho).
    retirar(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não retira solicitações de Fichas.');

      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      if (f.estado !== 'pendente') return erro(409, 'Esta ficha não está aguardando aprovação.');

      f.estado = 'rascunho';
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId };
    },

    // Jogador desativa uma ficha ativa (volta para rascunho).
    desativar(mesaId, usuario, fichaId) {
      const r = verificarAcesso(mesaId, usuario);
      if (r.falha) return r.falha;
      if (r.papel === 'mestre') return erro(403, 'O Mestre não desativa Fichas de Personagem.');

      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (!mesmo(f.usuario, usuario)) return erro(403, 'Esta ficha não é sua.');
      if (f.estado !== 'ativa') return erro(409, 'Só fichas ativas podem ser desativadas.');
      if (doJogador(mesaId, usuario).some((x) => x.substitui === f.id)) return erro(409, 'Esta Ficha tem uma evolução em andamento. Exclua ou conclua a evolução antes.');
      if (f.base) return erro(409, 'Esta Ficha está subindo de Nível. Salve ou cancele a subida antes de desativá-la.');
      // Rascunho não guarda Morte nem efeitos do Mestre: desativar apagaria penalidades e devolveria o Nível perdido.
      if (f.dados.jogo.morte) return erro(409, 'Esta Ficha tem Morte registrada. Reverta a Morte antes de desativá-la.');
      if ((f.dados.jogo.efeitosMestre || []).length) return erro(409, 'Esta Ficha tem efeitos aplicados pelo Mestre. Peça ao Mestre para removê-los antes de desativá-la.');

      f.estado = 'rascunho';
      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId };
    },

    // ---- Mestre: aprovar / recusar ----

    // Lista solicitações pendentes para o Mestre (só id, jogador, personagem — sem conteúdo).
    solicitacoes(mesaId, usuario) {
      const info = infoMesa(mesaId);
      if (!info) return erro(404, 'Mesa não encontrada ou encerrada.');
      if (!mesmo(info.mestre, usuario)) return erro(403, 'Só o Mestre pode ver as solicitações.');

      const lista = Object.values(porMesa(mesaId))
        .filter((f) => f.estado === 'pendente')
        .map((f) => {
          // Resumo para o Mestre decidir: só Nível, Classe e Origem (o resto da Ficha continua privado).
          const o = REGRAS.origemPorId(f.dados.origem);
          const c = REGRAS.classePorId(f.dados.classe);
          return { id: f.id, usuario: f.usuario, personagem: f.dados.nome, evolucao: !!f.substitui, enviadaEm: f.atualizadaEm,
            resumo: { nivel: f.dados.nivel, classe: c ? c.nome : '', origem: o ? o.nome : '' } };
        });
      return { ok: true, status: 200, solicitacoes: lista };
    },

    // acao: 'aprovar' | 'recusar'
    decidir(mesaId, usuario, fichaId, acao) {
      const info = infoMesa(mesaId);
      if (!info) return erro(404, 'Mesa não encontrada ou encerrada.');
      if (!mesmo(info.mestre, usuario)) return erro(403, 'Só o Mestre pode aprovar ou recusar Fichas.');

      const f = achar(mesaId, fichaId);
      if (!f) return erro(404, 'Ficha não encontrada.');
      if (f.estado !== 'pendente') return erro(409, 'Esta ficha não está aguardando aprovação.');

      if (acao === 'aprovar') {
        // Revalida na hora da aprovação (limiteNivel pode ter mudado).
        const v = REGRAS.validar(f.dados, { limiteNivel: info.limiteNivel });
        if (f.base) v.erros.push(...REGRAS.validarEvolucao(f.dados, f.base));
        if (v.erros.length > 0) {
          return erro(422, 'A ficha tem erros que impedem a aprovação: ' + v.erros.join(' | '));
        }
        const origemDaEvolucao = f.substitui ? achar(mesaId, f.substitui) : null;
        if (origemDaEvolucao && origemDaEvolucao.dados.jogo.morte) return erro(409, 'A Ficha de origem tem Morte registrada. O Jogador precisa reverter a Morte antes de a evolução ser aprovada.');
        f.estado = 'ativa';
        // Evolução aprovada: o que mudou no jogo (itens, munição, anotações, condições, BI) vem da Ficha de origem,
        // que sai de cena. A subida é aplicada num Descanso Completo: PV e SA voltam ao máximo (a BI não muda).
        const antiga = f.substitui ? achar(mesaId, f.substitui) : null;
        if (antiga && mesmo(antiga.usuario, f.usuario)) {
          const o = antiga.dados;
          f.dados = REGRAS.normalizar({
            ...f.dados, itens: o.itens, municoes: o.municoes, kendo: o.kendo, moedas: o.moedas, anotacoes: o.anotacoes, receitas: o.receitas,
            jogo: { ...o.jogo, pv: null, sa: null, reanimacao: null },
            historico: { ...(o.historico || {}), ...REGRAS.historicoDoNivel(f.dados, f.base) },
          });
          delete fichas[mesaId][antiga.id];
        if (retratos) retratos.apagar(mesaId, antiga.id);
        }
        delete f.substitui;
        delete f.base;
      } else if (acao === 'recusar') {
        f.estado = 'rascunho';
      } else {
        return erro(404, 'Ação desconhecida.');
      }

      f.atualizadaEm = new Date().toISOString();
      gravar();
      return { ok: true, status: 200, id: fichaId, avisar: info.membros };
    },

    // Limpa todas as fichas de uma Mesa encerrada.
    purgar(mesaId) {
      if (retratos) retratos.apagarMesa(mesaId);
      if (fichas[mesaId]) {
        delete fichas[mesaId];
        gravar();
      }
    },
  };
}

module.exports = { criarFichas };
