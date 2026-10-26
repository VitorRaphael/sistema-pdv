/**
 * O salão: a mesma grade de mesas que está no balcão, no bolso do garçom.
 *
 * As cores são as do PDV de propósito (Vermelho Ferrari na ocupada, ver
 * `cores.ts`): quem olha a tela do caixa e quem olha o celular têm que estar
 * vendo a mesma coisa, ou o salão passa a ter duas verdades.
 *
 * O total de cada mesa é escrito como veio — string, sem conta nenhuma no app
 * (regra 1 do contrato).
 *
 * Não há atualização automática: o app **pergunta quando precisa** (o contrato
 * v1 não tem WebSocket nem push). Puxar para baixo recarrega, e voltar de um
 * pedido recarrega — que são os dois momentos em que o salão mudou.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { cores } from '../cores';
import { MesaDoSalao } from '../contrato';
import { Conexao, FalhaDoNucleo, mesas as buscarMesas } from '../nucleo';

type Props = {
  conexao: Conexao;
  loja: string;
  aoEscolherMesa: (mesa: MesaDoSalao) => void;
  aoFalhar: (falha: FalhaDoNucleo) => void;
  /** Muda quando algo aconteceu lá fora (um pedido foi enviado) e o salão
   * precisa ser lido de novo. */
  recarregarEm?: number;
};

export function SalaoTela({ conexao, loja, aoEscolherMesa, aoFalhar, recarregarEm }: Props) {
  const [salao, setSalao] = useState<MesaDoSalao[] | null>(null);
  // Nasce `true`: a primeira leitura começa junto com a tela, e marcar isso
  // dentro do efeito seria `setState` síncrono no corpo dele — o que dispara
  // uma segunda renderização à toa e o lint do React reprova.
  const [recarregando, setRecarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  /** A leitura em si. Todo `setState` daqui acontece DEPOIS do `await`. */
  const buscar = useCallback(async () => {
    try {
      const resposta = await buscarMesas(conexao);
      setSalao(resposta.mesas);
      // O erro é limpo no sucesso, e não antes de tentar: limpar antes seria
      // mais um `setState` síncrono, e a tela pisca sem motivo.
      setErro(null);
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo) {
        // Token caído (o dono gerou um QR novo) não é erro de tela: é fim do
        // pareamento, e quem trata é o App, mandando de volta para o QR.
        if (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO') {
          aoFalhar(falha);
          return;
        }
        setErro(falha.message);
      } else {
        setErro('Não foi possível ler o salão.');
      }
    } finally {
      setRecarregando(false);
    }
  }, [conexao, aoFalhar]);

  /** O gesto de puxar para baixo: aí sim a roda aparece antes da resposta. */
  const carregar = useCallback(() => {
    setRecarregando(true);
    buscar();
  }, [buscar]);

  useEffect(() => {
    // Dentro de uma função assíncrona, e não solto no corpo do efeito: é a
    // forma que a regra do React pede quando o `setState` vem de fora (aqui,
    // da resposta do Núcleo). Chamado solto, o analisador conta o `setState`
    // do `buscar` como se fosse síncrono.
    void (async () => {
      await buscar();
    })();
  }, [buscar, recarregarEm]);

  if (salao === null && recarregando) {
    return (
      <View style={[estilos.tela, estilos.centro]}>
        <ActivityIndicator color={cores.acento} size="large" />
      </View>
    );
  }

  return (
    <View style={estilos.tela}>
      <View style={estilos.cabecalho}>
        <Text style={estilos.loja}>{loja}</Text>
        <Text style={estilos.titulo}>Salão</Text>
      </View>

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <FlatList
        data={salao ?? []}
        keyExtractor={(mesa) => String(mesa.id)}
        numColumns={2}
        columnWrapperStyle={estilos.linha}
        contentContainerStyle={estilos.grade}
        refreshControl={
          <RefreshControl
            refreshing={recarregando}
            onRefresh={carregar}
            tintColor={cores.acento}
          />
        }
        ListEmptyComponent={
          !recarregando ? (
            <Text style={estilos.vazio}>
              Nenhuma mesa cadastrada no caixa. Puxe para baixo para tentar de novo.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => <CartaoDeMesa mesa={item} aoTocar={aoEscolherMesa} />}
      />
    </View>
  );
}

function CartaoDeMesa({
  mesa,
  aoTocar,
}: {
  mesa: MesaDoSalao;
  aoTocar: (mesa: MesaDoSalao) => void;
}) {
  const ocupada = mesa.status === 'OCUPADA';
  return (
    <Pressable
      style={[estilos.cartao, ocupada && estilos.cartaoOcupado]}
      onPress={() => aoTocar(mesa)}
    >
      <Text style={estilos.numero}>{mesa.numero}</Text>
      <Text style={[estilos.situacao, ocupada && estilos.situacaoOcupada]}>
        {ocupada ? 'OCUPADA' : 'LIVRE'}
      </Text>
      {/* Escrito como veio do Núcleo. O app nunca soma nem formata dinheiro. */}
      {ocupada ? <Text style={estilos.total}>R$ {mesa.total}</Text> : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  centro: { justifyContent: 'center', alignItems: 'center' },
  cabecalho: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  loja: { color: cores.acento, fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '800' },
  grade: { padding: 12, paddingBottom: 32 },
  linha: { gap: 12 },
  cartao: {
    flex: 1,
    margin: 6,
    minHeight: 112,
    borderRadius: 14,
    padding: 16,
    backgroundColor: cores.mesaFundo,
    borderWidth: 1,
    borderColor: cores.borda,
    justifyContent: 'space-between',
  },
  cartaoOcupado: {
    backgroundColor: cores.mesaOcupadaFundo,
    borderColor: cores.mesaOcupadaBorda,
  },
  numero: { color: cores.texto, fontSize: 30, fontWeight: '800' },
  situacao: { color: cores.textoFraco, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  situacaoOcupada: { color: cores.mesaOcupadaTag },
  total: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  vazio: { color: cores.textoFraco, padding: 24, textAlign: 'center', lineHeight: 21 },
  erro: { color: cores.perigo, paddingHorizontal: 20, paddingBottom: 8, lineHeight: 21 },
});
