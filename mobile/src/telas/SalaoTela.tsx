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
 *
 * O botão "Totem" abre pela direita o painel dos pedidos do totem aguardando
 * pagamento (B2.3, **temporário** até o totem ter API de pagamento própria).
 * Tocar num pedido abre o MESMO `PagamentoTela` da mesa, aqui dentro, para não
 * mexer na navegação do `App.tsx`; voltar ou concluir reabre o painel, que relê.
 *
 * O topo diz quem está atendendo neste celular ("Atendendo: Fulano · trocar",
 * B2.2): é com esse nome que os pedidos saem. "trocar" volta à lista do App.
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
import { ComandaDoTotem, MesaDoSalao } from '../contrato';
import { Conexao, FalhaDoNucleo, mesas as buscarMesas } from '../nucleo';
import { Cartao, Toque } from '../ui';
import { PagamentoTela } from './PagamentoTela';
import { PainelDoTotem } from './PainelDoTotem';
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
  /** O nome de quem está atendendo neste celular (B2.2). */
  atendente: string;
  /** Volta à lista "Quem está atendendo?". */
  aoTrocarAtendente: () => void;
  /** Muda quando algo aconteceu lá fora (um pedido foi enviado) e o salão
   * precisa ser lido de novo. */
  recarregarEm?: number;
};

const COLUNAS = 5;

export function SalaoTela({
  conexao,
  loja,
  aoEscolherMesa,
  aoFalhar,
  aoDesconectar,
  atendente,
  aoTrocarAtendente,
  recarregarEm,
}: Props) {
  const [salao, setSalao] = useState<MesaDoSalao[] | null>(null);
  // Nasce `true`: a primeira leitura começa junto com a tela, e marcar isso
  // dentro do efeito seria `setState` síncrono no corpo dele — o que dispara
  // uma segunda renderização à toa e o lint do React reprova.
  const [recarregando, setRecarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  /** Busca rápida pelo número da mesa (só dígitos). */
  const [numeroBuscado, setNumeroBuscado] = useState('');
  const [painelDoTotem, setPainelDoTotem] = useState(false);
  /** O pedido do totem em pagamento, com o aviso da pré-conta (ou `null`). */
  const [pagandoTotem, setPagandoTotem] = useState<{
    pedido: ComandaDoTotem;
    avisoDaPreConta: string | null;
  } | null>(null);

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

  if (pagandoTotem !== null) {
    const voltarAoPainel = () => {
      setPagandoTotem(null);
      setPainelDoTotem(true);
    };
    return (
      <PagamentoTela
        conexao={conexao}
        comandaId={pagandoTotem.pedido.id}
        numeroDaMesa={null}
        numeroDoTotem={pagandoTotem.pedido.numero}
        avisoDaPreConta={pagandoTotem.avisoDaPreConta}
        aoVoltar={voltarAoPainel}
        aoConcluir={voltarAoPainel}
        // Pedido do totem não ocupa mesa: a grade não muda, e o painel relê ao reabrir.
        aoMudar={() => undefined}
        aoFalhar={aoFalhar}
      />
    );
  }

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
        <View style={estilos.topoLinha}>
          <View style={estilos.topoEsquerda}>
            <Text style={estilos.marca} numberOfLines={1}>
              {loja.toUpperCase()}
            </Text>
            <Text accessibilityRole="header" style={estilos.titulo}>
              Salão
            </Text>
          </View>
          <View style={estilos.topoDireita}>
            <View style={[estilos.badge, estilos.badgeLivre]}>
              <Text style={[estilos.badgeTextoLivre, numerosTabulares]}>{livres} livres</Text>
            </View>
            <View style={[estilos.badge, estilos.badgeOcupada]}>
              <Text style={[estilos.badgeTextoOcupada, numerosTabulares]}>{ocupadas} ocupadas</Text>
            </View>
            <Toque
              accessibilityRole="button"
              accessibilityLabel="Abrir pedidos do totem"
              onPress={() => setPainelDoTotem(true)}
              hitSlop={6}
              style={[estilos.badge, estilos.badgeTotem]}
            >
              <Text style={estilos.badgeTextoTotem}>Totem</Text>
            </Toque>
            <Toque
              accessibilityRole="button"
              accessibilityLabel="Desconectar deste caixa"
              onPress={aoDesconectar}
              hitSlop={8}
              style={estilos.sair}
            >
              <IconeSair cor={visual.textoFraco} tamanho={20} />
            </Toque>
          </View>
        </View>

        <View style={estilos.atendendo}>
          <Text style={estilos.atendendoTexto} numberOfLines={1}>
            Atendendo: <Text style={estilos.atendendoNome}>{atendente}</Text>
          </Text>
          <Text style={estilos.atendendoTexto}>·</Text>
          <Toque
            accessibilityRole="button"
            accessibilityLabel="Trocar quem está atendendo"
            onPress={aoTrocarAtendente}
            hitSlop={12}
          >
            <Text style={estilos.trocar}>trocar</Text>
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
        numColumns={COLUNAS}
        columnWrapperStyle={estilos.linha}
        removeClippedSubviews
        contentContainerStyle={estilos.grade}
        refreshControl={
          <RefreshControl
            refreshing={recarregando}
            onRefresh={carregar}
            tintColor={cores.acento}
            colors={[cores.acento]}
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

      <PainelDoTotem
        conexao={conexao}
        aberto={painelDoTotem}
        aoFechar={() => setPainelDoTotem(false)}
        aoPagar={(pedido, avisoDaPreConta) => {
          setPainelDoTotem(false);
          setPagandoTotem({ pedido, avisoDaPreConta });
        }}
        aoFalhar={aoFalhar}
      />
    </View>
  );
}

/** A última linha da grade de 5 colunas não pode esticar os cartões que sobram. */
function comEnchimento(mesas: MesaDoSalao[]): MesaDoSalao[] {
  const sobra = (COLUNAS - (mesas.length % COLUNAS)) % COLUNAS;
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
      <Text style={[estilos.numero, ocupada && estilos.numeroOcupado, numerosTabulares]}>
        {mesa.numero}
      </Text>
      {/* Escrito como veio do Núcleo. O app nunca soma nem formata dinheiro. */}
      {ocupada ? (
        <Text
          style={[estilos.total, numerosTabulares]}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          numberOfLines={1}
        >
          R$ {mesa.total}
        </Text>
      ) : (
        <Text style={estilos.situacao} numberOfLines={1}>
          livre
        </Text>
      )}
    </Toque>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: visual.fundo },
  centro: { justifyContent: 'center', alignItems: 'center' },
  cabecalho: {
    paddingTop: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: visual.borda,
    backgroundColor: visual.fundo,
  },
  topoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topoEsquerda: { flexShrink: 1 },
  topoDireita: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  marca: { color: visual.acento, fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  titulo: { color: visual.texto, fontSize: 22, fontWeight: '800', lineHeight: 26 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeLivre: { backgroundColor: visual.livreFundo },
  badgeOcupada: { backgroundColor: visual.ocupadaPilula },
  badgeTextoLivre: { color: visual.livreTexto, fontSize: 12, fontWeight: '700' },
  badgeTextoOcupada: { color: visual.ocupadaTag, fontSize: 12, fontWeight: '700' },
  badgeTotem: {
    backgroundColor: visual.cartaoNoPedido,
    borderWidth: 1,
    borderColor: visual.acentoBordaSuave,
  },
  badgeTextoTotem: { color: visual.acentoDestaque, fontSize: 12, fontWeight: '800' },
  sair: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  atendendo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  atendendoTexto: { color: visual.textoFraco, fontSize: 13, flexShrink: 1 },
  atendendoNome: { color: visual.texto, fontWeight: '700' },
  trocar: { color: visual.acentoDestaque, fontSize: 13, fontWeight: '700' },
  filtros: { alignItems: 'center', gap: 8, paddingTop: 10, paddingBottom: 10 },
  busca: {
    width: 82,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: visual.superficie,
    borderWidth: 1,
    borderColor: visual.borda,
  },
  buscaCampo: { flex: 1, color: visual.texto, fontSize: 14, padding: 0 },
  enchimento: { flex: 1 },
  erroCartao: { marginHorizontal: 14, marginTop: 8 },
  grade: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 28 },
  linha: { gap: 7 },
  cartao: {
    flex: 1,
    marginBottom: 7,
    minHeight: 66,
    borderRadius: 13,
    paddingVertical: 7,
    paddingHorizontal: 3,
    backgroundColor: visual.cartao,
    borderWidth: 1.5,
    borderColor: visual.livreBorda,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  cartaoOcupado: {
    backgroundColor: visual.ocupadaFundo,
    borderColor: visual.ocupadaBorda,
  },
  numero: { color: visual.texto, fontSize: 18, fontWeight: '800' },
  numeroOcupado: { color: visual.ocupadaTexto },
  situacao: { color: visual.textoFraco, fontSize: 11, fontWeight: '500' },
  total: { color: visual.ocupada, fontSize: 10.5, fontWeight: '800' },
  vazio: { color: cores.textoFraco, padding: 24, textAlign: 'center', lineHeight: 21 },
  erro: { color: cores.perigo, lineHeight: 21 },
});
