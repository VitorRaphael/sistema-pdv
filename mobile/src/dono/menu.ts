/**
 * O mapa do menu do dono (escopo de 2026-10-31, `docs/V2.md` §"Fase 4, o escopo").
 *
 * Dado puro, sem React: a casca desenha a barra e o hub a partir daqui, e o
 * teste confere o mapa sem montar tela. Acrescentar uma ferramenta é uma linha
 * nova neste arquivo.
 *
 * A barra de baixo tem quatro abas fixas e "Mais", porque sete botões num
 * celular viram alvo pequeno demais. Tudo o que não cabe na barra mora em
 * "Mais", e o hub do Início mostra TODAS as ferramentas, de modo que nada fica
 * escondido de quem não procura em "Mais".
 */

export type IdDaFerramenta =
  | 'inicio'
  | 'caixa'
  | 'vendas'
  | 'produtos'
  | 'pessoas'
  | 'horarios'
  | 'aovivo';

export type Ferramenta = {
  id: IdDaFerramenta;
  rotulo: string;
  glifo: string;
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
    glifo: '⌂',
    pergunta: 'Como foi o dia?',
    vaiMostrar: ['Faturamento, lucro, vendas, ticket médio e cancelamentos', 'Formas de pagamento'],
    fonte: 'metricas',
  },
  {
    id: 'caixa',
    rotulo: 'Caixa',
    glifo: '$',
    pergunta: 'O dinheiro bateu?',
    vaiMostrar: ['Turnos: esperado × contado, quebra e sobra', 'Sangrias, reforços e despesas'],
    fonte: 'turnos, movimentos',
  },
  {
    id: 'vendas',
    rotulo: 'Vendas',
    glifo: '≡',
    pergunta: 'O que foi vendido?',
    vaiMostrar: ['Lista de vendas', 'Itens, pagamentos e cancelamentos com motivo'],
    fonte: 'vendas',
  },
  {
    id: 'produtos',
    rotulo: 'Produtos',
    glifo: '★',
    pergunta: 'O que vende e o que dá lucro?',
    vaiMostrar: ['Ranking por quantidade, faturamento e lucro', 'Margem e produtos sem custo'],
    fonte: 'metricas',
  },
  {
    id: 'pessoas',
    rotulo: 'Pessoas',
    glifo: '☺',
    pergunta: 'Quem vendeu quanto?',
    vaiMostrar: ['Vendas e ticket por atendente e operador', 'Consumo de funcionário'],
    fonte: 'metricas',
  },
  {
    id: 'horarios',
    rotulo: 'Horários',
    glifo: '◔',
    pergunta: 'Quando a loja enche?',
    vaiMostrar: ['Pico por hora', 'Pico por dia da semana'],
    fonte: 'metricas',
  },
  {
    id: 'aovivo',
    rotulo: 'Ao vivo',
    glifo: '●',
    pergunta: 'O que está acontecendo agora?',
    vaiMostrar: ['Comandas abertas', 'Mesas ocupadas'],
    fonte: 'a desenhar (o PDV ainda não espelha comandas abertas)',
  },
] as const;

/** As abas da barra de baixo. "mais" não é ferramenta: é a gaveta do resto. */
export type IdDaAba = 'inicio' | 'caixa' | 'vendas' | 'produtos' | 'mais';

export const ABAS_DA_BARRA: readonly { id: IdDaAba; rotulo: string; glifo: string }[] = [
  { id: 'inicio', rotulo: 'Início', glifo: '⌂' },
  { id: 'caixa', rotulo: 'Caixa', glifo: '$' },
  { id: 'vendas', rotulo: 'Vendas', glifo: '≡' },
  { id: 'produtos', rotulo: 'Produtos', glifo: '★' },
  { id: 'mais', rotulo: 'Mais', glifo: '⋯' },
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
  return ABAS_DA_BARRA.some((aba) => aba.id === id) ? (id as IdDaAba) : 'mais';
}
