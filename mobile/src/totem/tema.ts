/**
 * Paleta clara, acolhedora e harmônica do Totem (identidade Scooby Lanches):
 * fundo bege quente (#FAF6EE) com cartões brancos puros (#FFFFFF),
 * Laranja Scooby como destaque principal e Roxo Scooby como destaque secundário.
 */

export const temaTotem = {
  /** Fundo principal bege quente (alinhado ao Dono, Atendente e PDV). */
  fundo: '#FAF6EE',
  /** Cartões, caixas e teclas em branco puro. */
  superficie: '#FFFFFF',
  /** Bandejas, controles secundários e áreas de apoio em pedra quente. */
  superficieSuave: '#EFECE4',
  /** Superfície secundária mais leve para campos e blocos internos. */
  superficiePedra: '#F3EFE6',
  /** Bordas suaves dos cartões e divisórias. */
  borda: '#E4DDD0',
  /** Bordas nítidas para teclas do teclado virtual. */
  bordaTecla: '#DDD6C8',

  /** Tipografia em preto carvão e cinzas legíveis. */
  texto: '#151821',
  textoSecundario: '#4B5563',
  textoFraco: '#6B7280',

  /** Cor PRINCIPAL de destaque — Laranja Scooby. */
  laranja: '#EA7E1E',
  laranjaEscuro: '#D46B10',
  laranjaTexto: '#B45309',
  laranjaSuave: '#FDF1E3',
  laranjaBorda: '#F5C79B',

  /** Cor SECUNDÁRIA de destaque — Roxo Scooby. */
  roxo: '#7B3FA0',
  roxoEscuro: '#6B21A8',
  roxoSuave: '#F2E9F9',
  roxoBorda: '#D5B8EE',

  amarelo: '#FACC15',

  azul: '#2563EB',
  azulSuave: '#EFF6FF',

  /** Verde semântico: confirmação e sucesso. */
  verde: '#16A34A',
  verdeSuave: '#DCFCE7',

  /** Vermelho semântico: remoção e erro. */
  perigo: '#DC2626',
  perigoSuave: '#FEF2F2',

  /** Âmbar semântico: aviso de falha de impressão (nunca vermelho). */
  ambarFundo: '#FEF3C7',
  ambarBorda: '#F59E0B',
  ambarTexto: '#92400E',
} as const;

export type TipoConsumoTotem = 'LOCAL' | 'VIAGEM';
