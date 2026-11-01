/**
 * A conversa com o Núcleo. É o único arquivo do app que faz HTTP.
 *
 * Três coisas moram aqui porque nenhuma tela deveria repetí-las:
 *
 * **1. Toda falha vira `FalhaDoNucleo`, com um `codigo`.** As telas decidem o
 * que mostrar pelo código (`TOKEN`, `SEM_REDE`, `APP_VELHO`, …) e não lendo
 * português — é a razão de o contrato mandar `codigo` no corpo do erro. Uma
 * exceção solta do `fetch` no meio de uma tela viraria a tela branca do React
 * Native na mão do garçom, no meio do salão.
 *
 * **2. A versão do contrato é conferida em toda resposta.** Se o PDV for
 * atualizado e o celular não, o app diz "atualize o aplicativo" em vez de
 * quebrar de um jeito que ninguém entende no meio do atendimento.
 *
 * **3. Existe teto de espera.** O `fetch` do React Native espera para sempre;
 * num Wi-Fi que caiu, isso é um botão girando sem fim. Com `AbortController`,
 * vira "o caixa não respondeu" em alguns segundos.
 */

import {
  Cardapio,
  FotosDoCardapio,
  ErroDoNucleo,
  HEADER_DO_TOKEN,
  Mesas,
  Pedido,
  PedidoAceito,
  Saude,
  VERSAO_CONTRATO,
} from './contrato';

/** Curto de propósito: o Núcleo está na mesma sala, na mesma Wi-Fi. */
const SEGUNDOS_ATE_DESISTIR = 8;

/** Mais folga só para o pedido: ele grava a venda e conversa com a impressora. */
const SEGUNDOS_ATE_DESISTIR_NO_PEDIDO = 20;

export type CodigoDeFalha =
  /** 401: o aparelho não está pareado, ou o dono gerou um QR novo. */
  | 'TOKEN'
  /** 401 no envio: a Senha de Login da loja mudou. */
  | 'SENHA'
  /** 409: regra de negócio do Núcleo (sem caixa aberto, comanda fechada…). */
  | 'REGRA'
  /** 404: mesa, comanda ou produto que não existe mais. */
  | 'SUMIU'
  /** O PDV fala um contrato mais novo do que este app conhece. */
  | 'APP_VELHO'
  /** Não chegou lá: Wi-Fi caiu, PDV fechado, endereço errado. */
  | 'SEM_REDE'
  /** Qualquer outra coisa. */
  | 'INESPERADO';

export class FalhaDoNucleo extends Error {
  readonly codigo: CodigoDeFalha;
  /** O `codigo` do corpo do erro, quando houve corpo. Útil no log, não na tela. */
  readonly codigoDoNucleo?: string;

  constructor(codigo: CodigoDeFalha, mensagem: string, codigoDoNucleo?: string) {
    super(mensagem);
    this.name = 'FalhaDoNucleo';
    this.codigo = codigo;
    this.codigoDoNucleo = codigoDoNucleo;
  }
}

export type Conexao = {
  /** `http://192.168.0.12:8000`, como veio no QR. */
  url: string;
  token: string;
};

async function chamar<T>(
  url: string,
  opcoes: { metodo?: 'GET' | 'POST'; token?: string; corpo?: unknown; segundos?: number } = {},
): Promise<T> {
  const { metodo = 'GET', token, corpo, segundos = SEGUNDOS_ATE_DESISTIR } = opcoes;

  const desistir = new AbortController();
  const relogio = setTimeout(() => desistir.abort(), segundos * 1000);

  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: metodo,
      signal: desistir.signal,
      headers: {
        ...(token ? { [HEADER_DO_TOKEN]: token } : {}),
        ...(corpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    // `fetch` só rejeita quando não houve resposta: DNS, rota, Wi-Fi, timeout.
    // Resposta com status de erro NÃO cai aqui — cai na tradução abaixo.
    throw new FalhaDoNucleo(
      'SEM_REDE',
      'Não foi possível falar com o caixa. Confira se o PDV está aberto e se o celular está na Wi-Fi da loja.',
    );
  } finally {
    clearTimeout(relogio);
  }

  if (!resposta.ok) {
    throw await traduzirErro(resposta);
  }

  const dados = (await resposta.json()) as T & { versao_contrato?: number };
  conferirVersao(dados.versao_contrato);
  return dados;
}

async function traduzirErro(resposta: Response): Promise<FalhaDoNucleo> {
  // O corpo pode não vir (proxy no meio, resposta vazia): a tradução não pode
  // depender dele, senão um erro de rede viraria um erro de JSON.
  let corpo: Partial<ErroDoNucleo> = {};
  try {
    corpo = (await resposta.json()) as ErroDoNucleo;
  } catch {
    corpo = {};
  }
  const mensagem = corpo.mensagem ?? 'O caixa recusou a operação.';

  switch (resposta.status) {
    case 401:
      // Os dois 401 do contrato são coisas diferentes para quem está no salão:
      // token é "este celular não está mais pareado, leia o QR de novo", senha
      // é "a senha da loja mudou, peça a nova". O Núcleo distingue os dois pela
      // mensagem do PIN; o código da exceção é o mesmo nos dois casos.
      return new FalhaDoNucleo(
        corpo.mensagem?.toLowerCase().includes('senha') ? 'SENHA' : 'TOKEN',
        mensagem,
        corpo.codigo,
      );
    case 403:
      return new FalhaDoNucleo('REGRA', mensagem, corpo.codigo);
    case 404:
      return new FalhaDoNucleo('SUMIU', mensagem, corpo.codigo);
    case 409:
      return new FalhaDoNucleo('REGRA', mensagem, corpo.codigo);
    case 422:
      // Corpo malformado é bug DESTE app, não erro do garçom. A frase evita que
      // ele fique tentando de novo achando que fez algo errado.
      return new FalhaDoNucleo(
        'INESPERADO',
        'O aplicativo mandou o pedido num formato que o caixa não entendeu.',
        corpo.codigo,
      );
    default:
      return new FalhaDoNucleo('INESPERADO', mensagem, corpo.codigo);
  }
}

function conferirVersao(versao: number | undefined): void {
  if (versao !== undefined && versao > VERSAO_CONTRATO) {
    throw new FalhaDoNucleo(
      'APP_VELHO',
      'O caixa foi atualizado e este aplicativo ficou para trás. Atualize o aplicativo.',
    );
  }
}

/** Ping. A única rota que não pede token — é como o app descobre se achou o caixa. */
export async function saude(url: string): Promise<Saude> {
  return chamar<Saude>(`${url}/api/v1/saude`);
}

export async function cardapio(conexao: Conexao): Promise<Cardapio> {
  return chamar<Cardapio>(`${conexao.url}/api/v1/cardapio`, { token: conexao.token });
}

/** As fotos que o dono já cadastrou no PDV. Enfeite: quem chama trata a falha como "sem foto". */
export async function fotosDoCardapio(conexao: Conexao): Promise<FotosDoCardapio> {
  return chamar<FotosDoCardapio>(`${conexao.url}/api/v1/cardapio/fotos`, { token: conexao.token, segundos: 30 });
}

export async function mesas(conexao: Conexao): Promise<Mesas> {
  return chamar<Mesas>(`${conexao.url}/api/v1/mesas`, { token: conexao.token });
}

/**
 * Lança o pedido. **Quem chama tem que impedir o segundo toque no botão.**
 *
 * O contrato v1 não tem idempotência por chave de requisição: dois envios são
 * dois pedidos, e o cliente recebe a comanda duplicada. Enquanto esta promessa
 * não resolve, o botão fica desligado — é a trava combinada no contrato.
 */
export async function enviarPedido(conexao: Conexao, pedido: Pedido): Promise<PedidoAceito> {
  return chamar<PedidoAceito>(`${conexao.url}/api/v1/pedidos`, {
    metodo: 'POST',
    token: conexao.token,
    corpo: pedido,
    segundos: SEGUNDOS_ATE_DESISTIR_NO_PEDIDO,
  });
}
