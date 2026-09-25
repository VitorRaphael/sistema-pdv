# Contrato da API local — Núcleo ↔ App do Atendente

> Parte do [[Projeto Turing]]. Serve o app de `mobile/` (V2 Fase 2).
> **Versão do contrato: 1** — IMPLEMENTADO em 2026-09-24 (V2 Fase 1) e
> CONSUMIDO desde 2026-09-25 (V2 Fase 2). As quatro rotas existem em
> `src/gestor_comercial/api/` e estão trancadas por
> `tests/integration/test_api_local.py`; do outro lado, `mobile/src/contrato.ts`
> é o espelho delas em TypeScript. Este documento é a verdade: mudar uma
> resposta aqui é quebrar o celular do garçom em campo, então a ordem é mexer
> no documento primeiro.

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

O endereço **e o token** também aparecem escritos embaixo do QR, selecionáveis:
é a segunda porta do pareamento, para câmera negada ou quebrada não deixar um
aparelho inútil no meio do salão (V2 Fase 2). Revogar apaga os dois da tela
junto com o QR.

O token é gerado com `secrets.token_urlsafe(32)`, vive um de cada vez e pode ser
revogado a qualquer momento pela mesma tela — a seção "Atendimento pelo Celular"
em Configurações. Gerar um código novo **invalida o anterior na hora**: é essa a
ferramenta do dono quando um celular some ou um atendente sai da equipe. O app o guarda e o envia em todas
as chamadas no header:

```
X-Token-Atendente: <token>
```

Token ausente ou errado → **401**. `GET /api/v1/saude` é a única rota fora dessa
regra, porque o app precisa poder pingar antes de parear.

## Rotas

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/v1/saude` | ping + `versao_contrato` + nome da loja + `pareado` |
| GET | `/api/v1/cardapio` | categorias, subcategorias e produtos vendáveis |
| GET | `/api/v1/mesas` | situação do salão |
| POST | `/api/v1/pedidos` | lança itens numa comanda e manda para a produção |

Toda resposta carrega `versao_contrato`. Se o app receber um número maior do que
conhece, ele mostra "atualize o aplicativo" em vez de quebrar em campo.

### `GET /api/v1/saude`

```json
{"versao_contrato": 1, "loja": "Food Truck do Zé", "pareado": true}
```

`pareado: false` significa que este PDV não tem token nenhum gravado — toda
outra rota vai responder 401, e o app manda o garçom procurar o QR em vez de
mostrar "erro de autenticação" para quem nunca pareou.

### `GET /api/v1/cardapio`

```json
{
  "versao_contrato": 1,
  "categorias": [
    {"id": 3, "nome": "Lanches", "subcategorias": [{"id": 7, "nome": "Podrão"}]}
  ],
  "produtos": [
    {"id": 88, "nome": "Podrão Simples", "preco": "12.00", "descricao": null,
     "categoria_id": 3, "subcategoria_id": 7, "is_combo": false}
  ]
}
```

Só o que é **vendável agora**: a rota usa a MESMA consulta que enche o
"Adicionar item" do PDV (categoria ativa, subcategoria ativa, produto ativo e
não arquivado), para o celular nunca oferecer o que acabou no balcão. Categoria
sem nenhum produto vendável **não aparece** — seria uma aba vazia no meio do
atendimento.

### `GET /api/v1/mesas`

```json
{
  "versao_contrato": 1,
  "mesas": [
    {"id": 12, "numero": 4, "status": "OCUPADA", "comanda_id": 41, "total": "38.00"}
  ]
}
```

`comanda_id` é o que o app devolve em `POST /pedidos` para acrescentar à conta
que já está na mesa.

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

`mesa_id` **ou** `comanda_id`, nunca os dois e nunca nenhum: mandar os dois é um
bug do app, e eleger um vencedor gravaria o pedido na conta errada de um cliente
de verdade — a resposta é 409. `itens` vazio é 422.

Quem fica gravado como usuário da venda é o **operador que abriu o caixa** no
PDV (decisão de 2026-09-24): o pedido do celular cai no mesmo turno que o dono
vê na tela, com o mesmo nome no relatório de fechamento. Sem caixa aberto, 409
com a mesma frase que o PDV mostra.

> **Buraco conhecido do v1 (2026-09-25):** não existe rota que liste
> funcionários, então o app **não tem de onde tirar** o `funcionario_id` e não
> manda o campo — a comanda vinda do celular fica sem garçom vinculado. É a
> única coisa que este documento promete e o app não faz. Resolver é acrescentar
> a rota aqui primeiro.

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
