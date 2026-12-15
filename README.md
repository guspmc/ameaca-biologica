# Ameaça Biológica · Laboratório

Aplicativo (PWA) para jogar **Ameaça Biológica RPG** à mesa: **Fichas de Personagem**, **Painel do Mestre** e **Mesas**, ligados por um servidor local no computador do Mestre. Gratuito, funciona sem internet e não usa nenhuma biblioteca externa.

> Primeira vez aqui? Vá direto ao **[Guia rápido para novatos](GUIA-RAPIDO.md)**. Quer saber o que mudou? Veja o **[Histórico de versões](CHANGELOG.md)**.

## Para que serve

O Laboratório **não substitui os livros**. Quem joga continua usando o *Arquivo do Jogador* e o *Arquivo do Mestre*; o app só faz o trabalho de bastidor para a mesa render mais:

- **Jogadores** montam e mantêm a Ficha (Atributos, Perícias, Habilidades, Inventário em blocos, Arsenal, Condições), com PV, SA e BI sempre à vista e as contas das regras feitas pelo app.
- **O Mestre** conduz a sessão por um Painel: combate e iniciativa, Criaturas do Bestiário com ficha completa, Perseguidor, encontros prontos, documentos, mapas, itens exclusivos e anotações.
- **A Mesa** liga todos em tempo real: cada mudança importante aparece nos outros aparelhos sem recarregar.
- As rolagens de dados podem ser **Manuais** (você rola os dados de verdade e o app só mostra os valores) ou **Automáticos** (o app rola e mostra o resultado). Cada aparelho escolhe o seu modo.

## Como funciona

```
  Celular do Jogador ──┐
  Celular do Jogador ──┼──  Wi-Fi da casa  ──►  PC do Mestre  (servidor local)
  Notebook do Jogador ─┘                         └─ guarda tudo em servidor/dados/
```

1. O **PC do Mestre** roda um pequeno servidor (`iniciar.bat`). Ele guarda tudo em arquivos JSON e avisa os aparelhos em tempo real.
2. Cada pessoa abre o app no navegador (pelo endereço ou QR Code do servidor) e faz **login** com usuário e senha (de 4 a 40 caracteres). Não há cadastro separado: na **primeira vez**, o nome e a senha digitados criam a conta; depois, são os mesmos para entrar. O login leva ao **Laboratório**.
3. O Laboratório mostra o **status** da conexão:
   - **Offline**: o app aberto, sem servidor. Só dá para ver o Laboratório; não há Mesas nem Fichas.
   - **Local**: conectado ao servidor do Mestre. Libera Mesas, Fichas e Painel.
   - **Online**: reservado para o futuro (desativado).
4. Quem **cria uma Mesa** vira o **Mestre** dela. Os demais entram pelo código (`ABC-123`) ou pelo QR Code da Mesa e esperam a aprovação do Mestre.
5. Dentro da Mesa, o Jogador cria **Fichas Rascunho** (até 5), envia para aprovação e passa a ter **Fichas Ativas** (até 3). O Mestre aprova a entrada de Jogadores e as Fichas.

### Privacidade das Fichas

O Mestre **não abre as Fichas** dos Jogadores. No Painel ele só vê, em modo somente leitura, o que ajuda a conduzir: nomes, PV/SA/BI, Defesa, Iniciativa, Condições, Perícias passivas e se o personagem sofreu Morte. Nenhum Jogador abre a Ficha de outro (na Troca entre Jogadores, só se veem os itens oferecidos).

### Limites

| O quê | Limite |
|---|---|
| Jogadores por Mesa | de 2 a 9 (o Mestre define) |
| Nível máximo da Mesa | de 1 a 10 (o Mestre define e pode mudar) |
| Mesas por Mestre / por servidor | 5 / 30 |
| Fichas Rascunho por Jogador | 5 |
| Fichas Ativas por Jogador | 3 |

## O que o app faz

**Ficha de Personagem**
- Rascunho → aprovação → Ficha Ativa. O app só libera o que o Nível permite (Atributos, Perícias, Habilidades) e avisa o que está errado.
- Barra superior fixa com PV, SA e BI (com + e −) e uma faixa de **Bio-Infecção**; barra inferior com atalhos (Identificação, Atributos, Combate, Inventário).
- **Arsenal** do capítulo 3 do livro: armas, proteções, Peças Extras, munição, consumíveis, Receitas, cartões de ataque (Disparo Cadenciado, Rajada, Mirar etc.).
- **Inventário em blocos** (um bloco por Espaço), **Baú Compartilhado** e **Troca entre Jogadores**.
- **Subir de Nível** na própria Ficha Ativa, Descansos (Parcial e Completo), **Reanimação** e **Morte** conforme o livro, Duplicar e **Exportar/Importar** a Ficha em arquivo `.json`, **Exportar PDF** para leitura e impressão. Cada Ficha pode ter uma **imagem da personagem** (9:16, na Identificação); o Mestre a vê como miniatura, só leitura.

**Painel do Mestre** (6 páginas, com barra de atalhos)
- **Mesa**: convite (código e QR Code), pedidos e jogadores, configurações e **progressão** (Missões e Marco Narrativo liberam o Nível).
- **Itens e Docs.**: **itens liberados** para o Inventário, **Baú Compartilhado** (itens, munição, Moedas, itens infinitos e histórico) e **Conteúdo Personalizado** (anotações, encontros com orçamento por Nível, documentos, mapas, itens exclusivos).
- **Perseguidor** (Marcadores de Som e ficha simplificada) e **Combate** (Bestiário com mini-ficha, Condições com duração, ordem de turnos).
- **Backup**: backup da Mesa (exportar e importar), limpeza e encerrar a Mesa.

## Como iniciar o servidor

### Windows (computador do Mestre)

1. O **Node.js** (versão LTS, gratuito) é a única coisa necessária. Se faltar, o `iniciar.bat` avisa e oferece instalar sozinho (ou abre o site de download). Também dá para instalar antes pelo [nodejs.org](https://nodejs.org).
2. Baixe este projeto (botão verde **Code → Download ZIP**) e extraia numa pasta.
3. Dê **dois cliques em `iniciar.bat`**.
4. Se o Windows perguntar sobre o Firewall, marque **Redes privadas** e permita.
5. O navegador abre o Laboratório. A janela preta mostra os endereços para os jogadores, como `http://192.168.0.10:3000`.

Para encerrar, feche a janela preta. Se a porta 3000 estiver ocupada, o servidor usa a 3001, e assim por diante até a 3010, e avisa qual ficou valendo. Abrir o `iniciar.bat` duas vezes não liga dois servidores: a segunda janela avisa e fecha.

### Linux (computador do Mestre)

1. Precisa do **Node.js 18 ou mais novo**. Se faltar, o `iniciar.sh` oferece instalar pelo gerenciador de pacotes da distribuição (apt, dnf, pacman ou zypper; pede a senha de administrador) ou mostra o site oficial. Algumas distribuições trazem uma versão antiga: nesse caso, instale o LTS pelo [nodejs.org](https://nodejs.org/pt/download).
2. Baixe este projeto (**Code → Download ZIP**), extraia numa pasta e abra um terminal nela.
3. Execute `bash iniciar.sh` (ou `./iniciar.sh`, se o arquivo estiver executável: `chmod +x iniciar.sh verificar-dependencias.sh`; o ZIP do GitHub não guarda essa permissão).
4. O navegador abre o Laboratório (precisa do `xdg-open`, comum nos ambientes de desktop; sem ele, abra o endereço mostrado no terminal). Se os celulares não conectarem, libere a porta no firewall, por exemplo `sudo ufw allow 3000/tcp` (e as seguintes, se a 3000 estiver ocupada).

Para encerrar, feche o terminal ou pressione **Ctrl+C**. O comportamento das portas é o mesmo do Windows.

### Android (celular do Mestre, experimental)

O servidor também roda num Android, dentro do app **Termux** (`bash iniciar-termux.sh`). Testado em um Android real (Samsung): é preciso liberar as notificações do Termux e fixá-lo nos aplicativos recentes. Passo a passo em [`GUIA-ANDROID.md`](GUIA-ANDROID.md).

### Linux e macOS

Com o Node.js 18 ou mais novo instalado, na pasta do projeto:

```
node servidor/server.js
```

O servidor funciona do mesmo jeito (os testes automáticos rodam em Linux). Para abrir o navegador sozinho, use `ABRIR_NAVEGADOR=1 node servidor/server.js`. Ainda não há um atalho de duplo clique para Linux; ele está nos planos.

## Como os jogadores entram

Com o celular **na mesma rede Wi-Fi** do computador do Mestre:

- **QR Code:** no Laboratório do Mestre (conectado), aparece o QR Code em "Convidar jogadores". É só escanear com a câmera. Se o computador tiver mais de um endereço de rede, toque em outro da lista quando o celular não abrir.
- **Endereço:** abra no navegador o endereço mostrado na janela preta, ou digite no campo "Servidor local" do Laboratório. Sem a porta, o app procura o servidor entre as portas 3000 e 3010.
- **Entrar na Mesa:** pelo QR Code da Mesa (já pede a entrada) ou digitando o código em "Entrar em uma Mesa".

## Instalar como aplicativo (PWA)

O Laboratório é um PWA: pode ser instalado e ganha ícone próprio. Há um botão **Instalar app** no login, no Laboratório e na Mesa. Regras dos navegadores:

- Só dá para **instalar** (e guardar o app para uso offline) em endereço seguro: `https://` ou `localhost`.
- No **computador do Mestre**, abrir `http://localhost:3000` conta como seguro: dá para instalar normalmente.
- Nos **celulares**, o endereço é o IP do Mestre (`http://192.168...`), que não é seguro: o app funciona como uma página normal do navegador, sem instalação. Isso não atrapalha o jogo; só não fica ícone na tela. Se o navegador do celular oferecer "Adicionar à tela inicial", ele cria um atalho para a página.
- Um app instalado a partir de `https://` não consegue falar com um servidor `http://` da rede local. Se isso acontecer, abra o endereço do servidor direto no navegador.

## Onde ficam os dados e como fazer backup

Tudo fica no computador do Mestre, na pasta `servidor/dados/` (não vai para o GitHub):

| Arquivo ou pasta | Conteúdo |
|---|---|
| `usuarios.json` | Logins (as senhas ficam em texto simples) |
| `mesas.json` | Mesas, jogadores, progressão |
| `fichas.json` | Fichas de todos os Jogadores |
| `bau.json` | Baú Compartilhado |
| `painel-mestre.json`, `painel-mestre-conteudo.json` | Combate e conteúdo do Painel do Mestre |
| `arquivos-mesas/` | Imagens e anexos enviados pelo Mestre |
| `retratos/` | Imagens das personagens (uma por Ficha, em `retratos/<mesa>/<ficha>`) |
| `logs/` | Histórico completo do Baú, um arquivo por Mesa e por login do Mestre |

- **Backup completo:** com o servidor fechado, copie a pasta `servidor/dados/`.
- **Backup da Mesa:** o Mestre usa **Exportar Mesa** no Painel (conteúdo, anexos, Baú e progressão; **não** leva as Fichas nem o combate em andamento) e **Importar Mesa** para restaurar.
- **Ficha:** cada Jogador pode **Exportar arquivo** (`.json`, volta com Importar; **não** leva a imagem da personagem) e **Exportar PDF** (leva a imagem).
- Guardado só no aparelho: modo Manual/Auto, seções abertas do Painel, o Perseguidor escolhido e o último lugar aberto. Trocar de aparelho começa do zero nesses itens.

## Estrutura do projeto

| Pasta ou arquivo | O que tem |
|---|---|
| `app/` | O aplicativo (PWA): telas (`index.html`), estilo (`css/`), código (`js/`), dados do livro e Bestiário (`dados/`), ícones, service worker |
| `servidor/` | Servidor Node.js sem dependências, gerador de QR Code e a pasta `dados/` |
| `testes/` | Testes automáticos do servidor e das regras (`npm test`) |
| `ferramentas/` | Utilitários (ex.: gerar os ícones) |
| `iniciar.bat`, `verificar-dependencias.bat` | Iniciam o servidor no Windows e conferem o Node.js |
| `iniciar.sh`, `verificar-dependencias.sh` | O mesmo no Linux |
| `iniciar-termux.sh`, `GUIA-ANDROID.md` | Servidor no Android (Termux), experimental |
| `GUIA-RAPIDO.md` | Passo a passo para quem está começando |
| `GUIA-VISUAL.md` | Regras para mexer só na aparência (identidade visual e temas) |
| `CHANGELOG.md` | O que entrou em cada versão |
| `CLAUDE.md`, `PAINEL-DO-MESTRE.md` | Contexto técnico e decisões do projeto |

## Para quem desenvolve

- `node servidor/server.js` inicia o servidor (porta 3000, ou a de `PORTA=4000`; se ocupada, tenta as 10 seguintes).
- `npm test` roda os testes do servidor e das regras do jogo (só Node).
- Sem dependências: nada de `npm install`, CDN ou fontes externas. Tudo funciona sem internet.
- Todos os scripts do app compartilham o mesmo escopo global: **nunca repita o nome de uma função ou constante global** de outro arquivo (veja `CLAUDE.md`).
- Ao mudar a lista de arquivos do app, aumente `VERSAO` em `app/sw.js`, senão o celular continua com a versão antiga.
- Veja `CLAUDE.md` para o contexto completo e as decisões já tomadas.

## Limitações conhecidas

- O login só identifica jogadores numa rede local. **Não é segurança**: as senhas ficam em texto simples no servidor. Use o app em rede de confiança.
- Não há recuperação de senha pela tela: quem esquecer a senha precisa de um novo usuário (ou o Mestre edita `servidor/dados/usuarios.json`, com o servidor fechado). O nome de usuário vale para todas as Mesas do servidor.
- O app foi testado no Chromium (Linux) e, pelo dono, no Windows e em celulares. Outros navegadores (como o Safari) podem ter diferenças.
- O jogo exige o servidor ligado: se o PC do Mestre dormir ou desligar, todos perdem a conexão (os dados já salvos continuam).

## Planos

O ajuste visual e a **escolha de temas** (botão **Aparência**, v0.20) já entraram. A **v0.24 é o beta atual** (tag `v0.24-beta`; o primeiro beta foi a v0.22): vale para jogar e testar numa mesa real; relate qualquer problema. A **versão para Linux** (`iniciar.sh`) já está disponível, e o **Android** funciona como servidor pelo Termux (testado em um Samsung; veja o `GUIA-ANDROID.md`). Um APK próprio com Node embutido fica como possibilidade futura.
