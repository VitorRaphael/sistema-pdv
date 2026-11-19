# Contrato da API local — Núcleo ↔ App do Totem (PROPOSTA, 2026-11-18)

> **Nada aqui existe no código.** Segue a regra do projeto: mudança de contrato
> entra **neste documento primeiro**, depois no código. O contrato publicado
> continua sendo [[docs/mobile/contrato-da-api]]; este só descreve o que o totem
> acrescentaria. Tudo marcado **(a confirmar)** depende de ler o código antes.

## Pareamento e escopo

O totem pareia como o atendente (QR + token no header), mas com um **token de
papel TOTEM**. Hoje o token do atendente tem acesso amplo; o do totem só pode:

| Pode | Não pode |
|---|---|
| `GET /cardapio` | ver ou cancelar comanda de outra pessoa |
| criar pedido de balcão | cancelar item ou conta |
| consultar e pagar o **próprio** pedido | fechar conta de mesa, ver caixa, funcionários |

Token revogável pela mesma tela de Configurações; gerar novo invalida o anterior.
Um token por papel, para revogar o totem sem derrubar o atendente.

## Rotas propostas

| Método | Rota | Para quê |
|---|---|---|
| POST | `/api/v1/totem/pedidos` | cria o pedido de balcão e devolve o **número** |
| GET | `/api/v1/totem/pedidos/{id}` | situação do próprio pedido (aguardando pagamento, pago, em produção) |
| POST | `/api/v1/totem/pedidos/{id}/pagamento` | inicia a cobrança (modo B ou C) ou confirma (modo A) |
| GET | `/api/v1/saude` | já existe; informar `caixa_aberto` para o totem mostrar "fechado" (não confirmado se já informa) |

### `POST /api/v1/totem/pedidos`

```json
{"chave": "uuid-gerado-pelo-totem", "itens": [{"produto_id": 88, "quantidade": 2, "observacao": "sem cebola"}]}
```

Resposta 201: `{pedido_id, numero: "A-017", total: "38.00", impressao: {...}}`.

- `chave` é a **idempotência**: o mesmo `chave` devolve o mesmo pedido, nunca outro.
  O contrato v1 deixou isso de fora de propósito; o totem exige.
- `numero` é único por turno, gerado pelo Núcleo. O totem nunca o calcula.
- Sem caixa aberto: 409 com a frase do PDV, e o totem mostra "fechado".
- Produto desativado ou arquivado: 409, como hoje.

### Impressão

Na confirmação o Núcleo dispara duas coisas pela fila de impressão que já existe:
o **ticket da cozinha** (como o pedido do atendente) e a **via do cliente** com o
número, os itens, o total e o rótulo **"COMPROVANTE SEM VALOR FISCAL"**. Falha
de impressão continua sendo 201 com `enfileirado: true`; o totem mostra o número
na tela de qualquer jeito.

## O que o Núcleo precisa ganhar

1. **Abrir comanda de balcão pela API.** A comanda de balcão já existe (`mesa_id` nulo, `abrir_balcao`, e `origem` já devolve `BALCAO`), mas nenhuma rota a abre. E `abrir_balcao` **reaproveita a vazia** que estiver aberta: para o totem isso daria a mesma comanda a dois clientes, então o totem usa um método que **sempre cria uma nova** (conferido no código em 2026-11-18).
   Número do pedido: hoje é o id da comanda (global). Por turno ("A-017") exigiria coluna e migração; **decisão em aberto**.
2. Papel de token (ATENDENTE, TOTEM) e a checagem de escopo em cada rota.
3. Tabela de idempotência (padrão da `pedidos_remotos`: o banco recusa o duplicado, não um `if`). Hoje **não existe** nas rotas locais.
3b. Campo de **identificador de transação** em `pagamentos` (hoje não existe), para conciliar com a maquininha ou o PSP.
4. Formatador da via do cliente (ao lado do `recibo_formatter`). Hoje há comanda, pré-conta e recibo; o recibo só sai ao quitar, então a via com número antes do pagamento é documento novo (ou a pré-conta com outro título).
5. Segundo token (`token_totem`) ao lado do `token_atendente`, que hoje é único e sem papel.

## Fora deste contrato, de propósito

Sem WebSocket (o totem pergunta a situação do pedido a cada poucos segundos) ·
sem cancelamento pelo totem · sem desconto · sem dado de cartão em nenhum campo.
