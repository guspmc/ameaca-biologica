# Relatório visual — rodada 1

## Escopo
Trabalho restrito à identidade visual. Nenhuma regra, mecânica, estrutura de dados, endpoint, lógica de ficha, combate ou comportamento de jogo foi alterado.

## Arquitetura aplicada
- Preferência local e independente por contexto: Laboratório, Painel do Mestre e Ficha do Jogador.
- Tema universal **Preto AMOLED**, que prevalece temporariamente sobre o tema da área sem apagar a preferência guardada daquela área.
- Mesa usa o conjunto do papel ativo: Mestre no Painel; Jogador na Ficha.
- Seletor acessível no topo da estrutura, sem inserir controles na barra persistente PV/SA/BI.
- Preferências armazenadas apenas no aparelho, com tratamento de falha de localStorage; nenhum dado enviado ao servidor.
- CSS e emblemas locais, sem bibliotecas, CDN, fontes ou imagens remotas.

## Temas incluídos
### Laboratório
- RPD / Raccoon City
- Umbrella (claro)
### Painel do Mestre
- Arquivo do Mestre
- Resident Evil 0
- Resident Evil 1
- Resident Evil 2 Remake
- Resident Evil 3 Remake (mesma identidade visual de RE2 Remake)
- Resident Evil 4 Remake
- Resident Evil 5
- Resident Evil 6
- Resident Evil 7
- Village (Resident Evil 8)
- Resident Evil Requiem (Resident Evil 9)
### Ficha do Jogador
- Arquivo do Jogador
- Jill (azul)
- Leon (violeta)
- Claire (vermelho)
- Chris (verde)
- Grace Ashcroft (amarelo)
### Universal
- Preto AMOLED

## Tokens semânticos
`--fundo`, `--painel`, `--painel-2`, `--borda`, `--texto`, `--suave`, `--acento`, `--acento-fundo`, `--acento-escuro`, `--aviso`, `--erro`, `--ok`, `--campo`, `--barra-verde`, `--barra-amarela`, `--barra-laranja`, `--barra-vermelha`, `--barra-texto`, `--perigo`, `--perigo-fundo`, `--categoria-protecao`, `--categoria-consumivel`, `--categoria-expansao`, `--categoria-municao`, `--sombra`.

## Arquivos tocados
- `app/css/tema-identidades.css`: paletas de cada área e tema AMOLED.
- `app/css/tema-dossie.css`: tokens semânticos do tema-base, cores de estados e estilo do seletor; efeito tátil 3D sutil e foco visível.
- `app/js/temas.js`: preferências locais, aplicação por contexto, seletor e troca do emblema do login.
- `app/icons/rpd.svg`, `app/icons/umbrella.svg`: emblemas vetoriais locais simplificados.
- `app/index.html`: carregamento antecipado do controlador e da folha visual.
- `app/sw.js`: cache offline dos novos arquivos e versão incrementada para `ab-lab-v42`.
- `RELATORIO-VISUAL.md`: este documento.

## Decisões e limites
- As capas servem como referência de paleta e atmosfera; não reproduzimos artes de capa.
- RE2 e RE3 Remake compartilham a mesma paleta.
- O emblema RPD e o símbolo Umbrella são interpretações vetoriais simplificadas, não cópias de artes promocionais.
- O seletor é montado com APIs DOM; não usa `innerHTML`.
- O seletor da Ficha fica no cabeçalho de edição, não na barra PV/SA/BI.
- Não foram alterados arquivos JS de gameplay nem código do servidor.
- O guia visual da main ainda descreve um único tema global e um seletor apenas no Laboratório; esta implementação segue a decisão posterior do projeto, com preferências independentes por área e AMOLED universal. O Claude deve atualizar o contrato visual ao integrar.

## Pendências de validação
- Rodar `npm test` e validar visualmente em 390×844 e 1280×900.
- Conferir a identificação de papel em todos os estados de navegação do Painel e da Ficha.
- Revisar contraste WCAG de cada combinação, especialmente texto secundário e controles.
- Confirmar que o cache offline instala todos os arquivos.
- Rever o emblema do login e o tema-color no navegador em aparelho real.
- Revisar a cobertura das cores fixas residuais em CSS, inclusive a régua de proximidade do Perseguidor.

## Compatibilidade e revisão técnica — rodada 2
- Removido `color-mix()` do efeito tátil dos botões; a sombra usa diretamente o token `--sombra`, sem depender dessa função CSS mais recente.
- O controlador usa JavaScript nativo do navegador, sem Java/JVM, bibliotecas ou dependências externas.
- Conferência estrutural com a `main`: o Painel recebe a classe `.painel-mestre` em `#conteudo-mesa`; a Ficha usa `.editor-ficha`. O seletor tem fallback para a raiz de cada contexto quando cabeçalhos internos não estão disponíveis.
- O script de temas observa mudanças de tela e classes no contêiner do app; a classificação do Painel depende da classe aplicada pelo layout do Painel do Mestre.
- A folha-base já contém seletores `:has()` anteriores a esta rodada; não foram introduzidos nem modificados por este trabalho visual.
- Compatibilidade de execução ainda depende de teste em navegadores reais. Meta de validação: versões atuais e imediatamente anteriores de Firefox e Samsung Internet, além de Chrome/Edge; testar também instalação e cache offline separadamente.

## Navegação por ícones — rodada 3
- Adicionados ícones CSS aos atalhos da Ficha e do Painel do Mestre; em telas estreitas os rótulos visuais são substituídos por símbolos para economizar espaço.
- Os textos originais dos botões permanecem no DOM, preservando o nome acessível para tecnologias assistivas; os atalhos do Painel já possuem `title` descritivo no código-base.
- No desktop, a navegação da Ficha mantém os rótulos e recebe apenas um símbolo auxiliar.
- Não foram alterados arquivos de lógica nem os textos/ações dos botões.
- A escolha dos símbolos é provisória e será refinada na validação visual humana.


## Revisão de contraste — rodada 4
- Foi feita uma verificação programática das combinações de tokens das paletas de área: texto principal sobre fundo, painel e campo; texto secundário sobre fundo; e texto de botão sobre fundo de botão.
- A revisão identificou acentos com contraste insuficiente sobre o painel secundário em RE2/RE3, Jill, Claire, Leon, RE4 e RE6. Os tons foram clareados mantendo a identidade cromática de cada tema.
- A verificação posterior dos acentos sobre o painel secundário ficou acima de 4,5:1 nas paletas revisadas; os pares de texto principal e texto secundário verificados também permaneceram acima de 4,5:1.
- Esta é uma checagem de tokens, não uma auditoria WCAG completa da interface renderizada. Estados, ícones, bordas, imagens e cores fixas residuais ainda dependem de validação visual.
- A versão do cache do service worker foi atualizada para `ab-lab-v42`.

- Corrigida a escolha do cabeçalho-alvo do seletor no fluxo de criação de Mesa: quando a tela de criação está ativa, o seletor passa a ser inserido no cabeçalho visível dessa tela, e não no cabeçalho oculto do Laboratório.

## Revisão complementar — rodada 5
- Repetida a checagem automatizada das 17 paletas (Laboratório, Mestre e Jogador), com 96 comparações de contraste entre texto principal, texto secundário, acentos, superfícies e texto de botões.
- Nenhum dos 96 pares avaliados ficou abaixo de 4,5:1. O menor resultado foi 4,75:1 (acento Jill sobre painel secundário).
- A checagem é limitada aos tokens hexadecimais declarados nas paletas. Não substitui a auditoria da interface renderizada, nem avalia texto sobre imagens, estados transitórios ou componentes que usam cores próprias.
- Confirmado que o seletor possui altura mínima de 44 px e que os atalhos móveis recebem área mínima de 44 × 44 px.
- O service worker inclui as duas folhas de tema, o controlador JavaScript e os dois emblemas SVG; versão atual: `ab-lab-v42`.


## Auditoria de contexto — rodada 6
- Identificado e corrigido um erro na detecção do Painel do Mestre: `painel-layout.js` aplica a classe `.painel-mestre` diretamente ao elemento-raiz `#conteudo-mesa`; a busca anterior com `querySelector()` não encontrava a própria raiz.
- A identificação agora considera o papel da Mesa (`estado.mesaAtual.papel`) e, como confirmação estrutural, a classe aplicada ao próprio contêiner ou a um descendente.
- O alvo do seletor do Mestre também reconhece a classe no contêiner-raiz, permitindo posicioná-lo junto à barra de personagens quando ela existir.
- A alteração ficou restrita a `app/js/temas.js`; nenhuma lógica de jogo, dado ou servidor foi modificada.
- A sintaxe JavaScript foi validada por compilação estática. A confirmação visual da troca de tema e do posicionamento continua reservada à bateria final em navegador.
- A comparação com `main` após a correção permaneceu em 27 commits à frente, 0 atrás, com os mesmos oito arquivos exclusivamente visuais.


## Auditoria de persistência e transições — rodada 7
- Conferido o carregamento antecipado de `temas.js`: a aplicação inicial de tokens ocorre no `<head>`, enquanto a leitura do papel da Mesa e a instalação do observador aguardam `DOMContentLoaded`, quando o estado global já foi declarado pelos scripts do app.
- Conferido o fluxo de navegação de `mostrarTela()`: as transições entre Login, Laboratório, Criação e Mesa alteram o atributo `hidden`, observado pelo controlador visual; a troca entre Painel e Ficha também é acompanhada pelas mudanças de classe e conteúdo em `#conteudo-mesa`.
- Confirmado que as preferências por área são independentes e que o modo AMOLED atua como sobreposição sem apagar os temas locais. Falhas de leitura/gravação do `localStorage` são tratadas sem interromper o app.
- O observador de mutações não entra em ciclo contínuo ao inserir o seletor: na mutação seguinte, reconhece o seletor já presente no alvo e encerra a atualização.
- Revisados os pontos de inserção do seletor no Login, Laboratório, Criação, Painel do Mestre e Ficha. Os seletores usados correspondem às estruturas encontradas no HTML e nos arquivos de layout da `main`.
- Esta rodada foi estática e de leitura de código. Não substitui a validação de interação em navegador, que continua reservada à bateria final.


## Auditoria de estados e navegação — rodada 8
- A revisão encontrou dois estados visuais com cores fixas na folha de tema: o trilho de elementos `<progress>` e o realce de hover/foco da lista de itens do seletor.
- Os dois estados agora usam tokens semânticos (`--trilho-progresso` e `--seletor-hover`), evitando que cores da paleta Dossiê vazem para Umbrella e Preto AMOLED.
- Umbrella recebe trilho claro e realce discreto sobre superfície clara; AMOLED recebe trilho escuro e realce claro sutil. As demais paletas mantêm valores coerentes com a base escura.
- Revisada a navegação inferior da Ficha: os botões mantêm o texto original no conteúdo acessível, mesmo quando a apresentação visual móvel reduz o tamanho do texto e exibe símbolos. Os atalhos do Mestre também mantêm texto e título descritivo.
- Os SVGs RPD e Umbrella são vetores locais simples, com rótulos acessíveis e sem dependência externa.
- A preferência de movimento reduzido cobre a animação tátil dos botões. As transições funcionais de outros componentes não foram alteradas nesta rodada.
- Alterações limitadas a `app/css/tema-dossie.css` e `app/css/tema-identidades.css`; nenhum arquivo de lógica, dados ou servidor foi modificado.
- Validação estática confirma os tokens e os overrides de Umbrella/AMOLED. A legibilidade real dos glifos, contraste renderizado e comportamento visual continuam pendentes da bateria final em navegador e dispositivos.

## Auditoria semântica de estados — rodada 9
- Revisadas as declarações de tokens de estado para as paletas RPD, Umbrella, RE0–RE9, Jill, Leon, Claire, Chris, Grace, Dossiê e a sobreposição AMOLED.
- Nas paletas escuras com tokens explícitos, os pares verificados para texto principal/secundário, aviso, erro e sucesso sobre painéis, além do texto de perigo sobre fundo de perigo, permaneceram acima de 4,5:1.
- O realce de seleção e foco usa o acento contextual; os estados desabilitados preservam os controles e reduzem a ênfase visual sem alterar sua semântica ou comportamento.
- Umbrella utiliza cores específicas para superfície clara e já define tokens próprios de erro, sucesso, aviso e perigo; Dossiê herda os tokens de estado da folha-base. AMOLED redefine os estados globais para manter legibilidade em fundo preto.
- A checagem é estática e limitada aos tokens declarados. Não representa medição de todos os componentes renderizados, especialmente estados compostos, opacidades, ícones e cores herdadas da folha-base.
- Nenhuma inconsistência que justificasse alteração de código foi identificada nesta rodada. Nenhum arquivo de lógica, dados ou servidor foi tocado.
- A validação visual em navegador, nos tamanhos móvel e desktop, continua pendente para a bateria final.

## Revisão de contraste dos estados — rodada 10
- A auditoria passou a considerar o uso efetivo de `--perigo`: ele funciona como borda/indicador visual sobre `--perigo-fundo`, não como cor de texto.
- Foi encontrada uma exceção no tema Dossiê: o par original apresentava contraste de 2,55:1, abaixo da referência de 3:1 para componentes gráficos.
- O token `--perigo` do Dossiê foi ajustado de `#e0584a` para `#ffb08f`, mantendo a família coral/vermelha e elevando o contraste da borda para 5,35:1. O texto principal sobre o fundo de perigo permanece em 7,16:1.
- Os pares equivalentes das demais paletas escuras explícitas já estavam acima de 4,5:1; o menor contraste de borda de perigo observado foi 4,97:1 em RE9.
- Esta revisão é estática, calculada a partir dos tokens hexadecimais e de sua aplicação identificada no CSS. Ainda não substitui a verificação visual de todos os componentes renderizados.
- Alteração limitada a `app/css/tema-dossie.css`. Nenhuma regra de jogo, dado, ficha ou servidor foi modificada.

## Contraste das barras de estado — rodada 11
- A revisão dos indicadores de contagem identificou que o texto claro das barras amarelas e laranjas ficava abaixo de 4,5:1 em várias paletas, embora os demais estados já estivessem adequados.
- Foram escurecidos os tons amarelos e laranjas das 16 paletas temáticas específicas (RPD, Umbrella, RE0–RE9 e personagens) e do tema Dossiê, preservando a família de cor de cada identidade.
- Após o ajuste, os 68 pares únicos de texto da barra contra os fundos verde, amarelo, laranja e vermelho das 17 paletas ficaram em pelo menos 4,5:1. O menor resultado foi 4,50:1 na barra laranja de RE5.
- O contraste da borda de perigo do Dossiê, corrigido na rodada 10, permanece em 5,35:1.
- A checagem é programática e baseada nos tokens; a aparência final, especialmente a distinção visual entre amarelo/laranja e os estados adjacentes, ainda precisa ser observada na bateria final de navegador.
- Alterações limitadas às folhas CSS de identidade. Nenhuma regra, dado, lógica de jogo ou arquivo do servidor foi alterado.

## Revisão final de cores residuais — rodada 12
- Foram examinadas as declarações de cor fixas da folha-base da aplicação e suas sobrescritas no conjunto visual.
- As cores funcionais de combate, vulnerabilidade/derrota de criaturas e barras de contagem recebem tokens de área nas folhas visuais. As cores fixas restantes identificadas pertencem à impressão e ao fundo branco do QR Code, mantidos intencionalmente.
- A implementação atual do Perseguidor usa a mesma estrutura `.barra-contagem` das barras de Bio-Infecção; seus quatro estados agora recebem cores da paleta ativa.
- Em todas as 17 paletas, o texto principal sobre o fundo de perigo ficou entre 7,16:1 e 11,33:1; a borda de perigo sobre esse fundo ficou entre 4,97:1 e 5,94:1.
- Nenhuma nova alteração de código foi necessária nesta rodada. A revisão foi estática e não substitui a inspeção da interface renderizada.

## Correção de aplicação real das cores das barras — rodada 13
- Uma inspeção mais profunda da cascata revelou que a folha-base `estilo.css` ainda declarava cores hexadecimais diretamente nos seletores de cada estado das barras. Portanto, os tokens de cor auditados nas rodadas anteriores não estavam sendo consumidos por esses elementos renderizados.
- Corrigido em `tema-dossie.css`: os quatro estados das barras agora usam `--barra-verde`, `--barra-amarela`, `--barra-laranja` e `--barra-vermelha`; o texto usa `--barra-texto`.
- Confirmada a ordem de carregamento: folha-base primeiro, folhas temáticas depois. Os seletores temáticos têm a mesma especificidade dos seletores de estado da folha-base e prevalecem por ordem de carregamento.
- Recalculados os 68 pares de texto/fundo das 17 paletas com os valores efetivamente consumidos pelos seletores. Todos atingem ao menos 4,5:1; mínimo de 4,50:1.
- Cache do Service Worker atualizado de `ab-lab-v42` para `ab-lab-v43`.
- Esta rodada corrige a ligação entre tokens e componentes; continua pendente a inspeção visual em navegador e dispositivos reais.

## Foco de teclado e movimento reduzido — rodada 14
- A folha-base não remove o contorno de foco com `outline:none`, mas os botões e atalhos não tinham um estilo de foco temático explícito.
- Adicionado contorno de foco visível de 2 px, com afastamento, para botões, links, elementos com papel de botão e elementos com `tabindex`. O contorno usa o acento da paleta ativa.
- Adicionada regra `prefers-reduced-motion: reduce` para remover as transições das barras de contagem e da régua do Perseguidor quando o sistema solicitar movimento reduzido.
- Cache do Service Worker atualizado para `ab-lab-v44`.
- A alteração é de apresentação e acessibilidade; não modifica eventos, navegação ou comportamento de jogo.


## Acessibilidade do seletor e alto contraste — rodada 15
- O rótulo visível “Aparência” agora está explicitamente associado ao elemento `select` por `for/id`; o nome acessível explícito do controle foi mantido.
- Adicionado tratamento para `forced-colors: active`: foco usa a cor de sistema `Highlight`, bordas de controles ficam identificáveis e estados desabilitados usam `GrayText`. Seleção e foco permanecem distinguíveis sem depender das cores das paletas.
- A alteração é restrita à apresentação e à semântica do seletor visual; não altera regras, navegação ou estado de jogo.
- Cache do Service Worker atualizado de `ab-lab-v44` para `ab-lab-v45`.
- Validação desta rodada é estática por inspeção dos arquivos. O comportamento em Windows High Contrast/forced-colors e leitores de tela ainda precisa ser conferido na bateria final em navegador.


## Ajuste dos estados desabilitados em alto contraste — rodada 16
- A revisão complementar identificou que alguns controles desabilitados e conteúdos inertes ainda herdavam opacidade reduzida da folha-base, o que poderia diminuir a legibilidade no modo `forced-colors`.
- No modo de alto contraste, esses estados passam a usar `GrayText` e opacidade integral, incluindo botões, itens do seletor, blocos de inventário, opções de perícia/atributo desabilitadas, conteúdo inerte e cartões marcados como desativados.
- O ajuste só muda a apresentação quando o sistema está em alto contraste; a condição de habilitado/desabilitado e a interação permanecem sob controle do código original.
- Cache do Service Worker atualizado de `ab-lab-v45` para `ab-lab-v46`.
- Validação estática por inspeção de CSS; conferência em Windows High Contrast continua pendente da bateria final.


## Consistência de seleção, hover e foco — rodada 17
- Revisados os estados interativos da folha-base e das duas folhas temáticas, incluindo botões primários, atalhos, opções selecionadas, blocos do inventário, itens do seletor, controles desabilitados e foco de teclado.
- Confirmado que o hover da lista de itens usa o token `--seletor-hover`, com valor próprio para Umbrella (superfície clara) e AMOLED (fundo preto); os demais temas preservam o realce discreto sobre superfícies escuras.
- Confirmado que seleção usa o acento da paleta em opções, blocos e botões ativos; o foco de teclado também usa o acento, enquanto `forced-colors: active` força o destaque de sistema `Highlight` com prioridade. Não foi encontrada regra de hover que reintroduza cores fixas do tema Dossiê sobre Umbrella ou AMOLED.
- Os botões primários herdam fundo e texto pelos tokens de cada paleta; o efeito de hover é aplicado por brilho, sem trocar a identidade cromática. A combinação Umbrella mantém texto claro sobre vermelho escuro; AMOLED mantém texto escuro sobre botão claro.
- Não foi identificada inconsistência que justificasse alterar CSS nesta rodada. Evitada uma mudança cosmética sem benefício comprovado.
- A rodada foi uma revisão estática da cascata e dos seletores; não equivale a teste de mouse, toque, teclado ou leitor de tela em navegador. Esses testes continuam reservados à validação final.
- Nenhum arquivo de lógica, dados, gameplay ou servidor foi alterado. Como só o relatório foi atualizado, a versão do cache do Service Worker permanece `ab-lab-v46`.


## Isolamento dos componentes compartilhados — rodada 18
- Comparadas as regras comuns das folhas base e temática com os seletores por área e a detecção de contexto do controlador visual.
- As paletas e os overrides dos componentes de Mesa estão corretamente separados por `data-area`; o tema AMOLED permanece uma sobreposição universal intencional. O tema Dossiê é a base visual comum de Mestre e Jogador, conforme a decisão do projeto.
- Identificada uma exceção de identidade no Laboratório: o pseudo-elemento da marca de login herdava o carimbo textual “ARQUIVO CONFIDENCIAL” do Dossiê, mesmo quando a identidade ativa era RPD ou Umbrella.
- Corrigido em `tema-identidades.css`: o carimbo do Dossiê não aparece nas telas do Laboratório. O emblema RPD/Umbrella continua sendo controlado pelo seletor de identidade já existente.
- Cache do Service Worker atualizado para `ab-lab-v47`.
- Revisão estática; a aparência final do login e a consistência dos componentes em telas reais continuam pendentes da bateria final. Nenhuma lógica, dado, ficha, regra ou arquivo do servidor foi alterado.

## Tipografia dos livros e auditoria responsiva — rodada 19
- Inspecionados os dois PDFs de referência. Ambos incorporam Roboto Condensed nos pesos Regular, SemiBold e Bold, além de Source Serif 4 Regular. O Arquivo do Jogador também incorpora Arial; o Arquivo do Mestre incorpora Calibri.
- A direção tipográfica recomendada para o PWA é usar Roboto Condensed como família principal de interface e títulos, reservando Source Serif 4 para textos editoriais/narrativos em que a leitura corrida se beneficie de uma serifa. Arial/Calibri não precisam ser reproduzidas como fontes centrais.
- As fontes extraídas diretamente dos PDFs são subconjuntos incorporados (subset fonts), não arquivos completos. Não devem ser distribuídas como fontes do aplicativo, pois podem não conter todos os caracteres necessários. A implementação local correta depende de obter os arquivos completos e licenciados das famílias originais; depois disso, devem ser adicionados como assets locais, declarados por @font-face e incluídos no cache do Service Worker para funcionamento offline. Nesta rodada, não foi introduzida uma dependência de CDN nem uma falsa implementação que só funcionaria online.
- Auditoria estática responsiva: revisados os breakpoints existentes, a ficha em duas colunas a partir de 980px, a navegação horizontal do Painel do Mestre, os seletores com quebra de linha e os componentes de combate em telas estreitas. Os estilos já preveem rolagem horizontal nos atalhos do Mestre e redução de colunas nos formulários de combate em larguras pequenas. Não foi identificado defeito comprovável apenas pela leitura do CSS que justificasse alterar o layout sem teste real; a validação em larguras de 320px, 360px, 390px, tablet e desktop permanece na bateria final.
- Ícones: a navegação móvel já usa símbolos/glyphs por seção, mantendo os rótulos textuais originais no DOM; RPD e Umbrella possuem emblemas SVG locais simplificados. A rodada não substituiu esses símbolos por uma biblioteca externa, preservando o caráter leve e offline-first do PWA.
- Nenhuma alteração em regras, mecânicas, dados, lógica de ficha, combate ou servidor. Apenas este relatório foi atualizado; a versão do cache do Service Worker permanece ab-lab-v47.

## Decisão tipográfica — fontes personalizadas adiadas
- Por orientação do usuário, não será feita extração, conversão, inclusão ou hospedagem de fontes dos PDFs.
- O PWA manterá a pilha tipográfica padrão já existente no projeto. Não serão adicionados arquivos de fonte, dependências externas, chamadas a CDN ou alterações no Service Worker por esse motivo.
- A possibilidade de adotar Roboto Condensed e Source Serif 4 fica encerrada nesta etapa; só será reavaliada se o usuário solicitar expressamente e houver arquivos completos com licença adequada.

## Auditoria de cobertura dos ícones — rodada 20
- Comparada a lista dinâmica de seções definida em `app/js/painel-layout.js` com os seletores de ícones de `tema-identidades.css`.
- Confirmada cobertura dos 11 atalhos do Painel do Mestre: Convite, Mesa/Configurações, Fichas, Nível, Baú, Perseguidor, Combate, Itens, Conteúdo, Backup e Limpeza.
- Confirmada cobertura dos quatro atalhos da Ficha: Identificação, Atributos, Combate e Inventário, tanto na apresentação compacta quanto na apresentação desktop.
- Os ícones são caracteres vetoriais/simbólicos do conjunto tipográfico do sistema, não imagens externas; permanecem leves e não acrescentam dependências ao PWA. Os rótulos originais dos botões e os títulos descritivos do Painel são preservados.
- A auditoria é estática: a renderização e consistência visual entre Android, iOS e desktop serão verificadas na bateria final de dispositivos/navegadores. Não foi feita alteração de layout ou lógica nesta rodada.
- A tipografia permanece a padrão do projeto, conforme decisão registrada na rodada anterior. Nenhum arquivo de fonte foi adicionado.
- Nenhuma alteração em regras, mecânicas, dados, lógica de ficha, combate ou servidor.

## Auditoria de contraste de estados ativos — rodada 21
- Recalculado o contraste de pares usados em estados interativos nas 17 paletas: texto de destaque sobre painel, texto suave sobre painel, texto sobre fundo de perigo, texto de botão/seleção sobre fundo de acento, mensagens de erro e avisos.
- Foi identificado um único ponto abaixo de 4,5:1: texto branco sobre o fundo de acento da paleta Grace (4,29:1), usado em botões primários e estados selecionados.
- Ajustado apenas `--acento-fundo` da paleta Grace de `#92772d` para `#8d732b`; o contraste passou a 4,55:1. O restante da paleta e as demais identidades foram preservados.
- Os outros pares auditados permaneceram acima de 4,5:1; menor resultado entre eles: 5,07:1 para texto de erro sobre painel.
- Atualizada a versão do cache do Service Worker para `ab-lab-v48`, para que aparelhos instalados recebam o CSS corrigido.
- Nenhuma alteração em regras, mecânicas, dados, lógica de ficha, combate ou servidor. Verificação estática; testes visuais reais seguem reservados para a bateria final.


## Auditoria de contraste dos destaques — rodada 22
- Revisados os estados ativos de navegação e seleção que exibem texto na cor `--acento` sobre a superfície `--painel-2`, considerando a cascata efetiva das folhas temáticas.
- Foi identificada uma única exceção: a paleta Dossiê (base comum do Painel do Mestre e da Ficha) apresentava contraste de 4,35:1 para o texto de destaque, abaixo da referência de 4,5:1.
- Ajustado o token textual `--acento` do Dossiê de `#e0584a` para `#e86a5b`, tanto na folha-base do tema quanto no seletor contextual de Dossiê. O contraste mínimo passou a 5,11:1 sobre `--painel-2` e 5,59:1 sobre `--painel`; a cor de fundo dos botões (`--acento-fundo`) não foi alterada.
- As demais paletas permaneceram acima de 4,5:1 nesta verificação. O ajuste não muda estados, eventos ou regras: apenas melhora a legibilidade do destaque textual.
- Cache do Service Worker atualizado para `ab-lab-v49`.
- Verificação estática de tokens e cascata; inspeção visual em navegador e dispositivos permanece reservada à bateria final. Nenhuma lógica, dado, mecânica, ficha, combate ou arquivo do servidor foi modificado.


## Contraste do indicador de conexão Offline — rodada 23
- Revisada a cascata do selo `#pilula-offline.ativa` no Laboratório. A regra-base altera o fundo do selo para `--aviso`, mas preservava a cor de texto herdada de `--acento-escuro`, destinada aos botões primários.
- A combinação apresentava contraste abaixo de 4,5:1 em 16 das 17 paletas avaliadas; o menor valor era 1,57:1 na paleta Grace. A paleta Umbrella era a única que já atendia ao critério.
- Adicionado um override visual para que o texto do selo Offline ativo use `--fundo` como cor de primeiro plano. O contraste resultante varia de 5,18:1 (Umbrella) a 10,68:1 (Grace), permanecendo acima de 4,5:1 em todas as paletas.
- O fundo amarelo de alerta, a lógica de conectividade e os estados do aplicativo não foram alterados.
- Cache do Service Worker atualizado para `ab-lab-v50`.
- Auditoria estática de tokens e cascata; a leitura visual em navegadores/dispositivos segue para a bateria final. Nenhuma regra, dado, ficha, combate ou arquivo do servidor foi modificado.



## Auditoria de foco, seleção e estados visuais — rodada 24
- Revisados os estilos de foco de teclado, seleção ativa, opções selecionadas, blocos de inventário, botões ativos e estados desabilitados nas folhas temáticas.
- Os contornos de foco e seleção usam o acento da paleta ativa; no modo `forced-colors: active`, foco e seleção passam a usar `Highlight`, enquanto os controles desabilitados usam `GrayText` com opacidade integral.
- Recalculado o contraste do acento textual sobre as superfícies principais e secundárias das paletas temáticas. Os pares avaliados ficaram acima de 4,5:1; o menor valor observado foi 4,75:1 na superfície secundária da paleta Jill. Dossiê permanece em 5,11:1 nessa superfície, e Umbrella em 5,20:1.
- Revisados também os estados de excesso de capacidade do inventário, etiquetas, condições, graus de perícia e indicador Offline. Os seletores usam tokens contextuais ou regras específicas já auditadas nas rodadas anteriores; não foi encontrada nova inconsistência que justificasse alteração de CSS.
- Nenhuma alteração de código foi necessária nesta rodada. Apenas este relatório foi atualizado; a versão do cache do Service Worker permanece `ab-lab-v50`.
- A auditoria é estática e não substitui testes com teclado, leitor de tela, mouse/toque ou Windows High Contrast em navegador. Esses testes continuam reservados à bateria final.
- Nenhuma regra, dado, mecânica, ficha, combate ou arquivo do servidor foi modificado.


## Contraste dos botões de ação perigosa — rodada 25
- Revisado o estilo dos cartões, indicadores, resumos de personagem, seções expansíveis, combate, condições e controles de perseguição do Painel do Mestre.
- Identificada uma inconsistência nos botões `.botao.perigo`: a regra-base usa `--erro` como cor do texto sobre `--painel-2`. Embora algumas paletas já passassem, o contraste ficava abaixo de 4,5:1 em várias delas (mínimo de 4,07:1 na paleta Grace).
- Adicionado override visual em `tema-identidades.css` para usar `--perigo` no texto desses botões. O token já é usado para textos de perigo sobre fundos escuros e foi verificado especificamente sobre `--painel-2`: todas as 16 paletas com valores hexadecimais explícitos ficaram acima de 4,5:1, com mínimo de 4,72:1 (Jill) e máximo de 6,22:1 (Claire). O modo AMOLED usa a sobreposição global de tokens e mantém contraste alto.
- Nenhum texto, ação, evento ou regra do botão foi alterado; somente a cor do texto foi ajustada.
- Cache do Service Worker atualizado de `ab-lab-v50` para `ab-lab-v51` para distribuir a folha temática atualizada.
- Revisão estática; testes visuais de interação em navegador e dispositivos continuam reservados à bateria final.
- Nenhuma regra de jogo, dado, ficha, combate, lógica ou arquivo do servidor foi modificado.


## Auditoria de mensagens, estados de reanimação e etiquetas — rodada 26
- Revisados os componentes visuais de alerta/erro/informação (`.mensagem.erro`, `.mensagem.aviso`, `.mensagem.info`), os marcadores de Morte (`.chip-morte`), a seção e os resultados de Reanimação (`.secao-reanimacao`, `.rea-slot.sucesso`, `.rea-slot.falha`), além dos estados de criaturas (`.cr-vulneravel`, `.cr-derrotada`).
- Nas 17 paletas temáticas, recalculado o contraste dos tokens de texto de erro, aviso, informação e sucesso sobre as superfícies correspondentes. Todos os pares avaliados ficaram acima de 4,5:1; o menor foi 4,62:1 para o texto suave da paleta Umbrella sobre a superfície secundária. O menor par de texto de erro sobre painel foi 5,07:1 (Grace).
- Os componentes de reanimação e as etiquetas de criatura usam bordas ou combinações de fundo/texto já cobertas pelos tokens auditados; não foi encontrado defeito comprovável que justificasse uma sobrescrita adicional. Os marcadores de Morte também usam o token de erro sobre a superfície do cartão.
- Inspecionada a régua de perseguição no código do Painel do Mestre: ela recebe cor de fundo e texto inline calculados pela lógica de intensidade. A transição entre texto escuro e branco depende de um limiar já definido no JavaScript; qualquer correção exigiria alterar lógica fora do escopo visual autorizado. O ponto fica registrado para revisão de integração/teste, sem alteração nesta branch.
- Os controles desabilitados foram rechecados em conjunto com o tratamento de foco/seleção da rodada 24. Não foi adicionada regra genérica que pudesse sobrescrever o comportamento nativo ou alterar estados funcionais.
- Nenhuma alteração de CSS, JavaScript ou Service Worker foi necessária nesta rodada. Apenas este relatório foi atualizado; o cache permanece `ab-lab-v51`.
- Auditoria estática de código e contraste; inspeção real de cores, teclado, leitor de tela, toque e navegadores permanece reservada à bateria final.
- Nenhuma regra de jogo, dado, ficha, combate, lógica ou arquivo do servidor foi modificado.


## Auditoria de cobertura do seletor e identidade do Laboratório — rodada 27
- Reinspecionada a definição de opções em `temas.js`: Laboratório oferece RPD e Umbrella; Painel do Mestre oferece Arquivo do Mestre e as paletas RE0–RE9/Requiem; Ficha do Jogador oferece Arquivo do Jogador e as paletas Jill, Leon, Claire, Chris e Grace Ashcroft. Preto AMOLED permanece como opção universal.
- Confirmada a separação de preferências locais por área (`ab-tema-lab`, `ab-tema-mestre`, `ab-tema-jogador`) e a preferência global AMOLED. A troca de tema atualiza os tokens e a cor da barra do navegador; as preferências de cada área são preservadas ao alternar entre contextos, exceto quando AMOLED está explicitamente ativo como sobreposição global.
- Confirmado o roteamento do seletor para login, Laboratório, criação de Mesa, Painel do Mestre e Ficha do Jogador. A detecção do contexto da Mesa considera o papel e a estrutura raiz do painel, evitando depender exclusivamente de um descendente.
- Confirmadas as duas marcas vetoriais locais simplificadas (RPD e Umbrella), sem dependência de rede. O carimbo de dossiê permanece oculto no Laboratório.
- A auditoria foi estática: não foi possível validar nesta rodada a persistência real no navegador, a atualização visual em cada tela nem a experiência tátil em dispositivos. Esses itens seguem para a bateria final.
- Nenhuma correção foi necessária. Apenas este relatório foi atualizado; CSS, JavaScript funcional, dados, mecânicas e Service Worker permaneceram inalterados (cache `ab-lab-v51`).


## Identidade visual inicial do Painel do Mestre — rodada 67
- Portada para a branch de trabalho a arquitetura de temas já desenvolvida em `visual/temas`, sem copiar alterações de layout/markup da Ficha do Jogador.
- Integradas as paletas do Mestre: Arquivo do Mestre (padrão claro), Resident Evil 0, 1, 2/3 Remake, 4 Remake, 5, 6, 7, 8/Village e 9/Requiem; Preto AMOLED permanece universal.
- Criada folha isolada `tema-mestre.css` para a identidade do Painel e o posicionamento do seletor Aparência no cabeçalho da página ativa.
- O seletor acompanha a navegação entre páginas. Preferências continuam locais por área/aparelho.
- Adicionados recursos locais RPD/Umbrella e atualizados índice/cache do Service Worker para `ab-lab-v39`.
- Auditoria estática dos tokens principais: menor contraste verificado 4,98:1 (Resident Evil 5), acima do alvo AA de 4,5:1.
- Não foram alteradas regras, dados, servidor, permissões, formulários ou cálculos. Renderização, navegação visual, instalação PWA e modo offline ainda não foram testados em navegador/dispositivo.


## Auditoria estática da identidade do Mestre — rodada 68
- Conferidos os 11 destinos da navegação e os 11 símbolos móveis correspondentes; todos os seletores CSS existem.
- O seletor Aparência agora acompanha o cabeçalho da página ativa ao navegar entre páginas; corrigido o posicionamento que ainda procurava o botão de encerramento no modelo antigo.
- Sintaxe JS válida em `temas.js` e `painel-layout.js`; CSS de identidade com chaves balanceadas; `manifest.webmanifest` válido.
- Os 29 recursos do pré-cache do Service Worker existem no repositório; cache `ab-lab-v39`.
- Branch `jill/painel-mestre-layout`: 5 commits à frente e 0 atrás de `main`. Nenhuma alteração em `main`.
- Comparação desta rodada: as alterações de identidade não modificaram os módulos funcionais do Painel, as Fichas, as regras, os dados ou o servidor.
- A integração futura com `visual/temas` tem instrução explícita para resolver os arquivos compartilhados por diff, preservando tanto as alterações da Ficha quanto as do Painel.
- Esta é auditoria estática. Renderização visual, interação real, foco/toque, instalação PWA e funcionamento offline permanecem pendentes da validação final no navegador/dispositivos.


## Refinamento do resumo operacional e das ameaças — rodada 69
- O resumo de Personagens do Painel do Mestre agora apresenta ícones junto aos valores de PV, SA, BI, Defesa, Iniciativa e perícias passivas, com hierarquia compacta e números tabulares.
- Condições ativas no resumo passam a ser etiquetas com símbolo e nome, preservando o modo somente leitura.
- A classificação visual das Criaturas lê o valor estruturado do campo Ameaça e reconhece apenas as categorias oficiais: Comum, Perigosa, Elite, Chefe e Perseguidor. A distinção visual é aplicada por categoria, sem inferir pela Função ou pelo nome.
- A auditoria não alterou dados, regras, cálculos, permissões ou conteúdo da projeção autorizada do Mestre.
- Cache do Service Worker atualizado para `ab-lab-v40`.
- Validação de execução em navegador/dispositivo continua reservada à bateria final; esta rodada será submetida a verificações estáticas de sintaxe, seletores, integridade de arquivos e contraste.


## Correção da sobreposição Preto AMOLED — rodada 70
- A auditoria de cascata identificou que a regra AMOLED original tinha menor especificidade que as paletas por área; o seletor aparecia, mas parte das cores da paleta ativa prevalecia.
- Corrigida a cascata com uma regra universal ao final de `tema-identidades.css`, com especificidade equivalente/suficiente para substituir os tokens de Laboratório, Mestre e Jogador; o fundo do corpo também passa a preto absoluto, sem textura.
- Cache do Service Worker atualizado para `ab-lab-v41`.


## Preparação da bateria automatizada da branch — rodada 71
- A branch `jill/painel-mestre-layout` foi adicionada ao gatilho de push do workflow `Testes`, que executa `npm test` com Node.js 22. Isso permite validar esta branch sem abrir PR ou tocar na `main`.
- Auditoria estática: sintaxe válida nos 20 scripts carregados por `index.html) e nos 17 scripts de teste; manifesto e bestiário JSON válidos; 29 recursos do pré-cache presentes; 24 criaturas e apenas as cinco categorias oficiais de Periculosidade.
- Todas as dez paletas do Mestre foram conferidas: contraste mínimo de texto principal 14,17:1, secundário 5,85:1 e texto de botão primário 4,98:1. A regra AMOLED universal foi verificada no fim da cascata.
- A execução de `npm test` será conferida no resultado do workflow disparado por este commit. A validação visual em navegador, desktop, smartphone, instalação PWA e Offline/Local continua sendo uma etapa distinta.


## Ajuste fino da categoria oficial no bestiário — rodada 72
- O campo Ameaça apresenta a categoria junto à pontuação (por exemplo, `Comum (1)` e `Perigosa (2)`). O classificador agora reconhece o prefixo exato da categoria oficial e tolera o sufixo de pontos, sem usar a Função ou o nome da Criatura.
- Cache do Service Worker atualizado para `ab-lab-v42`.


## Resultado da bateria automatizada — rodada 73
- O workflow `Testes` executou `npm test` na branch `jill/painel-mestre-layout` com Node.js 22 e concluiu com sucesso após o ajuste final de classificação das categorias.
- A execução anterior, imediatamente após habilitar o gatilho da branch, também concluiu com sucesso.
- A branch está isolada, sem commits atrás de `main`; nenhuma alteração foi feita em `main` ou em `visual/temas`.
- A implementação e a bateria automatizada estão concluídas. A avaliação visual manual em navegador desktop/smartphone, instalação PWA, navegação real e modo Offline/Local permanece como validação de aceitação do responsável pelo projeto.


## Consolidação das branches e correções solicitadas
- Integradas as mudanças da Ficha do Jogador de `visual/temas` à branch unificada `jill/painel-mestre-layout`.
- Corrigido o observador de mutações do seletor de aparência: agora ignora alterações provocadas pelos próprios elementos visuais e só reage às mudanças de tela relevantes.
- Removidas as marcas RPD/Umbrella aproximadas, seus SVGs e referências no CSS/Service Worker. O ícone próprio do aplicativo permanece inalterado.
- Removida a marca d'água Umbrella do tema editorial do Mestre, pois dependia do SVG não fidedigno.
- Cache atualizado para `ab-lab-v43`. Testes estáticos e CI serão registrados após a consolidação; teste visual no Edge continua pendente.


## Correção da inicialização do Painel do Mestre (dezembro/2026)
- Corrigida a busca do selo de pedidos: o código consultava `summary .secao-selo`, mas o selo é criado diretamente no cabeçalho `.painel-pagina-cabecalho`. A referência nula lançava exceção antes de montar a navegação inferior e deixava todas as páginas ocultas.
- A atualização do selo agora é protegida por verificação de existência.
- A organização das páginas é chamada explicitamente após a renderização da Mesa do Mestre, sem depender exclusivamente do MutationObserver.
- Adicionado teste de regressão ao `npm test` para impedir o retorno do seletor incorreto e garantir a chamada explícita da organização.
- A correção é de apresentação/navegação; não altera regras, dados, permissões nem APIs.
- Teste visual no Edge e em dispositivos continua pendente após a execução da CI.


## Auditoria de navegação e refinamento do Combate — dezembro/2026
- Relato de aceitação manual: a navegação principal funcionou, mas adicionar Criatura no Combate e salvar Item em Conteúdo retornou a tela para Convite; F5 também não preservou Combate e Conteúdo. Baú e demais destinos se comportaram corretamente.
- Reforçada a persistência da página ativa em `#conteudo-mesa.dataset.painelAtivo`, além da chave local por Mesa. A montagem da barra prioriza o estado no próprio elemento raiz durante redesenhos e usa o armazenamento local como persistência entre recargas.
- Auditado o roteamento dos 11 destinos, com cobertura automatizada para os cartões dinâmicos de Baú, Perseguidor, Combate, Conteúdo, Backup e Limpeza e para os destinos Convite, Mesa, Fichas, Nível e Itens.
- Resumos operacionais e condições no Painel do Mestre passam a usar somente rótulos textuais, sem pictogramas misturados. Personagens adicionados ao Combate recebem cartões e etiquetas no mesmo padrão visual das Criaturas, limitados aos dados operacionais já autorizados.
- Corrigida a barra inferior da Ficha: os símbolos são renderizados uma única vez por CSS; o HTML conserva somente os rótulos acessíveis. Atributos usa o símbolo ◈.
- No celular, o cabeçalho da Mesa passa a ordenar Instalar App/Voltar, Aparência em largura total e, abaixo, nome e identificação da Mesa.
- Cache do Service Worker atualizado para `ab-lab-v45`. Testes automatizados e estáticos serão executados nesta rodada. A validação real de todos os 11 destinos, F5, desktop, smartphone e PWA permanece necessária no Edge/celular.
- Nenhuma regra de RPG, cálculo, API, permissão, dado de Ficha ou conteúdo do servidor foi alterado.
