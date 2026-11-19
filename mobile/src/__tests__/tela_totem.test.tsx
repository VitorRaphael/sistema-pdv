/**
 * Testes das telas do totem (FluxoDoTotem montado).
 *
 * Cobre a máquina de estados inteira vista pelo cliente:
 * - FECHADO quando saude.caixa_aberto === false;
 * - CARDÁPIO -> REVISÃO exibindo exatamente os valores devolvidos por /totem/previa;
 * - CONFIRMADO com número ("T-017") e "Pague no caixa" (e aviso âmbar sem impressão);
 * - erro de rede ao confirmar reenvia com a MESMA chave UUID;
 * - 409 "Não há caixa aberto" transita imediatamente para FECHADO.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { Cardapio, PedidoTotemAceito, PreviaTotem, Saude } from '../contrato';
import { FalhaDoNucleo } from '../nucleo';
import { FluxoDoTotem } from '../telas/totem/FluxoDoTotem';

jest.mock('expo-crypto', () => {
  let n = 0;
  return {
    randomUUID: () => `uuid-totem-${++n}`,
  };
});

const mockNucleo = {
  saude: jest.fn(),
  cardapio: jest.fn(),
  fotosDoCardapio: jest.fn(),
  previaTotem: jest.fn(),
  criarPedidoTotem: jest.fn(),
  sairTotem: jest.fn(),
};

jest.mock('../nucleo', () => ({
  ...jest.requireActual('../nucleo'),
  saude: (...a: unknown[]) => mockNucleo.saude(...a),
  cardapio: (...a: unknown[]) => mockNucleo.cardapio(...a),
  fotosDoCardapio: (...a: unknown[]) => mockNucleo.fotosDoCardapio(...a),
  previaTotem: (...a: unknown[]) => mockNucleo.previaTotem(...a),
  criarPedidoTotem: (...a: unknown[]) => mockNucleo.criarPedidoTotem(...a),
  sairTotem: (...a: unknown[]) => mockNucleo.sairTotem(...a),
}));

const CONEXAO = { url: 'http://192.168.0.12:8000', token: 'tok-totem' };

const SAUDE_ABERTA: Saude = {
  versao_contrato: 1,
  loja: 'Lanchonete Turing',
  pareado: true,
  caixa_aberto: true,
};

const CARDAPIO: Cardapio = {
  versao_contrato: 1,
  categorias: [{ id: 1, nome: 'Lanches', subcategorias: [] }],
  produtos: [
    {
      id: 10,
      nome: 'X-Salada',
      preco: '22.50',
      descricao: null,
      categoria_id: 1,
      subcategoria_id: null,
      is_combo: false,
    },
    {
      id: 11,
      nome: 'Suco Natural',
      preco: '9.00',
      descricao: null,
      categoria_id: 1,
      subcategoria_id: null,
      is_combo: false,
    },
  ],
};

const PREVIA: PreviaTotem = {
  versao_contrato: 1,
  linhas: [
    {
      produto_id: 10,
      nome: 'X-Salada',
      quantidade: 2,
      unitario: '22.50',
      subtotal: '45.00',
      observacao: null,
    },
  ],
  total: '45.00',
};

const ACEITO = (extra: Partial<PedidoTotemAceito> = {}): PedidoTotemAceito => ({
  versao_contrato: 1,
  comanda_id: 99,
  numero: 'T-017',
  total: '45.00',
  impressao: { sucesso: true, enfileirado: false, mensagem: null },
  ...extra,
});

async function montar(extra = {}) {
  const props = {
    conexao: CONEXAO,
    lojaInicial: 'Lanchonete Turing',
    aoFalhar: jest.fn(),
    aoSair: jest.fn(),
    ...extra,
  };
  await render(<FluxoDoTotem {...props} />);
  return props;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockNucleo.saude.mockResolvedValue(SAUDE_ABERTA);
  mockNucleo.cardapio.mockResolvedValue(CARDAPIO);
  mockNucleo.fotosDoCardapio.mockResolvedValue({ versao_contrato: 1, fotos: {} });
  mockNucleo.previaTotem.mockResolvedValue(PREVIA);
  mockNucleo.criarPedidoTotem.mockResolvedValue(ACEITO());
});

describe('FluxoDoTotem', () => {
  it('exibe FECHADO quando saude.caixa_aberto é false', async () => {
    mockNucleo.saude.mockResolvedValue({ ...SAUDE_ABERTA, caixa_aberto: false });

    await montar();

    expect(await screen.findByText('Totem fechado no momento')).toBeTruthy();
    expect(mockNucleo.cardapio).not.toHaveBeenCalled();
  });

  it('mostra REVISÃO com os textos exatos da prévia e CONFIRMADO com número e Pague no caixa', async () => {
    await montar();

    const addXSalada = await screen.findByLabelText('Adicionar X-Salada');
    await fireEvent.press(addXSalada);
    await fireEvent.press(addXSalada);

    await fireEvent.press(screen.getByLabelText('Revisar pedido'));

    expect(await screen.findByText('Revise seu pedido')).toBeTruthy();
    expect(screen.getByText('2x X-Salada')).toBeTruthy();
    expect(screen.getByText('Unitário: R$ 22.50')).toBeTruthy();
    expect(screen.getAllByText('R$ 45.00')).toHaveLength(2);

    await fireEvent.press(screen.getByLabelText('Confirmar pedido'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(screen.getByText('Pague no caixa')).toBeTruthy();
    expect(screen.getByText('Total: R$ 45.00')).toBeTruthy();
  });

  it('mostra aviso âmbar em CONFIRMADO quando a via do cliente não imprimiu', async () => {
    mockNucleo.criarPedidoTotem.mockResolvedValue(
      ACEITO({ impressao: { sucesso: false, enfileirado: true, mensagem: 'Sem papel' } }),
    );

    await montar();

    await fireEvent.press(await screen.findByLabelText('Adicionar X-Salada'));
    await fireEvent.press(screen.getByLabelText('Revisar pedido'));
    await fireEvent.press(await screen.findByLabelText('Confirmar pedido'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(screen.getByText('Pague no caixa')).toBeTruthy();
    expect(screen.getByText(/via impressa não saiu/i)).toBeTruthy();
  });

  it('reenvia com a MESMA chave UUID após erro de rede ao confirmar', async () => {
    mockNucleo.criarPedidoTotem
      .mockRejectedValueOnce(new FalhaDoNucleo('SEM_REDE', 'Sem conexão com o caixa.'))
      .mockResolvedValueOnce(ACEITO());

    await montar();

    await fireEvent.press(await screen.findByLabelText('Adicionar X-Salada'));
    await fireEvent.press(screen.getByLabelText('Revisar pedido'));
    await fireEvent.press(await screen.findByLabelText('Confirmar pedido'));

    expect(await screen.findByText('Sem conexão com o caixa.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Confirmar pedido'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(mockNucleo.criarPedidoTotem).toHaveBeenCalledTimes(2);
    const chave1 = mockNucleo.criarPedidoTotem.mock.calls[0][1].chave;
    const chave2 = mockNucleo.criarPedidoTotem.mock.calls[1][1].chave;
    expect(chave1).toBeTruthy();
    expect(chave2).toBe(chave1);
  });

  it('transita para FECHADO ao receber 409 "Não há caixa aberto" ao confirmar', async () => {
    mockNucleo.criarPedidoTotem.mockRejectedValueOnce(
      new FalhaDoNucleo('REGRA', 'Não há caixa aberto.'),
    );

    await montar();

    await fireEvent.press(await screen.findByLabelText('Adicionar X-Salada'));
    await fireEvent.press(screen.getByLabelText('Revisar pedido'));
    await fireEvent.press(await screen.findByLabelText('Confirmar pedido'));

    await waitFor(() => {
      expect(screen.getByText('Totem fechado no momento')).toBeTruthy();
    });
  });

  it('transita para FECHADO ao receber 409 "Não há caixa aberto" na prévia', async () => {
    mockNucleo.previaTotem.mockRejectedValueOnce(
      new FalhaDoNucleo('REGRA', 'Não há caixa aberto.'),
    );

    await montar();

    await fireEvent.press(await screen.findByLabelText('Adicionar X-Salada'));
    await fireEvent.press(screen.getByLabelText('Revisar pedido'));

    await waitFor(() => {
      expect(screen.getByText('Totem fechado no momento')).toBeTruthy();
    });
  });
});
