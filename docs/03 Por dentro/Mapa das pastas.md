# Mapa das pastas

Volte para [[Início]].

```
estudio-de-animacao/
├── Abrir Estúdio.cmd / .command   abre o Estúdio (Windows / Mac)
├── Instalar.cmd / .command        instala (Windows / Mac)
├── instalar.ps1 / instalar.sh     o instalador de verdade (Windows / Mac e Linux)
├── estudio.mjs                    os mesmos comandos da interface, pelo terminal
├── requirements.txt               bibliotecas Python
├── app/
│   ├── server/                    servidor local (porta 4173) e ponte com os agentes
│   │   ├── index.mjs              rotas da interface, Fish Audio, arquivos
│   │   ├── agentes.mjs            Claude Code e Codex, regras de autorização
│   │   └── agentes.test.mjs       testes das regras
│   └── web/src/                   interface (React + Tailwind)
├── engines/                       adaptadores dos motores
│   ├── nucleo.mjs                 cria projetos, monta as instruções do agente, roda tarefas
│   ├── comum.mjs                  caminhos do Python e do ffmpeg em cada sistema
│   ├── ajustes.mjs                configurações (Fish Audio)
│   ├── desenhos.mjs               desenhos pelo Codex
│   ├── stickman/  cartoon3d/  shorts3d/   um motor.mjs por projeto original
├── shared/voz.py                  narração (edge-tts e Fish Audio)
├── vendor/                        os 3 projetos originais, intocados (submódulos git)
├── docs/                          esta documentação (cofre do Obsidian)
└── .github/workflows/mac.yml      [[Teste automático no Mac]]
```

## Criadas pelo instalador (não vão para o GitHub)

| Pasta | O que é | Pode apagar? |
|---|---|---|
| `.venv/` | Python e bibliotecas do Estúdio | Sim, e rode o instalador de novo |
| `.python/` | só no Windows: cópia do Python | Sim, e rode o instalador de novo |
| `.bin/` | ffmpeg e ffprobe (no Mac, atalhos para os do Homebrew) | Sim, e rode o instalador de novo |
| `node_modules/` | bibliotecas do Node | Sim, e rode o instalador de novo |
| `app/web/dist/` | a interface montada | Sim, ela é montada de novo ao abrir |
| `.cache/` | amostras de voz, falas do Fish | Sim, mas falas do Fish serão pagas de novo |
| `projects/` | **os seus vídeos** | **Não** |

## Fora da pasta
- `~/.estudio-animacao/ajustes.json`: chave e vozes do Fish Audio ([[Vozes e Fish Audio]]).
- `~/.codex/`: login e imagens do Codex. `~/.claude/`: login do Claude Code.
