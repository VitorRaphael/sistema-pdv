/**
 * O mapa do menu do dono (redesign 2026-11-22): o que o escopo promete tem de
 * estar no código, e nenhuma ferramenta pode ficar inalcançável.
 */

import {
  ABAS_DA_BARRA,
  FERRAMENTAS,
  abaDaFerramenta,
  ferramentaPorId,
  ferramentasDeMais,
} from '../dono/menu';

describe('menu do dono', () => {
  test('as ferramentas do escopo existem, sem repetição', () => {
    const ids = FERRAMENTAS.map((f) => f.id);
    expect(ids).toEqual(['inicio', 'caixa', 'vendas', 'produtos', 'funcionarios', 'desempenho', 'horarios']);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('a barra tem quatro abas: Dashboard, Vendas, Financeiro e Menu', () => {
    expect(ABAS_DA_BARRA.map((a) => a.id)).toEqual(['inicio', 'vendas', 'caixa', 'mais']);
    expect(ABAS_DA_BARRA.map((a) => a.rotulo)).toEqual(['Dashboard', 'Vendas', 'Financeiro', 'Menu']);
  });

  test('toda ferramenta é alcançável: ou está na barra, ou está em "Menu"', () => {
    const naBarra = new Set<string>(ABAS_DA_BARRA.map((a) => a.id));
    const emMais = new Set(ferramentasDeMais().map((f) => f.id));
    for (const ferramenta of FERRAMENTAS) {
      expect(naBarra.has(ferramenta.id) || emMais.has(ferramenta.id)).toBe(true);
    }
  });

  test('"Menu" reúne Produtos, Funcionários, Desempenho e Horários', () => {
    expect(ferramentasDeMais().map((f) => f.id)).toEqual([
      'produtos',
      'funcionarios',
      'desempenho',
      'horarios',
    ]);
  });

  test('ferramentas fora da barra mantêm a aba Menu acesa; as da barra acendem a própria aba', () => {
    expect(abaDaFerramenta('produtos')).toBe('mais');
    expect(abaDaFerramenta('funcionarios')).toBe('mais');
    expect(abaDaFerramenta('desempenho')).toBe('mais');
    expect(abaDaFerramenta('horarios')).toBe('mais');
    expect(abaDaFerramenta('caixa')).toBe('caixa');
    expect(abaDaFerramenta('vendas')).toBe('vendas');
    expect(abaDaFerramenta('inicio')).toBe('inicio');
  });

  test('toda ferramenta diz a pergunta e o que vai mostrar', () => {
    for (const ferramenta of FERRAMENTAS) {
      expect(ferramenta.pergunta.length).toBeGreaterThan(0);
      expect(ferramenta.vaiMostrar.length).toBeGreaterThan(0);
    }
  });

  test('Produtos só promete o que a tela mostra: nada de lucro nem margem (A1-13)', () => {
    const p = ferramentaPorId('produtos');
    const texto = [p.descricao, p.pergunta, ...p.vaiMostrar].join(' ').toLowerCase();
    expect(texto).not.toMatch(/lucro|margem|sem custo/);
  });

  test('o "Ao vivo" não existe: o PDV da loja é fraco e o Vitor decidiu não carregá-lo com isso', () => {
    expect(FERRAMENTAS.map((f) => f.id as string)).not.toContain('aovivo');
  });

  test('id desconhecido não passa calado', () => {
    expect(() => ferramentaPorId('xyz' as never)).toThrow();
  });
});
