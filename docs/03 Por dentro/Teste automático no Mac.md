# Teste automático no Mac

Volte para [[Início]].

`.github/workflows/mac.yml` instala o Estúdio num Mac do GitHub (chip Apple), liga o servidor e faz um vídeo de cada
motor. **Só roda quando alguém pede**: no GitHub, aba **Actions > Teste no Mac > Run workflow**. Os vídeos ficam para
baixar na página da execução (`videos-mac`).

## Resultado da primeira execução (20/12/2026)
- Instalação, testes das regras, servidor e vídeo do boneco palito com narração: **passaram**.
- Maquete 3D: falhou porque o Mac do teste tem só 3 núcleos e o render pedia 4. Corrigido (o render agora usa no máximo
  os núcleos do computador). O Mac mini M4 tem 10.
- Curta 3D: não chegou a rodar por causa da falha anterior.
