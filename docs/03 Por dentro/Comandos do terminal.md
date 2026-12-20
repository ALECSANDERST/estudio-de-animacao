# Comandos do terminal

Volte para [[Início]]. Rode dentro da pasta do Estúdio. `P` é a pasta do projeto (ex.: `projects/meu-video`).

| Comando | O que faz |
|---|---|
| `node estudio.mjs motores` | lista motores e estilos |
| `node estudio.mjs projetos` | lista projetos |
| `node estudio.mjs novo --motor M --estilo E --titulo T [--formato 9:16] [--ideia ...]` | cria projeto |
| `node estudio.mjs voz P` | grava a narração |
| `node estudio.mjs som P` | música e efeitos |
| `node estudio.mjs quadros P 1,2,3` | fotos de momentos (em segundos) |
| `node estudio.mjs desenhos P [cena.png ...]` | desenhos pelo Codex ([[Desenhos pelo Codex]]) |
| `node estudio.mjs previa P [segundos]` | prévia do começo |
| `node estudio.mjs render P [--alta]` | vídeo completo |
| `node estudio.mjs conferir P` | relatório de qualidade |
| `node estudio.mjs atualizar [--aplicar]` | [[Atualizar os projetos originais]] |

Para quem mexe no código:

```bash
npm --prefix app run build
npm --prefix app test
```
