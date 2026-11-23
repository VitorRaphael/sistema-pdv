# App do Totem — o cliente pede no tablet e paga no caixa (Modo A implementado, atualizado 2026-11-22)

> Parte do [[Projeto Turing]]. É o terceiro cliente do Núcleo, ao lado do
> [[docs/mobile/contrato-da-api|app do atendente]] e do [[docs/app-dono/README|app do dono]].
> Estado: **Modo A implementado, validado em ensaio físico e unificado no tema claro Scooby Lanches (bege/laranja/roxo + logo oficial + teclado virtual próprio em todas as entradas de texto, 2026-11-22), publicado no APK de release EAS v1.1.0 (`46f982b7-28c1-40f0-944b-d6f7dcdc821f`), já com o painel "Totem · N aguardando" no app do atendente e o pedido do totem cobrado sem pré-conta; Modos B (Pix) e C (maquininha) ficam para fases futuras.**
> A origem e as restrições estão em [[docs/ideia-maquininha/auditoria-2026-11-18]]; o diário de implementação está em [[docs/V2]] (§"Fase 5, o totem implementado").

## O que é

Um **tablet** no balcão do food truck (em modo quiosque, paisagem), por onde o próprio
cliente informa seu nome, escolhe se vai consumir no local ou levar, monta o pedido,
confere o total calculado pelo Núcleo e recebe o **número do pedido** (`T-001`, `T-002`...).
No **Modo A**, o cliente **paga no caixa**:

- Na confirmação no totem sai somente a **via do cliente** (comprovante não fiscal com `"PAGUE NO CAIXA"`). **Nada vai à cozinha antes do pagamento.**
- Ao quitar no PDV, o Núcleo emite a **comanda de produção (cozinha)** e o **recibo final** (3 papéis no fluxo natural). O tablet não imprime nada.

| Papel | Com quem fala | Precisa de |
|---|---|---|
| Atendente | o Núcleo, pela Wi-Fi da loja | o QR do caixa (`token_atendente`) |
| Dono | o Firestore, pela internet | e-mail, senha e vínculo |
| **Totem** | **o Núcleo, pela Wi-Fi da loja** | **QR de pareamento próprio (`papel=totem`, `token_totem` de escopo restrito)** |

## Por que o totem é um cliente do Núcleo, e não uma arquitetura nova

O PDV já é a autoridade dos dados: caixa, comandas, fila de impressão, regras
financeiras e numeração. A auditoria de 2026-11-18 (cinco papéis, todos hostis) concluiu que
**o dado crítico não pode morar num aparelho portátil** e que o caminho é um nó
local fixo com clientes finos. O PC do food truck já é esse nó. O totem só
acrescenta uma tela e um token de escopo restrito.

```
Tablet (totem)  ──Wi-Fi da loja──►  PDV (PC do food truck)  ──►  impressora térmica
                                        │  ├─ cardápio, comanda, caixa, numeração T-XXX
Maquininha (futuro B/C) ◄── nuvem ──────┘  └─ via do cliente (criação) + cozinha/recibo (quitação)
```

## O que foi construído (Modo A — 2026-11-19 a 2026-11-21)

| Peça do totem | Onde vive | Situação |
|---|---|---|
| Endurecimento do Núcleo (lote atômico, idempotência no banco, papéis por token, `caixa_aberto` em `/saude`) | `src/gestor_comercial/` (`comanda_service.py`, `pareamento_service.py`, `domain/chave_idempotencia.py`, `api/rotas.py`) | **implementado e testado** |
| Contrato das rotas do totem (`/totem/previa`, `/totem/pedidos`, `/totem/sair`) | [[docs/app-totem/contrato-da-api-totem]] | **v1 implementado** |
| Comanda sempre nova com `origem="TOTEM"`, `numero_pedido` sequencial por turno (`T-001`), `nome_cliente` e `tipo_consumo` | migrações `e9a1c3f5b208` e `f3c8d2a1b904`, `comanda_service.py` | **implementado e testado** |
| Via do cliente (58 mm / 80 mm) e envio à cozinha somente após quitação | `via_cliente_formatter.py`, `impressao_service.py` (`imprimir_via_do_cliente`, `imprimir_ao_quitar`) | **implementado e testado** |
| Cartão do Totem em Configurações (QR + token próprio) e identificação `TOTEM T-XXX` no PDV | `ui/widgets/pareamento_card.py`, `ui/views/mesas_view.py` | **implementado e testado** |
| App do totem em `mobile/` (papel `'totem'`, tema claro bege/creme `#FAF6EE` com Laranja `#EA7E1E` principal e Roxo `#7B3FA0` secundário, logo oficial Scooby Lanches na tela inicial `TotemNome` e em `TotemFechado`, teclado virtual próprio mais largo com `123`/`ABC` para nome e observações do pedido na sacola + teclado numérico próprio na saída sem abrir o teclado nativo do Android, modo quiosque v1, APK de release via EAS) | `mobile/src/totem/`, `mobile/src/telas/totem/`, `mobile/eas.json` | **implementado e redesenhado (2026-11-22)** |

## O que fica fora do Modo A (próximas fases)

1. Cobrança direta no totem — **Pix (Modo B)** e **cartão via API do adquirente (Modo C)**, incluindo identificador de transação em `pagamentos` (ver [[docs/app-totem/pagamento]]).
2. Evolução de UX de **fila e abandono** de pedidos do totem no PDV.
3. Decisão formal sobre **pré-conta manual** em comandas `TOTEM`.
4. *Device owner* / MDM (hoje o quiosque v1 usa fixação de tela do Android + imersivo + tela acesa + paisagem + saída por toque escondido de 5 s com senha Operacional/Master e bloqueio `429` após 5 erros).

## Regras que o totem herda (não negociáveis)

- **O app nunca calcula dinheiro.** Todo valor chega como string do Núcleo (a revisão consulta `POST /api/v1/totem/previa`).
- **Falha de impressão não é erro.** O pedido existe e mostra o número na tela; o cupom entra na fila de contingência.
- **O caixa nunca depende da internet.** O Modo A funciona 100% na Wi-Fi local, sem internet.
- **Sem caixa aberto, sem pedido.** O totem mostra `"Fechado"`, não um erro de rede.
- **O totem não guarda a Senha de Login da loja** (aparelho na mão do cliente).

## Perguntas respondidas nesta entrega

- **Primeira versão paga no totem ou no balcão?** **Paga no balcão (Modo A)** — valida todo o fluxo offline sem tocar em dinheiro.
- **Número por turno ou id da comanda?** **Sequencial por turno** (`comandas.numero_pedido`, único por `caixa_id`), exibido como `T-001`, `T-002`..., reiniciando a cada abertura de caixa.
- **Rotulagem da via do cliente:** sai rotulada como **`PAGUE NO CAIXA`** e **`COMPROVANTE SEM VALOR FISCAL`**.
- **Distribuição do app:** mesmo projeto `mobile/` (terceiro papel `'totem'`), distribuído como **APK de release** via EAS Build (`usesCleartextTraffic: true`), sem Expo Go.

## Perguntas que seguem em aberto

- Qual é o adquirente e o modelo da maquininha do pai do Vitor (para planejar Modos B e C)?
- Qual será o tablet definitivo da loja (modelo, tamanho de tela e suporte físico)?
- Confirmação do regime fiscal (MEI) da loja do pai na implantação real.
- Se a pré-conta manual continua disponível ou será dispensada para comandas `TOTEM`, e qual fluxo dedicado o operador prefere para pedidos abandonados na fila do PDV.
