/**
 * Paleta clara, moderna e minimalista do Totem (inspirada na identidade Scooby Lanches):
 * branco limpo, roxo vibrante da marca, amarelo/laranja alegre, azul moderno e preto nítido.
 */

export const temaTotem = {
  fundo: '#F7F8FA',
  superficie: '#FFFFFF',
  superficieSuave: '#F1F5F9',
  borda: '#E2E8F0',

  texto: '#111827',
  textoSecundario: '#4B5563',
  textoFraco: '#6B7280',

  roxo: '#7C3AED',
  roxoEscuro: '#5B21B6',
  roxoSuave: '#F3E8FF',

  amarelo: '#FACC15',
  laranja: '#F97316',
  laranjaSuave: '#FFF7ED',

  azul: '#2563EB',
  azulSuave: '#EFF6FF',

  verde: '#16A34A',
  verdeSuave: '#DCFCE7',

  perigo: '#DC2626',
  perigoSuave: '#FEF2F2',

  ambarFundo: '#FEF3C7',
  ambarBorda: '#F59E0B',
  ambarTexto: '#92400E',
} as const;

export type TipoConsumoTotem = 'LOCAL' | 'VIAGEM';
