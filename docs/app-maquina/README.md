# App Máquina — Atendente e Totem dentro da maquininha PagBank (planejamento, 2026-11-26)

> Parte do [[Projeto Turing]]. É o quarto cliente do Núcleo, ao lado do
> [[docs/mobile/contrato-da-api|app do atendente]], do [[docs/app-dono/README|app do dono]]
> e do [[docs/app-totem/README|app do totem]].
> Estado: **pesquisa concluída e documentada; nada implementado.** Depende de
> parceria com a PagBank para rodar numa máquina de verdade (ver
> [[docs/app-maquina/roteiro-parceria-pagbank]]).
> Substitui, para a PagBank, a ideia registrada em [[docs/app-maquininha/README]] e
> auditada em [[docs/ideia-maquininha/auditoria-2026-11-18]].

## O que é

Um app Android instalado **dentro** da maquininha de cartão (Moderninha Smart 2),
com dois papéis, escolhidos no pareamento:

| Papel | Quem usa | O que faz | Cobra como |
|---|---|---|---|
| **Atendente** | garçom | lança pedido na mesa, vê a conta, **cobra na própria máquina** | cartão (crédito/débito) ou Pix pela PlugPag |
| **Totem** | cliente | monta o pedido sozinho e **paga na hora** | cartão ou Pix pela PlugPag |

A grande diferença para os apps atuais: **a cobrança acontece ao vivo, pelo
programa.** Hoje o garçom cobra numa maquininha separada e confirma no PDV
(Modo A do totem). Com o App Máquina, o valor sai do Núcleo, vai para a PlugPag
(o serviço de pagamento da PagBank que já vem na máquina) e o resultado volta
para o Núcleo sozinho. Ninguém digita valor na maquininha, e não há como cobrar
o valor errado.

O **Núcleo (PDV) continua o cérebro**: caixa, comandas, cardápio, numeração,
cozinha e recibo. A máquina é um cliente fino, como o tablet do totem.

```
Maquininha (App Máquina)                         PC do food truck (Núcleo)
 ├─ tela Atendente / Totem  ──Wi-Fi da loja──►   ├─ cria a cobrança (valor oficial)
 ├─ PlugPag.doPayment()  ◄── valor em centavos ──┤
 │    └─ cartão/Pix ──► servidores PagBank       │
 └─ resultado + NSU ─────────Wi-Fi da loja──►    ├─ registra o pagamento (idempotente)
                                                 └─ cozinha + recibo na impressora térmica
```

## A máquina que temos na mão

Inspecionada pelo USB em 2026-11-26:

| Item | Valor |
|---|---|
| Modelo comercial | Moderninha Smart 2 (PagBank) |
| Fabricante / produto USB | **SUNMI P2-A11** (`0e8d:2006`, chip MediaTek) |
| Número de série | `PB3S…4625` (completo na etiqueta da máquina) |
| Android | **11** (o FAQ da PagBank diz: "GPOS780 e P2: Android 11") |
| App PagBank | 5.6.10, na tela de login (máquina ainda não entrou numa conta) |
| ADB | **desligado** (`adb devices` vazio). Pelo USB ela só mostra um disco vazio e uma porta serial |

É uma máquina **de produção**. Ela **não aceita** APK pelo cabo, e isso é proposital:
o guia da PagBank proíbe ADB em produção. Forçar (root ou desbloqueio) quebraria
a certificação de pagamento. **Não vamos tentar.** O desenvolvimento acontece num
**terminal DEBUG** cedido pela PagBank, e esta máquina só recebe o app depois da
homologação, pela Loja de Aplicativos (ver [[docs/app-maquina/pesquisa-pagbank-2026-11-26]]).

## Por que não basta copiar o app Expo para a máquina

As regras de homologação da PagBank batem de frente com o app mobile atual.
Detalhes e fontes em [[docs/app-maquina/pesquisa-pagbank-2026-11-26]].

| Regra da PagBank | O app mobile atual | Impacto |
|---|---|---|
| HTTPS com TLS 1.2+, **sem tráfego em texto puro** | fala `http://` com o Núcleo | o Núcleo precisa servir HTTPS na rede local (ver abaixo) |
| **Google Play Services proibido** em produção | leitor de QR usa o Google code scanner (`CameraView.launchScanner`) | outro leitor de QR, ou código digitado |
| `minSdkVersion`/`targetSdkVersion` **23** no guia (a demo oficial usa 34) | Expo SDK 58 mira o Android mais novo | **a confirmar com a PagBank** |
| Dados críticos no Android Keystore, nada sensível em SQLite/SharedPreferences | token em AsyncStorage | `expo-secure-store`/Keystore |
| SDK só em Java e Kotlin; WebView/WebApp proibidos | React Native (não é WebView, mas não é citado) | **a confirmar com a PagBank** |
| Só o wrapper da PagBank (SDK da Sunmi proibido) | não se aplica | impressão só pela PlugPag |
| Recomenda **um único app** por parceiro | — | Atendente e Totem no mesmo APK, como hoje |

## Decisão a tomar: Kotlin nativo ou módulo Expo

| | **A. App Kotlin nativo** (`maquina/`) | **B. Módulo nativo dentro do app Expo** (`mobile/`) |
|---|---|---|
| Linguagem oficial da PagBank | ✔ (a demo SmartCoffee é Kotlin) | ✘ (não citado; risco na homologação) |
| `targetSdk` exigido | controle total | Expo/React Native novos não descem para 23 sem dor |
| Sem Play Services | fácil | é preciso podar dependências do Expo |
| Reaproveita telas do Totem/Atendente | ✘ (refazer) | ✔ |
| Tela de 5,5" | telas próprias, de qualquer jeito | telas próprias, de qualquer jeito |
| O que é compartilhado | **o contrato HTTP** | código e contrato |

**Recomendação: A (Kotlin nativo, Jetpack Compose)**, a ser confirmada depois da
resposta da PagBank às perguntas do [[docs/app-maquina/roteiro-parceria-pagbank]].
O motivo: o que reprovaria o app na homologação está todo do lado B, e as telas
da máquina precisariam ser redesenhadas de qualquer jeito para a tela pequena.
O que se reaproveita de verdade é o contrato com o Núcleo, e ele continua único.
Se a PagBank aceitar React Native e `targetSdk` atual, B volta a ser opção.

## HTTPS na rede local

O guia exige TLS e proíbe texto puro. O desenho proposto:

1. O Núcleo gera um certificado próprio (autoassinado) na primeira execução e passa
   a servir **também** em `https://` (o `http://` continua para o tablet e o celular).
2. O QR de pareamento leva a **impressão digital** do certificado (`fp=<sha256>`).
3. O App Máquina só aceita aquele certificado (*pinning*). Um QR falso não engana o
   app, e não é preciso ter domínio nem internet.

Isso precisa ser **perguntado à PagBank** antes de ser construído (pergunta 4 do roteiro).

## Fluxos

### Totem na máquina (pagar ao pedir)
1. Cliente digita o nome, escolhe "no local" ou "para levar" e monta o pedido (`/totem/previa` para o total).
2. Confirma → `POST /totem/pedidos` com `pagamento: "NA_MAQUINA"`: a comanda `T-0XX`
   nasce **sem** imprimir a via "PAGUE NO CAIXA".
3. `POST /cobrancas` → o Núcleo devolve `valor_centavos` e a `referencia` (≤ 10 caracteres).
4. Cliente escolhe crédito, débito ou Pix → `PlugPag.doPayment`.
5. Aprovado → `POST /cobrancas/{id}/resultado` → o Núcleo quita, manda a **cozinha** e o
   **recibo** para a impressora do PDV. A máquina imprime o comprovante do cartão e
   mostra o número do pedido.
6. Recusado ou cancelado → tentar de novo, **pagar no caixa** (volta ao Modo A) ou desistir
   (a comanda é cancelada sem senha, porque nada foi cobrado).

### Atendente na máquina (cobrar a mesa)
1. Lança pedidos como no app atual (mesas, `POST /pedidos`).
2. Na conta: "Cobrar na máquina" com o restante, ou um valor parcial (dividir a conta).
3. Mesmos passos 3 a 5 do totem. A conta fecha quando o restante zera, e só então o PDV imprime o recibo.

O contrato rascunhado está em [[docs/app-maquina/contrato-da-api-maquina]].

## O pior defeito possível: cobrou e o Núcleo não soube

O cartão foi aprovado, mas a Wi-Fi caiu antes do passo 5. Sem tratamento, o
cliente pagou e o caixa não sabe. Proteções previstas:

1. A **cobrança nasce no Núcleo antes** de passar o cartão (estado `PENDENTE`). O PDV
   mostra "cobrança em andamento na máquina" e sabe que pode haver dinheiro a caminho.
2. Logo após a aprovação, o app **grava o resultado no Keystore** antes de falar com o
   Núcleo, e reenvia até receber resposta. O reenvio é idempotente pelo `cobranca_id` e
   pelo `transaction_code` único.
3. Ao abrir, o app confere `getLastApprovedTransaction()` contra as cobranças
   pendentes (reconciliação).
4. Se o Núcleo **recusar** um pagamento aprovado (comanda já quitada no caixa, por
   exemplo), o app **estorna** (`voidPayment`; a PagBank permite cancelar em até 24 h) e avisa.
5. **O app nunca calcula dinheiro**: o valor em centavos vem pronto do Núcleo.
6. **Dado de cartão nunca toca o Turing**: só "aprovado/recusado", NSU, código da
   transação, bandeira e os 4 últimos dígitos, se a PlugPag os der.

## Roteiro por fases

| Fase | O quê | Depende de | Quem |
|---|---|---|---|
| **M0** | Formulário de parceria, contato comercial, pedir o **terminal DEBUG**, enviar as perguntas | — | Vitor |
| **M1** | Núcleo: rotas `/cobrancas`, HTTPS com pinning, `pagamento: "NA_MAQUINA"` no totem, testes | resposta da pergunta 4 (HTTPS) | Claude |
| **M2** | App Máquina com **pagamento simulado** (mesma interface da PlugPag), rodando num emulador Android 11 contra o Núcleo de teste | decisão A/B | Claude |
| **M3** | PlugPag de verdade no terminal DEBUG (sandbox: transações simuladas) | terminal DEBUG | Claude + Vitor |
| **M4** | Homologação: APK release, vídeo demonstrativo, guia do usuário (SLA de 7 dias úteis) | M3 | Vitor |
| **M5** | Vincular o número de série da Smart 2 da loja ao nosso *Reseller*, instalar pela loja e testar no food truck | M4 | Vitor |

M1 e M2 dá para fazer **já**, sem esperar a PagBank.

## Documentos desta pasta

- [[docs/app-maquina/pesquisa-pagbank-2026-11-26]]: tudo o que a documentação oficial diz, com fonte.
- [[docs/app-maquina/plugpag-referencia]]: resumo da API PlugPag para quem for programar.
- [[docs/app-maquina/contrato-da-api-maquina]]: rascunho v0 das rotas novas do Núcleo.
- [[docs/app-maquina/roteiro-parceria-pagbank]]: passo a passo da parceria e as perguntas a enviar.
