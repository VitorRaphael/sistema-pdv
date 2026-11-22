/**
 * Relógio de inatividade do totem: volta ao início e limpa o carrinho após
 * um período sem toque (90 s no cardápio/revisão, 20 s na confirmação).
 */

export const INATIVIDADE_CARDAPIO_MS = 90_000;
export const INATIVIDADE_CONFIRMADO_MS = 20_000;
export const INATIVIDADE_SAIDA_MS = 20_000;
export const POLL_SAUDE_FECHADO_MS = 15_000;

export type RelogioDeInatividade = {
  reiniciar(): void;
  parar(): void;
};

export function criarRelogioDeInatividade(
  tempoMs: number,
  aoExpirar: () => void,
): RelogioDeInatividade {
  let timer: ReturnType<typeof setTimeout> | null = null;

  function parar() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function reiniciar() {
    parar();
    timer = setTimeout(() => {
      timer = null;
      aoExpirar();
    }, tempoMs);
  }

  return { reiniciar, parar };
}
