# Avisos

## Para que serve
Saber, como numa caixa de e-mail, **tudo o que aconteceu no caixa**, sem precisar estar na loja.

## O que aparece na tela
- A lista de avisos, **o mais recente em cima**. O aviso **não visto** aparece em negrito com uma bolinha laranja. A aba **Avisos** da barra de baixo mostra, num círculo vermelho, quantos ainda não foram vistos.
- Cada aviso tem um ícone pelo tipo, o título, um resumo, quem fez e a hora.
- **Tocar** no aviso abre o detalhe e o marca como visto. No detalhe há **Marcar como não visto** e **Apagar**.
- Puxar a lista para baixo lê de novo.

## Os tipos de aviso
- **Caixa aberto**: quem abriu e o fundo de troco.
- **Caixa fechado**, com o resultado no título e na cor: **Caixa fechado certo** (verde), **Caixa fechado sobrando R$ X** (âmbar), **Caixa fechado faltando R$ X** (vermelho), ou **sem conferência** quando não foi contado.
- **Cancelamento**: **um aviso por ação**, não um por item. Se alguém cancelou "3x X-Burger" de uma vez, é um aviso só. Ele mostra **o que** foi cancelado (itens e quantidades, ou a conta inteira), **onde** (mesa ou balcão), **quando**, **quem autorizou**, **por quê** (o motivo digitado) e o total cancelado.
- **Sangria**, **Reforço** e **Despesa**: o valor, quem lançou e a descrição.

## Filtros (a visualização do seu jeito)
- **Todos** mostra tudo.
- Partindo de **Todos**, tocar num tipo (por exemplo **Cancelamentos**) mostra **só aquele**. Tocar em outro (por exemplo **Fechamento de caixa**) **acrescenta**. Tocar num tipo já escolhido o tira.
- **Só não vistos** esconde o que já foi lido.
- O filtro fica guardado no celular: ao voltar, os Avisos abrem do mesmo jeito.
- **Marcar como vistos** e **Apagar** agem sobre **o que está na tela** com o filtro (por exemplo, apagar só as sangrias). Apagar pede confirmação.

## Regras e casos especiais
- **Apagar esconde neste celular.** Nada muda no caixa nem nos relatórios.
- O caixa avisa a cada **30 segundos** quando tem internet. Sem internet, os avisos esperam e sobem quando ela voltar; nenhuma venda espera por isso.
- O caixa só gera aviso do que aconteceu nos **últimos 2 dias**: ligar a nuvem numa máquina antiga não enche o celular de avisos velhos.
- Um cancelamento só vira aviso uns 20 segundos depois de terminado, para chegar completo.
- O app mostra os **100 avisos mais recentes**.

## De onde vêm os dados e onde está no código
- PDV `nuvem/avisos_do_dono.py` (varre caixas, movimentações e cancelamentos e monta o texto) → Firestore `restaurantes/{loja}/avisos` → app `mobile/src/dono/avisos.ts` e `mobile/src/telas/AvisosTela.tsx`.
- O resultado do fechamento (certo, sobrando, faltando) vem da mesma conferência do caixa que sai na notinha (`CaixaService.resumo`).
