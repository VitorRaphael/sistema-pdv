/**
 * Calendário e soma de períodos para as telas navegáveis (Caixa, Vendas,
 * Produtos, Funcionários, Desempenho) — escopo de 2026-11-01.
 *
 * **Sobre "o app não soma dinheiro".** A regra continua valendo para tudo o que
 * o PDV já entrega pronto (mês, semana, comparativo). Mas escolher "do dia 3 ao
 * dia 9" é um recorte que nenhum documento do PDV cobre, então aqui a soma
 * acontece — em CENTAVOS INTEIROS, nunca em ponto flutuante, de modo que
 * `0,10 + 0,20` dá `0,30` exato. Os documentos dos dias é que são a fonte.
 */

import type { MetricasDoDia, ProdutoDoRanking } from './metricas';

// ---------------------------------------------------------------------------
// Centavos
// ---------------------------------------------------------------------------

/** `"1234.56"` → `123456`. Texto que não é dinheiro vale zero. */
export function centavos(valor: string | number | null | undefined): number {
  if (valor === null || valor === undefined) return 0;
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?\d*$/.exec(String(valor).trim());
  if (!m) return 0;
  const inteiro = Number(m[2]) * 100 + Number((m[3] ?? '').padEnd(2, '0'));
  return m[1] === '-' ? -inteiro : inteiro;
}

/** `123456` → `"1234.56"` (o formato que `formatarReais` entende). */
export function emDecimal(c: number): string {
  const sinal = c < 0 ? '-' : '';
  const abs = Math.abs(Math.round(c));
  return `${sinal}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Fatia de `parte` em `total`, 1 casa: `"12.5"`; `null` sem total. */
export function fatiaPct(parte: number, total: number): string | null {
  if (total <= 0) return null;
  return ((parte / total) * 100).toFixed(1);
}

// ---------------------------------------------------------------------------
// Calendário (mês = "AAAA-MM", dia = "AAAA-MM-DD")
// ---------------------------------------------------------------------------

const NOMES_DOS_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function mesDoDia(dia: string): string {
  return dia.slice(0, 7);
}

export function mesDeHoje(hoje: Date): string {
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
}

export function moverMes(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number);
  const indice = a * 12 + (m - 1) + delta;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
}

export function rotuloDoMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return `${NOMES_DOS_MESES[m - 1] ?? mes} ${a}`;
}

/** Todos os dias do mês, `AAAA-MM-DD`, em ordem. */
export function diasDoMes(mes: string): string[] {
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(a, m, 0).getDate();
  return Array.from({ length: ultimo }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
}

/** Dias do mês que já aconteceram (até `hoje` inclusive). */
export function diasAteHoje(mes: string, hoje: Date): string[] {
  const limite = diaEmTexto(hoje);
  return diasDoMes(mes).filter((d) => d <= limite);
}

export function diaEmTexto(data: Date): string {
  return `${mesDeHoje(data)}-${String(data.getDate()).padStart(2, '0')}`;
}

export function diaDaSemana(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number);
  return SEMANA[new Date(a, m - 1, d).getDay()];
}

export function numeroDoDia(dia: string): string {
  return String(Number(dia.slice(8, 10)));
}

// ---------------------------------------------------------------------------
// A escolha do dono: um dia, um intervalo ou o mês inteiro
// ---------------------------------------------------------------------------

export type Selecao =
  | { tipo: 'dia'; dia: string }
  | { tipo: 'intervalo'; de: string; ate: string }
  | { tipo: 'mes' };

/** Os dias que a seleção cobre dentro do mês, só até hoje. */
export function diasDaSelecao(selecao: Selecao, mes: string, hoje: Date): string[] {
  const doMes = diasAteHoje(mes, hoje);
  switch (selecao.tipo) {
    case 'dia':
      return doMes.includes(selecao.dia) ? [selecao.dia] : [];
    case 'intervalo':
      return doMes.filter((d) => d >= selecao.de && d <= selecao.ate);
    case 'mes':
      return doMes;
  }
}

// ---------------------------------------------------------------------------
// A soma
// ---------------------------------------------------------------------------

export type ProdutoSomado = {
  produto: string;
  categoria: string | null;
  quantidade: number;
  faturamento: string;
  /** `null` quando nenhum item vendido tinha custo. */
  lucro: string | null;
  /** Fatia do faturamento do período, `"12.5"`. */
  participacaoPct: string | null;
  barra: number;
};

export type PessoaSomada = {
  nome: string;
  papel: 'Atendente' | 'Caixa';
  vendas: number;
  faturamento: string;
  participacaoPct: string | null;
  barra: number;
};

export type Somado = {
  diasComVenda: number;
  faturamento: string;
  vendas: number;
  canceladas: number;
  valorCancelado: string;
  mesas: number;
  ticketMedio: string | null;
  consumoInterno: string;
  lucro: string;
  produtos: ProdutoSomado[];
  pessoas: PessoaSomada[];
};

type Linha = { p: ProdutoDoRanking; qtd: number; fat: number; lucro: number | null };

/** Soma os documentos dos dias (dia sem documento é ignorado, não é zero). */
export function somarDias(docs: (MetricasDoDia | null | undefined)[]): Somado {
  const dias = docs.filter((d): d is MetricasDoDia => !!d);
  let fat = 0, vendas = 0, canc = 0, valCanc = 0, mesas = 0, consumo = 0, lucroTotal = 0;
  const produtos = new Map<string, Linha>();
  const pessoas = new Map<string, { nome: string; papel: 'Atendente' | 'Caixa'; vendas: number; fat: number }>();

  for (const d of dias) {
    fat += centavos(d.faturamento);
    vendas += d.vendasFechadas;
    canc += d.vendasCanceladas;
    valCanc += centavos(d.valorCancelado);
    mesas += d.mesasAtendidas;
    consumo += centavos(d.pagamentos.CONSUMO_INTERNO);
    lucroTotal += centavos(d.lucroItens);
    for (const p of d.produtos) {
      const atual = produtos.get(p.produto) ?? { p, qtd: 0, fat: 0, lucro: null };
      atual.qtd += p.quantidade;
      atual.fat += centavos(p.faturamento);
      if (p.lucro !== null) atual.lucro = (atual.lucro ?? 0) + centavos(p.lucro);
      produtos.set(p.produto, atual);
    }
    const some = (lista: { nome: string; vendas: number; faturamento: string }[], papel: 'Atendente' | 'Caixa') => {
      for (const x of lista) {
        const k = `${papel}|${x.nome}`;
        const a = pessoas.get(k) ?? { nome: x.nome, papel, vendas: 0, fat: 0 };
        a.vendas += x.vendas;
        a.fat += centavos(x.faturamento);
        pessoas.set(k, a);
      }
    };
    some(d.pessoas.atendentes, 'Atendente');
    some(d.pessoas.operadores, 'Caixa');
  }

  const linhas = [...produtos.values()].sort((a, b) => b.qtd - a.qtd || b.fat - a.fat);
  const somaProdutos = linhas.reduce((s, l) => s + l.fat, 0);
  const maiorQtd = linhas[0]?.qtd ?? 0;
  const lista = [...pessoas.values()].sort((a, b) => b.fat - a.fat);
  const maiorPessoa = Math.max(0, ...lista.map((x) => x.fat));

  return {
    diasComVenda: dias.filter((d) => d.vendasFechadas > 0).length,
    faturamento: emDecimal(fat),
    vendas,
    canceladas: canc,
    valorCancelado: emDecimal(valCanc),
    mesas,
    ticketMedio: vendas > 0 ? emDecimal(fat / vendas) : null,
    consumoInterno: emDecimal(consumo),
    lucro: emDecimal(lucroTotal),
    produtos: linhas.map((l) => ({
      produto: l.p.produto,
      categoria: l.p.categoria,
      quantidade: l.qtd,
      faturamento: emDecimal(l.fat),
      lucro: l.lucro === null ? null : emDecimal(l.lucro),
      participacaoPct: fatiaPct(l.fat, somaProdutos),
      barra: maiorQtd > 0 ? Math.round((l.qtd / maiorQtd) * 100) : 0,
    })),
    pessoas: lista.map((x) => ({
      nome: x.nome,
      papel: x.papel,
      vendas: x.vendas,
      faturamento: emDecimal(x.fat),
      participacaoPct: fatiaPct(x.fat, fat),
      barra: maiorPessoa > 0 ? Math.round((x.fat / maiorPessoa) * 100) : 0,
    })),
  };
}
