# Guia do app do dono

A fonte de verdade, tela a tela, de **como cada card, métrica e funcionalidade do app do dono funciona**.
Existe para virar, mais tarde, o site ou o vídeo explicativo do app (o texto é escrito para quem NÃO é programador).

## Regra de manutenção (pedido do Vitor, 2026-11-02)
- Toda resolução e explicação de card, métrica ou funcionalidade é anotada aqui assim que fica pronta.
- Guarda-se **só a resolução final**. Se mudarmos de ideia, o texto é **reescrito**, não acumulado: nada de "antes era assim". O histórico fica no git.
- Um arquivo por tela (ou grupo de telas). Cada card segue o modelo abaixo.

## Modelo de um card/métrica
1. **Para que serve** (a pergunta do dono que ele responde)
2. **O que aparece na tela** (e o que cada elemento significa)
3. **Como é calculado** (em português simples, com um exemplo numérico)
4. **Regras e casos especiais** (poucos dias, sem histórico, cores)
5. **De onde vêm os números** (PDV → nuvem → app) e **onde está no código**

## Regra de todas as telas: o PDV calcula, o app mostra (Fase D, 2026-11-22)
O app do dono **não soma, não divide, não arredonda e não prevê** nada. Todo número que aparece (valores, médias, porcentagens, barras, previsão) foi calculado no PDV, em centavos exatos, e chega pronto. Por isso as telas com escolha de período oferecem **Dia**, **Semana** (de segunda a domingo) e **Mês**, com setas para voltar no tempo: cada uma dessas escolhas é um resumo que o PDV já publica. Não existe "de tal dia a tal dia", porque esse recorte obrigaria o celular a somar. Quando o resumo de um período ainda não chegou, a tela diz "Sem dados neste período" e nunca mostra zero inventado.

## Índice
- [Visão Geral](inicio.md): título da loja, barra de abas, vendas do mês e análise de hoje
- [Caixa](caixa.md): fechamento de cada turno, com os itens vendidos como na notinha do PDV
- [Funcionários → Consumo](consumo.md): retiradas com assinatura e os itens levados
- [Funcionários → Atendentes](atendentes.md): quem vendeu quanto no período e o ritmo de cada atendente
- [Produtos](produtos.md): o ranking do período, do mais vendido ao menos vendido
- [Vendas](vendas.md): a tabela do mês, dia a dia, e o total do mês
- [Desempenho](desempenho.md): campeões de 30 dias, previsão da semana e do mês, melhores dias
- [Bater Pedidos](bater-pedidos.md): o app do atendente dentro do app do dono, o consumo do dono e a assinatura em tela cheia
- [Avisos](avisos.md): caixa aberto e fechado, sangrias, reforços, despesas e cancelamentos, com filtros
