# Padrão de commits — Projeto Turing

> Parte do [[Projeto Turing]]. Vale da **V2 em diante**; a V1 e a Fase 1 da V2
> ficam como estão (reescrever histórico publicado por causa de estilo custaria
> mais do que vale).

O histórico deste projeto é o único lugar que guarda **quando** cada coisa
aconteceu. Os diários (`docs/V2.md`, `REMASTERIZACAO-V1.md`) guardam o porquê em
profundidade; o `git log` tem que responder, sozinho e em uma tela, a três
perguntas: *o que mudou*, *de que parte do projeto* e *em que fase*.

## Antes de tudo: integridade

O repositório é público. Nenhum commit pode trazer dado pessoal real, segredo
ou arquivo pessoal ou de IA, e os hooks em `.githooks/` mais o CI `Integridade`
bloqueiam isso. Regras em [`docs/integridade.md`](integridade.md).

## A forma

```
tipo(escopo): resumo no imperativo, minúsculo, sem ponto final

Por que isto foi feito, em um ou dois parágrafos curtos. O que o código faz
já está no código; aqui vai o que ele impede de acontecer.

Provas: suíte 2722 (de 2702), tools/fumaca_v2.py verde, 27 testes no app.
Fica de fora: escolher o atendente (não há rota que liste funcionários).
Ver: docs/V2.md §Fase 2
```

Só a primeira linha é obrigatória. O corpo entra quando houve **decisão** ou
**recusa** — que é quase sempre, neste projeto.

### Primeira linha

- No máximo **72 caracteres**, para não ser cortada no GitHub.
- **Imperativo** ("acrescenta", "corrige"), não passado ("acrescentei").
- Sem ponto final.
- Diz o **efeito**, não o arquivo mexido. `corrige o total cortado no card de
  mesa` vale mais que `altera mesas_view.py`.

### `tipo`

| tipo | quando |
|---|---|
| `feat` | funcionalidade nova que o usuário alcança |
| `fix` | defeito relatado ou encontrado |
| `refactor` | mesma funcionalidade, desenho diferente |
| `perf` | ganho medido (sempre com o número no corpo) |
| `test` | só teste ou bancada |
| `docs` | só documento |
| `build` | `.exe`, empacotamento, dependências |
| `chore` | o resto (`.gitignore`, configuração) |

### `escopo` — é aqui que a fase entra

Na V2, o escopo diz **em que fase** aquilo vive:

| escopo | parte |
|---|---|
| `v2-f1` | servidor HTTP da rede local (Núcleo) |
| `v2-f2` | app do atendente (`mobile/`) e o caminho de volta |
| `v2-f3` | espelho para o Firebase |
| `v2-f4` | app do dono |
| `nucleo` | PDV que não pertence a nenhuma fase da V2 (correção de tela, regra) |
| `contrato` | `docs/mobile/contrato-da-api.md` — e mudar isso é mexer no documento primeiro |

Assim `git log --oneline --grep "v2-f2"` devolve a fase inteira, e o `git log`
puro mostra a linha do tempo do projeto com as fases visíveis:

```
feat(v2-f2): app do atendente e o caminho de volta do pedido
docs(v2-f2): registra o número da suíte no diário
fix(nucleo): mostra o token escrito para quem não tem câmera
```

## As três linhas do rodapé

São o que transforma o histórico em algo que se audita depois. Uma linha cada,
e só quando houver o que dizer:

- **`Provas:`** — o que foi rodado e deu verde. Número da suíte, bancada,
  medição. Sem isto, "concluído" é palavra.
- **`Fica de fora:`** — o que foi deixado de propósito. É o que impede de,
  daqui a três meses, alguém achar que foi esquecimento.
- **`Ver:`** — o parágrafo do diário que conta a história inteira.

## Como rodar

Duas linhas, sempre — `git add` com os arquivos nomeados (nunca `-A` nem `.`,
para nada entrar de carona) e depois o `commit`. Cada `-m` extra vira um
parágrafo:

```bash
git add src/gestor_comercial/api/avisos.py tests/integration/test_aviso_de_pedido.py
```

```bash
git commit -m "feat(v2-f2): avisa o PDV quando chega pedido do celular" -m "Sem isto o pedido do app só aparece quando alguém recarrega a tela, e quem está no balcão conclui que o app não funcionou." -m "Provas: suíte 2722, tools/fumaca_v2.py verde. Ver: docs/V2.md §Fase 2"
```

## O que não entra

- **Mensagem repetida.** Dois commits com o mesmo título viram um histórico que
  não se lê — se é continuação, ou vira `fixup` no anterior, ou ganha título
  próprio dizendo o que aquele segundo commit faz de diferente.
- **Commit sem suíte verde**, salvo quando a mensagem disser explicitamente que
  o trabalho está no meio.
