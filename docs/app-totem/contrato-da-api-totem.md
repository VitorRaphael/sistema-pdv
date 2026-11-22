# Contrato da API local — Núcleo ↔ App do Totem (v1 — implementado, 2026-11-19)

> Parte do [[Projeto Turing]]. Complementa o contrato publicado em
> [[docs/mobile/contrato-da-api]] com as rotas exclusivas do **Totem (Modo A:
> o cliente monta o pedido no tablet e paga no caixa)**.
> `versao_contrato` continua `1` (rotas e campos exclusivamente aditivos).

## Pareamento e matriz de acesso

O totem usa um token independente (`token_totem` em `preferencias`), enviado no
mesmo header `X-Token-Atendente`. Gerar ou revogar o token do totem não afeta o
token do atendente (`token_atendente`) e vice-versa.

- Token ausente ou inválido → **401** (`NaoAutorizadoError`).
- Token válido de papel não autorizado → **403** (`AcessoNegadoError`).

| Rota | Atendente | Totem |
|---|---|---|
| `GET /api/v1/saude` | livre | livre |
| `GET /api/v1/cardapio`, `GET /api/v1/cardapio/fotos` | ✔ | ✔ |
| `GET /api/v1/mesas`, `POST /api/v1/pedidos`, `GET /api/v1/comandas/{id}`, cancelamentos, `GET /api/v1/comandas/{id}/pagamento`, `POST .../fechar-conta`, `GET /api/v1/funcionarios`, `POST .../pagamentos` | ✔ | **403** |
| `POST /api/v1/totem/previa`, `POST /api/v1/totem/pedidos`, `POST /api/v1/totem/sair` | **403** | ✔ |

QR do totem:

```text
gestorcomercial://parear?v=1&papel=totem&url=<url>&token=<token_totem>
```

## Limites de validação (Pydantic — 422)

Aplicados aos corpos das rotas de prévia e pedido do totem:

- `itens`: mínimo **1**, máximo **30** linhas.
- `quantidade`: inteiro de **1** a **20**.
- `observacao`: opcional, máximo **80** caracteres.
- `chave` (em `/totem/pedidos`): obrigatória, **UUID v4** válido.
- `senha` (em `/totem/sair`): máximo **32** caracteres.

## Rotas do Totem

### `GET /api/v1/saude`

```json
{"versao_contrato": 1, "loja": "Food Truck do Zé", "pareado": true, "caixa_aberto": true}
```

Campo aditivo `caixa_aberto: bool` para o totem alternar entre a tela de
cardápio e a tela de fechado sem exigir token.

### `POST /api/v1/totem/previa`

Calcula linhas e total em `Decimal` **sem gravar nada no banco**, usando a mesma
função de preço congelado da gravação.

Corpo:

```json
{
  "itens": [
    {"produto_id": 88, "quantidade": 2, "observacao": "sem cebola"}
  ]
}
```

Resposta **200**:

```json
{
  "versao_contrato": 1,
  "linhas": [
    {
      "produto_id": 88,
      "nome": "X-Burger",
      "quantidade": 2,
      "unitario": "19.00",
      "subtotal": "38.00",
      "observacao": "sem cebola"
    }
  ],
  "total": "38.00"
}
```

- **409**: sem caixa aberto (mesma frase do PDV) ou produto desativado/arquivado (frase do PDV).
- **404**: produto inexistente.
- **422**: violação dos limites acima.

### `POST /api/v1/totem/pedidos`

Cria sempre uma **comanda nova** de balcão com `origem = "TOTEM"` e
`numero_pedido` sequencial por turno (`caixa_id`), começando em `1` a cada
abertura de caixa e exibido como `"T-001"` (prefixo `T`, 3 dígitos). Tudo ou
nada numa única transação (comanda + itens + chave de idempotência).

Corpo:

```json
{
  "chave": "550e8400-e29b-41d4-a716-446655440000",
  "nome_cliente": "Vitor",
  "tipo_consumo": "VIAGEM",
  "itens": [
    {"produto_id": 88, "quantidade": 2, "observacao": "sem cebola"}
  ]
}
```

Campos opcionais no corpo:
- `nome_cliente`: string até 40 caracteres (impresso na via do cliente, cozinha e recibo quando informado).
- `tipo_consumo`: `"LOCAL"` (`"CONSUMIR NO LOCAL"`) ou `"VIAGEM"` (`"PARA LEVAR"`), impresso nos cupons do pedido quando informado.

Resposta **201** (criação):

```json
{
  "versao_contrato": 1,
  "comanda_id": 412,
  "numero": "T-017",
  "total": "38.00",
  "impressao": {"sucesso": true, "enfileirado": false, "mensagem": null}
}
```

- **200** (reenvio com a mesma `chave` do escopo `PEDIDO_TOTEM`): devolve o mesmo
  corpo (`comanda_id`, `numero`, `total`, `impressao`) e **NÃO reimprime**.
- **409**: `chave` já usada em outro escopo (`"Esta chave já foi usada em outra operação."`),
  sem caixa aberto ou produto desativado/arquivado.
- **422**: violação dos limites acima ou `chave` fora do formato UUID v4.

### `POST /api/v1/totem/sair`

Valida a senha para sair do modo quiosque no tablet.

Corpo:

```json
{"senha": "1234"}
```

- **204 No Content**: senha Operacional ou Master confere (`validar_pin_nivel(senha, nivel_minimo=2)`); zera o contador de tentativas erradas.
- **401** (`NaoAutorizadoError`): `"Senha inválida."` (inclui Senha de Login, nível 1).
- **403**: token de atendente.
- **429**: `"Muitas tentativas. Aguarde 5 minutos."` — após 5 senhas erradas seguidas, bloqueia novas tentativas (mesmo com a senha correta) por 5 minutos em memória.

## Impressão no Modo A

1. **Na criação (`POST /api/v1/totem/pedidos`)**: grava primeiro e depois
   imprime **somente a via do cliente** (na impressora padrão, com o número
   `T-017`, itens, total, `"PAGUE NO CAIXA"` e `"COMPROVANTE SEM VALOR FISCAL"`).
   **Nada sai na cozinha ainda.** Falha de impressora vai para a fila de
   contingência e a resposta continua **201** com `impressao.sucesso = false`.
2. **Na quitação (no PDV ou na API de pagamento)**: `imprimir_ao_quitar` envia a
   **produção pendente para a cozinha** (somente para comandas `origem = "TOTEM"`)
   e o **recibo** para a impressora padrão. Pagamento parcial não envia para a
   cozinha. Comandas normais mantêm exatamente o comportamento atual (só recibo).

## Fora deste contrato (v1 — Modo A)

Cobrança Pix (Modo B) e maquininha (Modo C) · `GET /api/v1/totem/pedidos/{id}` ·
cancelamento pelo totem · desconto · WebSocket · dado de cartão em qualquer campo.
