import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { TipoConsumoTotem, temaTotem } from '../../totem/tema';

const LOGO_SCOOBY = require('../../../assets/scooby-logo.png');

/**
 * A primeira tela do totem desde 2026-11-26: "Comer aqui" ou "Para levar" com
 * um toque, e o cliente já está no cardápio. O nome ficou para o fim.
 */
type Props = {
  loja: string;
  nomeCliente?: string;
  aoEscolher: (tipo: TipoConsumoTotem) => void;
  aoVoltar?: () => void;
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
        <Image
          source={LOGO_SCOOBY}
          resizeMode="contain"
          accessibilityLabel="Logo Scooby Lanches"
          style={estilos.logo}
        />
        <View style={estilos.seloMarca}>
          <Text style={estilos.marca}>{loja}</Text>
        </View>
        <Text style={estilos.saudacao}>{nomeCliente ? `Olá, ${nomeCliente}!` : 'Bem-vindo! Toque para começar'}</Text>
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
          style={({ pressed }) => [
            estilos.cartaoOpcao,
            estilos.cartaoLocal,
            pressed && estilos.cartaoPressionado,
          ]}
        >
          <View style={[estilos.circuloIcone, { backgroundColor: temaTotem.laranjaSuave }]}>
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
          style={({ pressed }) => [
            estilos.cartaoOpcao,
            estilos.cartaoViagem,
            pressed && estilos.cartaoPressionado,
          ]}
        >
          <View style={[estilos.circuloIcone, { backgroundColor: temaTotem.roxoSuave }]}>
            <Text style={estilos.icone}>🛍️</Text>
          </View>
          <Text style={estilos.tituloOpcao}>Para levar</Text>
          <Text style={estilos.descricaoOpcao}>Embalado para viagem</Text>
        </Pressable>
      </View>

      {aoVoltar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={() => {
            aoInteragir();
            aoVoltar();
          }}
          style={estilos.botaoVoltar}
        >
          <Text style={estilos.textoVoltar}>← Voltar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  logo: { width: 150, height: 150, marginBottom: 4 },
  tela: {
    flex: 1,
    backgroundColor: temaTotem.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 26,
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
    gap: 10,
  },
  seloMarca: {
    backgroundColor: temaTotem.roxoSuave,
    borderColor: temaTotem.roxoBorda,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderRadius: 999,
  },
  marca: {
    color: temaTotem.roxoEscuro,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  saudacao: {
    color: temaTotem.laranja,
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
    borderColor: temaTotem.laranja,
  },
  cartaoViagem: {
    borderColor: temaTotem.roxo,
  },
  cartaoPressionado: {
    transform: [{ scale: 0.98 }],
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
    minHeight: 54,
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: temaTotem.superficieSuave,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoVoltar: {
    color: temaTotem.textoSecundario,
    fontSize: 18,
    fontWeight: '700',
  },
});
