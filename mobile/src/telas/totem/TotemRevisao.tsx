import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../../cores';
import { PreviaTotem } from '../../contrato';
import { formatarReais } from '../../totem/formato';

type Props = {
  previa: PreviaTotem;
  enviando: boolean;
  erro: string | null;
  aoVoltar: () => void;
  aoConfirmar: () => void;
  aoInteragir: () => void;
  aoPedirSaida: () => void;
};

export function TotemRevisao({
  previa,
  enviando,
  erro,
  aoVoltar,
  aoConfirmar,
  aoInteragir,
  aoPedirSaida,
}: Props) {
  return (
    <View style={estilos.tela} onTouchStart={aoInteragir}>
      <Pressable
        accessibilityLabel="Área administrativa"
        delayLongPress={5000}
        onLongPress={aoPedirSaida}
        style={estilos.cantoSecreto}
      />

      <Text style={estilos.titulo}>Revise seu pedido</Text>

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

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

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
            <Text style={estilos.textoSecundario}>Voltar ao cardápio</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Confirmar pedido"
            disabled={enviando}
            onPress={() => {
              aoInteragir();
              aoConfirmar();
            }}
            style={[estilos.botaoConfirmar, enviando && estilos.desligado]}
          >
            {enviando ? (
              <ActivityIndicator color="#111111" size="large" />
            ) : (
              <Text style={estilos.textoConfirmar}>
                {erro ? 'Tentar novamente' : 'Confirmar pedido'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, padding: 24, gap: 16 },
  cantoSecreto: { position: 'absolute', top: 0, left: 0, width: 80, height: 80 },
  titulo: { color: cores.texto, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  lista: { flex: 1 },
  listaConteudo: { gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: cores.superficie,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  info: { flex: 1, gap: 4 },
  nome: { color: cores.texto, fontSize: 22, fontWeight: '800' },
  unitario: { color: cores.textoFraco, fontSize: 16 },
  obs: { color: cores.acento, fontSize: 16, fontWeight: '600' },
  subtotal: { color: cores.texto, fontSize: 22, fontWeight: '900' },
  rodape: { maxWidth: 820, width: '100%', alignSelf: 'center', gap: 14 },
  linhaTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: cores.borda,
  },
  rotuloTotal: { color: cores.texto, fontSize: 26, fontWeight: '900' },
  valorTotal: { color: cores.acento, fontSize: 34, fontWeight: '900' },
  erro: { color: cores.perigo, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  acoes: { flexDirection: 'row', gap: 16 },
  botaoSecundario: {
    flex: 1,
    minHeight: 68,
    borderRadius: 14,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSecundario: { color: cores.texto, fontSize: 20, fontWeight: '800' },
  botaoConfirmar: {
    flex: 2,
    minHeight: 68,
    borderRadius: 14,
    backgroundColor: cores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoConfirmar: { color: '#111111', fontSize: 24, fontWeight: '900' },
  desligado: { opacity: 0.45 },
});
