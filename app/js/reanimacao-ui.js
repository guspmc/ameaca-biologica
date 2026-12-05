'use strict';
/*
 * Reanimação, Morte e avisos de efeitos do Mestre na Ficha (Arquivo do Jogador, capítulo 4, "0 PV").
 * Carregado depois de ficha.js e arsenal-ui.js (usa `fichaAtual`, `calc`, `modoAuto`, `redesenhar`, `h`, `apiFichas`).
 *
 * - Aviso padrão no topo da Ficha: efeitos que o Mestre aplicou (somem quando ele remove) e Morte registrada.
 * - Seção "Reanimação": só aparece com 0 PV. Auto: 5 rolagens (1d20 contra DT 12) + "Ajuda"; Manual: botões Sucesso/Falha + registro.
 * - 3 Sucessos: acorda com 1 PV (ou a cura acumulada, se maior). 3 Falhas: Morte (Auto registra sozinho; Manual tem o botão "Registrar Morte").
 * - Morte e reversão passam pelo servidor (a Ficha Ativa é travada): rotas /morte e /reverter-morte.
 */

let reaAjuda = false; // "Ajuda" marcada: a próxima rolagem tem Vantagem (vale só para ela)
let reaMensagem = ''; // aviso curto do último resultado (fica até a pessoa fechar)
let reaUltimaRolagem = ''; // detalhe da última rolagem Auto (ex.: "2d20: 7 e 15 → 15")
let reaFichaId = null; // Ficha a que esse estado pertence (zera ao abrir outra)
let reaOcupado = false; // Registrar/Reverter Morte em andamento (evita duplo toque)
function reaZerarSeOutraFicha() {
  if (fichaAtual && fichaAtual.id !== reaFichaId) { reaFichaId = fichaAtual.id; reaAjuda = false; reaMensagem = ''; reaUltimaRolagem = ''; }
}

/* ---------- Aviso no topo ---------- */

function avisoEfeitosDaFicha(d) {
  reaZerarSeOutraFicha();
  if (!fichaAtual || fichaAtual.estado !== 'ativa') return null;
  const efs = d.jogo.efeitosMestre || [];
  const m = d.jogo.morte;
  if (!efs.length && !m && !reaMensagem) return null;
  return h('div', { id: 'aviso-efeitos', class: 'mensagem aviso aviso-efeitos' },
    reaMensagem ? h('p', {}, h('strong', {}, reaMensagem), ' ',
      h('button', { type: 'button', class: 'botao pequeno', onclick: () => { reaMensagem = ''; redesenhar(); } }, 'OK')) : null,
    ...efs.map((e) => h('p', { class: 'efeito-mestre' },
      h('strong', {}, 'Efeito do Mestre: ' + e.nome), e.duracao ? ' · ' + e.duracao : '', e.observacao ? ' — ' + e.observacao : '',
      h('span', { class: 'dica' }, ' (vale na Ficha até o Mestre remover)'))),
    m ? h('p', { class: 'aviso-morte' },
      h('strong', {}, m.definitiva
        ? 'MORTE DEFINITIVA: segunda Morte seguida no Nível 1. Só o Mestre pode reverter.'
        : m.nivel1
          ? 'Morte registrada: −2 em Testes de Atributo, Perícia e Ataque até subir de Nível.'
          : `Morte registrada: perdeu 1 Nível (de ${m.nivelAntes} para ${m.nivelAntes - 1}) e os benefícios dele.`),
      REGRAS.contarMortes(d) > 1 ? ` (${REGRAS.contarMortes(d)} Mortes somadas; a recuperação devolve tudo de uma vez.)` : '',
      ' ', m.definitiva ? '' : modoAuto()
        ? 'Volta sozinho (tudo de uma vez) com uma nova Missão (ou Marco) e um Descanso Completo.'
        : 'Quando houver uma nova Missão (ou Marco) e um Descanso Completo, use "Reverter Morte" no fim da Ficha.') : null);
}

/* ---------- Seção Reanimação ---------- */

function secaoReanimacao(d) {
  if (!fichaAtual || fichaAtual.estado !== 'ativa' || !calc || calc.pv !== 0) return null;
  const R = REGRAS.REANIMACAO;
  const e = REGRAS.estadoReanimacao(d);
  const rea = d.jogo.reanimacao || { tentativas: [], acumulado: 0 };
  const acabou = e.morreu;

  const aposRegistro = (res) => {
    if (res.erro) { reaMensagem = res.erro; redesenhar(); return; }
    if (res.reanimou) reaMensagem = `Reanimou! A personagem acordou com ${res.pv} PV.`;
    calc = REGRAS.calcular(d);
    agendarSalvarJogo();
    redesenhar();
    if (res.morreu && modoAuto()) registrarMorteFicha(); // Ficha Automática: as penalidades da Morte entram sozinhas
  };

  const rolar = () => {
    const n = rea.tentativas.length;
    if (n >= R.maxTentativas || acabou) return;
    const um = () => Math.ceil(Math.random() * 20);
    const a = um();
    const b = reaAjuda ? um() : null;
    const r = b == null ? a : Math.max(a, b);
    reaUltimaRolagem = b == null ? `1d20: ${a}` : `2d20 (Ajuda: Vantagem): ${a} e ${b} → ${r}`;
    const ajuda = reaAjuda;
    reaAjuda = false; // a Ajuda vale para o próximo Teste de Reanimação
    aposRegistro(REGRAS.registrarTentativa(d, { ok: r >= R.dt, r, ajuda }));
  };
  const marcar = (ok) => aposRegistro(REGRAS.registrarTentativa(d, { ok }));
  const desfazerUltimo = () => {
    if (!rea.tentativas.length) return;
    rea.tentativas.pop();
    d.jogo.reanimacao = rea;
    agendarSalvarJogo();
    redesenhar();
  };
  // Mis-toque ao baixar o PV: sem tentativas ainda, volta a 1 PV (a cura acumulada some).
  const desfazerQueda = () => {
    d.jogo.pv = 1; d.jogo.reanimacao = null;
    calc = REGRAS.calcular(d);
    agendarSalvarJogo();
    redesenhar();
  };

  const nomes = ['1ª', '2ª', '3ª', '4ª', '5ª'];
  let corpo;
  if (modoAuto()) {
    const slots = nomes.map((nome, i) => {
      const t = rea.tentativas[i];
      const vez = i === rea.tentativas.length && !acabou;
      return h('div', { class: 'rea-slot' + (t ? (t.ok ? ' sucesso' : ' falha') : vez ? ' vez' : ' vazio') },
        h('span', { class: 'rea-ord' }, nome),
        t ? h('strong', { class: 'rea-valor' }, String(t.r ?? '—')) : h('span', { class: 'rea-valor' }, '·'),
        t ? h('span', { class: 'rea-res' }, (t.ok ? 'Sucesso' : 'Falha') + (t.ajuda ? ' (Ajuda)' : ''))
          : h('button', { type: 'button', class: 'botao pequeno primario', disabled: !vez, onclick: rolar, 'aria-label': 'Rolar a ' + nome + ' tentativa' }, 'Rolar'));
    });
    corpo = [
      h('div', { class: 'rea-slots' }, ...slots),
      h('label', { class: 'rea-ajuda' },
        h('input', { type: 'checkbox', id: 'rea-ajuda', checked: reaAjuda, disabled: acabou, onchange: (ev) => { reaAjuda = ev.target.checked; } }),
        ' Ajuda (Medicina DT 15 bem-sucedida de um aliado): Vantagem na próxima rolagem'),
      reaUltimaRolagem ? h('p', { class: 'dica' }, 'Última rolagem — ' + reaUltimaRolagem) : null,
    ];
  } else {
    const registro = rea.tentativas.length
      ? rea.tentativas.map((t, i) => `${i + 1}ª ${t.ok ? 'Sucesso' : 'Falha'}`).join(' · ')
      : 'Nenhuma tentativa registrada.';
    corpo = [
      h('div', { id: 'rea-registro', class: 'rea-registro', role: 'status' }, registro),
      h('div', { class: 'rea-botoes' },
        h('button', { type: 'button', id: 'rea-sucesso', class: 'botao primario', disabled: acabou, onclick: () => marcar(true) }, 'Sucesso'),
        h('button', { type: 'button', id: 'rea-falha', class: 'botao perigo', disabled: acabou, onclick: () => marcar(false) }, 'Falha')),
    ];
  }

  return h('div', { id: 'secao-reanimacao', class: 'secao secao-reanimacao' },
    h('h3', {}, 'Reanimação'),
    h('p', { class: 'dica' }, `0 PV: Desacordada. A cada turno, 1d20 contra DT ${R.dt} (sem modificador). Até ${R.maxTentativas} tentativas: ${R.sucessos} Sucessos reanimam com 1 PV; ${R.falhas} Falhas causam Morte.`),
    h('p', { class: 'rea-contagem' }, `Sucessos ${e.sucessos}/${R.sucessos} · Falhas ${e.falhas}/${R.falhas}`
      + (rea.acumulado ? ` · Cura acumulada: ${rea.acumulado} PV (vale no 3º Sucesso, se maior que 1)` : '')),
    ...corpo,
    h('div', { class: 'rea-extras' },
      rea.tentativas.length && !acabou ? h('button', { type: 'button', class: 'botao pequeno', onclick: desfazerUltimo }, 'Desfazer último registro') : null,
      !rea.tentativas.length ? h('button', { type: 'button', class: 'botao pequeno', onclick: desfazerQueda }, 'Desfazer queda a 0 PV') : null,
      acabou && !(d.jogo.morte && d.jogo.morte.definitiva) ? h('button', { type: 'button', id: 'btn-registrar-morte', class: 'botao perigo', onclick: registrarMorteFicha }, 'Registrar Morte') : null),
    acabou && d.jogo.morte && d.jogo.morte.definitiva ? h('p', { class: 'dica' }, 'A Morte definitiva já está registrada. Só o Mestre pode reverter.') : null,
    acabou && !(d.jogo.morte && d.jogo.morte.definitiva) ? h('p', { class: 'dica' }, '3 Falhas: a personagem morreu. Registrar a Morte aplica as penalidades (perde 1 Nível; no Nível 1, −2 nos Testes; a segunda Morte seguida no Nível 1 é definitiva). As Mortes se somam.') : null);
}

/* ---------- Fim da Ficha Manual: Reverter Morte ---------- */

function fimDaFichaMorte(d) {
  if (!fichaAtual || fichaAtual.estado !== 'ativa' || !d.jogo.morte || modoAuto()) return null;
  return h('div', { id: 'secao-reverter-morte', class: 'secao' },
    h('h3', {}, 'Morte registrada'),
    h('p', { class: 'dica' }, 'Cumpridos uma nova Missão (ou Marco) e um Descanso Completo, devolva o Nível perdido (a recuperação é única, mesmo com várias Mortes).' + (d.jogo.morte.definitiva ? ' Morte definitiva: só o Mestre reverte.' : '')),
    d.jogo.morte.definitiva ? null : h('button', { type: 'button', id: 'btn-reverter-morte', class: 'botao primario', onclick: () => reverterMorteFicha('manual') }, 'Reverter Morte'));
}

/* ---------- Servidor ---------- */

// Troca os dados da Ficha pelos do servidor (Morte e reversão mudam Nível, Atributos, Perícias e Habilidades).
function adotarDadosDoServidor(dados) {
  if (!fichaAtual || !dados) return;
  fichaAtual.dados = dados;
  fichaAtual.invBase = JSON.stringify([dados.itens, dados.moedas, dados.municoes]);
  calc = REGRAS.calcular(dados);
  redesenhar();
}

async function salvarAntes() {
  clearTimeout(timerSalvarJogo);
  await salvarFichaAgora();
}

async function registrarMorteFicha() {
  if (!fichaAtual || reaOcupado) return;
  reaOcupado = true;
  const id = fichaAtual.id;
  try {
    await salvarAntes(); // o servidor confere as 3 Falhas na Ficha que ele guarda
    const r = await apiFichas('/fichas/' + encodeURIComponent(id) + '/morte', 'POST', {});
    if (!fichaAtual || fichaAtual.id !== id) return;
    const mo = r.dados.jogo.morte;
    reaMensagem = mo && mo.definitiva ? 'MORTE DEFINITIVA registrada (segunda Morte seguida no Nível 1).'
      : mo && mo.nivel1 ? 'Morte registrada. No Nível 1: −2 em Testes de Atributo, Perícia e Ataque até subir de Nível.'
        : 'Morte registrada. A personagem perdeu 1 Nível e os benefícios dele.';
    adotarDadosDoServidor(r.dados);
  } catch (e) {
    reaMensagem = e.message || 'Não foi possível registrar a Morte.';
    redesenhar();
  } finally { reaOcupado = false; }
}

async function reverterMorteFicha(modo) {
  if (!fichaAtual || reaOcupado) return;
  reaOcupado = true;
  const id = fichaAtual.id;
  try {
    await salvarAntes();
    const r = await apiFichas('/fichas/' + encodeURIComponent(id) + '/reverter-morte', 'POST', { modo });
    if (!fichaAtual || fichaAtual.id !== id) return;
    if (r.revertido) { reaMensagem = 'Morte revertida: o Nível e os benefícios voltaram.'; adotarDadosDoServidor(r.dados); return true; }
    return false;
  } catch (e) {
    reaMensagem = e.message || 'Não foi possível reverter a Morte.';
    redesenhar();
    return false;
  } finally { reaOcupado = false; }
}

// Ficha Automática: depois de um Descanso Completo, a Morte é revertida se já houve nova Missão ou Marco.
async function tentarReversaoAutomatica() {
  const ok = await reverterMorteFicha('auto');
  if (ok === false && fichaAtual && fichaAtual.dados.jogo.morte) {
    resultadosAtaque['descanso'] = ['Descanso Completo feito. A Morte só é revertida depois de uma nova Missão (ou Marco) da Mesa; no próximo Descanso Completo ela é conferida de novo.'];
    redesenhar();
  }
}

// Evento do servidor com a Ficha aberta e no mesmo estado: efeitos do Mestre ou reversão feita pelo Mestre.
function sincronizarComServidor(remota) {
  if (!fichaAtual || remota.estado !== 'ativa' || !remota.dados) return;
  const local = fichaAtual.dados;
  // O Mestre apagou um item original (as cópias saem da Ficha): adota o Inventário do servidor se nada local está pendente.
  const invRemoto = JSON.stringify([remota.dados.itens, remota.dados.moedas, remota.dados.municoes]);
  const invLocal = JSON.stringify([local.itens, local.moedas, local.municoes]);
  if (fichaAtual.invBase && invRemoto !== fichaAtual.invBase && invLocal === fichaAtual.invBase) {
    local.itens = remota.dados.itens; local.moedas = remota.dados.moedas; local.municoes = remota.dados.municoes;
    fichaAtual.invBase = invRemoto;
    calc = REGRAS.calcular(local);
    if (typeof limparAtaques === 'function') limparAtaques();
    invSelecionado = null; invBalao = null; invExame = null;
    atualizarBarraSuperior();
    if (JSON.stringify(remota.dados.jogo.efeitosMestre) === JSON.stringify(local.jogo.efeitosMestre)) { redesenhar(); return; }
  }
  const mudouMorte = JSON.stringify(remota.dados.jogo.morte) !== JSON.stringify(local.jogo.morte);
  const mudouEfeitos = JSON.stringify(remota.dados.jogo.efeitosMestre) !== JSON.stringify(local.jogo.efeitosMestre);
  if (mudouMorte) {
    reaMensagem = remota.dados.jogo.morte ? '' : 'O Mestre reverteu a Morte: o Nível e os benefícios voltaram.';
    adotarDadosDoServidor(remota.dados);
  } else if (mudouEfeitos) {
    local.jogo.efeitosMestre = remota.dados.jogo.efeitosMestre;
    calc = REGRAS.calcular(local);
    redesenhar();
  }
}
