/**
 * O tema CLARO editorial do app do dono (redesign 2026-11-22):
 * fundo creme quente, cartões brancos elevados com sombra sutil, barra de progresso
 * laranja da marca, seletor segmentado lavanda e selos semânticos suaves.
 *
 * Só o dono. O atendente continua no escuro de `cores.ts` (o celular do garçom
 * fica aceso o turno inteiro, à noite, no food truck) e o totem segue `totem/tema.ts`.
 *
 * Mantém TODAS as chaves de `cores.ts` para que `ui.tsx` e qualquer tela herdada
 * respondam ao `ProvedorDeTema` sem conhecer quem as chamou.
 */

import type { cores as coresEscuras } from '../cores';

type Paleta = { [K in keyof typeof coresEscuras]: string };

const base = {
  /** Creme quente da referência do app do dono. */
  fundo: '#FAF6EE',
  /** Cartões principais, barra inferior e teclas: branco limpo elevado. */
  superficie: '#FFFFFF',
  /** Superfície secundária em pedra quente (chips de mês, blocos internos, campos). */
  superficie2: '#EFECE4',
  /** Linha divisória e contorno sutil em tom areia. */
  borda: '#E7E2D7',

  texto: '#151821',
  textoFraco: '#5C6270',
  textoFraquissimo: '#8B91A0',

  /** Laranja vibrante da marca: barra de progresso, botões primários e destaques ativos. */
  acento: '#EA7E1E',
  acentoTexto: '#FFFFFF',
  /** Laranja queimado de alto contraste para links e textos de destaque sobre fundo claro. */
  destaque: '#C25E0A',
  acentoSuave: '#FDF1E3',
  textoSobreSuave: '#B45309',

  sucesso: '#15803D',
  perigo: '#B91C1C',
  /** Âmbar escuro legível em fundo creme/branco para alertas e avisos. */
  aviso: '#9A6700',

  mesaOcupadaFundo: '#FDE8E8',
  mesaOcupadaBorda: '#DC2626',
  mesaOcupadaTag: '#B91C1C',
  mesaFundo: '#FFFFFF',
} satisfies Paleta;

export const cores = {
  ...base,
  /** Fundo dos selos e cartões de cancelamento/queda. */
  perigoSuave: '#FDE8E8',
  perigoBorda: '#F5C2C2',
  /** Fundo das pílulas de alta e margem. */
  sucessoSuave: '#DCF4E4',
  /** Cartão de "Contexto e Insights" e avisos em destaque. */
  avisoSuave: '#FEF9E7',
  avisoBorda: '#EAD08A',
  /** Seletor segmentado (Hoje / Ontem / Semana / Mês) com pílula lavanda. */
  lavanda: '#BEB5DC',
  lavandaFundo: '#EAE7EF',
  lavandaTexto: '#151821',
  /** Identidade Scooby Lanches (emblema, título dourado e aba ativa). */
  roxoMarca: '#7B3FA0',
  roxoSuave: '#F2E9F9',
  douradoMarca: '#F5C518',
  douradoBorda: '#9A6B12',
  douradoAba: '#B88726',
  /** Linha do gráfico dos 7 dias e barras dos horários. */
  azul: '#4F6BED',
  azulSuave: '#B6C3F2',
  azulFundo: '#EEF2FF',
  /** Trilho das barras de progresso. */
  trilho: '#E6E1D7',
  /** Cor base para sombras suaves de cartões brancos. */
  sombra: '#151821',
} as const;
