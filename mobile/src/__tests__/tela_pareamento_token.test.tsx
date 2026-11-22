/**
 * O pareamento só termina com o token conferido numa rota do papel lido (B2.1).
 *
 * `/saude` é a rota fora do token: responder 200 ali não diz nada sobre o
 * código lido. Antes, QR velho ou token gerado de novo "pareava" e a tela
 * seguinte caía no 401. Aqui o `fetch` é falso e o `nucleo.ts` é o de verdade,
 * para a tradução 401/403 → frase ser a mesma que o garçom vai ver.
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { VERSAO_CONTRATO } from '../contrato';
import { PareamentoTela } from '../telas/PareamentoTela';

/** A câmera do app: com permissão, o teste dispara a leitura por `mockLerNaCamera`. */
const mockCamera = { permissao: { granted: false, canAskAgain: true } };
let mockLerNaCamera: ((leitura: { data: string }) => void) | null = null;

jest.mock('expo-camera', () => ({
  CameraView: (props: { onBarcodeScanned: (leitura: { data: string }) => void }) => {
    mockLerNaCamera = props.onBarcodeScanned;
    return null;
  },
  useCameraPermissions: () => [mockCamera.permissao, jest.fn()],
}));

const URL_DO_PDV = 'http://192.168.0.12:8000';

type RespostaDaRota = { status: number; corpo: unknown } | 'sem_rede';

function responder(status: number, corpo: unknown) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => corpo,
  } as Response);
}

const fetchOriginal = globalThis.fetch;

/** `/saude` sempre responde (o caixa foi achado); a rota protegida responde `rota`. */
function fingirNucleo(rota: RespostaDaRota) {
  const espiao = jest.fn<Promise<Response>, [string, RequestInit]>(async (url) => {
    if (url.endsWith('/api/v1/saude')) {
      return responder(200, {
        versao_contrato: VERSAO_CONTRATO,
        loja: 'Scooby Lanches',
        pareado: true,
        caixa_aberto: true,
      });
    }
    if (rota === 'sem_rede') throw new TypeError('Network request failed');
    return responder(rota.status, rota.corpo);
  });
  (globalThis as { fetch: unknown }).fetch = espiao;
  return espiao;
}

const OK_MESAS = { status: 200, corpo: { versao_contrato: VERSAO_CONTRATO, mesas: [] } };
const OK_CARDAPIO = {
  status: 200,
  corpo: { versao_contrato: VERSAO_CONTRATO, categorias: [], produtos: [] },
};
const TOKEN_RECUSADO = {
  status: 401,
  corpo: {
    erro: 'NaoAutorizadoError',
    mensagem: 'Este aparelho não está pareado com o caixa. Leia o QR de pareamento.',
    codigo: 'NaoAutorizadoError',
  },
};
const PAPEL_RECUSADO = {
  status: 403,
  corpo: {
    erro: 'AcessoNegadoError',
    mensagem: 'Este aparelho não tem permissão para esta operação.',
    codigo: 'AcessoNegadoError',
  },
};

async function parearAMao(papel: 'Atendente' | 'Totem') {
  await fireEvent.press(await screen.findByLabelText('Digitar à mão'));
  await fireEvent.changeText(screen.getByPlaceholderText('192.168.0.12:8000'), '192.168.0.12:8000');
  await fireEvent.changeText(screen.getByPlaceholderText('Código do pareamento'), 'tok-lido');
  if (papel === 'Totem') await fireEvent.press(screen.getByText('Totem'));
  await fireEvent.press(screen.getByLabelText('Continuar'));
}

function rotasChamadas(espiao: ReturnType<typeof fingirNucleo>) {
  return espiao.mock.calls.map(([url]) => url.replace(URL_DO_PDV, ''));
}

afterEach(() => {
  (globalThis as { fetch: unknown }).fetch = fetchOriginal;
  mockCamera.permissao = { granted: false, canAskAgain: true };
  mockLerNaCamera = null;
});

describe('PareamentoTela — confere o token na rota do papel lido', () => {
  it('atendente: 200 em GET /mesas com o token lido conclui o pareamento', async () => {
    const espiao = fingirNucleo(OK_MESAS);
    const aoParear = jest.fn();
    await render(<PareamentoTela aoParear={aoParear} />);

    await parearAMao('Atendente');

    await waitFor(() =>
      expect(aoParear).toHaveBeenCalledWith(
        { conexao: { url: URL_DO_PDV, token: 'tok-lido' }, papel: 'atendente' },
        'Scooby Lanches',
      ),
    );
    expect(rotasChamadas(espiao)).toEqual(['/api/v1/saude', '/api/v1/mesas']);
    const [, opcoes] = espiao.mock.calls[1];
    expect(opcoes.headers).toMatchObject({ 'X-Token-Atendente': 'tok-lido' });
  });

  it('totem: 200 em GET /cardapio (a rota de leitura que aceita o totem) conclui', async () => {
    const espiao = fingirNucleo(OK_CARDAPIO);
    const aoParear = jest.fn();
    await render(<PareamentoTela aoParear={aoParear} />);

    await parearAMao('Totem');

    await waitFor(() =>
      expect(aoParear).toHaveBeenCalledWith(
        { conexao: { url: URL_DO_PDV, token: 'tok-lido' }, papel: 'totem' },
        'Scooby Lanches',
      ),
    );
    expect(rotasChamadas(espiao)).toEqual(['/api/v1/saude', '/api/v1/cardapio']);
    const [, opcoes] = espiao.mock.calls[1];
    expect(opcoes.headers).toMatchObject({ 'X-Token-Atendente': 'tok-lido' });
  });

  it.each(['Atendente', 'Totem'] as const)(
    '%s: 401 diz que o código é antigo e não pareia',
    async (papel) => {
      fingirNucleo(TOKEN_RECUSADO);
      const aoParear = jest.fn();
      await render(<PareamentoTela aoParear={aoParear} />);

      await parearAMao(papel);

      expect(
        await screen.findByText('Este código é antigo. Gere um novo no PDV e leia de novo.'),
      ).toBeTruthy();
      expect(aoParear).not.toHaveBeenCalled();
    },
  );

  it('403 diz que o código é de outro papel e não pareia', async () => {
    fingirNucleo(PAPEL_RECUSADO);
    const aoParear = jest.fn();
    await render(<PareamentoTela aoParear={aoParear} />);

    await parearAMao('Atendente');

    expect(await screen.findByText('Este código é de outro papel.')).toBeTruthy();
    expect(aoParear).not.toHaveBeenCalled();
  });

  it('sem rede na rota do papel mostra a mensagem de rede que já existia e não pareia', async () => {
    fingirNucleo('sem_rede');
    const aoParear = jest.fn();
    await render(<PareamentoTela aoParear={aoParear} />);

    await parearAMao('Atendente');

    expect(
      await screen.findByText(
        'Não foi possível falar com o caixa. Confira se o PDV está aberto e se o celular está na Wi-Fi da loja.',
      ),
    ).toBeTruthy();
    expect(aoParear).not.toHaveBeenCalled();
  });
});

describe('PareamentoTela — só caixa na rede do food truck (ajuste de segurança)', () => {
  it('câmera do app: QR do sistema com endereço de fora recusa sem falar com ninguém', async () => {
    mockCamera.permissao = { granted: true, canAskAgain: true };
    const espiao = fingirNucleo(OK_MESAS);
    const aoParear = jest.fn();
    await render(<PareamentoTela aoParear={aoParear} />);
    await waitFor(() => expect(mockLerNaCamera).not.toBeNull());

    await act(async () => {
      mockLerNaCamera!({ data: 'gestorcomercial://parear?v=1&url=http://203.0.113.9:8000&token=tok' });
    });

    expect(
      await screen.findByText('Este código não aponta para um caixa da rede do food truck.'),
    ).toBeTruthy();
    expect(espiao).not.toHaveBeenCalled();
    expect(aoParear).not.toHaveBeenCalled();
  });

  it.each(['meu-caixa.com:8000', 'localhost:8000', '8.8.8.8'])(
    'digitado à mão: %s é recusado sem falar com ninguém',
    async (digitado) => {
      const espiao = fingirNucleo(OK_MESAS);
      const aoParear = jest.fn();
      await render(<PareamentoTela aoParear={aoParear} />);

      await fireEvent.press(await screen.findByLabelText('Digitar à mão'));
      await fireEvent.changeText(screen.getByPlaceholderText('192.168.0.12:8000'), digitado);
      await fireEvent.changeText(screen.getByPlaceholderText('Código do pareamento'), 'tok');
      await fireEvent.press(screen.getByLabelText('Continuar'));

      expect(
        await screen.findByText('Este endereço não aponta para um caixa da rede do food truck.'),
      ).toBeTruthy();
      expect(espiao).not.toHaveBeenCalled();
      expect(aoParear).not.toHaveBeenCalled();
    },
  );
});
