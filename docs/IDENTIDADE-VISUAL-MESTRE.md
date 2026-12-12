# Identidade visual — Painel do Mestre

## Direção de arte
A interface do Mestre é um terminal de operações da Umbrella, inspirado no Arquivo do Mestre e no protótipo congelado do Painel. A referência é uma interface clara e institucional: superfícies brancas/marfim, fundo cinza-papel, tinta grafite, vermelho Umbrella, separadores discretos, cartões com cantos moderados e hierarquia tipográfica limpa.

Não usar moldura de celular, notch ou sidebar. A navegação existente permanece persistente e troca páginas independentes.

## Tema padrão
**Arquivo do Mestre** (`dossie-mestre`): fundo marfim claro, superfícies quase brancas, campos claros, texto grafite, secundário cinza quente e vermelho institucional para ações/foco/estados ativos. Marca Umbrella em marca d'água muito discreta. Cartões com borda fina, filete rubro e sombra curta. Tipografia do sistema, títulos fortes e rótulos técnicos em mono local. Botões com profundidade sutil e estado pressionado.

## Temas alternativos
1. Arquivo do Mestre (padrão editorial claro).
2. Resident Evil 0.
3. Resident Evil (RE1).
4. Resident Evil 2/3 Remake (paleta compartilhada).
5. Resident Evil 4 Remake.
6. Resident Evil 5.
7. Resident Evil 6.
8. Resident Evil 7.
9. Resident Evil Village (RE8).
10. Resident Evil Requiem (RE9).
11. Preto AMOLED (sobreposição universal).

As paletas são inspiradas nas atmosferas cromáticas dos jogos; não usam artes de capa, logos de terceiros ou imagens remotas.

## Comportamento do seletor
- Aparência aparece no cabeçalho da página ativa e acompanha a navegação.
- A escolha é local ao aparelho e específica por área; não é enviada ao servidor.
- Preto AMOLED prevalece sobre a paleta escolhida.
- O tema do Mestre não altera Laboratório nem Ficha do Jogador.

## Regras de implementação
- Tokens em `app/css/tema-identidades.css`, escopados por `data-area="mestre"` e `data-tema`.
- Refinamentos do Painel em `app/css/tema-mestre.css`.
- Seletor compartilhado em `app/js/temas.js`; no Mestre fica dentro de `.painel-pagina-cabecalho` da página visível.
- Fontes apenas do sistema. Sem CDN, bibliotecas, URLs de imagem remota ou recursos que exijam internet.
- Preservar IDs, `data-*`, callbacks, campos, permissões, regras, cálculos e dados.
- Contraste AA de texto normal: mínimo 4,5:1. Foco visível, movimento reduzido e alvos de toque confortáveis.
- Atualizar `app/sw.js` sempre que mudar recursos locais.

## Auditoria estática de contraste
Nas paletas Mestre, o texto principal sobre o fundo fica entre 14,17:1 e 15,57:1 nas paletas escuras e 14,86:1 no Arquivo do Mestre. Texto secundário: 8,08:1 a 9,26:1 nas paletas escuras e 5,85:1 no Arquivo do Mestre. Texto de botão primário: menor valor 4,98:1 (Resident Evil 5), acima do mínimo AA de 4,5:1. A auditoria cobre tokens principais, não estados específicos nem renderização real.


## Integração entre branches
A arquitetura de temas veio da branch `visual/temas`, mas o seletor foi adaptado aqui para acompanhar a página ativa do Mestre. Na integração, combinar os arquivos compartilhados por diff; não substituir `temas.js`, `tema-identidades.css`, `index.html` ou `sw.js por inteiro. Preservar as alterações específicas da Ficha na branch `visual/temas` e as alterações específicas do Painel nesta branch.


## Elementos de leitura rápida do Painel
- O resumo operacional das Personagens usa ícones junto aos valores de PV, SA, BI e Defesa; também identifica Iniciativa, Fortitude e demais perícias passivas.
- Condições ativas são apresentadas como etiquetas compactas com símbolo e nome, sempre em modo somente leitura.
- Criaturas recebem distinção visual pela categoria oficial de Periculosidade do Arquivo do Mestre: Comum, Perigosa, Elite, Chefe ou Perseguidor. A classificação usa o valor do campo Ameaça do bestiário, não a Função ou o nome da criatura.
- A apresentação não acrescenta dados à projeção autorizada nem amplia o acesso do Mestre às Fichas completas.


### Preto AMOLED
Preto AMOLED é uma sobreposição universal e deve prevalecer sobre a paleta selecionada em qualquer área (Laboratório, Mestre ou Jogador). A regra CSS fica depois das paletas específicas e tem especificidade suficiente para substituir todos os tokens de cor; também remove a textura de fundo para manter o preto absoluto.


## Consolidação visual e prevenção de travamento (dezembro/2026)
- As entregas de `visual/temas` e `jill/painel-mestre-layout` passam a ser mantidas na branch `jill/painel-mestre-layout`; não duplicar o sistema de temas nem sobrescrever `temas.js` sem revisar o observador.
- O seletor de aparência não deve criar ou atualizar logos RPD/Umbrella. Os emblemas SVG aproximados foram removidos por não serem reproduções oficiais.
- O `MutationObserver` de `temas.js` deve reagir apenas a alterações estruturais/visibilidade relevantes das telas. Ignorar mutações geradas pelo próprio seletor e pela faixa de condições, para impedir ciclos de observação.
- Ao alterar CSS/JS em cache, incrementar a versão do Service Worker (`app/sw.js`). A versão consolidada passa a `ab-lab-v43`.
- Preservar as mudanças de Ficha do Jogador provenientes de `visual/temas`, incluindo layout responsivo e barra PV/SA/BI; não substituir `app/js/ficha.js` pela versão de `main` sem comparação.
