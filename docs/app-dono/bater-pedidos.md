# Bater Pedidos

## Para que serve
Quando o dono está na loja, ele lança pedidos pelo próprio celular, como um garçom, sem ter outro aparelho nem ler QR. E registra o **próprio consumo**, para o estoque bater com o que sai.

## O que aparece na tela
- É **o app do atendente dentro do app do dono**: o **Salão** com as mesas (livres em verde, ocupadas em vermelho), o cardápio para lançar o pedido, a conta da mesa, o fechamento e o pagamento.
- No topo aparece **Atendente: Dono (Caixa)**. Não existe "trocar atendente" nem "desconectar": o celular já é do dono.
- Fora da Wi-Fi da loja aparece a mensagem **"Você não está na rede da loja"** com o botão **Tentar de novo**.

## Como funciona
1. **Funciona só na Wi-Fi da loja, e isso é proposital.** O pedido vai do celular direto para o caixa (PDV), pela rede local, igual ao do garçom. A internet não participa da venda.
2. **Pareamento uma vez só, sem QR.** O caixa publica na nuvem, só para a conta do dono, o endereço dele na rede da loja e uma chave própria do dono. Na primeira vez o app pega essa chave, guarda e usa daí em diante. Ele só volta à nuvem se o caixa recusar a chave ou não responder no endereço guardado (por exemplo, o roteador trocou o endereço da máquina). Sem internet, o app usa a última chave guardada.
3. **Os pedidos do dono saem como "Caixa"**, igual aos pedidos lançados no balcão do PDV. Eles não entram na conta de nenhum garçom.
4. **Consumo do dono:** no pagamento, em **Consumo**, o nome **Dono** aparece primeiro. Escolhendo ele, o consumo é lançado **sem assinatura** (só o dono pode lançar o consumo dele) e **não vira dívida**: ele dá baixa no estoque e aparece no relatório de consumo, mas não há nada a quitar.
5. **Consumo de outra pessoa** lançado pelo dono pede a assinatura dela, como no celular do garçom (veja abaixo).

## A assinatura em tela cheia
No pagamento por **Consumo**, depois de escolher quem consumiu, o botão **Fazer assinatura** abre a tela inteira como uma folha em branco, com uma **linha preta reta** para assinar em cima.
- **X** no canto superior esquerdo: desiste, nada é guardado.
- **✓** no canto superior direito: confirma. Ele só acende depois de um traço de verdade (um toque solto não conta).
- **Limpar** apaga e começa de novo.
Vale igual no app do garçom.

## Regras e casos especiais
- **O dono não aparece para ninguém além dele mesmo**: não está na lista "Quem está atendendo?" do garçom, nem em "quem consumiu" no garçom ou no PDV, nem na equipe do app. Ninguém consegue editar, desativar ou excluir o dono.
- Se o garçom tentasse lançar um consumo no nome do dono, o caixa recusaria.
- Trocar o código do garçom no PDV não derruba o dono, e vice-versa.
- Sair da conta no app apaga a chave guardada neste celular.

## De onde vêm os dados e onde está no código
- Chave: PDV `nuvem/rede_local.py` → Firestore `restaurantes/{loja}/rede/local` → app `mobile/src/dono/redeLocal.ts`.
- Tela: `mobile/src/telas/BaterPedidosTela.tsx`, que usa o mesmo `FluxoDoSalao.tsx` do garçom. Assinatura: `AssinaturaTelaCheia.tsx`.
- Regras no caixa: `api/rotas.py` (papel `dono`), `services/pagamento_service.py` (consumo do dono). Contrato: `docs/mobile/contrato-da-api.md`, "Papel dono".
