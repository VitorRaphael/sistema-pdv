# App do Totem — o cliente pede e paga sozinho (proposta, 2026-11-18)

> Parte do [[Projeto Turing]]. É o terceiro cliente do Núcleo, ao lado do
> [[docs/mobile/contrato-da-api|app do atendente]] e do [[docs/app-dono/README|app do dono]].
> Estado: **ideia discutida e desenhada; nenhuma linha de código escrita.**
> A origem e as restrições estão em [[docs/ideia-maquininha/auditoria-2026-11-18]].

## O que é

Um **tablet** no balcão do food truck, por onde o próprio cliente escolhe os
itens, revisa, paga e recebe o **número do pedido**. O pedido cai na cozinha
pela mesma fila de impressão do atendente, e a **via do cliente** sai na mesma
impressora térmica do PVD. O tablet não imprime nada.

| Papel | Com quem fala | Precisa de |
|---|---|---|
| Atendente | o Núcleo, pela Wi-Fi da loja | o QR do caixa |
| Dono | o Firestore, pela internet | e-mail, senha e vínculo |
| **Totem** | **o Núcleo, pela Wi-Fi da loja** | **QR de pareamento próprio, token de escopo restrito** |

## Por que o totem é um cliente do Núcleo, e não uma arquitetura nova

O PVD já é a autoridade dos dados: caixa, comandas, fila de impressão, regras
financeiras. A auditoria de 2026-11-18 (cinco papéis, todos hostis) concluiu que
**o dado crítico não pode morar num aparelho portátil** e que o caminho é um nó
local fixo com clientes finos. O PC do food truck já é esse nó. O totem só
acrescenta uma tela e um token.

```
Tablet (totem)  ──Wi-Fi da loja──►  PVD (PC do food truck)  ──►  impressora térmica
                                        │  ├─ cardápio, comanda, caixa
Maquininha do dono ◄── API em nuvem ────┘  └─ pedido (cozinha) + via do cliente (nº)
(só cobra)             do adquirente
```

## O que já existe e se reaproveita (conferido no contrato da API, 2026-11-18)

| Peça do totem | O que existe | Situação |
|---|---|---|
| Cardápio com fotos e categorias | `GET /api/v1/cardapio` | pronto |
| Lançar o pedido e mandar à cozinha | `POST /api/v1/pedidos` | pronto |
| Registrar o pagamento | `POST /api/v1/comandas/{id}/pagamentos` | pronto, mas **registra, não cobra** |
| Parear o aparelho | QR + `X-Token-Atendente` | reaproveita, com escopo novo |
| Falha de impressão não perde o pedido | `impressao.enfileirado` | pronto |

## O que falta (ver [[docs/app-totem/contrato-da-api-totem]] e [[docs/app-totem/pagamento]])

1. O app do totem (APK próprio, **não** Expo Go, modo quiosque).
2. **Pedido sem mesa.** Conferido em 2026-11-18: a comanda de balcão **existe**, mas
   nenhuma rota da API a abre, e `abrir_balcao` reaproveita a vazia (dois clientes
   cairiam na mesma comanda). O totem precisa de comanda sempre nova. O número do
   pedido hoje é o id da comanda; "A-017" por turno é decisão em aberto.
3. Via do cliente com o número, impressa pelo PVD na confirmação.
4. Token do totem com escopo restrito.
5. Chave de idempotência por pedido e por pagamento.
6. A cobrança real (três caminhos, em [[docs/app-totem/pagamento]]).

## Regras que o totem herda (não negociáveis)

- **O app nunca calcula dinheiro.** Todo valor chega como string do Núcleo.
- **Falha de impressão não é erro.** O pedido existe; avisa-se em âmbar.
- **O caixa nunca depende da internet.** O totem em modo "paga no balcão" e o
  pedido em si funcionam sem internet; só Pix e cartão por API dependem dela.
- **Sem caixa aberto, sem pedido.** O totem mostra "fechado", não um erro de rede.

## Ordem de construção proposta

1. Núcleo: pedido de balcão com número, via do cliente, token com escopo, idempotência — tudo com teste.
2. Totem no modo A (cliente monta o pedido, paga no balcão) em um tablet de teste.
3. Pix no tablet (modo B), depois de escolher o PSP.
4. Cartão pela API em nuvem do adquirente (modo C), depois da resposta do comercial.

## Perguntas em aberto

- Qual é o adquirente e o modelo da maquininha do pai do Vitor?
- Qual é o tablet (modelo, tamanho de tela)?
- Na primeira versão o cliente paga no totem ou aceita pagar no balcão?
- A loja do pai é MEI? A via do cliente é **comprovante não fiscal** e precisa vir rotulada assim.
