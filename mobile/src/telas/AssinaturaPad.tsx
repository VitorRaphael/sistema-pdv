/**
 * O quadro onde o funcionário assina com o dedo (consumo interno).
 *
 * É quem prova a retirada — no PDV a assinatura substituiu o PIN do gerente —,
 * então o quadro nasce vazio a cada abertura e "Limpar" apaga tudo. Os traços
 * vão a `aoMudar` já em JSON (ou `null` enquanto não for uma assinatura de
 * verdade); a regra do que vale está em `assinatura.ts`.
 *
 * `aoTocando` avisa a tela quando o dedo está no quadro: sem isso o
 * `ScrollView` de fora rouba o arrasto e a assinatura vira rolagem.
 */

import { useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Tracos, acrescentarPonto, assinaturaEmJson, novoTraco } from '../assinatura';
import { caminhoDoTraco } from '../dono/equipe';
import { Toque } from '../ui';
import { visual } from './visualAtendente';

type Props = {
  aoMudar: (json: string | null) => void;
  aoTocando?: (tocando: boolean) => void;
};

const ALTURA = 150;

export function AssinaturaPad({ aoMudar, aoTocando }: Props) {
  const [tracos, setTracos] = useState<Tracos>([]);
  // Lidas e escritas só dentro de eventos de toque e de medida, nunca no render:
  // o evento chega várias vezes antes de a tela repintar, e o estado ainda estaria velho.
  const tracosAtuais = useRef<Tracos>([]);
  const larguraAtual = useRef(0);

  function publicar(novos: Tracos) {
    tracosAtuais.current = novos;
    setTracos(novos);
    aoMudar(assinaturaEmJson(larguraAtual.current, ALTURA, novos));
  }

  const posicao = (e: GestureResponderEvent) => [e.nativeEvent.locationX, e.nativeEvent.locationY] as const;

  return (
    <View>
      <View
        style={estilos.quadro}
        onLayout={(e) => {
          larguraAtual.current = e.nativeEvent.layout.width;
        }}
        accessibilityLabel="Quadro de assinatura"
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // Quem começou a assinar não perde o dedo para a rolagem.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          aoTocando?.(true);
          publicar(novoTraco(tracosAtuais.current, ...posicao(e)));
        }}
        onResponderMove={(e) => publicar(acrescentarPonto(tracosAtuais.current, ...posicao(e)))}
        onResponderRelease={() => aoTocando?.(false)}
        onResponderTerminate={() => aoTocando?.(false)}
      >
        <Svg width="100%" height={ALTURA} pointerEvents="none">
          {tracos.map((linha, i) => (
            <Path
              key={i}
              d={caminhoDoTraco(linha)}
              stroke={visual.texto}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        </Svg>
        {tracos.length === 0 ? (
          <Text style={estilos.dica} pointerEvents="none">
            Assine aqui com o dedo
          </Text>
        ) : null}
      </View>
      <Toque
        accessibilityRole="button"
        accessibilityLabel="Limpar assinatura"
        onPress={() => publicar([])}
        hitSlop={8}
        style={estilos.limpar}
      >
        <Text style={estilos.limparTexto}>Limpar</Text>
      </Toque>
    </View>
  );
}

const estilos = StyleSheet.create({
  quadro: {
    height: ALTURA,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: visual.borda,
    backgroundColor: visual.superficie,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dica: {
    position: 'absolute',
    alignSelf: 'center',
    color: visual.textoFraco,
    fontSize: 14,
  },
  limpar: { alignSelf: 'flex-end', paddingVertical: 8 },
  limparTexto: { color: visual.acentoDestaque, fontSize: 14, fontWeight: '600' },
});
