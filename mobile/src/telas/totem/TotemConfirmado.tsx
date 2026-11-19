import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../../cores';
import { PedidoTotemAceito } from '../../contrato';
import { formatarReais } from '../../totem/formato';

type Props = {
  aceito: PedidoTotemAceito;
  aoNovoPedido: () => void;
  aoPedirSaida: () => void;
};

export function TotemConfirmado({ aceito, aoNovoPedido, aoPedirSaida }: Props) {
  return (
    <View style={estilos.tela}>
      <Pressable
        accessibilityLabel="Área administrativa"
        delayLongPress={5000}
        onLongPress={aoPedirSaida}
        style={estilos.cantoSecreto}
      />

      <Text style={estilos.rotulo}>SEU PEDIDO</Text>
      <Text style={estilos.numero}>{aceito.numero}</Text>
      <Text style={estilos.instrucao}>Pague no caixa</Text>
      <Text style={estilos.total}>{`Total: ${formatarReais(aceito.total)}`}</Text>

      {!aceito.impressao.sucesso ? (
        <View style={estilos.avisoAmbar}>
          <Text style={estilos.textoAmbar}>
            Pedido registrado! A via impressa não saiu — informe o número {aceito.numero} no caixa.
          </Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Novo pedido"
        onPress={aoNovoPedido}
        style={estilos.botao}
      >
        <Text style={estilos.textoBotao}>Fazer novo pedido</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  cantoSecreto: { position: 'absolute', top: 0, left: 0, width: 80, height: 80 },
  rotulo: { color: cores.textoFraco, fontSize: 24, fontWeight: '800', letterSpacing: 2 },
  numero: { color: cores.acento, fontSize: 96, fontWeight: '900' },
  instrucao: { color: cores.texto, fontSize: 34, fontWeight: '900' },
  total: { color: cores.textoFraco, fontSize: 24, fontWeight: '700' },
  avisoAmbar: {
    backgroundColor: '#3B2A08',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    maxWidth: 640,
  },
  textoAmbar: { color: '#FDE68A', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  botao: {
    marginTop: 16,
    minHeight: 68,
    minWidth: 320,
    paddingHorizontal: 32,
    borderRadius: 14,
    backgroundColor: cores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotao: { color: '#111111', fontSize: 22, fontWeight: '900' },
});
