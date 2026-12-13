#!/usr/bin/env bash
# Inicia o servidor do Laboratório (Ameaça Biológica) no Android, dentro do app Termux.
# EXPERIMENTAL: ainda não testado em aparelho real. Guia: GUIA-ANDROID.md
# Uso (no Termux, dentro da pasta do projeto):  bash iniciar-termux.sh
cd "$(dirname "$(readlink -f "$0")")" || exit 1

versao_do_node() {
  command -v node >/dev/null 2>&1 || return 1
  local v
  v="$(node --version 2>/dev/null)"
  v="${v#v}"; v="${v%%.*}"
  [[ "$v" =~ ^[0-9]+$ ]] || return 1
  echo "$v"
}

node_ok() {
  local v
  v="$(versao_do_node)" || return 1
  [ "$v" -ge 18 ]
}

# O Termux não usa sudo: o Node.js vem do próprio gerenciador de pacotes dele (pkg).
if ! node_ok; then
  echo
  echo " O Node.js (versão 18 ou mais nova) não foi encontrado."
  if command -v pkg >/dev/null 2>&1; then
    read -r -p " Instalar agora com \"pkg install nodejs-lts\"? [s/N] " resposta
    case "$resposta" in
      s|S|sim|SIM)
        pkg update -y && pkg install -y nodejs-lts ;;
    esac
  else
    echo " Este script é para o app Termux (comando \"pkg\" não encontrado)."
    echo " No computador, use o iniciar.sh (Linux) ou o iniciar.bat (Windows)."
  fi
  if ! node_ok; then
    echo
    echo " Sem o Node.js não dá para iniciar. Instale com:  pkg install nodejs-lts"
    exit 1
  fi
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
