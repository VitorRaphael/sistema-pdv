/**
 * A leitura dos agregados do dia — V2 Fase 4.
 *
 * O PDV calcula (`src/gestor_comercial/nuvem/metricas.py`) e o app só exibe:
 * todo dinheiro aqui é `string`, do jeito que veio, e NADA neste módulo soma,
 * subtrai ou converte valor para número. Por isso não existe "total da semana"
 * no app — a soma de vários dias teria que ser feita aqui, e a regra proíbe.
 * Quando o dono precisar de semana e mês, o PDV publica esses documentos.
 */

import { Firestore, doc, getDoc } from 'firebase/firestore';

export type MetricasDoDia = {
  /** O dia (`AAAA-MM-DD`) ou, em semana e mês, o primeiro dia do período. */
  dia: string;
  /** Último dia do período; igual a `dia` no documento de um dia. */
  fim: string;
  geradoEm: string | null;
  vendasFechadas: number;
  vendasCanceladas: number;
  faturamento: string;
  ticketMedio: string | null;
  lucroItens: string;
  itensComCusto: number;
  itensSemCusto: number;
  /** forma → valor (texto). Ordem do PDV. */
  pagamentos: Record<string, string>;
};

/** `Date` → `AAAA-MM-DD` na hora do aparelho (a loja e o dono usam o mesmo relógio). */
export function diaEmTexto(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

/** Os `quantos` últimos dias terminando em `hoje`, do mais novo para o mais velho. */
export function ultimosDias(hoje: Date, quantos: number): string[] {
  const dias: string[] = [];
  for (let i = 0; i < quantos; i += 1) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i);
    dias.push(diaEmTexto(d));
  }
  return dias;
}

function texto(valor: unknown): string | null {
  return typeof valor === 'string' ? valor : null;
}

function inteiro(valor: unknown): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
}

/** Lê o documento defensivamente: o que faltar vira ausência, nunca `NaN` na tela. */
export function lerMetricasDoDia(dados: unknown): MetricasDoDia | null {
  const t = (dados ?? {}) as Record<string, unknown>;
  const dia = texto(t.dia) ?? texto(t.inicio);
  const faturamento = texto(t.faturamento);
  if (dia === null || faturamento === null) return null;
  const pagamentos: Record<string, string> = {};
  const bruto = t.pagamentos;
  if (typeof bruto === 'object' && bruto !== null) {
    for (const [forma, valor] of Object.entries(bruto)) {
      if (typeof valor === 'string') pagamentos[forma] = valor;
    }
  }
  return {
    dia,
    fim: texto(t.fim) ?? dia,
    geradoEm: texto(t.gerado_em),
    vendasFechadas: inteiro(t.vendas_fechadas),
    vendasCanceladas: inteiro(t.vendas_canceladas),
    faturamento,
    ticketMedio: texto(t.ticket_medio),
    lucroItens: texto(t.lucro_itens) ?? '0.00',
    itensComCusto: inteiro(t.itens_com_custo),
    itensSemCusto: inteiro(t.itens_sem_custo),
    pagamentos,
  };
}

/**
 * Semana ISO (segunda a domingo) e mês: os mesmos ids que o PDV grava
 * (`nuvem/metricas.py::id_da_semana`, `id_do_mes`). É conta de CALENDÁRIO, não
 * de dinheiro — o app continua sem somar nada.
 */
export function idDaSemana(data: Date): string {
  const alvo = new Date(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()));
  const diaDaSemana = (alvo.getUTCDay() + 6) % 7; // segunda = 0
  alvo.setUTCDate(alvo.getUTCDate() - diaDaSemana + 3); // a quinta da semana decide o ano
  const primeiraQuinta = new Date(Date.UTC(alvo.getUTCFullYear(), 0, 4));
  const semana =
    1 + Math.round(((alvo.getTime() - primeiraQuinta.getTime()) / 86400000 - 3 + ((primeiraQuinta.getUTCDay() + 6) % 7)) / 7);
  return `semana-${alvo.getUTCFullYear()}-W${String(semana).padStart(2, '0')}`;
}

export function idDoMes(data: Date): string {
  return `mes-${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

/** Um documento qualquer da coleção `metricas`; ausente é `null`, nunca zero. */
export async function metricasPorId(
  banco: Firestore,
  restauranteId: string,
  id: string,
): Promise<MetricasDoDia | null> {
  const instantaneo = await getDoc(doc(banco, 'restaurantes', restauranteId, 'metricas', id));
  return instantaneo.exists() ? lerMetricasDoDia(instantaneo.data()) : null;
}

/**
 * Um documento por dia. Dia sem documento é `null` (loja fechada ou ainda não
 * espelhado) — diferente de "R$ 0,00", que seria um fato.
 */
export async function metricasDosDias(
  banco: Firestore,
  restauranteId: string,
  dias: string[],
): Promise<Record<string, MetricasDoDia | null>> {
  const lidos = await Promise.all(
    dias.map(async (dia) => {
      const instantaneo = await getDoc(doc(banco, 'restaurantes', restauranteId, 'metricas', `dia-${dia}`));
      return [dia, instantaneo.exists() ? lerMetricasDoDia(instantaneo.data()) : null] as const;
    }),
  );
  return Object.fromEntries(lidos);
}

/** `"2026-10-30T23:00:00"` → `"23:00"`. Sem relógio do aparelho: é a hora da loja. */
export function horaDoInstante(instante: string | null): string | null {
  if (instante === null) return null;
  const achada = /T(\d{2}:\d{2})/.exec(instante);
  return achada ? achada[1] : null;
}

const NOMES_DAS_FORMAS: Record<string, string> = {
  DINHEIRO: 'Dinheiro',
  PIX: 'Pix',
  CREDITO: 'Crédito',
  DEBITO: 'Débito',
  CONSUMO_INTERNO: 'Consumo interno',
};

export function nomeDaForma(forma: string): string {
  return NOMES_DAS_FORMAS[forma] ?? forma;
}

/** `"1234.50"` → `"R$ 1.234,50"` só por manipulação de texto: nenhum número é criado. */
export function formatarReais(valor: string | null): string {
  if (valor === null) return '—';
  const [inteira, centavos = '00'] = valor.split('.');
  const negativo = inteira.startsWith('-');
  const digitos = negativo ? inteira.slice(1) : inteira;
  const comMilhar = digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}R$ ${comMilhar},${centavos.padEnd(2, '0').slice(0, 2)}`;
}
