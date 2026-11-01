/**
 * O contrato v1 em TypeScript — o espelho de `docs/mobile/contrato-da-api.md`.
 *
 * Este arquivo não tem lógica de propósito: é só a forma do que o Núcleo
 * manda e do que ele aceita. Quando o contrato mudar, é aqui que o TypeScript
 * avisa quem mais precisa mudar.
 *
 * A regra 1 do contrato está escrita nos tipos: **todo dinheiro é `string`**.
 * Não é preguiça nem descuido — `number` em JavaScript é ponto flutuante, e
 * 0.1 + 0.2 dá 0.30000000000000004. O app exibe o que recebeu e nunca
 * multiplica, soma ou arredonda: quem faz conta é o Núcleo, em `Decimal`.
 */

/** A versão que ESTE app sabe falar. Número maior vindo do Núcleo = app velho. */
export const VERSAO_CONTRATO = 1;

/** O header do pareamento, em toda chamada protegida. */
export const HEADER_DO_TOKEN = 'X-Token-Atendente';

export type Saude = {
  versao_contrato: number;
  loja: string;
  /** `false` = este PDV não tem token nenhum: procure o QR, não é erro de senha. */
  pareado: boolean;
};

export type SubcategoriaDoCardapio = {
  id: number;
  nome: string;
};

export type CategoriaDoCardapio = {
  id: number;
  nome: string;
  subcategorias: SubcategoriaDoCardapio[];
};

export type ProdutoDoCardapio = {
  id: number;
  nome: string;
  /** Dinheiro. String, sempre. Ver o cabeçalho. */
  preco: string;
  descricao: string | null;
  categoria_id: number;
  subcategoria_id: number | null;
  is_combo: boolean;
};

export type Cardapio = {
  versao_contrato: number;
  categorias: CategoriaDoCardapio[];
  produtos: ProdutoDoCardapio[];
};

/** `GET /api/v1/cardapio/fotos`: id do produto (texto) → JPEG 120x120 em base64. */
export type FotosDoCardapio = {
  versao_contrato: number;
  fotos: Record<string, string>;
};

export type StatusDaMesa = 'LIVRE' | 'OCUPADA' | string;

export type MesaDoSalao = {
  id: number;
  numero: number;
  status: StatusDaMesa;
  /** O que se devolve em `POST /pedidos` para acrescentar na conta que já está lá. */
  comanda_id: number | null;
  total: string;
};

export type Mesas = {
  versao_contrato: number;
  mesas: MesaDoSalao[];
};

export type ItemDoPedido = {
  produto_id: number;
  quantidade: number;
  observacao?: string | null;
};

export type Pedido = {
  /** Mesa OU comanda, nunca as duas e nunca nenhuma — o Núcleo recusa com 409. */
  mesa_id?: number | null;
  comanda_id?: number | null;
  /** A Senha de Login da loja. */
  pin: string;
  funcionario_id?: number | null;
  itens: ItemDoPedido[];
};

export type ResultadoDaImpressao = {
  sucesso: boolean;
  /** `true` = o cupom ficou guardado na fila e o PDV reimprime. */
  enfileirado: boolean;
  mensagem: string | null;
};

export type PedidoAceito = {
  versao_contrato: number;
  comanda_id: number;
  origem: 'MESA' | 'BALCAO';
  itens_lancados: number;
  total: string;
  impressao: ResultadoDaImpressao;
};

/** O corpo de erro do contrato. `codigo` é o nome da classe lá no Núcleo. */
export type ErroDoNucleo = {
  erro: string;
  mensagem: string;
  codigo: string;
};
