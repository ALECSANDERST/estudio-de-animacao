# Chat e autorizações

Volte para [[Início]].

## Agentes
- **Claude Code**: modelos Opus 5.5, Fable 5.2, Sonnet 5.5, Haiku 5.5 ou o padrão; esforço de Baixo a Máximo.
- **Codex**: os modelos que a sua conta pode usar (lidos de `~/.codex/models_cache.json`).

Os padrões ficam em **Configurações > Chat com os agentes**.

## Autorização (Claude Code)
| Opção | O que faz |
|---|---|
| Tudo no automático | Depois de aprovar o roteiro, faz tudo sem perguntar. Só não mexe fora da pasta do projeto. |
| Programas de vídeo livres | Libera Python, Node e ffmpeg dentro do projeto; o resto pergunta. |
| Perguntar antes | Pergunta tudo que não for leitura ou comando do Estúdio. |

O Codex sempre trabalha sem perguntar, numa área que só deixa gravar dentro do projeto.

As regras estão em `app/server/agentes.mjs` e são testadas por `npm --prefix app test`. No Mac, caminhos como
`/Users/...` ou `/etc/...` fora do Estúdio são barrados ([[Diferenças entre Windows e Mac]]).
