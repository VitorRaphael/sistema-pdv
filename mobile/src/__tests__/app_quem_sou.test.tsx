/**
 * "Quem está atendendo?" no caminho do App (B2.2).
 *
 * Depois de parear como atendente (e só atendente), o garçom escolhe o próprio
 * nome antes do salão; a escolha fica no aparelho e aparece no topo do salão
 * ("Atendente: Fulano · trocar"). Aparelho pareado antes desta versão e sem
 * escolha guardada também passa pela escolha antes do salão. Quem já escolheu
 * abre direto no salão: a abertura não ganha um toque a mais.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import App from '../../App';

jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
}));

// A chave de idempotência do envio (`idempotencia.ts`): sem isto o `randomUUID`
// simulado do jest-expo devolve `undefined` e o corpo sai sem `chave`.
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-do-pedido' }));

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    SafeAreaView: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
  };
});

jest.mock('../dono/FluxoDoDono', () => ({
  FluxoDoDono: () => null,
}));

jest.mock('../totem/quiosque', () => ({
  ativarQuiosque: jest.fn().mockResolvedValue(undefined),
  desativarQuiosque: jest.fn().mockResolvedValue(undefined),
}));

const mockPapel = {
  papelGuardado: jest.fn(),
  guardarPapel: jest.fn(),
  esquecerPapel: jest.fn(),
};

jest.mock('../papel', () => ({
  papelGuardado: () => mockPapel.papelGuardado(),
  guardarPapel: (...a: unknown[]) => mockPapel.guardarPapel(...a),
  esquecerPapel: () => mockPapel.esquecerPapel(),
}));

const mockPareamento = {
  guardar: jest.fn(),
  recuperar: jest.fn(),
  esquecer: jest.fn(),
  atendenteGuardado: jest.fn(),
  guardarAtendente: jest.fn(),
  esquecerAtendente: jest.fn(),
};

jest.mock('../pareamento', () => ({
  ...jest.requireActual('../pareamento'),
  guardar: (...a: unknown[]) => mockPareamento.guardar(...a),
  recuperar: () => mockPareamento.recuperar(),
  esquecer: () => mockPareamento.esquecer(),
  atendenteGuardado: () => mockPareamento.atendenteGuardado(),
  guardarAtendente: (...a: unknown[]) => mockPareamento.guardarAtendente(...a),
  esquecerAtendente: () => mockPareamento.esquecerAtendente(),
}));

const mockNucleo = {
  saude: jest.fn(),
  mesas: jest.fn(),
  cardapio: jest.fn(),
  fotosDoCardapio: jest.fn(),
  funcionariosDoConsumo: jest.fn(),
};

jest.mock('../nucleo', () => ({
  ...jest.requireActual('../nucleo'),
  saude: (...a: unknown[]) => mockNucleo.saude(...a),
  mesas: (...a: unknown[]) => mockNucleo.mesas(...a),
  cardapio: (...a: unknown[]) => mockNucleo.cardapio(...a),
  // Núcleo sem vitrine (404): o totem cai no cardápio por categorias.
  vitrineTotem: () => Promise.resolve(null),
  fonteDaFotoTotem: () => null,
  fotosDoCardapio: (...a: unknown[]) => mockNucleo.fotosDoCardapio(...a),
  funcionariosDoConsumo: (...a: unknown[]) => mockNucleo.funcionariosDoConsumo(...a),
}));

const URL_DO_PDV = 'http://192.168.0.12:8000';

const EQUIPE = [
  { id: 5, nome: 'Ana', cargo: null },
  { id: 3, nome: 'Bia', cargo: 'Caixa' },
  { id: 7, nome: 'Zé', cargo: 'Garçom' },
];

/** Aparelho que já estava pareado como atendente, com ou sem escolha guardada. */
function jaPareado(escolhido: { id: number; nome: string } | null) {
  mockPapel.papelGuardado.mockResolvedValue('atendente');
  mockPareamento.recuperar.mockResolvedValue({ conexao: { url: URL_DO_PDV, token: 'tok-antigo' } });
  mockPareamento.atendenteGuardado.mockResolvedValue(escolhido);
}

async function parearAMao(papel: 'Atendente' | 'Totem' = 'Atendente') {
  await fireEvent.press(await screen.findByLabelText('Digitar à mão'));
  await fireEvent.changeText(screen.getByPlaceholderText('192.168.0.12:8000'), '192.168.0.12:8000');
  await fireEvent.changeText(screen.getByPlaceholderText('Código do pareamento'), 'tok-abc');
  if (papel === 'Totem') await fireEvent.press(screen.getByText('Totem'));
  await fireEvent.press(screen.getByLabelText('Continuar'));
}

beforeEach(() => {
  jest.clearAllMocks();
  // Já escolheu ser atendente, nunca pareou: abre na tela do QR.
  mockPapel.papelGuardado.mockResolvedValue('atendente');
  mockPapel.guardarPapel.mockResolvedValue(undefined);
  mockPapel.esquecerPapel.mockResolvedValue(undefined);
  mockPareamento.recuperar.mockResolvedValue(null);
  mockPareamento.guardar.mockResolvedValue(undefined);
  mockPareamento.esquecer.mockResolvedValue(undefined);
  mockPareamento.atendenteGuardado.mockResolvedValue(null);
  mockPareamento.guardarAtendente.mockResolvedValue(undefined);
  mockPareamento.esquecerAtendente.mockResolvedValue(undefined);
  mockNucleo.saude.mockResolvedValue({
    versao_contrato: 1,
    loja: 'Scooby Lanches',
    pareado: true,
    caixa_aberto: true,
  });
  mockNucleo.mesas.mockResolvedValue({
    versao_contrato: 1,
    mesas: [{ id: 1, numero: 1, status: 'LIVRE', comanda_id: null, total: '0.00' }],
  });
  mockNucleo.cardapio.mockResolvedValue({
    versao_contrato: 1,
    categorias: [{ id: 1, nome: 'Lanches', subcategorias: [] }],
    produtos: [],
  });
  mockNucleo.fotosDoCardapio.mockResolvedValue({ versao_contrato: 1, fotos: {} });
  mockNucleo.funcionariosDoConsumo.mockResolvedValue({ versao_contrato: 1, funcionarios: EQUIPE });
});

describe('depois de parear', () => {
  it('como atendente: pergunta quem está atendendo antes do salão', async () => {
    await render(<App />);
    await parearAMao();

    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect(screen.queryByText('Salão')).toBeNull();
    expect(mockNucleo.funcionariosDoConsumo).toHaveBeenCalledWith({ url: URL_DO_PDV, token: 'tok-abc' });

    await fireEvent.press(await screen.findByLabelText('Zé, Garçom'));

    expect(await screen.findByText('Salão')).toBeTruthy();
    expect(screen.getByText('Atendente: Zé')).toBeTruthy();
    expect(mockPareamento.guardarAtendente).toHaveBeenCalledWith({ id: 7, nome: 'Zé' });
  });

  it('como totem: não passa pela escolha', async () => {
    await render(<App />);
    await parearAMao('Totem');

    expect(await screen.findByText('Onde você prefere comer?')).toBeTruthy();
    expect(mockNucleo.funcionariosDoConsumo).not.toHaveBeenCalled();
    expect(screen.queryByText('Quem está atendendo?')).toBeNull();
  });
});

describe('na abertura', () => {
  it('pareado antes desta versão e sem escolha guardada: vai para a escolha antes do salão', async () => {
    jaPareado(null);
    await render(<App />);

    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect(screen.queryByText('Salão')).toBeNull();
    expect(mockNucleo.mesas).not.toHaveBeenCalled();

    await fireEvent.press(await screen.findByLabelText('Bia, Caixa'));

    expect(await screen.findByText('Atendente: Bia')).toBeTruthy();
  });

  it('com a escolha guardada: direto no salão, com o nome no topo e sem perguntar', async () => {
    jaPareado({ id: 3, nome: 'Bia' });
    await render(<App />);

    expect(await screen.findByText('Salão')).toBeTruthy();
    expect(screen.getByText('Atendente: Bia')).toBeTruthy();
    expect(mockNucleo.funcionariosDoConsumo).not.toHaveBeenCalled();
  });
});

describe('trocar e desparear', () => {
  it('"trocar" volta à lista, com quem atende marcado, e guarda a nova escolha', async () => {
    jaPareado({ id: 3, nome: 'Bia' });
    await render(<App />);
    await screen.findByText('Salão');

    await fireEvent.press(screen.getByLabelText('Trocar quem está atendendo'));

    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect((await screen.findByLabelText('Bia, Caixa')).props.accessibilityState).toEqual({
      selected: true,
    });

    await fireEvent.press(screen.getByLabelText('Zé, Garçom'));

    expect(await screen.findByText('Atendente: Zé')).toBeTruthy();
    expect(mockPareamento.guardarAtendente).toHaveBeenCalledWith({ id: 7, nome: 'Zé' });
  });

  it('desconectar esquece o pareamento, e o próximo pareamento pergunta de novo', async () => {
    jaPareado({ id: 3, nome: 'Bia' });
    await render(<App />);
    await screen.findByText('Salão');

    await fireEvent.press(screen.getByLabelText('Desconectar deste caixa'));

    expect(await screen.findByText('Conectar ao caixa')).toBeTruthy();
    expect(mockPareamento.esquecer).toHaveBeenCalled();

    await parearAMao();

    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect(screen.queryByText('Atendente: Bia')).toBeNull();
  });

  it('presa na escolha (caixa fora do ar), "Desconectar deste caixa" leva de volta ao QR', async () => {
    jaPareado(null);
    const { FalhaDoNucleo } = jest.requireActual('../nucleo');
    mockNucleo.funcionariosDoConsumo.mockRejectedValue(
      new FalhaDoNucleo('SEM_REDE', 'Não foi possível falar com o caixa.'),
    );
    await render(<App />);
    expect(await screen.findByText('Não foi possível falar com o caixa.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Desconectar deste caixa'));

    expect(await screen.findByText('Conectar ao caixa')).toBeTruthy();
    expect(mockPareamento.esquecer).toHaveBeenCalled();
  });
});

it('token caído na escolha volta ao QR, como nas outras telas', async () => {
  jaPareado(null);
  const { FalhaDoNucleo } = jest.requireActual('../nucleo');
  mockNucleo.funcionariosDoConsumo.mockRejectedValue(
    new FalhaDoNucleo('TOKEN', 'Este aparelho não está pareado.', 'NaoAutorizadoError'),
  );
  await render(<App />);

  expect(await screen.findByText('Conectar ao caixa')).toBeTruthy();
  await waitFor(() => expect(mockPareamento.esquecer).toHaveBeenCalled());
});

describe('o pedido leva quem está atendendo', () => {
  const fetchOriginal = globalThis.fetch;
  const PRODUTO = {
    id: 88,
    nome: 'Podrão Simples',
    preco: '12.00',
    descricao: null,
    categoria_id: 1,
    subcategoria_id: null,
    is_combo: false,
  };

  /** O `POST /pedidos` vai pelo `nucleo.ts` de verdade; só o `fetch` é falso. */
  function fingirPostDePedidos() {
    const espiao = jest.fn<Promise<Response>, [string, RequestInit]>(async () => ({
      ok: true,
      status: 201,
      json: async () => ({
        versao_contrato: 1,
        comanda_id: 41,
        origem: 'MESA',
        itens_lancados: 1,
        total: '12.00',
        impressao: { sucesso: true, enfileirado: false, mensagem: null },
      }),
    }) as Response);
    (globalThis as { fetch: unknown }).fetch = espiao;
    return espiao;
  }

  function corpoDoPedido(espiao: ReturnType<typeof fingirPostDePedidos>, chamada = 0) {
    const [url, opcoes] = espiao.mock.calls[chamada];
    expect(url).toBe(`${URL_DO_PDV}/api/v1/pedidos`);
    expect(opcoes.method).toBe('POST');
    return JSON.parse(opcoes.body as string);
  }

  async function lancarUmPodraoNaMesa1() {
    await fireEvent.press(await screen.findByLabelText('Mesa 1, livre'));
    await fireEvent.press(await screen.findByLabelText(/^Adicionar Podrão Simples/));
    await fireEvent.press(screen.getByLabelText('Enviar 1 item para a produção'));
    expect(await screen.findByText('Pedido enviado')).toBeTruthy();
  }

  beforeEach(() => {
    mockNucleo.cardapio.mockResolvedValue({
      versao_contrato: 1,
      categorias: [{ id: 1, nome: 'Lanches', subcategorias: [] }],
      produtos: [PRODUTO],
    });
  });

  afterEach(() => {
    (globalThis as { fetch: unknown }).fetch = fetchOriginal;
  });

  it('o corpo do POST /pedidos leva o funcionario_id escolhido', async () => {
    const espiao = fingirPostDePedidos();
    jaPareado({ id: 7, nome: 'Zé' });
    await render(<App />);

    await lancarUmPodraoNaMesa1();

    expect(espiao).toHaveBeenCalledTimes(1);
    expect(corpoDoPedido(espiao)).toEqual({
      mesa_id: 1,
      funcionario_id: 7,
      chave: expect.any(String),
      itens: [{ produto_id: 88, quantidade: 1, observacao: null }],
    });
  });

  it('depois de "trocar", o pedido seguinte leva o id da nova escolha', async () => {
    const espiao = fingirPostDePedidos();
    jaPareado({ id: 7, nome: 'Zé' });
    await render(<App />);
    await screen.findByText('Salão');

    await fireEvent.press(screen.getByLabelText('Trocar quem está atendendo'));
    await fireEvent.press(await screen.findByLabelText('Bia, Caixa'));
    await screen.findByText('Atendente: Bia');
    await lancarUmPodraoNaMesa1();

    expect(corpoDoPedido(espiao).funcionario_id).toBe(3);
  });

  it('quem atendia foi desativado no PDV: volta à escolha com a mensagem do Núcleo e o pedido não se perde', async () => {
    const MENSAGEM = 'O funcionário Zé está desativado e não pode ser vinculado.';
    const espiao = fingirPostDePedidos();
    // O primeiro envio é recusado como o Núcleo recusa (409 com código próprio).
    espiao.mockImplementationOnce(async () => ({
      ok: false,
      status: 409,
      json: async () => ({ erro: 'AtendenteIndisponivelError', mensagem: MENSAGEM, codigo: 'AtendenteIndisponivelError' }),
    }) as Response);
    jaPareado({ id: 7, nome: 'Zé' });
    await render(<App />);
    // A lista relida depois da recusa já não traz o Zé.
    mockNucleo.funcionariosDoConsumo.mockResolvedValue({
      versao_contrato: 1,
      funcionarios: EQUIPE.filter((f) => f.id !== 7),
    });

    await fireEvent.press(await screen.findByLabelText('Mesa 1, livre'));
    await fireEvent.press(await screen.findByLabelText(/^Adicionar Podrão Simples/));
    await fireEvent.press(screen.getByLabelText(/^Aumentar Podrão Simples/));
    await fireEvent.press(screen.getByLabelText('Enviar 2 itens para a produção'));

    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect(screen.getByText(MENSAGEM)).toBeTruthy();
    expect(
      screen.getByText('O pedido não foi enviado e continua anotado. Escolha quem está atendendo para enviá-lo.'),
    ).toBeTruthy();
    expect(screen.queryByText('Pedido enviado')).toBeNull();
    // A escolha recusada sai da gaveta: reabrir o app pergunta de novo.
    expect(mockPareamento.esquecerAtendente).toHaveBeenCalled();
    expect(await screen.findByLabelText('Bia, Caixa')).toBeTruthy();
    expect(screen.queryByLabelText('Zé, Garçom')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Bia, Caixa'));

    // De volta à mesa, com o pedido ainda anotado, para reenviar.
    expect(await screen.findByText('Mesa 1')).toBeTruthy();
    expect(mockPareamento.guardarAtendente).toHaveBeenCalledWith({ id: 3, nome: 'Bia' });
    await fireEvent.press(screen.getByLabelText('Enviar 2 itens para a produção'));

    expect(await screen.findByText('Pedido enviado')).toBeTruthy();
    expect(espiao).toHaveBeenCalledTimes(2);
    expect(corpoDoPedido(espiao, 1)).toEqual({
      mesa_id: 1,
      funcionario_id: 3,
      chave: expect.any(String),
      itens: [{ produto_id: 88, quantidade: 2, observacao: null }],
    });
  });

  it('outra recusa do Núcleo (sem caixa aberto) continua na mesa, como antes', async () => {
    const espiao = fingirPostDePedidos();
    espiao.mockImplementationOnce(async () => ({
      ok: false,
      status: 409,
      json: async () => ({
        erro: 'RegraDeNegocioError',
        mensagem: 'Não há caixa aberto. Abra o caixa antes de iniciar uma comanda.',
        codigo: 'RegraDeNegocioError',
      }),
    }) as Response);
    jaPareado({ id: 7, nome: 'Zé' });
    await render(<App />);

    await fireEvent.press(await screen.findByLabelText('Mesa 1, livre'));
    await fireEvent.press(await screen.findByLabelText(/^Adicionar Podrão Simples/));
    await fireEvent.press(screen.getByLabelText('Enviar 1 item para a produção'));

    expect(
      await screen.findByText('Não há caixa aberto. Abra o caixa antes de iniciar uma comanda.'),
    ).toBeTruthy();
    expect(screen.queryByText('Quem está atendendo?')).toBeNull();
    expect(mockPareamento.esquecerAtendente).not.toHaveBeenCalled();
  });
});
