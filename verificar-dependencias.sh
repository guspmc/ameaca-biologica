#!/usr/bin/env bash
# Confere se este computador pode ser o servidor do Laboratório (só precisa do Node.js 18 ou mais novo).
# Se faltar, oferece instalar pelo gerenciador de pacotes da distribuição ou mostra o site oficial.
# Pode ser executado sozinho ou chamado pelo iniciar.sh. Retorna 0 = tudo certo, 1 = falta Node.js.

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
  if [ "$v" -ge 18 ]; then return 0; fi
  echo " O Node.js instalado é muito antigo (v$v); é preciso a versão 18 ou mais nova."
  return 1
}

pronto() {
  echo " Node.js $(node --version) encontrado. Tudo certo para ser o servidor."
  exit 0
}

if node_ok; then pronto; fi

echo
echo " ==== Falta o Node.js (versão 18 ou mais nova) neste computador ===="
echo " O Laboratório usa o Node.js (gratuito) para funcionar como servidor."
echo

# Descobre o gerenciador de pacotes e o comando de instalação.
instalar=""
if command -v apt-get >/dev/null 2>&1; then instalar="apt-get install -y nodejs npm"; atualizar="apt-get update"
elif command -v dnf >/dev/null 2>&1; then instalar="dnf install -y nodejs"
elif command -v pacman >/dev/null 2>&1; then instalar="pacman -S --noconfirm nodejs npm"
elif command -v zypper >/dev/null 2>&1; then instalar="zypper install -y nodejs npm"
fi

if [ -n "$instalar" ] && [ -t 0 ]; then
  prefixo=""
  if [ "$(id -u)" -ne 0 ]; then
    if command -v sudo >/dev/null 2>&1; then prefixo="sudo"; else instalar=""; fi
  fi
fi

if [ -n "$instalar" ] && [ -t 0 ]; then
  read -r -p " Instalar o Node.js agora com: $prefixo $instalar ? [s/N] " resp
  if [[ "$resp" =~ ^[sSyY]$ ]]; then
    echo
    echo " Instalando o Node.js. A senha de administrador pode ser pedida..."
    if [ -n "${atualizar:-}" ]; then $prefixo $atualizar; fi
    $prefixo $instalar
    if node_ok; then echo; echo " Node.js instalado com sucesso."; pronto; fi
    echo
    echo " Não foi possível concluir a instalação automática (algumas distribuições trazem uma versão antiga)."
  fi
fi

echo
echo " Instale a versão LTS pelo site oficial e depois execute este arquivo de novo:"
echo "     https://nodejs.org/pt/download"
echo " (Dica: o site oferece o gerenciador de versões nvm e pacotes para as principais distribuições.)"
exit 1
