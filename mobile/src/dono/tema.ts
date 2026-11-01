/**
 * O tema CLARO do app do dono (layout de 2026-11-01, as imagens em
 * `fotos app dono mobile/`).
 *
 * Só o dono. O atendente continua no escuro de `cores.ts`, e pelo motivo
 * escrito lá: o celular do garçom fica aceso o turno inteiro, à noite, num food
 * truck. O dono consulta números de dia, em qualquer lugar, e o desenho que o
 * Vitor escolheu é o das referências de painel (fundo cinza-claro, cartões
 * brancos, o amarelo da marca nos destaques).
 *
 * Tem as MESMAS chaves de `cores.ts` (é isso que deixa as peças de `ui.tsx` e
 * as telas antigas mudarem de tema trocando só o import) e algumas a mais, que
 * só o lado do dono usa.
 */

import type { cores as coresEscuras } from '../cores';

type Paleta = { [K in keyof typeof coresEscuras]: string };

const base = {
  fundo: '#F4F5F7',
  superficie: '#FFFFFF',
  superficie2: '#F1F2F4',
  borda: '#E5E7EB',

  texto: '#111827',
  textoFraco: '#6B7280',
  textoFraquissimo: '#9CA3AF',

  /** O amarelo da marca: preenchimento (aba acesa, barras, avatar). */
  acento: '#FACC15',
  acentoTexto: '#111827',
  destaque: '#A16207',
  acentoSuave: '#FEF3C7',
  textoSobreSuave: '#A16207',

  sucesso: '#16A34A',
  perigo: '#DC2626',
  /** Âmbar legível em fundo branco: a mesma regra de "deu, mas olha isso". */
  aviso: '#B45309',

  mesaOcupadaFundo: '#FEF2F2',
  mesaOcupadaBorda: '#FECACA',
  mesaOcupadaTag: '#DC2626',
  mesaFundo: '#FFFFFF',
} satisfies Paleta;

export const cores = {
  ...base,
  /** Fundo dos cartões de cancelamento (rosa claro das imagens). */
  perigoSuave: '#FDECEC',
  /** Fundo da pílula de margem. */
  sucessoSuave: '#DCFCE7',
  /** A linha do gráfico e as barras dos horários. */
  azul: '#2F80ED',
  azulSuave: '#93B8F0',
  azulFundo: '#EAF2FE',
  /** Trilho das barras de progresso. */
  trilho: '#EEF0F3',
} as const;
