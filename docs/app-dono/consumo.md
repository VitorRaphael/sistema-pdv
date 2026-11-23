# Funcionários → Consumo

Responde: **"o que cada funcionário retirou, quando, e quanto ainda deve?"**

## O que aparece
Para o período escolhido (**Dia**, **Semana** ou **Mês**, com as setas para voltar no tempo), dois quadros no topo (**Consumido** e **Em aberto** no período), um cartão por funcionário com o total consumido e quanto está em aberto (ou "tudo pago"), do que mais consumiu para o que menos consumiu, e uma linha para cada **retirada** com o valor, a data e a hora e a situação (Aberto, Parcial ou Pago). O botão **Quitar** abre a quitação.

## Ao tocar numa retirada
Abre o detalhe, de cima para baixo:
1. Quanto já foi quitado e quanto falta (se não estiver em aberto por inteiro).
2. A **assinatura** que o funcionário fez no caixa, desenhada de novo.
3. **Itens retirados**: uma linha para cada coisa que ele levou, com a **quantidade e o nome**, a **data e a hora** em que o item foi lançado ("03/11 às 20:10") e o **valor**.

## Como é calculado
Nada é calculado no app: os itens, os valores e os totais vêm prontos do PDV, que soma em centavos exatos e usa a mesma discriminação do detalhe da retirada no caixa. O total do **mês** e de cada funcionário no mês vêm do documento do mês; o do **dia**, da parte "por dia" desse mesmo documento; o da **semana** (segunda a domingo), de um documento próprio da semana, que junta os dois meses quando a semana atravessa a virada.

Exemplo: Ana retirou 2 X-Burger de R$ 12,00. A retirada mostra "R$ 24,00", e ao abrir aparecem a assinatura e "2× X-Burger — 03/11 às 20:10 — R$ 24,00".

## Regras e casos especiais
- Item cancelado na conta não entra.
- Se o item não tem hora própria (conta antiga), vale a hora da retirada.
- Se o PDV ainda não foi atualizado, os totais de cada funcionário aparecem como "—" (o app nunca soma por conta própria).
- Retirada de antes desta função mostra "O PDV ainda não enviou os itens desta retirada." até o PDV reenviar o mês (sozinho, na próxima abertura do caixa).
- A conta pode ter sido paga em parte com consumo e em parte de outro jeito: os itens mostrados são os da conta inteira, e o valor da retirada é só a parte lançada como consumo.

## De onde vêm os números
PDV (`PagamentoService`, itens da comanda) → nuvem (`consumo/mes-AAAA-MM` e `consumo/semana-AAAA-Www`: `retiradas[].itens`, `total`, `em_aberto`, `por_funcionario`, `por_dia`) → app.
No código: `nuvem/metricas.py::_publicar_consumo_mensal`, `nuvem/consumo.py::montar_consumo_do_mes` / `montar_consumo_da_semana` e `mobile/src/telas/ConsumoAba.tsx`.
