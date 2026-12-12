# Navegação do Painel do Mestre — contrato de implementação

## Objetivo
O Painel do Mestre deve funcionar como o protótipo congelado: cada destino da navegação abre uma página própria. A barra persistente é um mecanismo de navegação entre páginas, não um índice que expande cartões ou desloca a rolagem até um ponto da página.

## Comportamento obrigatório
- Um único destino fica visível por vez.
- Ao tocar/clicar em um destino, ocultar a página atual e exibir a página correspondente.
- A navegação não pode usar `scrollIntoView()` como mecanismo principal.
- A página selecionada recebe destaque visual e `aria-current="page"`.
- A barra permanece acessível enquanto o conteúdo da página rola.
- A página ativa é lembrada por Mesa, sem misturar a seleção entre Mesas.
- Ao abrir uma Mesa pela primeira vez, iniciar em **Convidar jogadores**.
- Trocar de página leva o foco ao título da página e volta o conteúdo ao topo.
- Em telas estreitas, a barra pode rolar horizontalmente; manter alvos de toque confortáveis.

## Destinos e ordem oficial (v0.21: 6 páginas)
1. **Mesa**: Convidar jogadores (com Pedidos de entrada e Jogadores logo abaixo) numa coluna; Configurações da Mesa e Progressão de Nível na outra (empilhadas no celular)
2. **Fichas** (Fichas de Personagem)
3. **Itens e Docs.**: Itens liberados para o Inventário, Baú Compartilhado e Conteúdo Personalizado (antes "Painel de conteúdo"), nessa ordem
4. **Perseguidor**
5. **Combate** (Combate e iniciativa)
6. **Backup**: Backup da Mesa, Limpeza da Mesa e Encerrar Mesa

A v0.21 reuniu os 11 destinos anteriores (decisão do dono). A ordem e os nomes estão em `SECOES_PAINEL`; `PAGINA_DO_CARTAO`, `ORDEM_DO_CARTAO` e `COLUNA_DO_CARTAO` dizem em que página, em que ordem e em que coluna cada cartão entra. Chaves de página salvas por versões anteriores (`convite`, `config`, `nivel`, `bau`, `conteudo`, `limpeza`) são convertidas por `PAGINA_LEGADA`. Não criar sidebar adicional: usar a navegação persistente já existente no app.

## Regras de compatibilidade
- Esta é uma mudança de apresentação/navegação. Não alterar regras do RPG, cálculos, persistência de dados, API, servidor ou permissões.
- Mover os cartões originais para os contêineres de página; não recriar os formulários.
- Preservar IDs, atributos `data-*`, nomes de campos, callbacks, listeners, botões, confirmações e validações.
- Preservar o comportamento assíncrono de Fichas de Personagem: o cartão carregado posteriormente deve continuar na página Fichas.
- Preservar Pedidos de entrada e Jogadores logo abaixo de Convidar jogadores (página Mesa).
- Encerrar Mesa permanece no fim da página Backup, depois da Limpeza da Mesa.
- O aviso de conexão pode permanecer global, fora das páginas.
- O Mestre continua sem acesso às Fichas completas dos Jogadores. Somente os dados operacionais já autorizados podem ser exibidos.

## Arquivos envolvidos
- `app/js/painel-layout.js`: criação das páginas, roteamento local, estado ativo e barra de navegação.
- `app/css/estilo.css`: apresentação das páginas e da navegação.
- `app/sw.js`: incrementar a versão do cache quando os arquivos estáticos mudarem.

## Não fazer
- Não restaurar o modelo de accordion como navegação principal.
- Não fazer os atalhos apenas rolarem a página.
- Não alterar a ordem dos destinos.
- Não introduzir sidebar paralela à barra persistente.
- Não alterar `app/js/mesas.js`, módulos do Mestre, módulos de combate, servidor ou lógica de Fichas para implementar a navegação.
- Não remover nem simplificar funcionalidades existentes para caber no novo layout.

## Validação antes de integrar
1. Confirmar que cada um dos 6 destinos abre somente sua página.
2. Confirmar destaque e estado acessível do destino ativo.
3. Confirmar que a seleção de página é independente por Mesa.
4. Confirmar que jogadores e solicitações continuam funcionando.
5. Confirmar que Fichas de Personagem aparece após a resposta assíncrona.
6. Confirmar que Combate, Perseguidor, Baú, Progressão, Itens, Conteúdo, Backup e Limpeza mantêm seus controles.
7. Confirmar que Encerrar Mesa continua exigindo o fluxo de confirmação existente.
8. Testar desktop, smartphone, instalação PWA e modo Offline/Local.


## Identidade visual do Painel
- Tema padrão: Arquivo do Mestre — interface clara, papel marfim, tinta grafite e vermelho institucional.
- Temas alternativos: RE0, RE1, RE2/3 Remake, RE4 Remake, RE5, RE6, RE7, Village (RE8), Requiem (RE9) e Preto AMOLED universal.
- O seletor Aparência fica dentro do cabeçalho da página ativa e acompanha a navegação.
- Preferências visuais são locais e separadas por área. Consulte `docs/IDENTIDADE-VISUAL-MESTRE.md`.


## Consolidação visual e prevenção de travamento (dezembro/2026)
- As entregas de `visual/temas` e `jill/painel-mestre-layout` passam a ser mantidas na branch `jill/painel-mestre-layout`; não duplicar o sistema de temas nem sobrescrever `temas.js` sem revisar o observador.
- O seletor de aparência não deve criar ou atualizar logos RPD/Umbrella. Os emblemas SVG aproximados foram removidos por não serem reproduções oficiais.
- O `MutationObserver` de `temas.js` deve reagir apenas a alterações estruturais/visibilidade relevantes das telas. Ignorar mutações geradas pelo próprio seletor e pela faixa de condições, para impedir ciclos de observação.
- Ao alterar CSS/JS em cache, incrementar a versão do Service Worker (`app/sw.js`). A versão consolidada passa a `ab-lab-v57`.
- Preservar as mudanças de Ficha do Jogador provenientes de `visual/temas`, incluindo layout responsivo e barra PV/SA/BI; não substituir `app/js/ficha.js` pela versão de `main` sem comparação.


## Auditoria de persistência da página ativa
- A página atual deve ser gravada em dois lugares: `#conteudo-mesa.dataset.painelAtivo` (estado imediato, preservado quando os filhos da raiz são redesenhados) e `localStorage['ab-painel-pagina:<mesaId>']` (persistência entre recargas).
- Ao reconstruir a barra após um redesenho, priorizar uma chave válida em `dataset.painelAtivo` somente se `dataset.painelMesaId` corresponder à Mesa atual; usar o armazenamento local como recuperação em F5. Só usar Convite quando não existir escolha válida para aquela Mesa.
- Depois de qualquer ação assíncrona ou submit, permanecer na página de origem. Isso vale para Combate, Conteúdo e os demais destinos.
- Testar os 6 destinos, ações de salvar/adicionar/editar/excluir, navegação de ida e volta e F5 em cada destino.


## Regra de preservação visual
A navegação existente não deve ser redesenhada. O Painel mantém o cabeçalho superior e a barra inferior persistentes; não deve existir barra lateral. Alterações de fidelidade ao protótipo devem se limitar à organização do conteúdo dentro da página.
