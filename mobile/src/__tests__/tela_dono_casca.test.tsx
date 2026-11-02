/**
 * O app do dono MONTADO, no layout de 2026-11-01: a barra de abas leva a cada
 * tela, os números novos do PDV aparecem como vieram, e o que não está nas
 * imagens (quitação, Pessoas, Horários) continua alcançável pelos "Ver mais".
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConsumoEmAberto } from '../dono/consumo';
import { EstadoDasMetricas, lerMetricasDoDia, lerPainel } from '../dono/metricas';
import { cores } from '../dono/tema';
import { DonoCasca, EstadoDoInicio } from '../telas/DonoCasca';
import { ProvedorDeTema } from '../ui';

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(),
  digestStringAsync: jest.fn(),
  randomUUID: () => 'id-de-teste',
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));
jest.mock('../cofre', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('firebase/firestore', () => ({}));

const HOJE = lerMetricasDoDia({
  dia: '2026-11-01',
  gerado_em: '2026-11-01T07:08:00',
  vendas_fechadas: 41,
  vendas_canceladas: 1,
  faturamento: '994.00',
  ticket_medio: '24.24',
  lucro_itens: '412.00',
  itens_com_custo: 10,
  itens_sem_custo: 0,
  valor_cancelado: '42.00',
  pagamentos: { PIX: '457.24', CREDITO: '377.72', DINHEIRO: '159.04' },
  pagamentos_barra: { PIX: 46, CREDITO: 38, DINHEIRO: 16 },
  caixa: { turnos: 1, conferidos: 1, com_diferenca: 0, faltas: '0.00', sobras: '0.00' },
  anterior: {
    inicio: '2026-10-25',
    fim: '2026-10-25',
    faturamento: '901.65',
    vendas_fechadas: 38,
    vendas_canceladas: 0,
    valor_cancelado: '0.00',
    ticket_medio: '23.73',
    lucro_itens: '384.20',
  },
  consultor: {
    veredito: 'BEM',
    melhoraram: 1,
    pioraram: 0,
    metricas: [{ id: 'cancelamentos', unidade: 'PCT', atual: '2.44', anterior: '0.00', variacao_pct: null, situacao: 'SEM_BASE' }],
  },
  por_produto: [
    {
      produto: 'X-Bacon', categoria: 'Lanches', quantidade: 42, faturamento: '1050.00', lucro: '504.00',
      margem_pct: '48.0', pos_faturamento: 1, pos_quantidade: 2, pos_lucro: 1,
      barra_faturamento: 100, barra_quantidade: 72, barra_lucro: 100,
    },
    {
      produto: 'Refrigerante lata', categoria: 'Bebidas', quantidade: 58, faturamento: '348.00', lucro: '142.00',
      margem_pct: '41.0', pos_faturamento: 2, pos_quantidade: 1, pos_lucro: 2,
      barra_faturamento: 33, barra_quantidade: 100, barra_lucro: 28,
    },
  ],
});

const SEMANA = lerMetricasDoDia({
  dia: '2026-10-26',
  fim: '2026-11-01',
  faturamento: '4870.00',
  vendas_fechadas: 218,
  pessoas: {
    atendentes: [
      { nome: 'Bruno', vendas: 71, faturamento: '1680.00', pos_faturamento: 2 },
      { nome: 'Ana', vendas: 92, faturamento: '2140.00', pos_faturamento: 1 },
    ],
    operadores: [],
    consumo: [],
  },
  horarios: [
    { hora: '18', vendas: 10, faturamento: '300.00', barra_faturamento: 60, barra_vendas: 60, classe: 'FORTE' },
    { hora: '19', vendas: 20, faturamento: '500.00', barra_faturamento: 100, barra_vendas: 100, classe: 'PICO' },
  ],
});

const serie = {
  unidade: 'REAIS',
  maximo: '380.00',
  pontos: [{ dia: '2026-11-01', valor: '380.00', altura: 100 }],
  anteriores: [{ dia: '2026-10-25', valor: '200.00', altura: 52 }],
};
const PAINEL = lerPainel({
  gerado_em: '2026-11-01T07:08:00',
  loja: 'Scooby Lanches',
  series: { faturamento: serie, itens: serie, lucro: serie },
});

const CONSUMO: ConsumoEmAberto = {
  geradoEm: '2026-11-01T07:00:00',
  totalEmAberto: '55.00',
  funcionarios: [{ funcionarioId: 7, nome: 'Zé da Chapa', ativo: true, saldo: '55.00', retiradas: [], retiradasOmitidas: 0 }],
};

function metricas(extra: Partial<Extract<EstadoDasMetricas, { nome: 'pronto' }>> = {}): EstadoDasMetricas {
  return {
    nome: 'pronto',
    dias: [
      { dia: '2026-11-01', metricas: HOJE },
      { dia: '2026-10-31', metricas: null },
    ],
    semana: SEMANA,
    mes: null,
    painel: PAINEL,
    tendencias: null,
    consumo: CONSUMO,
    pedidosPendentes: [],
    ...extra,
  };
}

const ESTADO: EstadoDoInicio = {
  nome: 'pronto',
  restauranteId: 'foodtruck',
  resumo: { vendas: 218, turnos: 5, movimentos: 4, ultimaVenda: null },
};

async function montar(m: EstadoDasMetricas = metricas(), estado: EstadoDoInicio = ESTADO) {
  return await render(
    <ProvedorDeTema paleta={cores}>
      <DonoCasca
        uid="dono1"
        email="loja@exemplo.com"
        estado={estado}
        metricas={m}
        hoje={new Date(2026, 10, 1, 10, 0)}
        carregarVendas={jest.fn().mockResolvedValue({ ok: true, vendas: [], cortou: false })}
        carregarDias={jest.fn().mockImplementation(async (dias: string[]) =>
          Object.fromEntries(
            dias.map((d) => [
              d,
              d === '2026-11-01' ? HOJE : lerMetricasDoDia({ dia: d, faturamento: '400.00', vendas_fechadas: 8, por_produto: [] }),
            ]),
          ),
        )}
        canalDaQuitacao={{ enviar: jest.fn(), acompanhar: jest.fn() }}
        aoRecarregar={jest.fn()}
        aoSair={jest.fn()}
      />
    </ProvedorDeTema>,
  );
}

describe('Visão geral', () => {
  it('o topo diz o nome da loja que o PDV publicou', async () => {
    await montar();
    expect(screen.getByText('Scooby Lanches')).toBeTruthy();
    expect(screen.queryByText('SL')).toBeNull(); // o círculo de iniciais saiu: a engrenagem é a última aba
    const abas = screen.getAllByRole('tab').map((a) => a.props.accessibilityLabel);
    expect(abas[abas.length - 1]).toBe('Ajustes');
  });

  it('sem nome cadastrado no PDV, o topo mostra o código da loja', async () => {
    await montar(metricas({ painel: PAINEL ? { ...PAINEL, loja: null } : null }));
    expect(screen.getByText('foodtruck')).toBeTruthy();
  });

  it('os seis cartões de performance, com o período anterior do PDV', async () => {
    await montar();
    expect(screen.getByText('Última atualização: 01/11/2026 07:08')).toBeTruthy();
    expect(screen.getByText('Ganhos de vendas')).toBeTruthy();
    expect(screen.getByText('R$ 994,00')).toBeTruthy();
    expect(screen.getByText('Perda por cancelamento')).toBeTruthy();
    expect(screen.getByText('R$ 42,00')).toBeTruthy();
    expect(screen.getByText('R$ 901,65')).toBeTruthy();
    expect(screen.getByText('2,44%')).toBeTruthy(); // taxa de cancelamento, calculada no PDV
    expect(screen.getByText('218')).toBeTruthy(); // vendas sincronizadas
  });

  it('documento antigo, sem a perda por cancelamento: mostra "—", nunca NaN nem undefined', async () => {
    const antigo = lerMetricasDoDia({ dia: '2026-11-01', faturamento: '10.00' });
    await montar(metricas({ dias: [{ dia: '2026-11-01', metricas: antigo }, { dia: '2026-10-31', metricas: null }] }));
    expect(screen.getByText('Perda por cancelamento')).toBeTruthy();
    expect(screen.queryByText(/NaN|undefined/)).toBeNull();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('dia sem documento diz "sem dados" e não sugere loja parada', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Ontem' }));
    expect(screen.getByText(/Sem dados neste período/)).toBeTruthy();
    expect(screen.getByText(/segue vendendo normalmente/)).toBeTruthy();
  });
});

describe('a barra de abas', () => {
  it('leva ao Caixa, com as barras das formas de pagamento', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Caixa' }));
    expect(screen.getByText('O dinheiro bateu?')).toBeTruthy();
    expect(await screen.findByText('Por forma de pagamento')).toBeTruthy();
    expect(screen.getByText('Pix')).toBeTruthy();
    expect(screen.getByText('Diferença: R$ 0,00')).toBeTruthy();
  });

  it('leva a Produtos, com o ranking do mês: nome, quantidade e % das vendas', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Produtos' }));
    // O mês inteiro é o padrão; X-Bacon (R$ 1.050) e Refrigerante (R$ 348) somam R$ 1.398.
    expect(await screen.findByText('X-Bacon')).toBeTruthy();
    expect(screen.getByText('42 un')).toBeTruthy();
    expect(screen.getByText('Refrigerante lata')).toBeTruthy();
    expect(screen.getByText('58 un')).toBeTruthy();
    expect(screen.getByText('75,1%')).toBeTruthy();
  });

  it('leva a Vendas', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Vendas' }));
    // A tabela do mês: uma linha por dia, com o total do mês no rodapé.
    expect(await screen.findByText('Vendas R$')).toBeTruthy();
    expect(screen.getByText('Novembro 2026')).toBeTruthy();
    expect(screen.getByText('Mês')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Dia 1', { exact: true }));
    expect(await screen.findByText('Nenhuma venda espelhada')).toBeTruthy();
  });

  it('Mais mostra quem vendeu quanto na ordem do PDV, o pico e a conta', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Ajustes' }));
    const nomes = screen.getAllByText(/^(Ana|Bruno)$/).map((n) => n.props.children);
    expect(nomes).toEqual(['Ana', 'Bruno']);
    expect(screen.getByText('loja@exemplo.com')).toBeTruthy();
    expect(screen.getByText('Sair desta conta')).toBeTruthy();
    expect(screen.getByText(/Pico às/)).toBeTruthy();
  });
});

describe('o que não está nas imagens continua alcançável', () => {
  it('Conta → Consumo em aberto leva à aba Funcionários, com a aba Equipe acesa', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Ajustes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Consumo da equipe em aberto' }));
    expect(screen.getByText('Consumo, equipe e quem vendeu quanto')).toBeTruthy();
    const equipe = screen.getByRole('tab', { name: 'Equipe' });
    expect(equipe.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  });

  it('a lista de Ferramentas do Início abre Horários, com a aba Desempenho acesa e o voltar certo', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('button', { name: 'Horários' }));
    expect(screen.getByText('Quando a loja enche?')).toBeTruthy();
    const desempenho = screen.getByRole('tab', { name: 'Desempenho' });
    expect(desempenho.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(screen.getByRole('button', { name: 'Voltar para Desempenho' })).toBeTruthy();
  });

  it('Desempenho analisa o histórico: campeões, previsão da semana e do mês', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Desempenho' }));
    expect(await screen.findByText('Os campeões · últimos 30 dias')).toBeTruthy();
    expect(screen.getByText('Previsão da semana')).toBeTruthy();
    expect(screen.getByText('Previsão do mês')).toBeTruthy();
  });

  it('Equipe abre as três abas internas', async () => {
    await montar();
    await fireEvent.press(screen.getByRole('tab', { name: 'Equipe' }));
    expect(screen.getByRole('tab', { name: 'Consumo' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Funcionários' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Atendentes' })).toBeTruthy();
  });

  it('o Consultor continua no Início', async () => {
    await montar();
    expect(screen.getByText('Consultor')).toBeTruthy();
  });
});
