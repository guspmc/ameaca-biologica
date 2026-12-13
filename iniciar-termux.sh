#!/usr/bin/env bash
# Inicia o servidor do Laboratório (Ameaça Biológica) no Android, dentro do app Termux.
# EXPERIMENTAL: ainda não testado em aparelho real. Guia: GUIA-ANDROID.md
# Uso (no Termux, dentro da pasta do projeto):  bash iniciar-termux.sh
cd "$(dirname "$(readlink -f "$0")")" || exit 1

# Situação do Node.js: 0 = bom; 1 = não instalado; 2 = instalado, mas não executa (mostra o erro real);
# 3 = versão antiga demais.
situacao_node() {
  local caminho saida v
  caminho="$(command -v node 2>/dev/null)" || return 1
  if ! saida="$(node --version 2>&1)"; then
    echo " O Node.js está em $caminho, mas não executou. Mensagem do sistema:"
    echo "   $saida"
    return 2
  fi
  v="${saida#v}"; v="${v%%.*}"
  if ! [[ "$v" =~ ^[0-9]+$ ]]; then
    echo " Resposta inesperada de \"node --version\" ($caminho):"
    echo "   $saida"
    return 2
  fi
  if [ "$v" -lt 18 ]; then
    echo " O Node.js em $caminho é antigo ($saida); é preciso a versão 18 ou mais nova."
    return 3
  fi
  echo " Node.js $saida encontrado em $caminho."
  return 0
}

# O Termux não usa sudo: o Node.js vem do próprio gerenciador de pacotes dele (pkg).
situacao_node; estado=$?
if [ "$estado" -ne 0 ]; then
  echo
  if ! command -v pkg >/dev/null 2>&1; then
    echo " Este script é para o app Termux (comando \"pkg\" não encontrado)."
    echo " No computador, use o iniciar.sh (Linux) ou o iniciar.bat (Windows)."
    exit 1
  fi
  if [ "$estado" -eq 2 ]; then
    echo " Isso costuma acontecer quando os pacotes do Termux estão desatualizados"
    echo " (o Node.js precisa de bibliotecas mais novas). A solução é atualizar tudo."
    read -r -p " Rodar \"pkg upgrade\" e reinstalar o Node.js agora? [s/N] " resposta
  else
    read -r -p " Instalar agora com \"pkg install nodejs-lts\"? [s/N] " resposta
  fi
  case "$resposta" in
    s|S|sim|SIM)
      pkg update -y && pkg upgrade -y && pkg install -y nodejs-lts ;;
  esac
  hash -r
  situacao_node; estado=$?
  if [ "$estado" -ne 0 ]; then
    echo
    echo " Ainda não deu certo. Envie ao desenvolvedor as linhas acima e o resultado de:"
    echo "   echo \$PREFIX; uname -m; pkg --version; node --version"
    echo " Se o erro citar \"CANNOT LINK EXECUTABLE\" ou uma biblioteca (libicu...), tente:"
    echo "   termux-change-repo   (escolha outro espelho) e depois   pkg upgrade -y"
    exit 1
  fi
fi

# O script precisa estar DENTRO da pasta do projeto (ao lado da pasta "servidor").
# Se ele estiver solto (ex.: só o arquivo copiado para Downloads), oferece baixar o projeto inteiro.
if [ ! -f servidor/server.js ]; then
  DESTINO="$HOME/ameaca-biologica"
  echo
  echo " Não encontrei a pasta \"servidor\" ao lado deste script ($(pwd))."
  echo " O script precisa ficar dentro da pasta completa do projeto."
  if [ -f "$DESTINO/servidor/server.js" ]; then
    echo " Encontrei o projeto em $DESTINO e vou usá-lo."
    cd "$DESTINO" || exit 1
  else
    if ! command -v git >/dev/null 2>&1; then
      read -r -p " Instalar o git (pkg install git) para baixar o projeto? [s/N] " resposta
      case "$resposta" in s|S|sim|SIM) pkg install -y git ;; esac
    fi
    if command -v git >/dev/null 2>&1; then
      read -r -p " Baixar o projeto para $DESTINO agora? (precisa de internet) [s/N] " resposta
      case "$resposta" in
        s|S|sim|SIM)
          git clone https://github.com/guspmc/ameaca-biologica "$DESTINO" && cd "$DESTINO" || exit 1 ;;
      esac
    fi
    if [ ! -f servidor/server.js ]; then
      echo
      echo " Sem o projeto não dá para iniciar. Baixe com:"
      echo "   git clone https://github.com/guspmc/ameaca-biologica ~/ameaca-biologica"
      echo "   cd ~/ameaca-biologica && bash iniciar-termux.sh"
      exit 1
    fi
  fi
  echo " Usando o projeto em $(pwd)."
fi

# Evita que o Android suspenda o Termux com a tela apagada (precisa do pacote termux-tools).
if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock 2>/dev/null && echo " Termux mantido acordado (wake lock)."
fi

echo
echo " Iniciando o servidor do Laboratório..."
echo " Para encerrar, volte ao Termux e pressione Ctrl+C (ou feche a sessão)."

# ABRIR_NAVEGADOR=1 usa o termux-open-url para abrir o navegador do celular.
export ABRIR_NAVEGADOR=1
node servidor/server.js

command -v termux-wake-unlock >/dev/null 2>&1 && termux-wake-unlock 2>/dev/null
echo
echo " O servidor foi encerrado."
