'use strict';
/* Preferências visuais locais por área. Não altera regras, dados ou fluxo de jogo. */
(function () {
  const tmDefinicoes = {
    lab: [
      { id:'rpd', nome:'RPD / Raccoon City', descricao:'Departamento de Polícia e sobrevivência urbana.', cor:'#101923' },
      { id:'umbrella', nome:'Umbrella', descricao:'Identidade clínica, clara e institucional.', cor:'#edf0f2' }
    ],
    mestre: [
      { id:'dossie-mestre', nome:'Arquivo do Mestre', descricao:'Papel escuro, carimbos e arquivo confidencial.', cor:'#120f0b' },
      { id:'re0', nome:'Resident Evil 0', descricao:'Ecliptic Express e instalações de pesquisa.', cor:'#111716' },
      { id:'re1', nome:'Resident Evil', descricao:'Mansão, sombras e horror clássico.', cor:'#101710' },
      { id:'re2', nome:'Resident Evil 2 Remake', descricao:'Raccoon City, aço frio e emergência.', cor:'#101820' },
      { id:'re3', nome:'Resident Evil 3 Remake', descricao:'Mesma identidade visual de RE2 Remake.', cor:'#101820' },
      { id:'re4', nome:'Resident Evil 4 Remake', descricao:'Europa fria, pedra e tons âmbar.', cor:'#111820' },
      { id:'re5', nome:'Resident Evil 5', descricao:'Areia, calor e tons dourados.', cor:'#211a12' },
      { id:'re6', nome:'Resident Evil 6', descricao:'Ação global, grafite e violeta.', cor:'#141522' },
      { id:'re7', nome:'Resident Evil 7', descricao:'Horror íntimo, petróleo e sombras.', cor:'#0d1518' },
      { id:'re8', nome:'Village (Resident Evil 8)', descricao:'Madeira antiga, ouro envelhecido e frio.', cor:'#1c1814' },
      { id:'re9', nome:'Resident Evil Requiem', descricao:'Luto, névoa e tons violeta acinzentados.', cor:'#141316' }
    ],
    jogador: [
      { id:'dossie-jogador', nome:'Arquivo do Jogador', descricao:'A ficha no estilo do livro.', cor:'#120f0b' },
      { id:'jill', nome:'Jill Valentine', descricao:'Azul S.T.A.R.S.', cor:'#101c2b' },
      { id:'leon', nome:'Leon S. Kennedy', descricao:'Violeta e grafite.', cor:'#1b1422' },
      { id:'claire', nome:'Claire Redfield', descricao:'Vermelho e carmesim.', cor:'#241416' },
      { id:'chris', nome:'Chris Redfield', descricao:'Verde tático.', cor:'#101d17' },
      { id:'grace', nome:'Grace Ashcroft', descricao:'Amarelo e dourado discreto.', cor:'#211d12' }
    ]
  };
  const tmChaves = { lab:'ab-tema-lab', mestre:'ab-tema-mestre', jogador:'ab-tema-jogador', global:'ab-tema-global' };
  const tmLer = (chave) => { try { return localStorage.getItem(chave) || ''; } catch { return ''; } };
  const tmGravar = (chave, valor) => { try { if (valor) localStorage.setItem(chave, valor); else localStorage.removeItem(chave); } catch {} };
  function tmPadrao(area) { return tmDefinicoes[area][0].id; }
  function tmAplicar(area) {
    const raiz = document.documentElement;
    const global = tmLer(tmChaves.global);
    const opcoes = tmDefinicoes[area] || tmDefinicoes.lab;
    let tema = tmLer(tmChaves[area]);
    if (!opcoes.some((x) => x.id === tema)) tema = tmPadrao(area);
    raiz.dataset.area = area;
    raiz.dataset.tema = tema;
    if (global === 'amoled') raiz.dataset.temaGlobal = 'amoled';
    else delete raiz.dataset.temaGlobal;
    const item = opcoes.find((x) => x.id === tema);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', global === 'amoled' ? '#000000' : item.cor);
    return global === 'amoled' ? 'amoled' : tema;
  }
  function tmSeletor(area) {
    const raiz = document.createElement('div');
    raiz.className = 'tm-aparencia';
    const rotulo = document.createElement('label');
    rotulo.className = 'tm-aparencia-label';
    rotulo.textContent = 'Aparência';
    const select = document.createElement('select');
    select.className = 'tm-aparencia-select';
    select.id = 'tm-aparencia-select';
    rotulo.htmlFor = select.id;
    select.setAttribute('aria-label', 'Escolher tema visual');
    const grupo = document.createElement('optgroup');
    grupo.label = area === 'lab' ? 'Laboratório' : area === 'mestre' ? 'Painel do Mestre' : 'Ficha do Jogador';
    for (const item of tmDefinicoes[area]) {
      const op = document.createElement('option');
      op.value = item.id;
      op.textContent = item.nome;
      grupo.append(op);
    }
    const universal = document.createElement('optgroup');
    universal.label = 'Universal';
    const amoled = document.createElement('option');
    amoled.value = 'amoled';
    amoled.textContent = 'Preto AMOLED';
    universal.append(amoled);
    select.append(grupo, universal);
    select.value = tmAplicar(area);
    select.addEventListener('change', () => {
      if (select.value === 'amoled') tmGravar(tmChaves.global, 'amoled');
      else {
        tmGravar(tmChaves.global, '');
        tmGravar(tmChaves[area], select.value);
      }
      tmAplicar(area);
      tmAtualizarMarca();
    });
    raiz.append(rotulo, select);
    return raiz;
  }
  function tmAtualizarMarca() {
    const marca = document.querySelector('#tela-login .marca');
    if (!marca) return;
    const tema = tmLer(tmChaves.lab) || 'rpd';
    const tipo = tema === 'umbrella' ? 'umbrella' : 'rpd';
    marca.dataset.marca = tipo;
    const imagem = marca.querySelector('img');
    if (imagem) imagem.setAttribute('src', 'icons/' + tipo + '.svg');
  }
  function tmAreaAtual() {
    const mesa = document.getElementById('tela-mesa');
    const lab = document.getElementById('tela-lab');
    const login = document.getElementById('tela-login');
    const criar = document.getElementById('tela-criar');
    if (mesa && !mesa.hidden) {
      const conteudo = document.getElementById('conteudo-mesa');
      // O layout marca o próprio #conteudo-mesa com .painel-mestre.
      // querySelector() não inclui o elemento-raiz, então verificamos ambos.
      const papel = typeof estado !== 'undefined' ? estado.mesaAtual?.papel : null;
      if (papel === 'mestre' || (conteudo && (conteudo.classList.contains('painel-mestre') || conteudo.querySelector('.painel-mestre')))) return 'mestre';
      if (papel === 'jogador' || (conteudo && conteudo.querySelector('.editor-ficha'))) return 'jogador';
      return 'jogador';
    }
    if ((lab && !lab.hidden) || (login && !login.hidden) || (criar && !criar.hidden)) return 'lab';
    return document.documentElement.dataset.area || 'lab';
  }
  function tmAlvoSeletor(area) {
    if (area === 'lab') {
      const login = document.querySelector('#tela-login .marca');
      if (login && !document.getElementById('tela-login').hidden) return login;
      const telaLab = document.getElementById('tela-lab');
      const lab = document.querySelector('#tela-lab > .topo');
      if (lab && telaLab && !telaLab.hidden) return lab;
      const telaCriar = document.getElementById('tela-criar');
      if (telaCriar && !telaCriar.hidden) return document.querySelector('#tela-criar > .topo');
      return lab || document.querySelector('#tela-criar > .topo');
    }
    const conteudo = document.getElementById('conteudo-mesa');
    if (!conteudo) return null;
    const ficha = conteudo.querySelector('.editor-ficha');
    // .painel-mestre é aplicado ao próprio #conteudo-mesa pelo painel-layout.js.
    // A barra de personagens do Mestre é criada como irmã de #conteudo-mesa,
    // antes do contêiner. O seletor deve ficar nela, fora da raiz reorganizada
    // por organizarPainelMestre(), para não virar um cartão desconhecido.
    const barraMestre = document.getElementById('barra-personagens-mestre');
    if (barraMestre) return barraMestre;
    const painel = conteudo.classList.contains('painel-mestre')
      ? conteudo
      : conteudo.querySelector('.painel-mestre');
    if (ficha) return ficha.querySelector('.editor-topo') || ficha;
    if (painel) return painel;
    return document.querySelector('#tela-mesa > .topo');
  }
  function tmRenderizarSeletor() {
    const area = tmAreaAtual();
    tmAplicar(area);
    tmAtualizarMarca();
    const alvo = tmAlvoSeletor(area);
    if (!alvo) return;
    const existente = document.getElementById('tm-aparencia');
    if (existente && existente.dataset.area === area && alvo.contains(existente)) {
      existente.querySelector('select').value = tmLer(tmChaves.global) === 'amoled' ? 'amoled' : (tmLer(tmChaves[area]) || tmPadrao(area));
      return;
    }
    if (existente) existente.remove();
    const seletor = tmSeletor(area);
    seletor.id = 'tm-aparencia';
    seletor.dataset.area = area;
    alvo.prepend(seletor);
  }
  function tmIniciar() {
    tmAplicar('lab');
    tmRenderizarSeletor();
    const observador = new MutationObserver(() => tmRenderizarSeletor());
    const app = document.getElementById('app');
    if (app) observador.observe(app, { childList:true, subtree:true, attributes:true, attributeFilter:['hidden','class'] });
  }
  tmAplicar('lab'); // define os tokens antes do primeiro desenho da tela.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tmIniciar);
  else tmIniciar();
  window.tmAplicarTemaVisual = tmAplicar;
})();