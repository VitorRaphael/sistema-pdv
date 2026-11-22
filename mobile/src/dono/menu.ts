/**
 * O mapa do menu do dono (redesign 2026-11-22).
 *
 * Dado puro, sem React: a casca desenha a barra inferior e o hub Menu a partir
 * daqui, e o teste confere o mapa sem montar tela. Acrescentar uma ferramenta é
 * uma linha nova neste arquivo.
 *
 * A barra inferior tem quatro abas limpas e espaçosas:
 *   Dashboard (`inicio`) · Vendas (`vendas`) · Financeiro (`caixa`) · Menu (`mais`).
 *
 * Tudo o que não está diretamente na barra (Produtos, Funcionários, Desempenho,
 * Horários e Pessoas) fica alcançável em um toque pelo Menu e pelos atalhos do
 * Dashboard, mantendo todas as telas da Fase 4 acessíveis.
 */

import type { NomeDoIcone } from '../telas/Icone';

export type IdDaFerramenta =
  | 'inicio'
  | 'caixa'
  | 'vendas'
  | 'produtos'
  | 'funcionarios'
  | 'desempenho'
  | 'pessoas'
  | 'horarios';

export type Ferramenta = {
  id: IdDaFerramenta;
  rotulo: string;
  icone: NomeDoIcone;
  /** A linha de apoio nas listas de ferramentas. */
  descricao: string;
  /** Uma frase: a pergunta que a ferramenta responde. */
  pergunta: string;
  /** O que a tela mostra. */
  vaiMostrar: string[];
  /** De onde vêm os números (coleção do Firestore). */
  fonte: string;
};

export const FERRAMENTAS: readonly Ferramenta[] = [
  {
    id: 'inicio',
    rotulo: 'Dashboard',
    icone: 'inicio',
    descricao: 'Como foi o dia e o mês',
    pergunta: 'Como foi o dia?',
    vaiMostrar: ['Faturamento, lucro, vendas, ticket médio e cancelamentos', 'Projeção mensal e insights'],
    fonte: 'metricas',
  },
  {
    id: 'caixa',
    rotulo: 'Financeiro',
    icone: 'financeiro',
    descricao: 'Confira se o dinheiro bateu',
    pergunta: 'O dinheiro bateu?',
    vaiMostrar: ['Turnos: esperado × contado, quebra e sobra', 'Sangrias, reforços e despesas'],
    fonte: 'turnos, movimentos',
  },
  {
    id: 'vendas',
    rotulo: 'Vendas',
    icone: 'tendencia',
    descricao: 'Todas as vendas do dia',
    pergunta: 'O que foi vendido?',
    vaiMostrar: ['Lista de vendas', 'Itens, pagamentos e cancelamentos com motivo'],
    fonte: 'vendas',
  },
  {
    id: 'produtos',
    rotulo: 'Produtos',
    icone: 'produtos',
    descricao: 'O que vende e o que dá lucro',
    pergunta: 'O que vende e o que dá lucro?',
    vaiMostrar: ['Ranking por quantidade, faturamento e lucro', 'Margem e produtos sem custo'],
    fonte: 'metricas',
  },
  {
    id: 'funcionarios',
    rotulo: 'Funcionários',
    icone: 'pessoas',
    descricao: 'Consumo, equipe e quem vendeu quanto',
    pergunta: 'Como está a equipe?',
    vaiMostrar: ['Consumo com assinatura e quitação', 'Cadastro e demissão', 'Vendas por atendente e caixa'],
    fonte: 'consumo, metricas',
  },
  {
    id: 'desempenho',
    rotulo: 'Desempenho',
    icone: 'desempenho',
    descricao: 'Previsões e o que os números dizem',
    pergunta: 'O que fazer para vender mais?',
    vaiMostrar: ['Item mais vendido × mais lucrativo', 'Previsão da semana e do mês'],
    fonte: 'metricas',
  },
  {
    id: 'pessoas',
    rotulo: 'Pessoas',
    icone: 'pessoas',
    descricao: 'Quem vendeu quanto e o consumo da equipe',
    pergunta: 'Quem vendeu quanto?',
    vaiMostrar: ['Vendas e ticket por atendente e operador', 'Consumo de funcionário'],
    fonte: 'metricas',
  },
  {
    id: 'horarios',
    rotulo: 'Horários',
    icone: 'horarios',
    descricao: 'Quando a loja enche',
    pergunta: 'Quando a loja enche?',
    vaiMostrar: ['Pico por hora', 'Pico por dia da semana'],
    fonte: 'metricas',
  },
] as const;

/** As quatro abas da barra inferior: Dashboard, Vendas, Financeiro e Menu. */
export type IdDaAba = 'inicio' | 'vendas' | 'caixa' | 'mais';

export const ABAS_DA_BARRA: readonly { id: IdDaAba; rotulo: string; icone: NomeDoIcone }[] = [
  { id: 'inicio', rotulo: 'Dashboard', icone: 'inicio' },
  { id: 'vendas', rotulo: 'Vendas', icone: 'tendencia' },
  { id: 'caixa', rotulo: 'Financeiro', icone: 'financeiro' },
  { id: 'mais', rotulo: 'Menu', icone: 'menu' },
];

/** As ferramentas que a barra não mostra diretamente e que o Menu reúne. */
export function ferramentasDeMais(): Ferramenta[] {
  const naBarra = new Set<string>(ABAS_DA_BARRA.map((aba) => aba.id));
  return FERRAMENTAS.filter((ferramenta) => !naBarra.has(ferramenta.id));
}

export function ferramentaPorId(id: IdDaFerramenta): Ferramenta {
  const achada = FERRAMENTAS.find((ferramenta) => ferramenta.id === id);
  if (achada === undefined) throw new Error(`Ferramenta desconhecida: ${id}`);
  return achada;
}

/** Qual aba da barra fica acesa quando a ferramenta `id` está aberta. */
export function abaDaFerramenta(id: IdDaFerramenta): IdDaAba {
  return ABAS_DA_BARRA.some((aba) => aba.id === id) ? (id as IdDaAba) : 'mais';
}
