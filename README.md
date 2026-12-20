# Estúdio de animação

Junta três projetos abertos num só lugar, com chat para o **Claude Code** e o **Codex** produzirem os vídeos.
Funciona no **Windows** e no **Mac** (chip Apple M1 a M4, como o Mac mini M4, ou Intel).

- [doorlessai/stickman-video-director](https://github.com/doorlessai/stickman-video-director): 20 estilos de boneco palito
- [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts): curta com bonecos 2D num cenário 3D
- [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills): a Maquete 3D, com os modelos Diorama, Pátio realista, Palácio e Trilho

## Documentação

Tudo está em [`docs/`](docs/Início.md), organizado como um cofre do **Obsidian** (abra a pasta `docs` com
**Abrir pasta como cofre**). Comece por [Início](docs/Início.md).

| Quero... | Nota |
|---|---|
| Instalar no Mac | [Instalar no Mac](docs/01%20Instalar/Instalar%20no%20Mac.md) |
| Instalar no Windows | [Instalar no Windows](docs/01%20Instalar/Instalar%20no%20Windows.md) |
| Testar no Mac depois de instalar | [Roteiro de teste no Mac](docs/01%20Instalar/Roteiro%20de%20teste%20no%20Mac.md) |
| Usar o Estúdio | [Como usar](docs/02%20Usar/Como%20usar.md) |
| Resolver um problema | [Problemas comuns no Mac](docs/04%20Problemas%20e%20corre%C3%A7%C3%B5es/Problemas%20comuns%20no%20Mac.md) |
| Pedir a uma IA para corrigir | [Guia para a IA que for corrigir](docs/04%20Problemas%20e%20corre%C3%A7%C3%B5es/Guia%20para%20a%20IA%20que%20for%20corrigir.md) |

## Instalar em resumo

```bash
git clone --recurse-submodules https://github.com/ALECSANDERST/estudio-de-animacao.git
```

- **Mac**: `brew install node uv ffmpeg`, depois dois cliques em **Instalar.command** e, para usar, em
  **Abrir Estúdio.command**.
- **Windows**: dois cliques em **Instalar.cmd** e, para usar, em **Abrir Estúdio.cmd**.

Baixe com `git clone`, não pelo ZIP: o ZIP vem sem os três projetos originais.

## Para quem mexe no código

```bash
npm --prefix app run build
npm --prefix app test
```

Antes de mudar algo, leia [Regras para não quebrar nada](docs/04%20Problemas%20e%20corre%C3%A7%C3%B5es/Regras%20para%20n%C3%A3o%20quebrar%20nada.md).
Licenças: [LICENCAS.md](LICENCAS.md).
