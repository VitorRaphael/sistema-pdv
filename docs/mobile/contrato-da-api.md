# Contrato da API local — Núcleo ↔ App do Atendente

> Parte do [[Projeto Turing]]. Serve o app de `mobile/` (V2 Fase 2).
> **Versão do contrato: 1** — ainda não implementado; este documento é o alvo da
> Fase 1 e passa a ser a verdade quando as rotas existirem.

## Como é a conversa

O Núcleo sobe um servidor HTTP **só enquanto o PDV está aberto**, na porta 8000
(ou a primeira livre até 8010), em `0.0.0.0`. O celular está na mesma Wi-Fi e
fala com `http://<ip-do-pdv>:<porta>`. Não há nuvem no meio, não há TLS (rede
fechada do food truck) e não há descoberta automática: o endereço chega pelo QR.

## Pareamento

A tela de pareamento do PDV mostra um QR com:

```
gestorcomercial://parear?v=1&url=http://192.168.0.12:8000&token=<token>
```

O token é gerado com `secrets.token_urlsafe(32)`, vive um de cada vez e pode ser
revogado a qualquer momento pela mesma tela. O app o guarda e o envia em todas
as chamadas no header:

```
X-Token-Atendente: <token>
```

Token ausente ou errado → **401**. `GET /api/v1/saude` é a única rota fora dessa
regra, porque o app precisa poder pingar antes de parear.

## Rotas

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/v1/saude` | ping + `versao_contrato` + nome da loja |
| GET | `/api/v1/cardapio` | categorias, subcategorias e produtos vendáveis |
| GET | `/api/v1/mesas` | situação do salão |
| POST | `/api/v1/pedidos` | lança itens numa comanda e manda para a produção |

Toda resposta carrega `versao_contrato`. Se o app receber um número maior do que
conhece, ele mostra "atualize o aplicativo" em vez de quebrar em campo.

## `POST /api/v1/pedidos`

```json
{
  "mesa_id": 12,
  "comanda_id": null,
  "pin": "1234",
  "funcionario_id": 3,
  "itens": [
    {"produto_id": 88, "quantidade": 2, "observacao": "sem cebola"}
  ]
}
```

O `pin` é a **Senha de Login da loja** (na Fase 1 o sistema não tem PIN por
funcionário — ele foi removido no §3.13 e volta na Fase 1.5). Quem lançou vem do
`funcionario_id`, que o app escolhe numa lista e o Núcleo grava por
`definir_atendente`.

Resposta **201**:

```json
{
  "versao_contrato": 1,
  "comanda_id": 41,
  "origem": "MESA",
  "itens_lancados": 1,
  "total": "38.00",
  "impressao": {"sucesso": true, "enfileirado": false, "mensagem": null}
}
```

## Duas regras que o app precisa obedecer

**1. O app nunca calcula dinheiro.** Todo valor chega como **string** (`"38.00"`),
nunca como número JSON, porque float destrói centavo. O app exibe o que recebeu e
mais nada; qualquer total vem calculado do Núcleo.

**2. Falha de impressão não é erro.** A venda já está gravada e o cliente já
pediu. Se o cupom não saiu, a resposta continua **201**, com
`impressao.enfileirado: true` e a mensagem do Núcleo. O app mostra isso em
**âmbar** — "pedido registrado, avise a cozinha" — nunca em vermelho, e **nunca**
oferece "tentar de novo": reenviar duplicaria o pedido.

## Erros

Corpo sempre `{erro, mensagem, codigo}`, onde `codigo` é o nome da classe da
exceção — para o app decidir comportamento sem ler português.

| Status | Quando |
|---|---|
| 401 | token ou PIN inválido |
| 403 | acesso negado |
| 404 | mesa, comanda ou produto inexistente |
| 409 | regra de negócio (sem caixa aberto, produto arquivado, comanda fechada) |
| 422 | corpo malformado |
| 500 | erro inesperado (o detalhe fica no `gestor.log`, nunca no corpo) |

## Fora do contrato v1, de propósito

Sem WebSocket ou push (o app pergunta quando precisa) · sem rotas de pagamento,
fechamento de conta, cancelamento de item, caixa ou relatórios — tudo que pede
olho humano e PIN de gerente continua só no PDV · sem idempotência por chave de
requisição: na Fase 1 o app desabilita o botão durante o envio.
