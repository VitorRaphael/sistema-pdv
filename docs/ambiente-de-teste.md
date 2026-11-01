# Ambiente de teste (Linux)

Um PDV de **teste**, com histórico de vendas gerado, para exercitar o app do dono inteiro
(métricas, caixa, produtos, pessoas, tendência, consumo e a quitação) **antes** da loja.
É uma pasta separada: o banco de trabalho (`~/.gestor_comercial`) nunca é tocado.

## Montar (uma vez)

    python tools/ambiente_de_teste.py --nuvem

Cria `~/.gestor_comercial_teste/` e, nela:

* um banco novo (provisiona, migra e semeia, como o boot do programa) com o cardápio de verdade;
* **60 dias de histórico**, gerado pelos serviços do PDV (comanda, pagamento e caixa) e não por
  linhas soltas: totais, troco e conferência de caixa saem coerentes. Por volta de 750 vendas,
  cancelamentos (de venda e de item), descontos, contas divididas, despesas e sangrias, turnos
  fechados com **falta e sobra**, uma segunda-feira sem expediente, um caixa **aberto** hoje e
  **consumo de funcionário** parte quitado e parte em aberto;
* três atendentes com ritmos diferentes, para a tendência mostrar os três estados: **Ana**
  (subindo), **Bruno** (caindo) e **Carla** (20 dias de casa, ainda sem base);
* uma parte do cardápio **sem custo cadastrado**, de propósito, para o aviso de lucro incompleto;
* com `--nuvem`, o `nuvem.json` de teste: restaurante **`dev`**, `quitacao_remota` ligada.

No fim ele ensaia o espelho com uma nuvem de **memória** e mostra o que o PDV publicaria
(nada é enviado). `--recriar` apaga só o banco de teste e refaz; `--dias` e `--semente` mudam
a quantidade e os números sorteados.

**Travas:** só trabalha numa pasta cujo nome termina em `_teste`, e recusa a pasta de trabalho.

## Ligar à nuvem

1. No console do Firebase: engrenagem ao lado de "Visão geral do projeto" → Configurações do
   projeto → **Contas de serviço** → **Gerar nova chave privada**.
2. Salve o `.json` baixado como **`~/.gestor_comercial_teste/nuvem/credencial.json`**.
   É um segredo: dá escrita no Firestore. Fica fora do repositório e do `.exe` por desenho
   (o PDV lê da pasta de dados do computador). Use **uma chave por computador**: assim se revoga
   uma sem mexer na outra.
3. Abra o PDV de teste (abaixo). O `gestor.log` mostra "Espelho da nuvem no ar (restaurante dev)"
   e "Quitação de consumo pelo app do dono: LIGADA".

> Validado em 2026-11-01: com a credencial no lugar o espelho subiu (0 falhas) e uma quitação
> feita pelo app no celular foi aplicada no PDV de teste. Ver `V2.md`.

## Abrir

    bash tools/rodar_teste.sh

Fecha-se o PDV de trabalho antes (o script recusa abrir dois ao mesmo tempo). O PDV de teste usa
**tudo** da pasta de teste, inclusive a pasta `nuvem/`, porque `GESTOR_COMERCIAL_DB` define a pasta
de dados.

## Cuidados

* **O restaurante é `dev`, sempre.** `foodtruck` é da loja do pai e nunca se mistura com teste. O
  código do restaurante não muda depois sem partir o histórico em dois.
* **Não leve este banco para a loja.** Ele reenviaria as vendas de teste para a nuvem real.
* Os ids na nuvem são derivados do número da venda (`venda-9`): os 27 documentos de teste de
  setembro em `restaurantes/dev` serão **sobrescritos** pelos novos de mesmo id. Em `dev` não há
  nada a perder.
* O espelho de rotina olha as 200 vendas mais recentes de cada vez, então a coleção `vendas` fica
  com os últimos dias, e a aba Vendas do app lista só Hoje e Ontem. As métricas, que vêm do banco
  inteiro, cobrem os 60 dias.
