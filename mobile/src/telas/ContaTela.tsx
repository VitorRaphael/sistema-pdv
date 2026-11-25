/**
 * A conta de uma mesa — a tela que abre ao tocar numa mesa ocupada (2026-11-07):
 * o que foi pedido, "Adicionar itens" e "Fechar conta".
 *
 * "Fechar conta" é o "Gerar conta" do PDV: o Núcleo imprime a pré-conta (quantas
 * vezes pedirem — a conta não tranca nem muda de estado); daqui o garçom segue
 * para o recebimento (`PagamentoTela`). Conta já paga ou cancelada não aceita
 * item novo e não tem mais o que cobrar, então o botão some.
 *
 * O atendente lança e atende com liberdade total e **sem senha**. A única coisa
 * que pede senha é cancelar — um item ou a conta inteira — e esta é a tela onde
 * isso acontece (decisão de 2026-11-03). A senha vale se for a de Login ou a
 * Operacional da loja; quem confere é o Núcleo, o app só a repassa e a esquece
 * assim que a chamada termina (ela não é guardada em lugar nenhum).
 *
 * Duas regras que vêm do resto do app:
 *  - **Dinheiro é texto** e é escrito como veio (regra 1): subtotais e total
 *    são calculados no Núcleo, nada aqui soma.
 *  - **Falha de impressão é âmbar, nunca vermelho** (regra 2): o cancelamento já
 *    está gravado quando o aviso à cozinha falha, então a tela diz "avise a
 *    cozinha" e não oferece "tentar de novo".
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { cores } from '../cores';
import { CancelamentoAceito, ComandaDetalhada, ItemDaComanda } from '../contrato';
import {
  Conexao,
  FalhaDoNucleo,
  cancelarItem,
  cancelarPedido,
  comanda as buscarComanda,
  fecharConta,
} from '../nucleo';
import { Botao, Cartao, Toque, batida } from '../ui';
import { EntradaDeTexto } from './EntradaDeTexto';
import { useFotosDoCardapio } from './useFotosDoCardapio';
import { IconeMais, IconeVoltar, MiniaturaDoProduto, numerosTabulares, visual } from './visualAtendente';

type Props = {
  conexao: Conexao;
  comandaId: number;
  numeroDaMesa: number;
  /** Volta ao salão. */
  aoVoltar: () => void;
  /** "Adicionar itens": abre o cardápio nesta mesa. */
  aoAdicionarItens: () => void;
  /** A pré-conta foi mandada ao papel: segue ao recebimento.
   * Recebe o aviso âmbar quando a pré-conta não saiu, ou `null`. */
  aoFecharConta: (avisoDaPreConta: string | null) => void;
  /** A conta inteira foi cancelada: a mesa está livre, o salão precisa reler. */
  aoCancelarConta: () => void;
  /** Cancelou um item: recebe o total novo, que o Núcleo devolveu pronto. */
  aoMudar: (totalNovo: string) => void;
  aoFalhar: (falha: FalhaDoNucleo) => void;
};

/** O que o cartão de senha está cancelando. */
export type AlvoDoCancelamento = { tipo: 'item'; item: ItemDaComanda } | { tipo: 'conta' };

export function ContaTela({
  conexao,
  comandaId,
  numeroDaMesa,
  aoVoltar,
  aoAdicionarItens,
  aoFecharConta,
  aoCancelarConta,
  aoMudar,
  aoFalhar,
}: Props) {
  const fotos = useFotosDoCardapio(conexao);
  const [fechando, setFechando] = useState(false);
  const [conta, setConta] = useState<ComandaDetalhada | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<AlvoDoCancelamento | null>(null);
  /** O que aconteceu no último cancelamento — o aviso âmbar fica aqui. */
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setConta(await buscarComanda(conexao, comandaId));
      setErro(null);
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo) {
        if (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO') {
          aoFalhar(falha);
          return;
        }
        setErro(falha.message);
      } else {
        setErro('Não foi possível ler a conta.');
      }
    }
  }, [conexao, comandaId, aoFalhar]);

  useEffect(() => {
    void (async () => {
      await carregar();
    })();
  }, [carregar]);

  async function aoCancelado(resposta: CancelamentoAceito, foiAConta: boolean) {
    setAlvo(null);
    aoMudar(resposta.total);
    batida(resposta.impressao.sucesso ? 'sucesso' : 'aviso');
    if (foiAConta) {
      aoCancelarConta();
      return;
    }
    setAviso(
      resposta.impressao.sucesso
        ? null
        : `Item cancelado, mas o aviso à cozinha não saiu. Avise a cozinha.${
            resposta.impressao.mensagem ? `\n\n${resposta.impressao.mensagem}` : ''
          }`,
    );
    await carregar();
  }

  async function fechar() {
    // Segundo toque antes de a tela repintar: o Núcleo não reimprime, mas o
    // garçom veria duas navegações. O botão desligado já cobre; isto é o cinto.
    if (fechando) return;
    setFechando(true);
    setErro(null);
    try {
      const fechada = await fecharConta(conexao, comandaId);
      batida(fechada.impressao === null || fechada.impressao.sucesso ? 'sucesso' : 'aviso');
      aoMudar(fechada.total);
      aoFecharConta(
        fechada.impressao !== null && !fechada.impressao.sucesso
          ? `Conta fechada, mas a pré-conta não saiu. Avise o caixa.${
              fechada.impressao.mensagem ? `\n\n${fechada.impressao.mensagem}` : ''
            }`
          : null,
      );
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo) {
        if (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO') {
          aoFalhar(falha);
          return;
        }
        setErro(falha.message);
      } else {
        setErro('Não foi possível fechar a conta.');
      }
      batida('aviso');
    } finally {
      setFechando(false);
    }
  }

  const topo = (sobretitulo?: string) => (
    <View style={estilos.cabecalho}>
      <Toque
        accessibilityRole="button"
        accessibilityLabel="Voltar ao salão"
        onPress={aoVoltar}
        hitSlop={12}
        style={estilos.voltar}
      >
        <IconeVoltar cor={visual.acento} tamanho={20} />
        <Text style={estilos.voltarTexto}>Salão</Text>
      </Toque>
      {sobretitulo ? <Text style={estilos.sobretitulo}>{sobretitulo}</Text> : null}
      <Text accessibilityRole="header" style={estilos.titulo}>{`Conta da mesa ${numeroDaMesa}`}</Text>
    </View>
  );

  if (conta === null) {
    return (
      <View style={estilos.tela}>
        {topo()}
        {erro ? (
          <Cartao tom="perigo" style={estilos.cartaoErro}>
            <Text style={estilos.erro}>{erro}</Text>
          </Cartao>
        ) : (
          <ActivityIndicator color={visual.acento} size="large" style={estilos.carregando} />
        )}
      </View>
    );
  }

  const aberta = conta.status === 'ABERTA';
  const temItens = conta.itens.length > 0;

  return (
    <View style={estilos.tela}>
      {topo(`COMANDA #${conta.comanda_id}`)}

      {aberta ? (
        <Toque
          accessibilityRole="button"
          accessibilityLabel="Adicionar itens"
          onPress={aoAdicionarItens}
          style={estilos.adicionar}
        >
          <IconeMais cor={visual.acentoTexto} tamanho={18} />
          <Text style={estilos.adicionarTexto}>Adicionar itens</Text>
        </Toque>
      ) : null}

      <ScrollView style={estilos.lista} contentContainerStyle={estilos.conteudo}>
        {!aberta ? (
          <Cartao tom="aviso" style={estilos.cartaoAviso}>
            <Text style={estilos.avisoTexto}>
              Esta conta já foi encerrada (paga ou cancelada): não aceita item novo.
            </Text>
          </Cartao>
        ) : null}
        {aviso ? (
          <Cartao tom="aviso" style={estilos.cartaoAviso}>
            <Text style={estilos.avisoTexto}>{aviso}</Text>
          </Cartao>
        ) : null}
        {erro ? (
          <Cartao tom="perigo">
            <Text style={estilos.erro}>{erro}</Text>
          </Cartao>
        ) : null}

        {!temItens ? <Text style={estilos.vazio}>Esta conta não tem itens.</Text> : null}

        {conta.itens.map((item) => (
          <View key={item.id} style={estilos.item}>
            <MiniaturaDoProduto base64={fotos[String(item.produto_id)]} />
            <View style={estilos.itemCorpo}>
              <View style={estilos.itemTopo}>
                <Text style={estilos.itemNome}>
                  {item.quantidade}× {item.produto}
                </Text>
                {/* Como veio do Núcleo. O app nunca soma nem formata dinheiro. */}
                <Text style={[estilos.itemValor, numerosTabulares]}>R$ {item.subtotal}</Text>
              </View>
              {item.observacao ? <Text style={estilos.itemObs}>{item.observacao}</Text> : null}
              <View style={estilos.itemRodape}>
                <Text style={item.enviado ? estilos.naCozinha : estilos.naoEnviado}>
                  {item.enviado ? 'Já na cozinha' : 'Ainda não enviado'}
                </Text>
                {aberta ? (
                  <Botao
                    rotulo="Cancelar item"
                    variante="link"
                    aoTocar={() => setAlvo({ tipo: 'item', item })}
                    style={estilos.cancelarItem}
                  />
                ) : null}
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={estilos.rodape}>
        <View style={estilos.totalLinha}>
          <Text style={estilos.totalRotulo}>TOTAL DA CONTA</Text>
          <Text style={[estilos.total, numerosTabulares]}>R$ {conta.total}</Text>
        </View>
        {aberta ? (
          <Toque
            accessibilityRole="button"
            accessibilityLabel="Fechar conta"
            accessibilityState={{ disabled: !temItens || fechando, busy: fechando }}
            disabled={!temItens || fechando}
            onPress={() => void fechar()}
            style={[estilos.fechar, !temItens && estilos.fecharDesligado]}
          >
            {fechando ? (
              <ActivityIndicator color={visual.acentoTexto} />
            ) : (
              <Text style={estilos.fecharTexto}>Fechar conta</Text>
            )}
          </Toque>
        ) : null}
        {aberta && temItens ? (
          <Botao
            rotulo="Cancelar a conta inteira"
            variante="link"
            aoTocar={() => setAlvo({ tipo: 'conta' })}
          />
        ) : null}
      </View>

      <CartaoDeCancelamento
        alvo={alvo}
        conexao={conexao}
        comandaId={comandaId}
        aoDesistir={() => setAlvo(null)}
        aoCancelado={aoCancelado}
        aoFalhar={aoFalhar}
      />
    </View>
  );
}

type CartaoProps = {
  alvo: AlvoDoCancelamento | null;
  conexao: Conexao;
  comandaId: number;
  aoDesistir: () => void;
  aoCancelado: (resposta: CancelamentoAceito, foiAConta: boolean) => void | Promise<void>;
  aoFalhar: (falha: FalhaDoNucleo) => void;
};

/**
 * O cartão que pede motivo e senha. Fica montado sempre e é o `alvo` que o abre:
 * assim os campos nascem vazios a cada abertura (a senha digitada para um item
 * nunca sobra para o próximo).
 */
export function CartaoDeCancelamento({
  alvo,
  conexao,
  comandaId,
  aoDesistir,
  aoCancelado,
  aoFalhar,
}: CartaoProps) {
  return (
    <Modal visible={alvo !== null} transparent animationType="fade" onRequestClose={aoDesistir}>
      {alvo ? (
        <FormularioDeCancelamento
          alvo={alvo}
          conexao={conexao}
          comandaId={comandaId}
          aoDesistir={aoDesistir}
          aoCancelado={aoCancelado}
          aoFalhar={aoFalhar}
        />
      ) : null}
    </Modal>
  );
}

function FormularioDeCancelamento({
  alvo,
  conexao,
  comandaId,
  aoDesistir,
  aoCancelado,
  aoFalhar,
}: Omit<CartaoProps, 'alvo'> & { alvo: AlvoDoCancelamento }) {
  const [motivo, setMotivo] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const titulo =
    alvo.tipo === 'item' ? `Cancelar ${alvo.item.quantidade}× ${alvo.item.produto}?` : 'Cancelar a conta inteira?';
  const aviso =
    alvo.tipo === 'item'
      ? alvo.item.enviado
        ? 'A cozinha já recebeu este item: vai sair um cupom de cancelamento lá.'
        : 'Este item ainda não foi para a cozinha.'
      : 'Todos os itens serão cancelados e a mesa fica livre. Quem já foi para a cozinha gera cupom de cancelamento.';

  async function confirmar() {
    // O botão desligado já impede, mas o segundo toque pode chegar antes de a
    // tela repintar: o item cancelado duas vezes viraria 409 sem motivo.
    if (enviando || !motivo.trim() || !senha) return;
    setEnviando(true);
    setErro(null);
    try {
      const corpo = { motivo: motivo.trim(), senha };
      const resposta =
        alvo.tipo === 'item'
          ? await cancelarItem(conexao, comandaId, alvo.item.id, corpo)
          : await cancelarPedido(conexao, comandaId, corpo);
      await aoCancelado(resposta, alvo.tipo === 'conta');
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo) {
        if (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO') {
          aoFalhar(falha);
          return;
        }
        if (falha.codigo === 'SENHA') setSenha('');
        setErro(falha.message);
      } else {
        setErro('Não foi possível cancelar.');
      }
      batida('aviso');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={estilos.escurecedor}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={estilos.cartaoDeSenha}>
        <Text accessibilityRole="header" style={estilos.cartaoTitulo}>
          {titulo}
        </Text>
        <Text style={estilos.cartaoTexto}>{aviso}</Text>

        {/* Teclado próprio (ver `EntradaDeTexto`): letras para o motivo, números para a senha. */}
        <EntradaDeTexto
          valor={motivo}
          aoMudar={setMotivo}
          tipo="letras"
          rotulo="Motivo do cancelamento"
          placeholder="Motivo (obrigatório)"
          maxLength={200}
        />
        <EntradaDeTexto
          valor={senha}
          aoMudar={setSenha}
          tipo="numeros"
          rotulo="Senha do caixa"
          placeholder="Senha do caixa"
          maxLength={12}
          mascarar
        />

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <Botao
          rotulo={alvo.tipo === 'item' ? 'Cancelar item' : 'Cancelar conta'}
          desligado={!motivo.trim() || !senha}
          ocupado={enviando}
          aoTocar={() => void confirmar()}
        />
        <Botao rotulo="Voltar" variante="link" aoTocar={aoDesistir} />
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: visual.fundo },
  cabecalho: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 2 },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 36, marginLeft: -2 },
  voltarTexto: { color: visual.acentoDestaque, fontSize: 17, fontWeight: '600' },
  sobretitulo: { color: visual.acentoDestaque, fontSize: 13, fontWeight: '700', letterSpacing: 0.8, marginTop: 6 },
  titulo: { color: visual.texto, fontSize: 28, fontWeight: '800' },
  adicionar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 14,
    backgroundColor: visual.acento,
  },
  adicionarTexto: { color: visual.acentoTexto, fontSize: 17, fontWeight: '700' },
  lista: { flex: 1, borderTopWidth: 1, borderTopColor: visual.borda },
  conteudo: { padding: 16, gap: 10 },
  carregando: { marginTop: 40 },
  cartaoErro: { margin: 16 },
  cartaoAviso: { backgroundColor: visual.avisoFundo },
  erro: { color: cores.perigo, fontSize: 15, lineHeight: 21 },
  avisoTexto: { color: cores.aviso, fontSize: 14, lineHeight: 20 },
  vazio: { color: visual.textoFraco, fontSize: 15, textAlign: 'center', marginTop: 24 },
  item: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: visual.raio,
    backgroundColor: visual.cartao,
    borderWidth: 1,
    borderColor: visual.borda,
  },
  itemCorpo: { flex: 1, gap: 4, justifyContent: 'center' },
  itemTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  itemNome: { color: visual.texto, fontSize: 17, fontWeight: '600', flexShrink: 1 },
  itemValor: { color: visual.acentoDestaque, fontSize: 17, fontWeight: '800' },
  itemObs: { color: visual.textoFraco, fontSize: 13 },
  itemRodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  naCozinha: { color: visual.livreTexto, fontSize: 13, fontWeight: '600' },
  naoEnviado: { color: visual.textoFraco, fontSize: 13 },
  cancelarItem: { minHeight: 32, paddingVertical: 0 },
  rodape: { padding: 16, gap: 10, borderTopWidth: 1, borderTopColor: visual.borda, backgroundColor: visual.fundo },
  totalLinha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalRotulo: { color: visual.textoFraco, fontSize: 13, fontWeight: '600', letterSpacing: 0.8 },
  total: { color: visual.acentoDestaque, fontSize: 30, fontWeight: '900' },
  fechar: {
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: visual.ocupada,
  },
  fecharDesligado: { opacity: 0.4 },
  fecharTexto: { color: visual.acentoTexto, fontSize: 17, fontWeight: '700' },
  escurecedor: {
    flex: 1,
    backgroundColor: 'rgba(21, 24, 33, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  cartaoDeSenha: {
    backgroundColor: cores.superficie,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },
  cartaoTitulo: { color: cores.texto, fontSize: 20, fontWeight: '900' },
  cartaoTexto: { color: cores.textoFraco, fontSize: 14, lineHeight: 20 },
});
