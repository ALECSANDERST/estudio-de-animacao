#!/bin/bash
# Mac: dois cliques aqui instalam o Estúdio (o mesmo que rodar ./instalar.sh no Terminal)
cd "$(dirname "$0")"
bash ./instalar.sh
echo ""
read -n 1 -s -r -p "Aperte qualquer tecla para fechar esta janela."
