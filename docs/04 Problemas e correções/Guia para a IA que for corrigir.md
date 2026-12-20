# Guia para a IA que for corrigir

Volte para [[Início]]. **Cole esta nota inteira no Claude Code ou no Codex do Mac** junto com a mensagem de erro.

---

Você vai corrigir o Estúdio de animação num Mac. Antes de mudar qualquer coisa:

1. Leia `docs/03 Por dentro/Diferenças entre Windows e Mac.md` e `docs/03 Por dentro/Mapa das pastas.md`.
2. Siga `docs/04 Problemas e correções/Regras para não quebrar nada.md`.
3. Reproduza o erro com o menor comando possível ([[Comandos do terminal]]) antes de corrigir.

Como o projeto funciona:
- Servidor Node em `app/server`, interface React em `app/web` (monte com `npm --prefix app run build`).
- Cada motor em `engines/<motor>/motor.mjs`; o núcleo em `engines/nucleo.mjs`; caminhos por sistema em `engines/comum.mjs`.
- Os projetos originais em `vendor/` **não podem ser editados**: corrija no adaptador em `engines/`.
- Todo código precisa continuar funcionando no Windows. Use `process.platform` e `path.join`; nada de caminho fixo.
  Se mexer em algo só do Mac, deixe o Windows como está.
- Scripts de shell (`*.sh`, `*.command`) precisam ficar com quebra de linha LF.

Depois de corrigir:
- `npm --prefix app test` tem que passar.
- Refaça o passo que falhou do `docs/01 Instalar/Roteiro de teste no Mac.md`.
- Anote a correção em `docs/Mudanças.md` e, se for um problema que pode voltar, em
  `docs/04 Problemas e correções/Problemas comuns no Mac.md`.
- Só faça commit e push se o dono pedir.

Responda ao dono em português do Brasil, com palavras simples.
