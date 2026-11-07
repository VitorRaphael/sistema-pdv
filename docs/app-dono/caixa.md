# Caixa — o fechamento de cada turno

Responde: **"o dinheiro bateu, e o que foi vendido naquele turno?"**

## Para que serve
Conferir, dia a dia, se o caixa fechou certo e **ver tudo o que saiu** em cada turno, do mesmo jeito que sai na notinha de fechamento do caixa no PDV.

## O que aparece no cartão de cada turno fechado
- **Turno e situação**: "Turno 1" e uma palavra (Exato, Falta, Sobra ou Não conferido), com quem abriu e quem fechou.
- **Dinheiro** e **Maquininha**: o que era esperado, o que foi contado e a diferença.
- **Movimentos do turno**: abertura, reforços, sangrias e despesas.
- **Itens vendidos no turno** (a lista detalhada): uma linha para cada produto, com a **quantidade**, o **nome**, o **preço de cada unidade** ("R$ 20,00 cada") e o **valor total da linha** ("R$ 60,00").
- A observação que o operador escreveu ao fechar, se houver.

## Como é calculado
O app **não calcula nada**: a lista é a mesma seção "ITENS VENDIDOS NO TURNO" da notinha impressa, montada no PDV.

Exemplo: no turno saíram 3 aipins fritos a R$ 20,00 e, depois que o preço subiu, 1 a R$ 22,00. Aparecem **duas linhas**: "3× Aipim Frito — R$ 20,00 cada — R$ 60,00" e "1× Aipim Frito — R$ 22,00 cada — R$ 22,00". Misturar as duas mostraria um preço que nunca foi cobrado.

## Regras e casos especiais
- O turno a turno aparece quando se escolhe **um dia**. Semana e mês trazem só o resumo.
- Item cancelado **não** entra na lista (só o que de fato saiu).
- Turno fechado antes desta função existir mostra "O PDV ainda não enviou os itens deste turno." até o PDV reenviar o dia (acontece sozinho na próxima vez que o programa do caixa for aberto).

## De onde vêm os números
PDV (`CaixaService.resumo_vendas`, a mesma conta do cupom) → nuvem (`metricas/dia-AAAA-MM-DD`, campo `turnos[].itens`) → app.
No código: `nuvem/metricas.py::documento_do_turno_conferido` e `mobile/src/telas/CaixaTela.tsx::CartaoDoTurno`.
