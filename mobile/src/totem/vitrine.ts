/**
 * A vitrine do totem, já pronta para a tela (contrato do totem §Vitrine e
 * adicionais).
 *
 * ZERO dinheiro: preços e economia chegam como texto do Núcleo e são só
 * exibidos. Nenhuma regra de "quem aceita qual adicional" mora aqui — ela vem
 * pronta em `produto.adicionais`, e o Núcleo confere de novo ao gravar.
 */

import { Cardapio, ProdutoDaVitrine, VitrineTotem } from '../contrato';
import { ItemDoCarrinho } from './carrinho';

/**
 * O totem com um Núcleo anterior à vitrine (404): as categorias de
 * `/cardapio` viram seções, sem adicional e sem combo. Nada é oferecido que o
 * Núcleo antigo descartaria calado.
 */
export function vitrineDoCardapio(cardapio: Cardapio): VitrineTotem {
  return {
    versao_contrato: cardapio.versao_contrato,
    secoes: cardapio.categorias.map((categoria) => {
      const daCategoria = cardapio.produtos.filter((p) => p.categoria_id === categoria.id);
      return {
        id: `categoria-${categoria.id}`,
        nome: categoria.nome,
        filtros: categoria.subcategorias
          .map((sub) => ({
            id: sub.id,
            nome: sub.nome,
            produto_ids: daCategoria.filter((p) => p.subcategoria_id === sub.id).map((p) => p.id),
          }))
          .filter((f) => f.produto_ids.length > 0),
        produto_ids: daCategoria.map((p) => p.id),
      };
    }),
    produtos: cardapio.produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      preco: p.preco,
      descricao: p.descricao,
      is_combo: p.is_combo,
      foto: null,
      adicionais: [],
      combos: [],
    })),
    sugestoes: null,
  };
}

export function indexarProdutos(vitrine: VitrineTotem): Map<number, ProdutoDaVitrine> {
  return new Map(vitrine.produtos.map((p) => [p.id, p]));
}

/** O toque no cartão abre a folha só se houver o que escolher. */
export function temEscolhas(produto: ProdutoDaVitrine): boolean {
  return produto.adicionais.length > 0 || produto.combos.length > 0;
}

/** "Adicional - Bacon" → "Bacon": dentro da folha do lanche o prefixo sobra. */
export function nomeDoAdicional(nome: string): string {
  const texto = nome.split(/\s+/).join(' ').trim();
  const casou = /^adic[io]+nal\s*-?\s*/i.exec(texto);
  if (casou) {
    const resto = texto.slice(casou[0].length).trim();
    if (resto) return resto;
  }
  return texto;
}

/**
 * Mostrar a tela única de sugestão? Só se ela existe e se NENHUM item da sacola
 * é da seção dela (pediu bebida, não se oferece bebida).
 */
export function deveSugerir(vitrine: VitrineTotem, carrinho: readonly ItemDoCarrinho[]): boolean {
  const sugestoes = vitrine.sugestoes;
  if (!sugestoes || sugestoes.produto_ids.length === 0 || carrinho.length === 0) return false;
  const secao = vitrine.secoes.find((s) => s.id === sugestoes.secao_id);
  const daSecao = new Set(secao ? secao.produto_ids : sugestoes.produto_ids);
  return !carrinho.some((item) => daSecao.has(item.produto_id));
}
