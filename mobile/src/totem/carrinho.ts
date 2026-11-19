/**
 * Estado puro do carrinho do totem: apenas produto_id, quantidade e observacao.
 *
 * ZERO dinheiro aqui: nenhum preço, subtotal ou total é somado ou calculado
 * neste módulo. O valor exibido na revisão vem pronto de `POST /totem/previa`.
 */

import { ItemDoPedido } from '../contrato';

export const LIMITE_LINHAS_CARRINHO = 30;
export const LIMITE_QUANTIDADE_ITEM = 20;
export const LIMITE_OBSERVACAO_CHARS = 80;

export type ItemDoCarrinho = {
  produto_id: number;
  quantidade: number;
  observacao: string;
};

export function adicionarItem(
  carrinho: readonly ItemDoCarrinho[],
  produtoId: number,
): ItemDoCarrinho[] {
  const indice = carrinho.findIndex((item) => item.produto_id === produtoId && !item.observacao);
  if (indice >= 0) {
    const atual = carrinho[indice];
    const novaQtd = Math.min(atual.quantidade + 1, LIMITE_QUANTIDADE_ITEM);
    const copia = [...carrinho];
    copia[indice] = { ...atual, quantidade: novaQtd };
    return copia;
  }
  if (carrinho.length >= LIMITE_LINHAS_CARRINHO) {
    return [...carrinho];
  }
  return [...carrinho, { produto_id: produtoId, quantidade: 1, observacao: '' }];
}

export function alterarQuantidade(
  carrinho: readonly ItemDoCarrinho[],
  indice: number,
  delta: number,
): ItemDoCarrinho[] {
  if (indice < 0 || indice >= carrinho.length) return [...carrinho];
  const nova = carrinho[indice].quantidade + delta;
  if (nova <= 0) {
    return carrinho.filter((_, i) => i !== indice);
  }
  const copia = [...carrinho];
  copia[indice] = {
    ...copia[indice],
    quantidade: Math.min(nova, LIMITE_QUANTIDADE_ITEM),
  };
  return copia;
}

export function definirObservacao(
  carrinho: readonly ItemDoCarrinho[],
  indice: number,
  observacao: string,
): ItemDoCarrinho[] {
  if (indice < 0 || indice >= carrinho.length) return [...carrinho];
  const copia = [...carrinho];
  copia[indice] = {
    ...copia[indice],
    observacao: observacao.slice(0, LIMITE_OBSERVACAO_CHARS),
  };
  return copia;
}

export function limparCarrinho(): ItemDoCarrinho[] {
  return [];
}

export function contarItens(carrinho: readonly ItemDoCarrinho[]): number {
  let totalUnidades = 0;
  for (const item of carrinho) {
    totalUnidades += item.quantidade;
  }
  return totalUnidades;
}

export function paraItensDoPedido(carrinho: readonly ItemDoCarrinho[]): ItemDoPedido[] {
  return carrinho.map((item) => ({
    produto_id: item.produto_id,
    quantidade: item.quantidade,
    observacao: item.observacao.trim() || null,
  }));
}
