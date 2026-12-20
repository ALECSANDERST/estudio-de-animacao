# Roteiro de teste no Mac

Volte para [[Início]]. Faça na ordem. Se um passo falhar, pare, anote a mensagem e siga [[Guia para a IA que for corrigir]].

## A. Sem chat (testa só o Estúdio)
- [ ] `./instalar.sh` termina com "Pronto".
- [ ] `npm --prefix app test` mostra `pass 6` e `fail 0`.
- [ ] **Abrir Estúdio.command** abre o navegador com a galeria de estilos.
- [ ] Em **Configurações**, a seção "Motores e licenças" mostra os 3 motores.
- [ ] Em **Novo vídeo**, o botão **Ouvir** de uma voz toca a amostra.

## B. Vídeo sem agente (testa os motores)
Rode no Terminal, dentro da pasta do Estúdio:

```bash
node estudio.mjs novo --motor stickman --estilo B3 --formato 16:9 --titulo "teste palito"
node estudio.mjs render projects/teste-palito
```

- [ ] Saiu `projects/teste-palito/saida/final-1.mp4`, com narração.

```bash
node estudio.mjs novo --motor shorts3d --estilo DIO --titulo "teste maquete"
node estudio.mjs render projects/teste-maquete
```

- [ ] Saiu o vídeo da Maquete 3D. Na primeira vez ele baixa um navegador próprio para desenhar (uns 100 MB).

```bash
node estudio.mjs novo --motor cartoon3d --estilo C3D --titulo "teste curta"
node estudio.mjs previa projects/teste-curta 4
```

- [ ] Saiu a prévia da Curta 3D.

## C. Com chat
- [ ] Crie um vídeo pela interface com o **Claude Code** e aprove o roteiro. O vídeo sai até o fim.
- [ ] Repita com o **Codex**.
- [ ] No menu "..." do projeto, **Abrir a pasta dos vídeos** abre o Finder na pasta `saida`.
- [ ] O botão **Parar** interrompe uma geração em andamento.

## D. Extras
- [ ] Fish Audio: cole a chave em Configurações, escolha uma voz e gere um vídeo curto. Veja [[Vozes e Fish Audio]].
- [ ] Desenhos: crie um vídeo no estilo "Desenho colorido" e confira a pasta `desenhos`. Veja [[Desenhos pelo Codex]].

Depois do teste, apague os projetos de teste pela lixeira da interface.
