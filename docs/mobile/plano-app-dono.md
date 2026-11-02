# Plano de reestruturação do app do dono (2026-11-01)

Pedido do Vitor: o dono precisa de um motivo claro para abrir o app. Informação simples, que ajude a decidir.

## Decisões (perguntadas antes de começar)
1. Ordem: Início → Caixa/Vendas/Produtos → Funcionários → Desempenho.
2. Funcionários (cadastrar/editar/demitir) pelo app: o app grava um pedido no Firestore e o PVD aplica, como a quitação, com Senha Master. O PVD segue como fonte da verdade.
3. Previsão v1: histórico + dia da semana + feriados (tabela fixa). Clima e eventos locais ficam para depois.

## Barra inferior
Início · Caixa · Vendas · Produtos · Funcionários · Desempenho. "Mais" fica com Horários e configurações.

## Etapas
1. **Início**: 3 cartões (Vendas R$, Mesas, Ticket médio) do mês até hoje contra meses anteriores, no mesmo recorte de dias, com % verde/vermelho.
2. **Caixa**: seletor de dia e mês; diferença em destaque; cupom do fechamento embaixo.
3. **Vendas**: mesmo cartão-tabela; vendas, mesas, ticket, cancelamentos e consumo por dia.
4. **Produtos**: ranking em barras (nome, qtd, % do período); período = dia, intervalo ou mês.
5. **Funcionários** (3 sub-abas): Consumo (período, assinatura, Aberto→Pago), Funcionários (CRUD; demitir = desligar, histórico preservado), Atendentes (ranking de vendas e %, incluindo o caixa).
6. **Desempenho**: mais vendido × mais lucrativo; previsão de semana e mês; efeito de dia da semana e feriado.

## Regras transversais
- Demitido sai das listas e das métricas futuras; nunca apaga histórico.
- Comparações usam o mesmo recorte de dias do mês anterior.
- Aproveitar `metricas.ts`, `tendencias`, `SeletorDePeriodo`, `quitacao.ts`, `consumo.ts`.

## Estado (2026-11-01): as seis etapas foram implementadas

**PDV (`src/gestor_comercial/nuvem/`)**
- `metricas.py`: campo `mesas_atendidas` nos documentos de dia/semana/mês; publica `metricas/comparativo`, `metricas/equipe` e `consumo/mes-AAAA-MM`.
- `comparativo.py`: mês até hoje contra os 5 anteriores no MESMO recorte de dias (valor vendido, mesas, ticket), com % e situação prontos.
- `consumo.py`: histórico do consumo por mês, com assinatura (traço) e situação ABERTO/PARCIAL/PAGO.
- `equipe.py`: lista de funcionários (ativos e demitidos).
- `pedidos.py`: pedidos `FUNCIONARIO_CRIAR`, `FUNCIONARIO_EDITAR` e `FUNCIONARIO_DEMITIR`. Demitir desliga e aposenta o login, nunca apaga o histórico.
- Testes novos: `test_comparativo_da_nuvem.py`, `test_pedidos_de_funcionario.py`. Suíte unitária: 1623 verdes.

**App (`mobile/src/`)**
- Barra: Início · Caixa · Vendas · Produtos · Equipe · Desempenho. Conta e configurações abrem pela marca da loja no topo.
- Início: seção "mês até hoje" com 3 cartões e % verde/vermelho. Caixa: seletor de dia/mês, diferença em destaque, cupom do fechamento. Vendas: tabela do mês, uma linha por dia. Produtos: ranking com nome, quantidade e %, por dia, período ou mês. Equipe: Consumo (assinatura, Aberto→Pago, quitar), Funcionários (cadastrar/editar/demitir) e Atendentes (vendas e % incluindo o caixa). Desempenho: campeões, previsão da semana e do mês (`dono/previsao.ts`), melhores dias, lucro.
- `dono/periodos.ts`: calendário e soma de períodos em centavos inteiros (a única soma de dinheiro do app, só para recortes que nenhum documento do PDV cobre).
- Testes: 348 verdes; `tsc` e `eslint` limpos.

**Fotos do cardápio (pedido seguinte):** sem upload manual. O espelho publica as miniaturas
que já existem no PDV em `cardapio/fotos-N` (com `produto_id`, `nome` e `arquivo`); o app do
dono as mostra pelo nome do produto e o do atendente pela rota `GET /api/v1/cardapio/fotos`.
Conferência e exportação: `tools/exportar_fotos_cardapio.py` (182/182 com foto no cardápio real).

## Para ver funcionando (o Vitor faz)
1. ~~Publicar as regras do Firestore~~ (feito em 2026-11-01, versão das 9:42).
2. **Subir os dados de teste**: com o PDV de teste (`bash tools/rodar_teste.sh`, restaurante `dev`) aberto e com a `credencial.json`, o espelho publica os 360 dias e os documentos novos em alguns ciclos. Banco de teste: `python tools/ambiente_de_teste.py --dias 360 --recriar --nuvem` (já gerado: 5.278 vendas, fins de semana e feriados com mais movimento).
3. Os documentos antigos no Firestore não têm `mesas_atendidas`; o PDV reenvia sozinho porque o resumo muda.

## Ficou para depois
- Clima (chuva e calor) e eventos locais na previsão (precisam de fonte externa).
- Reativar funcionário demitido pelo app; PIN do PDV continua sendo o caminho.
- Telas antigas `PessoasTela` e `HorariosTela` seguem no código (Horários abre pelo Desempenho).

## 2026-11-02 — tema escuro e barra flutuante

O tema claro de 2026-11-01 foi trocado pelo escuro das novas referências, só em `dono/tema.ts` (fundo #0F111A, cartões #1C1F2E, acento #FACC15). Barra de abas em pílula flutuante: aba ativa amarela com ícone e rótulo, inativas só ícone. As 6 abas foram mantidas (o desenho mostra 5; decisão de produto pendente). Sem mudança de contrato nem de regra. Pendente: conferência visual no Expo Go.

## Ajuste de 2026-11-02: título da loja e engrenagem
- A pílula fixa com o nome da loja (e o círculo de iniciais) saiu. O nome virou o `TituloDaLoja` (dourado, com volume), centralizado, primeiro item da rolagem do **Início** e só dele.
- A conta e as configurações abrem pela **engrenagem**, última aba da barra (rótulo "Ajustes"); a antiga tela "Mais" passou a se chamar "Ajustes".
- `tools/ambiente_de_teste.py` grava o nome "Scooby Lanches" na loja de teste quando está vazio, para o app não cair no código `dev`. Só um PDV por vez: o de teste (restaurante `dev`) é o que espelha para a nuvem.

## Visão Geral: base de comparação (2026-11-02, Diretor Financeiro)
- Card único "Visão Geral" com o andamento do mês (`Novembro 2/30` + barra). Cada métrica (Vendas, Mesas, Ticket médio) mostra o valor do mês, UMA % contra a **média dos últimos 3 meses alinhada pelo dia da semana** e, abaixo, o VALOR de cada mês anterior no mesmo recorte (o mais recente "aceso" em branco).
- Calculado no PDV (`nuvem/comparativo.py`, bloco `base`); o app só mostra. Regras: sem % antes do dia 7 ("poucos dias"); dos dias 7 a 13 a % aparece sem cor; faixa neutra de ±15%; cor só do dia 14 em diante; com 1 mês "pouco histórico", com 0 "sem histórico"; o mês em que a loja começou no meio não entra na média.
- Critério e medição: `tools/backtest_comparativo.py` (dados de teste gerados; repetir com o histórico real) e `.claude/agents/diretor-financeiro.md`.
