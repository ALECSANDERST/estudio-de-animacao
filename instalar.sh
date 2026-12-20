#!/bin/bash
# Prepara o Estúdio num Mac (Apple Silicon M1 a M4 ou Intel) ou no Linux. Pode rodar de novo: o que já existe é mantido.
# Precisa de: Git, Node.js 20 ou mais novo, uv (gerenciador de Python) e ffmpeg. No Mac, todos saem do Homebrew.
set -euo pipefail
cd "$(dirname "$0")"
# o Terminal aberto por dois cliques nem sempre conhece o Homebrew
for b in /opt/homebrew/bin /usr/local/bin "$HOME/.local/bin"; do [ -d "$b" ] && PATH="$b:$PATH"; done
export PATH

falta() {
  echo ""
  echo "Falta o $1. Instale com:  $2"
  if [ "$(uname)" = "Darwin" ] && ! command -v brew >/dev/null 2>&1; then
    echo "(Antes, instale o Homebrew: abra https://brew.sh e copie o comando que aparece lá.)"
  fi
  echo "Depois rode este instalador de novo."
  exit 1
}
if [ "$(uname)" = "Darwin" ]; then
  command -v git >/dev/null 2>&1 || falta "Git" "xcode-select --install"
  command -v node >/dev/null 2>&1 || falta "Node.js" "brew install node"
  command -v uv >/dev/null 2>&1 || falta "uv" "brew install uv"
  command -v ffmpeg >/dev/null 2>&1 || falta "ffmpeg" "brew install ffmpeg"
else
  for p in git node uv ffmpeg; do command -v $p >/dev/null 2>&1 || falta "$p" "o gerenciador de pacotes do seu Linux (uv: curl -LsSf https://astral.sh/uv/install.sh | sh)"; done
fi
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || falta "Node.js 20 ou mais novo" "brew upgrade node"

echo "1/4 Baixando os três projetos originais (vendor/)"
git submodule update --init

echo "2/4 Python próprio do estúdio (.venv)"
[ -x .venv/bin/python3 ] || uv venv .venv --python 3.12
uv pip install --python .venv/bin/python3 -r requirements.txt

echo "3/4 ffmpeg (.bin)"
mkdir -p .bin
for f in ffmpeg ffprobe; do ln -sf "$(command -v $f)" ".bin/$f"; done

echo "4/4 Bibliotecas da interface e do motor 3D (pode levar alguns minutos)"
npm ci --prefix app
npm ci --prefix engines/cartoon3d
npm --prefix app run build
chmod +x "Abrir Estúdio.command" Instalar.command instalar.sh 2>/dev/null || true

echo ""
echo "Pronto. Dê dois cliques em 'Abrir Estúdio.command'."
echo "Para o chat funcionar, entre uma vez no Claude Code (claude) e/ou no Codex (codex login) pelo Terminal."
