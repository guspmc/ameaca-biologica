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


## Padronização dos nomes dos temas de personagens — rodada 28
- Atualizados os rótulos do seletor da Ficha do Jogador para usar nomes completos: Jill Valentine, Leon S. Kennedy, Claire Redfield, Chris Redfield e Grace Ashcroft.
- Os identificadores internos dos temas (`jill`, `leon`, `claire`, `chris`, `grace`) e suas paletas CSS foram preservados; a alteração afeta somente os nomes apresentados no seletor.
- Nenhuma regra de jogo, dado, ficha, combate, lógica de persistência ou arquivo do servidor foi modificado.
- Alteração estática; conferência visual em navegador e dispositivos permanece reservada à bateria final.


## Integração do seletor com o layout do Painel do Mestre — rodada 29
- Comparado o código de temas com a implementação atual de `painel-mestre.js` e `painel-layout.js` na `main`.
- Identificado que `#barra-personagens-mestre` é inserida como irmã de `#conteudo-mesa`, antes do contêiner, e não como descendente dele.
- Corrigido o destino do seletor: quando a barra de personagens do Mestre existir, o seletor é inserido nela. Assim, permanece fora da raiz cujos filhos são reorganizados por `organizarPainelMestre()`.
- A correção evita que o seletor seja interpretado como cartão desconhecido pelo organizador e evita ciclos de reorganização causados por um filho persistente fora da lista de seções.
- A Ficha do Jogador continua recebendo o seletor no cabeçalho do editor; o Laboratório mantém seus destinos próprios.
- Alteração restrita a `app/js/temas.js` e este relatório. Nenhuma mecânica, dado, regra, ficha, combate ou arquivo do servidor foi modificado.
- Validação estática por leitura dos pontos de inserção e organização na `main`; teste de execução em navegador continua reservado à bateria final.


## Auditoria de compatibilidade com a versão v0.19 — rodada 30
- Comparados os arquivos de integração do Painel do Mestre entre `main` e `visual/temas`: `painel-mestre.js`, `painel-layout.js`, `painel-mestre-conteudo.js`, `perseguidor-ui.js`, `app.js` e `estilo.css`. Os conteúdos estão idênticos nas duas branches.
- Conferida a estrutura da barra de personagens: `#barra-personagens-mestre` é criada como irmã de `#conteudo-mesa`, antes dele. O seletor visual é inserido nessa barra, fora da raiz reorganizada pelo layout do Painel.
- Revisada a compatibilidade temática dos componentes recentes: barra de Perseguição e seus controles, barra de contagem, régua de proximidade, cartões de Criaturas e navegação inferior do Mestre. Os elementos que usam cores dinâmicas recebem tokens semânticos; a régua de proximidade mantém o preenchimento e a escolha de cor do texto calculados inline pela lógica original.
- O Service Worker da branch inclui as duas folhas temáticas, o controlador de temas e os SVGs locais, com cache `ab-lab-v51`. A lista não foi alterada nesta rodada.
- Nenhuma incompatibilidade estática foi encontrada. Não foi necessário alterar CSS ou JavaScript; somente este relatório foi atualizado.
- Validação feita por comparação e inspeção estática de código. Não equivale a teste de execução em navegador, instalação PWA, toque, teclado ou modo offline; esses testes permanecem reservados à bateria final.
- Nenhuma regra, dado, mecânica, ficha, combate, lógica do servidor ou arquivo de propriedade da `main` foi modificado.


## Auditoria de cobertura de tokens e paletas — rodada 31
- Extraídos os 19 identificadores de tema definidos no controlador JavaScript e comparados com os seletores `data-tema` da folha de identidades. Todos os 19 possuem regra CSS correspondente; nenhum tema do seletor ficou sem paleta.
- Revisadas as variáveis CSS referenciadas nas folhas base e temáticas. Todos os tokens utilizados possuem definição em alguma das folhas ou fallback explícito no próprio `var()`; não foram encontrados tokens sem resolução.
- Confirmada a presença das opções contextuais: 2 temas do Laboratório, 11 do Painel do Mestre, 6 da Ficha do Jogador e o tema universal AMOLED.
- A checagem é estática e não avalia a aparência final calculada pelo navegador, diferenças de renderização entre sistemas ou legibilidade em cada tela. Esses pontos seguem para a bateria final de testes reais.
- Nenhuma alteração de código foi necessária; apenas este relatório foi atualizado. Nenhuma regra, dado, mecânica, ficha, combate, persistência funcional ou arquivo do servidor foi modificado.


## Compatibilidade com a versão v0.19 — rodada 32
- Comparados os arquivos `painel-mestre.js`, `painel-layout.js`, `perseguidor-ui.js` e `estilo.css` entre `main` e `visual/temas`. Os quatro possuem o mesmo SHA de conteúdo nas duas branches.
- Inspecionada a criação e atualização das barras de Bio-Infecção e Perseguição: ambas aplicam `data-cor` por meio da função original `bcPintar()`; os seletores temáticos sobrescrevem as cores fixas da folha base com os tokens `--barra-verde`, `--barra-amarela`, `--barra-laranja`, `--barra-vermelha` e `--barra-texto`, sem alterar a lógica de percentual ou estado.
- Recalculado o contraste das quatro cores de preenchimento contra o texto das barras nas 17 regras de paleta contextual explícitas. Foram avaliados 64 pares; o menor contraste foi 4,50:1 e nenhum par ficou abaixo de 4,5:1. O tema AMOLED universal também possui tokens próprios.
- Confirmado que o carregamento das folhas CSS e do controlador de temas ocorre no `head`, antes da primeira renderização, e que CSS, JavaScript e SVGs temáticos constam na lista de pré-cache do Service Worker `ab-lab-v51`.
- Nenhuma incompatibilidade estática foi identificada. Não houve alteração de código nesta rodada; apenas este relatório foi atualizado.
- Validação limitada à inspeção estática e comparação de conteúdo. Execução real, navegação responsiva, toque, teclado, instalação PWA e comportamento offline continuam pendentes da bateria final.
- Nenhuma regra, dado, mecânica, ficha, combate, persistência funcional, lógica do servidor ou arquivo da `main` foi modificado.


## Resposta tátil dos botões — rodada 33
- A inspeção da v0.19 identificou que os novos controles `.bc-botao` da barra de Perseguição não recebiam o mesmo tratamento visual dos botões principais. A auditoria também confirmou que os botões principais estavam sem um estado de pressão tátil explícito na folha temática.
- Adicionado relevo discreto em repouso aos botões `.botao` e `.bc-botao`, com sombra baseada nos tokens da paleta; ao pressionar, o botão desloca 2 px e a sombra diminui. Controles desabilitados não recebem relevo.
- O efeito respeita `prefers-reduced-motion` e desativa sombras em `forced-colors`, preservando foco visível e contraste definidos anteriormente.
- A versão do cache do Service Worker foi elevada de `ab-lab-v51` para `ab-lab-v52` para distribuir a folha CSS atualizada.
- Alteração restrita a apresentação. Nenhuma regra, dado, mecânica, ficha, combate, persistência funcional ou lógica do servidor foi modificada.
- Verificação estática feita; teste de toque real, pressão, foco e renderização entre navegadores permanece pendente da bateria final.


## Estados visuais da mini-ficha de Criatura — rodada 34
- Auditoria dos componentes v0.18 identificou duas etiquetas com cores fixas na folha base: `.cr-vulneravel` (fundo marrom e texto branco) e `.cr-derrotada` (cinza e branco).
- As etiquetas agora consomem tokens semânticos da paleta ativa. Vulnerável usa `--perigo` sobre `--perigo-fundo`; Derrotada usa `--texto` sobre `--painel-2`. A borda acompanha os tokens de interface.
- Contraste calculado nas 16 paletas explícitas com tokens de perigo: Vulnerável varia de 4,97:1 a 5,94:1. Derrotada varia de 9,61:1 a 11,59:1. O tema base e o modo AMOLED herdam os tokens semânticos definidos no tema Dossiê/sobreposição AMOLED.
- Nenhum cálculo de PV, limiar de vulnerabilidade, dano ou estado de criatura foi alterado. A mudança é exclusivamente CSS.
- Cache do Service Worker atualizado de `ab-lab-v52` para `ab-lab-v53`.
- Validação estática; inspeção visual e leitura em dispositivos reais seguem pendentes da bateria final.


## Legibilidade dos metadados da mini-ficha — rodada 35
- A inspeção de acessibilidade da mini-ficha encontrou opacidade reduzida em `.cr-chip small`, `.cr-teste small` e `.cr-titulo`. A opacidade aplicada sobre texto já suave poderia reduzir o contraste real.
- Os três elementos agora usam diretamente `--suave` com opacidade integral. Isso mantém a hierarquia visual sem atenuar artificialmente o texto.
- Contraste de `--suave` sobre `--painel-2` calculado em 16 paletas contextuais: mínimo 4,62:1 (Umbrella); as demais ficam acima desse valor. Dossiê e AMOLED usam seus tokens base correspondentes.
- Alteração apenas de CSS; nenhum conteúdo, cálculo ou fluxo de rolagem foi modificado. Cache do Service Worker atualizado para `ab-lab-v54`.
- Verificação estática; leitura visual em navegador e dispositivos reais continua pendente.


## Área segura inferior da navegação — rodada 36
- A auditoria da navegação persistente confirmou que a barra inferior usa posicionamento fixo e que a barra de Perseguição já mede a altura real da navegação por `offsetHeight`, sem depender de uma altura presumida.
- Identificada uma lacuna para dispositivos com área segura inferior (por exemplo, aparelhos com indicador de início): a navegação não reservava espaço para `safe-area-inset-bottom`.
- A barra inferior agora acrescenta a área segura ao preenchimento inferior. O espaço de rolagem do Painel do Mestre com Perseguição também acompanha esse acréscimo, evitando que o fim do conteúdo fique encoberto.
- Como a barra de Perseguição mede a altura efetiva da navegação, sua posição acompanha automaticamente a nova altura; nenhum JavaScript de jogo ou de navegação precisou ser alterado.
- Cache do Service Worker atualizado de `ab-lab-v54` para `ab-lab-v55`.
- Alteração exclusivamente de apresentação e adaptação a dispositivos. Nenhuma regra, dado, mecânica, ficha, combate, persistência funcional ou lógica do servidor foi modificada.
- Validação estática por inspeção das regras CSS e do cálculo de posicionamento existente. A confirmação em iOS/Android, navegadores e orientação de tela permanece pendente da bateria final.


## Largura do Painel do Mestre em telas médias e largas — rodada 37
- A inspeção da estrutura confirmou que `#tela-mesa` contém tanto o Painel do Mestre quanto a experiência do Jogador. A regra de largura larga contemplava o Laboratório e o editor da Ficha, mas não contemplava a tela da Mesa como um todo.
- Em telas a partir de 700 px, a tela da Mesa agora pode ocupar até 760 px; a partir de 980 px, pode ocupar até 1120 px. A largura efetiva continua limitada à viewport disponível.
- A mudança evita que o Painel do Mestre permaneça preso à largura geral de 560 px em monitores e tablets, dando mais espaço aos cartões, à barra de personagens e à navegação textual do desktop.
- Alteração apenas de CSS; não altera a estrutura de dados, a organização das seções, os limites da Mesa ou qualquer regra de jogo.
- Cache do Service Worker atualizado de `ab-lab-v55` para `ab-lab-v56`.
- Validação estática por inspeção dos seletores e breakpoints. A confirmação visual em diferentes larguras e orientações continua reservada à bateria final.


## Formulários do Mestre em celulares estreitos — rodada 38
- A inspeção do Criador de Encontros mostrou que seus campos são organizados em pares dentro de uma grade de duas colunas, sem breakpoint específico para celulares estreitos.
- Em viewports de até 430 px, o formulário agora usa uma única coluna. Os campos agrupados ocupam a largura disponível, reduzindo compressão de rótulos e controles em telas pequenas.
- Em telas maiores, o layout de duas colunas permanece inalterado.
- A regra é restrita à classe visual `.form-encontro-mestre`; não altera conteúdo, validação, cálculos, sorteios, salvamento ou comportamento dos formulários.
- Cache do Service Worker atualizado de `ab-lab-v56` para `ab-lab-v57`.
- Validação estática: seletor restrito ao breakpoint móvel, chaves CSS balanceadas e inspeção da estrutura DOM que monta os campos. Testes de toque e renderização real permanecem para a bateria final.


## Alvos de toque nas ferramentas narrativas — rodada 39
- A revisão das abas de Itens, Documentos e Mapas e das ações dos registros identificou botões pequenos usados em sequência nas listas.
- Em viewports de até 700 px, os botões dessas áreas passam a ter altura mínima de 44 px, favorecendo toque sem alterar a distribuição em telas maiores.
- O ajuste cobre as ações de editar, publicar/retirar publicação, duplicar, excluir e abrir itens narrativos quando renderizadas como botões dessas classes.
- CSS restrito às ferramentas narrativas do Mestre. Nenhum evento, permissão, compartilhamento, upload ou dado foi alterado.
- Cache do Service Worker atualizado de `ab-lab-v57` para `ab-lab-v58`.
- Validação estática: seletores limitados às classes do conteúdo do Mestre e breakpoint móvel; confirmação de uso real permanece na bateria final.


## Auditoria de combate, Criaturas e Perseguidor — rodada 40
- Revistos os módulos `painel-mestre.js`, `criatura-ui.js` e `perseguidor-ui.js`, além das regras visuais correspondentes.
- Barras Bio-Infecção/Perseguição consomem os tokens de paleta por `data-cor`; valores e percentuais continuam sob controle do código original.
- Estados Vulnerável/Derrotada e metadados das mini-fichas de criaturas usam tokens semânticos da paleta.
- A régua de proximidade do Perseguidor usa cor calculada inline pelo módulo original; foi mantida intacta para não interferir na representação de intensidade.
- Em telas móveis, botões de condições, ações de criaturas, controles da régua e botões da barra de Perseguição passam a ter altura mínima de 44 px. A barra de Perseguição calcula sua posição pela altura real, portanto a alteração permanece no CSS e não altera lógica.
- Nenhuma regra, valor, estado, evento ou dado de combate foi alterado.
- Cache do Service Worker atualizado de `ab-lab-v58` para `ab-lab-v59`.
- Validação estática: seletores limitados ao contexto Mestre e breakpoint móvel; teste visual/interativo real permanece para a bateria final.


## Posicionamento do seletor nos cabeçalhos do Laboratório — rodada 41
- Auditoria de integração confirmou que o seletor é inserido no cabeçalho visível do Laboratório e da criação de Mesa.
- Como esses cabeçalhos são flexíveis e horizontais, o seletor poderia disputar espaço com título e botão de retorno em larguras intermediárias.
- CSS agora permite quebra de linha no cabeçalho e posiciona o seletor em uma linha própria, com largura disponível.
- Posições no login, Painel do Mestre e Ficha do Jogador permanecem inalteradas.
- Verificado estaticamente: o seletor do Mestre fica na barra de personagens (fora da raiz reorganizada); o seletor do Jogador fica no editor-topo; a barra inferior do Mestre continua criada fora de #conteudo-mesa.
- `temas.js` continua carregado antes da renderização e observa transições de tela/classe; o Service Worker pré-cacheia CSS, JS e SVGs de tema.
- Nenhuma lógica de tela, navegação, permissão, Mesa ou ficha foi alterada.
- Cache do Service Worker atualizado de `ab-lab-v59` para `ab-lab-v60`.
- Validação estática concluída; teste visual real em larguras móveis/intermediárias e persistência de preferências fica para a bateria final.


## Auditoria de cores residuais do CSS original — rodada 42
- Revisadas as declarações de cor literal em `app/css/estilo.css` para identificar elementos que poderiam escapar das paletas.
- Cores fixas restantes foram classificadas como: identidade estrutural de QR (fundo branco), estilos exclusivos de impressão (papel branco/preto), ou valores-base substituídos pelos tokens temáticos.
- A borda fixa de `.painel-combate` é sobrescrita pelo token `--borda`; estados de criaturas usam `--perigo-fundo`, `--texto` e `--painel-2`; barras de Bio-Infecção/Perseguição usam os tokens da paleta.
- A régua de Perseguição mantém cores dinâmicas calculadas pela implementação original em JavaScript. Não alterada por ser comportamento de estado e estar fora do escopo visual estrito.
- Confirmada correspondência entre as 19 opções contextuais (2 Laboratório, 11 Mestre e 6 Jogador) e os seletores CSS. O Preto AMOLED é universal e sobrepõe a paleta contextual.
- As preferências são independentes por área; o modo AMOLED é global. A mudança de tema atualiza também a cor da barra do navegador.
- CSS de temas com chaves balanceadas; carregamento antecipado no `head`; Service Worker mantém CSS/JS/SVGs na lista de pré-cache (`ab-lab-v60`).
- Nenhuma alteração de código necessária nesta rodada. Nenhuma regra, estado, dado ou lógica de jogo foi modificada.
- Validação permanece estática; renderização real, persistência após reinício, acessibilidade por leitor de tela e comportamento offline serão cobertos na bateria final.


## Auditoria de controles interativos e navegação — rodada 43
- Revisados o controlador `temas.js`, os estilos do seletor visual, foco, botões, atalhos, estados desabilitados, movimento reduzido e alto contraste.
- O seletor de aparência possui rótulo visível associado ao `select` por `for/id`, nome acessível explícito e alvo de toque mínimo de 44 px. O foco visível é aplicado aos controles interativos; o modo `forced-colors` usa cores do sistema e o efeito tátil respeita `prefers-reduced-motion`.
- Confirmado que os atalhos móveis mantêm seus textos originais na árvore DOM enquanto os símbolos são acrescentados por CSS. A leitura efetiva desses nomes e símbolos por leitores de tela ainda depende de teste real.
- Identificada uma diferença estrutural preexistente: a barra inferior do Painel do Mestre é um elemento `nav` com `aria-label`; a barra inferior da Ficha do Jogador é um `div` sem landmark de navegação. O ponto pertence à estrutura da Ficha, em arquivo protegido nesta branch (`app/js/ficha.js`), e fica registrado para integração/revisão posterior, sem alteração nesta etapa visual.
- A inspeção dos controles de personagem do Mestre confirmou que são botões nativos, expõem `aria-expanded` e recebem foco temático. Os atalhos do Painel têm `title` descritivo.
- Nenhuma correção visual adicional foi considerada necessária nesta rodada. Não foram alterados CSS, JavaScript de execução, dados, regras, combate ou servidor; somente este relatório foi atualizado.
- Validação estática por leitura dos arquivos. Teclado, leitor de tela, alto contraste, toque e renderização em dispositivos continuam pendentes da bateria final em navegador.


## Correspondência dos ícones de navegação — rodada 44
- Comparadas as chaves das 11 seções definidas em `SECOES_PAINEL` com os 11 seletores de ícones CSS do Painel do Mestre. Todas as chaves possuem ícone correspondente, sem ícones órfãos.
- Comparadas as quatro seções da Ficha do Jogador com os quatro seletores CSS de ícones. Todas possuem correspondência; os seletores aparecem em duas regras responsivas (móvel e desktop), como esperado.
- Confirmado que os atalhos são criados com os mesmos IDs usados pela folha temática; não há divergência de nomenclatura que deixe botão sem símbolo ou aplique símbolo a botão inexistente.
- Nenhum arquivo de execução foi alterado. A verificação é estática; a legibilidade dos glifos, recorte, alinhamento e leitura por tecnologia assistiva seguem para a bateria final.


## Auditoria de carregamento PWA e integração com CI — rodada 45
- Comparados os nove módulos centrais entre `main` e `visual/temas`: `app.js`, `painel-layout.js`, `painel-mestre.js`, `painel-mestre-conteudo.js`, `perseguidor-ui.js`, `ficha.js`, `estilo.css`, `mesas.js` e `servidor/server.js`. Os hashes são idênticos nas duas branches.
- Conferidos todos os caminhos `src` e `href` locais de `app/index.html` contra a árvore completa do repositório: nenhum recurso referenciado está ausente.
- Conferida a lista do Service Worker `ab-lab-v60` contra a árvore do repositório: todos os recursos listados existem. As cinco adições temáticas (`tema-dossie.css`, `tema-identidades.css`, `temas.js`, `rpd.svg`, `umbrella.svg`) estão incluídas no pré-cache. O HTML também carrega as duas folhas temáticas e o controlador antes dos scripts da aplicação.
- Limitação de CI: `.github/workflows/testes.yml` executa em push somente para `main` e `jill/painel-do-mestre`, e em pull request direcionado a `main`. A branch `visual/temas` não está nos gatilhos. Não alteramos o workflow porque ele está fora do escopo visual autorizado; portanto, não há resultado de CI que valide esta branch.
- `npm test` contém a suíte automatizada do servidor, Mesas, regras, fichas e Painel do Mestre, mas não valida renderização visual, responsividade, leitores de tela ou instalação/offline em navegadores reais.
- Nenhum código de execução foi alterado nesta rodada. A checagem foi estática por árvore do Git, HTML, Service Worker e configuração de CI. A bateria em navegador e dispositivos permanece pendente.


## Correção de cascata CSS na mini-ficha de Criatura — rodada 46
- A auditoria de cascata identificou dois seletores com a mesma especificidade repetidos em `tema-dossie.css` e `tema-identidades.css`. Como `tema-identidades.css` é carregado depois, suas declarações antigas sobrescreviam as cores semânticas corrigidas na folha Dossiê.
- Removidas as duas declarações duplicadas de `.cr-vulneravel` e `.cr-derrotada` em `tema-identidades.css`. A folha Dossiê agora controla esses estados com `--perigo`/`--perigo-fundo` para vulnerável e `--texto`/`--painel-2` para derrotada.
- A mudança é exclusivamente CSS e restaura a correção de contraste já prevista, sem tocar em lógica, dados ou componentes.
- Revisão estática da cascata; a aparência final ainda depende da bateria em navegador.

- Após a correção CSS da rodada 46, o cache do Service Worker foi incrementado de `ab-lab-v60` para `ab-lab-v61`, garantindo nova instalação do conjunto estático atualizado.


## Revisão cruzada final de temas e tokens — rodada 47
- Repetida a comparação de seletores CSS entre `tema-identidades.css` e `tema-dossie.css` após a correção da rodada 46: não restaram seletores duplicados entre as duas folhas.
- Recontadas as opções no controlador e os seletores de paleta: 19 IDs contextuais no JavaScript e 19 correspondências na folha de identidades, sem tema ausente.
- Revisadas as referências de variáveis CSS da folha Dossiê. A única referência sem declaração local é `--seta`, que possui fallback explícito de 16 px na própria declaração; portanto, não é token ausente.
- Confirmado Service Worker em `ab-lab-v61`.
- Auditoria estática concluída para esta rodada; não substitui teste de renderização ou interação em navegador/dispositivos.


## Auditoria de independência de rede dos recursos visuais — rodada 48
- Inspecionados os dois CSS temáticos, controlador JavaScript, marcas SVG, HTML, Service Worker e manifesto.
- Não foram encontrados imports de fontes externas, URLs externas de imagens/recursos, CDNs ou dependências de rede nos recursos visuais desta branch. Os únicos endereços nos SVGs são os namespaces XML padrão.
- As fontes continuam sendo as fontes locais do sistema, conforme decisão anterior. As marcas RPD e Umbrella são SVGs locais e constam no pré-cache do Service Worker.
- A identidade visual desta branch não adiciona dependência externa para funcionar. O funcionamento offline completo do aplicativo e a atualização real do cache ainda exigem validação em navegador/dispositivo.


## Auditoria de alternância de áreas e persistência visual — rodada 49
- Verificada a ordem de carregamento: `temas.js` entra no `head`, antes dos scripts da aplicação, aplicando a paleta antes do primeiro desenho.
- Confirmada a detecção das quatro telas do Laboratório e da Mesa, com papel Mestre obtido de `estado.mesaAtual.papel` e fallback para as classes/elementos do conteúdo.
- Confirmada a inserção contextual do seletor: login/marca, cabeçalho do Laboratório, cabeçalho de criação de Mesa, barra de personagens do Mestre e topo da Ficha do Jogador.
- Confirmado o ciclo de vida da barra do Mestre: é criada durante a visão Mestre e removida quando o papel/tela deixa de ser Mestre. O observador de mutações do aplicativo reposiciona o seletor após mudanças de tela e de estrutura.
- Confirmadas quatro chaves locais distintas (`ab-tema-lab`, `ab-tema-mestre`, `ab-tema-jogador`, `ab-tema-global`). O modo AMOLED é global e não apaga as preferências contextuais; ao escolher uma paleta contextual, o modo global é desativado e a preferência da área é gravada.
- A marca do login deriva da preferência do Laboratório (RPD/Umbrella), sem interferir nas marcas ou temas dentro da Mesa.
- A revisão estática não encontrou falha de roteamento ou persistência que justificasse alteração de código nesta rodada. Persistência real entre sessões, alternância Mestre/Jogador em execução e posicionamento responsivo do seletor ainda dependem da bateria em navegador.


## Auditoria cruzada de tokens e componentes da Mesa — rodada 50
- Cruzadas as referências `var(--...)` nas folhas de estilo com as declarações semânticas das folhas temáticas.
- Nenhum token sem fallback foi encontrado. As duas referências sem declaração temática local (`--seta` e `--altura-barra-sup`) têm fallbacks explícitos nos próprios usos, preservando o comportamento quando não há valor definido.
- Revisados os componentes efetivamente construídos pelo Painel do Mestre e pela Ficha do Jogador: barras persistentes, atalhos, chips de personagens, indicadores, atributos, perícias, condições, inventário/equipamentos, cartões, controles e estados de combate. Os componentes utilizam classes e variáveis semânticas da folha-base; as paletas atuam por tokens e seletores de identidade, sem exigir alterações nos módulos de regras.
- A checagem não identificou incompatibilidade estática que justificasse mudança de CSS ou JavaScript nesta rodada. Não foram alterados arquivos de execução.
- Limitação: análise de classes e tokens não substitui inspeção visual de estados reais, foco/teclado, toque, tamanhos de tela e contraste medido após composição do navegador. Esses pontos permanecem na bateria final.


## Preparação da bateria final e conferência de CI — rodada 51
- Reconsultado o estado de `main` e `visual/temas`: `main` permanece em `ab5d8ef`; a branch visual permanece isolada e contém apenas os arquivos visuais/documentais previstos.
- A comparação continua apontando uma divergência de um commit documental em `main` e 99 commits de trabalho na branch visual. Não foi feito merge, rebase, cherry-pick nem atualização de `main`.
- Conferido o workflow `Testes`: a execução mais recente é o run #300, no commit `ab5d8ef` de `main`, disparado por push e concluído com sucesso. O job `testes` e todas as etapas reportaram sucesso.
- Esse resultado comprova a suíte automatizada no commit de `main`, não na branch `visual/temas`; o workflow não inclui a branch visual nos gatilhos. Não se atribui, portanto, status de CI aprovado à branch.
- Preparação da bateria manual registrada: (1) alternar temas nas três áreas e reiniciar; (2) verificar RPD/Umbrella no login e Laboratório; (3) abrir Mesa como Mestre e Jogador; (4) validar barras persistentes, atalhos e seletores em larguras móveis/tablet/desktop; (5) testar teclado, foco, redução de movimento e modo de alto contraste; (6) instalar/atualizar PWA e confirmar atualização dos recursos temáticos; (7) repetir sem rede e verificar cache/retorno à conexão.
- Nenhum navegador, dispositivo ou instalação PWA foi executado nesta sessão; esses testes seguem pendentes. Nenhum arquivo de execução foi modificado nesta rodada.


## Ajustes de identidade e posicionamento solicitados — rodada 52
- O tema Arquivo do Mestre foi redesenhado a partir da linguagem editorial do PDF anexado: papel marfim, superfícies claras, moldura/filetes discretos, vermelho institucional, texto preto e marca d'água Umbrella de baixa opacidade. Não foi reutilizada a arte da capa.
- No Laboratório, o seletor de aparência agora recebe o emblema RPD ou Umbrella conforme a paleta escolhida. O emblema fica oculto no modo Preto AMOLED; o símbolo do login segue a mesma regra.
- A opção Resident Evil 3 Remake foi removida; a opção compartilhada passa a se chamar Resident Evil 2/3 Remake.
- O seletor do Painel do Mestre foi retirado da barra persistente de personagens e reposicionado antes do botão Encerrar Mesa.
- Na Ficha, a faixa de aparência passa a ocupar toda a largura horizontal disponível do cabeçalho.
- Cache do Service Worker atualizado de ab-lab-v61 para ab-lab-v62.
- Nenhuma regra de jogo, dado de Ficha, condição, combate ou lógica do servidor foi modificada. Ícones adicionais de status/condições/criaturas ainda aguardam aprovação da proposta antes de qualquer alteração estrutural.
- Validação estática das alterações; renderização, encaixe em dispositivos e posicionamento após reorganização dinâmica do Painel ainda precisam ser conferidos na bateria visual.


## Ícones de status, testes e condições — rodada 53
- Barra persistente da Ficha: PV (coração), SA (raio) e BI (DNA) usam símbolo visual; controles e valores numéricos permanecem. Os rótulos textuais continuam no DOM.
- Resumo do Painel do Mestre: PV, SA, BI, Defesa, Iniciativa, Percepção, Fortitude, Reflexos e Vontade usam ícones acompanhados dos números.
- Mini-ficha de Criatura: Iniciativa, Fortitude, Reflexos, Vontade e Percepção recebem ícones; os demais atributos permanecem textuais.
- Condições ativas da Ficha: faixa compacta sob os indicadores, derivada da lista já exibida; não altera estado nem persistência.
- Periculosidade conforme Arquivo do Mestre, p. 21: Comum (1), Perigosa (2), Elite (4), Chefe (8) e Perseguidor (Especial, fora do orçamento comum). Símbolos: ●, ⚠, ☠, ♛ e ☣.
- Atributos e perícias da Ficha permanecem inalterados fora da barra superior. Alteração restrita à apresentação, CSS temático, cache e relatório.
- Cache atualizado para ab-lab-v63. Validação estática; alinhamento, condições e legibilidade precisam de conferência em navegador.


## Reformulação visual estrutural da Ficha do Jogador — rodada 54
- Iniciada a aproximação da Ficha ao protótipo móvel congelado, tratado exclusivamente como referência de hierarquia, composição, espaçamento e experiência de uso. Não foram adicionados moldura de telefone, notch ou simulação de dispositivo.
- Escopo desta fase: somente Ficha do Jogador. O Painel do Mestre permanece fora de escopo até o envio de seu protótipo específico.
- Combate: CSS para priorização visual do bloco de ataques à distância, cartões de ataque, estatísticas, modos/ações, resultados, munição, manobras e condições. A estrutura e a ordem dos elementos funcionais não foram reescritas.
- Resumo e Reanimação: cartões para PV/PV Temporário/SA/BI/Defesa/Iniciativa/Deslocamento e tratamento visual dos estados de tentativa, sucesso, falha e ações já existentes.
- Identificação, Atributos/Perícias e Inventário: refinamento de campos, linhas de atributos, opções de grau, habilidades, equipamento inicial e anotações. Nenhum campo, ID, nome, dado, permissão ou evento foi removido ou renomeado.
- Arquivos de execução alterados nesta rodada: somente `app/css/tema-dossie.css`. Nenhuma alteração em JavaScript, regras, dados, servidor, combate ou persistência.
- Verificação estática: CSS recuperado do GitHub e contagem de chaves balanceada (345/345). A branch visual permanece divergente de `main` (108 commits à frente, 1 atrás na conferência desta rodada); nenhuma sincronização, merge, rebase ou cherry-pick foi realizada.
- Limitação: não houve renderização em navegador, teste de interação, inspeção em smartphone, tablet/desktop ou validação PWA/offline. A bateria visual e funcional permanece pendente e deverá ocorrer antes da integração final.


## Auditoria de seletores e responsividade da Ficha — rodada 55
- Conferidos os seletores da reformulação estrutural diretamente contra o DOM criado por `ficha.js`, `arsenal-ui.js` e `reanimacao-ui.js`.
- Confirmados no código os componentes de Identificação (`.campos-identificacao`), Atributos (`.atributo-linha`, `.stepper`), Perícias (`.pericia-linha`, `.grau-opcoes`), Habilidades (`.hab-label`, `.grupo-habilidades`), Inventário (`.equipamento-inicial`, `#fi-anotacoes`), ataques, manobras, condições e Reanimação. Os seletores correspondem a elementos reais.
- Encontrada uma regra desktop redundante na Identificação: criava duas colunas, mas forçava todos os filhos a ocupar a largura inteira. Removida a falsa grade de duas colunas; rótulos e controles permanecem empilhados e associados, inclusive quando campos condicionais aparecem. A seção de Perícias mantém o arranjo em três colunas em telas largas.
- Conferido o destaque `.botao.primario` em `.acoes-ataque`: corresponde ao primeiro modo de ataque gerado pelo módulo, não a um botão de alternância de modo. Mantido.
- Nenhum JavaScript, regra, dado, ID, evento, permissão ou fluxo foi alterado. Alteração restrita a CSS, relatório e versão do cache.
- Cache do Service Worker incrementado para `ab-lab-v64`.
- Validação estática por inspeção do DOM gerado e CSS. Não houve renderização em navegador nem teste em dispositivos; a bateria final continua pendente.


## Revisão integrada da Ficha do Jogador — rodada 56
- Revisadas as quatro seções e os elementos transversais diretamente no DOM gerado por `ficha.js`, `arsenal-ui.js` e `reanimacao-ui.js`.
- Confirmada a composição desktop em duas colunas: Identificação + Receitas + Atributos/Perícias à esquerda; Combate + Rolagem Avulsa (quando ativa) + Inventário à direita. Em larguras menores, a estrutura volta a uma coluna; a navegação inferior é mantida para o fluxo móvel.
- Conferidos o resumo superior, os indicadores persistentes PV/SA/BI, a barra inferior, o seletor de tema, o resumo da Ficha, a seção condicional de Reanimação e os estados de campos bloqueados.
- Confirmada a correspondência dos cartões de ataque, botões de modo, recarga, escolha de munição, manobras e condições. O estilo do botão primário acompanha o primeiro modo de ataque gerado; o botão de recarga usa a classe própria `.recarregar`.
- Confirmada a composição do resumo (PV, PV Temporário, SA, BI, Defesa, Iniciativa, Deslocamento e Perícias Treinadas) e a renderização de Reanimação nos modos Manual e Automático.
- Não foram identificadas novas correções CSS seguras que justificassem alterar o layout sem inspeção visual em navegador. Portanto, esta rodada registra auditoria e não introduz mudanças especulativas.
- Escopo preservado: Ficha do Jogador apenas. Nenhum código de regra, cálculo, persistência, permissão, fluxo de Mesa ou Painel do Mestre foi alterado.
- Pendências para a etapa final: inspeção visual real em navegador desktop e smartphone; teste de larguras estreitas e largas; interação dos controles e validação PWA/offline. Essas verificações não foram executadas nesta rodada.

## Guia de integração para Claude — estado da Ficha do Jogador

### Estado do trabalho
- Branch de trabalho: `visual/temas`.
- Estado de referência: HEAD da branch `visual/temas` no momento da consulta.
- Base `main` consultada em 2026-12-09: `ab5d8ef045821d94520697362ee65e51d3afc517`.
- A comparação atual indica 118 commits à frente e 1 atrás, com histórico divergente. Não interpretar a diferença como autorização para sincronizar.
- Por decisão do responsável pelo projeto, `main` está pausada até a conclusão da Ficha do Jogador. Manter o trabalho isolado nesta branch.
- Não executar merge, rebase, cherry-pick, sincronização, PR ou atualização de `main` sem autorização expressa.

### Escopo entregue nesta branch
- `app/css/tema-dossie.css`: tokens semânticos, estilo-base, componentes, estados, responsividade e refinamentos visuais da Ficha.
- `app/css/tema-identidades.css`: paletas temáticas e sobreposição Preto AMOLED.
- `app/js/temas.js`: seleção e persistência local de temas por contexto, exclusivamente apresentação.
- `app/icons/rpd.svg` e `app/icons/umbrella.svg`: emblemas locais.
- `app/index.html`: inclusão dos recursos visuais.
- `app/sw.js`: cache dos recursos visuais; versão atual `ab-lab-v71`.
- `RELATORIO-VISUAL.md`: decisões, auditorias estáticas, limites e pendências.

### Limites obrigatórios durante a integração
- A entrega desta branch não deve substituir arquivos inteiros da `main` às cegas. Resolver conflitos por trecho, preservando alterações funcionais que eventualmente existam na base de integração.
- Revisar com atenção especial `app/index.html` (ordem de carregamento), `app/sw.js` (lista e versão de cache) e os seletores CSS que dependem de classes/estrutura do DOM.
- Não copiar nem reescrever módulos de regras, ficha, combate, persistência, permissões ou servidor para integrar o visual.
- A reformulação estrutural desta fase é somente da Ficha do Jogador. Não alterar o Painel do Mestre nesta etapa. O responsável enviará o protótipo visual próprio do Painel depois que a Ficha estiver concluída.
- A existência de temas do Mestre nesta branch decorre de decisões visuais anteriores; não é autorização para ampliar agora a reformulação estrutural do Painel.
- Preservar todos os IDs, nomes, atributos `data-*`, classes funcionais, eventos, campos e contratos DOM consumidos pelos módulos atuais. Qualquer alteração de marcação deve ser estritamente visual e validada contra os módulos que a consomem.

### Validação e critérios de conclusão
- As rodadas 54–56 são auditorias estáticas de CSS e DOM gerado; não equivalem a inspeção visual renderizada.
- Não afirmar que a Ficha está visualmente aprovada, que a PWA está validada ou que o modo offline funciona com base apenas nestas auditorias.
- Permanecem pendentes: inspeção real em navegador desktop e smartphone; larguras estreitas e largas; navegação inferior e barras persistentes; seletor e persistência de temas; controles de combate (modos, recarga, munição, manobras, condições); Reanimação Manual/Automática; teclado/foco; instalação e atualização PWA; abertura e uso sem rede; retorno da conexão.
- A bateria final deve ser executada sobre a versão integrada, porque a integração pode alterar ordem de CSS/JS, DOM e cache.
- Não há CI aprovado para `visual/temas` registrado neste relatório. O sucesso de workflow anteriormente observado em `main` não deve ser atribuído a esta branch.

### Próximo passo recomendado
1. Concluir a inspeção visual e funcional da Ficha do Jogador.
2. Corrigir somente problemas reproduzidos e documentar cada alteração.
3. Entregar o relatório e a branch ao responsável para revisão.
4. Integrar somente após autorização explícita, resolvendo conflitos sem descartar mudanças funcionais.
5. Receber o protótipo próprio do Painel do Mestre e iniciar essa fase separadamente.



## Atualização de preflight — 2026-12-09
- Conferência ao retomar o trabalho: `visual/temas` em `247c6203e0a964b09f63ba98a7ee4a043b7c0eb6`; `main` permanece em `ab5d8ef045821d94520697362ee65e51d3afc517`.
- Comparação confirmada: branch divergente, 112 commits à frente e 1 atrás. Nenhuma sincronização, merge, rebase ou cherry-pick executado.
- Confirmada a versão do Service Worker `ab-lab-v64` e a inclusão dos recursos `tema-dossie.css`, `tema-identidades.css`, `temas.js`, `rpd.svg` e `umbrella.svg` na lista de cache.
- Confirmada em `app/index.html` a inclusão das duas folhas de estilo e do script `temas.js`.
- Esta conferência é estática. Não substitui renderização no navegador, testes de interação, dispositivos reais ou validação PWA/offline.


## Verificações estáticas e CI da branch — 2026-12-09
- Sintaxe JavaScript conferida por compilação estática (sem executar o código): `app/js/temas.js` e `app/sw.js` passaram.
- Estrutura CSS conferida por contagem de delimitadores: `tema-dossie.css` (343 pares de chaves) e `tema-identidades.css` (85 pares). Esta checagem simples não substitui parser CSS nem renderização.
- O `package.json` define `npm test` com 17 suítes automatizadas. O workflow `.github/workflows/testes.yml` só dispara em `push` para `main` ou `jill/painel-do-mestre`, e em PR direcionado a `main`; portanto, não houve execução automática para `visual/temas`.
- A execução local da suíte completa não foi possível neste ambiente: o clone do repositório falhou por indisponibilidade de resolução de `github.com`. Não registrar os testes de regressão como aprovados.
- Resultado desta rodada: verificações estáticas limitadas aprovadas; testes automatizados, inspeção visual em navegador, testes de interação e PWA/offline continuam pendentes.


## Cabeçalho editorial da Ficha — rodada 57
- Consultado novamente o protótipo congelado `Ameaca_Biologica_Ficha_Mobile_Prototipo_v02_CONGELADO.html` na Biblioteca e cruzado com a estrutura real do editor na branch.
- Adicionado ao topo da Ficha um cabeçalho editorial responsivo com marca, identificação da personagem, classe, nível, origem e selo visual de acesso restrito. Os textos são derivados dos dados já presentes na Ficha; não foi criado estado paralelo.
- Alteração de marcação restrita a um bloco de apresentação em `app/js/ficha.js`. Nenhum ID, nome de campo, atributo de dados, listener, ação, cálculo, regra, permissão, persistência ou fluxo existente foi alterado.
- Estilo responsivo adicionado ao final de `app/css/tema-dossie.css`, usando tokens das paletas atuais e fontes locais do sistema. Sem imagens externas, fontes remotas ou dependências novas.
- Cache do Service Worker atualizado de `ab-lab-v64` para `ab-lab-v65`.
- Escopo mantido exclusivamente na Ficha do Jogador; Painel do Mestre não foi alterado.
- Verificações previstas nesta rodada: sintaxe JavaScript, balanceamento de chaves CSS, conferência dos seletores/classes e revisão do diff. Renderização, navegação, interação e PWA/offline continuam reservadas à bateria final com o responsável pelo projeto.


## Paleta-base Arquivo do Jogador — rodada 58
- Cruzada a paleta padrão da Ficha com o protótipo congelado: a versão anterior ainda herdava o fundo escuro do tema genérico, enquanto o protótipo usa papel marfim, superfícies claras, tinta grafite e vermelho de arquivo.
- A opção Arquivo do Jogador agora recebe tokens próprios de tema claro, alinhados à linguagem cromática do protótipo e ao tema editorial do Arquivo do Mestre, sem reutilizar a paleta do Mestre literalmente.
- As paletas Jill, Leon, Claire, Chris, Grace e Preto AMOLED permanecem separadas e inalteradas; a mudança vale apenas para `data-area=jogador` + `data-tema=dossie-jogador`.
- Alterados somente `app/css/tema-identidades.css`, `app/sw.js` (cache `ab-lab-v66`) e este relatório. Nenhum DOM, dado ou comportamento foi modificado nesta rodada.
- Validação estática: sintaxe/estrutura CSS, presença dos tokens e seletor de escopo. A aparência composta precisa ser confirmada na bateria visual final.


## Atalhos visuais da navegação inferior — rodada 59
- A barra inferior da Ficha passa a exibir um símbolo decorativo acima de cada rótulo: Identificação, Atributos, Combate e Inventário.
- Os quatro IDs, destinos, callbacks e textos acessíveis dos atalhos foram preservados; os símbolos recebem `aria-hidden=true` e não substituem os rótulos.
- Estilo responsivo ajustado para manter alvos de toque e rótulos legíveis em larguras estreitas. Nenhuma navegação ou lógica de rolagem foi alterada.
- Alterados `app/js/ficha.js`, `app/css/tema-dossie.css`, `app/sw.js` (cache `ab-lab-v67`) e este relatório. Escopo exclusivo da Ficha do Jogador.
- Verificação estática: sintaxe JS, balanceamento de chaves CSS, preservação dos IDs e presença dos rótulos. Renderização e toque serão validados na bateria final.


## Contraste da paleta Arquivo do Jogador — rodada 60
- Calculadas as razões de contraste WCAG dos tokens de texto da paleta clara contra as superfícies de papel e painel.
- O tom secundário herdado do protótipo (`#746d61`) ficava em 4,16:1 sobre o fundo de papel, abaixo do alvo AA de 4,5:1 para texto normal. Ajustado para `#6d665c`, que resulta em 4,60:1 no papel e 5,08:1 no painel.
- Texto principal, vermelho de destaque e texto dos botões primários permanecem com contraste superior a 6:1 nas combinações verificadas. As paletas escuras não foram alteradas.
- Alterados `app/css/tema-identidades.css`, `app/sw.js` (cache `ab-lab-v68`) e este relatório. É uma correção restrita à acessibilidade cromática da paleta Arquivo do Jogador.


## Auditoria de retomada e estado consolidado — rodada 61
- Branch `visual/temas`: `38775b53ac1451b827dd4ef0886f816661cac40f`. `main`: `ab5d8ef045821d94520697362ee65e51d3afc517`.
- Comparação: `visual/temas` está 119 commits à frente e 1 atrás. A única alteração de `main` desde a base comum é documental (`RELATORIO-VISUAL.md`); não há alteração funcional nova da `main` que precise ser incorporada nesta fase.
- Não houve merge, rebase, cherry-pick, sincronização, PR ou atualização de `main`. A branch permanece isolada.
- Arquivos de execução alterados pela branch: `app/css/tema-dossie.css`, `app/css/tema-identidades.css`, `app/index.html`, `app/js/temas.js`, `app/js/ficha.js`, `app/sw.js` e os dois SVGs locais. Nenhum módulo de regras, servidor, persistência, combate ou Painel do Mestre foi alterado.
- Versão atual do cache: `ab-lab-v71`. Os recursos visuais CSS/JS/SVG permanecem listados no pré-cache do Service Worker.
- Revisão estática consolidada: `ficha.js`, `temas.js` e `sw.js` com sintaxe JavaScript válida; folhas CSS com chaves balanceadas; cabeçalho, paleta e ícones da navegação presentes; contraste dos tokens principais verificado. Isso não comprova renderização, comportamento de foco/toque, atualização do cache nem uso offline.
- Suíte `npm test` ainda não executada nesta branch. O workflow atual não inclui `visual/temas` nos gatilhos, e não foi alterado para evitar ampliar o escopo visual. A validação de navegador/dispositivo/PWA/offline fica para a etapa final combinada.


## Seções centrais abertas por padrão — rodada 62
- Identificação, Atributos, Perícias e Habilidades agora iniciam expandidas também nas Fichas Ativas, aproximando a experiência do fluxo contínuo do protótipo móvel.
- Os blocos continuam sendo elementos recolhíveis; a preferência manual permanece guardada em `detalhesAbertos` durante a sessão/redesenhos. Em evolução de Nível, continuam respeitando quais benefícios daquele Nível estão disponíveis.
- Não foram removidos controles nem alterados IDs, dados, regras, cálculos, permissões ou callbacks. A mudança limita-se ao estado inicial de apresentação dos blocos.
- Cache atualizado para `ab-lab-v69`. Validação estática de sintaxe e conferência das expressões de abertura; densidade/rolagem real fica para a inspeção final em navegador.


## Grade de Atributos e Perícias — rodada 63
- A seção Atributos passa a organizar os quatro atributos em cartões numa grade de duas colunas, com valor e controles de incremento/decremento preservados.
- As Perícias passam a usar cartões compactos em duas colunas, mantendo nome, modificador, três opções de grau e estados desabilitados/treinamento gratuito. Em telas muito estreitas, a grade retorna a uma coluna para não comprimir os controles.
- Foram adicionados apenas wrappers de apresentação (`atributos-grade` e `pericias-grade`). Nenhum ID, `name` de radio, callback, cálculo, dado ou regra foi modificado.
- Cache atualizado para `ab-lab-v70`. Sintaxe JS e estrutura CSS verificadas estaticamente; legibilidade e toque real continuam na validação final.


## Auditoria de estrutura e contraste das paletas — rodada 64
- Comparados os atributos estáticos `id` e `name` de `app/js/ficha.js` com a versão de `main`: os 51 IDs e o único `name` encontrado permanecem presentes, sem IDs removidos ou acrescentados. Os novos wrappers de atributos/perícias não substituem controles nem alteram seus identificadores.
- Confirmados os seletores CSS para as novas grades e para o cabeçalho editorial. As quatro seções centrais permanecem recolhíveis depois de abertas por padrão.
- Calculado o contraste de texto principal, texto secundário, destaque e texto de botão nas seis paletas do Jogador (Arquivo, Jill, Leon, Claire, Chris e Grace). As combinações verificadas alcançam AA para texto normal; a menor razão foi 4,55:1 no texto de botão da paleta Grace.
- `app/js/ficha.js`, `app/js/temas.js` e `app/sw.js` continuam sintaticamente válidos; CSS com chaves balanceadas; os 28 caminhos listados no cache do Service Worker existem no repositório. Cache atual `ab-lab-v70`.
- Tudo acima é verificação estática. Não substitui a inspeção de composição visual, navegação, foco, toque, atualização PWA ou modo offline no navegador.


## Sincronização imediata do nome no cabeçalho — rodada 65
- Ajustado o cabeçalho editorial para refletir imediatamente a digitação do nome da personagem na seção Identificação, sem exigir redesenho da Ficha.
- A atualização altera somente o texto do elemento de apresentação; o campo original, seu ID, evento `oninput`, salvamento automático e dados da personagem permanecem inalterados.
- Cache atualizado para `ab-lab-v71`. Sintaxe JavaScript conferida estaticamente; sincronização visual em execução será conferida no navegador ao final.


## Preflight consolidado da Ficha — rodada 66
- Estado consultado em `visual/temas` antes desta atualização documental: branch divergente, 125 commits à frente e 1 atrás de `main`. O único commit exclusivo de `main` desde a base comum altera apenas `RELATORIO-VISUAL.md`.
- Nenhuma sincronização, merge, rebase, cherry-pick, PR ou alteração em `main` foi realizada.
- Verificações estáticas finais desta rodada: sintaxe JS válida em `ficha.js`, `temas.js` e `sw.js`; CSS com chaves balanceadas (374/374 e 86/86); 28 recursos do pré-cache encontrados no repositório; cabeçalho, sincronização de nome, paleta clara, grades e ícones da navegação presentes.
- Versão atual do Service Worker: `ab-lab-v71`.
- A implementação visual da Ficha está pronta para a etapa de validação visual/funcional do responsável. Não foram executados navegador, dispositivo, instalação PWA, teste offline ou suíte `npm test` nesta branch; esses resultados não são presumidos.
