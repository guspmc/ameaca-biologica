'use strict';
/*
 * Regras da Ficha de Personagem (Arquivo do Jogador v1.0, capítulos 1, 2 e 5).
 * Sem tela e sem rede: o app usa para calcular e o servidor usa para validar.
 *   normalizar(dados)         -> dados limpos e com tipos seguros
 *   calcular(dados)           -> valores derivados (PV, SA, BI, Defesa, Perícias...)
 *   validar(dados, opcoes)    -> { erros, pendencias }: erro = quebra regra; pendência = ficha ainda incompleta
 * Funciona no navegador (variável global REGRAS) e no Node (require).
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./dados-livro.js'), require('./dados-arsenal.js'));
  else raiz.REGRAS = fabrica(raiz.LIVRO, raiz.ARSENAL);
})(typeof self !== 'undefined' ? self : this, function (LIVRO, ARSENAL) {
  const LIMITES = { rascunhos: 5, ativas: 3, nivelMax: 10, itens: 60 };
  const ATRIBUTO_IDS = LIVRO.ATRIBUTOS.map((a) => a.id);
  const PERICIA_IDS = LIVRO.PERICIAS.map((p) => p.id);
  const BONUS_IDS = ['pv', 'sa', 'bi', 'defesa', 'inventario', 'movimento'];
  const CONDICAO_IDS = LIVRO.CONDICOES.map((c) => c.id);

  const origemPorId = (id) => LIVRO.ORIGENS.find((o) => o.id === id) || null;
  const classePorId = (id) => LIVRO.CLASSES.find((c) => c.id === id) || null;
  const habilidadePorId = (id) => LIVRO.HABILIDADES.find((h) => h.id === id) || null;

  /* ---------- Limpeza ---------- */

  const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, max);
  // Cópia de um item do Mestre guardada no item da Ficha/Baú (o Mestre não altera mais depois que o Jogador retira).
  const especialValido = (e) => {
    if (!e || typeof e !== 'object') return null;
    const url = texto(e.imagemUrl, 300);
    return {
      categoria: texto(e.categoria, 60), descricao: texto(e.descricao, 1500), efeito: texto(e.efeito, 500),
      origemId: texto(e.origemId, 80), // id do item original no Painel do Mestre (apagar o original apaga as cópias)
      // Só imagem enviada à Mesa (tudo local, sem endereços da Internet).
      imagemUrl: /^\/api\/mesas\/[^/?#]+\/arquivos\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/i.test(url) ? url : '',
    };
  };
  function inteiro(v, minimo, maximo, padrao) {
    const n = Math.trunc(Number(v));
    if (!Number.isFinite(n)) return padrao;
    return Math.min(maximo, Math.max(minimo, n));
  }
  const dentro = (v, lista) => (lista.includes(v) ? v : '');

  function novaFicha() {
    return normalizar({});
  }

  // Operário: armas corpo a corpo "semelhantes a ferramenta" (o livro não traz a lista; escolha do projeto).
  const ARMAS_OPERARIO = ['cutelo', 'machadinha', 'martelo', 'machado', 'machete', 'marreta', 'motosserra'];

  // Regras de 0 PV (capítulo 4): 1d20 contra DT 12, até 5 tentativas; 3 Sucessos reanimam, 3 Falhas causam Morte.
  const REANIMACAO = { dt: 12, maxTentativas: 5, sucessos: 3, falhas: 3 };

  // Foto da Ficha antes da Morte (para reverter): só o que a perda de Nível mexe.
  function fotoSegura(a) {
    const atributos = {}; for (const id of ATRIBUTO_IDS) atributos[id] = inteiro(a.atributos && a.atributos[id], 0, 5, 1);
    const pericias = {}; for (const id of PERICIA_IDS) pericias[id] = inteiro(a.pericias && a.pericias[id], 0, 2, 0);
    const habilidades = (Array.isArray(a.habilidades) ? a.habilidades : []).filter((id, k, l) => habilidadePorId(id) && l.indexOf(id) === k);
    return { nivel: inteiro(a.nivel, 1, LIMITES.nivelMax, 1), atributos, pericias, habilidades, treinoExtra: dentro(a.treinoExtra, PERICIA_IDS) };
  }

  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  // Condições valendo agora: as da Ficha + as aplicadas pelo Mestre que existem no catálogo (efeito de Nível/Morte é só aviso).
  function condicoesEfetivas(d) {
    const ids = d.jogo.condicoes.slice();
    for (const e of d.jogo.efeitosMestre || []) {
      if (e.tipo !== 'condicao') continue;
      const c = LIVRO.CONDICOES.find((x) => semAcento(x.nome) === semAcento(e.nome));
      if (c && !ids.includes(c.id)) ids.push(c.id);
    }
    return ids;
  }

  function normalizar(entrada) {
    const d = entrada && typeof entrada === 'object' ? entrada : {};
    const origem = dentro(d.origem, LIVRO.ORIGENS.map((o) => o.id));
    const atributos = {};
    for (const id of ATRIBUTO_IDS) atributos[id] = inteiro(d.atributos && d.atributos[id], 0, 5, 1);
    const pericias = {};
    for (const id of PERICIA_IDS) pericias[id] = inteiro(d.pericias && d.pericias[id], 0, 2, 0);
    const bonus = {};
    for (const id of BONUS_IDS) bonus[id] = inteiro(d.bonus && d.bonus[id], -20, 50, 0);

    const origemPericias = Array.isArray(d.origemPericias) ? d.origemPericias.slice(0, 2).map((p) => dentro(p, PERICIA_IDS)) : [];
    while (origemPericias.length < 2) origemPericias.push('');

    const habilidades = [];
    for (const id of Array.isArray(d.habilidades) ? d.habilidades : []) {
      if (habilidadePorId(id) && !habilidades.includes(id)) habilidades.push(id);
    }

    // Itens do Mestre não ocupam o Inventário: aparecem na seção "Itens do Mestre" (vêm das publicações da Mesa).
    const itens = (Array.isArray(d.itens) ? d.itens : []).filter((i) => !(i && i.mestreId)).slice(0, LIMITES.itens).map((i) => {
      const ref = i && ARSENAL.itemPorId(i.ref) ? i.ref : '';
      const cat = ref ? ARSENAL.itemPorId(ref) : null;
      const pecas = [];
      for (const pid of cat && cat.tipo === 'arma' && i && Array.isArray(i.pecas) ? i.pecas : []) {
        if (ARSENAL.pecaPorId(pid) && !pecas.includes(pid)) pecas.push(pid);
      }
      return {
        nome: texto(i && i.nome, 60) || (cat ? cat.nome : ''),
        espacos: i && i.deClasse ? 0 : inteiro(i && i.espacos, 0, 20, 1), // Item Característico da Classe não ocupa Espaços
        nota: texto(i && i.nota, 200),
        ref,
        mun: inteiro(i && i.mun, 0, 999, 0),
        pecas: pecas.slice(0, 3),
        equip: !!(cat && cat.tipo === 'protecao' && i.equip),
        ...(i && cat && cat.tipo === 'arma' && i.munTipo && i.munTipo !== cat.municao && tiposDeMunicao(cat).some((m) => m.id === i.munTipo) ? { munTipo: i.munTipo } : {}),
        ...(i && !ref && especialValido(i.especial) ? { especial: especialValido(i.especial) } : {}), // cópia de item do Mestre (Baú/Troca): vive na Ficha
        ...(i && i.inicial ? { inicial: true } : {}), // veio do equipamento inicial (pode ser trocado enquanto é rascunho)
        ...(i && i.deOrigem ? { deOrigem: true } : {}), // arma-ferramenta do Operário (acompanha a escolha na Origem)
        ...(i && i.deClasse ? { deClasse: true } : {}), // Item Característico da Classe (Hatchet, Colete Kendo): sem Espaços, não se descarta
      };
    });

    const municoes = {};
    for (const m of ARSENAL.MUNICOES) {
      const q = inteiro(d.municoes && d.municoes[m.id], 0, 9999, 0);
      if (q > 0) municoes[m.id] = q;
    }

    const j = d.jogo && typeof d.jogo === 'object' ? d.jogo : {};
    const condicoes = [];
    for (const id of Array.isArray(j.condicoes) ? j.condicoes : []) {
      if (CONDICAO_IDS.includes(id) && !condicoes.includes(id)) condicoes.push(id);
    }

    // Efeitos aplicados pelo Mestre (o servidor mantém; o Jogador só lê), Reanimação em andamento e Morte registrada.
    const efeitosMestre = (Array.isArray(j.efeitosMestre) ? j.efeitosMestre : []).slice(0, 30).map((e) => ({
      id: texto(e && e.id, 40), nome: texto(e && e.nome, 60), tipo: e && e.tipo === 'progressao' ? 'progressao' : 'condicao',
      observacao: texto(e && e.observacao, 300), duracao: texto(e && e.duracao, 80),
    })).filter((e) => e.id && e.nome);
    const rea = j.reanimacao && typeof j.reanimacao === 'object' ? j.reanimacao : null;
    const reanimacao = rea ? {
      tentativas: (Array.isArray(rea.tentativas) ? rea.tentativas : []).slice(0, REANIMACAO.maxTentativas)
        .map((t) => ({ ok: !!(t && t.ok), r: t && t.r != null ? inteiro(t.r, 1, 20, 1) : null, ajuda: !!(t && t.ajuda) })),
      acumulado: inteiro(rea.acumulado, 0, 999, 0), // cura recebida em 0 PV (só vale no 3º Sucesso)
    } : null;
    // Mortes empilhadas: cada Morte guarda a anterior em `anterior` (reverter recupera todas de uma vez).
    const normalizarMorte = (mo, prof) => {
      if (!mo || typeof mo !== 'object' || prof > LIMITES.nivelMax + 2) return null;
      return {
        nivel1: !!mo.nivel1, definitiva: !!mo.definitiva, nivelAntes: inteiro(mo.nivelAntes, 1, LIMITES.nivelMax, 1),
        missoes: inteiro(mo.missoes, 0, 99, 0), marco: inteiro(mo.marco, 1, LIMITES.nivelMax, 1), em: texto(mo.em, 40),
        antes: mo.antes && typeof mo.antes === 'object' ? fotoSegura(mo.antes) : null,
        anterior: normalizarMorte(mo.anterior, prof + 1),
      };
    };
    const morte = normalizarMorte(j.morte, 0);
    // Quem ganhou o quê em cada Nível (preenchido na aprovação de uma evolução): serve para reverter o Nível perdido por Morte.
    const historico = {};
    for (const [n, g] of Object.entries(d.historico && typeof d.historico === 'object' ? d.historico : {})) {
      const nv = Number(n);
      if (!Number.isInteger(nv) || nv < 2 || nv > LIMITES.nivelMax || !g || typeof g !== 'object') continue;
      historico[nv] = { atributo: dentro(g.atributo, ATRIBUTO_IDS), pericia: dentro(g.pericia, PERICIA_IDS), habilidade: habilidadePorId(g.habilidade) ? g.habilidade : '' };
    }

    const resultado = {
      nome: texto(d.nome, 40),
      conceito: texto(d.conceito, 120),
      historia: texto(d.historia, 3000),
      origem,
      origemPericias,
      origemTreino: dentro(d.origemTreino, PERICIA_IDS),
      origemArma: dentro(d.origemArma, ARMAS_OPERARIO), // Operário: a arma-ferramenta escolhida
      classe: dentro(d.classe, LIVRO.CLASSES.map((c) => c.id)),
      nivel: inteiro(d.nivel, 1, LIMITES.nivelMax, 1),
      atributos,
      pericias,
      treinoExtra: dentro(d.treinoExtra, PERICIA_IDS),
      habilidades,
      equipamentoInicial: dentro(d.equipamentoInicial, ['A', 'B', 'C']),
      bonus,
      itens,
      municoes,
      kendo: { placas: inteiro(d.kendo && d.kendo.placas, 0, 3, 0) },
      moedas: inteiro(d.moedas, 0, 99, 0),
      historico,
      anotacoes: texto(d.anotacoes, 3000),
      receitas: (Array.isArray(d.receitas) ? d.receitas : []).filter((id, k, a) => ARSENAL.RECEITAS.some((r) => r.id === id) && a.indexOf(id) === k),
      // Valores de jogo (mudam durante a partida). null = "cheio" (igual ao máximo).
      jogo: {
        pv: j.pv == null ? null : inteiro(j.pv, 0, 999, 0),
        pvTemp: inteiro(j.pvTemp, 0, 999, 0),
        sa: j.sa == null ? null : inteiro(j.sa, 0, 99, 0),
        bi: inteiro(j.bi, 0, 999, 0),
        condicoes,
        // Usos de benefícios da Origem (1/Descanso Completo etc.): { academico: true, ... }
        usosOrigem: Object.fromEntries(Object.entries(j.usosOrigem && typeof j.usosOrigem === 'object' ? j.usosOrigem : {})
          .filter(([k, v]) => /^[a-z-]{1,24}$/.test(k) && v === true)),
        efeitosMestre, reanimacao, morte,
      },
    };
    garantirEquipamentoDeClasse(resultado);
    return resultado;
  }

  // Itens Característicos da Classe que entram de fato no Inventário (Hatchet do Agente, Colete de Placas Kendo do Operador).
  // Idempotente: tira os de outra Classe e põe os que faltam no FIM da lista (a posição dos outros itens não muda).
  // Os que são só texto (Gazua, Kits, Pente Estendido) ficam em LIVRO.EQUIPAMENTO_CLASSE e não vão para `itens`.
  function garantirEquipamentoDeClasse(d) {
    const lista = (LIVRO.EQUIPAMENTO_CLASSE[d.classe] || []).filter((e) => e.ref);
    const refs = lista.map((e) => e.ref);
    const vistos = new Set();
    d.itens = d.itens.filter((i) => {
      if (!i.deClasse) return true;
      if (!refs.includes(i.ref) || vistos.has(i.ref)) return false;
      vistos.add(i.ref);
      return true;
    });
    for (const e of lista) {
      if (vistos.has(e.ref)) continue;
      const cat = ARSENAL.itemPorId(e.ref);
      if (!cat) continue;
      d.itens.push({ nome: cat.nome, espacos: 0, nota: '', ref: cat.id, mun: 0, pecas: [], equip: cat.tipo === 'protecao' && !d.itens.some((i) => i.equip), deClasse: true });
    }
    return d;
  }

  /* ---------- Cálculos ---------- */

  const contarAte = (niveis, nivel) => niveis.filter((n) => n <= nivel).length;

  // Perícias que recebem treinamento gratuito (Origem e Tentativa e Erro).
  function periciasGratuitas(d) {
    const livres = new Set();
    if (d.origemTreino) livres.add(d.origemTreino);
    if (d.habilidades.includes('tentativa-e-erro') && d.treinoExtra) livres.add(d.treinoExtra);
    return livres;
  }

  // A "outra" Perícia da Origem entra na lista permitida da Classe na criação.
  function outraPericiaDaOrigem(d) {
    const o = origemPorId(d.origem);
    if (!o) return '';
    const duas = o.pericias || d.origemPericias;
    return duas.find((p) => p && p !== d.origemTreino) || '';
  }

  function somaBonus(d) {
    const total = { pv: 0, sa: 0, bi: 0, defesa: 0, inventario: 0, movimento: 0 };
    const fontes = [origemPorId(d.origem), ...d.habilidades.map(habilidadePorId)];
    for (const fonte of fontes) {
      if (fonte && fonte.bonus) for (const k of BONUS_IDS) total[k] += fonte.bonus[k] || 0;
    }
    for (const k of BONUS_IDS) total[k] += d.bonus[k];
    return total;
  }

  function faseBI(bi, biMax) {
    if (biMax <= 0) return { colapso: false, fase: 1 };
    if (bi >= biMax) return { colapso: true, fase: null };
    return { colapso: false, fase: Math.floor((bi * 5) / biMax) + 1 };
  }

  /* ---------- Arsenal: Espaços, proteção, capacidade ---------- */

  const catalogo = (item) => (item && item.ref ? ARSENAL.itemPorId(item.ref) : null);
  const pecasDoItem = (item) => (item.pecas || []).map(ARSENAL.pecaPorId).filter(Boolean);

  // Espaços que o item ocupa (item do Arsenal: valor do livro; item livre: o que a pessoa digitou).
  function espacosDoItem(item) {
    if (item.deClasse) return 0; // Item Característico da Classe: não ocupa Espaços
    const cat = catalogo(item);
    if (!cat) return item.espacos;
    if (cat.tipo !== 'arma') return cat.espacos ?? 1; // sem Espaços indicados no livro, o item ocupa 1
    const pecas = pecasDoItem(item);
    let e = cat.modular ? (pecas.length >= 2 ? 2 : 1) : cat.espacos;
    for (const p of pecas) if (p.mods.espacosArma) e = Math.max(e, p.mods.espacosArma);
    return e;
  }

  // Munições da mesma pilha (grupo) dividem os Espaços: ex.: Cartuchos GM 79 comuns e especiais, 10 por Espaço.
  function espacosMunicao(municoes) {
    const pilhas = {};
    for (const m of ARSENAL.MUNICOES) pilhas[m.grupo || m.id] = (pilhas[m.grupo || m.id] || 0) + (municoes[m.id] || 0);
    return Object.entries(pilhas).reduce((s, [id, q]) => s + Math.ceil(q / ARSENAL.municaoPorId(id).porEspaco), 0);
  }

  // Colete equipado (só um vale): { def, rd, capAgi } ou null.
  function protecaoEquipada(d) {
    const item = d.itens.find((i) => i.equip && catalogo(i) && catalogo(i).tipo === 'protecao');
    if (!item) return null;
    const cat = catalogo(item);
    const v = cat.kendo ? ARSENAL.KENDO[d.kendo.placas] : cat;
    return { nome: item.nome, def: v.def, rd: v.rd, capAgi: v.capAgi };
  }

  // Bolsa e Pochete não acumulam: vale a maior.
  const bonusExpansao = (d) =>
    d.itens.reduce((m, i) => { const c = catalogo(i); return c && c.tipo === 'expansao' ? Math.max(m, c.bonus) : m; }, 0);

  // Munição comum da arma + variantes (mesma pilha/grupo): ex.: 9 mm comum e 9 mm Alto Impacto.
  function tiposDeMunicao(cat) {
    if (!cat || !cat.municao) return [];
    return ARSENAL.MUNICOES.filter((m) => m.id === cat.municao || m.grupo === cat.municao);
  }

  // Capacidade máxima do carregador (base + Peças).
  function capacidadeDaArma(item) {
    const cat = catalogo(item);
    if (!cat || cat.pente == null) return 0;
    let cap = cat.pente;
    for (const p of pecasDoItem(item)) {
      const c = p.mods.capacidade;
      cap += typeof c === 'object' ? (c[cat.familia] || 0) : (c || 0);
    }
    return cap;
  }

  function calcular(d) {
    const classe = classePorId(d.classe);
    const a = d.atributos;
    const b = somaBonus(d);
    const livres = periciasGratuitas(d);

    const pericias = {};
    const graus = {};
    let gastos = 0;
    // Morte no Nível 1: −2 em Testes de Atributo, Perícia e Ataque até subir de Nível (capítulo 4, "0 PV").
    const penMorte = d.jogo.morte && d.jogo.morte.nivel1 ? -2 : 0;
    for (const p of LIVRO.PERICIAS) {
      const efetivo = Math.max(d.pericias[p.id], livres.has(p.id) ? 1 : 0);
      graus[p.id] = efetivo;
      pericias[p.id] = a[p.atributo] + LIVRO.GRAUS[efetivo].bonus + penMorte;
      gastos += efetivo - (livres.has(p.id) ? 1 : 0);
    }
    const pontosTotal = classe ? classe.pontos + contarAte(LIVRO.PROGRESSAO.pontoPericia, d.nivel) : 0;

    const pvMax = classe ? (classe.pvPorNivel + a.VIG) * d.nivel + b.pv : 0;
    const saMax = Math.max(0, a.AGI + a.AST + b.sa);
    const biMax = classe ? classe.biBase + a.AST + b.bi : 0;

    const pv = d.jogo.pv == null ? pvMax : Math.min(d.jogo.pv, pvMax);
    const sa = d.jogo.sa == null ? saMax : Math.min(d.jogo.sa, saMax);
    const bi = Math.min(d.jogo.bi, Math.max(biMax, 0));

    const espacosItens = d.itens.reduce((s, i) => s + espacosDoItem(i), 0) + espacosMunicao(d.municoes);
    const espacosMoedas = Math.ceil(d.moedas / 3);

    // Defesa: 10 + AGI (limitada pelo colete) + colete + bônus. Desorientado perde AGI; Exposto -2.
    const prot = protecaoEquipada(d);
    const cond = condicoesEfetivas(d);
    let agiDefesa = cond.includes('desorientado') ? 0 : a.AGI;
    if (prot && prot.capAgi != null) agiDefesa = Math.min(agiDefesa, prot.capAgi);
    const defesa = 10 + agiDefesa + (prot ? prot.def : 0) + b.defesa - (cond.includes('exposto') ? 2 : 0);

    // Movimento: Fase 2 a 4 da BI +3 m; Fase 5 -6 m (perde os benefícios); Intoxicado -3 m.
    const fase = faseBI(bi, biMax);
    let movimento = 9 + b.movimento;
    if (fase.fase >= 2 && fase.fase <= 4) movimento += 3;
    else if (fase.fase === 5) movimento -= 6;
    if (cond.includes('intoxicado')) movimento -= 3;
    movimento = Math.max(0, movimento);

    return {
      pvMax, saMax, biMax, pv, sa, bi, pvTemp: d.jogo.pvTemp,
      vulneravel: pvMax > 0 && pv * 5 <= pvMax,
      desacordado: pvMax > 0 && pv === 0,
      faseBI: fase,
      defesa,
      rd: prot ? prot.rd : 0,
      iniciativa: a.AGI,
      movimento,
      inventarioMax: 4 + a.FOR + b.inventario + bonusExpansao(d),
      inventarioUsado: espacosItens + espacosMoedas,
      pericias, graus,
      passivos: {
        percepcao: 10 + pericias.percepcao,
        fortitude: 10 + pericias.fortitude,
        reflexos: 10 + pericias.reflexos,
        vontade: 10 + pericias.vontade,
      },
      pontosPericia: { total: pontosTotal, gastos },
      penalidadeMorte: penMorte,
      bonus: b,
    };
  }

  // Quantas Habilidades de cada tipo a personagem tem direito neste Nível.
  function vagasDeHabilidade(nivel) {
    const P = LIVRO.PROGRESSAO;
    return {
      basica: contarAte(P.basica, nivel),
      avancada: contarAte(P.avancada, nivel),
      superior: contarAte(P.superior, nivel),
      avassaladora: contarAte(P.avassaladora, nivel),
    };
  }

  /* ---------- Arsenal: Proficiência, ataque e dano (capítulo 3) ---------- */

  const ORDEM_GRAU = ['comum', 'tatica', 'militar', 'exotica'];
  const ate = (grau, limite) => ORDEM_GRAU.indexOf(grau) <= ORDEM_GRAU.indexOf(limite);

  // Proficiência por Classe (e Habilidades que a ampliam). Corpo a Corpo Comum/Tática: todas as Classes.
  function temProficiencia(d, arma) {
    if (!arma || !arma.familia) return true;
    if (arma.familia === 'corpo') return !arma.grau || ate(arma.grau, 'tatica');
    const hab = (id) => d.habilidades.includes(id);
    if (d.classe === 'agente') {
      if (arma.id === 'gm-79' || arma.id === 'killer7') return true;
      if (arma.familia === 'pistola' || arma.familia === 'smg') return ate(arma.grau, 'militar');
      if (arma.familia === 'escopeta') return ate(arma.grau, 'tatica');
      return false;
    }
    if (d.classe === 'autodidata') {
      if (arma.familia === 'pistola') return ate(arma.grau, 'tatica');
      if (arma.familia === 'escopeta') return arma.grau === 'comum';
      if (arma.familia === 'smg') return ate(arma.grau, 'tatica');
      if (arma.familia === 'magnum') return hab('arsenal-improvavel');
      return false;
    }
    if (d.classe === 'operador') {
      if (arma.familia === 'magnum' || arma.familia === 'especial') return hab('armamento-especial');
      return true;
    }
    return false;
  }

  /* Dados: "2d4+1d6+3" */
  function somaDados(dano, extra) {
    const m = /^(\d+)d(\d+)$/.exec(dano || '');
    return m ? `${Number(m[1]) + extra}d${m[2]}` : dano;
  }

  // Rola uma expressão. explode: cada resultado máximo gera outro dado (Motosserra). rng devolve [0,1).
  function rolarExpressao(expr, rng = Math.random, explode = false) {
    const partes = [];
    let total = 0;
    const termos = String(expr || '').replace(/\s+/g, '').replace(/-/g, '+-').split('+').filter(Boolean);
    for (const t of termos) {
      const m = /^(-?)(\d+)d(\d+)$/.exec(t);
      if (m) {
        const sinal = m[1] ? -1 : 1;
        const lado = Number(m[3]);
        const dados = [];
        const n = Math.min(Number(m[2]), 50);
        for (let i = 0; i < n; i++) {
          let v = 1 + Math.floor(rng() * lado);
          dados.push(v);
          let extras = 0;
          while (explode && v === lado && extras < 20) { v = 1 + Math.floor(rng() * lado); dados.push(v); extras++; }
        }
        const soma = sinal * dados.reduce((s, x) => s + x, 0);
        partes.push({ termo: t, dados, soma });
        total += soma;
      } else if (/^-?\d+$/.test(t)) {
        partes.push({ termo: t, dados: [], soma: Number(t) });
        total += Number(t);
      }
    }
    return { total, partes };
  }

  // Fontes de ataque: itens da Ficha ligados a uma arma do Arsenal + ataques básicos.
  function armasDaFicha(d) {
    const lista = [];
    d.itens.forEach((item, idx) => { const c = catalogo(item); if (c && c.tipo === 'arma') lista.push({ idx, item, cat: c }); });
    return lista;
  }

  const DESV_CONDICOES = { cego: 'Cego', caido: 'Caído', imobilizado: 'Imobilizado', intoxicado: 'Intoxicado' };

  // Modos de ataque que a arma da Ficha oferece a esta personagem (arma + Peças + Proficiência).
  // Devolve [{ id, rotulo }]; o primeiro é o ataque comum (a Chicago Sweeper só tem Rajada).
  function modosDaArma(d, item) {
    const cat = catalogo(item);
    if (!cat || cat.tipo !== 'arma') return [{ id: 'normal', rotulo: 'Atacar' }];
    const pecas = pecasDoItem(item);
    const prof = temProficiencia(d, cat);
    const lista = [];
    if (!cat.soRajada) lista.push({ id: 'normal', rotulo: 'Atacar' });
    if (prof && !cat.soRajada && (cat.cadenciado || pecas.some((p) => p.mods.habilitaCadenciado))) lista.push({ id: 'cadenciado', rotulo: 'Disparo Cadenciado' });
    if (prof && cat.rajada) lista.push({ id: 'rajada', rotulo: 'Rajada' });
    if (cat.carregado) lista.push({ id: 'carregado', rotulo: 'Disparo Carregado' });
    if (cat.continuado) lista.push({ id: 'continuado', rotulo: 'Ataque Continuado' });
    return lista;
  }

  // "Sobe uma categoria de dado": d4 → d6 → d8 → d10 → d12 (só o primeiro termo de uma fórmula como '1d4').
  function subirDado(expr) {
    const ordem = [4, 6, 8, 10, 12];
    return String(expr).replace(/^(\d+)d(\d+)/, (t, n, f) => { const k = ordem.indexOf(Number(f)); return k < 0 || k === ordem.length - 1 ? t : `${n}d${ordem[k + 1]}`; });
  }

  // Desgarrado: ao aumentar a BI, recebe PV Temporários = metade da BI atual (arredondada para baixo).
  // Devolve o texto do aviso ou ''. Não soma com PV Temporários que já existam: vale o maior.
  function aoAumentarBI(d, biAntes) {
    if (d.origem !== 'desgarrado' || d.jogo.bi <= biAntes) return '';
    const ganho = Math.floor(d.jogo.bi / 2);
    if (ganho > d.jogo.pvTemp) d.jogo.pvTemp = ganho;
    return `Desgarrado: ${ganho} PV Temporários pela BI ${d.jogo.bi}.`;
  }

  /*
   * Monta o ataque sem rolar nada. fonte = item da Ficha (arma do Arsenal) ou o id de um ataque básico.
   * op = { modo: 'normal'|'cadenciado'|'rajada'|'carregado'|'continuado', acumulo (Lança-Chamas: 0 a 3), arremesso, mirar, vantagem, desvantagem }
   */
  function montarAtaque(d, c, fonte, op = {}) {
    const basico = typeof fonte === 'string' ? ARSENAL.ATAQUES_BASICOS.find((a) => a.id === fonte) : null;
    const item = basico ? null : fonte;
    const cat = basico ? { ...basico, familia: 'corpo', pente: null } : catalogo(item);
    if (!cat || (!basico && cat.tipo !== 'arma')) return null;
    const pecas = item ? pecasDoItem(item) : [];
    const avisos = [];
    const corpo = cat.familia === 'corpo';
    const arremesso = !!op.arremesso && (basico ? !!basico.arremesso : !!cat.arremessavel || /Arremess/.test(cat.props || ''));
    const aCorpo = corpo && !arremesso;
    const periciaId = aCorpo ? 'luta' : 'pontaria';
    const atributo = aCorpo ? 'FOR' : 'AGI';

    // Modo
    let modo = ['cadenciado', 'rajada', 'carregado', 'continuado'].includes(op.modo) ? op.modo : 'normal';
    const proficiente = temProficiencia(d, cat);
    const habilitaCad = pecas.some((p) => p.mods.habilitaCadenciado);
    if (cat.soRajada) modo = 'rajada';
    if (modo === 'cadenciado' && !(cat.cadenciado || habilitaCad)) { modo = 'normal'; avisos.push('Esta arma não permite Disparo Cadenciado.'); }
    if (modo === 'rajada' && !cat.rajada) { modo = 'normal'; avisos.push('Esta arma não permite Rajada.'); }
    if (modo === 'carregado' && !cat.carregado) modo = 'normal';
    if (modo === 'continuado' && !cat.continuado) modo = 'normal';
    if ((modo === 'cadenciado' || modo === 'rajada') && !proficiente) { modo = 'normal'; avisos.push('Sem Proficiência não há Rajada nem Disparo Cadenciado.'); }

    // Consumo de munição
    let consumo = 0;
    let disparos = 1; // Engate Triplo da Besta: um Teste de Ataque por virote
    if (!corpo) {
      consumo = cat.consumo || 1;
      if (modo === 'normal' && pecas.some((p) => p.mods.habilitaEngate)) {
        disparos = Math.max(1, Math.min(3, item.mun));
        consumo = disparos;
      }
      if (modo === 'cadenciado') consumo = habilitaCad && cat.id === 'matilda' ? 3 : 5;
      if (modo === 'rajada') consumo = 10;
      if (modo === 'carregado') consumo = cat.carregado.consumo;
    }

    // Dano
    let dados = cat.dano;
    // Lutador (Origem) e Casca-Grossa (Habilidade): Ataque Desarmado sobe uma categoria de dado (acumulam);
    // Arma Improvisada só sobe com o Lutador. Não vale para Arremesso (a Improvisada arremessada usa a regra normal da arma).
    if (basico && basico.id === 'desarmado') {
      if (d.origem === 'lutador') dados = subirDado(dados);
      if (d.habilidades.includes('casca-grossa')) dados = subirDado(dados);
    }
    if (basico && basico.id === 'improvisada' && d.origem === 'lutador') dados = subirDado(dados);
    if (modo === 'carregado') dados = cat.carregado.dano;
    if (modo === 'cadenciado') dados = somaDados(dados, 2);
    // Chama Contínua do Lança-Chamas: 3d6 e +1d6 cumulativo por ataque seguido, até 6d6.
    const acumulo = modo === 'continuado' ? Math.max(0, Math.min(3, Math.trunc(Number(op.acumulo) || 0))) : 0;
    if (modo === 'continuado') dados = somaDados(dados, acumulo);
    // Munição variante carregada na arma (ex.: 9 mm Alto Impacto +1d6; avisos de efeito).
    const munVar = item && item.munTipo ? ARSENAL.municaoPorId(item.munTipo) : null;
    for (const p of pecas) if (p.mods.danoDados) dados = somaDados(dados, p.mods.danoDados);
    const extras = [];
    if (munVar && munVar.danoExtra) extras.push(munVar.danoExtra);
    if (munVar && munVar.aviso) avisos.push(munVar.aviso);
    for (const p of pecas) if (p.mods.danoExtra) extras.push(p.mods.danoExtra);
    if (!corpo && d.habilidades.includes('armeira-autodidata')) for (let i = 0; i < pecas.length; i++) extras.push('1d4');
    const fase = c.faseBI.fase;
    if (aCorpo && fase === 4) extras.push('1d4');
    // Rajada usa o Dano base da arma, sem somar o Atributo (decisão do dono da mesa).
    // Operário: com a arma-ferramenta escolhida, soma 2 × FOR (o FOR adicional não é multiplicado no crítico) e +1 no Ataque.
    const operario = !!(item && d.origem === 'operario' && d.origemArma && item.ref === d.origemArma && corpo);
    const fixoBase = cat.mortal || modo === 'rajada' ? 0 : d.atributos[atributo];
    const fixoSemMult = operario && fixoBase ? d.atributos.FOR : 0;
    const fixo = fixoBase + fixoSemMult;
    const semDano = !!cat.mortal || !dados;
    const formula = semDano ? '' : [dados, ...extras, ...(fixo ? [String(fixo)] : [])].join('+');

    // Teste de ataque
    const partes = [{ nome: LIVRO.PERICIAS.find((p) => p.id === periciaId).nome, valor: c.pericias[periciaId] }];
    if (fase === 3) partes.push({ nome: 'BI Fase 3', valor: 2 });
    if (fase === 4) partes.push({ nome: 'BI Fase 4', valor: 3 });
    if (d.habilidades.includes('armeiro') && pecas.length) partes.push({ nome: 'Armeiro', valor: pecas.length });
    if (op.mirar && !corpo) partes.push({ nome: 'Mirar', valor: 2 });
    if (operario) partes.push({ nome: 'Operário', valor: 1 });
    const bonus = partes.reduce((s, p) => s + p.valor, 0);

    const motivosDesv = [];
    if (op.desvantagem) motivosDesv.push('marcada por você');
    if (!proficiente) motivosDesv.push('sem Proficiência');
    if (cat.desvantagem) motivosDesv.push(cat.nome);
    if (fase === 5) motivosDesv.push('BI Fase 5');
    const condAtivas = condicoesEfetivas(d);
    for (const [id, nome] of Object.entries(DESV_CONDICOES)) if (condAtivas.includes(id)) motivosDesv.push(nome);
    // Militar: depois de matar um inimigo com arma de fogo, o primeiro Ataque com arma de fogo do turno seguinte tem Vantagem.
    const militar = d.origem === 'militar' && !corpo && !!(d.jogo.usosOrigem && d.jogo.usosOrigem.militar);
    const vant = !!op.vantagem || militar;
    const desv = motivosDesv.length > 0;
    const vantagem = vant && !desv ? 'vantagem' : desv && !vant ? 'desvantagem' : 'normal';
    if (condAtivas.some((x) => ['atordoado', 'incapacitado', 'desorientado'].includes(x))) avisos.push('Uma Condição da Ficha impede Atacar.');

    let crit = cat.crit;
    for (const p of pecas) if (p.mods.crit) crit -= p.mods.crit;
    crit = Math.max(2, crit);

    const municaoAtual = item ? item.mun : 0;
    const semMunicao = !corpo && consumo > municaoAtual;
    return {
      nome: cat.nome, familia: cat.familia, modo, arremesso, proficiente, avisos, disparos, acumulo,
      municaoNome: munVar ? munVar.nome : null,
      pericia: periciaId, partes, bonus,
      vantagem, motivosDesv, dados, extras, fixo, fixoSemMult, formula, semDano, militar, operario,
      crit, mult: cat.mult, explode: !!cat.explode,
      rolaAtaque: modo !== 'rajada' && !cat.mortal,
      salvamento: modo === 'rajada' ? 'Rajada (Ação Completa), Cone de 4,5 m: todos na área, aliados inclusive, fazem Reflexos DT 12. O Dano abaixo é o total: o Mestre aplica a metade em quem passar.' : '',
      consumo, municaoAtual, semMunicao, municaoId: cat.municao || null,
      mortal: !!cat.mortal,
    };
  }

  // Rola o ataque montado. Devolve tudo o que a tela precisa mostrar.
  function resolverAtaque(m, rng = Math.random) {
    // Engate Triplo: um Teste de Ataque (e um Dano) por virote.
    if (m.disparos > 1) return { multi: Array.from({ length: m.disparos }, () => resolverAtaque({ ...m, disparos: 1 }, rng)) };
    if (!m.rolaAtaque) {
      const area = m.semDano ? null : rolarExpressao(m.formula, rng, m.explode);
      return { d20: [], escolhido: null, total: null, critico: false, critSeAcertar: false, dano: area, danoCritico: null };
    }
    const qtd = m.vantagem === 'normal' ? 1 : 2;
    const d20 = Array.from({ length: qtd }, () => 1 + Math.floor(rng() * 20));
    const escolhido = m.vantagem === 'desvantagem' ? Math.min(...d20) : Math.max(...d20);
    const dano = m.semDano ? null : rolarExpressao(m.formula, rng, m.explode);
    const critico = escolhido === 20;
    const critSeAcertar = !critico && m.crit < 20 && escolhido >= m.crit;
    return {
      d20, escolhido, total: escolhido + m.bonus, critico, critSeAcertar, dano,
      danoCritico: dano ? (dano.total - (m.fixoSemMult || 0)) * m.mult + (m.fixoSemMult || 0) : null,
    };
  }

  // Gasta munição do pente (o que tem no pente é da arma; a reserva fica em d.municoes). Devolve true se gastou.
  function gastarMunicao(item, consumo) {
    if (consumo > item.mun) return false;
    item.mun -= consumo;
    return true;
  }

  // Recarrega a arma. tipo = id da munição (comum ou variante); sem tipo, mantém a que já está na arma.
  // Regra do livro: ao recarregar antes de esvaziar, o que sobrou volta à reserva e a arma é preenchida a partir dela.
  // Devolve { n, tipo } ou { erro } (nada muda se der erro).
  function recarregar(d, item, tipo) {
    const cat = catalogo(item);
    if (!cat || cat.pente == null || !cat.municao) return { erro: 'Esta arma não usa carregador.' };
    const atual = item.munTipo || cat.municao;
    const novo = tipo || atual;
    if (!tiposDeMunicao(cat).some((m) => m.id === novo)) return { erro: 'Esta munição não serve nesta arma.' };
    const copia = { mun: item.mun, munTipo: item.munTipo, reserva: { ...d.municoes } };
    const usadoAntes = calcular(d).inventarioUsado;
    const devolve = item.mun;
    if (devolve > 0) d.municoes[atual] = (d.municoes[atual] || 0) + devolve;
    item.mun = 0;
    const apos = calcular(d);
    if (devolve > 0 && apos.inventarioUsado > apos.inventarioMax && apos.inventarioUsado > usadoAntes) {
      item.mun = copia.mun; d.municoes = copia.reserva;
      return { erro: 'Sem Espaço no Inventário para guardar a munição que sai da arma. Libere um Espaço e tente de novo.' };
    }
    const falta = Math.max(0, capacidadeDaArma(item) - item.mun);
    const reserva = d.municoes[novo] || 0;
    const n = Math.min(falta, reserva);
    item.mun += n;
    if (reserva - n > 0) d.municoes[novo] = reserva - n; else delete d.municoes[novo];
    if (novo === cat.municao) delete item.munTipo; else item.munTipo = novo;
    return { n, tipo: novo };
  }

  // Descanso Completo (1 h): recupera todos os PV e SA; PV Temporários terminam. BI e Condições não mudam sozinhos.
  function descansoCompleto(d) {
    d.jogo.pv = null;
    d.jogo.sa = null;
    d.jogo.pvTemp = 0;
    d.jogo.usosOrigem = {}; // benefícios "1/Descanso Completo" voltam
    d.jogo.reanimacao = null;
  }

  // Descanso Parcial (30 min): rola Nível dados de Vida (d8 Autodidata, d10 Agente, d12 Operador) e recupera o total em PV.
  // Não recupera SA nem pausa Condições. manual = total rolado fora do app (Modo Manual).
  function descansoParcial(d, opcoes = {}) {
    const classe = classePorId(d.classe);
    if (!classe) return null;
    const c = calcular(d);
    const lado = classe.pvPorNivel;
    let rolagem = null;
    let total;
    if (opcoes.manual != null) total = Math.max(0, Math.trunc(Number(opcoes.manual)) || 0);
    else { rolagem = rolarExpressao(`${d.nivel}d${lado}`, opcoes.rng || Math.random); total = rolagem.total; }
    const novo = Math.min(c.pvMax, c.pv + total);
    d.jogo.pv = novo >= c.pvMax ? null : novo;
    if (novo > 0) d.jogo.reanimacao = null;
    return { expr: `${d.nivel}d${lado}`, dados: rolagem ? rolagem.partes[0].dados : null, total, ganho: novo - c.pv };
  }

  // Usa um consumível de cura. manual = { cura, bi, pvTemp } (valores rolados fora do app). Remove o item.
  function usarConsumivel(d, idx, opcoes = {}) {
    const item = d.itens[idx];
    const cat = catalogo(item);
    if (!cat || cat.tipo !== 'consumivel' || cat.uso === false) return null;
    const c = calcular(d);
    const rng = opcoes.rng || Math.random;
    const manual = opcoes.manual || {};
    const rel = { nome: cat.nome, cura: 0, bi: 0, pvTemp: 0, semIntoxicacao: false, texto: [] };
    const valor = (chave, expr) => (manual[chave] != null ? Math.max(0, Math.trunc(Number(manual[chave])) || 0) : rolarExpressao(expr, rng).total);
    let pv = c.pv;
    if (cat.curaTotal) { rel.cura = c.pvMax - pv; pv = c.pvMax; rel.texto.push('Recupera todos os PV'); }
    else if (cat.cura) { rel.cura = valor('cura', cat.cura); pv = Math.min(c.pvMax, pv + rel.cura); rel.texto.push(`+${rel.cura} PV`); }
    if (c.pv === 0 && pv > 0) { curaEmZeroPV(d, pv); rel.texto.push('Cura acumulada: só desperta no 3º Sucesso da Reanimação'); }
    else d.jogo.pv = pv >= c.pvMax ? null : pv;
    if (cat.bi) { rel.bi = valor('bi', cat.bi); d.jogo.bi = Math.max(0, d.jogo.bi - rel.bi); rel.texto.push(`-${rel.bi} BI`); }
    if (cat.pvTemp) { rel.pvTemp = valor('pvTemp', cat.pvTemp); d.jogo.pvTemp = Math.max(d.jogo.pvTemp, rel.pvTemp); rel.texto.push(`${rel.pvTemp} PV Temporários`); }
    if (cat.semIntoxicacao) {
      const k = d.jogo.condicoes.indexOf('intoxicado');
      if (k >= 0) { d.jogo.condicoes.splice(k, 1); rel.semIntoxicacao = true; rel.texto.push('Intoxicação removida'); }
    }
    d.itens.splice(idx, 1);
    return rel;
  }

  // Itens que a escolha de Equipamento Inicial acrescenta (Erva Verde + Lanterna Simples + opção da Classe).
  function equipamentoInicial(classeId, opcao) {
    const classe = classePorId(classeId);
    const escolha = classe && classe.equipamento[opcao];
    if (!escolha) return null;
    // Itens que existem no Arsenal viram itens do catálogo (arma já carregada, colete já equipado).
    const itens = [...LIVRO.EQUIPAMENTO_COMUM, ...escolha.itens].map((i) => {
      const cat = ARSENAL.itemPorNome(i.nome);
      if (!cat) return { nome: i.nome, espacos: i.espacos, nota: '', ref: '', mun: 0, pecas: [], equip: false };
      return {
        nome: cat.nome, espacos: cat.espacos, nota: '', ref: cat.id, pecas: [],
        mun: cat.tipo === 'arma' && cat.pente != null ? cat.pente : 0,
        equip: cat.tipo === 'protecao',
      };
    });
    return { itens, moedas: escolha.moedas };
  }

  // Aplica (ou troca) o equipamento inicial no rascunho: tira o da opção anterior e põe o da nova.
  function aplicarEquipamentoInicial(d, opcao) {
    const novo = equipamentoInicial(d.classe, opcao);
    if (!novo) return false;
    const antigo = d.equipamentoInicial ? equipamentoInicial(d.classe, d.equipamentoInicial) : null;
    if (d.itens.some((i) => i.inicial)) d.itens = d.itens.filter((i) => !i.inicial);
    else if (antigo) { // Fichas antigas, sem a marca: tira o primeiro item de mesmo nome de cada item da opção anterior
      for (const a of antigo.itens) { const k = d.itens.findIndex((i) => i.nome === a.nome); if (k >= 0) d.itens.splice(k, 1); }
    }
    d.itens = [...novo.itens.map((i) => ({ ...i, inicial: true })), ...d.itens];
    // Só um colete fica equipado: o do equipamento inicial vale, o Colete Kendo (Operador) fica na bolsa de Classe.
    if (novo.itens.some((i) => i.equip)) d.itens.forEach((i) => { if (i.deClasse) i.equip = false; });
    garantirEquipamentoDeClasse(d);
    d.moedas = Math.min(99, Math.max(0, d.moedas - (antigo ? antigo.moedas : 0)) + novo.moedas);
    d.equipamentoInicial = opcao;
    return true;
  }

  // Operário: a arma-ferramenta escolhida entra no Inventário (item `deOrigem`); trocar a escolha troca o item.
  // Só o rascunho chama isto. Sem escolha (ou outra Origem), o item da Origem sai.
  function aplicarArmaOrigem(d) {
    d.itens = d.itens.filter((i) => !i.deOrigem);
    const cat = d.origem === 'operario' && d.origemArma ? ARSENAL.armaPorId(d.origemArma) : null;
    if (!cat) return;
    d.itens.push({ nome: cat.nome, espacos: cat.espacos, nota: '', ref: cat.id, mun: 0, pecas: [], equip: false, deOrigem: true });
  }

  // Nomes dos itens do equipamento inicial escolhido que não estão mais no Inventário.
  function equipamentoInicialFaltando(d) {
    const eq = d.equipamentoInicial ? equipamentoInicial(d.classe, d.equipamentoInicial) : null;
    if (!eq) return [];
    const restantes = d.itens.map((i) => i.nome);
    const falta = [];
    for (const i of eq.itens) {
      const k = restantes.indexOf(i.nome);
      if (k >= 0) restantes.splice(k, 1); else falta.push(i.nome);
    }
    return falta;
  }

  /* ---------- Subir de Nível (capítulo 1, "Progressão de Personagem"; capítulo 6, "Progressão e Nível") ---------- */

  // Maior Nível liberado pela contagem opcional de Missões Completadas.
  function nivelPorMissoes(missoes) {
    const t = LIVRO.PROGRESSAO.missoes;
    let n = 1;
    for (let i = 0; i < t.length; i++) if (missoes >= t[i]) n = i + 1;
    return n;
  }

  // O que o Nível recebe: +1 Atributo, +1 Ponto de Perícia e/ou uma Habilidade (tipo indicado).
  function ganhosDoNivel(nivel) {
    const P = LIVRO.PROGRESSAO;
    const tier = ['basica', 'avancada', 'superior', 'avassaladora'].find((t) => P[t].includes(nivel)) || null;
    return { atributo: P.atributo.includes(nivel), pontoPericia: P.pontoPericia.includes(nivel), habilidade: tier };
  }

  // Foto da Ficha no Nível anterior: é o que a evolução não pode mudar.
  function fotoBase(d) {
    return JSON.parse(JSON.stringify({
      nivel: d.nivel, origem: d.origem, origemPericias: d.origemPericias, origemTreino: d.origemTreino, origemArma: d.origemArma, classe: d.classe,
      atributos: d.atributos, pericias: d.pericias, habilidades: d.habilidades, treinoExtra: d.treinoExtra,
    }));
  }

  // Na evolução, Identificação e Nível não são editáveis: volta ao valor da foto (+1 Nível).
  function travarEvolucao(d, base) {
    d.nivel = base.nivel + 1;
    d.origem = base.origem; d.origemPericias = base.origemPericias.slice(); d.origemTreino = base.origemTreino; d.origemArma = base.origemArma; d.classe = base.classe;
    return d;
  }

  // O que a evolução aprovada ganhou no Nível novo (para reverter o Nível se houver Morte): { [nivel]: { atributo, pericia, habilidade } }.
  function historicoDoNivel(d, base) {
    const atributo = ATRIBUTO_IDS.find((id) => d.atributos[id] > base.atributos[id]) || '';
    const pericia = PERICIA_IDS.find((id) => d.pericias[id] > base.pericias[id] && id !== d.treinoExtra) || '';
    const habilidade = d.habilidades.find((id) => !base.habilidades.includes(id)) || '';
    return { [d.nivel]: { atributo, pericia, habilidade } };
  }

  // Erros específicos de uma evolução (além de `validar`): nada do Nível anterior pode ser desfeito.
  function validarEvolucao(d, base) {
    const erros = [];
    if (!base) return erros;
    if (d.nivel !== base.nivel + 1) erros.push(`Uma evolução sobe exatamente 1 Nível (de ${base.nivel} para ${base.nivel + 1}).`);
    if (d.origem !== base.origem || d.classe !== base.classe || d.origemTreino !== base.origemTreino
      || d.origemArma !== base.origemArma || d.origemPericias.join() !== base.origemPericias.join()) erros.push('Origem e Classe não mudam ao subir de Nível.');
    const g = ganhosDoNivel(d.nivel);
    let ganhoAtr = 0;
    for (const id of ATRIBUTO_IDS) {
      if (d.atributos[id] < base.atributos[id]) erros.push('Atributos não podem diminuir ao subir de Nível.');
      ganhoAtr += d.atributos[id] - base.atributos[id];
    }
    if (ganhoAtr > (g.atributo ? 1 : 0)) {
      erros.push(g.atributo ? 'O Nível ' + d.nivel + ' concede só +1 Atributo.' : `O Nível ${d.nivel} não concede Atributo.`);
    }
    for (const p of PERICIA_IDS) {
      if (d.pericias[p] < base.pericias[p]) erros.push('O Treinamento já adquirido em Perícias não pode diminuir.');
    }
    for (const id of base.habilidades) {
      if (!d.habilidades.includes(id)) erros.push('Habilidades já escolhidas não podem ser trocadas ao subir de Nível.');
    }
    const novas = d.habilidades.filter((id) => !base.habilidades.includes(id)).map(habilidadePorId).filter(Boolean);
    if (novas.some((h) => h.tier !== g.habilidade)) {
      erros.push(g.habilidade ? `O Nível ${d.nivel} concede apenas Habilidade ${LIVRO.TIERS.find((t) => t.id === g.habilidade).nome}.` : `O Nível ${d.nivel} não concede Habilidade.`);
    }
    if (base.habilidades.includes('tentativa-e-erro') && d.treinoExtra !== base.treinoExtra) erros.push('A Perícia extra de Tentativa e Erro já foi escolhida.');
    // Pontos de Perícia: só o ponto do Nível (4 e 8), dentro das Perícias da Classe (capítulo 1, "Pontos de Perícia").
    const antes = calcular(normalizar({ ...d, ...JSON.parse(JSON.stringify(base)) }));
    const depois = calcular(d);
    if (depois.pontosPericia.gastos - antes.pontosPericia.gastos > (g.pontoPericia ? 1 : 0)) {
      erros.push(g.pontoPericia ? 'O Nível ' + d.nivel + ' concede só +1 Ponto de Perícia.' : `O Nível ${d.nivel} não concede Ponto de Perícia.`);
    }
    const cl = classePorId(d.classe);
    const permitidas = new Set(cl ? [...cl.permitidas, outraPericiaDaOrigem(d)].filter(Boolean) : []);
    for (const p of PERICIA_IDS) if (depois.graus[p] > antes.graus[p] && !permitidas.has(p) && p !== d.treinoExtra) erros.push('O Ponto de Perícia só vale para Perícias da sua Classe.');
    return [...new Set(erros)];
  }

  /* ---------- Reanimação e Morte (capítulo 4, "0 PV"; capítulo 6, "Progressão e Nível") ---------- */

  function estadoReanimacao(d) {
    const t = (d.jogo.reanimacao && d.jogo.reanimacao.tentativas) || [];
    const sucessos = t.filter((x) => x.ok).length;
    const falhas = t.length - sucessos;
    return { tentativas: t.length, sucessos, falhas, reanimou: sucessos >= REANIMACAO.sucessos, morreu: falhas >= REANIMACAO.falhas };
  }

  // Registra uma tentativa (ok = Sucesso). 3 Sucessos: acorda com 1 PV ou a cura acumulada, o que for maior. 3 Falhas: Morte (não aplicada aqui).
  function registrarTentativa(d, { ok, r = null, ajuda = false }) {
    const c = calcular(d);
    if (c.pv !== 0) return { erro: 'A personagem não está em 0 PV.' };
    const rea = d.jogo.reanimacao || { tentativas: [], acumulado: 0 };
    if (estadoReanimacao({ jogo: { reanimacao: rea } }).reanimou || estadoReanimacao({ jogo: { reanimacao: rea } }).morreu) return { erro: 'As tentativas já terminaram.' };
    if (rea.tentativas.length >= REANIMACAO.maxTentativas) return { erro: 'Máximo de 5 tentativas.' };
    rea.tentativas.push({ ok: !!ok, r, ajuda: !!ajuda });
    d.jogo.reanimacao = rea;
    const e = estadoReanimacao(d);
    if (e.reanimou) {
      const pv = Math.min(c.pvMax, Math.max(1, rea.acumulado));
      d.jogo.pv = pv >= c.pvMax ? null : pv;
      d.jogo.reanimacao = null;
      return { reanimou: true, pv };
    }
    return { reanimou: false, morreu: e.morreu };
  }

  // Cura recebida em 0 PV não desperta: fica acumulada (só vale no 3º Sucesso). Devolve true se acumulou.
  function curaEmZeroPV(d, valor) {
    if (calcular(d).pv !== 0) return false;
    const rea = d.jogo.reanimacao || { tentativas: [], acumulado: 0 };
    rea.acumulado = Math.min(999, rea.acumulado + Math.max(0, valor));
    d.jogo.reanimacao = rea;
    return true;
  }

  // Quantas Mortes estão registradas (empilhadas) na Ficha.
  function contarMortes(d) {
    let n = 0;
    for (let m = d.jogo.morte; m; m = m.anterior) n++;
    return n;
  }

  // Aplica a Morte: perde 1 Nível, revertendo seus benefícios (Atributo, Ponto de Perícia, Habilidade). No Nível 1: −2 em Testes até subir.
  // Regra do dono: as Mortes se somam (pode perder vários Níveis antes de recuperar). Morte definitiva = 2ª Morte seguida no Nível 1
  // (já havia uma Morte no Nível 1 sem recuperar). ctx = { missoes, marco } da Mesa no momento.
  // A Ficha volta à última Sala de Descanso: PV e SA cheios (o Inventário não é mexido).
  function aplicarMorte(d, ctx = {}) {
    const anterior = d.jogo.morte || null;
    if (anterior && anterior.definitiva) return { erro: 'A Morte definitiva já está registrada. Só o Mestre pode reverter.' };
    const antes = fotoSegura(d);
    const definitiva = d.nivel <= 1 && !!(anterior && anterior.nivel1);
    const morte = { nivel1: d.nivel <= 1, definitiva, nivelAntes: d.nivel, missoes: inteiro(ctx.missoes, 0, 99, 0), marco: inteiro(ctx.marco, 1, LIMITES.nivelMax, 1), em: new Date().toISOString(), antes, anterior };
    const perdeu = [];
    if (d.nivel > 1) {
      const n = d.nivel, g = ganhosDoNivel(n), h = (d.historico && d.historico[n]) || {};
      if (g.atributo) {
        const id = h.atributo && d.atributos[h.atributo] > 0 ? h.atributo : ATRIBUTO_IDS.slice().sort((a, b) => d.atributos[b] - d.atributos[a])[0];
        d.atributos[id]--; perdeu.push('+1 ' + id);
      }
      if (g.pontoPericia) {
        const livres = periciasGratuitas(d);
        const pagos = (p) => d.pericias[p] - (livres.has(p) ? 1 : 0);
        const id = h.pericia && pagos(h.pericia) > 0 ? h.pericia : PERICIA_IDS.slice().sort((a, b) => pagos(b) - pagos(a))[0];
        if (id && pagos(id) > 0) { d.pericias[id]--; perdeu.push('1 Ponto de Perícia'); }
      }
      if (g.habilidade) {
        const id = h.habilidade && d.habilidades.includes(h.habilidade) ? h.habilidade
          : d.habilidades.filter((x) => { const hb = habilidadePorId(x); return hb && hb.tier === g.habilidade; }).pop();
        if (id) { d.habilidades = d.habilidades.filter((x) => x !== id); if (id === 'tentativa-e-erro') d.treinoExtra = ''; perdeu.push('Habilidade'); }
      }
      d.nivel = n - 1;
    }
    d.jogo.morte = morte;
    d.jogo.reanimacao = null;
    d.jogo.pv = null; d.jogo.sa = null; d.jogo.pvTemp = 0;
    return { ok: true, perdeu, definitiva };
  }

  // Recuperação única (decisão do dono): as Mortes são várias, mas a recuperação desfaz todas de uma vez,
  // devolvendo Nível e benefícios da foto da Morte mais antiga (o estado antes de a primeira acontecer).
  function reverterMorte(d) {
    let m = d.jogo.morte;
    if (!m) return { erro: 'Não há Morte registrada.' };
    while (m.anterior) m = m.anterior;
    if (m.antes) {
      d.nivel = m.antes.nivel; d.atributos = { ...m.antes.atributos }; d.pericias = { ...m.antes.pericias };
      d.habilidades = m.antes.habilidades.slice(); d.treinoExtra = m.antes.treinoExtra;
    }
    d.jogo.morte = null;
    return { ok: true };
  }

  // Condição automática de reversão (Ficha Automática): nova Missão ou novo Marco desde a Morte (o Descanso Completo é o gatilho).
  // A Morte definitiva não volta sozinha nem pelo Jogador: só o Mestre reverte.
  const podeReverterMorte = (d, ctx = {}) => !!d.jogo.morte && !d.jogo.morte.definitiva && ((ctx.missoes || 0) > d.jogo.morte.missoes || (ctx.marco || 1) > d.jogo.morte.marco);

  /* ---------- Inventário em blocos (Espaços) ---------- */

  // Blocos que ocupam Espaços, na ordem: itens (um bloco com N Espaços), munição por pilha e Moedas.
  // Itens com 0 Espaços (Lanterna de Bolso/de Cabeça) vão em `semEspaco`. Itens Característicos de Classe não entram aqui.
  function blocosInventario(d) {
    const blocos = [];
    const semEspaco = [];
    d.itens.forEach((item, idx) => {
      if (item.deClasse) return; // aparece em "Equipamento de Classe", não nos Espaços
      const e = espacosDoItem(item);
      if (e <= 0) semEspaco.push({ tipo: 'item', idx, espacos: 0 });
      else blocos.push({ tipo: 'item', idx, espacos: e });
    });
    const pilhas = {};
    for (const m of ARSENAL.MUNICOES) {
      const q = d.municoes[m.id] || 0;
      if (q > 0) { const g = m.grupo || m.id; (pilhas[g] = pilhas[g] || []).push({ id: m.id, q }); }
    }
    for (const [g, partes] of Object.entries(pilhas)) {
      const total = partes.reduce((s, p) => s + p.q, 0);
      blocos.push({ tipo: 'municao', grupo: g, partes, total, espacos: Math.ceil(total / ARSENAL.municaoPorId(g).porEspaco) });
    }
    if (d.moedas > 0) blocos.push({ tipo: 'moedas', total: d.moedas, espacos: Math.ceil(d.moedas / 3) });
    const usados = blocos.reduce((s, b) => s + b.espacos, 0);
    return { blocos, semEspaco, usados };
  }

  // Mantém Atributos, Habilidades e Perícias dentro das regras depois de trocar Classe, Origem ou Nível
  // (a tela já impede passar do limite; isto cobre o que muda por tabela, como a Classe).
  function ajustarAosLimites(d) {
    const classe = classePorId(d.classe);
    const ganhos = contarAte(LIVRO.PROGRESSAO.atributo, d.nivel);
    const maximo = Math.min(5, 3 + ganhos);
    const permitido = 7 + ganhos;
    for (const id of ATRIBUTO_IDS) d.atributos[id] = Math.min(maximo, Math.max(0, d.atributos[id]));
    ATRIBUTO_IDS.filter((id) => d.atributos[id] === 0).slice(1).forEach((id) => { d.atributos[id] = 1; });
    let soma = ATRIBUTO_IDS.reduce((s, id) => s + d.atributos[id], 0);
    while (soma > permitido) {
      const maior = ATRIBUTO_IDS.slice().sort((a, b) => d.atributos[b] - d.atributos[a])[0];
      d.atributos[maior]--;
      soma--;
    }

    const vagas = vagasDeHabilidade(d.nivel);
    const mantidas = [];
    for (const tier of LIVRO.TIERS.map((t) => t.id)) {
      let n = 0;
      for (const id of d.habilidades) {
        const hb = habilidadePorId(id);
        if (!hb || hb.tier !== tier || !classe || hb.classe !== classe.id || n >= vagas[tier]) continue;
        if (tier === 'avancada' && !mantidas.some((x) => x.ramo === hb.ramo && x.tier === 'basica')) continue;
        if (tier === 'superior' && !mantidas.some((x) => x.ramo === hb.ramo && x.tier === 'avancada')) continue;
        mantidas.push(hb);
        n++;
      }
    }
    d.habilidades = mantidas.map((x) => x.id);
    if (!d.habilidades.includes('tentativa-e-erro') || (classe && !classe.permitidas.includes(d.treinoExtra)) || d.treinoExtra === d.origemTreino) d.treinoExtra = '';

    const livres = periciasGratuitas(d);
    const piso = (pid) => (livres.has(pid) ? 1 : 0);
    const permitidas = new Set(classe ? [...classe.permitidas, outraPericiaDaOrigem(d)].filter(Boolean) : []);
    for (const p of LIVRO.PERICIAS) if (!permitidas.has(p.id)) d.pericias[p.id] = Math.min(d.pericias[p.id], piso(p.id));
    const total = classe ? classe.pontos + contarAte(LIVRO.PROGRESSAO.pontoPericia, d.nivel) : 0;
    const gastos = () => LIVRO.PERICIAS.reduce((s, p) => s + Math.max(d.pericias[p.id], piso(p.id)) - piso(p.id), 0);
    for (const p of LIVRO.PERICIAS.slice().reverse()) {
      while (gastos() > total && d.pericias[p.id] > piso(p.id)) d.pericias[p.id]--;
    }
    return d;
  }

  /* ---------- Validação ---------- */

  function validar(d, opcoes = {}) {
    const erros = [];
    const pendencias = [];
    const classe = classePorId(d.classe);
    const origem = origemPorId(d.origem);

    if (d.nome.trim().length < 2) pendencias.push('Dê um nome ao personagem.');
    if (!origem) pendencias.push('Escolha uma Origem.');
    if (!classe) pendencias.push('Escolha uma Classe.');

    if (opcoes.limiteNivel != null && d.nivel > opcoes.limiteNivel) {
      erros.push(`Esta Mesa só aceita personagens até o Nível ${opcoes.limiteNivel}.`);
    }

    // Origem
    if (origem) {
      const duas = origem.pericias || d.origemPericias;
      if (!origem.pericias) {
        if (!duas[0] || !duas[1]) pendencias.push('Amnésico: escolha duas Perícias.');
        else if (duas[0] === duas[1]) erros.push('Amnésico: as duas Perícias devem ser diferentes.');
      }
      if (origem.id === 'operario' && !d.origemArma) pendencias.push('Operário: escolha a arma-ferramenta da Origem.');
      if (!d.origemTreino) pendencias.push('Escolha qual Perícia da Origem recebe Treinamento gratuito.');
      else if (!duas.includes(d.origemTreino)) erros.push('O Treinamento gratuito deve ser uma das Perícias da Origem.');
    }

    // Atributos (criação: 1 em cada + 3 pontos; um Atributo pode cair a 0; máximo 3 na criação, 5 depois)
    const ganhos = contarAte(LIVRO.PROGRESSAO.atributo, d.nivel);
    const permitido = 4 + 3 + ganhos;
    const valores = ATRIBUTO_IDS.map((id) => d.atributos[id]);
    const soma = valores.reduce((s, v) => s + v, 0);
    const maximo = Math.min(5, 3 + ganhos);
    if (valores.some((v) => v > maximo)) erros.push(`Nenhum Atributo pode passar de ${maximo} no Nível ${d.nivel}.`);
    if (valores.filter((v) => v === 0).length > 1) erros.push('Só um Atributo pode ser reduzido a 0.');
    if (soma > permitido) erros.push(`Atributos demais: o total para o Nível ${d.nivel} é ${permitido} (você usou ${soma}).`);
    else if (soma < permitido) pendencias.push(`Distribua todos os pontos de Atributo (faltam ${permitido - soma}).`);

    // Habilidades
    const vagas = vagasDeHabilidade(d.nivel);
    const tem = { basica: [], avancada: [], superior: [], avassaladora: [] };
    for (const id of d.habilidades) {
      const h = habilidadePorId(id);
      if (classe && h.classe !== classe.id) erros.push(`${h.nome} não pertence à Classe ${classe.nome}.`);
      tem[h.tier].push(h);
    }
    for (const tier of LIVRO.TIERS) {
      const n = tem[tier.id].length;
      if (n > vagas[tier.id]) erros.push(`Habilidades ${tier.nome}s demais: o Nível ${d.nivel} permite ${vagas[tier.id]}.`);
      else if (n < vagas[tier.id]) pendencias.push(`Escolha ${vagas[tier.id] - n} Habilidade(s) ${tier.nome}(s).`);
    }
    for (const h of tem.avancada) {
      if (!tem.basica.some((b) => b.ramo === h.ramo)) erros.push(`${h.nome} exige uma Habilidade Básica do ramo ${h.ramo}.`);
    }
    for (const h of tem.superior) {
      if (!tem.avancada.some((b) => b.ramo === h.ramo)) erros.push(`${h.nome} exige uma Habilidade Avançada do ramo ${h.ramo}.`);
    }

    // Perícias
    if (classe) {
      const c = calcular(d);
      const livres = periciasGratuitas(d);
      const permitidas = new Set([...classe.permitidas, outraPericiaDaOrigem(d)].filter(Boolean));
      for (const p of LIVRO.PERICIAS) {
        const custo = c.graus[p.id] - (livres.has(p.id) ? 1 : 0);
        if (custo > 0 && !permitidas.has(p.id)) {
          erros.push(`${p.nome}: os pontos de Perícia só podem ir para a lista da Classe (ou a outra Perícia da Origem).`);
        }
      }
      if (c.pontosPericia.gastos > c.pontosPericia.total) {
        erros.push(`Pontos de Perícia demais: você tem ${c.pontosPericia.total} e usou ${c.pontosPericia.gastos}.`);
      } else if (c.pontosPericia.gastos < c.pontosPericia.total) {
        pendencias.push(`Distribua os pontos de Perícia (faltam ${c.pontosPericia.total - c.pontosPericia.gastos}).`);
      }
      if (d.habilidades.includes('tentativa-e-erro')) {
        if (!d.treinoExtra) pendencias.push('Tentativa e Erro: escolha a Perícia adicional para Treinar.');
        else if (d.treinoExtra === d.origemTreino) erros.push('Tentativa e Erro: escolha uma Perícia diferente da Treinada pela Origem.');
      }
    }

    // Equipamento inicial (só na criação: evolução e Ficha livre ficam de fora)
    if (classe && !opcoes.semEquipamentoInicial) {
      if (!d.equipamentoInicial) pendencias.push('Escolha o equipamento inicial da Classe (Inventário).');
      else {
        const falta = equipamentoInicialFaltando(d);
        if (falta.length) pendencias.push(`Equipamento inicial incompleto: falta ${falta.join(', ')}.`);
      }
    }

    // Arsenal: Peças compatíveis e em número permitido, carregador, colete e Espaços
    for (const item of d.itens) {
      const cat = catalogo(item);
      if (!cat) continue;
      if (cat.tipo === 'arma') {
        const pecas = pecasDoItem(item);
        if (pecas.length > cat.pecas) erros.push(`${item.nome}: só aceita ${cat.pecas} Peça(s) Extra(s).`);
        for (const p of pecas) if (!ARSENAL.pecaServe(p, cat)) erros.push(`${item.nome}: a Peça ${p.nome} não serve nesta arma.`);
        if (cat.pente != null && item.mun > capacidadeDaArma(item)) erros.push(`${item.nome}: o carregador comporta ${capacidadeDaArma(item)}.`);
      }
    }
    if (d.itens.filter((i) => i.equip).length > 1) erros.push('Só um colete pode ficar equipado.');
    const c2 = calcular(d);
    if (c2.inventarioUsado > c2.inventarioMax) {
      erros.push(`Inventário acima do limite: ${c2.inventarioUsado} Espaços usados para ${c2.inventarioMax}.`);
    }

    return { erros, pendencias };
  }

  return {
    LIMITES, novaFicha, normalizar, calcular, validar, vagasDeHabilidade, equipamentoInicial,
    nivelPorMissoes, ganhosDoNivel, historicoDoNivel, fotoBase, travarEvolucao, validarEvolucao, blocosInventario, ajustarAosLimites,
    espacosDoItem, capacidadeDaArma, tiposDeMunicao, protecaoEquipada, temProficiencia, armasDaFicha, modosDaArma, montarAtaque, resolverAtaque,
    gastarMunicao, recarregar, descansoCompleto, descansoParcial, usarConsumivel, rolarExpressao, somaDados,
    origemPorId, classePorId, habilidadePorId, periciasGratuitas, outraPericiaDaOrigem,
    REANIMACAO, estadoReanimacao, registrarTentativa, curaEmZeroPV, aplicarMorte, reverterMorte, contarMortes, podeReverterMorte, condicoesEfetivas,
    ARMAS_OPERARIO, garantirEquipamentoDeClasse, aplicarArmaOrigem, aplicarEquipamentoInicial, equipamentoInicialFaltando, subirDado, aoAumentarBI,
  };
});
