# Nuvem — intenção e limites

> Parte do [[Projeto Turing]]. **Nada implementado ainda** (V2 Fase 3).
> Esta pasta existe para que a decisão de fronteira fique registrada antes do
> código, e não depois.

## O que a nuvem é

Um **espelho de mão única** do que já terminou. O `CloudSyncWorker`, uma thread
de fundo do Núcleo, detecta conexão e envia ao Firebase Firestore:

- `restaurantes/{id}/vendas` — vendas fechadas
- `restaurantes/{id}/turnos` — aberturas e fechamentos de caixa
- `restaurantes/{id}/metricas` — agregados prontos, para o dashboard não somar em campo

Autenticação centralizada do dono pelo Firebase Auth.

## O que a nuvem não é

**Não é a fonte da verdade.** A verdade é o SQLite na máquina do food truck.
A nuvem pode estar dias atrasada sem que uma única venda deixe de acontecer, e
nada no fluxo de caixa espera resposta dela.

**Não recebe rascunho.** Só sobe o que está concluído. Comanda aberta, item ainda
em produção e turno em andamento ficam no Núcleo — sincronizar estado vivo criaria
duas verdades sobre o mesmo dinheiro.

**Não escreve de volta.** O app do dono, em modo nuvem, só lê. Quando ele quer
operar (lançar um pedido), o app chaveia para a **API local** e vira mais um
atendente — o mesmo contrato de [[docs/mobile/contrato-da-api]].

## A regra que decide tudo aqui

**O caixa nunca depende da internet.** Toda decisão de projeto desta pasta se
resolve por ela: fila local durável, envio idempotente por id, falha de rede que
nunca vira erro de venda, e nenhuma leitura de nuvem no caminho de uma operação
de caixa.
