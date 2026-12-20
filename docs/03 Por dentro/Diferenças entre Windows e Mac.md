# Diferenças entre Windows e Mac

Volte para [[Início]]. O código é o mesmo; só estes pontos mudam conforme o sistema.

| Ponto | Windows | Mac | Onde no código |
|---|---|---|---|
| Instalar | `Instalar.cmd` → `instalar.ps1` | `Instalar.command` → `instalar.sh` | raiz |
| Abrir | `Abrir Estúdio.cmd` | `Abrir Estúdio.command` | raiz |
| Python | `.venv/Scripts/python3.exe` (cópia em `.python/`) | `.venv/bin/python3` | `engines/comum.mjs` |
| `sleep` e outros comandos | vêm do Git for Windows | já vêm no Mac | `engines/comum.mjs`, `shared/voz.py` |
| Abrir a pasta dos vídeos | Explorer | Finder (`open`) | `app/server/index.mjs` |
| Parar uma geração | `taskkill /T` | encerra o grupo do processo | `engines/nucleo.mjs`, `app/server/agentes.mjs` |
| Caminhos barrados no modo automático | `C:\...` e `/c/...` | qualquer `/...` fora do Estúdio | `app/server/agentes.mjs` |
| Codex dos desenhos | `codex.exe` | `node .../codex.js` (escolhe M ou Intel) | `engines/desenhos.mjs` |
| Navegador do render 3D | Chrome, Brave ou Edge instalados | Chrome, Brave ou Edge em `/Applications`; se não houver, o Remotion baixa um | `engines/cartoon3d/scripts/render.mjs` |
| Núcleos do render 3D | até 4 | até 4, nunca mais que o Mac tem | `engines/cartoon3d/scripts/render.mjs` |
| Quebra de linha dos scripts | CRLF (`.cmd`, `.ps1`) | LF (`.sh`, `.command`) | `.gitattributes` |

As bibliotecas do Node já trazem as versões para Mac com chip Apple e Intel (`package-lock.json`).
