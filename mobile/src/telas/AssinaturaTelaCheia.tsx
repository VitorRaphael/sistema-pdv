/**
 * A assinatura do consumo em tela cheia (pedido do Vitor, 2026-11-25).
 *
 * O quadro pequeno dentro do pagamento era apertado para assinar com o dedo.
 * Aqui a tela inteira é o papel: uma linha preta reta embaixo, como numa folha
 * de assinatura, o **X** no canto superior esquerdo desiste (nada é guardado) e
 * o **✓** no canto superior direito confirma — só acende quando o traço já é
 * uma assinatura de verdade (`assinatura.ts`, a mesma regra de antes).
 *
 * O traço sai no espaço da tela em que foi feito (`w`, `h`): o PDV redesenha
 * escalando, então assinar num quadro grande não muda nada do outro lado.
 */

import { useRef, useState } from 'react';
import { GestureResponderEvent, Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Tracos, acrescentarPonto, assinaturaEmJson, novoTraco } from '../assinatura';
import { caminhoDoTraco } from '../dono/equipe';
import { Toque } from '../ui';
import { visual } from './visualAtendente';

type Props = {
  visivel: boolean;
  /** Quem está assinando, para o título. */
  nome: string | null;
  aoConfirmar: (json: string) => void;
  aoCancelar: () => void;
};

/** A linha da assinatura fica a esta fração da altura do papel. */
const ALTURA_DA_LINHA = 0.72;

export function AssinaturaTelaCheia({ visivel, nome, aoConfirmar, aoCancelar }: Props) {
  return (
    <Modal
      visible={visivel}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={aoCancelar}
      statusBarTranslucent
    >
      {/* Remontado a cada abertura: o papel nasce em branco toda vez. */}
      {visivel ? <Papel nome={nome} aoConfirmar={aoConfirmar} aoCancelar={aoCancelar} /> : null}
    </Modal>
  );
}

function Papel({ nome, aoConfirmar, aoCancelar }: Omit<Props, 'visivel'>) {
  const [tracos, setTracos] = useState<Tracos>([]);
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 });
  // Lidos e escritos só nos eventos de toque: o evento chega várias vezes antes
  // de a tela repintar, e o estado ainda estaria velho.
  const tracosAtuais = useRef<Tracos>([]);

  function mudar(novos: Tracos) {
    tracosAtuais.current = novos;
    setTracos(novos);
  }

  const posicao = (e: GestureResponderEvent) => [e.nativeEvent.locationX, e.nativeEvent.locationY] as const;
  const json = assinaturaEmJson(tamanho.largura, tamanho.altura, tracos);

  return (
    <SafeAreaView style={estilos.tela} edges={['top', 'bottom', 'left', 'right']}>
      <View style={estilos.topo}>
        <Toque
          accessibilityRole="button"
          accessibilityLabel="Cancelar assinatura"
          onPress={aoCancelar}
          hitSlop={12}
          style={estilos.botaoCanto}
        >
          <IconeX cor={visual.texto} />
        </Toque>
        <View style={estilos.titulos}>
          <Text style={estilos.titulo} numberOfLines={1}>
            {nome ? `Assinatura de ${nome}` : 'Assinatura'}
          </Text>
          <Toque
            accessibilityRole="button"
            accessibilityLabel="Limpar assinatura"
            onPress={() => mudar([])}
            hitSlop={8}
          >
            <Text style={estilos.limpar}>Limpar</Text>
          </Toque>
        </View>
        <Toque
          accessibilityRole="button"
          accessibilityLabel="Confirmar assinatura"
          accessibilityState={{ disabled: json === null }}
          disabled={json === null}
          onPress={() => {
            if (json !== null) aoConfirmar(json);
          }}
          hitSlop={12}
          style={[estilos.botaoCanto, estilos.confirmar, json === null && estilos.confirmarDesligado]}
        >
          <IconeVisto cor={visual.acentoTexto} />
        </Toque>
      </View>

      <View
        testID="papel-da-assinatura"
        style={estilos.papel}
        onLayout={(e) =>
          setTamanho({ largura: e.nativeEvent.layout.width, altura: e.nativeEvent.layout.height })
        }
        accessibilityLabel="Quadro de assinatura"
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => mudar(novoTraco(tracosAtuais.current, ...posicao(e)))}
        onResponderMove={(e) => mudar(acrescentarPonto(tracosAtuais.current, ...posicao(e)))}
      >
        <View
          pointerEvents="none"
          style={[estilos.linha, { top: tamanho.altura * ALTURA_DA_LINHA }]}
        />
        {tracos.length === 0 ? (
          <Text
            pointerEvents="none"
            style={[estilos.dica, { top: tamanho.altura * ALTURA_DA_LINHA - 40 }]}
          >
            Assine em cima da linha
          </Text>
        ) : null}
        <Svg width="100%" height="100%" pointerEvents="none" style={StyleSheet.absoluteFill}>
          {tracos.map((linha, i) => (
            <Path
              key={i}
              d={caminhoDoTraco(linha)}
              stroke="#000000"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        </Svg>
      </View>
    </SafeAreaView>
  );
}

function IconeX({ cor }: { cor: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      <Path d="M6 6l12 12M18 6L6 18" stroke={cor} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

function IconeVisto({ cor }: { cor: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      <Path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke={cor}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#FFFFFF' },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: visual.borda,
  },
  botaoCanto: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmar: { backgroundColor: visual.livre },
  confirmarDesligado: { backgroundColor: visual.controle },
  titulos: { flex: 1, alignItems: 'center', gap: 2 },
  titulo: { color: visual.texto, fontSize: 17, fontWeight: '700' },
  limpar: { color: visual.acentoDestaque, fontSize: 14, fontWeight: '600' },
  papel: { flex: 1, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  linha: {
    position: 'absolute',
    left: 28,
    right: 28,
    height: 2,
    backgroundColor: '#000000',
  },
  dica: {
    position: 'absolute',
    alignSelf: 'center',
    color: visual.textoFraco,
    fontSize: 16,
  },
});
