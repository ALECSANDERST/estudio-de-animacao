# Instalar no Windows

Volte para [[Início]].

1. Tenha Git, Node.js 20+, uv e ffmpeg. Se faltar algum, o instalador diz o comando `winget` para instalar.
2. Baixe:

```powershell
git clone --recurse-submodules https://github.com/ALECSANDERST/estudio-de-animacao.git
```

3. Dê dois cliques em **Instalar.cmd** (ele roda `instalar.ps1`).
4. Entre uma vez no Claude Code (`claude`) e/ou clique em **Entrar no Codex** na conversa de um projeto.
5. Para usar, dê dois cliques em **Abrir Estúdio.cmd**.

No Windows o Python fica copiado em `.python/` e o ffmpeg em `.bin/`, porque a área restrita do Codex não enxerga
programas instalados em AppData. Veja [[Diferenças entre Windows e Mac]].
