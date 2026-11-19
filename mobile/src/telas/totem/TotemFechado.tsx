import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../../cores';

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
      <Text style={estilos.loja}>{loja}</Text>
      <Text style={estilos.titulo}>Totem fechado no momento</Text>
      <Text style={estilos.subtitulo}>
        Aguardando a abertura do caixa. Assim que o atendimento começar, o cardápio aparecerá aqui.
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 16,
  },
  cantoSecreto: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 80,
    height: 80,
  },
  loja: {
    color: cores.acento,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  titulo: {
    color: cores.texto,
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitulo: {
    color: cores.textoFraco,
    fontSize: 20,
    textAlign: 'center',
    maxWidth: 640,
    lineHeight: 28,
  },
});
