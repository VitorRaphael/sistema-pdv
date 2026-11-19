import {
  adicionarItem,
  alterarQuantidade,
  contarItens,
  definirObservacao,
  limparCarrinho,
  paraItensDoPedido,
} from '../totem/carrinho';
import { criarEnvioDoTotem } from '../totem/envio';
import { criarRelogioDeInatividade } from '../totem/inatividade';
import { criarPedido, previa, sair, saude } from '../totem/api';

jest.mock('expo-crypto', () => {
  let n = 0;
  return {
    randomUUID: () => `00000000-0000-4000-8000-00000000000${++n}`,
  };
});

describe('totem/carrinho', () => {
  it('soma, altera e remove quantidades sem jamais devolver campo monetário', () => {
    let carrinho = adicionarItem([], 10);
    carrinho = adicionarItem(carrinho, 10);
    carrinho = adicionarItem(carrinho, 20);

    expect(carrinho).toEqual([
      { produto_id: 10, quantidade: 2, observacao: '' },
      { produto_id: 20, quantidade: 1, observacao: '' },
    ]);
    expect(contarItens(carrinho)).toBe(3);

    carrinho = alterarQuantidade(carrinho, 0, -1);
    expect(carrinho[0].quantidade).toBe(1);

    carrinho = alterarQuantidade(carrinho, 0, -1);
    expect(carrinho).toHaveLength(1);
    expect(carrinho[0].produto_id).toBe(20);

    carrinho = definirObservacao(carrinho, 0, '  sem gelo  ');
    expect(paraItensDoPedido(carrinho)).toEqual([
      { produto_id: 20, quantidade: 1, observacao: 'sem gelo' },
    ]);

    // Garantia explícita: nenhum objeto do carrinho carrega valor monetário
    for (const item of carrinho) {
      expect(Object.keys(item).sort()).toEqual(['observacao', 'produto_id', 'quantidade']);
    }
    expect(limparCarrinho()).toEqual([]);
  });

  it('respeita os limites do contrato (quantidade máx 20, observação máx 80)', () => {
    let carrinho = adicionarItem([], 1);
    for (let i = 0; i < 25; i++) {
      carrinho = adicionarItem(carrinho, 1);
    }
    expect(carrinho[0].quantidade).toBe(20);

    carrinho = definirObservacao(carrinho, 0, 'a'.repeat(120));
    expect(carrinho[0].observacao).toHaveLength(80);
  });
});

describe('totem/envio', () => {
  it('reaproveita a mesma chave no reenvio e gera chave nova no pedido seguinte', () => {
    const envio = criarEnvioDoTotem();
    const k1 = envio.chaveDaTentativa();
    const k2 = envio.chaveDaTentativa();
    expect(k2).toBe(k1);

    envio.novoPedido();
    const k3 = envio.chaveDaTentativa();
    expect(k3).not.toBe(k1);
  });
});

describe('totem/inatividade', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('dispara após o tempo configurado e reinicia a cada toque', () => {
    const aoExpirar = jest.fn();
    const relogio = criarRelogioDeInatividade(90_000, aoExpirar);

    relogio.reiniciar();
    jest.advanceTimersByTime(60_000);
    expect(aoExpirar).not.toHaveBeenCalled();

    // Toque aos 60s reinicia o relógio
    relogio.reiniciar();
    jest.advanceTimersByTime(60_000);
    expect(aoExpirar).not.toHaveBeenCalled();

    jest.advanceTimersByTime(30_000);
    expect(aoExpirar).toHaveBeenCalledTimes(1);
  });

  it('não dispara depois de parar()', () => {
    const aoExpirar = jest.fn();
    const relogio = criarRelogioDeInatividade(20_000, aoExpirar);

    relogio.reiniciar();
    relogio.parar();
    jest.advanceTimersByTime(30_000);
    expect(aoExpirar).not.toHaveBeenCalled();
  });
});

describe('totem/api e tratamento de 204 no nucleo', () => {
  const CONEXAO = { url: 'http://192.168.0.10:8000', token: 'tok-totem' };
  const fetchOriginal = global.fetch;

  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  it('sair() aceita 204 No Content sem tentar ler JSON', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
    }) as unknown as typeof fetch;

    await expect(sair(CONEXAO, '26407200')).resolves.toBeUndefined();
  });

  it('previa(), criarPedido() e saude() falam com as rotas do contrato', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ versao_contrato: 1, loja: 'Truck', pareado: true, caixa_aberto: true }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ versao_contrato: 1, linhas: [], total: '38.00' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          versao_contrato: 1,
          comanda_id: 1,
          numero: 'T-001',
          total: '38.00',
          impressao: { sucesso: true, enfileirado: false, mensagem: null },
        }),
      }) as unknown as typeof fetch;

    const s = await saude(CONEXAO.url);
    expect(s.caixa_aberto).toBe(true);

    const p = await previa(CONEXAO, [{ produto_id: 1, quantidade: 2, observacao: null }]);
    expect(p.total).toBe('38.00');

    const c = await criarPedido(CONEXAO, '00000000-0000-4000-8000-000000000001', [
      { produto_id: 1, quantidade: 2, observacao: null },
    ]);
    expect(c.numero).toBe('T-001');
  });
});
