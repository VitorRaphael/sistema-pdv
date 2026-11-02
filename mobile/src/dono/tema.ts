/**
 * O tema ESCURO do app do dono (layout de 2026-11-02, migrado do claro de 2026-11-01, as imagens em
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
  fundo: '#0F111A',
  superficie: '#1C1F2E',
  superficie2: '#252940',
  borda: '#2A2E42',

  texto: '#FFFFFF',
  textoFraco: '#9AA0B4',
  textoFraquissimo: '#6B7189',

  /** O amarelo da marca: preenchimento (aba acesa, barras, avatar). */
  acento: '#FACC15',
  acentoTexto: '#000000',
  destaque: '#FACC15',
  acentoSuave: '#3A3520',
  textoSobreSuave: '#FACC15',

  sucesso: '#34D399',
  perigo: '#F87171',
  /** Âmbar legível em fundo branco: a mesma regra de "deu, mas olha isso". */
  aviso: '#FACC15',

  mesaOcupadaFundo: '#3A1F26',
  mesaOcupadaBorda: '#DC2626',
  mesaOcupadaTag: '#EF4444',
  mesaFundo: '#1C1F2E',
} satisfies Paleta;

export const cores = {
  ...base,
  /** Fundo dos cartões de cancelamento (vinho translúcido das imagens). */
  perigoSuave: '#3A1F26',
  /** Fundo da pílula de margem. */
  sucessoSuave: '#16382F',
  /** A linha do gráfico e as barras dos horários. */
  azul: '#38BDF8',
  azulSuave: '#2B6A8F',
  azulFundo: '#17283A',
  /** Trilho das barras de progresso. */
  trilho: '#2A2E42',
} as const;
