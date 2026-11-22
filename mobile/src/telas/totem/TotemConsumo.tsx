import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TipoConsumoTotem, temaTotem } from '../../totem/tema';

type Props = {
  loja: string;
  nomeCliente: string;
  aoEscolher: (tipo: TipoConsumoTotem) => void;
  aoVoltar: () => void;
  aoInteragir: () => void;
  aoPedirSaida: () => void;
};

export function TotemConsumo({
  loja,
  nomeCliente,
  aoEscolher,
  aoVoltar,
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

      <View style={estilos.topo}>
        <Text style={estilos.marca}>{loja}</Text>
        <Text style={estilos.saudacao}>Olá, {nomeCliente}!</Text>
        <Text style={estilos.titulo}>Onde você prefere comer?</Text>
      </View>

      <View style={estilos.opcoes}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Consumir no local"
          onPress={() => {
            aoInteragir();
            aoEscolher('LOCAL');
          }}
          style={[estilos.cartaoOpcao, estilos.cartaoLocal]}
        >
          <View style={[estilos.circuloIcone, { backgroundColor: temaTotem.roxoSuave }]}>
            <Text style={estilos.icone}>🍽️</Text>
          </View>
          <Text style={estilos.tituloOpcao}>Consumir no local</Text>
          <Text style={estilos.descricaoOpcao}>Servido na bandeja para aproveitar aqui</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Para levar"
          onPress={() => {
            aoInteragir();
            aoEscolher('VIAGEM');
          }}
          style={[estilos.cartaoOpcao, estilos.cartaoViagem]}
        >
          <View style={[estilos.circuloIcone, { backgroundColor: temaTotem.azulSuave }]}>
            <Text style={estilos.icone}>🛍️</Text>
          </View>
          <Text style={estilos.tituloOpcao}>Para levar</Text>
          <Text style={estilos.descricaoOpcao}>Embalado para viagem</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar para o nome"
        onPress={() => {
          aoInteragir();
          aoVoltar();
        }}
        style={estilos.botaoVoltar}
      >
        <Text style={estilos.textoVoltar}>← Trocar nome</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: temaTotem.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 28,
  },
  cantoSecreto: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 96,
    height: 96,
  },
  topo: {
    alignItems: 'center',
    gap: 8,
  },
  marca: {
    color: temaTotem.laranja,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  saudacao: {
    color: temaTotem.roxo,
    fontSize: 24,
    fontWeight: '800',
  },
  titulo: {
    color: temaTotem.texto,
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
  },
  opcoes: {
    flexDirection: 'row',
    gap: 24,
    width: '100%',
    maxWidth: 840,
    justifyContent: 'center',
  },
  cartaoOpcao: {
    flex: 1,
    minHeight: 280,
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  cartaoLocal: {
    borderColor: temaTotem.roxo,
  },
  cartaoViagem: {
    borderColor: temaTotem.azul,
  },
  circuloIcone: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icone: {
    fontSize: 48,
  },
  tituloOpcao: {
    color: temaTotem.texto,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  descricaoOpcao: {
    color: temaTotem.textoSecundario,
    fontSize: 17,
    textAlign: 'center',
    lineHeight: 23,
  },
  botaoVoltar: {
    minHeight: 56,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoVoltar: {
    color: temaTotem.textoSecundario,
    fontSize: 19,
    fontWeight: '700',
  },
});
