# Desempenho

Responde: **"o que os meus números dizem, e quanto devo vender nos próximos dias e no mês?"**

## O que aparece
1. **Os campeões · últimos 30 dias**: o item que mais vendeu (unidades e fatia das vendas) e o que mais deu lucro. Se não forem o mesmo, uma dica para destacar o segundo; se algum item está sem custo cadastrado, um aviso.
2. **Previsão da semana**: os próximos 7 dias, com o valor provável, a faixa (mínimo e máximo) e uma barra; feriados aparecem com o nome; dia em que a loja costuma fechar diz "costuma fechar".
3. **Previsão do mês**: quanto o mês deve fechar, entre quanto e quanto, quanto já foi vendido e quantos dias faltam, e uma frase explicando com quantos dias de venda e com que peso de feriado a conta foi feita.
4. **Seus melhores dias da semana**: os dias da semana do que mais vende para o que menos vende, com a média de cada um e a fatia dos dois melhores.
5. **Lucro · últimos 30 dias**: o lucro dos itens com custo, o total vendido e a margem.

## Como é calculado
Tudo é calculado no PDV, em centavos exatos, e chega pronto:
- **Média de cada dia da semana**: as vendas daquele dia da semana nas últimas 8 semanas, com as semanas mais recentes pesando mais (a mais antiga pesa 1, a seguinte 2, e assim por diante). Feriado não entra nessa média.
- **Faixa**: a média mais ou menos o quanto aquele dia costuma variar (desvio padrão).
- **Loja fechada**: se a loja vendeu em menos da metade das vezes que aquele dia da semana apareceu nas 8 semanas, o dia é "costuma fechar".
- **Feriado**: a média do dia da semana vezes o **peso do feriado**. O peso é aprendido com os feriados que a loja já teve (entre 0,7 e 2); sem nenhum, vale 1,20.
- **Mês**: o que já foi vendido + o que falta de hoje (se o previsto for maior do que o já vendido) + a previsão de cada dia que falta.
- **Campeões, lucro e margem**: a soma dos últimos 30 dias, hoje incluído.

Exemplo: os últimos sábados venderam R$ 300,00 todos: o próximo sábado aparece como R$ 300,00. Uma sexta de feriado, com sextas de R$ 200,00 e sem feriado no histórico, aparece como R$ 240,00 (200 × 1,20).

## Regras e casos especiais
- Sem nenhum dia passado com venda: "Ainda sem histórico".
- Hoje não entra na média (o dia ainda está pela metade), mas entra no "já vendido".
- Não considera clima nem eventos.

## De onde vêm os números
PDV → nuvem (`metricas/previsao`) → app.
No código: `src/gestor_comercial/nuvem/previsao.py` (a conta), `nuvem/metricas.py::_publicar_previsao` (o envio), `mobile/src/dono/previsao.ts` (só lê) e `mobile/src/telas/DesempenhoTela.tsx`.
