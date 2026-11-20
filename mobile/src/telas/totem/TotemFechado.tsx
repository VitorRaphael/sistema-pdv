import { Pressable, StyleSheet, Text, View } from 'react-native';

import { temaTotem } from '../../totem/tema';

type Props = {
  loja: string;
  aoPedirSaida: () => void;
};

export function TotemFechado({ loja, aoPedirSaida }: Props) {
  return (
    <View style={estilos.tela}>
      <Pressable
        accessibilityLabel="Área administrativa"
        delayLongPress={5000}
        onLongPress={aoPedirSaida}
        style={estilos.cantoSecreto}
      />
      <View style={estilos.cartao}>
        <View style={estilos.selo}>
          <Text style={estilos.loja}>{loja}</Text>
        </View>
        <Text style={estilos.titulo}>Totem fechado no momento</Text>
        <Text style={estilos.subtitulo}>
          Aguardando a abertura do caixa. Assim que o atendimento começar, o cardápio aparecerá aqui.
        </Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: temaTotem.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  cantoSecreto: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 96,
    height: 96,
  },
  cartao: {
    width: '100%',
    maxWidth: 680,
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    padding: 40,
    alignItems: 'center',
    gap: 18,
    borderWidth: 1,
    borderColor: temaTotem.borda,
  },
  selo: {
    backgroundColor: temaTotem.laranjaSuave,
    borderColor: temaTotem.laranja,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
  },
  loja: {
    color: temaTotem.roxoEscuro,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  titulo: {
    color: temaTotem.texto,
    fontSize: 36,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitulo: {
    color: temaTotem.textoSecundario,
    fontSize: 20,
    textAlign: 'center',
    lineHeight: 28,
  },
});
