import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { temaTotem } from '../../totem/tema';

const LINHAS_NUMERICAS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

type Props = {
  erro: string | null;
  verificando: boolean;
  aoConfirmar: (senha: string) => void;
  aoCancelar: () => void;
  aoInteragir?: () => void;
};

export function TotemSaida({ erro, verificando, aoConfirmar, aoCancelar, aoInteragir }: Props) {
  const [senha, setSenha] = useState('');

  function digitar(d: string) {
    aoInteragir?.();
    setSenha((atual) => (atual.length < 12 ? atual + d : atual));
  }

  function apagar() {
    aoInteragir?.();
    setSenha((atual) => atual.slice(0, -1));
  }

  function limpar() {
    aoInteragir?.();
    setSenha('');
  }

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
          {LINHAS_NUMERICAS.map((linha) => (
            <View key={linha.join('')} style={estilos.linhaTeclado}>
              {linha.map((d) => (
                <Pressable
                  key={d}
                  accessibilityRole="button"
                  accessibilityLabel={d}
                  disabled={verificando}
                  onPress={() => digitar(d)}
                  style={({ pressed }) => [
                    estilos.tecla,
                    pressed && estilos.teclaPressionada,
                    verificando && estilos.desligado,
                  ]}
                >
                  <Text style={estilos.textoTecla}>{d}</Text>
                </Pressable>
              ))}
            </View>
          ))}

          <View style={estilos.linhaTeclado}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpar senha"
              disabled={verificando || senha.length === 0}
              onPress={limpar}
              style={({ pressed }) => [
                estilos.tecla,
                estilos.teclaLimpar,
                pressed && estilos.teclaPressionada,
                (verificando || senha.length === 0) && estilos.desligado,
              ]}
            >
              <Text style={estilos.textoAcaoTecla}>Limpar</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="0"
              disabled={verificando}
              onPress={() => digitar('0')}
              style={({ pressed }) => [
                estilos.tecla,
                pressed && estilos.teclaPressionada,
                verificando && estilos.desligado,
              ]}
            >
              <Text style={estilos.textoTecla}>0</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apagar"
              disabled={verificando || senha.length === 0}
              onPress={apagar}
              style={({ pressed }) => [
                estilos.tecla,
                estilos.teclaApagar,
                pressed && estilos.teclaApagarPressionada,
                (verificando || senha.length === 0) && estilos.desligado,
              ]}
            >
              <Text style={estilos.textoApagar}>⌫ Apagar</Text>
            </Pressable>
          </View>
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
    maxWidth: 500,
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
  tecladoContainer: { width: '100%', maxWidth: 380, gap: 10 },
  linhaTeclado: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  tecla: {
    flex: 1,
    height: 62,
    borderRadius: 14,
    backgroundColor: temaTotem.fundo,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teclaPressionada: {
    backgroundColor: temaTotem.roxoSuave,
    borderColor: temaTotem.roxo,
  },
  textoTecla: { color: temaTotem.texto, fontSize: 26, fontWeight: '800' },
  teclaLimpar: { backgroundColor: temaTotem.superficieSuave },
  textoAcaoTecla: { color: temaTotem.textoSecundario, fontSize: 16, fontWeight: '800' },
  teclaApagar: {
    backgroundColor: temaTotem.laranjaSuave,
    borderColor: temaTotem.laranja,
  },
  teclaApagarPressionada: {
    backgroundColor: temaTotem.laranja,
  },
  textoApagar: { color: temaTotem.roxoEscuro, fontSize: 16, fontWeight: '900' },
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
  desligado: { opacity: 0.4 },
});
