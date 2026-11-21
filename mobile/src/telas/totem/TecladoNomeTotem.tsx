import { Pressable, StyleSheet, Text, View } from 'react-native';

import { temaTotem } from '../../totem/tema';

const LINHA_1 = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'] as const;
const LINHA_2 = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'] as const;
const LINHA_3 = ['Z', 'X', 'C', 'V', 'B', 'N', 'M'] as const;

type Props = {
  aoDigitar: (caractere: string) => void;
  aoApagar: () => void;
  aoLimpar: () => void;
  aoFechar: () => void;
  podeLimpar: boolean;
};

/**
 * Teclado próprio do totem para digitar o nome do cliente:
 * - Impede a abertura do teclado nativo do Android (evitando saída do modo quiosque).
 * - Apenas letras A–Z sem acentos e sem emojis (compatível com impressoras térmicas).
 * - Usa `flex: 1` nas linhas e teclas para preencher ~45% da altura de qualquer tablet,
 *   mantendo teclas grandes, espaçadas e confortáveis ao toque.
 */
export function TecladoNomeTotem({
  aoDigitar,
  aoApagar,
  aoLimpar,
  aoFechar,
  podeLimpar,
}: Props) {
  function renderLetra(letra: string) {
    return (
      <Pressable
        key={letra}
        accessibilityRole="button"
        accessibilityLabel={`Tecla ${letra}`}
        onPress={() => aoDigitar(letra)}
        style={({ pressed }) => [estilos.tecla, pressed && estilos.teclaPressionada]}
      >
        {({ pressed }) => (
          <Text style={[estilos.textoTecla, pressed && estilos.textoTeclaPressionada]}>
            {letra}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <View style={estilos.container} accessibilityLabel="Teclado do totem">
      <View style={estilos.linha}>{LINHA_1.map(renderLetra)}</View>

      <View style={[estilos.linha, estilos.linhaRecuada]}>{LINHA_2.map(renderLetra)}</View>

      <View style={estilos.linha}>
        {LINHA_3.map(renderLetra)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Apagar letra"
          onPress={aoApagar}
          style={({ pressed }) => [
            estilos.tecla,
            estilos.teclaApagar,
            pressed && estilos.teclaApagarPressionada,
          ]}
        >
          <Text style={estilos.textoApagar}>⌫</Text>
        </Pressable>
      </View>

      <View style={estilos.linha}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Limpar nome"
          disabled={!podeLimpar}
          onPress={aoLimpar}
          style={({ pressed }) => [
            estilos.teclaAcao,
            !podeLimpar && estilos.desligada,
            pressed && estilos.teclaAcaoPressionada,
          ]}
        >
          <Text style={estilos.textoAcao}>Limpar</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Espaço"
          onPress={() => aoDigitar(' ')}
          style={({ pressed }) => [
            estilos.tecla,
            estilos.teclaEspaco,
            pressed && estilos.teclaPressionada,
          ]}
        >
          {({ pressed }) => (
            <Text style={[estilos.textoEspaco, pressed && estilos.textoTeclaPressionada]}>
              ESPAÇO
            </Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar teclado"
          onPress={aoFechar}
          style={({ pressed }) => [estilos.teclaAcao, pressed && estilos.teclaAcaoPressionada]}
        >
          <Text style={estilos.textoAcao}>Fechar ⌄</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 1180,
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    padding: 18,
    gap: 14,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  linha: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  linhaRecuada: {
    paddingHorizontal: 32,
  },
  tecla: {
    flex: 1,
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: temaTotem.fundo,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  teclaPressionada: {
    backgroundColor: temaTotem.roxo,
    borderColor: temaTotem.roxoEscuro,
    transform: [{ scale: 0.96 }],
  },
  textoTecla: {
    color: temaTotem.texto,
    fontSize: 32,
    fontWeight: '900',
  },
  textoTeclaPressionada: {
    color: '#FFFFFF',
  },
  teclaApagar: {
    flex: 1.6,
    backgroundColor: temaTotem.laranjaSuave,
    borderColor: temaTotem.laranja,
  },
  teclaApagarPressionada: {
    backgroundColor: temaTotem.laranja,
    transform: [{ scale: 0.96 }],
  },
  textoApagar: {
    color: temaTotem.roxoEscuro,
    fontSize: 32,
    fontWeight: '900',
  },
  teclaEspaco: {
    flex: 4,
    backgroundColor: temaTotem.superficieSuave,
  },
  textoEspaco: {
    color: temaTotem.textoSecundario,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 2,
  },
  teclaAcao: {
    flex: 1.4,
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: temaTotem.superficieSuave,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  teclaAcaoPressionada: {
    backgroundColor: temaTotem.roxoSuave,
    borderColor: temaTotem.roxo,
    transform: [{ scale: 0.97 }],
  },
  textoAcao: {
    color: temaTotem.texto,
    fontSize: 21,
    fontWeight: '800',
  },
  desligada: {
    opacity: 0.35,
  },
});
