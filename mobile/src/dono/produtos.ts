/**
 * A leitura do ranking de produtos — aba Produtos do app do dono.
 *
 * O app NÃO ordena por dinheiro: cada produto chega com a posição em cada
 * ranking (`posFaturamento`, `posQuantidade`, `posLucro`, inteiros), e aqui só
 * se ordena por esse inteiro. A classe (estrela, rever…) também é do PDV; este
 * módulo escolhe palavras e agrupa nomes.
 */

import { ClasseDoProduto, ProdutoDoRanking } from './metricas';

export type Criterio = 'quantidade' | 'faturamento' | 'lucro';

/** Os produtos na ordem do critério. Sem posição de lucro, o produto fica de fora. */
export function ordenarPor(produtos: ProdutoDoRanking[], criterio: Criterio): ProdutoDoRanking[] {
  const posicao = (p: ProdutoDoRanking): number | null =>
    criterio === 'quantidade' ? p.posQuantidade : criterio === 'faturamento' ? p.posFaturamento : p.posLucro;
  return produtos
    .filter((p) => posicao(p) !== null)
    .sort((a, b) => (posicao(a) as number) - (posicao(b) as number));
}

/** Produtos vendidos sem custo cadastrado: não entram no ranking de lucro. */
export function semCusto(produtos: ProdutoDoRanking[]): ProdutoDoRanking[] {
  return produtos.filter((p) => p.posLucro === null);
}

export function barraDoCriterio(p: ProdutoDoRanking, criterio: Criterio): number {
  return criterio === 'quantidade'
    ? p.barraQuantidade
    : criterio === 'faturamento'
      ? p.barraFaturamento
      : p.barraLucro;
}

export const NOME_DA_CLASSE: Record<ClasseDoProduto, string> = {
  ESTRELA: 'Estrela',
  PUXA_VENDA: 'Vende, rende pouco',
  OPORTUNIDADE: 'Oportunidade',
  REVER: 'Rever',
  SEM_CUSTO: 'Sem custo',
};

export const DICA_DA_CLASSE: Record<ClasseDoProduto, string> = {
  ESTRELA: 'Vende bem e rende bem. Mantenha em destaque.',
  PUXA_VENDA: 'Vende bem, mas a margem é menor que a média. Veja o preço ou o custo.',
  OPORTUNIDADE: 'Rende bem, mas vende pouco. Vale divulgar.',
  REVER: 'Vende pouco e rende pouco. Avalie se compensa manter.',
  SEM_CUSTO: 'Sem custo cadastrado, não dá para medir a margem.',
};

/** A ordem em que a leitura do cardápio lista as classes (SEM_CUSTO vai à parte). */
const ORDEM_DA_LEITURA: ClasseDoProduto[] = ['ESTRELA', 'PUXA_VENDA', 'OPORTUNIDADE', 'REVER'];
const NOMES_POR_GRUPO = 3;

export type GrupoDaLeitura = {
  classe: ClasseDoProduto;
  quantos: number;
  /** Os primeiros nomes (na ordem de faturamento) e quantos ficaram de fora. */
  nomes: string[];
  restantes: number;
};

export type LeituraDoCardapio = {
  /** `false` quando o PDV não classificou (poucos produtos vendidos). */
  classificado: boolean;
  grupos: GrupoDaLeitura[];
  semCusto: number;
};

export function leituraDoCardapio(produtos: ProdutoDoRanking[]): LeituraDoCardapio {
  const classificado = produtos.some((p) => p.classe !== null);
  const grupos: GrupoDaLeitura[] = [];
  for (const classe of ORDEM_DA_LEITURA) {
    const doGrupo = ordenarPor(
      produtos.filter((p) => p.classe === classe),
      'faturamento',
    );
    if (doGrupo.length === 0) continue;
    grupos.push({
      classe,
      quantos: doGrupo.length,
      nomes: doGrupo.slice(0, NOMES_POR_GRUPO).map((p) => p.produto),
      restantes: Math.max(0, doGrupo.length - NOMES_POR_GRUPO),
    });
  }
  return {
    classificado,
    grupos,
    semCusto: produtos.filter((p) => p.classe === 'SEM_CUSTO').length,
  };
}

/** `"12.5"` → `"12,5%"`. Texto, sem conta. */
export function mostrarPorcentagem(valor: string | null): string {
  return valor === null ? '—' : `${valor.replace('.', ',')}%`;
}
