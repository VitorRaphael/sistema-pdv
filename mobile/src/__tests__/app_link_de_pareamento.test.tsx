/**
 * O QR lido pela câmera do próprio celular (B2.1).
 *
 * O PDV diz "aponte a câmera do celular"; a câmera do Android abre o
 * `gestorcomercial://parear?...` como link. Sem o esquema registrado no
 * `app.json` e sem o App tratar o link de entrada, nada abria. Aqui: o
 * esquema bate com o prefixo que `lerQr` entende, o link entra com o app
 * fechado (`getInitialURL`) e aberto (evento `url`) e vai pelo mesmo caminho
 * da câmera do app (`lerQr` + conferência do token), e trocar de papel pede
 * confirmação.
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, AlertButton, Linking } from 'react-native';

import App from '../../App';
import appJson from '../../app.json';

/** O leitor do sistema: o teste dispara a leitura por `mockLerNaCamera`. */
let mockLerNaCamera: ((leitura: { data: string }) => void) | null = null;

jest.mock('expo-camera', () => {
  const CameraView = () => null;
  CameraView.launchScanner = jest.fn().mockResolvedValue(undefined);
  CameraView.onModernBarcodeScanned = (f: (leitura: { data: string }) => void) => {
    mockLerNaCamera = f;
    return { remove: jest.fn() };
  };
  return { CameraView, useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()] };
});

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
};

jest.mock('../pareamento', () => ({
  ...jest.requireActual('../pareamento'),
  guardar: (...a: unknown[]) => mockPareamento.guardar(...a),
  recuperar: () => mockPareamento.recuperar(),
  esquecer: () => mockPareamento.esquecer(),
  atendenteGuardado: () => mockPareamento.atendenteGuardado(),
  guardarAtendente: (...a: unknown[]) => mockPareamento.guardarAtendente(...a),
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
const LINK_ATENDENTE = `gestorcomercial://parear?v=1&url=${URL_DO_PDV}&token=tok-link`;
const LINK_TOTEM = `gestorcomercial://parear?v=1&papel=totem&url=${URL_DO_PDV}&token=tok-totem`;
const LINK_OUTRO_CAIXA = 'gestorcomercial://parear?v=1&url=http://192.168.0.40:8001&token=tok-novo';

/** O ouvinte que o App pendurou em `Linking.addEventListener('url', ...)`. */
let ouvinteDoLink: ((evento: { url: string }) => void) | null = null;

function linkComOAppFechado(url: string | null) {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(url);
}

async function linkComOAppAberto(url: string) {
  await waitFor(() => expect(ouvinteDoLink).not.toBeNull());
  await act(async () => {
    ouvinteDoLink!({ url });
  });
}

/** Aparelho que já está pareado e abre direto no salão (ou no totem). */
function jaPareadoComo(papel: 'atendente' | 'totem') {
  mockPapel.papelGuardado.mockResolvedValue(papel);
  mockPareamento.recuperar.mockResolvedValue({
    conexao: { url: URL_DO_PDV, token: 'tok-antigo' },
  });
  // B2.2: com quem atende já escolhido, senão a abertura pararia na escolha.
  mockPareamento.atendenteGuardado.mockResolvedValue({ id: 7, nome: 'Zé' });
}

beforeEach(() => {
  jest.clearAllMocks();
  ouvinteDoLink = null;
  mockLerNaCamera = null;
  linkComOAppFechado(null);
  jest.spyOn(Linking, 'addEventListener').mockImplementation(((
    _evento: string,
    ouvinte: (evento: { url: string }) => void,
  ) => {
    ouvinteDoLink = ouvinte;
    return { remove: jest.fn() };
  }) as unknown as typeof Linking.addEventListener);
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

  // Aparelho novo: nunca escolheu papel, nunca pareou.
  mockPapel.papelGuardado.mockResolvedValue(null);
  mockPapel.guardarPapel.mockResolvedValue(undefined);
  mockPapel.esquecerPapel.mockResolvedValue(undefined);
  mockPareamento.recuperar.mockResolvedValue(null);
  mockPareamento.guardar.mockResolvedValue(undefined);
  mockPareamento.esquecer.mockResolvedValue(undefined);
  mockNucleo.saude.mockResolvedValue({
    versao_contrato: 1,
    loja: 'Scooby Lanches',
    pareado: true,
    caixa_aberto: true,
  });
  mockNucleo.mesas.mockResolvedValue({
    versao_contrato: 1,
    mesas: [{ id: 1, numero: 1, status: 'LIVRE', comanda_id: null, total: null }],
  });
  mockNucleo.cardapio.mockResolvedValue({
    versao_contrato: 1,
    categorias: [{ id: 1, nome: 'Lanches', subcategorias: [] }],
    produtos: [],
  });
  mockNucleo.fotosDoCardapio.mockResolvedValue({ versao_contrato: 1, fotos: {} });
  // B2.2: depois de parear como atendente vem "Quem está atendendo?".
  mockPareamento.atendenteGuardado.mockResolvedValue(null);
  mockPareamento.guardarAtendente.mockResolvedValue(undefined);
  mockNucleo.funcionariosDoConsumo.mockResolvedValue({
    versao_contrato: 1,
    funcionarios: [{ id: 7, nome: 'Zé', cargo: 'Garçom' }],
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Toca um botão do `Alert.alert` que o App abriu. */
async function tocarNoAlerta(rotulo: string) {
  const chamada = (Alert.alert as jest.Mock).mock.calls[0];
  const botoes = chamada[2] as AlertButton[];
  const botao = botoes.find((b) => b.text === rotulo);
  expect(botao).toBeDefined();
  await act(async () => {
    botao!.onPress?.();
  });
}

describe('app.json registra o esquema do QR', () => {
  it('o scheme é o mesmo prefixo que lerQr entende', () => {
    expect(appJson.expo).toHaveProperty('scheme', 'gestorcomercial');
    expect(LINK_ATENDENTE.startsWith(`${(appJson.expo as { scheme?: string }).scheme}://parear`)).toBe(true);
  });
});

describe('link de pareamento com o app fechado (getInitialURL)', () => {
  it('aparelho novo pareia como atendente pelo mesmo caminho da câmera', async () => {
    linkComOAppFechado(LINK_ATENDENTE);
    await render(<App />);

    // Pareado como atendente, a porta do salão é "Quem está atendendo?" (B2.2).
    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect(mockPareamento.guardar).toHaveBeenCalledWith({
      conexao: { url: URL_DO_PDV, token: 'tok-link' },
      papel: 'atendente',
    });
    expect(mockPapel.guardarPapel).toHaveBeenCalledWith('atendente');
    // O token foi conferido na rota do papel antes de ser gravado.
    expect(mockNucleo.mesas).toHaveBeenCalledWith({ url: URL_DO_PDV, token: 'tok-link' });
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('link do sistema apontando para fora da rede: avisa e não muda nada (ajuste de segurança)', async () => {
    jaPareadoComo('atendente');
    linkComOAppFechado('gestorcomercial://parear?v=1&url=http://203.0.113.9:8000&token=tok-falso');
    await render(<App />);

    expect(await screen.findByText('Salão')).toBeTruthy();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(
      'Este código não aponta para um caixa da rede do food truck.',
    );
    // Só o aviso: nenhum botão que troque o caixa.
    expect((Alert.alert as jest.Mock).mock.calls[0][2]).toBeUndefined();
    expect(mockPareamento.guardar).not.toHaveBeenCalled();
    // A única chamada de /mesas é a do salão: o endereço falso não foi contatado.
    expect(mockNucleo.mesas).toHaveBeenCalledTimes(1);
  });

  it('link que não é de pareamento é ignorado', async () => {
    linkComOAppFechado('exp://192.168.0.5:8081');
    await render(<App />);

    expect(await screen.findByText('Quem está usando este aparelho?')).toBeTruthy();
    expect(mockPareamento.guardar).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe('link de pareamento com o app aberto (evento url)', () => {
  it('aparelho novo pareia como totem', async () => {
    await render(<App />);
    expect(await screen.findByText('Quem está usando este aparelho?')).toBeTruthy();

    await linkComOAppAberto(LINK_TOTEM);

    expect(await screen.findByText('Onde você prefere comer?')).toBeTruthy();
    expect(mockPapel.guardarPapel).toHaveBeenCalledWith('totem');
    expect(mockPareamento.guardar).toHaveBeenCalledWith({
      conexao: { url: URL_DO_PDV, token: 'tok-totem' },
      papel: 'totem',
    });
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('pareado com o mesmo papel: pergunta mostrando o endereço novo e, em "Cancelar", nada muda', async () => {
    jaPareadoComo('atendente');
    await render(<App />);
    expect(await screen.findByText('Salão')).toBeTruthy();

    await linkComOAppAberto(LINK_OUTRO_CAIXA);

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe(
      'Trocar o caixa deste aparelho para 192.168.0.40:8001?',
    );
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(
      'Confirme só se o código foi lido na tela do PDV desta loja.',
    );
    await tocarNoAlerta('Cancelar');

    expect(screen.getByText('Salão')).toBeTruthy();
    expect(mockPareamento.guardar).not.toHaveBeenCalled();
    expect(mockPapel.guardarPapel).not.toHaveBeenCalled();
    // A única chamada de /mesas é a do salão: o caixa novo nem foi contatado.
    expect(mockNucleo.mesas).toHaveBeenCalledTimes(1);
  });

  it('pareado com o mesmo papel: em "Trocar", troca o caixa e o token', async () => {
    jaPareadoComo('atendente');
    await render(<App />);
    expect(await screen.findByText('Salão')).toBeTruthy();

    await linkComOAppAberto(LINK_OUTRO_CAIXA);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    await tocarNoAlerta('Trocar');

    await waitFor(() =>
      expect(mockPareamento.guardar).toHaveBeenCalledWith({
        conexao: { url: 'http://192.168.0.40:8001', token: 'tok-novo' },
        papel: 'atendente',
      }),
    );
  });

  it('pareado com outro papel: pergunta antes e, em "Cancelar", não troca nada', async () => {
    jaPareadoComo('atendente');
    await render(<App />);
    expect(await screen.findByText('Salão')).toBeTruthy();

    await linkComOAppAberto(LINK_TOTEM);

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe(
      'Trocar o caixa deste aparelho para 192.168.0.12:8000?',
    );
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(
      'Este aparelho é do atendente e o código lido é do totem.',
    );
    await tocarNoAlerta('Cancelar');

    expect(screen.getByText('Salão')).toBeTruthy();
    expect(mockPareamento.guardar).not.toHaveBeenCalled();
    expect(mockPapel.guardarPapel).not.toHaveBeenCalled();
  });

  it('pareado com outro papel: em "Trocar", pareia com o papel do link', async () => {
    jaPareadoComo('atendente');
    await render(<App />);
    expect(await screen.findByText('Salão')).toBeTruthy();

    await linkComOAppAberto(LINK_TOTEM);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    await tocarNoAlerta('Trocar');

    expect(await screen.findByText('Onde você prefere comer?')).toBeTruthy();
    expect(mockPapel.guardarPapel).toHaveBeenCalledWith('totem');
    expect(mockPareamento.guardar).toHaveBeenCalledWith({
      conexao: { url: URL_DO_PDV, token: 'tok-totem' },
      papel: 'totem',
    });
  });

  it('app do dono: pergunta antes de virar atendente', async () => {
    mockPapel.papelGuardado.mockResolvedValue('dono');
    await render(<App />);
    await waitFor(() => expect(mockPapel.papelGuardado).toHaveBeenCalled());

    await linkComOAppAberto(LINK_ATENDENTE);

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(
      'Este aparelho é do dono e o código lido é do atendente.',
    );
    expect(mockPareamento.guardar).not.toHaveBeenCalled();
  });

  it('link com código antigo num aparelho pareado: mostra o erro e deixa voltar sem trocar', async () => {
    jaPareadoComo('atendente');
    await render(<App />);
    expect(await screen.findByText('Salão')).toBeTruthy();
    const { FalhaDoNucleo } = jest.requireActual('../nucleo');
    mockNucleo.mesas.mockRejectedValueOnce(
      new FalhaDoNucleo('TOKEN', 'Este aparelho não está pareado com o caixa.', 'NaoAutorizadoError'),
    );

    await linkComOAppAberto(LINK_ATENDENTE);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    await tocarNoAlerta('Trocar');

    expect(
      await screen.findByText('Este código é antigo. Gere um novo no PDV e leia de novo.'),
    ).toBeTruthy();
    expect(mockPareamento.guardar).not.toHaveBeenCalled();
    expect(mockPareamento.esquecer).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Voltar sem trocar'));

    expect(await screen.findByText('Salão')).toBeTruthy();
  });

  it('a câmera de dentro do app ("Conectar ao caixa") continua sem confirmação extra', async () => {
    jaPareadoComo('atendente');
    await render(<App />);
    expect(await screen.findByText('Salão')).toBeTruthy();
    const { FalhaDoNucleo } = jest.requireActual('../nucleo');
    mockNucleo.mesas.mockRejectedValueOnce(
      new FalhaDoNucleo('TOKEN', 'Este aparelho não está pareado com o caixa.', 'NaoAutorizadoError'),
    );
    // Um link que não conclui deixa o aparelho pareado na tela "Conectar ao caixa".
    await linkComOAppAberto(LINK_ATENDENTE);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    await tocarNoAlerta('Trocar');
    expect(
      await screen.findByText('Este código é antigo. Gere um novo no PDV e leia de novo.'),
    ).toBeTruthy();

    // Ali, o garçom lê o QR certo com a câmera do próprio app.
    await act(async () => {
      mockLerNaCamera!({ data: LINK_OUTRO_CAIXA });
    });

    // Caixa novo, escolha esquecida: pergunta quem atende antes do salão (B2.2).
    expect(await screen.findByText('Quem está atendendo?')).toBeTruthy();
    expect(mockPareamento.guardar).toHaveBeenCalledWith({
      conexao: { url: 'http://192.168.0.40:8001', token: 'tok-novo' },
      papel: 'atendente',
    });
    // Só a pergunta do link de fora; a câmera do app não perguntou nada.
    expect(Alert.alert).toHaveBeenCalledTimes(1);
  });
});
