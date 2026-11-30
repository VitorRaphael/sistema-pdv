# Integridade do repositório público

Este repositório é **público e proprietário** (ver [`LICENSE`](../LICENSE)). Em
2026-11-30 o histórico inteiro foi revisado: saíram dados pessoais, segredos e
configurações pessoais e de ferramentas de IA. As regras abaixo garantem que
nada disso volte, em nenhum commit e em nenhuma branch.

## As regras

1. **Nenhum dado pessoal real.** Isso inclui e-mails pessoais, telefones, CPF e
   CNPJ reais, nomes de familiares e endereços. Testes e documentação usam
   valores fictícios: `dono@exemplo.com`, `21 90000-0000`, `123.456.789-09` e
   `11.222.333/0001-81`.
2. **Nenhum segredo.** Chaves de API, tokens, chaves privadas e credenciais da
   nuvem ficam fora do git: no `mobile/.env`, cujo modelo é o
   `mobile/.env.example`, e na pasta de dados do PDV na máquina.
3. **Nenhum arquivo pessoal ou de IA.** `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`,
   `CONTEXT.md`, as pastas `.claude/` e `.gemini/`, cofres do Obsidian,
   prompts e relatórios de auditoria das IAs e diários de sessão ficam só na
   máquina, e o `.gitignore` já os ignora.
4. **Nenhum dado da loja.** Bancos (`*.db`), backups e a pasta portátil
   `App_Pendrive/` nunca entram, porque guardam venda real.
5. **Caminhos neutros.** Nada de `/home/<seu-usuário>` ou de pastas pessoais do
   Windows. Use `~`, `/home/usuario` ou um caminho relativo.
6. **Autor anônimo.** Todo commit usa o e-mail noreply do GitHub
   (`<id>+<login>@users.noreply.github.com`).
7. **Histórico imutável.** Nunca use force-push, nunca apague a `main` e nunca
   reescreva commits que já subiram.
8. **Licença fixa.** A `LICENSE` continua "Todos os direitos reservados". Não
   troque por uma licença aberta.

## Quem garante

| Camada | Onde roda | O que faz |
|---|---|---|
| `pre-commit` | máquina | Bloqueia arquivo proibido, segredo ou dado pessoal no stage, e e-mail de autor que não seja noreply |
| `commit-msg` | máquina | Faz a mesma verificação na mensagem do commit |
| `pre-push` | máquina | Confere cada commit que vai subir e bloqueia force-push |
| CI `Integridade` | GitHub | A cada push e PR, verifica o histórico inteiro e os arquivos atuais |
| Secret scanning + push protection | GitHub | Recusa o push que contém um segredo conhecido |
| Regra da `main` | GitHub | Bloqueia force-push e exclusão da branch principal |

Todas as verificações da máquina e do CI estão em
[`tools/integridade/verificar.py`](../tools/integridade/verificar.py), que só
usa a biblioteca padrão do Python. Na máquina ele também lê uma lista privada
de valores reais (`~/.config/integridade/padroes-privados.txt`) que, por
definição, não pode estar no repositório.

## Ativar em um clone novo

```bash
git config core.hooksPath .githooks
git config user.email "<id>+<login>@users.noreply.github.com"
python3 tools/integridade/verificar.py --arvore            # estado atual
python3 tools/integridade/verificar.py --commits --all     # histórico local inteiro
```

## Quando o bloqueio acusa algo

- **Dado real ou segredo:** tire do arquivo. Se o valor precisa existir para o
  programa funcionar, ele vai para o `.env` ou para a configuração local.
- **Falso positivo** (o valor é comprovadamente fictício): escreva
  `integridade: permitir` na mesma linha, num comentário.
- **Nunca** use `--no-verify` para contornar o bloqueio. O CI vai acusar o
  mesmo problema no GitHub, e aí ele já terá ficado público.
