# Totem — como o cliente paga (2026-11-18)

O contrato atual de `POST /comandas/{id}/pagamentos` **registra** um pagamento
que já aconteceu. Ele não cobra ninguém. Cobrar de verdade é a parte difícil do
totem, e há três caminhos, do mais simples ao mais caro.

| Modo | Como funciona | Depende de | Risco |
|---|---|---|---|
| **A. Paga no balcão** | O totem monta o pedido e mostra o número. O cliente paga na maquininha do atendente e este confirma no PVD. | nada novo | nenhum de pagamento |
| **B. Pix no tablet** | O PVD gera um QR Pix dinâmico, o tablet o mostra e a confirmação chega por um PSP. | internet + um PSP | webhook, conciliação |
| **C. Cartão na maquininha do dono** | O PVD manda o valor pela **API em nuvem do adquirente** e o cliente passa o cartão na máquina. | internet + credenciais do adquirente | integração por adquirente |

**Recomendação: A primeiro, depois B, e C só quando o adquirente for conhecido.**
O modo A já valida o fluxo inteiro (pedido, número, impressão, cozinha) sem
tocar em dinheiro, e funciona sem internet.

## Regras que valem nos três modos

- Dado de cartão **nunca** toca o código do Turing. O cartão é lido pela camada do
  adquirente; o Turing só recebe "aprovado/recusado" e um identificador. Se alguma
  tela do app capturar número de cartão, o projeto entra em PCI-DSS e deixa de
  ser viável.
- O pedido só vai para a cozinha **depois** da confirmação de pagamento nos
  modos B e C. No modo A vai na hora, com o selo "AGUARDANDO PAGAMENTO" no
  ticket (decisão a tomar: ver perguntas abaixo).
- Cobrança duplicada é o pior defeito possível. Todo pagamento leva uma **chave
  de idempotência** gerada pelo totem; o Núcleo recusa a segunda com a mesma
  chave. Hoje o contrato resolve isso só desligando o botão, o que não basta num
  aparelho sem supervisão, com Wi-Fi instável.
- Conciliação: pagamento aprovado na maquininha/PSP e não registrado no PVD
  (queda no meio) precisa de um caminho de reconciliação por identificador da
  transação. Sem isso o caixa não fecha.

## O que foi e o que não foi verificado

- **Verificado em documentação oficial:** Stone, PagBank, Cielo e Mercado Pago
  só aceitam app de terceiros dentro do terminal por parceria e homologação; o
  dono não instala sozinho. Existem APIs em nuvem para o sistema de vendas mandar
  a cobrança ao terminal do dono (Stone Connect, Mercado Pago Point API).
- **Não verificado (hipótese):** o nível de exigência dessas APIs para um
  desenvolvedor sem parceria, custo, prazo e divisão de receita. Perguntar ao
  comercial de cada adquirente, por escrito.
- **Não verificado:** Getnet e Rede como plataforma aberta.

## Perguntas em aberto

- Pedido do modo A vai para a cozinha antes ou depois de pago? (Food truck costuma preferir depois: evita pedido fantasma. Mas atrasa a produção.)
- Pix: qual PSP, e o Pix cai na conta do dono ou numa conta intermediária?
- Cartão: o totem aciona a maquininha do dono, que fica no balcão, ou o cliente a leva? (Segurança e fila.)
