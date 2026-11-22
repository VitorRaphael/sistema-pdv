/**
 * A tela "Receber pagamento" MONTADA (2026-11-07). Cobre o que só se vê
 * desenhando: nenhuma forma escolhida de saída, o botão que só liga com forma e
 * valor, o consumo que exige quem consumiu E assinatura, o pagamento parcial
 * que fica na tela sem papel, e o recibo que o garçom lê (ou o âmbar de quando
 * não saiu) ao quitar.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ContaParaPagamento } from '../contrato';
import { FalhaDoNucleo } from '../nucleo';
import { PagamentoTela, filtrarValorDigitado } from '../telas/PagamentoTela';

jest.mock('expo-crypto', () => {
  let n = 0;
  return {
    randomUUID: () => `uuid-pagamento-${++n}`,
  };
});

const mockNucleo = {
  fotosDoCardapio: jest.fn(),
  contaParaPagamento: jest.fn(),
  funcionariosDoConsumo: jest.fn(),
  registrarPagamento: jest.fn(),
};

jest.mock('../nucleo', () => ({
  ...jest.requireActual('../nucleo'),
  fotosDoCardapio: (...a: unknown[]) => mockNucleo.fotosDoCardapio(...a),
  contaParaPagamento: (...a: unknown[]) => mockNucleo.contaParaPagamento(...a),
  funcionariosDoConsumo: (...a: unknown[]) => mockNucleo.funcionariosDoConsumo(...a),
  registrarPagamento: (...a: unknown[]) => mockNucleo.registrarPagamento(...a),
}));

// O quadro de assinatura precisa de gesto e medida reais; aqui ele é substituído
// por um botão que entrega um traço pronto (a lógica do traço tem teste próprio).
jest.mock('../telas/AssinaturaPad', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    AssinaturaPad: ({ aoMudar }: { aoMudar: (json: string | null) => void }) => (
      <Pressable accessibilityLabel="Assinar" onPress={() => aoMudar('{"v":1,"w":300,"h":150,"tracos":[]}')}>
        <Text>assinar</Text>
      </Pressable>
    ),
  };
});

const CONEXAO = { url: 'http://192.168.0.12:8000', token: 'abc' };

const CONTA: ContaParaPagamento = {
  versao_contrato: 1,
  comanda_id: 48,
  status: 'EM_CONFERENCIA',
  mesa_numero: 48,
  atendente: null,
  itens: [
    { produto_id: 7, quantidade: 2, descricao: 'Aipim Frito', valor: '40.00' },
    { produto_id: 9, quantidade: 1, descricao: 'Adicional - Banana', valor: '4.00' },
  ],
  total: '44.00',
  total_pago: '0.00',
  restante: '44.00',
  por_pessoa: ['44.00', '22.00', '14.67', '11.00', '8.80', '7.34'],
};

const QUITOU = (extra = {}) => ({
  versao_contrato: 1,
  comanda_id: 48,
  total_conta: '44.00',
  total_pago: '44.00',
  restante: '0.00',
  troco: null,
  comanda_fechada: true,
  impressao: { sucesso: true, enfileirado: false, mensagem: null },
  ...extra,
});

async function montar(extra = {}) {
  const props = {
    conexao: CONEXAO,
    comandaId: 48,
    numeroDaMesa: 48,
    avisoDaPreConta: null,
    aoVoltar: jest.fn(),
    aoConcluir: jest.fn(),
    aoMudar: jest.fn(),
    aoFalhar: jest.fn(),
    ...extra,
  };
  await render(<PagamentoTela {...props} />);
  await screen.findByText('Total da conta');
  return props;
}

const registrar = () => screen.getByLabelText('Registrar pagamento');

beforeEach(() => {
  jest.clearAllMocks();
  mockNucleo.fotosDoCardapio.mockResolvedValue({ versao_contrato: 1, fotos: {} });
  mockNucleo.contaParaPagamento.mockResolvedValue(CONTA);
  mockNucleo.funcionariosDoConsumo.mockResolvedValue({
    versao_contrato: 1,
    funcionarios: [{ id: 3, nome: 'Ana' }],
  });
});

describe('a conta na tela', () => {
  it('mostra o consumo e o total como vieram, com o valor recebido já no que falta', async () => {
    await montar();

    expect(screen.getByText(/Aipim Frito/)).toBeTruthy();
    // O total e o "por pessoa (1)" mostram o mesmo valor, como veio do Núcleo.
    expect(screen.getAllByText('R$ 44.00')).toHaveLength(2);
    expect(screen.getByLabelText('Valor recebido').props.value).toBe('44,00');
  });

  it('"dividir" só escolhe qual valor já calculado mostrar', async () => {
    await montar();
    expect(screen.getByText('Por pessoa (1)')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Dividir por 3'));

    expect(screen.getByText('Por pessoa (3)')).toBeTruthy();
    expect(screen.getByText('R$ 14.67')).toBeTruthy();
  });

  it('o aviso âmbar da pré-conta que não saiu aparece', async () => {
    await montar({ avisoDaPreConta: 'Conta fechada, mas a pré-conta não saiu.' });

    expect(screen.getByText(/pré-conta não saiu/)).toBeTruthy();
  });

  it('"Voltar à mesa" devolve a conta, que continua em conferência', async () => {
    const props = await montar();

    await fireEvent.press(screen.getByLabelText('Voltar à mesa'));

    expect(props.aoVoltar).toHaveBeenCalled();
  });
});

describe('registrar o pagamento', () => {
  it('nenhuma forma vem escolhida: o botão só liga depois de escolher', async () => {
    await montar();
    expect(registrar().props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(screen.getByLabelText('Pix'));

    expect(registrar().props.accessibilityState.disabled).toBe(false);
  });

  it('quitou: manda forma e valor em texto, mostra a mesa fechada e o recibo enviado', async () => {
    mockNucleo.registrarPagamento.mockResolvedValue(QUITOU());
    const props = await montar();

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(registrar());

    await waitFor(() =>
      expect(mockNucleo.registrarPagamento).toHaveBeenCalledWith(CONEXAO, 48, {
        forma: 'PIX',
        valor: '44,00',
        funcionario_id: null,
        assinatura: null,
        chave: expect.any(String),
      }),
    );
    expect(await screen.findByText('Mesa 48 fechada')).toBeTruthy();
    expect(screen.getByText(/Recibo de pagamento enviado/)).toBeTruthy();
    expect(props.aoMudar).toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Voltar ao salão'));
    expect(props.aoConcluir).toHaveBeenCalled();
  });

  it('reenvio após falha usa a mesma chave de idempotência', async () => {
    mockNucleo.registrarPagamento
      .mockRejectedValueOnce(new FalhaDoNucleo('SEM_REDE', 'Sem conexão.'))
      .mockResolvedValueOnce(QUITOU());
    await montar();

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(registrar());
    await waitFor(() => expect(mockNucleo.registrarPagamento).toHaveBeenCalledTimes(1));

    await fireEvent.press(registrar());
    await waitFor(() => expect(mockNucleo.registrarPagamento).toHaveBeenCalledTimes(2));

    const chave1 = mockNucleo.registrarPagamento.mock.calls[0][2].chave;
    const chave2 = mockNucleo.registrarPagamento.mock.calls[1][2].chave;
    expect(typeof chave1).toBe('string');
    expect(chave2).toBe(chave1);
  });

  it('falha, troca de forma e reenvio usam a mesma chave de idempotência', async () => {
    mockNucleo.registrarPagamento
      .mockRejectedValueOnce(new FalhaDoNucleo('SEM_REDE', 'Sem conexão.'))
      .mockResolvedValueOnce(QUITOU());
    await montar();

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(registrar());
    await waitFor(() => expect(mockNucleo.registrarPagamento).toHaveBeenCalledTimes(1));

    await fireEvent.press(screen.getByLabelText('Débito'));
    await fireEvent.press(registrar());
    await waitFor(() => expect(mockNucleo.registrarPagamento).toHaveBeenCalledTimes(2));

    const chave1 = mockNucleo.registrarPagamento.mock.calls[0][2].chave;
    const chave2 = mockNucleo.registrarPagamento.mock.calls[1][2].chave;
    expect(chave2).toBe(chave1);
  });

  it('dinheiro acima da conta mostra o troco que o Núcleo calculou', async () => {
    mockNucleo.registrarPagamento.mockResolvedValue(QUITOU({ troco: '6.00' }));
    await montar();

    await fireEvent.press(screen.getByLabelText('Dinheiro'));
    await fireEvent.changeText(screen.getByLabelText('Valor recebido'), '50');
    await fireEvent.press(registrar());

    expect(await screen.findByText('R$ 6.00')).toBeTruthy();
    expect(mockNucleo.registrarPagamento.mock.calls[0][2].valor).toBe('50');
  });

  it('recibo que não saiu é âmbar: o dinheiro entrou, avisa o caixa e não oferece tentar de novo', async () => {
    mockNucleo.registrarPagamento.mockResolvedValue(
      QUITOU({ impressao: { sucesso: false, enfileirado: true, mensagem: 'Impressora fora do ar.' } }),
    );
    await montar();

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(registrar());

    expect(await screen.findByText(/recibo não saiu/)).toBeTruthy();
    expect(screen.getByText(/Impressora fora do ar/)).toBeTruthy();
    expect(screen.queryByText(/tentar de novo/i)).toBeNull();
    expect(screen.queryByText(/Recibo de pagamento enviado/)).toBeNull();
  });

  it('pagamento parcial fica na tela com o que falta, relê a conta e não imprime nada', async () => {
    mockNucleo.registrarPagamento.mockResolvedValue(
      QUITOU({ total_pago: '10.00', restante: '34.00', comanda_fechada: false, impressao: null }),
    );
    mockNucleo.contaParaPagamento
      .mockResolvedValueOnce(CONTA)
      .mockResolvedValueOnce({ ...CONTA, total_pago: '10.00', restante: '34.00' });
    await montar();

    await fireEvent.press(screen.getByLabelText('Dinheiro'));
    await fireEvent.changeText(screen.getByLabelText('Valor recebido'), '10,00');
    await fireEvent.press(registrar());

    expect(await screen.findByText('Recebido R$ 10.00. Falta R$ 34.00.')).toBeTruthy();
    expect(screen.queryByText('Mesa 48 fechada')).toBeNull();
    // O campo já volta com o que falta, e a forma volta a ficar sem escolha.
    await waitFor(() => expect(screen.getByLabelText('Valor recebido').props.value).toBe('34,00'));
    expect(registrar().props.accessibilityState.disabled).toBe(true);
  });

  it('o segundo toque, com o primeiro ainda em voo, não manda um segundo pagamento', async () => {
    let terminar: (v: unknown) => void = () => undefined;
    mockNucleo.registrarPagamento.mockReturnValue(new Promise((r) => (terminar = r)));
    await montar();
    await fireEvent.press(screen.getByLabelText('Pix'));

    await fireEvent.press(registrar());
    await fireEvent.press(registrar());

    expect(mockNucleo.registrarPagamento).toHaveBeenCalledTimes(1);
    terminar(QUITOU());
    await screen.findByText('Mesa 48 fechada');
  });

  it('recusa do Núcleo aparece na tela e a conta não fecha', async () => {
    mockNucleo.registrarPagamento.mockRejectedValue(
      new FalhaDoNucleo('REGRA', 'O valor de R$ 50.00 passa do que falta receber.'),
    );
    const props = await montar();

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(registrar());

    expect(await screen.findByText(/passa do que falta receber/)).toBeTruthy();
    expect(screen.queryByText('Mesa 48 fechada')).toBeNull();
    expect(props.aoFalhar).not.toHaveBeenCalled();
  });

  it('token caído vai para o App, não para a tela', async () => {
    mockNucleo.registrarPagamento.mockRejectedValue(new FalhaDoNucleo('TOKEN', 'Aparelho não pareado.'));
    const props = await montar();

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(registrar());

    await waitFor(() => expect(props.aoFalhar).toHaveBeenCalled());
  });
});

describe('consumo de funcionário', () => {
  it('exige quem consumiu E a assinatura, e manda os dois', async () => {
    mockNucleo.registrarPagamento.mockResolvedValue(QUITOU());
    await montar();

    await fireEvent.press(screen.getByLabelText('Consumo'));
    expect(registrar().props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(await screen.findByLabelText('Funcionário Ana'));
    expect(registrar().props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(screen.getByLabelText('Assinar'));
    expect(registrar().props.accessibilityState.disabled).toBe(false);

    await fireEvent.press(registrar());
    await waitFor(() =>
      expect(mockNucleo.registrarPagamento).toHaveBeenCalledWith(CONEXAO, 48, {
        forma: 'CONSUMO_INTERNO',
        valor: '44,00',
        funcionario_id: 3,
        assinatura: '{"v":1,"w":300,"h":150,"tracos":[]}',
        chave: expect.any(String),
      }),
    );
  });

  it('trocar de forma descarta o funcionário e a assinatura: ela é de UMA retirada', async () => {
    await montar();
    await fireEvent.press(screen.getByLabelText('Consumo'));
    await fireEvent.press(await screen.findByLabelText('Funcionário Ana'));
    await fireEvent.press(screen.getByLabelText('Assinar'));

    await fireEvent.press(screen.getByLabelText('Pix'));
    await fireEvent.press(screen.getByLabelText('Consumo'));

    expect(registrar().props.accessibilityState.disabled).toBe(true);
  });

  it('com o `cargo` na resposta (B2.2), a lista continua a do Núcleo: mesma ordem, só o nome', async () => {
    // A escolha de quem atende agrupa por cargo; quem consome, não. O campo
    // novo não pode mexer nesta tela.
    mockNucleo.funcionariosDoConsumo.mockResolvedValue({
      versao_contrato: 1,
      funcionarios: [
        { id: 5, nome: 'Ana', cargo: null },
        { id: 3, nome: 'Bia', cargo: 'Caixa' },
        { id: 7, nome: 'Zé', cargo: 'Garçom' },
      ],
    });
    await montar();

    await fireEvent.press(screen.getByLabelText('Consumo'));
    await screen.findByLabelText('Funcionário Ana');

    expect(screen.getAllByLabelText(/^Funcionário /).map((p) => p.props.accessibilityLabel)).toEqual([
      'Funcionário Ana',
      'Funcionário Bia',
      'Funcionário Zé',
    ]);
    expect(screen.queryByText('Garçom')).toBeNull();
    expect(screen.queryByText('Caixa')).toBeNull();
  });
});

describe('o campo de valor', () => {
  it.each([
    ['44,00', '44,00'],
    ['44.5', '44,5'],
    ['abc12', '12'],
    ['1,234', '1,23'],
    ['1,2,3', '1,23'],
  ])('"%s" vira "%s"', (digitado, esperado) => {
    expect(filtrarValorDigitado(digitado)).toBe(esperado);
  });
});
