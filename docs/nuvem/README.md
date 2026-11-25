# Nuvem — intenção e limites

> Parte do [[Projeto Turing]]. **A Fase 3 está implementada** desde
> 2026-09-25: a fila durável, a varredura, os documentos, o worker, o cliente
> do Firestore e a ligação no boot. O que falta não é código — é o projeto no
> console do Google, em [[docs/nuvem/configurar-firebase]].

## O que a nuvem é

Um **espelho de mão única** do que já terminou. O worker, uma thread de fundo
do Núcleo, envia ao Firebase Firestore:

- `restaurantes/{id}/vendas` — vendas fechadas (e canceladas, marcadas)
- `restaurantes/{id}/turnos` — aberturas e fechamentos de caixa
- `restaurantes/{id}/movimentos` — sangria, reforço, despesa, consumo de funcionário
- `restaurantes/{id}/metricas/dia-AAAA-MM-DD` — o agregado do dia, calculado pelo
  PDV em `Decimal` (`nuvem/metricas.py`): faturamento, ticket médio, lucro (com a
  contagem do que ficou sem custo), pagamentos por forma, movimentos por tipo,
  vendas por hora, por atendente/operador e ranking de produtos. Um documento por
  dia, sobrescrito a cada ciclo em que o dia muda. Existe porque o app do dono
  **não soma dinheiro**: ele só exibe o que já veio pronto. Não passa pela fila
  (a fila guarda retrato imutável; métrica de hoje muda a cada venda).
  Também sobem `metricas/semana-AAAA-Www` (semana ISO, segunda a domingo) e
  `metricas/mes-AAAA-MM`, com os mesmos campos mais `inicio`/`fim`, refeitos só
  quando um dia dentro deles muda. Desde a Fase D (2026-11-22) são **a única
  fonte** das visões Semana e Mês do app do dono: o app não soma documentos de
  dia. Por isso todo documento de período (dia, semana, mês) leva também
  `dias_com_venda` — quantos dias distintos tiveram venda FECHADA (dia só de
  cancelamento não conta); documento anterior a isso não tem o campo, e o app
  omite a contagem em vez de inventá-la.
  Todos levam `caixa` (turnos, conferidos, com diferença, `faltas` e `sobras` —
  separadas e positivas, para uma não anular a outra); o documento do DIA leva
  também `turnos`, cada um com esperado, contado, diferença e a `situacao`
  (EXATO, FALTA, SOBRA ou NAO_CONFERIDO) vindos do `CaixaService.resumo`.

- `restaurantes/{id}/metricas/comparativo` — o mês até hoje contra os 3 anteriores
  no mesmo recorte de dias (`nuvem/comparativo.py`): `mes`, `ate_dia` e as
  métricas com `%` e situação prontos. Desde a Fase D leva também `dias_do_mes`
  e `andamento_pct` (inteiro de 0 a 100: `ate_dia` ÷ `dias_do_mes`, arredondado
  como a barra dos produtos), o "X% do mês" do Início; documento antigo sem o
  campo faz o app omitir a porcentagem.
- `restaurantes/{id}/metricas/previsao` — tudo o que a aba Desempenho mostra,
  calculado no PDV desde a Fase D (`nuvem/previsao.py`, tradução fiel do antigo
  `mobile/src/dono/previsao.ts`, em `Decimal`). Campos: `tipo` (`PREVISAO`),
  `gerado_em`, `hoje`; `modelo` (`dias_de_historico`, `feriados_vistos`,
  `fator_de_feriado` em texto `"1.20"`, `semanas_de_historico`);
  `proximos_dias` (7 linhas: `dia`, `dia_da_semana`, `feriado`, `fechado`,
  `previsto`/`minimo`/`maximo` em texto ou `null`, `barra` 0 a 100 relativa ao
  maior previsto); `mes` (`mes`, `realizado`, `previsto`, `minimo`, `maximo`,
  `dias_restantes`); `ranking_da_semana` (`dia`, `media`, `amostras`, `barra`);
  `melhores_dias_pct` (a fatia dos dois melhores dias na soma das médias, ou
  `null`); `ultimos_30_dias` (`faturamento`, `lucro`, `margem_pct`,
  `mais_vendido` `{produto, quantidade, participacao_pct}`, `mais_lucro`
  `{produto, lucro}`, `algum_sem_custo`). Recalculado a cada ciclo a partir dos
  mesmos documentos de dia que o painel e o comparativo já usam (cache dos dias
  antigos; hoje e ontem uma vez por ciclo), sem consulta nova ao banco; só sobe
  quando muda. Sem nenhum dia passado com venda não sobe (o app diz "ainda sem
  histórico").
- `restaurantes/{id}/consumo` — o consumo de funcionário (`nuvem/consumo.py`):
  `em_aberto` (quem deve quanto agora), `mes-AAAA-MM` (todas as retiradas do
  mês, com assinatura, itens e a situação ABERTO/PARCIAL/PAGO) e, desde a Fase D,
  `semana-AAAA-Www` (o mesmo documento para a semana ISO, com `inicio`/`fim`).
  Mês e semana levam `total` e `em_aberto` do período, `por_funcionario` (um por
  pessoa, do maior consumo para o menor, com `total`, `em_aberto`, `retiradas` e
  `pos`) e `por_dia` (`AAAA-MM-DD` → `total`, `em_aberto` e `funcionarios`, na
  mesma forma). É o que deixa a aba Consumo do app mostrar Dia, Semana e Mês sem
  somar centavo nenhum. Só os últimos 13 meses; só sobe o documento que mudou.

Autenticação centralizada do dono pelo Firebase Auth.

## O que a nuvem não é

**Não é a fonte da verdade.** A verdade é o SQLite na máquina do food truck.
A nuvem pode estar dias atrasada sem que uma única venda deixe de acontecer, e
nada no fluxo de caixa espera resposta dela.

**Não recebe rascunho.** Só sobe o que está concluído. Comanda aberta, item ainda
em produção e turno em andamento ficam no Núcleo — sincronizar estado vivo criaria
duas verdades sobre o mesmo dinheiro.

**Não escreve de volta.** O app do dono, em modo nuvem, só lê. Quando ele quer
operar (lançar um pedido), o app chaveia para a **API local** e vira mais um
atendente — o mesmo contrato de [[docs/mobile/contrato-da-api]]. É por isso que
`ClienteDaNuvem` tem `enviar` e não tem `ler`: um método de leitura convidaria,
meses depois, alguém a consultar o Firestore no caminho de uma operação de
caixa.

## A regra que decide tudo aqui

**O caixa nunca depende da internet.** Toda decisão de projeto desta pasta se
resolve por ela: fila local durável, envio idempotente por id, falha de rede que
nunca vira erro de venda, e nenhuma leitura de nuvem no caminho de uma operação
de caixa.

## Como está feito

| Peça | Onde | O que faz |
|---|---|---|
| Fila | `domain/fila_nuvem.py`, `repository/fila_nuvem_repository.py` | A tabela `fila_nuvem_pendente`: o que terminou e ainda não subiu. |
| Documentos | `nuvem/documentos.py` | Entidade → o retrato que sobe. Dinheiro em texto, nomes escritos. |
| Varredura | `nuvem/coletor.py` | Acha o que terminou e ainda não tem linha na fila. |
| Cliente | `nuvem/cliente.py` | A fronteira com o Firebase: uma interface e os dublês da suíte. |
| Firestore | `nuvem/firestore.py` | O cliente de verdade: REST por `urllib`, token pelo `google-auth`. |
| Configuração | `nuvem/credenciais.py` | Onde a chave mora — na pasta de dados, fora do repo e do `.exe`. |
| Worker | `nuvem/worker.py` | `EspelhoDaNuvem` (um ciclo, testável) e `WorkerDaNuvem` (a thread). |
| Ligação | `nuvem/ligacao.py` | A única linha que o `main.py` conhece sobre a nuvem. |
| Avisos do dono | `nuvem/avisos_do_dono.py` | `restaurantes/{id}/avisos`: caixa aberto/fechado (certo, sobra, falta), sangria, reforço, despesa e cada **ação** de cancelamento. Varredura dos últimos 2 dias, a cada 30 s (2026-11-25). |
| Rede local do dono | `nuvem/rede_local.py` | `restaurantes/{id}/rede/local`: endereço do servidor local + token do papel `dono`, para o "Bater pedidos" do app do dono sem QR. Sobe só quando muda (2026-11-25). |

O ciclo é **varre → envia o lote → dorme**, e as duas metades são separadas de
propósito: a varredura fala com o SQLite e não com a rede, e o envio fala com a
rede com a transação do banco já fechada.

### As quatro decisões

**1. Varredura, não gancho no service.** A alternativa era chamar
`enfileirar()` dentro de `PagamentoService.registrar`. Recusada: acopla o
caminho do dinheiro à Fase 3 (hoje é barato; daqui a um ano alguém acrescenta
uma validação ali e a venda passa a poder falhar por causa do espelho), só
pegaria o futuro (as vendas já fechadas nunca subiriam) e não se autocorrige
(um gancho que falhou deixou aquela venda fora do espelho para sempre). A
varredura reencontra na passada seguinte.

**2. A linha não é apagada quando sobe — ganha `enviado_em`.** É o que torna o
espelho idempotente sem transação distribuída: a varredura só enfileira o par
(`tipo`, `entidade_id`) que ainda não está lá, e quem recusa o duplicado é a
chave única do banco, não um `if`. Apagar faria a varredura seguinte
reenfileirar a mesma venda, para sempre.

**3. O id do documento é derivado, não sorteado** (`venda-17`). Um envio que
deu certo mas cuja resposta se perdeu no Wi-Fi duplicaria a venda no dashboard
— e o dono veria o faturamento do sábado maior do que foi. Com id derivado, o
reenvio sobrescreve o mesmo documento.

**4. Desistir nunca é apagar.** O documento que o Firestore recusa por formato
para de ser tentado ao bater o teto, mas continua **pendente e contável**
(`contar_desistidas`), esperando alguém consertar a causa e chamar
`reabilitar_desistidas`. A causa costuma ser externa — credencial trocada,
regra do Firestore mais apertada — e some quando alguém a conserta.

### A premissa que sustenta o retrato

A fila guarda o documento montado, e não o id, pelo mesmo motivo da fila de
impressão: remontar dias depois pegaria preço novo e item cancelado depois. Isso
só é seguro porque **`FECHADA` e `CANCELADA` são terminais** — nenhum service
tira uma comanda de lá. Se um dia isso mudar,
`test_fechada_e_cancelada_sao_terminais` quebra e aponta para cá.

## O que falta

- **O projeto no console do Firebase** — projeto, Firestore, service account e
  regras. Passo a passo em [[docs/nuvem/configurar-firebase]]. Até lá o espelho
  fica desligado dizendo o motivo no `gestor.log`, e nenhuma venda subiu de
  verdade.
- **O `.exe` gerado de novo**, com os `hiddenimports` que o `app.spec` já
  lista.
- **A coleção `metricas`**, junto com as telas da Fase 4.

O que **não** falta mais: o `ClienteFirestore` (REST, sem SDK — o porquê está
em `nuvem/firestore.py` e em `docs/V2.md`), o lugar da credencial
(`nuvem/credenciais.py`) e o worker ligado no boot (`nuvem/ligacao.py`, chamado
pelo `main.py`).
