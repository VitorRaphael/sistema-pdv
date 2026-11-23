# Vendas

Responde: **"quanto vendi em cada dia do mês, e no mês inteiro?"**

## O que aparece
- As setas para escolher o mês.
- Uma tabela com uma linha por dia que já passou: valor vendido, mesas, ticket médio, cancelamentos e consumo de funcionário.
- O rodapé **Mês** com os mesmos números para o mês inteiro.
- Tocando num dia, a lista das vendas daquele dia, uma a uma.

## Como é calculado
Nada é somado no celular. Cada linha é o resumo do dia que o PDV publica; o rodapé é o resumo do **mês** que o PDV também publica (o ticket médio do mês é o faturamento do mês dividido pelas vendas do mês, feito no PDV, e não a média dos tickets de cada dia).

## Regras e casos especiais
- Dia sem resumo: a linha fica com "—".
- Mês ainda sem resumo no PDV: o rodapé mostra "—" em todas as colunas.
- Consumo zero aparece como "—".

## De onde vêm os números
PDV → nuvem (`metricas/dia-AAAA-MM-DD` para as linhas, `metricas/mes-AAAA-MM` para o rodapé, `vendas` para a lista do dia) → app.
No código: `mobile/src/telas/VendasTela.tsx` e `mobile/src/telas/TabelaDosDias.tsx`.
