# Pesquisa: apps de terceiros nas maquininhas PagBank (2026-11-26)

> Parte do [[docs/app-maquina/README|App Máquina]]. Fontes lidas em 2026-11-26 no portal
> oficial `developer.pagbank.com.br`, no GitHub oficial `github.com/pagseguro` e em
> `pagbank.com.br`. As citações são curtas e literais. Onde a fonte não diz nada,
> está escrito **não encontrado**. A pesquisa de 18/11 ([[docs/ideia-maquininha/auditoria-2026-11-18]])
> era genérica; esta é específica para a PagBank e para a Smart 2.

## 1. O caminho oficial tem cinco etapas

Fonte: [Integração SmartPOS](https://developer.pagbank.com.br/docs/integracao-smartpos-1.md)

1. **Contato comercial**: formulário em <https://pagbank.com.br/para-seu-negocio/parcerias>.
   *"somente parceiros credenciados pelo nosso time comercial estão autorizados a seguir com
   a integração de aplicativos para o terminal SMART."* Primeiro contato *"em até 5 dias úteis"*
   ([contato comercial](https://developer.pagbank.com.br/docs/contato-comercial.md)); a página
   do formulário diz *"em até 2 dias úteis"* e que *"a aprovação está sujeita à análise e aos
   critérios de elegibilidade"*.
2. **Terminal DEBUG**: *"A solicitação do equipamento é realizada exclusivamente pelo time
   comercial e enviada apenas para parceiros registrados e aprovados"*. Ele *"opera em um ambiente
   de testes, onde as transações são simuladas"*, vem *"já ativado e pronto para uso"* e tem marca
   d'água na tela. Modelos: GERTEC GPOS780 e Sunmi P2
   ([terminal DEBUG](https://developer.pagbank.com.br/docs/conhecendo-seu-terminal-de-desenvolvimento-debug.md)).
   O FAQ diz que o terminal debug não pode ser comprado de terceiros.
3. **Desenvolvimento**: no terminal DEBUG, *"para instalar aplicativos externos, é necessário
   utilizar o ADB"*. A Central de Ajuda publica o código de ativação do sandbox: **403938**
   ([central de ajuda](https://developer.pagbank.com.br/v1/reference/smart-pos-central-de-ajuda)).
4. **Homologação**: enviar o *"APK em modo Release"*, *"um vídeo demonstrativo"*, o guia do
   usuário e os dados de login, por chamado. *"A SLA de homologação é de 7 dias uteis."*
   ([homologação](https://developer.pagbank.com.br/docs/homologacao-smartpos.md))
5. **Produção**: apps de terceiros são *"distribuídos em modelo fechado, sendo atribuídos
   exclusivamente a terminais previamente selecionados"*, via um *Reseller* (grupo) da conta do
   integrador. A vinculação é por chamado, com o número de série. *"Não realizamos vinculações
   solicitadas por clientes finais."* Trocar de Reseller faz o terminal perder os apps do anterior
   ([produção](https://developer.pagbank.com.br/docs/producao-smartpos.md)).
   Atualizações passam pela loja interna com *"SLA de aprovação de até 24h úteis"* (FAQ).

**Suporte**: só desenvolvedores abrem chamados, pelo formulário "Suporte SmartPOS".
SLAs: suporte 48 h úteis, vinculação de terminais 24 h úteis, homologação 7 dias úteis
([suporte](https://developer.pagbank.com.br/docs/integracao-smartpos.md)).

**Não encontrado:** custo do terminal DEBUG, taxas, divisão de receita, se pessoa física ou MEI
pode ser parceira, requisitos de assinatura do APK além de V1+V2.

## 2. Guia de boas práticas (é o critério da homologação)

Fonte: [Guia de boas práticas SmartPOS](https://developer.pagbank.com.br/docs/guia-de-boas-praticas-smartpos.md)

- **Configuração**: APK até 200 MB; *"minSdkVersion(23) e targetSdkVersion(23) devem estar
  definidos"*; assinatura V1 e V2; `versionCode` sempre crescente; remover `allowBackup`,
  `testOnly` e `debuggable` em produção.
- **Segurança**: coleta mínima com mascaramento (LGPD); **Android Keystore** para dados
  sensíveis, nada crítico em SQLite ou SharedPreferences; **HTTPS com TLS 1.2+** e sem
  `cleartextTrafficPermitted=true`; serviços de acessibilidade, cartão SD e mudar
  data/hora/idioma são proibidos.
- **Integrações**: só o wrapper da PagBank (SDKs Sunmi e PAX proibidos); serviços externos com
  justificativa; **Google Play Services proibido** em produção; **ADB proibido** em produção;
  **WebApps e WebViews proibidos**.
- **Permissões proibidas** (exemplos): `SYSTEM_ALERT_WINDOW`, `REQUEST_INSTALL_PACKAGES`,
  `WRITE_SETTINGS`, `DISABLE_KEYGUARD`, `QUERY_ALL_PACKAGES`, `SET_TIME`. Outras são
  *"analisadas pontualmente"*.
- **Não encontrado**: regras de modo quiosque, botão voltar, tela ociosa, impressão e logs.

**Contradição a esclarecer:** o guia exige `targetSdk 23`, mas a demo oficial SmartCoffee usa
`targetSdk 34` e `allowBackup="true"`.

## 3. FAQ SmartPOS: o que importa para nós

Fonte: [FAQ SmartPOS](https://developer.pagbank.com.br/docs/faq-smartpos.md)

- Android por modelo: *"A930 e P2-B: Android 7; A50: Android 8; SK800 (totem): Android 6;
  GPOS780 e P2: Android 11"*. A Smart 2 da loja (P2-A11) é Android 11.
- *"O SDK suporta transações de crédito, débito, voucher, PIX e pré-autorização"*. O Pix
  deve passar pelo SDK (QR próprio não).
- *"Os terminais possuem impressora térmica integrada"*; impressão própria via `PlugPagPrinterData`.
- Cancelamento (estorno) em até 24 h; reimpressão só da última transação.
- *"O SDK está disponível para Java e Kotlin. Aplicações baseadas em WebApps ou WebView (como
  Ionic ou Cordova) não são permitidas."* React Native e Flutter **não são citados**.
- Trocar a assinatura ou o `packageName` exige **nova homologação**.
- Recomendam **unificar** apps de um mesmo parceiro num só.
- Um terminal por loja/CNPJ. O sistema operacional não é atualizado pelo parceiro.

**Contradição:** a página de introdução ainda diz que a PlugPag suporta *"API level 25 (7.1.1
Nougat) à 28 (9.0 Pie)"*, o que não bate com o P2 em Android 11. O FAQ é mais novo.

## 4. Demo oficial SmartCoffee (o modelo a seguir)

Fonte: <https://github.com/pagseguro/pagseguro-plugpagservicewrapper-smartcoffeedemo>

- Kotlin, `compileSdk 34`, `minSdk 23`, `targetSdk 34`, wrapper **1.35.0**, PlugPag como
  *singleton* (Koin, `createdAtStart = true`).
- Permissão: `br.com.uol.pagseguro.permission.MANAGE_PAYMENTS`.
- Intent-filter `br.com.uol.pagseguro.PAYMENT` (abre o app ao inserir um cartão ou apertar uma
  tecla na tela do Launcher PagBank).
- `doPayment` roda em `viewModelScope.launch(Dispatchers.Default)` (é bloqueante), com uma
  trava `executingPayment` contra duplo clique; `abort()` também fora da thread da UI.
- README: não fazer chamadas bloqueantes em paralelo; consultar `isServiceBusy` antes.

## 5. Alternativas sem app dentro da máquina

Fontes: [PlugPag](https://developer.pagbank.com.br/docs/plugpag), [TEF](https://developer.pagbank.com.br/docs/tef.md),
[Pix por QR](https://developer.pagbank.com.br/reference/criar-pedido-com-qr-code-pix-v2.md),
[ambientes](https://developer.pagbank.com.br/docs/ambientes-disponiveis.md)

| Caminho | Serve para a Smart 2? | Observação |
|---|---|---|
| **Deeplink** (outro app chama a máquina) | ✘ | o deeplink da PagBank é do "Pagar com PagBank", um checkout que o comprador paga no próprio app |
| **PlugPag Bluetooth** (PC/celular → máquina) | ✘ | só Minizinha, Moderninha Plus e Pro; não há sandbox (*"não há ambiente de testes para esse modelo"*) |
| **API em nuvem** que manda cobrança para o terminal | ✘ | **não existe** na PagBank (Stone e Mercado Pago têm) |
| **TEF** | ✘ (para nós) | exige software TEF homologado (Software Express, Linx, PayGo...) e PINPad |
| **Pix dinâmico pela API Orders** | ✔ para o **tablet** | `POST /orders` com `qr_codes`, webhook quando pago, sandbox em `sandbox.api.pagseguro.com`; exige internet e chave Pix. É o **Modo B** do [[docs/app-totem/pagamento]] |

**Conclusão:** para cobrar **cartão** com valor vindo do Turing numa máquina PagBank Smart,
o único caminho é o app embarcado (PlugPag), com parceria. O Pix dinâmico pela API Orders é
um caminho independente e mais curto para o tablet do totem.

## 6. Bibliotecas React Native da comunidade

| Pacote | Situação |
|---|---|
| `react-native-plugpag-lib` 1.3.1 (MIT) | o único utilizável: tem *config plugin* Expo (exige *prebuild*, não roda no Expo Go), expõe pagamento, Pix, estorno, impressão, abort e NFC. Usa o wrapper **1.29.5** (o oficial está em 1.35.0) |
| `react-native-plug-pag-service`, `rn-pagseguro-plugin` | presos ao React Native 0.59, sem Expo |
| `react-native-plugpag-wrapper` | é só o modelo de biblioteca (`multiply(3, 7)`), não embrulha nada |

Se o caminho B (Expo) for escolhido, o melhor é um **módulo Expo próprio** chamando o wrapper
1.35.0, usando `react-native-plugpag-lib` só como referência.

## 7. Fórum de desenvolvedores

- [Instalar app próprio na máquina](https://developer.pagbank.com.br/discuss/6675e524e142ee002477031d):
  um desenvolvedor com uma Smart Pro de produção não conseguiu instalar o app via USB e não
  recebeu o terminal debug. É o mesmo cenário da nossa Smart 2.
- Há tópicos recentes com títulos como "Não recebo retorno sobre a Homologação". **Sinal de
  alerta**: o prazo real pode ser maior que o SLA.

## Nível de confiança

| Afirmação | Confiança |
|---|---|
| Máquina de produção não aceita APK; só o terminal DEBUG aceita, via ADB | **alta** (guia + página do DEBUG + inspeção USB) |
| Parceria comercial obrigatória | **alta** (texto literal) |
| P2 roda Android 11 | **alta** (FAQ), coerente com o "A11" do USB |
| `targetSdk 23` obrigatório | **baixa**: guia e demo oficial se contradizem |
| React Native aceito na homologação | **desconhecida** |
| Custo, taxas e elegibilidade de pessoa física/MEI | **desconhecido** |
