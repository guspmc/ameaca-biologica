# Ameaça Biológica · Laboratório

Aplicativo (PWA) para jogar **Ameaça Biológica RPG**: fichas de personagem, Painel do Mestre e Mesas, tudo ligado por um servidor local no computador do Mestre. Gratuito, sem internet e sem bibliotecas externas.

> **Etapa atual (v0.14):** ajustes após o teste da v0.13 e **auditoria**: a arma-ferramenta do Operário entra no Inventário (e troca enquanto a Ficha é rascunho); **Fechar Baú Compartilhado** limpa a lista de pedidos (cada novo pedido reabre a lista; só os aprovados usam o Baú); **Troca entre Jogadores** (botão acima do Baú: escolher o personagem, o outro aceita, os dois montam as ofertas, os dois confirmam e as duas Fichas são salvas de uma vez; precisa haver Espaço livre); correções da revisão (servidor não cai com requisição malformada, mais proteção de Fichas e Importar Mesa).
>
> **Antes (v0.13):** **Baú Compartilhado** (botão abaixo do Inventário; o Mestre autoriza cada Jogador, que pode enviar itens do Inventário e retirar itens do Baú; o servidor faz cada troca de uma vez, com horário, para ninguém pegar o mesmo item; o Mestre adiciona itens exclusivos, inclusive **munição infinita**, e vê o histórico), **Mapas** no Painel do Mestre (guardar, enviar aos Jogadores, abrir em nova guia), **Abrir em nova guia** também para itens e documentos privados, **Exportar Mesa / Importar Mesa** (backup do Painel do Mestre, anexos e Baú) e `verificar-dependencias.bat` (o `iniciar.bat` confere o Node.js e oferece instalar).
>
> **Antes (v0.12):** ajustes pedidos após o teste da v0.11: Origens com efeito real (Operário escolhe a arma-ferramenta, Lutador, Desgarrado, usos 1/Descanso, botões de SA), equipamento inicial editável no rascunho, avisos abaixo dos botões e limpos ao enviar, lixeira no lugar do ✕, resumo (Nível/Classe/Origem) no pedido do Mestre, imagens de itens reduzidas a 640 px, "Itens do Mestre" em blocos na Ficha, Ficha enxuta (Resumo no topo, Ataques com seletor de arma, seções recolhidas, sem Perícias Passivas), **modo Manual/Auto**, barra superior com folga para o entalhe da câmera, marcador da barra inferior acompanha a rolagem e **Exportar PDF** da Ficha Ativa. As Fichas Offline foram removidas: a Ficha só existe dentro de uma Mesa; depois de aprovada, dá para exportar em PDF (somente leitura) e, para jogar sem aparelhos, há a ficha imprimível nas últimas páginas do Arquivo do Jogador.
>
> **Antes (v0.7):** **Subir de Nível** (a Ficha Ativa gera um rascunho de Nível +1; quando o Mestre aprova, ele substitui a antiga), **Duplicar**, **Exportar/Importar Ficha** em arquivo `.json` e **Fichas Offline** (guardadas só no aparelho, sem servidor, Mesa ou aprovação; até 30).
>
> **Antes (v0.6):** nova **identidade visual "Dossiê"** (papel escuro, vermelho-carimbo, números em fonte de máquina de escrever, carimbos), **Ficha compacta** (Perícias em seletor de 3 botões, Atributos alinhados) e **telas largas** (Ficha e Laboratório em 2 colunas no PC). O tema fica em `app/css/tema-dossie.css`.
>
> **Antes (v0.5):** adiciona o **Arsenal**: catálogo do capítulo 3 do livro (armas, proteções, Peças Extras, munição, consumíveis) no Inventário da Ficha, com Espaços calculados, carregador e recarga, Defesa e RD pelo colete equipado, Proficiência por Classe e **cartões de ataque** no Combate (teste, dano, crítico, Vantagem/Desvantagem, Mirar, Disparo Cadenciado, Rajada, consumo de munição).
>
> **Antes (v0.4):** adiciona a **Ficha de Personagem** (rascunhos, Fichas Ativas aprovadas pelo Mestre, barras de PV/SA/BI, rolador de dados). O Mestre aprova a Ficha, mas não vê o conteúdo dela. O Painel do Mestre completo vem depois.
>
> **Antes (v0.3):** servidor local que escolhe uma porta livre sozinho, login por usuário e senha, Laboratório com status **Offline/Local**, presença em tempo real e **Mesas**: criar (quem cria vira Mestre), código aleatório, entrar por código ou QR Code, aprovação do Mestre e limites de jogadores e de Nível. O Painel do Mestre completo e as Fichas vêm nas próximas etapas.

## Como iniciar o servidor (Windows, computador do Mestre)

1. O Node.js (versão LTS, gratuito) é a única coisa necessária. Se não estiver instalado, o `iniciar.bat` avisa e oferece instalar sozinho (ou abre o site de download). Também dá para instalar antes pelo [nodejs.org](https://nodejs.org).
2. Baixe este projeto (botão verde **Code → Download ZIP**) e extraia numa pasta.
3. Dê **dois cliques em `iniciar.bat`**.
4. Se o Windows perguntar sobre o Firewall, marque **Redes privadas** e permita.
5. O navegador abre o Laboratório. A janela preta mostra os endereços para os jogadores, como `http://192.168.0.10:3000`.

Para encerrar, feche a janela preta.

**Porta:** o servidor usa a 3000. Se ela estiver ocupada por outro programa, usa a 3001, e assim por diante até a 3010, e avisa na janela preta qual ficou valendo. Se você abrir o `iniciar.bat` duas vezes, a segunda janela avisa que o servidor já está ligado e fecha.

## Como os jogadores entram

Com o celular **na mesma rede Wi-Fi** do computador do Mestre, há dois caminhos:

- **QR Code:** no Laboratório do Mestre (conectado ao servidor), aparece o QR Code em "Convidar jogadores". É só escanear com a câmera do celular. Se o computador tiver mais de um endereço de rede, toque em outro endereço da lista quando o celular não abrir.
- **Endereço:** abra no navegador o endereço mostrado na janela preta, ou digite no campo "Servidor local" do Laboratório. Se não digitar a porta, o app procura o servidor entre as portas 3000 e 3010.

Depois de fazer login, o Laboratório mostra **Local**.

## Mesas

1. O Mestre conecta ao servidor, toca em **Criar Mesa** e escolhe nome, máximo de jogadores (2 a 9) e Nível máximo de personagem (1 a 10). Ele cai no **Painel do Mestre**, com o código da Mesa (ex.: `ABC-123`) e um QR Code.
2. O jogador escaneia o QR Code da Mesa (abre o servidor e já pede entrada) ou digita o código em **Entrar em uma Mesa**.
3. O Mestre vê o pedido no Painel e toca em **Aprovar** ou **Recusar**. Quem foi aprovado vê a Mesa em tempo real.
4. O Mestre pode gerar um novo código, mudar os limites, remover jogadores e encerrar a Mesa. O Mestre **não acessa as Fichas** dos jogadores.

## Painel do Mestre
Cada seção do Painel abre e fecha (dropdown); a barra de baixo leva a cada uma e a barra de cima lista os personagens da Mesa. O Laboratório tem **Importar Mesa** ao lado de **Criar Mesa**, e recarregar a página volta para a Mesa/Ficha em que você estava.

## Estrutura

| Pasta | O que tem |
|---|---|
| `app/` | O aplicativo (PWA): telas, estilo, service worker |
| `servidor/` | Servidor Node.js (sem dependências), gerador de QR Code e a pasta `dados/` com o que ele salva |
| `testes/` | Testes automáticos do servidor (`npm test`) |
| `ferramentas/` | Utilitários (ex.: gerar os ícones) |
| `iniciar.bat` | Inicia o servidor no Windows |

## Para quem desenvolve

- `node servidor/server.js` inicia o servidor (porta 3000, ou a de `PORTA=4000`; se ocupada, tenta as 10 seguintes).
- `npm test` roda os testes do servidor.
- Os dados ficam em `servidor/dados/*.json` e não vão para o GitHub.
- Veja `CLAUDE.md` para o contexto do projeto e as decisões já tomadas.

## Limitações conhecidas

- O login só identifica jogadores numa rede local. **Não é segurança**: as senhas ficam em texto simples no servidor.
- Navegadores só permitem instalar um PWA e guardar o app para uso offline em endereço seguro (`https://` ou `localhost`). Abrindo pelo IP do Mestre (`http://192.168...`), o app funciona como página normal, mas não fica instalado. Uma versão instalada a partir de um endereço `https://` não consegue falar com um servidor `http://` da rede local: nesse caso, abra o endereço do servidor direto no navegador. Isso será tratado numa etapa própria.
