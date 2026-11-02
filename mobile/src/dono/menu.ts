/**
 * O mapa do menu do dono (escopo de 2026-10-31, `docs/V2.md` §"Fase 4, o escopo").
 *
 * Dado puro, sem React: a casca desenha a barra e o hub a partir daqui, e o
 * teste confere o mapa sem montar tela. Acrescentar uma ferramenta é uma linha
 * nova neste arquivo.
 *
 * A barra de baixo tem quatro abas fixas e "Mais", porque seis botões num
 * celular viram alvo pequeno demais. Tudo o que não cabe na barra mora em
 * "Mais", e o hub do Início mostra TODAS as ferramentas, de modo que nada fica
 * escondido de quem não procura em "Mais".
 *
 * Layout de 2026-11-01: os glifos de texto viraram ícones de traço
 * (`telas/Icone.tsx`) e cada ferramenta ganhou a `descricao`, a linha de apoio
 * da lista "Ferramentas" do Início.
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
  /** A linha de apoio na lista "Ferramentas" do Início. */
  descricao: string;
  /** Uma frase: a pergunta que a ferramenta responde. */
  pergunta: string;
  /** O que a tela vai mostrar — aparece enquanto ela não está construída. */
  vaiMostrar: string[];
  /** De onde vêm os números (coleção do Firestore). */
  fonte: string;
};

export const FERRAMENTAS: readonly Ferramenta[] = [
  {
    id: 'inicio',
    rotulo: 'Início',
    icone: 'inicio',
    descricao: 'Como foi o dia',
    pergunta: 'Como foi o dia?',
    vaiMostrar: ['Faturamento, lucro, vendas, ticket médio e cancelamentos', 'Formas de pagamento'],
    fonte: 'metricas',
  },
  {
    id: 'caixa',
    rotulo: 'Caixa',
    icone: 'caixa',
    descricao: 'Confira se o dinheiro bateu',
    pergunta: 'O dinheiro bateu?',
    vaiMostrar: ['Turnos: esperado × contado, quebra e sobra', 'Sangrias, reforços e despesas'],
    fonte: 'turnos, movimentos',
  },
  {
    id: 'vendas',
    rotulo: 'Vendas',
    icone: 'vendas',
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

/** As abas da barra de baixo. "mais" não é ferramenta: é a gaveta do resto (conta e configurações), a engrenagem no fim da barra. */
export type IdDaAba = 'inicio' | 'caixa' | 'vendas' | 'produtos' | 'funcionarios' | 'desempenho' | 'mais';

export const ABAS_DA_BARRA: readonly { id: IdDaAba; rotulo: string; icone: NomeDoIcone }[] = [
  { id: 'inicio', rotulo: 'Início', icone: 'inicio' },
  { id: 'caixa', rotulo: 'Caixa', icone: 'caixa' },
  { id: 'vendas', rotulo: 'Vendas', icone: 'vendas' },
  { id: 'produtos', rotulo: 'Produtos', icone: 'produtos' },
  { id: 'funcionarios', rotulo: 'Equipe', icone: 'pessoas' },
  { id: 'desempenho', rotulo: 'Desempenho', icone: 'desempenho' },
  { id: 'mais', rotulo: 'Ajustes', icone: 'engrenagem' },
];

/** As ferramentas que a barra não mostra e que "Mais" lista. */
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
  if (id === 'horarios') return 'desempenho'; // abre pelo Desempenho
  if (id === 'pessoas') return 'funcionarios';
  return ABAS_DA_BARRA.some((aba) => aba.id === id) ? (id as IdDaAba) : 'mais';
}
