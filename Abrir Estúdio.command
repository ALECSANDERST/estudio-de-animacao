#!/bin/bash
# Mac: dois cliques aqui ligam o Estúdio e abrem o navegador. Para desligar, feche esta janela.
cd "$(dirname "$0")"
for b in /opt/homebrew/bin /usr/local/bin "$HOME/.local/bin"; do [ -d "$b" ] && PATH="$b:$PATH"; done
export PATH
if ! command -v node >/dev/null 2>&1; then echo "Falta o Node.js. Rode primeiro o Instalar.command."; read -n 1 -s -r; exit 1; fi
[ -f app/web/dist/index.html ] || npm --prefix app run build
(sleep 2; open "http://127.0.0.1:4173") &
echo ""
echo "  O estúdio está ligado. Deixe esta janela aberta enquanto usa."
echo "  Para desligar, feche esta janela."
echo ""
node app/server/index.mjs
