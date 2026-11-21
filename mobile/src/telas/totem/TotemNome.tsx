import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { temaTotem } from '../../totem/tema';

type Props = {
  loja: string;
  nomeInicial: string;
  aoAvancar: (nome: string) => void;
  aoInteragir: () => void;
  aoPedirSaida: () => void;
};

export function TotemNome({ loja, nomeInicial, aoAvancar, aoInteragir, aoPedirSaida }: Props) {
  const [nome, setNome] = useState(nomeInicial);
  const nomeLimpo = nome.trim();

  function continuar() {
    aoInteragir();
    if (!nomeLimpo) return;
    aoAvancar(nomeLimpo);
  }

  return (
    <KeyboardAvoidingView
      style={estilos.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onTouchStart={aoInteragir}
    >
      <Pressable
        accessibilityLabel="Área administrativa"
        delayLongPress={5000}
        onLongPress={aoPedirSaida}
        style={estilos.cantoSecreto}
      />

      <View style={estilos.cartao}>
        <View style={estilos.seloMarca}>
          <Text style={estilos.textoSelo}>{loja}</Text>
        </View>

        <Text style={estilos.titulo}>Qual é o seu nome?</Text>
        <Text style={estilos.subtitulo}>
          Vamos usar seu nome para chamar o seu pedido com carinho.
        </Text>

        <TextInput
          accessibilityLabel="Digite seu nome"
          placeholder="Digite seu nome aqui"
          placeholderTextColor={temaTotem.textoFraco}
          value={nome}
          onChangeText={(texto) => {
            aoInteragir();
            setNome(texto);
          }}
          maxLength={40}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={continuar}
          style={estilos.campo}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continuar"
          disabled={!nomeLimpo}
          onPress={continuar}
          style={[estilos.botao, !nomeLimpo && estilos.botaoDesligado]}
        >
          <Text style={estilos.textoBotao}>Continuar →</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: temaTotem.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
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
    gap: 20,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  seloMarca: {
    backgroundColor: temaTotem.laranjaSuave,
    borderColor: temaTotem.laranja,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
  },
  textoSelo: {
    color: temaTotem.roxoEscuro,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  titulo: {
    color: temaTotem.texto,
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitulo: {
    color: temaTotem.textoSecundario,
    fontSize: 19,
    textAlign: 'center',
    lineHeight: 26,
  },
  campo: {
    width: '100%',
    minHeight: 72,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: temaTotem.roxo,
    backgroundColor: temaTotem.fundo,
    paddingHorizontal: 24,
    fontSize: 26,
    fontWeight: '700',
    color: temaTotem.texto,
    textAlign: 'center',
  },
  botao: {
    width: '100%',
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: temaTotem.roxo,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  botaoDesligado: {
    opacity: 0.35,
  },
  textoBotao: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
});
