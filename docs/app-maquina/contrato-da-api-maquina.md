# Contrato da API local — Núcleo ↔ App Máquina (v0, RASCUNHO, 2026-11-26)

> Parte do [[docs/app-maquina/README|App Máquina]]. Complementa
> [[docs/mobile/contrato-da-api]] e [[docs/app-totem/contrato-da-api-totem]].
> **Nada disto está implementado.** É a proposta para a fase M1. Regra do projeto:
> o contrato muda antes da rota. `versao_contrato` continua `1`, porque tudo aqui é aditivo.

## Ideia central: a cobrança nasce no Núcleo

Hoje, `POST /comandas/{id}/pagamentos` **registra** um pagamento que já aconteceu fora do
sistema. Na máquina, o Turing **dispara** a cobrança, então ela precisa existir no Núcleo
**antes** de o cartão passar:

```
PENDENTE ──(aprovada)──► APROVADA ──► pagamento registrado (mesmo commit)
    │
    ├──(recusada / abortada / erro)──► FALHOU   (nada registrado; pode criar outra)
    └──(sem resposta por N min)──────► EXPIRADA (o PDV alerta: conferir na máquina)
```

O `cobranca_id` é a chave de idempotência de tudo o que vem depois.

## Papéis e acesso

O App Máquina usa os **mesmos tokens** de hoje (`token_atendente` ou `token_totem`). A
máquina se identifica com o header extra `X-Dispositivo: maquina/<numero-de-serie>`.

| Rota | Atendente | Totem |
|---|---|---|
| `POST /api/v1/cobrancas` | ✔ (qualquer comanda aberta) | ✔ (só comandas `TOTEM` criadas por ele) |
| `POST /api/v1/cobrancas/{id}/resultado` | ✔ | ✔ |
| `GET /api/v1/cobrancas/{id}` | ✔ | ✔ |
| `POST /api/v1/totem/pedidos/{id}/desistir` | **403** | ✔ |

## `POST /api/v1/cobrancas` → 201

```json
{"comanda_id": 42, "valor": "44,00", "forma": "CREDITO", "parcelas": 1, "chave": "<uuid v4>"}
```

- `valor` (texto, aceita vírgula): **obrigatório para o atendente** (pode ser parcial).
  **Omitido no totem**: o Núcleo usa o restante da comanda.
- `forma`: `CREDITO | DEBITO | PIX`. Voucher fica de fora no v0, porque `FormaPagamento` não o tem.
- `parcelas`: 1 no v0 (parcelado é decisão do dono, ver perguntas).
- `chave`: idempotência da criação. Reenviar a mesma `chave` devolve a mesma cobrança.

Resposta:

```json
{"cobranca_id": "c-7f3a…", "comanda_id": 42, "status": "PENDENTE",
 "valor": "44.00", "valor_centavos": 4400, "referencia": "T042C1",
 "forma": "CREDITO", "parcelas": 1, "criada_em": "2026-11-26T19:02:11"}
```

- **`valor_centavos`** é o número que vai direto para a PlugPag. O app não converte.
- **`referencia`** tem no máximo 10 caracteres, só letras e números (regra da PlugPag),
  e vai em `userReference`, o que liga a transação da PagBank à comanda.
- Erros: **409** se a comanda já foi quitada ou cancelada, se o valor passa do restante,
  se o caixa está fechado ou se a comanda já tem outra cobrança `PENDENTE`; **422** se o
  valor for menor que R$ 1,00 (mínimo da PlugPag).

## `POST /api/v1/cobrancas/{id}/resultado` → 200

Aprovada:

```json
{"status": "APROVADA",
 "transacao": {"transaction_code": "…", "transaction_id": "…", "nsu": "…", "host_nsu": "…",
               "auto_code": "…", "bandeira": "VISA", "tipo": "CREDITO", "parcelas": 1,
               "valor_centavos": 4400, "terminal": "PB3S…", "data_hora": "2026-11-26T19:02:40"}}
```

Falhou:

```json
{"status": "FALHOU", "motivo": "RECUSADA | ABORTADA | ERRO", "codigo": "…", "mensagem": "…"}
```

Regras:

- `APROVADA` registra o pagamento **no mesmo commit** em que muda o status, como o
  `POST .../pagamentos` com `chave` já faz hoje. Ao quitar, o PDV imprime cozinha e recibo.
- `transacao.valor_centavos` **diferente** de `valor_centavos` → **409** `ESTORNAR`.
- Reenviar o mesmo resultado → **200** com a mesma resposta (idempotente).
- `transaction_code` **único** no banco: a mesma transação nunca entra duas vezes.
- Se a comanda deixou de aceitar o pagamento (quitada no caixa enquanto o cliente passava o
  cartão), responde **409** com `{"acao": "ESTORNAR"}`. O app estorna, avisa e manda
  `POST .../resultado` com `{"status": "ESTORNADA", ...}` para registro.
- Resposta da aprovação: a mesma de `POST .../pagamentos` hoje
  (`{comanda_id, total_conta, total_pago, restante, comanda_fechada, impressao}`) mais `numero_pedido` no totem.

## `GET /api/v1/cobrancas/{id}` → 200

Devolve o estado atual. É usado pela reconciliação quando o app reabre com um resultado
guardado e não sabe se o Núcleo recebeu.

## Totem: `pagamento: "NA_MAQUINA"` em `POST /api/v1/totem/pedidos`

Campo novo, opcional. Padrão `"NO_CAIXA"` (comportamento atual, Modo A). Com `"NA_MAQUINA"`:

- a comanda nasce **sem** imprimir a via "PAGUE NO CAIXA";
- nada vai à cozinha até `APROVADA`, como já é hoje;
- se o cliente desistir, o app chama `POST /api/v1/totem/pedidos/{id}/desistir`, que
  cancela **sem senha** apenas se não houver pagamento nem cobrança `PENDENTE`/`APROVADA` (senão **409**);
- se o cliente escolher "pagar no caixa", o app chama `POST /api/v1/totem/pedidos/{id}/no-caixa`,
  que imprime a via do cliente e cai no fluxo do Modo A.

## Banco (proposta)

Tabela `cobrancas`: `id`, `comanda_id`, `chave` (única), `status`, `valor` (`Numeric`),
`forma`, `parcelas`, `referencia`, `dispositivo`, `criada_em`, `finalizada_em`,
`transaction_code` (única, nula), `transaction_id`, `nsu`, `host_nsu`, `auto_code`, `bandeira`,
`motivo_falha`, `pagamento_id` (FK, nulo). Uma migration Alembic nova.
**Nunca** guardar BIN, nome do portador ou número do cartão.

## PDV

- Mesas e Comanda mostram **"Cobrando na máquina…"** enquanto houver cobrança `PENDENTE`. Fechar a
  mesa pelo caixa nesse momento pede confirmação.
- Cobrança `EXPIRADA` vira alerta: "conferir na máquina se passou".
- O pagamento aparece no fechamento com a forma (crédito/débito/Pix) e "via máquina".

## Pareamento (HTTPS)

O QR ganha `v=2`, a URL `https://` e a impressão digital do certificado:

```text
gestorcomercial://parear?v=2&papel=totem&url=https://192.168.0.12:8443&token=<token>&fp=<sha256-do-certificado>
```

Os apps atuais continuam lendo o `v=1` e o `http://`. Pendente da resposta da PagBank
sobre HTTPS na rede local (ver [[docs/app-maquina/roteiro-parceria-pagbank]]).

## Perguntas em aberto (decisão do Vitor)

- Aceitar **parcelado** na máquina? Se sim, juros por conta do cliente (comprador) ou da loja (vendedor)?
- O totem aceita **Pix** na máquina, ou só cartão? (O Pix na tela pequena pode confundir.)
- Quanto tempo uma cobrança fica `PENDENTE` antes de virar `EXPIRADA`? (proposta: 3 min)
- O atendente pode **dividir a conta** em várias cobranças na máquina? (proposta: sim, até zerar o restante)
