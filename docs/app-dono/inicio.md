# Visão Geral (Início)

A primeira tela do app do dono. Responde: **"como está a minha loja hoje e neste mês?"**

## O que aparece, de cima para baixo
1. **Cabeçalho da loja**: **logo oficial da Scooby Lanches** (`mobile/assets/scooby-logo.png`) à esquerda, o **nome da loja** cadastrado no PDV em dourado com a linha **Última atualização** logo abaixo, e o **sino de alertas** à direita (com ponto laranja quando há algum ponto de atenção — tocar leva direto para **Contexto e Insights**; o sino só aparece quando esse bloco está na tela).
2. **Vendas do mês** (bloco principal no topo), descrito abaixo.
3. **Análise de Hoje** (com seletor lavanda **Hoje · Ontem · Semana · Mês**): grade 2×2 de cartões brancos com **Pedidos**, **Faturamento**, **Lucro estimado** e **Ticket Médio**, cada um com sua variação contra o período anterior, além dos dois cartões suaves de **Pedidos cancelados** e **Perda por cancelamento**.
4. **Contexto e Insights**: cartão âmbar com a leitura prática do mês e do período — projeção mensal, alertas de métricas que pioraram (com dica de ação) ou resumo do que vai bem.
5. **Vendas (7 dias)** (gráfico de linha comparando estes 7 dias contra os 7 anteriores), **Mais vendidos**, **Serviço** (situação do espelho) e a lista de **Ferramentas** (Produtos, Funcionários, Desempenho e Horários, cada uma uma vez só).

A **barra inferior** tem quatro abas fixas sobre fundo branco: **Visão Geral** (esta tela), **Bater Pedidos** ([guia](bater-pedidos.md)), **Avisos** ([guia](avisos.md), com a contagem dos não vistos) e **Menu** (que reúne Vendas, Financeiro, Produtos, Funcionários, Desempenho, Horários e Conta). No Menu, a seção **Equipe · quem vendeu quanto** (o "Ver mais" e cada nome) abre **Funcionários** já na aba **Atendentes**; o atalho **Consumo da equipe em aberto** abre a aba **Consumo**.

**Produtos** mostra o ranking por quantidade vendida, com o faturamento e a fatia (%) de cada item; lucro e margem ficam em **Desempenho**.

## Bloco "Vendas (Mês)"

### Para que serve
Mostrar, de relance, **quanto a loja já vendeu no mês**, **como está o avanço frente à projeção mensal** e **se o mês está acima ou abaixo dos 3 meses anteriores**.

### O que aparece
- O título com o mês atual (por exemplo, **Vendas (Novembro)**) e o valor grande em destaque (a partir de dez mil, abreviado como **R$ 30,1 mil**). A abreviação só corta os dígitos, sem arredondar: R$ 30.199,99 aparece como **R$ 30,1 mil**, nunca como R$ 30,2 mil, porque o app não faz conta com dinheiro.
- A linha de acompanhamento: quanto já foi alcançado frente à **projeção do mês** calculada pelo PDV e a porcentagem de avanço do mês (por exemplo: *"R$ 30,1 mil alcançados de R$ 43,0 mil projetados (70% do mês)"*).
- Uma **barra de progresso laranja** acompanhando o andamento do mês. A porcentagem do mês (dia de hoje sobre os dias do mês: dia 21 de 30 dá 70%) também vem pronta do PDV, arredondada como as barras dos produtos.
- Três pílulas lado a lado com os 3 meses anteriores (**Out**, **Set**, **Ago**) e a porcentagem de variação: **seta verde ▲** quando está acima, **seta vermelha ▼** quando está abaixo. Sem faixa de tolerância: qualquer diferença ganha cor.

### Como é calculado (com um exemplo)
As comparações das pílulas (**Out**, **Set**, **Ago**) comparam o mês atual com os **mesmos dias** de cada mês anterior. Se hoje é dia 21 de novembro, o app olha os dias 1 a 21 de novembro contra os dias 1 a 21 de outubro, setembro e agosto. Nunca mês inteiro contra mês pela metade.

Exemplo: nos dias 1 a 21 de novembro a loja vendeu R$ 30.100. Nos dias 1 a 21 de outubro tinha vendido R$ 24.750.
- Variação = (30.100 − 24.750) ÷ 24.750 = +21,6%. Aparece **Out ▲ 21,6%** em verde.

A **Projeção mensal** estima como o mês fecha mantendo o ritmo atual:
1. Soma tudo o que foi vendido do **dia 1 até hoje** (hoje entra na conta).
2. Divide pelo número de dias decorridos: é o **ritmo por dia**.
3. Multiplica pelos dias do mês: é a **projeção**.

Os dias em que a loja fecha (segunda-feira) entram igualmente na conta dos dois lados, mantendo a comparação justa.

### Regras e casos especiais
- **Mês sem venda naquele recorte**: aparece "—" no lugar da porcentagem.
- **Sem venda no mês ainda**: aparece apenas o andamento dos dias ("Dia X de Y"), sem inventar valor nem meta.
- **PDV ainda sem a versão nova**: sem a porcentagem do mês no documento, aparece só "Dia X de Y", sem "% do mês".
- **Diferença exatamente zero**: o texto fica cinza neutro.
- **Variações dos 4 cartões de Análise**: em **Pedidos**, o selo mostra a diferença direta de pedidos (ex.: `+4 vs. último dom`); nos cartões em dinheiro (**Faturamento**, **Lucro estimado**, **Ticket Médio**), a porcentagem de variação vem pronta do PDV (enquanto o período ainda está em andamento, aparece o valor do período anterior sem afirmar queda).

### De onde vêm os números
O PDV soma as vendas fechadas por dia e publica os documentos `comparativo` e `dia-AAAA-MM-DD` na nuvem (Firebase). O app só lê e exibe: não faz conta de dinheiro nem inventa metas.
- PDV: `src/gestor_comercial/nuvem/comparativo.py` e `src/gestor_comercial/nuvem/consultor.py`
- App: `mobile/src/telas/VisaoGeralTela.tsx`, `mobile/src/telas/DonoCasca.tsx`, `mobile/src/telas/PecasDoDono.tsx` e `mobile/src/dono/tema.ts`
