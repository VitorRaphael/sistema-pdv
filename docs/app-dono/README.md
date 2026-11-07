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

## Índice
- [Início](inicio.md): título da loja, barra de abas, card "Visão Geral"
- [Caixa](caixa.md): fechamento de cada turno, com os itens vendidos como na notinha do PDV
- [Funcionários → Consumo](consumo.md): retiradas com assinatura e os itens levados
