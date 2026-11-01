/**
 * A paleta "Concreto", a mesma do PDV (`ui/theme/tokens.py::TEMA_ESCURO`).
 *
 * Copiada e não importada — são dois runtimes, e não há como o app ler o
 * dicionário do Python. O que mantém as duas honestas é serem poucas cores e
 * cada uma estar anotada com o nome do token de lá.
 *
 * Só o tema escuro: o celular do garçom fica ligado o turno inteiro na mão,
 * muitas vezes num food truck à noite. Tema claro seria uma lanterna.
 */
export const cores = {
  /** `bg_marca` — o fundo de tudo. */
  fundo: '#0F0F0E',
  /** `superficie` — cartões. */
  superficie: '#161615',
  /** `superficie_2` — cartão dentro de cartão, campo de texto. */
  superficie2: '#1C1C1A',
  /** `borda` — no Qt é rgba branco 8%; aqui já resolvido sobre o fundo. */
  borda: '#2A2A28',

  /** `texto` */
  texto: '#FFFFFF',
  /** `texto_fraco` */
  textoFraco: '#A1A1AA',
  /** `texto_fraquissimo` */
  textoFraquissimo: '#71717A',

  /** `acento` — o âmbar da marca. */
  acento: '#E5A93C',
  /** `acento_texto` — o que se escreve EM CIMA do âmbar. */
  acentoTexto: '#0C0E12',
  /** O acento quando é TEXTO sobre o fundo. No escuro é o próprio âmbar; no
   * tema claro do dono (`dono/tema.ts`) é um dourado escuro, porque amarelo
   * sobre branco não se lê. */
  destaque: '#E5A93C',
  /** O fundo da pílula escolhida e o que se escreve nela. */
  acentoSuave: '#E5A93C',
  textoSobreSuave: '#0C0E12',

  /** `sucesso` */
  sucesso: '#4ADE80',
  /** `perigo` */
  perigo: '#F87171',
  /** `aviso` — o âmbar de "deu, mas olha isso": é a cor da falha de impressão. */
  aviso: '#eab308',

  /** `mesa_ocupada_bg` / `mesa_ocupada_borda` / `mesa_ocupada_tag` — Vermelho
   * Ferrari, a decisão de 2026-09-08: mesa cheia é onde tem dinheiro em
   * aberto, e tem que ser achada de longe. Vale no celular pelo mesmo motivo. */
  mesaOcupadaFundo: '#2D1214',
  mesaOcupadaBorda: '#DC2626',
  mesaOcupadaTag: '#EF4444',
  /** `mesa_bg` — mesa livre. */
  mesaFundo: '#161615',
} as const;
