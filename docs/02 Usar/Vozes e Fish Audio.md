# Vozes e Fish Audio

Volte para [[Início]].

## Vozes grátis
45 vozes da Microsoft (edge-tts) em 22 sotaques: português do Brasil e de Portugal, inglês dos EUA, Reino Unido,
Austrália, Índia, espanhol da Espanha, México, Argentina, Colômbia, francês, alemão, italiano e outros. Não precisam
de cadastro. O sotaque vem da voz escolhida: o agente escreve as falas com o jeito de falar daquele país.

## Fish Audio (opcional, pago)
Vozes mais naturais. Em **Configurações > Vozes do Fish Audio**:
1. cole a chave (https://fish.audio/app/api-keys/);
2. escolha "Jeito de falar": Drama 3 (mais emoção) ou S2.1 Pro (mais contida);
3. procure e adicione vozes;
4. em **Novo vídeo**, escolha **Fish Audio** em "Voz da narração".

Onde fica guardado:
- A chave fica só no computador, em `~/.estudio-animacao/ajustes.json` (fora da pasta do Estúdio). Não vai para o GitHub
  e os agentes não leem.
- Se existir `~/.fish_audio/chave.txt`, o Estúdio oferece usá-la com um clique.
- Cada frase gerada fica em `.cache/fish`. Gerar a mesma fala de novo não gasta saldo.

> [!note] No Mac
> A chave do Windows não vem junto. Cole a chave de novo em Configurações no Mac.

## Efeitos sonoros (SFX)
São automáticos: o motor escolhe e põe os efeitos e a música. Os do boneco palito vêm do acervo Kenney (CC0); os dos
motores 3D são gerados por código.
