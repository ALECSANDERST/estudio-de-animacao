# Estúdio de animação

Junta três projetos abertos num só lugar, com chat para o **Claude Code** e o **Codex** produzirem os vídeos:

- [doorlessai/stickman-video-director](https://github.com/doorlessai/stickman-video-director): 20 estilos de boneco palito
- [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts): curta com bonecos 2D num cenário 3D
- [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills): a Maquete 3D, com os modelos Diorama, Pátio realista, Palácio e Trilho

## Instalar (Windows)

1. Tenha instalados Git, Node.js 20+, uv e ffmpeg. Se faltar algum, o instalador diz o comando para instalar.
2. Baixe com os projetos originais juntos:

```powershell
git clone --recurse-submodules https://github.com/ALECSANDERST/estudio-de-animacao.git
```

3. Dentro da pasta, dê dois cliques em **Instalar.cmd** (leva alguns minutos).
4. Para o chat funcionar, entre uma vez no Claude Code e/ou no Codex pelo terminal (`claude` e `codex login`).

## Instalar (Mac, inclusive Mac mini M4)

Funciona em qualquer Mac com chip Apple (M1 a M4) ou Intel, com macOS recente.

1. Instale o [Homebrew](https://brew.sh) e, no Terminal, as ferramentas:

```bash
xcode-select --install
brew install node uv ffmpeg
```

2. Baixe com os projetos originais juntos:

```bash
git clone --recurse-submodules https://github.com/ALECSANDERST/estudio-de-animacao.git
```

3. Dentro da pasta, dê dois cliques em **Instalar.command** (leva alguns minutos). Se o Mac disser que não pode abrir,
   clique com o botão direito no arquivo, escolha **Abrir** e confirme. Também dá para rodar `./instalar.sh` no Terminal.
4. Para o chat funcionar, entre uma vez no Claude Code e/ou no Codex pelo Terminal (`claude` e `codex login`).

Cada mudança enviada ao GitHub é testada sozinha num Mac com chip Apple (aba **Actions**, "Teste no Mac"): o teste instala
tudo e faz vídeos com os três motores.

## Usar

1. Dê dois cliques em **Abrir Estúdio.cmd** (Windows) ou **Abrir Estúdio.command** (Mac). A janela que abre é o motor:
   deixe-a aberta enquanto usa.
2. Escolha um estilo, conte a ideia e clique em **Criar e pedir o roteiro**.
3. Aprove o roteiro na conversa. Depois peça mudanças em português mesmo.

Os vídeos ficam em `projects/<nome do projeto>/saida`.

## Vozes do Fish Audio (opcional)

As vozes grátis (Microsoft) funcionam sem cadastro. Para vozes mais naturais, abra **Configurações** e cole a chave do
[Fish Audio](https://fish.audio/app/api-keys/). Ali você também escolhe as vozes e vê o saldo. Na hora de criar o vídeo,
escolha **Fish Audio** em "Voz da narração".

- A chave fica só neste computador, em `%USERPROFILE%\.estudio-animacao\ajustes.json`. Ela fica fora da pasta do
  estúdio, então não vai para o GitHub e os agentes não leem.
- Se a chave já estiver em `%USERPROFILE%\.fish_audio\chave.txt`, o estúdio oferece usá-la com um clique.
- Cada frase gerada fica guardada em `.cache/fish`. Gerar a mesma fala de novo não gasta saldo.
- O Fish não informa o tempo de cada palavra. O estúdio estima esse tempo dentro de cada frase; a frase inteira entra no tempo certo.

## Desenhos feitos pelo Codex

Nos estilos "Desenhados por IA" (Traço mínimo, Desenho colorido, Suspense, Apresentador, Meme, Mitologia), o agente
escreve `desenhos.json` com os pedidos e roda `node estudio.mjs desenhos .`. O Codex gera cada imagem com o login do
ChatGPT deste computador, sem chave de API, e as imagens ficam em `desenhos/`.

- Primeiro sai uma ficha de cada personagem, que serve de modelo para as cenas. É isso que mantém o personagem igual.
- Só é gerado de novo o que mudou. Para refazer uma imagem: `node estudio.mjs desenhos . cena03.png`.
- Cada imagem gasta um pouco do limite do plano do ChatGPT. Precisa do Codex conectado (pela conversa de um projeto).

## O que cada grupo de estilos precisa

| Grupo | Sai pronto do PC? |
|---|---|
| Curta 3D, Diorama, Pátio realista, Palácio, Trilho, Lousa, Teatro de pixel, TV retrô, Cotidiano | Sim |
| Traço mínimo, Desenho colorido, Suspense, Apresentador, Meme, Mitologia | Sim, com o Codex conectado (ele desenha as cenas) |
| Os dez estilos A1 a A10 | Só depois de anexar clipes feitos num gerador de vídeo, como o Google Flow |

## Como está organizado

```
vendor/    os três projetos originais, intocados, como submódulos do git (por isso dá para atualizar)
engines/   adaptadores: um motor.mjs por projeto original + o núcleo comum
shared/    narração comum a todos os motores
app/       servidor local (server/) e interface (web/)
projects/  seus vídeos, uma pasta por projeto (os removidos ficam em projects/.lixeira)
.python/ .venv/ .bin/   Python, bibliotecas e ffmpeg próprios do estúdio: não apague.
           Ficam aqui dentro porque a área restrita do Codex não enxerga os do Windows
estudio.mjs   os mesmos comandos, pelo terminal
instalar.ps1  prepara tudo num computador novo (Instalar.cmd chama ele)
```

Motor novo: crie `engines/<nome>/motor.mjs` com `id, nome, estilos, criar, comando, instrucoes, env` e registre em `engines/index.mjs`. A interface e os dois agentes passam a enxergá-lo sozinhos.

## Sobre a Maquete 3D

- Usa o mesmo motor de desenho da Curta 3D (`engines/cartoon3d`): nada a mais para instalar.
- O céu que ilumina o Diorama e o Pátio realista é gerado aqui por `engines/shorts3d/ceu.py`. O autor usava uma foto de céu da Poly Haven (CC0), que não vem no repositório.
- O Trilho marca cada cena numa palavra da narração. O texto original desse exemplo não veio no repositório, então o exemplo abre com palavras de mentira até o seu roteiro ter voz.
- Ficaram de fora as partes de **Minecraft** desse repositório: elas exigem o Minecraft Java Edition instalado (as texturas saem do seu próprio jogo), e o motor delas tem um pacote com falha de segurança conhecida (cross-spawn) que precisa ser corrigido antes de instalar.

## Atualizar os motores

Na interface: **Motores e licenças > Procurar atualizações**. Pelo terminal:

```powershell
node estudio.mjs atualizar --aplicar
```

## Mexeu no código?

```powershell
npm --prefix app run build
```

```powershell
npm --prefix app test
```

Licenças: veja [LICENCAS.md](LICENCAS.md).
