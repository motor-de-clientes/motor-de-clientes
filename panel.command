#!/bin/bash
# Doble clic para abrir el panel del Motor de Clientes.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "No encuentro Node.js. Instálalo desde https://nodejs.org (versión 18 o más nueva) y vuelve a abrir este archivo."
  read -r -p "Presiona Enter para cerrar..." _
  exit 1
fi
node panel/servidor.mjs
echo
read -r -p "El panel se cerró. Presiona Enter para cerrar esta ventana..." _
