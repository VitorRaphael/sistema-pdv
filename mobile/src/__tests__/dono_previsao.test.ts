import { lerMetricasDoDia } from '../dono/metricas';
import { aprender, feriadoDoDia, feriadosDoAno, preverDia, preverMes, preverProximosDias, rankingDaSemana } from '../dono/previsao';

const doc = (dia: string, faturamento: string) =>
  lerMetricasDoDia({ dia, faturamento, vendas_fechadas: 5, por_produto: [] });

/** 8 semanas de história: sábado vende 300, sexta 200, quarta 100; segunda fecha. */
function historia(hoje: Date) {
  const docs: Record<string, ReturnType<typeof doc>> = {};
  for (let i = 1; i <= 56; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i);
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const valor = { 6: '300.00', 5: '200.00', 3: '100.00' }[d.getDay()];
    docs[dia] = valor ? doc(dia, valor) : null;
  }
  return docs;
}

describe('feriados', () => {
  it('conhece os fixos e os móveis (Páscoa 2026 foi 5/abr)', () => {
    expect(feriadoDoDia('2026-12-25')).toBe('Natal');
    expect(feriadosDoAno(2026)['2026-04-03']).toBe('Sexta-feira Santa');
    expect(feriadosDoAno(2026)['2026-02-17']).toBe('Carnaval');
    expect(feriadoDoDia('2026-11-03')).toBeNull();
  });
});

describe('previsão', () => {
  const hoje = new Date(2026, 10, 4); // quarta
  const modelo = aprender(historia(hoje), hoje);

  it('aprende o que cada dia da semana vende e que a loja fecha em dias sem venda', () => {
    expect(preverDia(modelo, '2026-11-07').previsto).toBe(30000); // sábado
    expect(preverDia(modelo, '2026-11-06').previsto).toBe(20000); // sexta
    expect(preverDia(modelo, '2026-11-09').fechado).toBe(true); // segunda
    expect(preverDia(modelo, '2026-11-09').previsto).toBeNull();
  });

  it('feriado usa o fator padrão quando a loja ainda não tem feriado no histórico', () => {
    const natal = preverDia(modelo, '2026-12-25'); // sexta
    expect(natal.feriado).toBe('Natal');
    expect(natal.previsto).toBe(24000); // 200 × 1,2
  });

  it('prevê os próximos dias na ordem', () => {
    const p = preverProximosDias(modelo, hoje, 3);
    expect(p.map((x) => x.dia)).toEqual(['2026-11-05', '2026-11-06', '2026-11-07']);
  });

  it('o mês soma o realizado com o que falta', () => {
    const docs = { ...historia(hoje), '2026-11-02': doc('2026-11-02', '150.00') };
    const m = preverMes(aprender(docs, hoje), docs, hoje);
    expect(m.realizado).toBeGreaterThanOrEqual(15000);
    expect(m.previsto).toBeGreaterThan(m.realizado);
    expect(m.minimo).toBeLessThanOrEqual(m.previsto);
    expect(m.maximo).toBeGreaterThanOrEqual(m.previsto);
    expect(m.diasRestantes).toBe(26);
  });

  it('o melhor dia da semana vem primeiro', () => {
    expect(rankingDaSemana(modelo)[0].dia).toBe('sábado');
  });

  it('sem histórico não inventa número', () => {
    const vazio = aprender({}, hoje);
    expect(preverDia(vazio, '2026-11-07').previsto).toBeNull();
  });
});
