# Histórico de versões

Resumo, em linguagem simples, do que entrou em cada versão do Laboratório. Os detalhes técnicos (arquivos, funções, regras) ficam no `CLAUDE.md`.

## v0.25 — Imagem da personagem
- **Retrato na Ficha**: na seção **Identificação**, logo abaixo do nome, o Jogador pode **Anexar Imagem da Personagem**. O app corta no formato 9:16 (centro, até 360×640) e envia; tocar na imagem abre **Ver em tamanho maior**, **Trocar Imagem** e **Remover Imagem**. Recolhe junto com a Identificação e funciona também em Ficha Ativa e na subida de Nível.
- **Mestre**: vê uma miniatura ao lado do nome da personagem (Fichas e Combate); tocar amplia. Só leitura. O servidor só mostra a imagem de Fichas Ativas ou pendentes.
- **PDF** da Ficha inclui a imagem. O **arquivo `.json`** e o **Backup da Mesa** não levam imagens.
- No servidor: arquivo à parte em `servidor/dados/retratos/<mesa>/<ficha>`, só PNG/JPEG/WebP conferidos pelo conteúdo, até 1,5 MB; só o dono (e o Mestre, leitura) baixa. Duplicar copia a imagem; excluir a Ficha ou encerrar a Mesa apaga; a Limpeza da Mesa não mexe nelas. `sw.js` v70.

## v0.24 — BETA 2: Linux e Android (Termux, testado em um Samsung)
- **Barra inferior do Painel no celular**: os 6 ícones agora dividem a largura por igual (antes ficavam à esquerda, com espaço vazio à direita). `sw.js` v69.
- Teste real no Android: o servidor só se manteve e aceitou outros aparelhos com as **notificações do Termux liberadas** e o **Termux fixado nos recentes**; o guia passou a pedir os dois.
- **Servidor no Android** pelo app Termux: `iniciar-termux.sh` (confere o Node.js, instala por `pkg` se o usuário aceitar, ativa o wake lock e sobe o servidor) e `GUIA-ANDROID.md` (passo a passo, hotspot, bateria). **Ainda não testado em aparelho real.**
- O `iniciar-termux.sh` diferencia Node ausente, quebrado (mostra o erro real, ex.: biblioteca faltando) e antigo, e sugere `pkg upgrade`.
- O `iniciar-termux.sh` percebe quando está fora da pasta do projeto (sem a pasta `servidor`) e oferece baixar o projeto por `git`.
- O servidor não cai mais quando `os.networkInterfaces()` falha (Android 11+): descobre o IP por um socket UDP de teste, ou orienta o IP manual. No Android o navegador abre com `termux-open-url`, e a mensagem do firewall é própria.

## v0.23 — Linux (beta)
- **Versão para Linux do servidor**: `iniciar.sh` e `verificar-dependencias.sh` fazem o mesmo que os `.bat` (conferem o Node.js 18+, oferecem instalar pelo gerenciador de pacotes, sobem o servidor numa porta livre e abrem o navegador com `xdg-open`). A mensagem do firewall agora é própria de cada sistema.

## v0.22 — BETA
Primeira versão beta pública (tag `v0.22-beta`).
- **Combate**: com o combate iniciado, o cartão de quem age agora expande sozinho e o de quem acabou de agir recolhe; os demais cartões ficam como estavam (se você abriu um à mão, ele continua aberto). Vale ao iniciar, em "Próximo turno", na virada de rodada e quando o turno muda por outro aparelho.

## v0.21
- **Painel do Mestre com 6 páginas** (antes 11): **Mesa** (convite, pedidos e jogadores de um lado; configurações e progressão de Nível do outro), **Fichas**, **Itens e Docs.** (itens liberados, Baú Compartilhado e Conteúdo Personalizado), **Perseguidor**, **Combate** e **Backup** (backup, limpeza e encerrar a Mesa). Quem tinha uma página antiga salva cai na página nova que a absorveu.
- **Ficha**: a Identificação volta a recolher depois que a Ficha é aprovada.

## v0.20
- **Nova identidade visual** (entregue pelo ChatGPT e auditada): cada tela tem seus temas e o **seletor "Aparência"** fica no topo da tela aberta. Laboratório: RPD e Umbrella. Painel do Mestre: Arquivo do Mestre (padrão) e nove temas da série Resident Evil. Ficha: Arquivo do Jogador (padrão) e cinco temas de personagens. **Preto AMOLED** vale para tudo. A escolha fica salva no aparelho.
- **Painel do Mestre em páginas**: cada um dos 11 destinos abre uma página própria pela barra de baixo, e o Painel lembra a página em que você estava (também ao recarregar). As Personagens da Mesa viraram cartões que abrem e fecham, na página Fichas e no Combate.
- **Ficha**: cabeçalho de "registro de personagem", Atributos e Perícias já abertos, símbolos na barra de baixo e ícones de Condições na barra de cima.
- Correções da auditoria: vão no topo das páginas do Painel no celular, "undefined" em cartão de personagem sem Ficha, marca "† Morte" nos cartões e contraste de alguns textos.

## v0.19
- **Perseguidor**: nova seção no Painel do Mestre (entre Baú e Combate) para escolher o Perseguidor (Tirano T-103 ou Nemesis T-Type), ver a ficha simplificada (Fase de Perseguição e Forma de Combate) e controlar os **Marcadores de Som**. Uma barra de uma linha, fixa acima da barra de atalhos, mostra a Perseguição (−1 e +1 nas pontas, nome no centro, cores de vazia a vermelha).
- **Barra de Bio-Infecção** na Ficha: uma linha logo abaixo da barra de PV/SA/BI; vira "Infectado(a)" no máximo.
- Corrigido o texto "null" que aparecia abaixo dos ataques de algumas Criaturas.

## v0.18
- Botão **Instalar app** sempre visível (login, Laboratório e Mesa).
- **Baú**: o Painel mostra só as 3 últimas movimentações (o histórico completo vai para um arquivo de log no servidor); dá para retirar parte de uma pilha de munição ou Moedas.
- Painel do Mestre na nova ordem (Convite, Mesa, Fichas, Nível, Baú, Combate, Itens, Conteúdo, Backup, Limpeza) e campos lado a lado.
- **Mini-ficha das Criaturas** no Combate (ataques, traços, rolagens no modo Auto, − PV +) e Condição compacta.
- **Rolar Iniciativa** na Ficha Automática.

## v0.17
- **Equipamento de Classe** (Agente, Autodidata, Operador), **Limpeza da Mesa**, mortes que se somam, subir de Nível na própria Ficha Ativa (sem rascunho nem aprovação), Perícias em ordem alfabética e auditoria do código.

## v0.16
- **Efeitos do Mestre** na Ficha, **Reanimação** e **Morte**, Ficha Ativa travada, itens do Mestre no Baú e na Troca.

## v0.15
- Painel do Mestre reorganizado em seções que abrem e fecham, barra de atalhos, barra "Personagens da Mesa", combate refeito, **Importar Mesa** no Laboratório e retomada do lugar ao recarregar a página.

## v0.14 e anteriores

**v0.14:** ajustes após o teste da v0.13 e **auditoria**: a arma-ferramenta do Operário entra no Inventário (e troca enquanto a Ficha é rascunho); **Fechar Baú Compartilhado** limpa a lista de pedidos (cada novo pedido reabre a lista; só os aprovados usam o Baú); **Troca entre Jogadores** (botão acima do Baú: escolher o personagem, o outro aceita, os dois montam as ofertas, os dois confirmam e as duas Fichas são salvas de uma vez; precisa haver Espaço livre); correções da revisão (servidor não cai com requisição malformada, mais proteção de Fichas e Importar Mesa).

**Antes (v0.13):** **Baú Compartilhado** (botão abaixo do Inventário; o Mestre autoriza cada Jogador, que pode enviar itens do Inventário e retirar itens do Baú; o servidor faz cada troca de uma vez, com horário, para ninguém pegar o mesmo item; o Mestre adiciona itens exclusivos, inclusive **munição infinita**, e vê o histórico), **Mapas** no Painel do Mestre (guardar, enviar aos Jogadores, abrir em nova guia), **Abrir em nova guia** também para itens e documentos privados, **Exportar Mesa / Importar Mesa** (backup do Painel do Mestre, anexos e Baú) e `verificar-dependencias.bat` (o `iniciar.bat` confere o Node.js e oferece instalar).

**Antes (v0.12):** ajustes pedidos após o teste da v0.11: Origens com efeito real (Operário escolhe a arma-ferramenta, Lutador, Desgarrado, usos 1/Descanso, botões de SA), equipamento inicial editável no rascunho, avisos abaixo dos botões e limpos ao enviar, lixeira no lugar do ✕, resumo (Nível/Classe/Origem) no pedido do Mestre, imagens de itens reduzidas a 640 px, "Itens do Mestre" em blocos na Ficha, Ficha enxuta (Resumo no topo, Ataques com seletor de arma, seções recolhidas, sem Perícias Passivas), **modo Manual/Auto**, barra superior com folga para o entalhe da câmera, marcador da barra inferior acompanha a rolagem e **Exportar PDF** da Ficha Ativa. As Fichas Offline foram removidas: a Ficha só existe dentro de uma Mesa; depois de aprovada, dá para exportar em PDF (somente leitura) e, para jogar sem aparelhos, há a ficha imprimível nas últimas páginas do Arquivo do Jogador.

**Antes (v0.7):** **Subir de Nível** (a Ficha Ativa gera um rascunho de Nível +1; quando o Mestre aprova, ele substitui a antiga), **Duplicar**, **Exportar/Importar Ficha** em arquivo `.json` e **Fichas Offline** (guardadas só no aparelho, sem servidor, Mesa ou aprovação; até 30).

**Antes (v0.6):** nova **identidade visual "Dossiê"** (papel escuro, vermelho-carimbo, números em fonte de máquina de escrever, carimbos), **Ficha compacta** (Perícias em seletor de 3 botões, Atributos alinhados) e **telas largas** (Ficha e Laboratório em 2 colunas no PC). O tema fica em `app/css/tema-dossie.css`.

**Antes (v0.5):** adiciona o **Arsenal**: catálogo do capítulo 3 do livro (armas, proteções, Peças Extras, munição, consumíveis) no Inventário da Ficha, com Espaços calculados, carregador e recarga, Defesa e RD pelo colete equipado, Proficiência por Classe e **cartões de ataque** no Combate (teste, dano, crítico, Vantagem/Desvantagem, Mirar, Disparo Cadenciado, Rajada, consumo de munição).

**Antes (v0.4):** adiciona a **Ficha de Personagem** (rascunhos, Fichas Ativas aprovadas pelo Mestre, barras de PV/SA/BI, rolador de dados). O Mestre aprova a Ficha, mas não vê o conteúdo dela. O Painel do Mestre completo vem depois.

**Antes (v0.3):** servidor local que escolhe uma porta livre sozinho, login por usuário e senha, Laboratório com status **Offline/Local**, presença em tempo real e **Mesas**: criar (quem cria vira Mestre), código aleatório, entrar por código ou QR Code, aprovação do Mestre e limites de jogadores e de Nível. O Painel do Mestre completo e as Fichas vêm nas próximas etapas.
