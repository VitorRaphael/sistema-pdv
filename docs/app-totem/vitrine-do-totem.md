# Vitrine do totem: cardápio reestruturado, adicionais e combo

> Parte do [[Projeto Turing]] · iniciado em 2026-11-26 · contrato em
> [[docs/app-totem/contrato-da-api-totem]] §Vitrine e adicionais · correções de
> nome em [[docs/app-totem/correcoes-do-cardapio]].

## O pedido do Vitor

Reestruturar o cardápio do totem para ficar mais intuitivo, com **menos toques
até o pedido**, e, ao tocar num lanche, perguntar se quer carne adicional,
bacon, cheddar ou combo. **Só com os itens que já existem no PDV**, nada
inventado. As fotos atuais continuam; o Vitor troca uma a uma depois.

## Como foi estudado

Três agentes, só leitura: inventário do cardápio real (182 itens à venda),
estudo do código do totem e do Núcleo, e pesquisa de boas práticas de totem
de fast-food (NN/g, WCAG, Material, ACRELEC, estudo de 2026 sobre o totem do
McDonald's, engenharia de cardápio). O relatório da pesquisa, com as fontes,
ficou fora do repositório; os pontos que decidiram o desenho estão abaixo.

## Decisões do Vitor (2026-11-26)

- Tabela de adicionais aprovada como proposta. "Grá File" é a carne dos Podrões.
- Alcoólicos e doses **continuam** no totem (por enquanto).
- Os doces do caixa entram como seção **"Doces"**; o **churrasco entra inteiro**.
- O nome do cliente vai para o **fim** do pedido.
- Corrigir os erros de digitação (lista em `correcoes-do-cardapio.md`).

## O que o cliente vê

```
início (Comer aqui / Para levar) → cardápio → [sugestão] → revisão → nome → número do pedido
```

- **Início**: logo e os dois botões. Um toque e o cliente está no cardápio.
- **Cardápio em três colunas** (tablet deitado): seções à esquerda, grade de 3
  no meio (foto, nome, 1 linha de descrição, preço grande), **sacola sempre à
  vista** à direita. Filtros (as subcategorias) no topo quando a seção tem mais
  de um.
- **Toque no cartão**: item com adicional ou combo abre a **folha**; o resto
  entra direto na sacola.
- **Folha do lanche**: foto grande, descrição, "Quer virar combo?" (com o preço
  do combo e a economia), "Turbine seu pedido" (adicionais com `− 0 +` e o
  preço de cada um), observação pelo teclado próprio. Nada vem marcado. Os dois
  botões de baixo têm o mesmo tamanho: "← Voltar" e "Adicionar só o lanche" (ou
  "Adicionar ao pedido" quando há escolha).
- **Sacola**: cada linha com os adicionais embaixo (`+ Bacon`), `− n +`, e um
  toque reabre a folha para mudar (inclusive para pôr observação numa bebida).
  **Sem total**: o app nunca soma dinheiro; o total aparece na revisão, vindo
  do Núcleo.
- **Sugestão**: uma tela só, "Que tal uma bebida?", com 4 bebidas, que aparece
  **apenas se o pedido não tem bebida**. "Continuar sem adicionar" em botão grande.
- **Revisão**: linhas, adicionais e o total da prévia do Núcleo.
- **Nome**: teclado próprio; o botão "Confirmar pedido" já envia.
- **Inatividade**: aos 75 s sem toque, "Ainda está aí?" com 15 s de contagem;
  um toque continua, sem toque o totem recomeça (os mesmos 90 s de antes).

Toques para um lanche simples: de N + 6 ou 7 para N + 4 (N = letras do nome).
Com adicional, antes era preciso achar a subcategoria "Adicionais" e a cozinha
recebia o bacon solto; agora são 2 toques dentro da folha.

## As seções (vitrine-padrão)

Montadas pela migração `b3f8e1d6c2a7`, casando pelo nome:

| # | Seção | Subcategorias |
|---|---|---|
| — | ⭐ Mais pedidos | automática: até 6 mais vendidos em 30 dias, só com 3 ou mais |
| 1 | Combos | Combos e Promoções |
| 2 | Lanches | Podrão, Podrão Picanha, Podrão Frango, Artesanais, Smashs, Cachorro Quente |
| 3 | Batatas e Porções | Porções, Batatas Malucas |
| 4 | Churrasco | Jantinhas, Espetos, Tábuas na Brasa, Pratos Compartilhados, Acompanhamentos, Guarnições Extras |
| 5 | Bebidas | Refrigerantes, Sucos e Vitaminas, Refrescos, Alcoólicos, Drinks, Doses |
| 6 | Sobremesas | Açaí, Milk-Shake |
| 7 | Doces | Doces (do Caixa) |
| — | Mais opções | automática: subcategoria nova que ninguém pôs em seção |

Sugestão do fim: Coca Cola Lata, Guaraná Lata, Coca KS, Guaracamp.

## Adicionais por grupo (aprovado)

| Grupo | Adicionais |
|---|---|
| Artesanais | Carne Artesanal, Ovo Extra, Cheddar Cremoso, Bacon |
| Smashs | Carne Smash, Ovo Extra, Cheddar Cremoso, Bacon |
| Podrão, Picanha, Frango, Cachorro Quente | Grá File, Ovo Extra, Cheddar, Bacon |
| Porções, Batatas Malucas | Bacon, Calabresa, Requeijão, Frango, Cheddar |
| Açaí | Banana, Creme de Avelã, Manga, Morango |

Produto que é adicional de algum grupo **sai da grade** e só aparece na folha.
Combo aceita os adicionais do seu componente principal (o de maior preço).

## Combo

Oferecido na folha de um produto quando ele é o **componente principal** de um
combo à venda (o de maior preço, com quantidade 1), e só se todos os
componentes estão à venda. Hoje: X-Tudo Duplo → 298, Artesanal Bacon → 296,
Cachorro Quente Salsicha → 299, Batata de 50 → 297, Fritas Simples Pequena →
266 e 267. Os combos para 2 pessoas (294, 295) ficam na seção Combos.

## O que mudou no Núcleo

- **Banco**: quatro tabelas da vitrine (`domain/vitrine.py`) e
  `itens_comanda.item_pai_id`. O adicional é um item comum (preço e custo
  congelados, entra no total, caixa, relatórios e espelho); só sabe de quem é.
- **Rotas**: `GET /totem/vitrine` e `GET /totem/fotos/{id}` (com `ETag`);
  `adicionais` em `/totem/previa` e `/totem/pedidos`. O Núcleo confere cada
  adicional contra a mesma regra da vitrine (`VitrineService.adicionais_aceitos`).
- **PDV**: remover, mudar a quantidade ou cancelar o lanche leva os adicionais
  junto.
- **Impressão**: na cozinha o adicional sai embaixo do lanche, na impressora do
  lanche (`+ Bacon  2`), e o "TOTAL DE ITENS" conta pratos; na via do cliente
  também embaixo. No recibo cada adicional é uma linha com preço.
- **Fotos**: foto nova cadastrada no PDV passa a guardar também uma versão de
  480 px (`uploads/vitrine/`), que o totem usa. As fotos de hoje só existem em
  120 px (o original nunca foi guardado) e ficam um pouco suaves no cartão até
  serem trocadas.

## Compatibilidade

- O app do atendente e o APK atual do totem não mudam de comportamento.
- APK novo com Núcleo antigo: sem `/totem/vitrine` (404), o totem volta às
  categorias de `/cardapio`, sem adicional nem combo. Nada é oferecido que o
  Núcleo antigo descartaria.

## Fica de fora (próximos passos)

1. **Tela "Vitrine do Totem" no PDV** para o Vitor mudar seções, ordem,
   adicionais por grupo e sugestões sem migração. Hoje a configuração é a da
   migração.
2. **Detalhe da comanda no PDV** com o adicional recuado embaixo do lanche
   (hoje aparece como linha própria, "Adicional - Bacon").
3. **Ensaio no tablet** com o PVD teste e APK novo, e fotos novas para conferir
   a versão de 480 px.
4. Ordem dos produtos dentro da seção (hoje é por nome).
