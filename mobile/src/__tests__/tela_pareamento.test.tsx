/**
 * Testes da tela de pareamento manual integrada ao App:
 * - Padrão ("Atendente") grava papel `'atendente'` e abre o salão do atendente.
 * - Selecionar "Totem" grava papel `'totem'` e abre o fluxo do totem.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import App from '../../App';

jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: false, canAskAgain: true }, jest.fn()],
}));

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
};

jest.mock('../pareamento', () => ({
  ...jest.requireActual('../pareamento'),
  guardar: (...a: unknown[]) => mockPareamento.guardar(...a),
  recuperar: () => mockPareamento.recuperar(),
  esquecer: () => mockPareamento.esquecer(),
}));

const mockNucleo = {
  saude: jest.fn(),
  mesas: jest.fn(),
  cardapio: jest.fn(),
  fotosDoCardapio: jest.fn(),
};

jest.mock('../nucleo', () => ({
  ...jest.requireActual('../nucleo'),
  saude: (...a: unknown[]) => mockNucleo.saude(...a),
  mesas: (...a: unknown[]) => mockNucleo.mesas(...a),
  cardapio: (...a: unknown[]) => mockNucleo.cardapio(...a),
  fotosDoCardapio: (...a: unknown[]) => mockNucleo.fotosDoCardapio(...a),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPapel.papelGuardado.mockResolvedValue('atendente');
  mockPapel.guardarPapel.mockResolvedValue(undefined);
  mockPareamento.recuperar.mockResolvedValue(null);
  mockPareamento.guardar.mockResolvedValue(undefined);
  mockNucleo.saude.mockResolvedValue({
    versao_contrato: 1,
    loja: 'Scooby Lanches',
    pareado: true,
    caixa_aberto: true,
  });
  mockNucleo.mesas.mockResolvedValue({
    versao_contrato: 1,
    mesas: [
      { id: 1, numero: 1, status: 'LIVRE', comanda_id: null, total: null },
    ],
  });
  mockNucleo.cardapio.mockResolvedValue({
    versao_contrato: 1,
    categorias: [{ id: 1, nome: 'Lanches', subcategorias: [] }],
    produtos: [],
  });
  mockNucleo.fotosDoCardapio.mockResolvedValue({ versao_contrato: 1, fotos: {} });
});

describe('PareamentoTela — Digitar à mão com seletor Atendente | Totem', () => {
  it('mantém Atendente como padrão e abre o fluxo do atendente', async () => {
    await render(<App />);

    await fireEvent.press(await screen.findByLabelText('Digitar à mão'));
    await fireEvent.changeText(screen.getByPlaceholderText('192.168.0.12:8000'), '192.168.0.12:8000');
    await fireEvent.changeText(screen.getByPlaceholderText('Código do pareamento'), 'tok-abc');
    await fireEvent.press(screen.getByLabelText('Continuar'));

    expect(await screen.findByText('Salão')).toBeTruthy();
    expect(mockPapel.guardarPapel).toHaveBeenCalledWith('atendente');
    expect(mockPareamento.guardar).toHaveBeenCalledWith({
      conexao: { url: 'http://192.168.0.12:8000', token: 'tok-abc' },
      papel: 'atendente',
    });
    // Duas vezes: uma para conferir o token no pareamento (B2.1), outra do salão.
    expect(mockNucleo.mesas).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Qual é o seu nome?')).toBeNull();
  });

  it('parear à mão como Totem grava papel totem e abre o fluxo do totem', async () => {
    await render(<App />);

    await fireEvent.press(await screen.findByLabelText('Digitar à mão'));
    await fireEvent.changeText(screen.getByPlaceholderText('192.168.0.12:8000'), '192.168.0.12:8000');
    await fireEvent.changeText(screen.getByPlaceholderText('Código do pareamento'), 'tok-totem');
    await fireEvent.press(screen.getByText('Totem'));
    await fireEvent.press(screen.getByLabelText('Continuar'));

    expect(await screen.findByText('Qual é o seu nome?')).toBeTruthy();
    expect(mockPapel.guardarPapel).toHaveBeenCalledWith('totem');
    expect(mockPareamento.guardar).toHaveBeenCalledWith({
      conexao: { url: 'http://192.168.0.12:8000', token: 'tok-totem' },
      papel: 'totem',
    });
    expect(mockNucleo.mesas).not.toHaveBeenCalled();
  });
});
