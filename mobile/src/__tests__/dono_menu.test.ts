/**
 * O mapa do menu do dono: o que o escopo de 2026-10-31 promete tem de estar
 * no código, e nenhuma ferramenta pode ficar inalcançável.
 */

import {
  ABAS_DA_BARRA,
  FERRAMENTAS,
  abaDaFerramenta,
  ferramentaPorId,
  ferramentasDeMais,
} from '../dono/menu';

describe('menu do dono', () => {
  test('as sete ferramentas do escopo existem, sem repetição', () => {
    const ids = FERRAMENTAS.map((f) => f.id);
    expect(ids).toEqual(['inicio', 'caixa', 'vendas', 'produtos', 'pessoas', 'horarios']);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('a barra cabe no polegar: cinco abas, a última é "mais"', () => {
    expect(ABAS_DA_BARRA).toHaveLength(5);
    expect(ABAS_DA_BARRA[ABAS_DA_BARRA.length - 1].id).toBe('mais');
  });

  test('toda ferramenta é alcançável: ou está na barra, ou está em "Mais"', () => {
    const naBarra = new Set<string>(ABAS_DA_BARRA.map((a) => a.id));
    const emMais = new Set(ferramentasDeMais().map((f) => f.id));
    for (const ferramenta of FERRAMENTAS) {
      expect(naBarra.has(ferramenta.id) || emMais.has(ferramenta.id)).toBe(true);
    }
  });

  test('"Mais" guarda Pessoas e Horários', () => {
    expect(ferramentasDeMais().map((f) => f.id)).toEqual(['pessoas', 'horarios']);
  });

  test('ferramenta fora da barra acende a aba "Mais"', () => {
    expect(abaDaFerramenta('horarios')).toBe('mais');
    expect(abaDaFerramenta('caixa')).toBe('caixa');
  });

  test('toda ferramenta diz a pergunta e o que vai mostrar', () => {
    for (const ferramenta of FERRAMENTAS) {
      expect(ferramenta.pergunta.length).toBeGreaterThan(0);
      expect(ferramenta.vaiMostrar.length).toBeGreaterThan(0);
    }
  });

  test('o "Ao vivo" não existe: o PDV da loja é fraco e o Vitor decidiu não carregá-lo com isso', () => {
    expect(FERRAMENTAS.map((f) => f.id as string)).not.toContain('aovivo');
  });

  test('id desconhecido não passa calado', () => {
    expect(() => ferramentaPorId('xyz' as never)).toThrow();
  });
});
