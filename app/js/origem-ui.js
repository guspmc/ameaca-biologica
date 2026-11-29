'use strict';
/*
 * Benefícios da Origem na Ficha (carregado depois de arsenal-ui.js; usa h, REGRAS, fichaAtual, calc, recolher...).
 *   - Já aplicados pelas regras (regras.js): Cobaia (+2 BI), Mochileiro (+1 Inventário), Policial (+2 Defesa),
 *     Universitária (+1 SA), Operário (+1 Ataque e 2×FOR com a arma-ferramenta), Lutador (dado do Desarmado/Improvisada),
 *     Desgarrado (PV Temporários ao aumentar a BI, na barra superior), Militar (Vantagem marcada abaixo).
 *   - Controlados aqui: usos "1/Descanso Completo" (voltam sozinhos no Descanso Completo), "1/sessão" (manual)
 *     e os botões "Gastar 1 SA (+5)" do Atleta e do Investigador. Estado em `jogo.usosOrigem`.
 */

const USOS_ORIGEM = {
  academico: { tipo: 'descanso' },
  criminoso: { tipo: 'descanso' },
  mercenario: { tipo: 'descanso' },
  amnesico: { tipo: 'sessao' },
  atleta: { tipo: 'sa', nome: 'Atleta', texto: 'Gastar 1 SA (+5 no Teste)' },
  investigador: { tipo: 'sa', nome: 'Investigador', texto: 'Gastar 1 SA (+5 na Investigação)' },
  militar: { tipo: 'marca' },
};
const ORIGENS_AUTOMATICAS = {
  cobaia: '+2 BI Máxima já está na Ficha. O Teste de Reanimação com Vantagem é na mesa.',
  mochileiro: '+1 Inventário já está na Ficha.',
  policial: '+2 Defesa já está na Ficha.',
  universitaria: '+1 SA Máxima já está na Ficha.',
  operario: 'Já aplicado no cartão da arma-ferramenta escolhida (+1 no Ataque, 2 × FOR no Dano).',
  lutador: 'Já aplicado no Dano do Ataque Desarmado e da Arma Improvisada.',
  desgarrado: 'Já aplicado: ao aumentar a BI na barra superior, a Ficha soma os PV Temporários.',
  'agente-saude': 'Vale ao curar um aliado: some +1d4 aos Dados de Cura (a cura em si mesmo não ganha).',
};

// Mensagem curta do cartão da Origem (e de efeitos automáticos, como o do Desgarrado).
function avisoOrigem(texto) {
  resultadosAtaque['origem'] = [texto];
  const e = document.getElementById('origem-resultado');
  if (e) { e.hidden = false; e.textContent = texto; }
}

function cartaoOrigem(d) {
  const o = REGRAS.origemPorId(d.origem);
  if (!o) return null;
  const uso = USOS_ORIGEM[o.id];
  const usos = d.jogo.usosOrigem;
  const alternar = () => {
    if (usos[o.id]) delete usos[o.id]; else usos[o.id] = true;
    agendarSalvarJogo();
    redesenhar();
  };
  const corpo = [h('p', { class: 'dica' }, o.beneficio)];
  if (ORIGENS_AUTOMATICAS[o.id]) corpo.push(h('p', { class: 'dica' }, ORIGENS_AUTOMATICAS[o.id]));
  if (uso && uso.tipo === 'descanso') {
    corpo.push(h('button', { type: 'button', id: 'origem-uso', class: 'botao pequeno' + (usos[o.id] ? '' : ' primario'), onclick: alternar },
      usos[o.id] ? 'Usado · volta no Descanso Completo' : 'Marcar como usado'));
  } else if (uso && uso.tipo === 'sessao') {
    corpo.push(h('button', { type: 'button', id: 'origem-uso', class: 'botao pequeno' + (usos[o.id] ? '' : ' primario'), onclick: alternar },
      usos[o.id] ? 'Usado nesta sessão · toque para liberar' : 'Marcar como usado (1/sessão)'));
  } else if (uso && uso.tipo === 'sa') {
    corpo.push(h('button', { type: 'button', id: 'origem-sa', class: 'botao pequeno primario', disabled: !calc || calc.sa < 1,
      onclick: () => {
        if (calc.sa < 1) { avisoOrigem('Sem SA.'); return; }
        fichaAtual.dados.jogo.sa = calc.sa - 1;
        agendarSalvarFicha();
        avisoOrigem(`${uso.nome}: gastou 1 SA, some +5 ao Teste (restam ${calc.sa}).`);
        const b = document.getElementById('origem-sa'); if (b) b.disabled = calc.sa < 1;
      } }, uso.texto));
  } else if (uso && uso.tipo === 'marca') {
    corpo.push(h('label', { class: 'cond-label' + (usos.militar ? ' ativa' : '') },
      h('input', { type: 'checkbox', id: 'origem-militar', checked: !!usos.militar, onchange: alternar }),
      ' Abati um inimigo com arma de fogo (o próximo Ataque com arma de fogo tem Vantagem)'));
  }
  const msg = resultadosAtaque['origem'] || [];
  corpo.push(h('div', { id: 'origem-resultado', class: 'resultado-rolagem', hidden: !msg.length }, msg[0] || ''));
  return recolher('origem', `Origem: ${o.nome}`, h('div', { class: 'cartao-origem' }, ...corpo), false);
}
