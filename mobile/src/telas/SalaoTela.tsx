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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { cores } from '../cores';
import { MesaDoSalao } from '../contrato';
import { Conexao, FalhaDoNucleo, mesas as buscarMesas } from '../nucleo';
import { Cartao, Toque } from '../ui';
import {
  IconeBusca,
  IconeSair,
  PilulaNova,
  numerosTabulares,
  visual,
} from './visualAtendente';

type Filtro = 'todas' | 'livres' | 'ocupadas';

type Props = {
  conexao: Conexao;
  loja: string;
  aoEscolherMesa: (mesa: MesaDoSalao) => void;
  aoFalhar: (falha: FalhaDoNucleo) => void;
  /** Desparear este aparelho do caixa (o antigo botão de rodapé). */
  aoDesconectar: () => void;
  /** Muda quando algo aconteceu lá fora (um pedido foi enviado) e o salão
   * precisa ser lido de novo. */
  recarregarEm?: number;
};

export function SalaoTela({ conexao, loja, aoEscolherMesa, aoFalhar, aoDesconectar, recarregarEm }: Props) {
  const [salao, setSalao] = useState<MesaDoSalao[] | null>(null);
  // Nasce `true`: a primeira leitura começa junto com a tela, e marcar isso
  // dentro do efeito seria `setState` síncrono no corpo dele — o que dispara
  // uma segunda renderização à toa e o lint do React reprova.
  const [recarregando, setRecarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  /** Busca rápida pelo número da mesa (só dígitos). */
  const [numeroBuscado, setNumeroBuscado] = useState('');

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
    const porSituacao =
      filtro === 'todas'
        ? todas
        : todas.filter((m) => (m.status === 'OCUPADA') === (filtro === 'ocupadas'));
    return {
      ocupadas: cheias,
      livres: todas.length - cheias,
      visiveis: numeroBuscado
        ? porSituacao.filter((m) => String(m.numero).startsWith(numeroBuscado))
        : porSituacao,
    };
  }, [salao, filtro, numeroBuscado]);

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
        <Text style={estilos.marca}>{loja.toUpperCase()}</Text>
        <View style={estilos.linhaTitulo}>
          <View style={estilos.tituloEBadges}>
            <Text accessibilityRole="header" style={estilos.titulo}>
              Salão
            </Text>
            <View style={estilos.badge}>
              <View style={[estilos.bolinha, { backgroundColor: visual.livre }]} />
              <Text style={[estilos.badgeTexto, numerosTabulares]}>{livres} livres</Text>
            </View>
            <View style={estilos.badge}>
              <View style={[estilos.bolinha, { backgroundColor: visual.ocupada }]} />
              <Text style={[estilos.badgeTexto, numerosTabulares]}>{ocupadas} ocupadas</Text>
            </View>
          </View>
          <Toque
            accessibilityRole="button"
            accessibilityLabel="Desconectar deste caixa"
            onPress={aoDesconectar}
            style={estilos.sair}
          >
            <IconeSair cor={visual.textoFraco} />
          </Toque>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={estilos.filtros}
        >
          <View style={estilos.busca}>
            <IconeBusca cor={visual.textoFraco} tamanho={14} />
            <TextInput
              style={[estilos.buscaCampo, numerosTabulares]}
              value={numeroBuscado}
              onChangeText={(t) => setNumeroBuscado(t.replace(/\D/g, ''))}
              placeholder="Nº"
              placeholderTextColor={visual.textoFraco}
              keyboardType="number-pad"
              maxLength={3}
              selectionColor={visual.acento}
              cursorColor={visual.acento}
              accessibilityLabel="Buscar mesa pelo número"
            />
          </View>
          <PilulaNova rotulo="Todas" ativa={filtro === 'todas'} aoTocar={() => setFiltro('todas')} />
          <PilulaNova rotulo="Livres" ativa={filtro === 'livres'} aoTocar={() => setFiltro('livres')} />
          <PilulaNova
            rotulo="Ocupadas"
            ativa={filtro === 'ocupadas'}
            aoTocar={() => setFiltro('ocupadas')}
          />
        </ScrollView>
      </View>

      {erro ? (
        <Cartao tom="perigo" style={estilos.erroCartao}>
          <Text style={estilos.erro}>{erro}</Text>
        </Cartao>
      ) : null}

      <FlatList
        data={comEnchimento(visiveis)}
        keyExtractor={(mesa) => String(mesa.id)}
        numColumns={3}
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
        renderItem={({ item }) =>
          item.id < 0 ? (
            <View style={estilos.enchimento} />
          ) : (
            <CartaoDeMesa mesa={item} aoTocar={aoEscolherMesa} />
          )
        }
      />
    </View>
  );
}

/** A última linha da grade de 3 colunas não pode esticar os cartões que sobram. */
function comEnchimento(mesas: MesaDoSalao[]): MesaDoSalao[] {
  const sobra = (3 - (mesas.length % 3)) % 3;
  const vazias: MesaDoSalao[] = Array.from({ length: sobra }, (_, i) => ({
    id: -(i + 1),
    numero: 0,
    status: 'LIVRE',
    comanda_id: null,
    total: '0,00',
  }));
  return [...mesas, ...vazias];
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
      <View style={estilos.topoDoCartao}>
        <Text style={[estilos.numero, numerosTabulares]}>{mesa.numero}</Text>
        <View
          style={[estilos.indicador, { backgroundColor: ocupada ? visual.ocupada : visual.livre }]}
        />
      </View>
      {/* Escrito como veio do Núcleo. O app nunca soma nem formata dinheiro. */}
      {ocupada ? (
        <Text style={[estilos.total, numerosTabulares]}>R$ {mesa.total}</Text>
      ) : (
        <Text style={estilos.situacao}>LIVRE</Text>
      )}
    </Toque>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: visual.fundo },
  centro: { justifyContent: 'center', alignItems: 'center' },
  cabecalho: {
    paddingTop: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(39, 39, 42, 0.8)',
    backgroundColor: visual.fundo,
  },
  marca: { color: visual.acento, fontSize: 11, fontWeight: '700', letterSpacing: 0.9 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tituloEBadges: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  titulo: { color: visual.texto, fontSize: 24, fontWeight: '700' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: visual.superficie,
    borderWidth: 1,
    borderColor: visual.borda,
  },
  bolinha: { width: 6, height: 6, borderRadius: 3 },
  badgeTexto: { color: visual.texto, fontSize: 12 },
  sair: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  filtros: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  busca: {
    width: 96,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: visual.superficie,
    borderWidth: 1,
    borderColor: visual.borda,
  },
  buscaCampo: { flex: 1, color: visual.texto, fontSize: 14, padding: 0 },
  enchimento: { flex: 1 },
  erroCartao: { marginHorizontal: 16, marginTop: 8 },
  grade: { padding: 12, paddingTop: 12, paddingBottom: 32 },
  linha: { gap: 10 },
  cartao: {
    flex: 1,
    marginBottom: 10,
    minHeight: 92,
    borderRadius: visual.raio,
    padding: 12,
    backgroundColor: visual.cartao,
    borderWidth: 1,
    borderColor: visual.borda,
    justifyContent: 'space-between',
  },
  cartaoOcupado: {
    backgroundColor: visual.ocupadaFundo,
    borderColor: visual.ocupadaBorda,
  },
  topoDoCartao: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  numero: { color: visual.texto, fontSize: 24, fontWeight: '800' },
  indicador: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  situacao: { color: '#A1A1AA', fontSize: 11, fontWeight: '600', letterSpacing: 1.1 },
  total: { color: visual.texto, fontSize: 14, fontWeight: '700' },
  vazio: { color: cores.textoFraco, padding: 24, textAlign: 'center', lineHeight: 21 },
  erro: { color: cores.perigo, lineHeight: 21 },
});
