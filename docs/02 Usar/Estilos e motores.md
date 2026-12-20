# Estilos e motores

Volte para [[Início]]. São 3 motores, cada um vindo de um projeto aberto do GitHub ([[Atualizar os projetos originais]]).

| Motor | Projeto original | Estilos |
|---|---|---|
| Curta 3D (`cartoon3d`) | mromidev/claude-animated-shorts | C3D Curta 3D |
| Maquete 3D (`shorts3d`) | fahniazz/claude-shorts-skills | DIO Diorama, PAT Pátio realista, PAL Palácio, TRI Trilho |
| Boneco palito (`stickman`) | doorlessai/stickman-video-director | os outros 20 |

## O que cada grupo precisa

| Grupo | Estilos | Precisa de quê |
|---|---|---|
| Prontos | Curta 3D, Diorama, Pátio realista, Palácio, Trilho, Lousa (B9), Teatro de pixel (B7), TV retrô (B3), Cotidiano (B10) | Nada: sai tudo do computador |
| Desenhados por IA | Traço mínimo (B1), Desenho colorido (B2), Suspense (B4), Apresentador (B5), Meme (B6), Mitologia (B8) | Codex conectado ([[Desenhos pelo Codex]]) |
| Com clipes de vídeo | A1 a A10 | Clipes feitos num gerador de vídeo (ex.: Google Flow), anexados no chat |

Formatos: a maioria aceita em pé (9:16) e deitado (16:9). TV retrô só deitado; Cotidiano e os motores 3D só em pé.

Para ver a lista no terminal: `node estudio.mjs motores` ([[Comandos do terminal]]).

## Sobre a Maquete 3D
- Usa o mesmo motor de desenho da Curta 3D (`engines/cartoon3d`): nada a mais para instalar.
- O céu que ilumina o Diorama e o Pátio realista é gerado aqui por `engines/shorts3d/ceu.py`. O autor usava uma foto
  de céu da Poly Haven (CC0), que não vem no repositório.
- O Trilho marca cada cena numa palavra da narração. Até o seu roteiro ter voz, o exemplo abre com palavras provisórias.
- As partes de **Minecraft** do projeto original ficaram de fora: exigem o Minecraft Java Edition instalado e têm um
  pacote com falha de segurança conhecida (cross-spawn).
