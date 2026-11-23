# Funcionários → Atendentes

Responde: **"quem vendeu quanto no período, e cada atendente está vendendo mais ou menos do que costumava?"**

## O que aparece
- O seletor **Dia / Semana / Mês**, igual ao de Produtos.
- **Atendentes** e **Caixa**, cada um numa lista: nome, valor vendido, uma barra perto de quem mais vendeu, a fatia (%) do total do período e quantas vendas.
- "Total vendido no período: R$ …".
- **Ritmo de cada atendente**: um selo por pessoa e uma explicação curta.
  - Com base para comparar: **Ritmo maior**, **Ritmo parecido** ou **Ritmo menor**, e as linhas que mudaram (por exemplo "Ticket médio: R$ 40,00 (antes R$ 33,33, +20,0%)").
  - Sem base: **Ainda sem base para comparar** ("18 dias de casa. A comparação começa com 28 (faltam 10).") ou **Poucos dias trabalhados para comparar**.

## Como é calculado
Tudo vem pronto do PDV:
- **Fatia**: vendas da pessoa ÷ total vendido no período (atendentes e caixa são vistas separadas, e cada uma soma 100%).
- **Barra**: vendas da pessoa ÷ vendas de quem mais vendeu na mesma lista.
- **Ritmo**: cada atendente contra ele mesmo. Com X dias de casa, compara os últimos X/2 dias (no máximo 30) com os X/2 dias anteriores, sempre até ontem, por dia trabalhado (faturamento por dia, vendas por dia, ticket médio e taxa de cancelamento). Se mais coisas melhoraram do que pioraram, "Ritmo maior"; o contrário, "Ritmo menor"; empate, "Ritmo parecido". O ritmo não depende do período escolhido no topo.

Exemplo: Ana tem 90 dias de casa; o PDV compara os últimos 30 dias dela com os 30 anteriores. Ticket subiu de R$ 33,33 para R$ 40,00: "Ritmo maior".

## Regras e casos especiais
- Menos de 28 dias de casa: sem comparação, e o PDV diz quantos dias faltam.
- Menos de 5 dias trabalhados em alguma das duas janelas: sem comparação.
- Quem não vende há mais de duas semanas não ganha selo.
- Sem o resumo do ritmo no PDV: "O PDV ainda não publicou a tendência dos atendentes."
- Sem resumo do período: "Sem dados neste período".

## De onde vêm os números
PDV → nuvem (`metricas/dia-…`/`semana-…`/`mes-…`: `pessoas.atendentes`, `pessoas.operadores`, `faturamento`; e `metricas/tendencias`) → app.
No código: `nuvem/pessoas.py`, `nuvem/tendencias.py`, `mobile/src/telas/AtendentesAba.tsx` e `mobile/src/dono/pessoas.ts::leituraDaTendencia` (só escolhe as palavras).
