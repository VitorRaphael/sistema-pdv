# PlugPag: referência rápida para o App Máquina (2026-11-26)

> Parte do [[docs/app-maquina/README|App Máquina]]. Resumo da biblioteca
> `PlugPagServiceWrapper` (Android) a partir da documentação oficial e da demo
> SmartCoffee. **Nada aqui foi executado num terminal**: conferir no terminal DEBUG
> antes de confiar. Fontes:
> [providers/classes](https://developer.pagbank.com.br/v1/reference/smart-pos-providers-classes),
> [exemplos](https://developer.pagbank.com.br/v1/reference/smart-pos-exemplos-de-implementacao),
> [GitHub](https://github.com/pagseguro/pagseguro-sdk-plugpagservicewrapper),
> [demo](https://github.com/pagseguro/pagseguro-plugpagservicewrapper-smartcoffeedemo).

## Instalação

```kotlin
// settings.gradle.kts → repositories
maven { url = uri("https://github.com/pagseguro/PlugPagServiceWrapper/raw/master") }

// app/build.gradle.kts
implementation("br.com.uol.pagseguro.plugpagservice.wrapper:wrapper:1.35.0")  // Kotlin ≥ 1.9.0
```

```xml
<uses-permission android:name="br.com.uol.pagseguro.permission.MANAGE_PAYMENTS" />
<!-- opcional: abrir o app ao inserir cartão na tela do Launcher PagBank -->
<intent-filter>
    <action android:name="br.com.uol.pagseguro.PAYMENT" />
    <category android:name="android.intent.category.DEFAULT" />
</intent-filter>
```

A biblioteca **já vem instalada** no terminal; o wrapper só conversa com o serviço dela.

## Regras de uso

1. **Uma única instância** de `PlugPag` no app inteiro (*singleton*). Várias instâncias têm
   comportamento indefinido.
2. **Nunca na thread da UI**: as chamadas são bloqueantes e vão à internet (risco de ANR).
   Usar `Dispatchers.Default`/`IO` ou as versões `doAsync…`.
3. **Nada em paralelo**: duas chamadas ao mesmo tempo podem travar o serviço. Usar uma trava
   (ex.: `Mutex`) e consultar `isServiceBusy` antes.
4. **Duplo clique** é responsabilidade do app.

## Objetos e métodos principais

| Para quê | Chamada | Observação |
|---|---|---|
| Criar | `PlugPag(context)` (versões antigas: `PlugPag(context, PlugPagAppIdentification(nome, versao))`) | nome ≤ 25, versão ≤ 10 caracteres |
| Ativação | `initializeAndActivatePinpad(PlugPagActivationData(codigo))` → `PlugPagInitializationResult` | sandbox: código **403938**; sucesso = `result == PlugPag.RET_OK` (0) |
| Já autenticado? | `isAuthenticated()` | |
| Cobrar | `doPayment(PlugPagPaymentData(...))` → `PlugPagTransactionResult` | bloqueante |
| Cancelar a cobrança em curso | `abort()` / `asyncAbort(listener)` | *"não ocorre instantaneamente"* |
| Estornar | `voidPayment(PlugPagVoidData(transactionCode, transactionId[, printReceipt]))` | até 24 h depois |
| Última aprovada | `getLastApprovedTransaction()` | **base da reconciliação** |
| Reimprimir | `reprintCustomerReceipt()` / `reprintStablishmentReceipt()` | só a última transação |
| Imprimir imagem | `printFromFile(PlugPagPrinterData(caminho, qualidade 1–4, passo))` | JPEG/BMP/PNG; a doc cita 1155 px de largura (**conferir no P2**) |
| Eventos na tela | `setEventListener(PlugPagEventListener)` | `PlugPagEventData`: `EVENT_CODE_WAITING_CARD` (0) … `SALE_APPROVED` (18), `SALE_NOT_APPROVED` (19) |
| Pergunta "imprimir via do cliente?" | `setPlugPagCustomPrinterLayout(...)` | título, cores, textos e tempo limite |

### `PlugPagPaymentData`

```kotlin
PlugPagPaymentData(
    type = PlugPag.TYPE_CREDITO,             // 1 crédito, 2 débito, 3 voucher, 5 Pix
    amount = 4400,                           // CENTAVOS (R$ 44,00), ≥ 100
    installmentType = PlugPag.INSTALLMENT_TYPE_A_VISTA,  // 1 à vista, 2 parc. vendedor, 3 parc. comprador
    installments = 1,
    userReference = "T042C1",                // ≤ 10, só letras sem acento e números
    printReceipt = true,
)
```

No Turing, **`amount` e `userReference` vêm prontos do Núcleo** (`POST /cobrancas`); o app
não converte nem calcula.

### `PlugPagTransactionResult`: o que guardar

`result`, `errorCode`, `message`, **`transactionCode`**, **`transactionId`**, `nsu`, `hostNsu`,
`autoCode`, `cardBrand`, `installments`, `amount`, `date`, `time`, `paymentType`,
`terminalSerialNumber`, `userReference`.

`transactionCode` + `transactionId` são o que permite **estornar**. Os dois vão para o Núcleo.
**Não guardar** `bin` nem `holder` (dados do portador; LGPD e PCI).

## Códigos conhecidos

| Constante | Valor |
|---|---|
| `RET_OK` | 0 |
| `TYPE_CREDITO` / `TYPE_DEBITO` / `TYPE_VOUCHER` / `TYPE_QRCODE` / `TYPE_PIX` / `TYPE_QRCODE_CREDITO` | 1 / 2 / 3 / 4 / 5 / 7 |
| `INSTALLMENT_TYPE_A_VISTA` / `_PARC_VENDEDOR` / `_PARC_COMPRADOR` | 1 / 2 / 3 |
| `ERROR_REQUIREMENTS_MISSING_PERMISSIONS` | -3000 |
| `ERROR_REQUIREMENTS_ROOT_PERMISSION` | -3001 |

A lista completa de códigos de erro **não foi encontrada**.

## Como o Turing deve isolar a PlugPag

Uma interface só, com duas implementações, para desenvolver sem o terminal:

```kotlin
interface Maquininha {
    suspend fun cobrar(c: CobrancaDoNucleo, forma: Forma): ResultadoCobranca  // nunca lança: aprovado | recusado | abortado | erro
    suspend fun cancelarEmCurso()
    suspend fun estornar(t: TransacaoAprovada): ResultadoEstorno
    suspend fun ultimaAprovada(): TransacaoAprovada?
}
class MaquininhaPlugPag(...) : Maquininha    // terminal DEBUG e produção
class MaquininhaSimulada(...) : Maquininha   // emulador: aprova, recusa, demora ou "cai a rede" sob comando
```

A `MaquininhaSimulada` precisa reproduzir os casos ruins (recusa, abort, aprovação seguida
de queda da Wi-Fi) para a reconciliação ser testada antes de existir terminal.
