import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { temaTotem } from '../../totem/tema';
import { TecladoNumerico } from '../TecladoNumerico';

type Props = {
  erro: string | null;
  verificando: boolean;
  aoConfirmar: (senha: string) => void;
  aoCancelar: () => void;
  aoInteragir?: () => void;
};

export function TotemSaida({ erro, verificando, aoConfirmar, aoCancelar, aoInteragir }: Props) {
  const [senha, setSenha] = useState('');

  return (
    <View style={estilos.tela} onTouchStart={aoInteragir}>
      <View style={estilos.cartao}>
        <Text style={estilos.titulo}>Sair do modo totem</Text>
        <Text style={estilos.subtitulo}>Digite a Senha Operacional ou Master da loja</Text>

        <Text style={estilos.visor}>
          {senha.length > 0 ? '•'.repeat(senha.length) : '----'}
        </Text>

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

        <View style={estilos.tecladoContainer}>
          <TecladoNumerico
            desligado={verificando}
            aoDigitar={(d) => {
              aoInteragir?.();
              setSenha((atual) => (atual.length < 12 ? atual + d : atual));
            }}
            aoApagar={() => {
              aoInteragir?.();
              setSenha((atual) => atual.slice(0, -1));
            }}
          />
        </View>

        <View style={estilos.acoes}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancelar saída"
            disabled={verificando}
            onPress={aoCancelar}
            style={estilos.botaoCancelar}
          >
            <Text style={estilos.textoCancelar}>Cancelar</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Confirmar saída"
            disabled={verificando || senha.length === 0}
            onPress={() => aoConfirmar(senha)}
            style={[
              estilos.botaoConfirmar,
              (verificando || senha.length === 0) && estilos.desligado,
            ]}
          >
            <Text style={estilos.textoConfirmar}>
              {verificando ? 'Verificando...' : 'Confirmar saída'}
            </Text>
          </Pressable>
        </View>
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
    padding: 24,
  },
  cartao: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    padding: 28,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: temaTotem.borda,
  },
  titulo: { color: temaTotem.texto, fontSize: 28, fontWeight: '900' },
  subtitulo: { color: temaTotem.textoSecundario, fontSize: 17, textAlign: 'center' },
  visor: { color: temaTotem.roxo, fontSize: 36, fontWeight: '900', letterSpacing: 8, minHeight: 48 },
  erro: { color: temaTotem.perigo, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  tecladoContainer: { width: '100%', maxWidth: 340 },
  acoes: { flexDirection: 'row', gap: 14, width: '100%', marginTop: 8 },
  botaoCancelar: {
    flex: 1,
    minHeight: 60,
    borderRadius: 16,
    backgroundColor: temaTotem.superficieSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoCancelar: { color: temaTotem.texto, fontSize: 18, fontWeight: '800' },
  botaoConfirmar: {
    flex: 1,
    minHeight: 60,
    borderRadius: 16,
    backgroundColor: temaTotem.roxo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoConfirmar: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  desligado: { opacity: 0.45 },
});
