/**
 * O consultor: transforma os números que o PDV já entregou em uma leitura em
 * português. É o "consultor" do app do dono (visualizar E interpretar).
 *
 * **Nenhuma conta de dinheiro mora aqui.** Quem decide se o caixa bateu é o PDV
 * (`situacao`, `faltas`, `sobras`, em `Decimal`); este módulo só escolhe as
 * palavras e junta os textos. Só compara com o texto `"0.00"` e conta ocorrências.
 *
 * Duas regras de tom, presas em teste: nunca sugerir que a loja parou de
 * vender, e nunca afirmar que o caixa "bateu" sem turno conferido.
 */

import { MetricasDoDia, formatarReais } from './metricas';

/** `"0.00"`, `"-0.00"`, `"0"` → zero. Comparação de texto, não aritmética. */
export function ehZero(valor: string | null | undefined): boolean {
  return valor === null || valor === undefined || /^-?0+(\.0+)?$/.test(valor.trim());
}

export type Leitura = {
  /** `ok` verde, `atencao` âmbar, `neutro` cinza. */
  tom: 'ok' | 'atencao' | 'neutro';
  titulo: string;
  detalhes: string[];
};

function plural(n: number, singular: string, pluralTexto: string): string {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

export function leituraDoCaixa(m: MetricasDoDia): Leitura {
  const { turnos, conferidos, comDiferenca, faltas, sobras } = m.caixa;
  const detalhes: string[] = [];

  const saidas: string[] = [];
  if (!ehZero(m.movimentos.DESPESA)) saidas.push(`${formatarReais(m.movimentos.DESPESA)} em despesas`);
  if (!ehZero(m.movimentos.SANGRIA)) saidas.push(`${formatarReais(m.movimentos.SANGRIA)} em sangrias`);
  if (saidas.length > 0) detalhes.push(`Saíram ${saidas.join(' e ')} da gaveta.`);
  if (!ehZero(m.movimentos.REFORCO)) {
    detalhes.push(`Entraram ${formatarReais(m.movimentos.REFORCO)} de reforço.`);
  }

  if (turnos === 0) {
    return {
      tom: 'neutro',
      titulo: 'Nenhum turno fechado neste período',
      detalhes: [
        'O caixa só aparece aqui depois do fechamento do turno. Se a loja está aberta agora, é o esperado.',
        ...detalhes,
      ],
    };
  }

  if (conferidos < turnos) {
    detalhes.push(
      `${plural(turnos - conferidos, 'turno fechou', 'turnos fecharam')} sem conferência de valores.`,
    );
  }

  if (conferidos === 0) {
    return { tom: 'neutro', titulo: 'Turnos fechados, mas sem conferência', detalhes };
  }

  if (comDiferenca === 0) {
    return {
      tom: 'ok',
      titulo:
        conferidos === 1
          ? 'O caixa bateu no turno conferido'
          : `O caixa bateu em todos os ${conferidos} turnos conferidos`,
      detalhes,
    };
  }

  const partes: string[] = [];
  if (!ehZero(faltas)) partes.push(`faltaram ${formatarReais(faltas)}`);
  if (!ehZero(sobras)) partes.push(`sobraram ${formatarReais(sobras)}`);
  return {
    tom: 'atencao',
    titulo: `${partes.join(' e ')} no caixa`.replace(/^./, (c) => c.toUpperCase()),
    detalhes: [`A diferença apareceu em ${plural(comDiferenca, 'turno', 'turnos')}.`, ...detalhes],
  };
}

export function palavraDaSituacao(situacao: string): string {
  switch (situacao) {
    case 'EXATO':
      return 'Bateu';
    case 'FALTA':
      return 'Faltou';
    case 'SOBRA':
      return 'Sobrou';
    default:
      return 'Não conferido';
  }
}
