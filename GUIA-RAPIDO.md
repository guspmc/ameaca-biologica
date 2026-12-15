# Guia rápido · Laboratório de Ameaça Biológica

Para quem nunca usou o app. Em uns 10 minutos o grupo está jogando. O Laboratório **não substitui os livros**: continue com o *Arquivo do Jogador* e o *Arquivo do Mestre* na mesa. O app faz as contas, guarda as Fichas e ajuda o Mestre a conduzir.

## Antes de começar

Vocês vão precisar de:

- **Um computador do Mestre** (Windows) que fique ligado durante a sessão. Ele é o "servidor": guarda tudo e conecta os aparelhos.
- **Os celulares ou notebooks dos Jogadores**, no **mesmo Wi-Fi** do computador do Mestre.
- **Os livros** (para consultar as regras).

Não precisa de internet para jogar, só do Wi-Fi da casa. Não precisa instalar nada nos celulares.

---

## Para o Mestre

### 1. Ligar o servidor (uma vez por sessão)

1. Baixe o projeto no GitHub (**Code → Download ZIP**) e extraia numa pasta. Na primeira vez só.
2. Dê **dois cliques em `iniciar.bat`**. Se faltar o Node.js, o próprio arquivo oferece instalar: responda **S** e aceite o pedido do Windows.
3. Se o Windows perguntar sobre o **Firewall**, marque **Redes privadas** e clique em **Permitir**. Sem isso os celulares não conseguem entrar.

> **No Linux:** abra um terminal na pasta e execute `bash iniciar.sh`. Ele confere o Node.js e abre o navegador. Se os celulares não entrarem, libere a porta no firewall (ex.: `sudo ufw allow 3000/tcp`).
>
> **No Android (Termux, testado em um aparelho):** o celular do Mestre pode ser o servidor pelo app Termux. Veja o `GUIA-ANDROID.md`.
4. O navegador abre o **Laboratório**. A janela preta que ficou aberta **é o servidor: não feche durante a sessão**. Para encerrar o jogo, feche essa janela.

### 2. Entrar e criar a Mesa

1. Na tela de login, digite um **usuário e uma senha** (de 4 a 40 caracteres). Na primeira vez, isso **cria a sua conta**; guarde a senha, não há recuperação.
2. No Laboratório, o **Status** mostra **Local** (o app já se conecta ao próprio servidor).
3. Em **Mesas**, toque em **Criar Mesa** e escolha:
   - o **nome** da Mesa;
   - o **máximo de Jogadores** (de 2 a 9);
   - o **Nível máximo** dos personagens (de 1 a 10). Mesa de Nível 1 só aceita personagens de Nível 1.
4. Você cai no **Painel do Mestre**. Quem cria a Mesa é o Mestre dela.

### 3. Chamar os Jogadores

No Painel, abra **Convidar jogadores**. Há duas formas:

- **QR Code da Mesa**: o Jogador escaneia com a câmera do celular; o app abre e já pede a entrada.
- **Código** (algo como `ABC-123`): o Jogador digita em "Entrar em uma Mesa".

Cada pedido aparece em **Pedidos de entrada**. Toque em **Aprovar** (ou **Recusar**). O código muda a cada sessão; dá para gerar outro a qualquer hora.

### 4. Aprovar as Fichas

Quando um Jogador envia uma Ficha, ela aparece em **Fichas de Personagem**, com o nome do Jogador, do personagem e o resumo (Nível, Classe, Origem). Toque em **Aprovar** ou **Recusar**. **Você não abre as Fichas**: confia no que o app valida (ele só deixa passar o que as regras permitem).

Durante a sessão, a barra **Personagens da Mesa** (no topo do Painel) mostra quem está jogando; tocar num nome abre um resumo **somente leitura** (PV, SA, BI, Defesa, Iniciativa, Condições).

### 5. Conduzir a sessão

O Painel é dividido em 6 páginas. A barra de baixo leva a cada uma.

| Seção | Para que serve |
|---|---|
| **Mesa** | Código e QR Code, pedidos de entrada e lista de Jogadores; ao lado, nome da Mesa, limite de Jogadores, Nível máximo e a liberação de Nível (Missões ou Marco Narrativo) |
| **Fichas** | Aprovar Fichas |
| **Itens e Docs.** | Itens do catálogo liberados aos Jogadores, Baú Compartilhado e Conteúdo Personalizado (anotações, encontros, documentos, mapas, itens seus) |
| **Perseguidor** | Escolher o Perseguidor e acompanhar os Marcadores de Som |
| **Combate** | Iniciativa, turnos, Criaturas e Condições |
| **Backup** | Salvar a Mesa em arquivo, apagar anexos e históricos que sobraram e encerrar a Mesa |

**Combate em 5 passos**

1. Em **Combate**, escolha uma **Criatura do Bestiário** e toque em **Adicionar**; faça o mesmo com cada **Personagem da Mesa**.
2. Informe a **Iniciativa** de cada um. Os Jogadores rolam 1d20 + AGI e dizem o total (no modo Auto, a Ficha deles tem um botão **Rolar Iniciativa**). Para Criaturas, o botão **Rolar** faz 1d20 + a Iniciativa da ficha.
3. Toque em **Ordenar** e depois em **Iniciar combate**.
4. A cada fim de turno, toque em **Próximo turno**. Condições com duração caem sozinhas.
5. Cada Criatura tem uma **mini-ficha** (ataques, traços, − PV +). No modo **Auto**, os botões rolam ataque, dano e testes.

**Perseguidor.** Na seção **Perseguidor**, escolha o Perseguidor da Missão. Uma barra fina aparece acima da barra de atalhos: ela conta os **Marcadores de Som** (+1 para um disparo, +2 para uma explosão, −1 depois de um tempo de silêncio). Quanto mais cheia e vermelha, maior a chance de ele aparecer. A regra completa está no *Arquivo do Mestre*.

### 6. Fim da sessão

- Se quiser guardar a Mesa, abra **Backup da Mesa → Exportar Mesa** e guarde o arquivo.
- Feche a **janela preta** para desligar o servidor. As Fichas e a Mesa ficam salvas na pasta `servidor/dados/` do computador.

---

## Para o Jogador

### 1. Entrar

1. Com o celular no **Wi-Fi do Mestre**, escaneie o **QR Code** que o Mestre mostrar (ou abra no navegador o endereço que ele passar, algo como `http://192.168.0.10:3000`).
2. Digite um **usuário e uma senha** de 4 a 40 caracteres. Na primeira vez, isso **cria a sua conta**. Guarde a senha.
3. Se você veio pelo QR Code da Mesa, o pedido de entrada já foi feito. Se não, em **Entrar em uma Mesa com o código**, digite o código que o Mestre passou.
4. Espere o Mestre **aprovar**. Quando entrar, você vê a Mesa.

### 2. Criar o personagem

1. Na Mesa, toque em **Ver Fichas** e em **+ Nova ficha**. Você pode ter até **5 rascunhos**.
2. Preencha a Ficha: **Identificação** (nome, Origem, Classe), **Atributos**, **Perícias** e **Habilidades**. O app só libera o que o Nível permite e avisa o que ainda está errado.
3. Escolha o **equipamento inicial** (A, B ou C).
   - Se quiser, abra **Identificação** e toque em **Anexar Imagem da Personagem**. O app corta a foto no formato 9:16 e a reduz sozinho. Depois, tocar na imagem abre **Ver em tamanho maior**, **Trocar Imagem** e **Remover Imagem**. O Mestre vê uma miniatura ao lado do nome da personagem, mas não pode alterar.
4. Toque em **Enviar para aprovação**. Se mudar de ideia, **Retirar pedido**.
5. O Mestre aprova e a Ficha vira **Ativa**. Você pode ter até **3 Fichas Ativas**.

### 3. Jogar com a Ficha

- A **barra de cima** tem **PV**, **SA** e **BI** com botões **+** e **−**, e logo abaixo a faixa de **Bio-Infecção** (que vira "Infectado(a)" no máximo). Mexa nesses valores durante o jogo.
- A **barra de baixo** leva às seções: **Identificação**, **Atributos**, **Combate** e **Inventário**.
- Em **Combate**: ataques (com os cálculos prontos), recarregar, manobras de SA, Descanso **Parcial** e **Completo**, e, com 0 PV, a **Reanimação**.
- No **Inventário**, cada Espaço é um bloco. Toque num bloco para ler a descrição.
- O **Baú Compartilhado** e a **Troca** (botões abaixo do Inventário) deixam passar itens entre Jogadores: o Mestre precisa liberar o Baú, e na Troca os dois confirmam.
- **Subir de Nível:** quando o Mestre liberar, a Ficha Ativa mostra o botão **Subir de Nível**. Escolha o que o novo Nível concede e toque em **Salvar Alterações**.
- No fim, dá para **Exportar PDF** (para ler ou imprimir) ou **Exportar arquivo** (para guardar uma cópia; o PDF leva a imagem da personagem, o arquivo não).

### Manual ou Auto?

No alto da Ficha (e do Painel) há dois botões, **Manual** e **Auto**:

- **Manual**: você rola os dados de verdade na mesa; o app mostra só os valores e esconde os botões de rolagem.
- **Auto**: o app rola os dados e mostra o resultado.

É uma escolha de cada aparelho; vale para você, não para a Mesa.

---

## Palavras que aparecem

| Palavra | O que é |
|---|---|
| **Laboratório** | A tela inicial depois do login: conexão, Mesas e convites |
| **Offline / Local** | Offline: app aberto sem servidor (só o Laboratório). Local: ligado ao servidor do Mestre (libera Mesas e Fichas) |
| **Mesa** | A "campanha" no app: um Mestre, seus Jogadores, Fichas e conteúdo |
| **Rascunho / Ficha Ativa** | Rascunho é a Ficha em edição; ativa é a aprovada, usada em jogo |
| **PV / SA / BI** | PV = Pontos de Vida; BI = Bio-Infecção; SA é o recurso usado em Esforço e Manobras (o que significa e como funciona está no *Arquivo do Jogador*) |
| **Marcadores de Som** | Régua do Perseguidor: quanto mais barulho, maior a chance de ele chegar |

---

## Se algo der errado

| Problema | O que fazer |
|---|---|
| O celular não abre o endereço | Confira se está no **mesmo Wi-Fi** do PC. Releia o passo do **Firewall** (Redes privadas). Se o PC tiver mais de um endereço, o Laboratório lista outros: toque em outro e tente de novo |
| A janela preta diz que a porta 3000 está ocupada | Tudo bem: o servidor usa a 3001, 3002… A janela diz qual. O QR Code já usa a porta certa |
| O Windows não encontra o Node.js | Deixe o `iniciar.bat` instalar, ou instale o **LTS** em nodejs.org e abra o `iniciar.bat` de novo |
| No Linux o Node.js falta ou é antigo | Deixe o `iniciar.sh` instalar (ele pede a senha) ou instale o **LTS** em nodejs.org e execute `bash iniciar.sh` de novo |
| "Sem conexão com o servidor" | O PC do Mestre dormiu, o Wi-Fi caiu ou a janela preta foi fechada. Religue e recarregue a página: ela volta para onde você estava |
| Não aparece o botão **Instalar app** funcionando | Normal nos celulares: o endereço `http://192...` não é seguro para instalar. O app funciona igual, só sem ícone. No PC do Mestre, abra `http://localhost:3000` para instalar |
| Esqueci a senha | Não há recuperação pela tela. Crie outro usuário (ou peça ao Mestre para ajustar o arquivo `servidor/dados/usuarios.json` com o servidor fechado) |
| Não vejo os botões de rolar dados | Você está no modo **Manual**. Troque para **Auto** no alto da tela |
| Não consigo pegar um item do Baú | Falta Espaço no Inventário, ou o Mestre ainda não liberou o Baú para você. Para pilhas (munição, Moedas), tente retirar só parte |
| Quero uma cópia de segurança | Mestre: **Backup da Mesa → Exportar Mesa**, ou copie a pasta `servidor/dados/` com o servidor fechado. Jogador: **Exportar arquivo** na Ficha |

Mais detalhes sobre o app, o PWA e os dados estão no [README](README.md).

## Mudar a aparência
Em qualquer tela existe o menu **Aparência** (no topo da tela do Laboratório, da Ficha ou da página do Painel). Escolha o tema que preferir; ele fica salvo **neste aparelho** e não muda o dos outros jogadores. **Preto AMOLED** deixa tudo em preto, bom para o escuro e para economizar bateria.
