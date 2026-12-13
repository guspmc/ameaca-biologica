# Servidor do Laboratório no Android (Termux)

> **Testado em um Android real (Samsung):** o servidor sobe no Termux e outros dispositivos conseguem se conectar, desde que sejam seguidos os cuidados da seção "Para o servidor não ser desligado". Outras marcas de celular podem se comportar de forma diferente; se algo não funcionar, anote a mensagem que aparece no Termux e avise.

O celular do Mestre pode ser o servidor da Mesa. O servidor roda dentro do **Termux**, um app gratuito que oferece um terminal Linux no Android. Os jogadores usam o app (PWA) normalmente, pelo navegador, e entram pelo endereço do celular do Mestre.

**O que é preciso:** um Android com internet **só na primeira vez** (para baixar o Termux e o Node.js), uns 300 MB livres e todos na mesma rede Wi-Fi.

## 1. Instalar o Termux
Instale o Termux pelo **F-Droid** (f-droid.org) ou pelas versões do **GitHub** do projeto Termux (github.com/termux/termux-app). Evite a versão da Play Store, que é mantida à parte e pode ser diferente. Não misture origens: se já tem uma, mantenha-a.

## 2. Preparar (uma vez só)
Abra o Termux e digite, uma linha por vez (Enter no fim de cada uma):

```
pkg update -y
pkg install -y git nodejs-lts
git clone https://github.com/guspmc/ameaca-biologica
cd ameaca-biologica
```

## 3. Iniciar o servidor
Dentro da pasta `ameaca-biologica`:

```
bash iniciar-termux.sh
```

O script confere o Node.js, mantém o Termux acordado e sobe o servidor (porta 3000 ou a próxima livre). O navegador do celular abre o Laboratório sozinho. Se não abrir, abra você mesmo o endereço `http://localhost:3000` (use a porta que aparecer no Termux).

Para encerrar, volte ao Termux e pressione **Ctrl+C**. Para atualizar o app depois: `git pull`.

## 4. Os jogadores entram
Na tela do Termux aparece o endereço da rede, por exemplo `http://192.168.1.20:3000`. O QR Code do convite, no Painel do Mestre, usa esse endereço. Os jogadores escaneiam ou digitam o endereço no app.

**Se o endereço não aparecer** (o Android recente bloqueia essa consulta para o Termux), o servidor tenta outro caminho. Se ainda assim ele pedir que você descubra o IP: **Configurações do Android → Wi-Fi → toque na rede conectada → Endereço IP**. Passe aos jogadores `http://IP:3000`, com a porta mostrada no Termux.

## 5. Se o celular do Mestre criar o ponto de acesso (hotspot)
Os jogadores se conectam ao Wi-Fi do celular do Mestre. O endereço costuma ser o IP do próprio hotspot (muitas vezes parecido com `192.168.43.1`, mas varia por aparelho). Se o QR mostrar outro endereço, use o IP que o Android informa nas configurações do ponto de acesso.

## 6. Para o servidor não ser desligado
O Android pode encerrar apps em segundo plano, principalmente com a tela apagada ou em economia de bateria:
- **Permita as notificações do Termux** (Configurações → Apps → Termux → Notificações). Sem isso o Android pode derrubar o servidor ou impedir que outros aparelhos se conectem.
- **Fixe o Termux nos aplicativos recentes** (abra a lista de recentes, toque no ícone do Termux e escolha "Manter aberto" / "Fixar"; o nome varia por marca). Este passo foi necessário no teste real para o servidor continuar no ar.
- Configurações → Apps → Termux → Bateria → **Sem restrições** (o nome varia por marca).
- Deixe a notificação do Termux ativa (o script ativa o "wake lock").
- Durante a partida, evite fechar o Termux pela lista de apps recentes.
- Se o servidor cair, abra o Termux e rode `bash iniciar-termux.sh` de novo: os dados da Mesa ficam salvos em `servidor/dados/`.

## Se aparecer "Cannot find module ... servidor/server.js"
O `iniciar-termux.sh` precisa ficar **dentro da pasta completa do projeto** (a que tem a pasta `servidor` ao lado). Copiar só o arquivo `.sh` para outra pasta (como Downloads) não funciona. Agora o script percebe isso e oferece baixar o projeto para `~/ameaca-biologica`. Para entrar nele depois, em qualquer sessão do Termux: `cd ~/ameaca-biologica && bash iniciar-termux.sh`.

## Se o script insistir em pedir o Node.js
O script agora mostra a mensagem real do sistema. Os casos mais comuns no Termux:
- **"CANNOT LINK EXECUTABLE ... library libicu... not found"**: o Node.js está instalado, mas os pacotes do Termux estão desatualizados ou de espelhos diferentes. Rode `pkg update -y && pkg upgrade -y && pkg install -y nodejs-lts` (aceite manter os arquivos de configuração se perguntar). Se persistir, `termux-change-repo`, escolha outro espelho e repita o `pkg upgrade -y`.
- **Instalou o Termux de uma origem e atualizou por outra** (por exemplo, Play Store e F-Droid): as assinaturas não combinam e os pacotes podem quebrar. Desinstale o Termux, instale por uma origem só e refaça a preparação.
- Confira com `command -v node` e `node --version`. Se o Node responde aí mas o script não, envie as linhas que o script mostrou.

## Limites conhecidos
- O celular do Mestre fica mais quente e gasta mais bateria; deixe-o carregando.
- Os dados ficam no armazenamento interno do Termux. Use o **Backup da Mesa** (Painel do Mestre) para guardar uma cópia.
- Algumas marcas de celular (muito agressivas com a bateria) matam o Termux mesmo com as configurações acima. Se ocorrer, prefira o servidor no computador (Windows ou Linux).
