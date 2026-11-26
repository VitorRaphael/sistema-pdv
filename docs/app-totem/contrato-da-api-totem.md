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

## Vitrine e adicionais (v1, acréscimo de 2026-11-26)

Reestruturação do cardápio do totem (plano em `docs/app-totem/vitrine-do-totem.md`).
Tudo aqui é **aditivo**: `versao_contrato` continua `1`, `/cardapio` não muda
(o app do atendente não percebe nada) e um item sem `adicionais` grava
exatamente como antes. O app novo descobre se o Núcleo tem a vitrine pelo
próprio `GET /totem/vitrine`: **404** = Núcleo antigo, e o app volta ao cardápio
por categorias de `/cardapio`, **sem oferecer adicional nem combo** (nada some
calado: o que não é oferecido não pode ser perdido).

### `GET /api/v1/totem/vitrine`

Só token de totem (atendente/dono: **403**). Monta, a cada chamada, o que o
totem mostra. Só entra produto **vendável agora** (a mesma regra de `/cardapio`).

```json
{
  "versao_contrato": 1,
  "secoes": [
    {"id": "3", "nome": "Lanches",
     "filtros": [{"id": 7, "nome": "Podrão", "produto_ids": [174, 173]},
                 {"id": 9, "nome": "Artesanais", "produto_ids": [158]}],
     "produto_ids": [174, 173, 158]}
  ],
  "produtos": [
    {"id": 177, "nome": "X-Tudo Duplo", "preco": "20.00", "descricao": "Pão, 2 Hamburgueres, ...",
     "is_combo": false, "foto": "9f2c41aa", "adicionais": [303, 302, 281, 283],
     "combos": [], "complemento_id": 1},
    {"id": 283, "nome": "Adicional - Bacon", "preco": "2.50", "descricao": null,
     "is_combo": false, "foto": null, "adicionais": [], "combos": [], "complemento_id": null}
  ],
  "sugestoes": {"secao_id": "6", "produto_ids": [115, 120, 118, 124]},
  "complementos": [
    {"id": 1, "titulo": "Turbine seu Lanche",
     "caixas": [{"titulo": "Combos", "tipo": "PRODUTOS", "produto_ids": [266, 267]},
                {"titulo": "Porções", "tipo": "PRODUTOS", "produto_ids": [253, 256, 257]},
                {"titulo": "Bebidas", "tipo": "PRODUTOS", "produto_ids": [115, 119, 120]},
                {"titulo": "Adicionais", "tipo": "ADICIONAIS", "produto_ids": []}]}
  ]
}
```

- **`secoes`** em ordem de exibição. `id` é texto (a seção automática
  `"outros"` não tem linha no banco). `filtros` são as subcategorias da
  seção, em ordem; `produto_ids` da seção é a união deles, na mesma ordem. Seção
  sem nenhum produto vendável **não vem**.
- A seção automática `"mais-pedidos"` **não existe mais** (o Vitor a tirou na
  segunda rodada, 2026-11-26). App que ainda a trate não quebra: ela só não vem.
- **Seção desligada** no banco não vem, e as subcategorias dela **saem do
  totem** (não caem em `"outros"`): é como "Doces" e as subcategorias de
  adicional ficam fora.
- **Produto fora da grade** (`vitrine_produtos_fora_da_grade`) não aparece em
  seção nenhuma, mas vem em `produtos`: ele é oferecido dentro de uma caixa
  ("Combo Fritas + Coca KS" só junto do lanche).
- Subcategoria que não foi posta em nenhuma seção, e produto sem subcategoria,
  vão para a seção final `"outros"` ("Mais opções"): produto novo cadastrado no
  PDV **nunca some do totem** por falta de configuração.
- **Produto que é adicional** (está em `adicionais` de algum produto) **não
  aparece em seção nenhuma**: só dentro da folha do lanche. Ele vem em
  `produtos` para o app ter nome e preço.
- **`adicionais`**: ids, em ordem, dos adicionais que o item aceita. Vêm da
  subcategoria do item; num combo, da subcategoria do seu **componente
  principal** (o de maior preço unitário).
- **`combos`**: combos vendáveis em que este produto é o componente principal,
  com quantidade 1. **Vazio** quando o produto tem `complemento_id` (as caixas
  substituem o "virar combo"). `economia` = soma avulsa dos componentes − preço do combo,
  calculada em `Decimal` no Núcleo; `null` quando não há economia. O app mostra
  como veio.
- **`sugestoes`**: tela única no fim do pedido. O app só a mostra se **nenhum**
  item da sacola pertencer à seção `secao_id`. `null` se não configurada.
- **`complemento_id`** (acréscimo da segunda rodada): o complemento que a folha
  deste produto abre, ou `null`. Vem da subcategoria do produto.
- **`complementos`**: título da folha ("Turbine seu Lanche", "Escolha sua
  bebida") e as **caixas** em ordem. Caixa `"PRODUTOS"` lista itens vendáveis e
  que não são adicional; o app os põe no pedido como **linhas próprias** (item
  comum, sem `adicionais`, nada novo para o Núcleo conferir). Caixa
  `"ADICIONAIS"` vem com `produto_ids` vazio: mostra os `adicionais` do próprio
  produto, que vão no campo `adicionais` do item, como antes. Caixa sem nada
  vendável não vem; complemento sem caixa nenhuma não vem, e os produtos dele
  ficam com `complemento_id: null`. Núcleo da primeira rodada não manda os dois
  campos: o app trata ausente como `null`/`[]`.

### `GET /api/v1/totem/fotos/{produto_id}`

Só token de totem. Devolve o JPEG do produto (`image/jpeg`), a versão grande
quando existir e a miniatura de 120×120 enquanto não. Cabeçalho `ETag`; com
`If-None-Match` igual, **304** sem corpo. **404** se o produto não tem foto ou não
é vendável. O campo `foto` em cada produto da vitrine traz a versão (`ETag`)
para o app saber quando baixar de novo, ou `null` sem foto.

### Adicionais no pedido (`/totem/previa` e `/totem/pedidos`)

Cada item ganha o campo opcional `adicionais`:

```json
{"produto_id": 177, "quantidade": 2, "observacao": "sem cebola",
 "adicionais": [{"produto_id": 283, "quantidade": 1}, {"produto_id": 302, "quantidade": 2}]}
```

- A quantidade do adicional é **por unidade** do item: 2× X-Tudo Duplo com
  1 Bacon = 2 Bacons cobrados.
- Limites (**422**): até 6 adicionais por item, quantidade de 1 a 5, sem
  `produto_id` repetido.
- **409** se o adicional não for vendável ou **não for aceito por aquele item**
  (`"<adicional> não pode ser adicionado a <item>."`). O Núcleo confere contra a
  mesma regra da vitrine; o app não decide nada.
- Na gravação, cada adicional vira um item da comanda com preço e custo
  congelados próprios e `item_pai_id` apontando para o item. Total, caixa,
  relatórios e espelho somam como sempre (é item comum).
- Cancelar o item no PDV cancela os adicionais dele junto.

A prévia devolve os adicionais **dentro** da linha do item:

```json
{"produto_id": 177, "nome": "X-Tudo Duplo", "quantidade": 2, "unitario": "20.00",
 "subtotal": "40.00", "observacao": "sem cebola",
 "adicionais": [{"produto_id": 283, "nome": "Adicional - Bacon", "quantidade": 2,
                 "unitario": "2.50", "subtotal": "5.00"}]}
```

`quantidade` do adicional na prévia já é o total (por unidade × quantidade do
item). `total` da prévia e do pedido inclui os adicionais.

Na cozinha e na via do cliente o adicional sai **embaixo do item**, na impressora
do item (mesmo que o adicional seja de outra categoria). No recibo, que é a
conta, cada adicional continua sendo uma linha com o preço dele
(`Adicional - Bacon  2 x 2,50`):

```
2x X-TUDO DUPLO
   + 2x Bacon
   [!] OBS: sem cebola
```

## Fora deste contrato (v1 — Modo A)

Cobrança Pix (Modo B) e maquininha (Modo C) · `GET /api/v1/totem/pedidos/{id}` ·
cancelamento pelo totem · desconto · WebSocket · dado de cartão em qualquer campo.
