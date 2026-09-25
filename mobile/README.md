# App do Atendente — Projeto Turing (V2 Fase 2)

O garçom lança o pedido na mesa pelo celular, falando com o **Núcleo** (o PDV)
pela Wi-Fi da loja. Não há nuvem no meio: o contrato é
[`../docs/mobile/contrato-da-api.md`](../docs/mobile/contrato-da-api.md), e é ele
a verdade — mudar uma resposta lá é quebrar este app em campo.

## Como rodar (Expo Go)

O ciclo de trabalho do dia a dia, decidido em 2026-09-25: o celular roda o app
pelo **Expo Go**, sem build e sem conta na Expo.

1. Instale o **Expo Go** no celular (Play Store / App Store).
2. Com o **PDV aberto** na máquina (é ele que sobe o servidor), rode aqui:

```bash
npm install
npx expo start
```

3. Leia o QR do terminal com o Expo Go. **Este QR é o do Expo**, não o do
   pareamento — o do pareamento vem depois, dentro do app.
4. No app, aponte para o QR do PDV em **Configurações → Atendimento pelo
   Celular** e digite a Senha de Login da loja.

O PC e o celular precisam estar na **mesma Wi-Fi**, e na primeira abertura o
Windows vai perguntar sobre o firewall: libere na rede **privada**, ou nem o
Expo nem o Núcleo alcançam o celular.

Sem câmera (permissão negada, lente quebrada): **"Digitar à mão"** na própria
tela de pareamento. O endereço e o código aparecem escritos embaixo do QR, no
PDV.

## Conferências

```bash
npm test           # 27 testes (jest-expo): leitura do QR e conversa com o Núcleo
npx tsc --noEmit   # tipos
npx expo lint      # regras do React e do TypeScript
npx expo-doctor    # configuração e versões
```

## As telas

| Tela | Arquivo | Para quê |
|---|---|---|
| Pareamento | `src/telas/PareamentoTela.tsx` | Ler o QR (ou digitar), guardar endereço/token/senha |
| Salão | `src/telas/SalaoTela.tsx` | A grade de mesas, com as cores do PDV |
| Pedido | `src/telas/PedidoTela.tsx` | Cardápio, carrinho e envio |
| Resultado | `src/telas/ResultadoTela.tsx` | O 201, e o aviso âmbar quando o cupom não saiu |

A navegação é um estado em `App.tsx`, não uma biblioteca de rotas: são quatro
telas numa linha reta e ninguém digita URL num food truck.

## As regras que este app obedece

1. **Ele nunca calcula dinheiro.** Todo valor chega como `string` e é exibido
   como veio. Não existe "total do carrinho" — o total chega pronto na resposta
   do envio. Ponto flutuante destrói centavo, e quem faz conta é o Núcleo, em
   `Decimal`.
2. **Falha de impressão não é erro.** O pedido foi gravado; o que faltou foi
   papel. O aviso é **âmbar**, diz "avise a cozinha" e **não** existe botão de
   reenviar — reenviar duplicaria a comanda de um cliente de verdade.
3. **Um envio por vez.** O contrato v1 não tem idempotência por chave, então o
   botão desliga enquanto a resposta não chega.
4. **Token caído desfaz o pareamento.** Gerar um QR novo no PDV é a ferramenta
   do dono quando um celular some: aqui isso apaga o segredo guardado e manda o
   app de volta para a tela do QR.

## O que fica para depois

- **Sem APK ainda.** Quando a hora chegar (`eas build`), duas coisas precisam
  entrar: `expo-build-properties` com `android.usesCleartextTraffic: true` —
  o Android 9+ bloqueia HTTP sem TLS e o contrato não tem TLS, de propósito
  (rede fechada); e o ícone próprio, que hoje é o do template. No Expo Go nada
  disso aparece, porque o Expo Go já permite HTTP.
- **Sem escolher o atendente.** O contrato prevê `funcionario_id` no pedido,
  mas o v1 **não tem rota que liste funcionários**, então o app não manda o
  campo e a comanda fica sem garçom vinculado. Resolver isso é mexer no
  contrato primeiro.
- **Sem pagamento, fechamento ou cancelamento.** Tudo que pede olho humano e
  senha de gerente continua só no PDV, conforme o contrato.
