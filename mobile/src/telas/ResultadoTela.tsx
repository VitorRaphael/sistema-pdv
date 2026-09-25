/**
 * O que aconteceu com o pedido que acabou de sair.
 *
 * Esta tela existe por causa da regra 2 do contrato, e ela é toda sobre a cor:
 * **falha de impressão não é erro**. A venda está gravada, o cliente já pediu,
 * e o que faltou foi papel. Por isso o aviso é ÂMBAR e diz o que fazer ("avise
 * a cozinha") — vermelho faria o garçom achar que o pedido não entrou, e
 * "tentar de novo" duplicaria a comanda de um cliente de verdade. Não existe
 * botão de reenviar aqui, de propósito.
 *
 * O total vem pronto do Núcleo e é escrito como veio.
 */

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import { PedidoAceito } from '../contrato';

type Props = {
  resultado: PedidoAceito;
  numeroDaMesa: number;
  aoVoltarAoSalao: () => void;
  aoContinuarNaMesa: () => void;
};

export function ResultadoTela({
  resultado,
  numeroDaMesa,
  aoVoltarAoSalao,
  aoContinuarNaMesa,
}: Props) {
  const impressao = resultado.impressao;
  return (
    <View style={estilos.tela}>
      <View style={estilos.centro}>
        <Text style={estilos.selo}>✓</Text>
        <Text style={estilos.titulo}>Pedido enviado</Text>
        <Text style={estilos.linha}>
          Mesa {numeroDaMesa} · comanda #{resultado.comanda_id}
        </Text>
        <Text style={estilos.linha}>
          {resultado.itens_lancados}{' '}
          {resultado.itens_lancados === 1 ? 'item lançado' : 'itens lançados'}
        </Text>

        <Text style={estilos.total}>R$ {resultado.total}</Text>
        <Text style={estilos.totalRotulo}>TOTAL DA CONTA</Text>

        {!impressao.sucesso ? (
          <View style={estilos.avisoCartao}>
            <Text style={estilos.avisoTitulo}>
              {impressao.enfileirado
                ? 'O cupom ficou guardado para reimprimir'
                : 'O cupom não saiu'}
            </Text>
            <Text style={estilos.avisoTexto}>
              O pedido está registrado. Avise a cozinha.
              {impressao.mensagem ? `\n\n${impressao.mensagem}` : ''}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={estilos.rodape}>
        <Pressable style={estilos.botao} onPress={aoVoltarAoSalao}>
          <Text style={estilos.botaoTexto}>Voltar ao salão</Text>
        </Pressable>
        <Pressable onPress={aoContinuarNaMesa}>
          <Text style={estilos.link}>Lançar mais nesta mesa</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, justifyContent: 'space-between' },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 6 },
  selo: { color: cores.sucesso, fontSize: 56, fontWeight: '800' },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '800', marginBottom: 6 },
  linha: { color: cores.textoFraco, fontSize: 15 },
  total: { color: cores.acento, fontSize: 40, fontWeight: '800', marginTop: 20 },
  totalRotulo: { color: cores.textoFraquissimo, fontSize: 12, letterSpacing: 2 },
  avisoCartao: {
    marginTop: 28,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    // Âmbar, nunca vermelho. Ver o cabeçalho.
    borderColor: cores.aviso,
    backgroundColor: cores.superficie,
    gap: 6,
  },
  avisoTitulo: { color: cores.aviso, fontSize: 16, fontWeight: '800' },
  avisoTexto: { color: cores.textoFraco, fontSize: 14, lineHeight: 20 },
  rodape: { padding: 20, gap: 4 },
  botao: { backgroundColor: cores.acento, borderRadius: 12, padding: 18, alignItems: 'center' },
  botaoTexto: { color: cores.acentoTexto, fontSize: 17, fontWeight: '800' },
  link: { color: cores.acento, fontSize: 16, textAlign: 'center', padding: 12 },
});
