# Regras para não quebrar nada

Volte para [[Início]].

1. **Não edite `vendor/`.** São os projetos originais; editar impede as atualizações ([[Atualizar os projetos originais]]).
2. **Não apague `projects/`.** São os seus vídeos.
3. **Não coloque chaves no repositório.** A chave do Fish Audio fica em `~/.estudio-animacao/` ([[Vozes e Fish Audio]]).
4. **Um sistema não pode quebrar o outro.** Mudança para o Mac precisa manter o Windows funcionando, e vice-versa
   ([[Diferenças entre Windows e Mac]]).
5. **Teste antes de enviar:** `npm --prefix app test` e um vídeo curto do motor que mudou.
6. **Não crie `AGENTS.md` nem `CLAUDE.md` na raiz.** Os agentes trabalham dentro de `projects/<id>` e leriam esse
   arquivo como instrução do vídeo. Documentação vai em `docs/`.
7. **Registre a mudança** em [[Mudanças]].
