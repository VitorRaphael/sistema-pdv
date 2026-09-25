/**
 * A conversa com o Núcleo — V2 Fase 2.
 *
 * O que se tranca aqui é o comportamento do app diante de cada resposta que o
 * contrato prevê. A tabela de erros do contrato existe para o app "decidir
 * comportamento sem ler português"; estes testes são a prova de que ele decide
 * mesmo, e de que nenhuma resposta ruim vira exceção solta na mão do garçom no
 * meio do salão.
 */

import { VERSAO_CONTRATO } from '../contrato';
import { FalhaDoNucleo, cardapio, enviarPedido, mesas, saude } from '../nucleo';

const CONEXAO = { url: 'http://192.168.0.12:8000', token: 'abc123' };

function responder(status: number, corpo: unknown) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => corpo,
  } as Response);
}

/** Substitui o `fetch` global e guarda com que argumentos ele foi chamado.
 *
 * O tipo da tupla é declarado à mão porque `jest.fn` infere `[]` a partir de
 * uma função sem parâmetros — e aí ler `mock.calls[0][1]` não compila. */
function fingirFetch(resposta: () => Promise<Response>) {
  const espiao = jest.fn<Promise<Response>, [string, RequestInit]>(resposta);
  (globalThis as { fetch: unknown }).fetch = espiao;
  return espiao;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('o token vai em toda chamada protegida', () => {
  it('manda o header do contrato', async () => {
    const espiao = fingirFetch(() =>
      responder(200, { versao_contrato: VERSAO_CONTRATO, mesas: [] }),
    );

    await mesas(CONEXAO);

    const [, opcoes] = espiao.mock.calls[0];
    expect(opcoes.headers).toMatchObject({
      'X-Token-Atendente': 'abc123',
    });
  });

  it('não manda token no `saude`, que é a rota aberta', async () => {
    const espiao = fingirFetch(() =>
      responder(200, { versao_contrato: VERSAO_CONTRATO, loja: 'Food Truck', pareado: true }),
    );

    await saude(CONEXAO.url);

    const [, opcoes] = espiao.mock.calls[0];
    expect(opcoes.headers).not.toHaveProperty('X-Token-Atendente');
  });
});

describe('tradução dos erros do contrato', () => {
  const casos: [number, string, string][] = [
    [401, 'Este aparelho não está pareado com o caixa.', 'TOKEN'],
    [401, 'Senha inválida.', 'SENHA'],
    [403, 'Acesso negado.', 'REGRA'],
    [404, 'Mesa não encontrada.', 'SUMIU'],
    [409, 'Não há caixa aberto.', 'REGRA'],
    [422, 'corpo malformado', 'INESPERADO'],
    [500, 'erro inesperado', 'INESPERADO'],
  ];

  it.each(casos)('status %s vira código %s', async (status, mensagem, codigo) => {
    fingirFetch(() => responder(status, { erro: 'x', mensagem, codigo: 'AlgumaCoisaError' }));

    await expect(cardapio(CONEXAO)).rejects.toMatchObject({ codigo });
  });

  it('separa "não pareado" de "senha errada", que são 401 para o mesmo app', async () => {
    // São dois problemas diferentes para quem está no salão: um manda ler o QR
    // de novo, o outro manda pedir a senha nova ao dono.
    fingirFetch(() => responder(401, { erro: 'x', mensagem: 'Senha inválida.', codigo: 'NaoAutorizadoError' }));

    await expect(
      enviarPedido(CONEXAO, { mesa_id: 1, pin: '0000', itens: [{ produto_id: 1, quantidade: 1 }] }),
    ).rejects.toMatchObject({ codigo: 'SENHA' });
  });

  it('erro sem corpo legível ainda vira falha tratada', async () => {
    // Resposta vazia, HTML de proxy, conexão cortada no meio do JSON: nada
    // disso pode virar exceção de parse dentro de uma tela.
    fingirFetch(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error('não é JSON');
        },
      } as unknown as Response),
    );

    await expect(mesas(CONEXAO)).rejects.toBeInstanceOf(FalhaDoNucleo);
  });
});

describe('a rede que não responde', () => {
  it('vira SEM_REDE, com frase que diz o que conferir', async () => {
    fingirFetch(() => Promise.reject(new TypeError('Network request failed')));

    await expect(mesas(CONEXAO)).rejects.toMatchObject({ codigo: 'SEM_REDE' });
  });
});

describe('a versão do contrato', () => {
  it('contrato mais novo que o app vira APP_VELHO', async () => {
    // O PDV foi atualizado e o celular não: melhor dizer "atualize" do que
    // quebrar de um jeito que ninguém entende no meio do atendimento.
    fingirFetch(() => responder(200, { versao_contrato: VERSAO_CONTRATO + 1, mesas: [] }));

    await expect(mesas(CONEXAO)).rejects.toMatchObject({ codigo: 'APP_VELHO' });
  });

  it('a versão que o app conhece passa', async () => {
    fingirFetch(() => responder(200, { versao_contrato: VERSAO_CONTRATO, mesas: [] }));

    await expect(mesas(CONEXAO)).resolves.toMatchObject({ mesas: [] });
  });
});

describe('o envio do pedido', () => {
  it('manda o corpo do contrato como JSON', async () => {
    const espiao = fingirFetch(() =>
      responder(201, {
        versao_contrato: VERSAO_CONTRATO,
        comanda_id: 41,
        origem: 'MESA',
        itens_lancados: 1,
        total: '38.00',
        impressao: { sucesso: true, enfileirado: false, mensagem: null },
      }),
    );

    const aceito = await enviarPedido(CONEXAO, {
      mesa_id: 12,
      pin: '1234',
      itens: [{ produto_id: 88, quantidade: 2, observacao: 'sem cebola' }],
    });

    const [url, opcoes] = espiao.mock.calls[0];
    expect(url).toBe('http://192.168.0.12:8000/api/v1/pedidos');
    expect(opcoes.method).toBe('POST');
    expect(JSON.parse(opcoes.body as string)).toEqual({
      mesa_id: 12,
      pin: '1234',
      itens: [{ produto_id: 88, quantidade: 2, observacao: 'sem cebola' }],
    });
    // O total chega pronto, como texto: o app nunca recalcula isso.
    expect(aceito.total).toBe('38.00');
  });

  it('falha de impressão NÃO é erro: o 201 passa com o aviso dentro', async () => {
    // A regra 2 do contrato. Se isto virar exceção, a tela mostra vermelho e o
    // garçom reenvia — duplicando a comanda de um cliente de verdade.
    fingirFetch(() =>
      responder(201, {
        versao_contrato: VERSAO_CONTRATO,
        comanda_id: 41,
        origem: 'MESA',
        itens_lancados: 1,
        total: '38.00',
        impressao: { sucesso: false, enfileirado: true, mensagem: 'Impressora sem papel' },
      }),
    );

    const aceito = await enviarPedido(CONEXAO, {
      mesa_id: 12,
      pin: '1234',
      itens: [{ produto_id: 88, quantidade: 1 }],
    });

    expect(aceito.impressao.sucesso).toBe(false);
    expect(aceito.impressao.enfileirado).toBe(true);
  });
});
