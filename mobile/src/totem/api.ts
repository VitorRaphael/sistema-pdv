/**
 * Porta do totem para o Núcleo, sobre `nucleo.ts`.
 */

import { ItemDoPedido, PedidoTotemAceito, PreviaTotem, Saude } from '../contrato';
import {
  Conexao,
  cardapio,
  criarPedidoTotem,
  fotosDoCardapio,
  previaTotem,
  sairTotem,
  saude as saudeDoNucleo,
} from '../nucleo';

export { cardapio, fotosDoCardapio };

export function saude(url: string): Promise<Saude> {
  return saudeDoNucleo(url);
}

export function previa(conexao: Conexao, itens: ItemDoPedido[]): Promise<PreviaTotem> {
  return previaTotem(conexao, itens);
}

export function criarPedido(
  conexao: Conexao,
  chave: string,
  itens: ItemDoPedido[],
): Promise<PedidoTotemAceito> {
  return criarPedidoTotem(conexao, { chave, itens });
}

export function sair(conexao: Conexao, senha: string): Promise<void> {
  return sairTotem(conexao, senha);
}
