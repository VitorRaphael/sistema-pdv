# Correções de digitação do cardápio

> Parte do [[Projeto Turing]] · decisão do Vitor em 2026-11-26, na reestruturação
> do cardápio do totem. Levantamento feito no cardápio da loja (182 itens à
> venda); o PVD teste (`~/.gestor_comercial_apresentacao_teste/`) tem o mesmo
> cardápio, com os mesmos ids.

## Como a correção chega à loja

Não precisa digitar nada no PDV. As correções estão na migração
`migrations/versions/a1d7f3c9e2b4_corrige_digitacao_do_cardapio.py`, que roda
sozinha na primeira abertura do `.exe` novo (como toda migração, no boot).

Ela é segura para o banco da loja, que não vemos daqui:

- casa pelo **texto antigo exato**, não pelo id;
- o que já tiver sido mudado à mão no PDV não casa e fica como está;
- não renomeia se o nome novo já existir (nunca cria dois produtos iguais);
- dá para voltar (`downgrade`), e a volta devolve exatamente o texto antigo.

Se preferir corrigir à mão antes do `.exe` novo, é só usar esta lista no
**Cardápio** do PDV; a migração depois não acha o texto antigo e não faz nada.

Provas: `tests/unit/test_migracao_digitacao_cardapio.py`; numa cópia do PVD
teste, 41 trocas, nenhuma a mais, e a volta deixou o banco idêntico.

## Categorias e subcategorias

| Onde | Antes | Depois |
|---|---|---|
| Categoria | Sobremessas | Sobremesas |
| Bebidas › | Alcoolicos | Alcoólicos |
| Lanches › | Batata Malucas | Batatas Malucas |
| Churrasco › | Pratos Compartilhado | Pratos Compartilhados |
| Churrasco › | Tábuas Na Brasa | Tábuas na Brasa |

## Nomes de produtos

| Antes | Depois |
|---|---|
| Schweeps Lata | Schweppes Lata |
| Guarana Lata | Guaraná Lata |
| Guarana Lata Zero | Guaraná Lata Zero |
| Guarana 1,5L | Guaraná 1,5L |
| Antartica 600ML | Antarctica 600ML |
| Antartica Latão 473ML | Antarctica Latão 473ML |
| Limonada Suiça | Limonada Suíça |
| SucoAcerola | Suco de Acerola |
| Suco De Laranja 300ML | Suco de Laranja 300ML |
| Suco De Laranja Jarra 1L | Suco de Laranja Jarra 1L |
| Suco De Maracuja | Suco de Maracujá |
| Suco De Morango | Suco de Morango |
| Vitamina De Banana | Vitamina de Banana |
| Vitamina De Morango | Vitamina de Morango |
| Caipirinha Maracuja 500ML | Caipirinha Maracujá 500ML |
| Caipivodka Maracuja 500ML | Caipivodka Maracujá 500ML |
| X-MIssão Impossível | X-Missão Impossível |
| Artesanal De Picles | Artesanal de Picles |
| Adiconal - Morango | Adicional - Morango |
| Adiconal Cheddar | Adicional - Cheddar |
| Adicional -Cheddar Cremoso | Adicional - Cheddar Cremoso |
| Adicional Bacon | Adicional - Bacon |
| Adicional Calabresa | Adicional - Calabresa |
| Adicional Requeijão | Adicional - Requeijão |
| Adicional de Frango | Adicional - Frango |
| ArtesanalFritaCocaKS | Artesanal Bacon + Fritas + Coca KS |
| 2 X-Tudo + 2 Fritas + 2 Cocas KS | 2 X-Tudo + 2 Fritas + 2 Coca KS |
| Combo Frita + Guaracamp | Combo Fritas + Guaracamp |
| Mega - Isca de Frango c Frita | Mega - Isca de Frango c Fritas |
| Espeto de Carne + linguiça | Espeto de Carne + Linguiça |
| Frango a PAssarinho C/Fritas ou Aipim | Frango a Passarinho C/ Fritas ou Aipim |
| Carne de Sol Acebolada C/Fritas ou Aipim | Carne de Sol Acebolada C/ Fritas ou Aipim |

Todos os adicionais ficaram no mesmo formato, `Adicional - X`. O nome do combo
"ArtesanalFritaCocaKS" saiu dos seus componentes (Artesanal Bacon + Fritas
Simples Pequena + Coca KS), no mesmo formato dos outros combos.

## Descrições

| Produto | Antes | Depois |
|---|---|---|
| X-Missão Impossível | Pão, 4 Ha,=mburgueres, 2 Ovos, 2 Queijos e Bacon | Pão, 4 Hamburgueres, 2 Ovos, 2 Queijos e Bacon |
| X-Tudo Picanha | Pão, 1 HamBurguer de Picanha 120g, … | Pão, 1 Hamburguer de Picanha 120g, … |
| Smash Cheddar Bacon Australiano | Pão Austrealiano, … | Pão Australiano, … |
| Smash Ervas | …, Salda e Maionese de Ervas | …, Salada e Maionese de Ervas |
| Artesanal Egg Bacon | …, Bacon␣␣e Cebola Caramelizada (dois espaços) | …, Bacon e Cebola Caramelizada |
| Adicional - Frango | 6 Pedações de frango | 6 Pedaços de Frango |

## Fica de fora: só o seu pai sabe (não corrigido)

Estes pontos não são erro de digitação: mudar seria adivinhar.

1. **Barca de 90,00**: "1,2kg + 100g Calabresa + 14 Frango a Passarinhos". Falta
   dizer 1,2kg *de quê* (a Barca de 70 diz "1kg Fritas").
2. **Mega - Frango a Passarinho c Aipim** ("800 Frango") e **Mega - Isca de
   Frango c Fritas** ("450 Frango"): falta a unidade (g?).
3. **Mega - Contra Filé c Aipim / c Fritas**: o nome diz contra filé, a
   descrição diz Alcatra.
4. **X-Scooby** e **X-Scooby Cheddar**: mesma descrição e mesmo preço (R$ 23,00).
   O que muda entre os dois?
5. **Três sucos de laranja**: "Suco de Laranja" (R$ 10,00), "Suco de Laranja
   300ML" (R$ 9,00) e a Jarra 1L. O primeiro é de que tamanho?
6. **Combo Simples / Especial / Executivo** (Churrasco › Acompanhamentos): têm
   "Combo" no nome mas são guarnições (farofa, vinagrete, arroz). No totem vão
   aparecer junto do churrasco, não na seção Combos.
7. **"Grá File"** (Adicional - Grá File): é a carne dos Podrões (resposta do
   Vitor). A grafia ficou como está; se o certo for outra ("Grão Filé"?), é uma
   linha a mais nesta migração.
8. **Smashs** (subcategoria): ficou como está.
9. **Impressora "hhhi"**: a categoria Bebidas aponta para uma impressora com
   nome de teste. Conferir na loja.
