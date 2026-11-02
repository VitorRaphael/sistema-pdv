# Início

A primeira tela do app do dono. Responde: **"como está a minha loja neste mês?"**

## O que aparece, de cima para baixo
1. **A hora da última atualização**, pequena e apagada, no canto de cima à direita. Mostra quando o computador da loja enviou os números pela última vez.
2. **O nome da loja**, grande, dourado, no centro. Só aparece no Início e sobe junto com a tela quando você rola. O nome é o que foi cadastrado no programa do caixa (PDV), em Configurações.
3. **O card "Visão Geral"**, descrito abaixo.
4. Os cartões de desempenho (hoje, ontem, semana, mês), o gráfico dos 7 dias e as ferramentas.

A **engrenagem** (última aba da barra de baixo, "Ajustes") abre a conta e as configurações.

## O card "Visão Geral"

### Para que serve
Dizer, de relance, **como o mês atual está indo** e **como ele deve terminar** comparado com os 3 meses anteriores.

### O que aparece
- No topo: o título **Visão Geral** e, à direita, **o mês e o dia em que estamos** ("Novembro 2/30") com uma barrinha que mostra quanto do mês já passou.
- Embaixo, uma pequena tabela. À esquerda ficam os meses (o mês atual em branco, os anteriores apagados) e, à direita, uma coluna para cada métrica. Cada linha é um mês, então tudo fica alinhado:
  - **Vendas**: quanto a loja vendeu no mês até hoje.
  - **Projeção**: quanto o mês deve fechar se o ritmo de agora continuar (com o ritmo por dia embaixo, por exemplo "R$ 100,00/dia").
  - **Ticket médio**: quanto cada venda rendeu, em média, no mês até hoje.
- Abaixo da linha do mês atual, uma linha para cada um dos 3 meses anteriores (por exemplo Out, Set, Ago), com **a porcentagem** de quanto o mês atual está acima ou abaixo daquele mês: **seta para cima verde** se está acima, **seta para baixo vermelha** se está abaixo. Sem margem: qualquer diferença, por pequena que seja, ganha cor.

### Como é calculado (com um exemplo)
**Vendas e Ticket médio** comparam o mês atual com os **mesmos dias** de cada mês anterior. Se hoje é dia 2 de novembro, o app olha só os dias 1 e 2 de novembro, e os dias 1 e 2 de outubro, de setembro e de agosto. Nunca mês inteiro contra mês pela metade.

Exemplo: nos dias 1 e 2 de novembro a loja vendeu R$ 120. Nos dias 1 e 2 de outubro tinha vendido R$ 180.
- Variação = (120 − 180) ÷ 180 = −33,3%. Aparece **▼ 33,3%** em vermelho na linha de Out.
- Se tivesse vendido R$ 90 em outubro, seria (120 − 90) ÷ 90 = +33,3%: **▲ 33,3%** em verde.

O **ticket médio** é o valor vendido dividido pelo número de vendas do mesmo período. As vendas canceladas não entram em nenhuma das contas.

**A Projeção** estima como o mês termina e compara com o **total do mês anterior inteiro**:
1. Pega tudo o que foi vendido do **dia 1 até hoje** (o dia de hoje conta).
2. Divide pelo número de dias decorridos (contando hoje): é o **ritmo por dia**.
3. Multiplica pelos dias do mês: é a **projeção**.
4. Compara a projeção com o que cada mês anterior vendeu no total.

Exemplo: dia 10 de novembro, 10 dias decorridos e R$ 1.000 vendidos → ritmo de R$ 100/dia → projeção de R$ 3.000 (novembro tem 30 dias). Outubro fechou em R$ 3.100 → (3.000 − 3.100) ÷ 3.100 = **▼ 3,2%** em vermelho: nesse ritmo, novembro termina um pouco abaixo de outubro.
Os dias em que a loja fecha (segunda-feira) entram na conta dos dois lados, então a comparação é justa.

### Regras e casos especiais
- **Mês sem venda naquele período**: aparece "—" no lugar da porcentagem (não existe "0%" nem "infinito").
- **Sem venda no mês ainda**: a Projeção mostra "—".
- **Hoje conta**: se você olha de manhã, antes das primeiras vendas do dia, o ritmo fica um pouco para baixo, porque o dia de hoje entra inteiro na divisão.
- **Poucos dias de mês**: a porcentagem aparece mesmo assim, como o dono pediu, mas oscila bastante. A projeção de poucos dias é especialmente instável: um fim de semana forte no começo do mês estica o ritmo para o mês todo.
- Se a diferença é exatamente zero, a linha fica cinza.

### De onde vêm os números
O programa do caixa (PDV) soma as vendas fechadas, separadas por dia, e publica um documento chamado `comparativo` na nuvem (Firebase). O app só lê e mostra: não faz conta nenhuma de dinheiro.
- PDV: `src/gestor_comercial/nuvem/comparativo.py`
- App: `mobile/src/telas/VisaoGeralTela.tsx` (componente `MesAteHoje`) e `mobile/src/dono/metricas.ts` (`lerComparativo`)
