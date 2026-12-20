# Desenhos pelo Codex

Volte para [[Início]]. Vale para os estilos "Desenhados por IA" ([[Estilos e motores]]).

## Como funciona
1. Você aprova o roteiro.
2. O agente escreve `desenhos.json` com um pedido por imagem. A primeira é a **ficha do personagem**.
3. `node estudio.mjs desenhos .` pede cada imagem ao Codex, 3 de cada vez (cerca de 20 s cada). As cenas usam a ficha
   como modelo, por isso o personagem sai igual.
4. As imagens ficam em `desenhos/`. O agente confere, refaz as ruins e anima.

Também dá para clicar em **Gerar desenhos** na tela do projeto.

## Regras
- Usa o login do ChatGPT do computador (sem chave de API). Cada imagem gasta um pouco do limite do plano.
- Só gera de novo o que mudou. Para refazer uma: `node estudio.mjs desenhos . cena03.png`.
- O programa está em `engines/desenhos.mjs`. As imagens que o Codex gera ficam primeiro em
  `~/.codex/generated_images/` e são copiadas para o projeto.

> [!warning] Ponto ainda não testado
> Quando o **próprio Codex** é o agente do chat, ele roda numa área restrita e talvez não consiga chamar outro Codex.
> Para isso as instruções mandam ele usar a geração de imagem dele mesmo e copiar para `desenhos/`. Com o Claude Code
> como agente funciona direto.
