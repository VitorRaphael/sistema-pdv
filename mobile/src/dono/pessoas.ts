/**
 * A leitura das pessoas — aba Pessoas do app do dono.
 *
 * Quem lidera, quem tem o melhor ticket e quem concentra cancelamentos é decidido
 * pelo PDV (`nuvem/pessoas.py`); aqui só se escolhem palavras. O tom importa
 * porque são números de gente: cancelamento é fato e pede conferência, nunca
 * acusação, e ticket de quem vendeu pouco não é comparado.
 */

import { capitalizar } from './horarios';
import {
  AtendenteDoPeriodo,
  SeloDoAtendente,
  formatarReais,
} from './metricas';
import { mostrarPorcentagem } from './produtos';

/** O PDV escreve `(sem nome)` quando a venda não tem a pessoa registrada. */
export function nomeDaPessoa(nome: string, papel: 'atendente' | 'operador' | 'funcionário'): string {
  return nome === '(sem nome)' ? `Sem ${papel} registrado` : nome;
}

export const NOME_DO_SELO: Record<SeloDoAtendente, string> = {
  DESTAQUE_VENDAS: 'Mais vendeu',
  MELHOR_TICKET: 'Melhor ticket',
  CANCELAMENTOS: 'Conferir cancelamentos',
};

export function leituraDosAtendentes(atendentes: AtendenteDoPeriodo[]): string[] {
  const frases: string[] = [];
  const com = (selo: SeloDoAtendente) => atendentes.find((a) => a.selos.includes(selo));

  const destaque = com('DESTAQUE_VENDAS');
  if (destaque) {
    frases.push(
      `${nomeDaPessoa(destaque.nome, 'atendente')} foi quem mais vendeu: ${formatarReais(destaque.faturamento)}` +
        (destaque.participacaoPct ? ` (${mostrarPorcentagem(destaque.participacaoPct)} do total).` : '.'),
    );
  }
  const ticket = com('MELHOR_TICKET');
  if (ticket) {
    frases.push(
      `${nomeDaPessoa(ticket.nome, 'atendente')} tem o maior ticket médio: ${formatarReais(ticket.ticketMedio)} por venda.`,
    );
  }
  const cancela = com('CANCELAMENTOS');
  if (cancela) {
    frases.push(
      `${nomeDaPessoa(cancela.nome, 'atendente')} concentra ${cancela.canceladas} dos cancelamentos do período. ` +
        'Vale conferir os motivos em Vendas: cancelar nem sempre é um problema.',
    );
  }
  if (atendentes.some((a) => a.poucasVendas && a.vendas > 0)) {
    frases.push('Quem vendeu menos de 3 vezes não entra na comparação de ticket médio.');
  }
  return frases;
}

export function resumoDoAtendente(a: AtendenteDoPeriodo): string {
  const partes = [`${a.vendas} ${a.vendas === 1 ? 'venda' : 'vendas'}`];
  if (a.ticketMedio !== null) partes.push(`ticket ${formatarReais(a.ticketMedio)}`);
  if (a.canceladas > 0) {
    const taxa = a.taxaCancelamentoPct ? ` (${mostrarPorcentagem(a.taxaCancelamentoPct)})` : '';
    partes.push(`${a.canceladas} ${a.canceladas === 1 ? 'cancelada' : 'canceladas'}${taxa}`);
  }
  return capitalizar(partes.join(' · '));
}
