import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../../cores';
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
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  titulo: { color: cores.texto, fontSize: 30, fontWeight: '900' },
  subtitulo: { color: cores.textoFraco, fontSize: 18 },
  visor: { color: cores.acento, fontSize: 36, fontWeight: '900', letterSpacing: 8, minHeight: 48 },
  erro: { color: cores.perigo, fontSize: 18, fontWeight: '700' },
  tecladoContainer: { width: '100%', maxWidth: 360 },
  acoes: { flexDirection: 'row', gap: 16, width: '100%', maxWidth: 420, marginTop: 8 },
  botaoCancelar: {
    flex: 1,
    minHeight: 60,
    borderRadius: 14,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoCancelar: { color: cores.texto, fontSize: 18, fontWeight: '800' },
  botaoConfirmar: {
    flex: 1,
    minHeight: 60,
    borderRadius: 14,
    backgroundColor: cores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoConfirmar: { color: '#111111', fontSize: 18, fontWeight: '900' },
  desligado: { opacity: 0.45 },
});
