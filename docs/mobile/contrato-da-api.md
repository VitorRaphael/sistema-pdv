# Contrato da API local — Núcleo ↔ App do Atendente

> Parte do [[Projeto Turing]]. Serve o app de `mobile/` (V2 Fase 2 — Atendente;
> complementado pelas rotas do **Totem** em [[docs/app-totem/contrato-da-api-totem]]).
> **Versão do contrato: 1** — IMPLEMENTADO em 2026-09-24 (V2 Fase 1),
> CONSUMIDO desde 2026-09-25 (V2 Fase 2) e endurecido em 2026-11-19 (V2 Fase 5:
> matriz de papéis, `caixa_aberto` em `/saude`, atomicidade de lote e idempotência
> opcional por `chave` — todos aditivos; `versao_contrato` segue `1`). As rotas existem em
> `src/gestor_comercial/api/` e estão trancadas por
> `tests/integration/test_api_local.py` e `tests/integration/test_api_totem.py`; do outro lado, `mobile/src/contrato.ts`
> é o espelho delas em TypeScript. Este documento é a verdade: mudar uma
> resposta aqui é quebrar o celular do garçom em campo, então a ordem é mexer
> no documento primeiro.

## Como é a conversa

O Núcleo sobe um servidor HTTP **só enquanto o PDV está aberto**, na porta 8000
(ou a primeira livre até 8010), em `0.0.0.0`. O celular está na mesma Wi-Fi e
fala com `http://<ip-do-pdv>:<porta>`. Não há nuvem no meio, não há TLS (rede
fechada do food truck) e não há descoberta automática: o endereço chega pelo QR.

## Pareamento

A tela de pareamento do PDV mostra dois cartões independentes em Configurações:
**"Atendimento pelo Celular"** (papel `atendente`) e **"Totem"** (papel `totem`).

QR do atendente (inalterado):

```
gestorcomercial://parear?v=1&url=http://192.168.0.12:8000&token=<token_atendente>
```

QR do totem:

```
gestorcomercial://parear?v=1&papel=totem&url=http://192.168.0.12:8000&token=<token_totem>
```

O endereço **e o token** também aparecem escritos embaixo do QR, selecionáveis:
é a segunda porta do pareamento, para câmera negada ou quebrada não deixar um
aparelho inútil no meio do salão (V2 Fase 2; no app, a tela "Digitar à mão"
oferece o seletor `Atendente | Totem`, padrão `Atendente`). Revogar apaga os
dois da tela junto com o QR.

O app só aceita no `url` do QR (e no endereço digitado à mão) `http://` com
IPv4 de rede privada — 10/8, 172.16/12, 192.168/16 —, porta opcional e sem
caminho; é o mesmo critério do `servidor.ip_da_maquina()` do Núcleo, que monta
esse endereço. Domínio, IP público, `localhost`, `127.0.0.1` e `https` são
recusados com "Este código não aponta para um caixa da rede do food truck.":
um QR falso colado na mesa não pode apontar o app para outro servidor, para
onde iria a senha de cancelamento (ajuste de segurança da B2.1).

Cada token é gerado com `secrets.token_urlsafe(32)`, vive um de cada vez por
papel e pode ser revogado a qualquer momento pela mesma tela. Gerar um código
novo **invalida o anterior daquele papel na hora** sem derrubar o outro papel:
é essa a ferramenta do dono quando um celular some ou um atendente sai da
equipe. O app o guarda e o envia em todas as chamadas no header:

```
X-Token-Atendente: <token>
```

Token ausente ou errado → **401** (`NaoAutorizadoError`). Token válido mas de **papel sem permissão** para a rota → **403** (`AcessoNegadoError`). `GET /api/v1/saude` é a única rota fora dessa regra, porque o app precisa poder pingar antes de parear.

### Papéis e matriz de acesso (2026-11-19)

O Núcleo mantém dois tokens independentes em `preferencias` (`token_atendente` e `token_totem`), ambos enviados no mesmo header `X-Token-Atendente`. Gerar ou revogar o token de um papel não invalida o outro.

| Rota | Atendente | Totem |
|---|---|---|
| `GET /api/v1/saude` | livre | livre |
| `GET /api/v1/cardapio`, `GET /api/v1/cardapio/fotos` | ✔ | ✔ |
| `GET /api/v1/mesas`, `POST /api/v1/pedidos`, `GET /api/v1/comandas/{id}`, cancelamentos, `GET /api/v1/comandas/{id}/pagamento`, `POST .../fechar-conta`, `GET /api/v1/funcionarios`, `POST .../pagamentos` | ✔ | **403** |
| `GET /api/v1/totem/vitrine`, `GET /api/v1/totem/fotos/{id}`, `POST /api/v1/totem/previa`, `POST /api/v1/totem/pedidos`, `POST /api/v1/totem/sair` | **403** | ✔ |

As rotas exclusivas do Totem estão especificadas em [[docs/app-totem/contrato-da-api-totem]]. `GET /totem/vitrine` ganhou `complemento_id` e `complementos` (aditivos) e perdeu a seção automática `"mais-pedidos"` em 2026-11-26.

### Papel `dono` — "Bater pedidos" no app do dono (2026-11-25)

Terceiro token, `token_dono` em `preferencias`, no mesmo header
`X-Token-Atendente`. **Não tem QR**: o Núcleo o gera sozinho e o publica, junto
com o endereço, no documento `restaurantes/{id}/rede/local` do Firestore
(`{"url": "http://192.168.0.12:8000", "token": "<token_dono>", "atualizado_em": "..."}`),
que só a conta do dono lê (regra já existente de `restaurantes/{id}/**`). O app do
dono guarda o que leu e só volta à nuvem quando o Núcleo responde **401** ou não
responde no endereço guardado. A venda continua 100% pela rede local; a nuvem só
entrega a chave. O `url` passa pela mesma trava de rede privada do QR.

Gerar ou revogar o token do atendente ou do totem não derruba o dono, e vice-versa.

| Rota | Dono |
|---|---|
| `GET /api/v1/saude`, `GET /api/v1/cardapio`, `GET /api/v1/cardapio/fotos` | ✔ |
| as rotas do atendente (mesas, pedidos, comandas, cancelamentos, pagamento, fechar-conta, funcionários, pagamentos) | ✔ |
| as rotas do totem | **403** |

Regras próprias do papel `dono`:

- **Pedido sai como "Caixa".** `POST /pedidos` ignora `funcionario_id` quando o
  token é do dono: a comanda nova fica sem atendente, como as do balcão do PDV.
- **O dono existe como funcionário escondido** (cargo `Dono`, criado pelo
  Núcleo na primeira vez que alguém precisa dele). Ele **não aparece** em
  `GET /funcionarios` para o atendente, nem nas listas do PDV. Para o token do
  dono, a resposta traz **uma linha a mais, a dele, com `"eh_dono": true`**
  (campo aditivo; nas outras linhas ele não vem ou vem `false`;
  `versao_contrato` continua 1).
- **Consumo do próprio dono não pede assinatura e não vira saldo.**
  `POST .../pagamentos` com `CONSUMO_INTERNO` e o `funcionario_id` do dono aceita
  `assinatura: null`; o pagamento nasce quitado (baixa o estoque e sai no
  relatório de consumo como "Dono", sem dívida a quitar). Esse `funcionario_id`
  vindo de um token que **não** é do dono é **409**
  (`"Este consumo só pode ser lançado pelo app do dono."`).
- Consumo de **outra pessoa** lançado pelo dono segue a regra de sempre:
  `funcionario_id` + `assinatura`.

## Rotas

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/v1/saude` | ping + `versao_contrato` + nome da loja + `pareado` + `caixa_aberto` |
| GET | `/api/v1/cardapio` | categorias, subcategorias e produtos vendáveis |
| GET | `/api/v1/cardapio/fotos` | miniaturas JPEG (base64) dos produtos vendáveis |
| GET | `/api/v1/mesas` | situação do salão |
| POST | `/api/v1/pedidos` | lança itens (atômico, `chave` opcional) numa comanda e manda para a produção |
| GET | `/api/v1/comandas/{id}` | a conta como está: itens (com `id`), total, status |
| POST | `/api/v1/comandas/{id}/itens/{item_id}/cancelar` | cancela um item — **pede senha** |
| POST | `/api/v1/comandas/{id}/cancelar` | cancela a conta inteira — **pede senha** |
| POST | `/api/v1/comandas/{id}/fechar-conta` | imprime a pré-conta (a comanda continua `ABERTA`) |
| GET | `/api/v1/comandas/{id}/pagamento` | resumo da conta para pagamento (`restante`, `por_pessoa`) |
| POST | `/api/v1/comandas/{id}/pagamentos` | registra pagamento (`chave` opcional) e imprime recibo ao quitar |
| GET | `/api/v1/funcionarios` | lista funcionários ativos, com `cargo` (consumo interno e "quem está atendendo") |
| POST | `/api/v1/totem/previa` | prévia de linhas e total do totem sem gravar (ver [[docs/app-totem/contrato-da-api-totem]]) |
| POST | `/api/v1/totem/pedidos` | cria pedido do totem com `chave` obrigatória e via do cliente |
| POST | `/api/v1/totem/sair` | valida senha Operacional/Master para sair do modo quiosque |

Toda resposta carrega `versao_contrato`. Se o app receber um número maior do que
conhece, ele mostra "atualize o aplicativo" em vez de quebrar em campo.

### `GET /api/v1/saude`

```json
{"versao_contrato": 1, "loja": "Food Truck do Zé", "pareado": true, "caixa_aberto": true}
```

`pareado: false` significa que este PDV não tem token nenhum gravado — toda
outra rota vai responder 401, e o app manda o garçom procurar o QR em vez de
mostrar "erro de autenticação" para quem nunca pareou. `caixa_aberto` (campo
aditivo; `versao_contrato` continua 1) informa se há turno aberto no PDV.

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
  "funcionario_id": 3,
  "chave": "550e8400-e29b-41d4-a716-446655440000",
  "itens": [
    {"produto_id": 88, "quantidade": 2, "observacao": "sem cebola"}
  ]
}
```

`chave` (opcional, UUID v4): quando informada, garante **idempotência no banco**
(`chaves_idempotencia`). Reenviar a mesma `chave` para a mesma mesa/comanda devolve
a resposta já gravada sem duplicar itens nem reimprimir. Reusar uma `chave` já
gravada em outro escopo ou outra comanda responde **409** (`"Esta chave já foi usada em outra operação."`). Sem `chave`, o comportamento é o original.

O lançamento de `itens` é **atômico (tudo ou nada)**: se qualquer item da lista
for recusado (ex.: produto excluído/desativado), nenhum item é gravado e nenhuma
comanda nova fica aberta.

`mesa_id` **ou** `comanda_id`, nunca os dois e nunca nenhum: mandar os dois é um
bug do app, e eleger um vencedor gravaria o pedido na conta errada de um cliente
de verdade — a resposta é 409. Limites de validação (422 `RequisicaoInvalida`):
`itens` de **1** a **50** linhas; `quantidade` inteira de **1** a **99**;
`observacao` opcional de até **200** caracteres.

Quem fica gravado como usuário da venda é o **operador que abriu o caixa** no
PDV (decisão de 2026-09-24): o pedido do celular cai no mesmo turno que o dono
vê na tela, com o mesmo nome no relatório de fechamento. Sem caixa aberto, 409
com a mesma frase que o PDV mostra.

> **O app manda `funcionario_id` em todo pedido desde 2026-11-22 (B2.2).** O
> garçom escolhe quem está atendendo logo depois de parear, na lista de
> `GET /api/v1/funcionarios`, e a comanda vinda do celular passa a ter o garçom
> vinculado. De 2026-09-25 até essa data o app não mandava o campo (não havia
> rota que listasse funcionários) e a comanda do celular ficava sem garçom.

**Lançar pedido não pede senha** (decisão do Vitor, 2026-11-03): o aparelho
pareado, com o token, já é a autorização. O corpo não tem mais `pin`; um app
antigo que ainda o mande é aceito e o campo é ignorado. Senha só existe para o
que **cancela** algo (item ou pedido) — rota que ainda não existe aqui e entra
neste documento antes de entrar no código. Quem lançou vem do `funcionario_id`,
que o app escolhe numa lista e o Núcleo grava por `definir_atendente`.

**A conta fica com quem a abriu (decisão do Vitor, 2026-11-22).** O
`funcionario_id` só vira o atendente da comanda quando ela ainda **não tem**
atendente (comanda nova, ou aberta sem garçom). Outro garçom pode acrescentar
itens na conta, e o atendente dela — o do recibo e do "quem vendeu quanto" do
app do dono — continua sendo quem abriu. O funcionário mandado é conferido do
mesmo jeito em todo pedido (desativado ou excluído recusa, abaixo). Trocar o
garçom de uma conta continua sendo possível só no PDV.

**Atendente que saiu da equipe (2026-11-22, B2.2).** `funcionario_id` de
funcionário **desativado** ou **excluído** no PDV → **409**
`AtendenteIndisponivelError`, com a mensagem do Núcleo ("O funcionário Ana está
desativado e não pode ser vinculado." ou "Funcionário não encontrado (código
7)."), e **nada é gravado** — nem item, nem comanda nova na mesa, nem troca do
atendente da conta que já estava aberta (o mesmo tudo ou nada dos itens). O
código é próprio para o app separar esta recusa das outras 409 ("sem caixa
aberto", "comanda fechada") sem ler português. Antes desta data o mesmo caso
saía como `RegraDeNegocioError` (desativado) ou **404**
`RecursoNaoEncontradoError` (excluído); nenhum app mandava `funcionario_id`,
então ninguém dependia disso. Diante dela o app esquece a escolha guardada,
volta para "Quem está atendendo?" com a mensagem do Núcleo e mantém o pedido
anotado, que reabre na mesa para reenviar com a nova escolha.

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

## Conta e cancelamento (2026-11-03)

O atendente lança e fecha conta com liberdade total e **sem senha**. A única
coisa que pede senha é **cancelar** — item ou conta inteira. Quem lança e quem
cancela são o mesmo aparelho, então a senha é a barreira contra o cancelamento
por engano ou por má-fé.

### `GET /api/v1/comandas/{id}`

```json
{
  "versao_contrato": 1,
  "comanda_id": 41,
  "status": "ABERTA",
  "mesa_numero": 12,
  "itens": [
    {"id": 305, "produto": "X-Burger", "quantidade": 2, "observacao": null,
     "enviado": true, "subtotal": "40.00"}
  ],
  "total": "40.00"
}
```

Só vêm os itens **não cancelados**. `enviado` diz se a cozinha já recebeu o item.
`subtotal` e `total` são texto, calculados no Núcleo (regra 1: o app não soma).

### `POST /api/v1/comandas/{id}/itens/{item_id}/cancelar` e `POST /api/v1/comandas/{id}/cancelar`

```json
{"motivo": "Cliente desistiu", "senha": "123456"}
```

A `senha` vale se for a **Senha de Login** ou a **Operacional** da loja (a Master
também vale: nível mais alto autentica onde um mais baixo é exigido). Senha
errada → **401** `NaoAutorizadoError`, antes de qualquer outra coisa, sem tocar
na conta. Após **5 senhas erradas seguidas** nas rotas de cancelamento, novas
tentativas ficam bloqueadas por **5 minutos** em memória com **429**
(`codigo: "MUITAS_TENTATIVAS"`, `mensagem: "Muitas tentativas. Aguarde 5 minutos."`),
mesmo com a senha correta; acertar a senha antes do bloqueio zera o contador, e
o contador é independente do de `/totem/sair`. Contador e bloqueio são **por
aparelho** (IP de origem da requisição, 2026-11-22): o celular que errou fica
bloqueado e os outros continuam cancelando. Uma entrada vence quando o bloqueio
acaba ou quando a última senha errada daquele aparelho tem mais de 5 minutos, e
entradas vencidas são descartadas a cada consulta. Limites de tamanho (422
`RequisicaoInvalida`): `motivo` até **200** caracteres e `senha` até **32**
caracteres. `motivo` vazio → 409. Item de outra conta → 404. Sem caixa aberto →
409 com a mesma frase do PDV. Quem fica gravado como autorizador é o operador
que abriu o caixa, como nas vendas do celular.

Resposta **200**:

```json
{"versao_contrato": 1, "comanda_id": 41, "total": "0.00",
 "impressao": {"sucesso": true, "enfileirado": false, "mensagem": null}}
```

`total` é o que sobrou a pagar. A ordem é a da regra 2: **gravar primeiro, avisar
a cozinha depois**. Se o item cancelado **já tinha saído** para a produção
(`impresso_em`), sai um cupom **CANCELADO / NÃO PRODUZIR** na impressora da
categoria do produto, com mesa, atendente, quantidade, observação e o motivo —
é a mesma impressora que recebeu o pedido. Item que a cozinha nunca viu não gera
cupom. Falha de papel volta em `impressao`, nunca como erro, e o app não oferece
"tentar de novo" (o cancelamento já está gravado).

## Fechar conta e receber pagamento (2026-11-07)

O mesmo caminho do PDV: **Fechar conta** = "Gerar conta" (imprime a
**pré-conta**, sem mudar a comanda); **Registrar pagamento** = "Receber
pagamento" (e, ao quitar, o **recibo de pagamento** sai no papel). Só
acrescenta rotas e campos: `versao_contrato` continua 1. `ItemDaComanda` ganhou
`produto_id` (o app casa com a foto do cardápio).

### `POST /api/v1/comandas/{id}/fechar-conta`

Sem corpo. Imprime a pré-conta na impressora padrão (falha de papel é âmbar
dentro do 200) e **não muda a comanda**: ela continua `ABERTA`, aceitando
itens, até o pagamento quitar. **O estado `EM_CONFERENCIA` deixou de existir**
(2026-11-24): o botão pode ser tocado quantas vezes o cliente pedir a conta, e
cada chamada imprime uma pré-conta. Se a conta já foi paga ou cancelada, nada é
impresso e `impressao` vem `null`.
Comanda do totem (`origem = "TOTEM"`, 2026-11-22): **não imprime pré-conta** — o
cliente já levou a via do totem com o total — e `impressao` vem `null` (nada
foi ao papel). Mesa e balcão imprimem.
Resposta: a conta (abaixo) + `impressao`.

O pagamento (`POST .../pagamentos`) **não exige mais** a pré-conta antes: a
comanda `ABERTA` já recebe. Item só pode ser cancelado/removido se o total que
sobrar ainda cobrir o que já foi recebido (409 caso contrário).

### `GET /api/v1/comandas/{id}/pagamento`

```json
{"comanda_id": 48, "status": "ABERTA", "mesa_numero": 48, "atendente": "Ana",
 "itens": [{"produto_id": 7, "quantidade": 2, "descricao": "Aipim Frito", "valor": "40.00"}],
 "total": "44.00", "total_pago": "0.00", "restante": "44.00",
 "por_pessoa": ["44.00", "22.00", "14.67", "11.00", "8.80", "7.34"]}
```

`por_pessoa[n-1]` é "Por pessoa" para `n` = 1..6, arredondado para cima (o app
**não divide**). Pagamento parcial reaparece aqui com `total_pago`/`restante`.

### `POST /api/v1/comandas/{id}/pagamentos` → 201

```json
{"forma": "PIX", "valor": "44,00", "funcionario_id": null, "assinatura": null, "chave": "550e8400-e29b-41d4-a716-446655440000"}
```

`forma`: `DINHEIRO | PIX | DEBITO | CREDITO | CONSUMO_INTERNO`. `valor` é texto e
aceita vírgula. `CONSUMO_INTERNO` exige `funcionario_id` e `assinatura` (o JSON
do traço, `{"v":1,"w","h","tracos":[[[x,y],...]]}`). `chave` é opcional (UUID v4):
quando informada, pagamento, fechamento da comanda e chave entram num único commit;
reenviar a mesma `chave` na mesma comanda devolve o pagamento já registrado sem
cobrar nem imprimir duas vezes; reusar a `chave` em outro escopo ou outra comanda
responde **409** (`"Esta chave já foi usada em outra operação."`). Resposta:
`{comanda_id, total_conta, total_pago, restante, troco, comanda_fechada, impressao}`.
`comanda_fechada: true` = quitou, mesa livre, e `impressao` é o **recibo**;
parcial = `impressao: null` (sem papel). Só dinheiro acima do restante gera
`troco`; as outras formas acima do restante são 409. Antes de fechar a conta, 409.
**O app desliga o botão durante o envio** e envia uma `chave` UUID estável por tentativa de pagamento (reaproveitada em caso de reenvio), impedindo cobrança duplicada.

### `GET /api/v1/funcionarios`

```json
{"versao_contrato": 1,
 "funcionarios": [{"id": 5, "nome": "Ana", "cargo": null},
                  {"id": 3, "nome": "Bia", "cargo": "Caixa"},
                  {"id": 7, "nome": "Zé", "cargo": "Garçom"}]}
```

Os ativos, na ordem do nome. Serve duas telas do app: **quem consome** (consumo
interno, no pagamento) e **quem está atendendo** (B2.2, logo depois de parear).
`cargo` (aditivo, 2026-11-22; `versao_contrato` continua 1) é o texto do
cadastro — `Gerente`, `Caixa`, `Garçom`, `Cozinha` ou `Entregador` (e `Dono`, só
na linha `eh_dono` que o token do dono recebe) — ou `null`
no cadastro antigo sem cargo; não existe cargo "Atendente". É por ele que o app
põe os garçons primeiro na escolha de quem atende; a ordem da resposta não muda,
e app que não conhece o campo o ignora.

## Duas regras que o app precisa obedecer

**1. O app nunca calcula dinheiro.** Todo valor chega como **string** (`"38.00"`),
nunca como número JSON, porque float destrói centavo. O app exibe o que recebeu e
mais nada; qualquer total vem calculado do Núcleo.

**2. Falha de impressão não é erro.** A venda já está gravada e o cliente já
pediu. Se o cupom não saiu, a resposta continua **201**, com
`impressao.enfileirado: true` e a mensagem do Núcleo. O app mostra isso em
**âmbar** — "pedido registrado, avise a cozinha" — nunca em vermelho, e **nunca**
oferece "tentar de novo": reenviar duplicaria o pedido.

## Pedidos do totem aguardando pagamento — TEMPORÁRIO (2026-11-22, B2.3)

> **Temporário.** Existe só até o totem ter API de pagamento própria (Modos B/C,
> fora do Modo A). Quando o totem cobrar sozinho, esta rota e o painel do app
> saem juntos. Aditivo: `versao_contrato` continua 1.

No Modo A o totem só monta o pedido ("pague no caixa"). Para agilizar o
pagamento, o app do atendente abre um painel pela direita no Salão,
**"Totem · N aguardando"**, com os pedidos do totem ainda não pagos; tocar num
deles leva ao **mesmo** fluxo de pagamento da mesa (`POST .../fechar-conta` e
`POST .../pagamentos`, acima), sem rota de pagamento nova; o `fechar-conta` do
pedido do totem não imprime pré-conta. Ao quitar, o Núcleo
chama o mesmo `imprimir_ao_quitar` do PDV: a produção vai para a cozinha e o
recibo sai na impressora padrão (ver [[docs/app-totem/contrato-da-api-totem]],
"Impressão no Modo A"). Trancada por `tests/integration/test_comandas_do_totem.py`.

### `GET /api/v1/totem/comandas`

Só **atendente**, apesar do prefixo `/totem/`: token do totem → **403**, sem
token → **401**. Só leitura, sem corpo.

```json
{
  "versao_contrato": 1,
  "comandas": [
    {"id": 412, "numero": "T-017", "nome_cliente": "Vitor", "total": "38.00",
     "aberta_em": "2026-11-22T19:03:12.345678", "quantidade_itens": 3}
  ]
}
```

- Só comandas com `origem = "TOTEM"` **ainda não quitadas** (`ABERTA`,
  inclusive com pagamento parcial). Paga (`FECHADA`) ou
  cancelada (`CANCELADA`) sai da lista.
- Ordem: **mais antiga primeiro** (`aberta_em`, depois `id`).
- `numero`: o número do pedido no turno, como o totem e a via do cliente mostram.
- `nome_cliente`: o que o cliente digitou no totem, ou `null`.
- `total`: **texto**, calculado no Núcleo pela mesma soma da conta de pagamento:
  é o `total` de `GET /comandas/{id}/pagamento` (o total da conta, não o que
  falta; o que falta aparece na tela de pagamento). O app não soma nada.
- `aberta_em`: data e hora local da abertura (ISO 8601, sem fuso), o mesmo
  `aberta_em` que o PDV mostra.
- `quantidade_itens`: unidades dos itens não cancelados (2 X-Burger + 1
  refrigerante = 3).

Nada pendente: `{"versao_contrato": 1, "comandas": []}`. O app pergunta ao abrir
o painel e ao voltar do pagamento, nunca em intervalo fixo (máquina fraca).

## Erros

Corpo sempre `{erro, mensagem, codigo}`, onde `codigo` é o nome da classe da
exceção — para o app decidir comportamento sem ler português.

| Status | Quando |
|---|---|
| 401 | token ausente/inválido (e, nas rotas de cancelamento, senha inválida) |
| 403 | acesso negado (token válido, mas papel sem permissão para a rota) |
| 404 | mesa, comanda ou produto inexistente |
| 409 | regra de negócio (sem caixa aberto, produto arquivado, comanda fechada; atendente desativado ou excluído no pedido = `AtendenteIndisponivelError`) |
| 422 | corpo malformado |
| 429 | muitas tentativas de senha errada seguidas (`MUITAS_TENTATIVAS`, bloqueio de 5 minutos) |
| 500 | erro inesperado (o detalhe fica no `gestor.log`, nunca no corpo) |

## Fora do contrato v1, de propósito

Sem WebSocket ou push (o app pergunta quando precisa) · sem rotas de caixa ou relatórios,
reabrir conta ou fechar com saldo — tudo que pede olho humano e PIN de gerente
continua só no PDV · cobrança direta no totem (Modos B/C: Pix e maquininha) e
acompanhamento de pedido (`GET /totem/pedidos/{id}`) ficam fora do Modo A.
