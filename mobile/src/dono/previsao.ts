/**
 * A previsão de vendas do Desempenho (2026-11-01, versão 1).
 *
 * **O que ela é, e o que não é.** Uma estimativa honesta a partir do próprio
 * histórico da loja: o que cada dia da semana costuma vender (as semanas mais
 * recentes pesam mais) e quanto os feriados costumam mexer. Não vê clima nem
 * eventos — isso fica para uma segunda etapa — e por isso sempre vem com uma
 * faixa (mínimo e máximo prováveis) em vez de um número exato.
 *
 * Estimativa não é contabilidade: aqui se usa número comum (centavos inteiros no
 * resultado), e nada daqui volta para os relatórios de dinheiro.
 */

import type { MetricasDoDia } from './metricas';
import { centavos, diaEmTexto } from './periodos';

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Quantas semanas de histórico olhar (8 semanas = 56 dias). */
export const SEMANAS_DE_HISTORICO = 8;
/** Quanto um feriado mexe nas vendas quando a loja ainda não tem feriado no histórico. */
export const FATOR_PADRAO_DE_FERIADO = 1.2;

// ---------------------------------------------------------------------------
// Feriados nacionais
// ---------------------------------------------------------------------------

function pascoa(ano: number): Date {
  // Algoritmo gregoriano anônimo (Meeus/Jones/Butcher).
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

const somar = (d: Date, dias: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);

/** `AAAA-MM-DD` → nome do feriado nacional daquele ano. */
export function feriadosDoAno(ano: number): Record<string, string> {
  const fixos: [number, number, string][] = [
    [1, 1, 'Ano Novo'],
    [4, 21, 'Tiradentes'],
    [5, 1, 'Dia do Trabalho'],
    [9, 7, 'Independência'],
    [10, 12, 'Nossa Senhora Aparecida'],
    [11, 2, 'Finados'],
    [11, 15, 'Proclamação da República'],
    [11, 20, 'Consciência Negra'],
    [12, 25, 'Natal'],
  ];
  const p = pascoa(ano);
  const moveis: [Date, string][] = [
    [somar(p, -47), 'Carnaval'],
    [somar(p, -2), 'Sexta-feira Santa'],
    [p, 'Páscoa'],
    [somar(p, 60), 'Corpus Christi'],
  ];
  const saida: Record<string, string> = {};
  for (const [m, d, nome] of fixos) saida[`${ano}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`] = nome;
  for (const [data, nome] of moveis) saida[diaEmTexto(data)] = nome;
  return saida;
}

export function feriadoDoDia(dia: string): string | null {
  return feriadosDoAno(Number(dia.slice(0, 4)))[dia] ?? null;
}

// ---------------------------------------------------------------------------
// O modelo
// ---------------------------------------------------------------------------

export type PrevisaoDoDia = {
  dia: string;
  diaDaSemana: string;
  feriado: string | null;
  /** A loja costuma fechar neste dia da semana. */
  fechado: boolean;
  /** Centavos; `null` quando fechado ou sem histórico. */
  previsto: number | null;
  minimo: number | null;
  maximo: number | null;
};

type Amostra = { dia: string; centavos: number; feriado: boolean };

const dataDe = (dia: string) => new Date(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)));
const semanaDe = (dia: string) => dataDe(dia).getDay();

function media(valores: number[], pesos?: number[]): number {
  if (valores.length === 0) return 0;
  const p = pesos ?? valores.map(() => 1);
  const soma = p.reduce((s, x) => s + x, 0);
  return valores.reduce((s, v, i) => s + v * p[i], 0) / soma;
}

function desvio(valores: number[]): number {
  if (valores.length < 2) return 0;
  const m = media(valores);
  return Math.sqrt(valores.reduce((s, v) => s + (v - m) ** 2, 0) / (valores.length - 1));
}

/** A matéria-prima: dias PASSADOS (hoje fica de fora, está pela metade) em que a loja vendeu. */
export function amostrasDoHistorico(docs: Record<string, MetricasDoDia | null>, hoje: Date): Amostra[] {
  const limite = diaEmTexto(hoje);
  return Object.entries(docs)
    .filter(([dia, doc]) => dia < limite && doc !== null && doc.vendasFechadas > 0)
    .map(([dia, doc]) => ({ dia, centavos: centavos(doc!.faturamento), feriado: feriadoDoDia(dia) !== null }))
    .sort((a, b) => a.dia.localeCompare(b.dia));
}

export type Modelo = {
  /** Média ponderada (recentes pesam mais) de cada dia da semana, sem feriados. */
  base: Record<number, { media: number; desvio: number; amostras: number } | undefined>;
  /** Dia da semana → a loja costuma abrir? */
  abre: Record<number, boolean>;
  fatorDeFeriado: number;
  feriadosVistos: number;
  diasDeHistorico: number;
};

export function aprender(docs: Record<string, MetricasDoDia | null>, hoje: Date): Modelo {
  const amostras = amostrasDoHistorico(docs, hoje);
  const base: Modelo['base'] = {};
  const abre: Modelo['abre'] = {};

  // Quantas vezes cada dia da semana caiu na janela (para saber se a loja costuma abrir).
  const janelaDias = SEMANAS_DE_HISTORICO * 7;
  const ocorrencias: Record<number, number> = {};
  for (let i = 1; i <= janelaDias; i++) {
    const d = somar(hoje, -i);
    ocorrencias[d.getDay()] = (ocorrencias[d.getDay()] ?? 0) + 1;
  }
  const corte = diaEmTexto(somar(hoje, -janelaDias));
  const naJanela = amostras.filter((a) => a.dia >= corte);

  for (let w = 0; w < 7; w++) {
    const normais = naJanela.filter((a) => semanaDe(a.dia) === w && !a.feriado);
    const abertos = naJanela.filter((a) => semanaDe(a.dia) === w).length;
    abre[w] = (ocorrencias[w] ?? 0) > 0 && abertos / (ocorrencias[w] ?? 1) >= 0.5;
    if (normais.length > 0) {
      const valores = normais.map((a) => a.centavos);
      base[w] = { media: media(valores, valores.map((_, i) => i + 1)), desvio: desvio(valores), amostras: valores.length };
    }
  }

  // Quanto o feriado mexe: vendas do feriado ÷ o que aquele dia da semana costuma vender.
  const razoes = amostras
    .filter((a) => a.feriado && base[semanaDe(a.dia)])
    .map((a) => a.centavos / (base[semanaDe(a.dia)]!.media || 1));
  const fatorDeFeriado = razoes.length > 0 ? Math.min(2, Math.max(0.7, media(razoes))) : FATOR_PADRAO_DE_FERIADO;

  return { base, abre, fatorDeFeriado, feriadosVistos: razoes.length, diasDeHistorico: amostras.length };
}

export function preverDia(modelo: Modelo, dia: string): PrevisaoDoDia {
  const w = semanaDe(dia);
  const feriado = feriadoDoDia(dia);
  const b = modelo.base[w];
  const vazio = { dia, diaDaSemana: SEMANA[w], feriado, fechado: !modelo.abre[w] && feriado === null, previsto: null, minimo: null, maximo: null };
  if (vazio.fechado || !b) return vazio;
  const fator = feriado !== null ? modelo.fatorDeFeriado : 1;
  const previsto = Math.round(b.media * fator);
  const folga = Math.round(b.desvio * fator);
  return { ...vazio, previsto, minimo: Math.max(0, previsto - folga), maximo: previsto + folga };
}

export function preverProximosDias(modelo: Modelo, hoje: Date, quantos: number): PrevisaoDoDia[] {
  return Array.from({ length: quantos }, (_, i) => preverDia(modelo, diaEmTexto(somar(hoje, i + 1))));
}

export type PrevisaoDoMes = {
  mes: string;
  /** Já vendido no mês (centavos). */
  realizado: number;
  previsto: number;
  minimo: number;
  maximo: number;
  diasRestantes: number;
};

/** Realizado até ontem + hoje (o maior entre o vendido e o previsto) + os dias que faltam. */
export function preverMes(modelo: Modelo, docs: Record<string, MetricasDoDia | null>, hoje: Date): PrevisaoDoMes {
  const mes = diaEmTexto(hoje).slice(0, 7);
  const hojeTexto = diaEmTexto(hoje);
  let realizado = 0;
  for (const [dia, doc] of Object.entries(docs)) {
    if (dia.startsWith(mes) && doc !== null && dia <= hojeTexto) realizado += centavos(doc.faturamento);
  }
  const ultimo = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
  let previsto = 0;
  let minimo = 0;
  let maximo = 0;
  let restantes = 0;
  const deHoje = preverDia(modelo, hojeTexto);
  const vendidoHoje = centavos(docs[hojeTexto]?.faturamento);
  if (deHoje.previsto !== null && deHoje.previsto > vendidoHoje) {
    previsto += deHoje.previsto - vendidoHoje;
    minimo += Math.max(0, (deHoje.minimo ?? 0) - vendidoHoje);
    maximo += (deHoje.maximo ?? 0) - vendidoHoje;
  }
  for (let d = hoje.getDate() + 1; d <= ultimo; d++) {
    const p = preverDia(modelo, `${mes}-${String(d).padStart(2, '0')}`);
    restantes += 1;
    if (p.previsto !== null) {
      previsto += p.previsto;
      minimo += p.minimo ?? 0;
      maximo += p.maximo ?? 0;
    }
  }
  return { mes, realizado, previsto: realizado + previsto, minimo: realizado + minimo, maximo: realizado + maximo, diasRestantes: restantes };
}

/** Os dias da semana do melhor para o pior, pela média de cada um. */
export function rankingDaSemana(modelo: Modelo): { dia: string; media: number; amostras: number }[] {
  return Object.entries(modelo.base)
    .filter(([, b]) => b !== undefined)
    .map(([w, b]) => ({ dia: SEMANA[Number(w)], media: Math.round(b!.media), amostras: b!.amostras }))
    .sort((a, b) => b.media - a.media);
}
