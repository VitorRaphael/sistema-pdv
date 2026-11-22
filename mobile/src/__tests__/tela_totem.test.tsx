/**
 * Testes das telas do totem (FluxoDoTotem montado).
 *
 * Cobre a máquina de estados inteira vista pelo cliente:
 * - FECHADO quando saude.caixa_aberto === false;
 * - NOME -> CONSUMO (local/viagem) -> CARDÁPIO (categorias laterais, subcategorias no topo, sacola flutuante);
 * - REVISÃO exibindo exatamente os valores formatados de /totem/previa (R$ 38,00);
 * - CONFIRMADO com número ("T-017") e "Pague no caixa" (e aviso âmbar sem impressão);
 * - erro de rede ao confirmar reenvia com a MESMA chave UUID;
 * - falha + voltar + editar carrinho gera chave UUID NOVA;
 * - 409 "Não há caixa aberto" transita imediatamente para FECHADO;
 * - quiosque ativa ao montar e desativa ao desmontar;
 * - saída só ocorre após 204 de POST /totem/sair e volta à tela anterior após 20 s de inatividade.
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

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

const mockQuiosque = {
  ativarQuiosque: jest.fn().mockResolvedValue(undefined),
  desativarQuiosque: jest.fn().mockResolvedValue(undefined),
};

jest.mock('../totem/quiosque', () => ({
  ativarQuiosque: () => mockQuiosque.ativarQuiosque(),
  desativarQuiosque: () => mockQuiosque.desativarQuiosque(),
}));

const CONEXAO = { url: 'http://192.168.0.12:8000', token: 'tok-totem' };

const SAUDE_ABERTA: Saude = {
  versao_contrato: 1,
  loja: 'Scooby Lanches',
  pareado: true,
  caixa_aberto: true,
};

const CARDAPIO: Cardapio = {
  versao_contrato: 1,
  categorias: [
    {
      id: 1,
      nome: 'Lanches',
      subcategorias: [
        { id: 101, nome: 'Tradicionais' },
        { id: 102, nome: 'Artesanais' },
      ],
    },
    { id: 2, nome: 'Bebidas', subcategorias: [] },
  ],
  produtos: [
    {
      id: 10,
      nome: 'X-Salada',
      preco: '19.00',
      descricao: null,
      categoria_id: 1,
      subcategoria_id: 101,
      is_combo: false,
    },
    {
      id: 11,
      nome: 'Suco Natural',
      preco: '9.00',
      descricao: null,
      categoria_id: 1,
      subcategoria_id: 102,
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
      unitario: '19.00',
      subtotal: '38.00',
      observacao: null,
    },
  ],
  total: '38.00',
};

const ACEITO = (extra: Partial<PedidoTotemAceito> = {}): PedidoTotemAceito => ({
  versao_contrato: 1,
  comanda_id: 99,
  numero: 'T-017',
  total: '38.00',
  impressao: { sucesso: true, enfileirado: false, mensagem: null },
  ...extra,
});

async function montar(extra = {}) {
  const props = {
    conexao: CONEXAO,
    lojaInicial: 'Scooby Lanches',
    aoFalhar: jest.fn(),
    aoSair: jest.fn(),
    ...extra,
  };
  const resultado = await render(<FluxoDoTotem {...props} />);
  return { ...props, unmount: resultado.unmount };
}

async function digitarNoTecladoDoTotem(texto: string) {
  for (const ch of texto) {
    if (ch === ' ') {
      await fireEvent.press(screen.getByLabelText('Espaço'));
    } else {
      await fireEvent.press(screen.getByLabelText(`Tecla ${ch.toUpperCase()}`));
    }
  }
}

async function irParaCardapio(nome = 'Vitor', tipo: 'Consumir no local' | 'Para levar' = 'Consumir no local') {
  const campoNome = await screen.findByLabelText('Digite seu nome');
  await fireEvent.press(campoNome);
  await digitarNoTecladoDoTotem(nome);
  await fireEvent.press(screen.getByLabelText('Continuar'));
  await fireEvent.press(await screen.findByLabelText(tipo));
  await screen.findByLabelText('Adicionar X-Salada');
}

async function abrirSacolaERevisar(qtdEsperada: number) {
  const rotulo = `Abrir sacola (${qtdEsperada} ${qtdEsperada === 1 ? 'item' : 'itens'})`;
  await fireEvent.press(screen.getByLabelText(rotulo));
  await fireEvent.press(await screen.findByLabelText('Conferir meu pedido'));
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

  it('percorre NOME -> CONSUMO -> CARDÁPIO (com subcategorias e sacola) -> REVISÃO (R$ 38,00) -> CONFIRMADO', async () => {
    await montar();
    await irParaCardapio('Vitor', 'Para levar');

    // Filtra por subcategoria "Tradicionais" no topo
    await fireEvent.press(screen.getByLabelText('Subcategoria Tradicionais'));
    expect(screen.getByLabelText('Adicionar X-Salada')).toBeTruthy();
    expect(screen.queryByLabelText('Adicionar Suco Natural')).toBeNull();

    const addXSalada = screen.getByLabelText('Adicionar X-Salada');
    await fireEvent.press(addXSalada);
    await fireEvent.press(addXSalada);

    await abrirSacolaERevisar(2);

    expect(await screen.findByText('Confira seu pedido')).toBeTruthy();
    expect(screen.getByText('Depois de confirmar, leve seu número ao caixa para pagar.')).toBeTruthy();
    expect(screen.getByText('Vitor · Para levar')).toBeTruthy();
    expect(screen.getByText('2x X-Salada')).toBeTruthy();
    expect(screen.getByText('Unitário: R$ 19,00')).toBeTruthy();
    expect(screen.getAllByText('R$ 38,00')).toHaveLength(2);

    await fireEvent.press(screen.getByLabelText('Confirmar e pagar no caixa'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(screen.getByText('Pague no caixa')).toBeTruthy();
    expect(screen.getByText('Total: R$ 38,00')).toBeTruthy();
    expect(mockNucleo.criarPedidoTotem).toHaveBeenCalledWith(
      CONEXAO,
      expect.objectContaining({
        nome_cliente: 'Vitor',
        tipo_consumo: 'VIAGEM',
      }),
    );
  });

  it('mostra aviso âmbar em CONFIRMADO quando a via do cliente não imprimiu', async () => {
    mockNucleo.criarPedidoTotem.mockResolvedValue(
      ACEITO({ impressao: { sucesso: false, enfileirado: true, mensagem: 'Sem papel' } }),
    );

    await montar();
    await irParaCardapio();

    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await abrirSacolaERevisar(1);
    await fireEvent.press(await screen.findByLabelText('Confirmar e pagar no caixa'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(screen.getByText('Pague no caixa')).toBeTruthy();
    expect(screen.getByText(/via impressa não saiu/i)).toBeTruthy();
  });

  it('reenvia com a MESMA chave UUID após erro de rede ao confirmar', async () => {
    mockNucleo.criarPedidoTotem
      .mockRejectedValueOnce(new FalhaDoNucleo('SEM_REDE', 'Sem conexão com o caixa.'))
      .mockResolvedValueOnce(ACEITO());

    await montar();
    await irParaCardapio();

    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await abrirSacolaERevisar(1);
    await fireEvent.press(await screen.findByLabelText('Confirmar e pagar no caixa'));

    expect(await screen.findByText('Sem conexão com o caixa.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Confirmar e pagar no caixa'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(mockNucleo.criarPedidoTotem).toHaveBeenCalledTimes(2);
    const chave1 = mockNucleo.criarPedidoTotem.mock.calls[0][1].chave;
    const chave2 = mockNucleo.criarPedidoTotem.mock.calls[1][1].chave;
    expect(chave1).toBeTruthy();
    expect(chave2).toBe(chave1);
  });

  it('gera chave UUID nova após falha se o cliente voltar e editar o carrinho', async () => {
    mockNucleo.criarPedidoTotem
      .mockRejectedValueOnce(new FalhaDoNucleo('SEM_REDE', 'Sem conexão com o caixa.'))
      .mockResolvedValueOnce(ACEITO());

    await montar();
    await irParaCardapio();

    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await abrirSacolaERevisar(1);
    await fireEvent.press(await screen.findByLabelText('Confirmar e pagar no caixa'));

    expect(await screen.findByText('Sem conexão com o caixa.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Voltar ao cardápio'));
    await fireEvent.press(await screen.findByLabelText('Adicionar Suco Natural'));
    await abrirSacolaERevisar(2);
    await fireEvent.press(await screen.findByLabelText('Confirmar e pagar no caixa'));

    expect(await screen.findByText('T-017')).toBeTruthy();
    expect(mockNucleo.criarPedidoTotem).toHaveBeenCalledTimes(2);
    const chave1 = mockNucleo.criarPedidoTotem.mock.calls[0][1].chave;
    const chave2 = mockNucleo.criarPedidoTotem.mock.calls[1][1].chave;
    expect(chave1).toBeTruthy();
    expect(chave2).toBeTruthy();
    expect(chave2).not.toBe(chave1);
  });

  it('transita para FECHADO ao receber 409 "Não há caixa aberto" ao confirmar', async () => {
    mockNucleo.criarPedidoTotem.mockRejectedValueOnce(
      new FalhaDoNucleo('REGRA', 'Não há caixa aberto.'),
    );

    await montar();
    await irParaCardapio();

    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await abrirSacolaERevisar(1);
    await fireEvent.press(await screen.findByLabelText('Confirmar e pagar no caixa'));

    await waitFor(() => {
      expect(screen.getByText('Totem fechado no momento')).toBeTruthy();
    });
  });

  it('transita para FECHADO ao receber 409 "Não há caixa aberto" na prévia', async () => {
    mockNucleo.previaTotem.mockRejectedValueOnce(
      new FalhaDoNucleo('REGRA', 'Não há caixa aberto.'),
    );

    await montar();
    await irParaCardapio();

    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await abrirSacolaERevisar(1);

    await waitFor(() => {
      expect(screen.getByText('Totem fechado no momento')).toBeTruthy();
    });
  });

  it('ativa o modo quiosque ao montar e desativa ao desmontar', async () => {
    const { unmount } = await montar();
    await screen.findByLabelText('Digite seu nome');

    expect(mockQuiosque.ativarQuiosque).toHaveBeenCalledTimes(1);
    expect(mockQuiosque.desativarQuiosque).not.toHaveBeenCalled();

    await unmount();
    expect(mockQuiosque.desativarQuiosque).toHaveBeenCalledTimes(1);
  });

  it('saída só ocorre após 204 de POST /totem/sair — recusa 401 e erro de rede sem sair', async () => {
    mockNucleo.sairTotem
      .mockRejectedValueOnce(new FalhaDoNucleo('SENHA', 'Senha inválida.'))
      .mockRejectedValueOnce(new FalhaDoNucleo('SEM_REDE', 'Sem conexão com o caixa.'))
      .mockResolvedValueOnce(undefined);

    const { aoSair, aoFalhar } = await montar();
    await screen.findByLabelText('Digite seu nome');

    await fireEvent(screen.getByLabelText('Área administrativa'), 'longPress');
    expect(await screen.findByText('Sair do modo totem')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('1'));
    await fireEvent.press(screen.getByLabelText('2'));
    await fireEvent.press(screen.getByLabelText('9'));
    await fireEvent.press(screen.getByLabelText('Apagar'));
    await fireEvent.press(screen.getByLabelText('3'));
    await fireEvent.press(screen.getByLabelText('4'));

    await fireEvent.press(screen.getByLabelText('Confirmar saída'));
    expect(await screen.findByText('Senha inválida.')).toBeTruthy();
    expect(aoSair).not.toHaveBeenCalled();
    expect(aoFalhar).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Confirmar saída'));
    expect(await screen.findByText('Sem conexão com o caixa.')).toBeTruthy();
    expect(aoSair).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Confirmar saída'));
    await waitFor(() => {
      expect(aoSair).toHaveBeenCalledTimes(1);
    });
    expect(mockNucleo.sairTotem).toHaveBeenLastCalledWith(CONEXAO, '1234');
  });

  it('volta à tela anterior após 20 s de inatividade na tela de saída', async () => {
    jest.useFakeTimers();
    try {
      await montar();
      await screen.findByLabelText('Digite seu nome');

      await fireEvent(screen.getByLabelText('Área administrativa'), 'longPress');
      expect(await screen.findByText('Sair do modo totem')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(20_000);
      });

      expect(await screen.findByLabelText('Digite seu nome')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('limpa o campo nome após 90 s sem toque na tela nome e reinicia o relógio ao digitar', async () => {
    jest.useFakeTimers();
    try {
      await montar();
      const campoNome = await screen.findByLabelText('Digite seu nome');

      await fireEvent.press(campoNome);
      await digitarNoTecladoDoTotem('Joao');
      expect(screen.getByLabelText('Digite seu nome').props.accessibilityValue?.text).toBe('Joao');

      // Digitar outra letra antes de 90 s reinicia o relógio
      await act(async () => {
        jest.advanceTimersByTime(50_000);
      });
      await digitarNoTecladoDoTotem(' Pedro');

      await act(async () => {
        jest.advanceTimersByTime(50_000);
      });
      expect(screen.getByLabelText('Digite seu nome').props.accessibilityValue?.text).toBe('Joao Pedro');

      // 90 s completos sem toque desde a última interação -> volta ao início e esvazia o campo
      await act(async () => {
        jest.advanceTimersByTime(40_000);
      });
      expect(screen.getByLabelText('Digite seu nome').props.accessibilityValue?.text).toBe('');
      expect(screen.queryByLabelText('Teclado do totem')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('abre teclado próprio do totem sem acentos ao tocar no campo nome e permite apagar e limpar', async () => {
    await montar();
    const campoNome = await screen.findByLabelText('Digite seu nome');

    expect(screen.queryByLabelText('Teclado do totem')).toBeNull();

    await fireEvent.press(campoNome);
    expect(screen.getByLabelText('Teclado do totem')).toBeTruthy();

    await digitarNoTecladoDoTotem('Maria');
    expect(screen.getByLabelText('Digite seu nome').props.accessibilityValue?.text).toBe('Maria');

    await fireEvent.press(screen.getByLabelText('Apagar letra'));
    expect(screen.getByLabelText('Digite seu nome').props.accessibilityValue?.text).toBe('Mari');

    await fireEvent.press(screen.getByLabelText('Limpar nome'));
    expect(screen.getByLabelText('Digite seu nome').props.accessibilityValue?.text).toBe('');
  });

  it('mostra o botão fixo "Finalizar pedido" com 1 item e oculta com a sacola vazia', async () => {
    await montar();
    await irParaCardapio();

    // Sacola vazia: ícone da sacola continua, botão fixo não aparece
    expect(screen.getByLabelText('Abrir sacola (0 itens)')).toBeTruthy();
    expect(screen.queryByText(/Finalizar pedido/)).toBeNull();

    // Com 1 item: botão fixo aparece
    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    expect(screen.getByText('Finalizar pedido (1 item)')).toBeTruthy();

    // Com 2 itens: contador acompanha sem calcular preço
    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    expect(screen.getByText('Finalizar pedido (2 itens)')).toBeTruthy();

    // Ao limpar a sacola: botão fixo some de novo
    await fireEvent.press(screen.getByLabelText('Abrir sacola (2 itens)'));
    await fireEvent.press(await screen.findByLabelText('Limpar sacola'));
    await fireEvent.press(screen.getByLabelText('Fechar sacola'));
    expect(screen.queryByText(/Finalizar pedido/)).toBeNull();

    // Tocar no botão fixo leva direto à conferência do pedido
    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await fireEvent.press(screen.getByLabelText('Finalizar pedido (1 item)'));
    expect(await screen.findByText('Confira seu pedido')).toBeTruthy();
    expect(screen.getByText('Confirmar e pagar no caixa')).toBeTruthy();
    expect(screen.getByText('Depois de confirmar, leve seu número ao caixa para pagar.')).toBeTruthy();
  });

  it('exibe a logo oficial da Scooby Lanches na tela inicial (fechado e com teclado aberto)', async () => {
    await montar();
    const campoNome = await screen.findByLabelText('Digite seu nome');
    expect(screen.getByLabelText('Logo Scooby Lanches')).toBeTruthy();

    await fireEvent.press(campoNome);
    expect(screen.getByLabelText('Logo Scooby Lanches')).toBeTruthy();
    expect(screen.getByLabelText('Teclado do totem')).toBeTruthy();
  });

  it('permite digitar observação do item 100% pelo teclado virtual próprio (letras, números e atalhos) e envia ao Núcleo', async () => {
    await montar();
    await irParaCardapio('Ana', 'Consumir no local');

    await fireEvent.press(screen.getByLabelText('Adicionar X-Salada'));
    await fireEvent.press(screen.getByLabelText('Abrir sacola (1 item)'));

    const campoObs = await screen.findByLabelText('Observação de X-Salada');
    await fireEvent.press(campoObs);

    // Abre o teclado virtual próprio (sem TextInput nativo)
    expect(screen.getByLabelText('Teclado do totem')).toBeTruthy();
    await digitarNoTecladoDoTotem('Sem cebola');
    await fireEvent.press(screen.getByLabelText('Tecla ,'));
    await fireEvent.press(screen.getByLabelText('Espaço'));

    // Alterna para números (123) e volta para letras (ABC)
    await fireEvent.press(screen.getByLabelText('Alternar para números'));
    await fireEvent.press(screen.getByLabelText('Tecla 2'));
    await fireEvent.press(screen.getByLabelText('Alternar para letras'));
    await digitarNoTecladoDoTotem(' molhos');

    expect(screen.getByLabelText('Campo de observação').props.accessibilityValue?.text).toBe(
      'Sem cebola, 2 molhos',
    );

    // Testa apagar e limpar observação, e depois usar atalho rápido
    await fireEvent.press(screen.getByLabelText('Apagar letra'));
    expect(screen.getByLabelText('Campo de observação').props.accessibilityValue?.text).toBe(
      'Sem cebola, 2 molho',
    );
    await fireEvent.press(screen.getByLabelText('Limpar observação'));
    expect(screen.getByLabelText('Campo de observação').props.accessibilityValue?.text).toBe('');

    await fireEvent.press(screen.getByLabelText('Atalho Sem cebola'));
    await fireEvent.press(screen.getByLabelText('Concluir observação'));

    // De volta à sacola, a observação aparece no item e vai para /totem/previa
    expect(screen.getByLabelText('Observação de X-Salada').props.accessibilityValue?.text).toBe(
      'Sem cebola',
    );
    await fireEvent.press(screen.getByLabelText('Conferir meu pedido'));

    expect(await screen.findByText('Confira seu pedido')).toBeTruthy();
    expect(mockNucleo.previaTotem).toHaveBeenCalledWith(CONEXAO, [
      { produto_id: 10, quantidade: 1, observacao: 'Sem cebola' },
    ]);
  });
});
