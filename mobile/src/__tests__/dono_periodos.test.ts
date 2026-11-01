import { lerMetricasDoDia } from '../dono/metricas';
import {
  centavos,
  diasAteHoje,
  diasDaSelecao,
  diasDoMes,
  emDecimal,
  moverMes,
  rotuloDoMes,
  somarDias,
} from '../dono/periodos';

describe('dinheiro em centavos', () => {
  it('soma sem o erro do ponto flutuante', () => {
    expect(emDecimal(centavos('0.10') + centavos('0.20'))).toBe('0.30');
    expect(emDecimal(centavos('1234.5') + centavos('0.05'))).toBe('1234.55');
  });
  it('texto que não é dinheiro vale zero', () => {
    expect(centavos(null)).toBe(0);
    expect(centavos('abc')).toBe(0);
  });
});

describe('calendário', () => {
  it('navega entre meses atravessando o ano', () => {
    expect(moverMes('2026-01', -1)).toBe('2025-12');
    expect(moverMes('2026-12', 1)).toBe('2027-01');
  });
  it('conhece o tamanho do mês e só mostra dias que já passaram', () => {
    expect(diasDoMes('2028-02')).toHaveLength(29);
    expect(diasAteHoje('2026-11', new Date(2026, 10, 3))).toEqual(['2026-11-01', '2026-11-02', '2026-11-03']);
    expect(rotuloDoMes('2026-11')).toBe('Novembro 2026');
  });
  it('a seleção respeita o intervalo e o futuro', () => {
    const hoje = new Date(2026, 10, 5);
    expect(diasDaSelecao({ tipo: 'intervalo', de: '2026-11-02', ate: '2026-11-04' }, '2026-11', hoje)).toHaveLength(3);
    expect(diasDaSelecao({ tipo: 'dia', dia: '2026-11-09' }, '2026-11', hoje)).toEqual([]);
    expect(diasDaSelecao({ tipo: 'mes' }, '2026-11', hoje)).toHaveLength(5);
  });
});

function dia(d: string, faturamento: string, vendas: number, produtos: object[]) {
  return lerMetricasDoDia({
    dia: d,
    faturamento,
    vendas_fechadas: vendas,
    mesas_atendidas: vendas - 1,
    pagamentos: { CONSUMO_INTERNO: '10.00' },
    por_produto: produtos,
    pessoas: {
      atendentes: [{ nome: 'Ana', vendas, faturamento }],
      operadores: [{ nome: 'Caixa 1', vendas, faturamento }],
    },
  });
}

describe('somarDias', () => {
  const p = (produto: string, quantidade: number, faturamento: string) => ({ produto, categoria: 'X', quantidade, faturamento, lucro: null });
  const soma = somarDias([
    dia('2026-11-01', '100.00', 4, [p('A', 3, '60.00'), p('B', 1, '40.00')]),
    null,
    dia('2026-11-03', '50.10', 2, [p('B', 4, '20.10'), p('A', 1, '30.00')]),
  ]);

  it('soma os totais e ignora dia sem documento', () => {
    expect(soma.faturamento).toBe('150.10');
    expect(soma.vendas).toBe(6);
    expect(soma.mesas).toBe(4);
    expect(soma.ticketMedio).toBe('25.02');
    expect(soma.consumoInterno).toBe('20.00');
    expect(soma.diasComVenda).toBe(2);
  });

  it('ranqueia por quantidade e recalcula a % pelo período escolhido', () => {
    expect(soma.produtos.map((x) => [x.produto, x.quantidade])).toEqual([['B', 5], ['A', 4]]);
    // A: R$ 90,00 de R$ 150,10 dos itens → 60,0%.
    expect(soma.produtos.find((x) => x.produto === 'A')?.participacaoPct).toBe('60.0');
    expect(soma.produtos[0].barra).toBe(100);
  });

  it('atendentes e caixa entram juntos, com a fatia do total', () => {
    expect(soma.pessoas.map((x) => x.papel).sort()).toEqual(['Atendente', 'Caixa']);
    expect(soma.pessoas[0].participacaoPct).toBe('100.0');
  });

  it('sem documentos não inventa ticket', () => {
    expect(somarDias([null]).ticketMedio).toBeNull();
  });
});
