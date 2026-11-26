# App do Projeto Turing — atendente (V2 Fase 2), dono (V2 Fase 4) e totem (V2 Fase 5)

Um aplicativo, três papéis, escolhidos numa porta de entrada que só aparece no
aparelho que ainda não sabe quem é:

| Papel | Com quem fala | Precisa de |
|---|---|---|
| **Atendente** | o **Núcleo** (o PDV), pela Wi-Fi da loja | o QR do caixa (`token_atendente`); **nada de internet** |
| **Dono** | o **Firestore**, pela internet | e-mail, senha e o vínculo com a loja |
| **Totem** | o **Núcleo** (o PDV), pela Wi-Fi da loja | o QR próprio do totem (`papel=totem`, `token_totem`); **nada de internet** |

A ordem da abertura é **papel guardado → pareamento → pergunta**: o aparelho que
já pareou cai direto no seu fluxo (salão no atendente ou quiosque no totem), sem um toque a mais.
No atendente, a primeira vez depois de parear (e a primeira abertura de um
aparelho que pareou antes da B2.2) passa por **"Quem está atendendo?"**: o garçom
toca no próprio nome e daí em diante abre direto no salão.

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

No APK, ler o QR do PDV com a **câmera do próprio celular** também abre o app e
conclui o pareamento: o esquema `gestorcomercial` está no `app.json`. É
configuração nativa — não vale no Expo Go e só chega ao aparelho num APK novo.

## Gerar o APK e atualizar os celulares

Nos aparelhos da loja (atendente, totem e dono) o app roda como **APK de
release**, perfil `apk` do `eas.json`. Desde 2026-11-26 o APK é montado **no
notebook** (`eas build --local`), sem gastar a cota grátis do EAS, e só o
arquivo sobe para a Expo (`eas upload`) para gerar o link de download. A
keystore é a da conta, então o APK novo instala por cima do antigo.

Pré-requisitos, comandos, versão no `app.json` e como instalar no celular:
[`../docs/mobile/build-e-atualizacao.md`](../docs/mobile/build-e-atualizacao.md).

## Conferências

```bash
npm test           # testes (jest-expo): QR, conversa com o Núcleo, pagamento, login, leitura da nuvem e totem
npx tsc --noEmit   # tipos
npx expo lint      # regras do React e do TypeScript
npx expo-doctor    # configuração e versões
```

## As telas

| Tela | Arquivo | Para quê |
|---|---|---|
| Pareamento | `src/telas/PareamentoTela.tsx` | Ler o QR (ou digitar), guardar endereço/token/senha (atendente ou totem) |
| Quem está atendendo | `src/telas/QuemSouTela.tsx` | Só no atendente, depois de parear: os funcionários ativos (`GET /funcionarios`), garçons primeiro e depois os demais, por nome; o garçom toca no próprio nome, que fica guardado no aparelho (some ao desparear ou parear de novo) e vai como `funcionario_id` em todo pedido; se o Núcleo recusa a pessoa (desativada ou excluída no PDV), a lista volta com a mensagem dele e o pedido anotado espera a nova escolha (B2.2) |
| Salão | `src/telas/SalaoTela.tsx` | Grade densa de 5 colunas com busca `Nº`, filtros (Todas/Livres/Ocupadas) e cores verde/vermelho do PDV; no topo, "Atendendo: Fulano · trocar" |
| Pedido | `src/telas/PedidoTela.tsx` | Cardápio, carrinho e envio (com o `funcionario_id` de quem está atendendo) |
| Resultado | `src/telas/ResultadoTela.tsx` | O 201, e o aviso âmbar quando o cupom não saiu |
| Conta | `src/telas/ContaTela.tsx` | A conta da mesa como está; fechar conta e cancelar item/conta (com senha) |
| Pagamento | `src/telas/PagamentoTela.tsx` | Forma de pagamento, teclado numérico, parcial ou total, "por pessoa" e assinatura do consumo interno (`Assinatura.tsx`, `AssinaturaPad.tsx`) |
| Painel do totem | `src/telas/PainelDoTotem.tsx` | **Temporário** (B2.3), até o totem ter API de pagamento: botão "Totem" do Salão abre pela direita "Totem · N aguardando" (`GET /totem/comandas`); tocar num pedido fecha a conta e abre o mesmo `PagamentoTela` |
| Entrada | `src/telas/EntradaTela.tsx` | Logo oficial Scooby Lanches (`assets/scooby-logo.png`) e seleção de papel (Atendente, Dono ou Totem) |
| Peças comuns | `src/ui.tsx` | `Toque`, `Botao`, `Cartao`, `Pilula`, `Campo`, `Cabecalho`: o vocabulário do PDV para o toque (alvo mínimo de 48px, resposta ao pressionar, vibração curta com `expo-haptics`). Seguem a paleta clara creme/bege do `ProvedorDeTema` mais próximo |
| Login do dono | `src/telas/DonoLoginTela.tsx` | Logo oficial da loja, e-mail e senha, ou o que falta configurar |
| Casca do dono | `src/telas/DonoCasca.tsx` | Cabeçalho com a logo/loja e a barra inferior fixa de 4 abas (**Dashboard**, **Vendas**, **Financeiro**, **Menu**) |
| Visão geral | `src/telas/VisaoGeralTela.tsx` | Dashboard editorial: Vendas do mês (projeção do PDV + chips Out/Set/Ago), Análise de Hoje 2×2, Contexto e Insights âmbar, gráfico de 7 dias, mais vendidos, serviço e ferramentas |
| Financeiro, Vendas, Menu e subtelas | `src/telas/CaixaTela.tsx`, `VendasTela.tsx`, `MaisTela.tsx` e vizinhas | Abas da barra do dono e subtelas abertas pelo Menu (`ProdutosTela`, `FuncionariosTela`, `DesempenhoTela`, `PessoasTela`, `HorariosTela`) |
| Peças do dono | `src/telas/PecasDoDono.tsx`, `Icone.tsx`, `GraficoDeLinha.tsx` | Emblema oficial (`assets/scooby-logo.png`), título, seletor segmentado, cartão branco, avatar com inicial, ícones e gráfico (`react-native-svg`, só do lado do dono) |
| Totem (Modo A) | `src/telas/totem/` (`FluxoDoTotem`, `TotemNome`, `TotemConsumo`, `TotemCardapio`, `TotemRevisao`, `TotemConfirmado`, `TotemFechado`, `TotemSaida`, `TecladoNomeTotem`) | Autoatendimento em tablet paisagem com logo oficial na tela inicial, tema bege/laranja/roxo e teclado virtual próprio mais largo (`123`/`ABC` + atalhos na observação da sacola) sem teclado nativo do Android |

## Tema unificado (Scooby Lanches)

Os três papéis compartilham o **tema claro creme/bege Scooby Lanches** (fundo `#FAF6EE`, cartões brancos `#FFFFFF`, laranja `#EA7E1E`, roxo `#7B3FA0` e verde/vermelho semânticos):
- **Atendente e Entrada**: `src/cores.ts` e `src/telas/visualAtendente.tsx` (verde nas mesas livres, vermelho nas ocupadas, controles em pedra suave `#EFECE4` e destaque laranja).
- **Dono**: `src/dono/tema.ts` (editorial creme/branco, seletor lavanda, cartões elevados e alerta âmbar).
- **Totem**: `src/totem/tema.ts` (fundo bege `#FAF6EE`, cartões brancos, **Laranja `#EA7E1E`** como destaque principal e **Roxo `#7B3FA0`** como secundário).

A navegação é um estado em `App.tsx`, não uma biblioteca de rotas: o fluxo do
atendente são telas numa linha reta, o do dono é `src/dono/FluxoDoDono.tsx` e o
do totem é `src/telas/totem/FluxoDoTotem.tsx`.

## Dono

O app do dono lê o **espelho** que o PDV sobe para o Firestore (V2 Fase 3): o
que já fechou, nunca o que está acontecendo agora. Ele **não escreve nada** nas
vendas — a verdade mora no SQLite da máquina do pai (detalhes tela a tela em
[`../docs/app-dono/README.md`](../docs/app-dono/README.md)).

Antes de ele funcionar, alguém com a conta do Firebase precisa fazer as etapas
**8.1 a 8.5** de
[`../docs/nuvem/configurar-firebase.md`](../docs/nuvem/configurar-firebase.md):
criar o app Web e copiar quatro campos para `app.json` →
`expo.extra.firebase`, ligar o login por e-mail/senha, criar a conta do dono,
criar o documento `donos/{uid}` com o `restaurante_id` da loja e publicar as
regras. Enquanto faltar, o app **diz na tela exatamente o que falta** e o PDV
continua vendendo igual.

Não há cadastro nem "esqueci minha senha" dentro do app, de propósito: a conta
nasce e muda no console, e é isso que impede que qualquer pessoa que instale o
aplicativo peça acesso ao faturamento.

## Totem

No papel **Totem (Modo A — pague no caixa)**, o cliente escolhe o nome, informa
se vai consumir no local ou levar, monta o pedido e recebe o número (`T-001`...)
enquanto o Núcleo imprime somente a via do cliente; cozinha e recibo saem após
quitação no PDV. Toda digitação usa o **teclado virtual próprio** (`TecladoNomeTotem`
para nome e observações de item na sacola; teclado numérico próprio na saída com
senha Operacional/Master), sem abrir o teclado nativo do tablet. Ver detalhes em
[`../docs/app-totem/README.md`](../docs/app-totem/README.md).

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

- **Pedido sem garçom vinculado.** A rota `GET /api/v1/funcionarios` já existe
  (hoje serve ao consumo interno no pagamento), mas o app ainda não deixa
  escolher o atendente ao lançar o pedido: o `funcionario_id` não é enviado e a
  comanda vinda do celular fica sem garçom.
- **Reabrir conta, fechar com saldo e caixa** seguem só no PDV: pedem olho
  humano e PIN de gerente, conforme o contrato.
