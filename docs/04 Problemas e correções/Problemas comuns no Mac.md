# Problemas comuns no Mac

Volte para [[Início]].

| O que aparece | O que fazer |
|---|---|
| "não pode ser aberto porque é de um desenvolvedor não identificado" | Botão direito no `.command` > **Abrir** > confirmar. Ou rode `./instalar.sh` no Terminal. |
| "permission denied" ao rodar `./instalar.sh` | `chmod +x instalar.sh Instalar.command "Abrir Estúdio.command"` |
| Dois cliques abrem um editor de texto | O arquivo perdeu a permissão (veio do ZIP). Baixe com `git clone` ([[Instalar no Mac]]) ou rode o `chmod` acima. |
| "Falta o Node.js" / "command not found: brew" | Instale o Homebrew (https://brew.sh), rode as duas linhas `echo` que ele mostra e feche e abra o Terminal. |
| Pasta `vendor/` vazia ou erro dizendo que falta um arquivo em `vendor/` | `git submodule update --init` |
| "A porta 4173 já está em uso" | O Estúdio já está aberto em outra janela do Terminal. Use essa ou feche-a. |
| Maquete 3D ou Curta 3D param em "bundle" | Rode o render de novo. Na primeira vez o Remotion baixa um navegador (precisa de internet). |
| Erro de `xcrun` ou "developer tools" | `xcode-select --install` |
| Chat do Claude não responde | Rode `claude` no Terminal uma vez e entre na conta. |
| Chat do Codex pede login | Clique em **Entrar no Codex** na conversa, ou `node app/node_modules/@openai/codex/bin/codex.js login`. |
| Desenhos: "não conectado" | O Codex precisa estar conectado ([[Desenhos pelo Codex]]). |
| Interface não muda depois de mexer no código | `npm --prefix app run build` e recarregue a página. |

Não resolveu? Use [[Guia para a IA que for corrigir]].
