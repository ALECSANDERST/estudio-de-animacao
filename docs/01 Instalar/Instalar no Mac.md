# Instalar no Mac

Volte para [[Início]]. Serve para o Mac mini M4 e para qualquer Mac com chip Apple (M1 a M4) ou Intel, com macOS 13 ou mais novo.

## 1. Ferramentas (uma vez só)

Abra o **Terminal** (Cmd + Espaço, digite Terminal) e rode, um por vez:

```bash
xcode-select --install
```

Instale o Homebrew pelo comando que aparece em https://brew.sh. Ao terminar, ele mostra duas linhas começando com `echo`:
rode as duas. Depois:

```bash
brew install node uv ffmpeg
```

## 2. Baixar o Estúdio

Use o `git clone`. **Não baixe o ZIP do GitHub**: o ZIP perde a permissão de abrir com dois cliques e vem sem os três
projetos originais.

```bash
cd ~/Documents
git clone --recurse-submodules https://github.com/ALECSANDERST/estudio-de-animacao.git
cd estudio-de-animacao
```

## 3. Instalar

Dê dois cliques em **Instalar.command**, ou rode no Terminal:

```bash
./instalar.sh
```

Leva alguns minutos. O instalador:
1. confere se Git, Node.js 20+, uv e ffmpeg estão instalados e diz o comando que falta;
2. baixa os três projetos originais em `vendor/`;
3. cria o Python próprio do estúdio em `.venv/`;
4. liga o ffmpeg em `.bin/`;
5. instala as bibliotecas e monta a interface.

Pode rodar de novo quando quiser: o que já existe é mantido.

> [!warning] Se o Mac disser que não pode abrir o arquivo
> Clique com o botão direito no `.command`, escolha **Abrir** e confirme. Ou use `./instalar.sh` no Terminal.

## 4. Entrar nos agentes do chat

- **Codex**: pelo próprio Estúdio. Na conversa de um projeto, escolha Codex e clique em **Entrar no Codex**. Abre a página oficial da
  OpenAI e a senha é digitada lá.
- **Claude Code**: instale e entre uma vez:

```bash
npm install -g @anthropic-ai/claude-code
```

```bash
claude
```

## 5. Abrir

Dê dois cliques em **Abrir Estúdio.command**. O navegador abre sozinho em http://127.0.0.1:4173. Deixe a janela do
Terminal aberta enquanto usa. Para desligar, feche essa janela.

Próximo passo: [[Roteiro de teste no Mac]]. Algo deu errado? Veja [[Problemas comuns no Mac]].
