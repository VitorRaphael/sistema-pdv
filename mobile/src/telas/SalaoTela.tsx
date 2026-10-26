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

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { cores } from '../cores';
import { MesaDoSalao } from '../contrato';
import { Conexao, FalhaDoNucleo, mesas as buscarMesas } from '../nucleo';
import { Cabecalho, Cartao, Pilula, Ponto, Toque } from '../ui';

type Filtro = 'todas' | 'livres' | 'ocupadas';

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
  const [filtro, setFiltro] = useState<Filtro>('todas');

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

  // Contagem de mesas, não de dinheiro: a regra 1 do contrato fala de valores.
  const { ocupadas, livres, visiveis } = useMemo(() => {
    const todas = salao ?? [];
    const cheias = todas.filter((m) => m.status === 'OCUPADA').length;
    return {
      ocupadas: cheias,
      livres: todas.length - cheias,
      visiveis:
        filtro === 'todas'
          ? todas
          : todas.filter((m) => (m.status === 'OCUPADA') === (filtro === 'ocupadas')),
    };
  }, [salao, filtro]);

  if (salao === null && recarregando) {
    return (
      <View style={[estilos.tela, estilos.centro]}>
        <ActivityIndicator color={cores.acento} size="large" />
      </View>
    );
  }

  return (
    <View style={estilos.tela}>
      <Cabecalho sobretitulo={loja} titulo="Salão" />

      <View style={estilos.legenda}>
        <Ponto cor={cores.textoFraco} />
        <Text style={estilos.legendaTexto}>{livres} livres</Text>
        <Ponto cor={cores.mesaOcupadaBorda} />
        <Text style={estilos.legendaTexto}>{ocupadas} ocupadas</Text>
      </View>

      <View style={estilos.filtros}>
        <Pilula rotulo="Todas" ativa={filtro === 'todas'} aoTocar={() => setFiltro('todas')} />
        <Pilula rotulo="Livres" ativa={filtro === 'livres'} aoTocar={() => setFiltro('livres')} />
        <Pilula
          rotulo="Ocupadas"
          ativa={filtro === 'ocupadas'}
          aoTocar={() => setFiltro('ocupadas')}
        />
      </View>

      {erro ? (
        <Cartao tom="perigo" style={estilos.erroCartao}>
          <Text style={estilos.erro}>{erro}</Text>
        </Cartao>
      ) : null}

      <FlatList
        data={visiveis}
        keyExtractor={(mesa) => String(mesa.id)}
        numColumns={2}
        columnWrapperStyle={estilos.linha}
        removeClippedSubviews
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
              {filtro === 'todas'
                ? 'Nenhuma mesa cadastrada no caixa. Puxe para baixo para tentar de novo.'
                : 'Nenhuma mesa neste filtro.'}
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
    <Toque
      accessibilityRole="button"
      accessibilityLabel={
        ocupada ? `Mesa ${mesa.numero}, ocupada, total R$ ${mesa.total}` : `Mesa ${mesa.numero}, livre`
      }
      style={[estilos.cartao, ocupada && estilos.cartaoOcupado]}
      onPress={() => aoTocar(mesa)}
    >
      <Text style={estilos.numero}>{mesa.numero}</Text>
      <Text style={[estilos.situacao, ocupada && estilos.situacaoOcupada]}>
        {ocupada ? 'OCUPADA' : 'LIVRE'}
      </Text>
      {/* Escrito como veio do Núcleo. O app nunca soma nem formata dinheiro. */}
      {ocupada ? <Text style={estilos.total}>R$ {mesa.total}</Text> : null}
    </Toque>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  centro: { justifyContent: 'center', alignItems: 'center' },
  legenda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  legendaTexto: { color: cores.textoFraco, fontSize: 13, fontWeight: '700', marginRight: 10 },
  filtros: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 6 },
  erroCartao: { marginHorizontal: 20, marginBottom: 8 },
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
  numero: { color: cores.texto, fontSize: 32, fontWeight: '900' },
  situacao: { color: cores.textoFraco, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  situacaoOcupada: { color: cores.mesaOcupadaTag },
  total: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  vazio: { color: cores.textoFraco, padding: 24, textAlign: 'center', lineHeight: 21 },
  erro: { color: cores.perigo, lineHeight: 21 },
});
