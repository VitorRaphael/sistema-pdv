# Produtos

Responde: **"o que mais vende, do primeiro ao último, neste dia, nesta semana ou neste mês?"**

## O que aparece
- O seletor **Dia / Semana / Mês**. Em Dia, uma fita com os dias do mês (os dias com venda ganham um ponto); em Semana, as setas andam de semana em semana (segunda a domingo); em Mês, de mês em mês. A seta de avançar para no período de hoje.
- Uma linha por produto, do que mais vendeu unidades para o que menos vendeu: posição, foto, nome, **quantidade** ("9 un"), uma **barra** do tamanho da venda dele perto do líder, a **fatia** (%) que ele representa no faturamento dos itens do período e o valor vendido.
- Embaixo: "N dias com venda · a % é a fatia de cada item no faturamento dos itens do período."

## Como é calculado
Tudo vem pronto do PDV, que soma em centavos exatos:
- **Posição**: ordem de unidades vendidas (empate: o nome).
- **Barra**: unidades do produto ÷ unidades do líder, de 0 a 100.
- **Fatia**: faturamento do produto ÷ faturamento de todos os itens do período, com uma casa, arredondando meio para cima.

Exemplo: Lanche vendeu R$ 94,45 e Bolo R$ 5,55 no mês (R$ 100,00 ao todo). A fatia do Bolo é 5,55%, que aparece como **5,6%**.

## Regras e casos especiais
- Sem resumo do período no PDV: "Sem dados neste período" (pode não ter havido venda, ou o espelho ainda não subiu).
- Resumo publicado antes desta versão: some só a contagem "N dias com venda", o resto aparece igual.
- Item cancelado não entra.
- Uma semana que começa num mês e termina no outro é uma semana só, com as vendas dos dois lados.

## De onde vêm os números
PDV → nuvem (`metricas/dia-AAAA-MM-DD`, `metricas/semana-AAAA-Www`, `metricas/mes-AAAA-MM`: `por_produto` com `pos_quantidade`, `barra_quantidade`, `participacao_pct`; e `dias_com_venda`) → app.
No código: `nuvem/metricas.py::montar_metricas_do_periodo`, `nuvem/produtos.py::montar_ranking`, `mobile/src/telas/ProdutosTela.tsx` e `mobile/src/telas/EscolhaDePeriodo.tsx`.
