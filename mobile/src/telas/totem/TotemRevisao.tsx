import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PreviaTotem } from '../../contrato';
import { formatarReais } from '../../totem/formato';
import { TipoConsumoTotem, temaTotem } from '../../totem/tema';

type Props = {
  nomeCliente: string;
  tipoConsumo: TipoConsumoTotem;
  previa: PreviaTotem;
  enviando: boolean;
  erro: string | null;
  aoVoltar: () => void;
  aoConfirmar: () => void;
  aoInteragir: () => void;
  aoPedirSaida: () => void;
};

export function TotemRevisao({
  nomeCliente,
  tipoConsumo,
  previa,
  enviando,
  erro,
  aoVoltar,
  aoConfirmar,
  aoInteragir,
  aoPedirSaida,
}: Props) {
  const rotuloConsumo = tipoConsumo === 'LOCAL' ? 'Consumir no local' : 'Para levar';

  return (
    <View style={estilos.tela} onTouchStart={aoInteragir}>
      <Pressable
        accessibilityLabel="Área administrativa"
        delayLongPress={5000}
        onLongPress={aoPedirSaida}
        style={estilos.cantoSecreto}
      />

      <View style={estilos.cabecalho}>
        <Text style={estilos.titulo}>Confira seu pedido</Text>
        <View style={estilos.seloCliente}>
          <Text style={estilos.textoSelo}>
            {nomeCliente} · {rotuloConsumo}
          </Text>
        </View>
      </View>

      <ScrollView style={estilos.lista} contentContainerStyle={estilos.listaConteudo}>
        {previa.linhas.map((linha, indice) => (
          <View key={`${linha.produto_id}-${indice}`} style={estilos.linha}>
            <View style={estilos.info}>
              <Text style={estilos.nome}>{`${linha.quantidade}x ${linha.nome}`}</Text>
              <Text style={estilos.unitario}>{`Unitário: ${formatarReais(linha.unitario)}`}</Text>
              {linha.observacao ? (
                <Text style={estilos.obs}>{`Obs: ${linha.observacao}`}</Text>
              ) : null}
            </View>
            <Text style={estilos.subtotal}>{formatarReais(linha.subtotal)}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={estilos.rodape}>
        <View style={estilos.linhaTotal}>
          <Text style={estilos.rotuloTotal}>TOTAL</Text>
          <Text style={estilos.valorTotal}>{formatarReais(previa.total)}</Text>
        </View>

        <Text style={estilos.avisoCaixa}>
          Depois de confirmar, leve seu número ao caixa para pagar.
        </Text>

        {erro ? (
          <View style={estilos.bannerErro}>
            <Text style={estilos.erro}>{erro}</Text>
          </View>
        ) : null}

        <View style={estilos.acoes}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar ao cardápio"
            disabled={enviando}
            onPress={() => {
              aoInteragir();
              aoVoltar();
            }}
            style={[estilos.botaoSecundario, enviando && estilos.desligado]}
          >
            <Text style={estilos.textoSecundario}>← Voltar ao cardápio</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Confirmar e pagar no caixa"
            disabled={enviando}
            onPress={() => {
              aoInteragir();
              aoConfirmar();
            }}
            style={[estilos.botaoConfirmar, enviando && estilos.desligado]}
          >
            {enviando ? (
              <ActivityIndicator color="#FFFFFF" size="large" />
            ) : (
              <Text style={estilos.textoConfirmar}>
                {erro ? 'Tentar novamente' : 'Confirmar e pagar no caixa'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: temaTotem.fundo, padding: 28, gap: 18 },
  cantoSecreto: { position: 'absolute', top: 0, left: 0, width: 96, height: 96 },
  cabecalho: { alignItems: 'center', gap: 10 },
  titulo: { color: temaTotem.texto, fontSize: 34, fontWeight: '900', textAlign: 'center' },
  seloCliente: {
    backgroundColor: temaTotem.roxoSuave,
    borderColor: temaTotem.roxoBorda,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 999,
  },
  textoSelo: { color: temaTotem.roxoEscuro, fontSize: 16, fontWeight: '800' },
  lista: { flex: 1 },
  listaConteudo: { gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: temaTotem.superficie,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: temaTotem.borda,
  },
  info: { flex: 1, gap: 4 },
  nome: { color: temaTotem.texto, fontSize: 22, fontWeight: '800' },
  unitario: { color: temaTotem.textoSecundario, fontSize: 16 },
  obs: { color: temaTotem.roxo, fontSize: 16, fontWeight: '700' },
  subtotal: { color: temaTotem.laranjaTexto, fontSize: 22, fontWeight: '900' },
  rodape: {
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
    gap: 14,
    backgroundColor: temaTotem.superficie,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: temaTotem.borda,
  },
  linhaTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rotuloTotal: { color: temaTotem.texto, fontSize: 26, fontWeight: '900' },
  valorTotal: { color: temaTotem.laranja, fontSize: 36, fontWeight: '900' },
  avisoCaixa: {
    color: temaTotem.textoSecundario,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  bannerErro: {
    backgroundColor: temaTotem.perigoSuave,
    borderColor: temaTotem.perigo,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  erro: { color: temaTotem.perigo, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  acoes: { flexDirection: 'row', gap: 16 },
  botaoSecundario: {
    flex: 1,
    minHeight: 68,
    borderRadius: 16,
    backgroundColor: temaTotem.superficieSuave,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSecundario: { color: temaTotem.texto, fontSize: 20, fontWeight: '800' },
  botaoConfirmar: {
    flex: 2,
    minHeight: 68,
    borderRadius: 16,
    backgroundColor: temaTotem.laranja,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: temaTotem.laranjaEscuro,
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  textoConfirmar: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  desligado: { opacity: 0.45 },
});
