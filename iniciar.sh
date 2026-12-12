#!/usr/bin/env bash
# Inicia o servidor do Laboratório (Ameaça Biológica) no Linux — equivalente ao iniciar.bat.
# Uso: ./iniciar.sh   (ou:  bash iniciar.sh)
cd "$(dirname "$(readlink -f "$0")")" || exit 1

# Confere (e, se faltar, oferece instalar) o Node.js antes de abrir o servidor.
if ! bash ./verificar-dependencias.sh; then
  echo
  read -r -p " Pressione Enter para sair..." _ 2>/dev/null
  exit 1
fi

echo
echo " Iniciando o servidor do Laboratório..."
echo " Para encerrar, feche este terminal ou pressione Ctrl+C."

# O servidor escolhe uma porta livre (3000 ou a próxima) e abre o navegador nela (xdg-open).
export ABRIR_NAVEGADOR=1
node servidor/server.js

echo
echo " O servidor foi encerrado."
