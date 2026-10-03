/**
 * A porta de entrada: quem está usando este aparelho?
 *
 * Decisão do Vitor (V2 Fase 4): um app só, com dois papéis. A visão já dizia
 * que o app do dono "na loja, vira mais um atendente" — num projeto só isso
 * sai de graça, e em dois exigiria instalar dois aplicativos no mesmo celular.
 *
 * **Esta tela não é um menu que fica no caminho.** Ela aparece exatamente
 * quando o aparelho não sabe quem é: sem caixa pareado e sem sessão de dono.
 * O celular do garçom, que pareou uma vez, vai direto ao salão em toda
 * abertura — a pergunta não se repete (ver o `App.tsx`).
 */

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';

type Props = {
  aoEscolherAtendente: () => void;
  aoEscolherDono: () => void;
};

export function EntradaTela({ aoEscolherAtendente, aoEscolherDono }: Props) {
  return (
    <View style={estilos.tela}>
      <View style={estilos.centro}>
        <Text style={estilos.marca}>Projeto Turing</Text>
        <Text style={estilos.subtitulo}>Quem está usando este aparelho?</Text>
      </View>

      <View style={estilos.escolhas}>
        <Pressable style={estilos.cartao} onPress={aoEscolherAtendente}>
          <Text style={estilos.cartaoTitulo}>Atendente</Text>
          <Text style={estilos.cartaoTexto}>
            Lançar pedido nas mesas. Precisa do código do caixa, lido na tela de
            Configurações do PDV. Funciona na rede da loja, sem internet.
          </Text>
        </Pressable>

        <Pressable style={estilos.cartao} onPress={aoEscolherDono}>
          <Text style={estilos.cartaoTitulo}>Dono</Text>
          <Text style={estilos.cartaoTexto}>
            Acompanhar a loja de longe. Precisa de e-mail, senha e internet — e
            mostra o que o caixa já fechou, não o que está acontecendo agora.
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, justifyContent: 'center' },
  centro: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 36, gap: 8 },
  marca: { color: cores.acento, fontSize: 30, fontWeight: '800' },
  subtitulo: { color: cores.textoFraco, fontSize: 16, textAlign: 'center' },
  escolhas: { paddingHorizontal: 20, gap: 14 },
  cartao: {
    backgroundColor: cores.superficie,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    gap: 8,
  },
  cartaoTitulo: { color: cores.texto, fontSize: 21, fontWeight: '800' },
  cartaoTexto: { color: cores.textoFraco, fontSize: 14, lineHeight: 20 },
});
