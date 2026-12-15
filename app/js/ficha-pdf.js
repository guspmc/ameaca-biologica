'use strict';
/*
 * Exportar PDF: monta uma folha de leitura (somente leitura) da Ficha Ativa e abre a impressão do navegador;
 * em "Destino", escolha "Salvar como PDF". O arquivo fica no aparelho e abre sem internet nem servidor.
 * Carregado depois de ficha.js. O visual da folha está em estilo.css (bloco "Folha de impressão").
 */

function montarFolhaDaFicha(d, retratoUrl) {
  const c = REGRAS.calcular(d);
  const origem = REGRAS.origemPorId(d.origem);
  const classe = REGRAS.classePorId(d.classe);
  const sinalN = (n) => (n >= 0 ? '+' : '') + n;
  const tabela = (linhas) => h('table', {}, h('tbody', {}, ...linhas.map((l) => h('tr', {}, ...l.map((t, i) => h(i === 0 ? 'th' : 'td', {}, String(t)))))));
  const grau = (id) => LIVRO.GRAUS[c.graus[id] || 0].nome;

  const armas = REGRAS.armasDaFicha(d).map((a) => {
    const m = REGRAS.montarAtaque(d, c, a.item, {});
    return [a.item.nome, m ? `Teste ${sinalN(m.bonus)} · Dano ${m.semDano ? '—' : m.formula} · Crít. ${textoCritFolha(m)}` : '', a.cat.pente != null ? `Carregador ${a.item.mun}/${REGRAS.capacidadeDaArma(a.item)}` : ''];
  });
  const desarmado = REGRAS.montarAtaque(d, c, 'desarmado', {});
  armas.push(['Ataque Desarmado', `Teste ${sinalN(desarmado.bonus)} · Dano ${desarmado.formula}`, '']);

  // Equipamento de Classe (não ocupa Espaços) vem primeiro: os de texto simples e os que estão em `itens` (Hatchet, Colete Kendo).
  const itens = [
    ...(LIVRO.EQUIPAMENTO_CLASSE[d.classe] || []).map((e) => [e.nome, 'Item de Classe', '']),
    ...d.itens.filter((i) => !i.deClasse).map((i) => [i.nome, `${REGRAS.espacosDoItem(i)} Esp.`, i.nota || '']),
  ];
  const reservas = Object.entries(d.municoes).map(([id, q]) => [ARSENAL.municaoPorId(id).nome, q, 'munição (reserva)']);
  if (d.moedas) reservas.push(['Moedas Antigas', d.moedas, '']);

  const habilidades = d.habilidades.map(REGRAS.habilidadePorId).filter(Boolean);
  const bloco = (titulo, ...filhos) => h('section', { class: 'folha-bloco' }, h('h2', {}, titulo), ...filhos);

  return h('div', { id: 'folha-impressao' },
    h('div', { class: 'folha-topo' },
      h('div', {},
        h('h1', {}, d.nome || 'Personagem'),
        h('p', {}, [d.conceito, origem && `Origem: ${origem.nome}`, classe && `Classe: ${classe.nome}`, `Nível ${d.nivel}`].filter(Boolean).join(' · '))),
      retratoUrl ? h('img', { class: 'folha-retrato', src: retratoUrl, alt: 'Retrato de ' + (d.nome || 'personagem') }) : null),
    bloco('Valores', tabela([
      ['PV máximo', c.pvMax], ['SA máximo', c.saMax], ['BI máxima', c.biMax],
      ['Defesa', c.defesa + (c.rd ? ` (RD ${c.rd})` : '')], ['Iniciativa', c.iniciativa], ['Deslocamento', c.movimento + ' m'],
      ['Inventário', `${c.inventarioMax} Espaços`]])),
    bloco('Atributos', tabela(LIVRO.ATRIBUTOS.map((a) => [a.nome, d.atributos[a.id]]))),
    bloco('Perícias', tabela(PERICIAS_ALFA.map((p) => [p.nome, `${sinalN(c.pericias[p.id])} · ${grau(p.id)}`]))),
    habilidades.length ? bloco('Habilidades de Classe', ...habilidades.map((x) => h('p', {}, h('strong', {}, x.nome + '. '), x.texto || ''))) : null,
    origem ? bloco('Origem', h('p', {}, origem.beneficio)) : null,
    bloco('Armas e ataques', tabela(armas)),
    bloco('Inventário', tabela([...itens, ...reservas])),
    d.anotacoes || d.historia ? bloco('Anotações e história', d.historia ? h('p', {}, d.historia) : null, d.anotacoes ? h('p', {}, d.anotacoes) : null) : null,
    h('p', { class: 'folha-rodape' }, `Ficha Ativa exportada em ${new Date().toLocaleDateString('pt-BR')} · somente leitura · valores de jogo (PV, SA, BI) não acompanham o app.`));
}

const textoCritFolha = (m) => (m.crit < 20 ? `${m.crit}–20` : '20') + ` ×${m.mult}`;

async function exportarPDF() {
  await gravarPendencias();
  const retratoUrl = fichaAtual.retrato && typeof rtCarregar === 'function' ? await rtCarregar(fichaAtual.id, fichaAtual.retrato) : null;
  const folha = montarFolhaDaFicha(fichaAtual.dados, retratoUrl);
  const tituloAntes = document.title;
  document.title = 'Ficha - ' + (fichaAtual.dados.nome || 'personagem'); // vira o nome sugerido do PDF
  document.body.append(folha);
  const imgFolha = folha.querySelector('.folha-retrato');
  if (imgFolha && imgFolha.decode) { try { await imgFolha.decode(); } catch { /* imprime mesmo sem a imagem */ } }
  document.body.classList.add('imprimindo');
  const limpar = () => {
    folha.remove();
    document.body.classList.remove('imprimindo');
    document.title = tituloAntes;
    window.removeEventListener('afterprint', limpar);
  };
  window.addEventListener('afterprint', limpar);
  window.print();
}
