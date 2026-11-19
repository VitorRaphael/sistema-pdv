# App do Projeto Turing — atendente (V2 Fase 2) e dono (V2 Fase 4)

Um aplicativo, dois papéis, escolhidos numa porta de entrada que só aparece no
aparelho que ainda não sabe quem é:

| Papel | Com quem fala | Precisa de |
|---|---|---|
| **Atendente** | o **Núcleo** (o PDV), pela Wi-Fi da loja | o QR do caixa; **nada de internet** |
| **Dono** | o **Firestore**, pela internet | e-mail, senha e o vínculo com a loja |

A ordem da abertura é **papel guardado → pareamento → pergunta**: o celular que
já pareou cai direto no salão, sem um toque a mais.

## Atendente

O garçom lança o pedido na mesa pelo celular, falando com o **Núcleo** (o PDV)
pela Wi-Fi da loja. Não há nuvem no meio: o contrato é
[`../docs/mobile/contrato-da-api.md`](../docs/mobile/contrato-da-api.md), e é ele
a verdade — mudar uma resposta lá é quebrar este app em campo.

O atendente faz o atendimento inteiro pelo celular: escolhe a mesa, lança o
pedido (que imprime na cozinha), consulta a conta, **fecha a conta** (o PDV
imprime a pré-conta) e **recebe o pagamento** (dinheiro, Pix, débito, crédito
ou consumo interno com assinatura; parcial ou total, e o recibo sai no papel ao
quitar). **Cancelar** item ou conta é a única ação que pede senha. O que exige
olho humano e PIN de gerente (reabrir conta, fechar com saldo, caixa) continua
só no PDV.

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
npm test           # 420 testes (jest-expo): QR, conversa com o Núcleo, pagamento, login e leitura da nuvem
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
| Conta | `src/telas/ContaTela.tsx` | A conta da mesa como está; fechar conta e cancelar item/conta (com senha) |
| Pagamento | `src/telas/PagamentoTela.tsx` | Forma de pagamento, teclado numérico, parcial ou total, "por pessoa" e assinatura do consumo interno (`Assinatura.tsx`, `AssinaturaPad.tsx`) |
| Entrada | `src/telas/EntradaTela.tsx` | Atendente ou dono |
| Peças comuns | `src/ui.tsx` | `Toque`, `Botao`, `Cartao`, `Pilula`, `Campo`, `Cabecalho`: o vocabulário do PDV para o toque (alvo mínimo de 48px, resposta ao pressionar, vibração curta com `expo-haptics`). Seguem a paleta do `ProvedorDeTema` mais próximo: escuro por padrão, claro no fluxo do dono |
| Login do dono | `src/telas/DonoLoginTela.tsx` | E-mail e senha, ou o que falta configurar |
| Casca do dono | `src/telas/DonoCasca.tsx` | Cabeçalho com a loja e a barra de abas flutuante (Início, Caixa, Vendas, Produtos, Mais) |
| Visão geral | `src/telas/VisaoGeralTela.tsx` | Performance do período, gráfico de linha dos 7 dias, mais vendidos, serviço, consultor e ferramentas |
| Caixa, Vendas, Produtos, Mais | `src/telas/CaixaTela.tsx` e vizinhas | As abas do layout de 2026-11-01 (`docs/V2.md` §"O layout novo do app do dono") |
| Pessoas e Horários | `src/telas/PessoasTela.tsx`, `HorariosTela.tsx` | Abertas pelos "Ver mais" da aba Mais; a quitação do consumo mora em Pessoas |
| Peças do dono | `src/telas/PecasDoDono.tsx`, `Icone.tsx`, `GraficoDeLinha.tsx` | Título, seletor segmentado, cartão branco, avatar com inicial, ícones e o gráfico (`react-native-svg`, só do lado do dono) |

O dono usa um **tema claro** (`src/dono/tema.ts`), e o atendente continua no
escuro de `src/cores.ts`: o celular do garçom fica aceso o turno inteiro à noite.

A navegação é um estado em `App.tsx`, não uma biblioteca de rotas: o fluxo do
atendente são quatro telas numa linha reta e ninguém digita URL num food truck.
O fluxo do dono inteiro é um componente só, `src/dono/FluxoDoDono.tsx`.

## Dono

O app do dono lê o **espelho** que o PDV sobe para o Firestore (V2 Fase 3): o
que já fechou, nunca o que está acontecendo agora. Ele **não escreve nada** —
`allow write: if false` vale para ele também, porque a verdade mora no SQLite
da máquina do pai.

Antes de ele funcionar, alguém com a conta do Firebase precisa fazer as etapas
**8.1 a 8.5** de
[`../docs/nuvem/configurar-firebase.md`](../docs/nuvem/configurar-firebase.md):
criar o app Web e copiar quatro campos para `app.json` →
`expo.extra.firebase`, ligar o login por e-mail/senha, criar a conta do dono,
criar o documento `donos/{uid}` com o `restaurante_id` da loja e publicar as
regras. Enquanto faltar, o app **diz na tela exatamente o que falta** e o PDV
continua vendendo igual.

**A primeira tela é provisória, e isso está escrito nela.** O menu inicial do
app do dono ainda vai ser projetado; o que esta fase entregou é o alicerce —
entrada, login, vínculo e leitura.

Não há cadastro nem "esqueci minha senha" dentro do app, de propósito: a conta
nasce e muda no console, e é isso que impede que qualquer pessoa que instale o
aplicativo peça acesso ao faturamento.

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
- **Pedido sem garçom vinculado.** A rota `GET /api/v1/funcionarios` já existe
  (hoje serve ao consumo interno no pagamento), mas o app ainda não deixa
  escolher o atendente ao lançar o pedido: o `funcionario_id` não é enviado e a
  comanda vinda do celular fica sem garçom.
- **Reabrir conta, fechar com saldo e caixa** seguem só no PDV: pedem olho
  humano e PIN de gerente, conforme o contrato.
