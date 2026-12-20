# Como as peças conversam

Volte para [[Início]].

```
navegador  ⇄  app/server/index.mjs  ⇄  agente (Claude Code ou Codex)
                     │                         │
                     └── engines/nucleo.mjs ◀──┘  (o agente roda "node estudio.mjs render ." etc.)
                              │
                     engines/<motor>/motor.mjs  →  Python (.venv) / Remotion / ffmpeg  →  projects/<id>/saida
```

1. **Criar projeto**: `nucleo.criarProjeto` faz a pasta `projects/<id>`, copia o modelo do motor e escreve o
   `AGENTS.md` (e `CLAUDE.md`) com as instruções para o agente: estilo, voz, comandos e regras.
2. **Conversa**: `agentes.mjs` abre o Claude Code (Agent SDK) ou o Codex (Codex SDK) dentro da pasta do projeto.
   Cada passo vira uma linha em português na interface.
3. **Tarefas** (voz, som, desenhos, prévia, render, conferir): `nucleo.planejar` monta os comandos e `nucleo.executar`
   roda e manda o progresso para a interface.
4. **Arquivos novos** aparecem sozinhos: o servidor vigia as pastas `saida`, `quadros`, `desenhos`, `anexos` e
   `conferencia`.

Motor novo: crie `engines/<nome>/motor.mjs` com `id, nome, estilos, criar, comando, instrucoes, env` e registre em
`engines/index.mjs`. A interface e os dois agentes passam a enxergá-lo sozinhos.
