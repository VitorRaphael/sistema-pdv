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

import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import { PedidoAceito } from '../contrato';
import { Botao, Cartao, Rotulo, batida } from '../ui';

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

  // A batida distingue o que a cor também distingue: pedido e cupom ok é uma
  // pancada de sucesso; pedido gravado com cupom que não saiu é o aviso.
  useEffect(() => {
    batida(impressao.sucesso ? 'sucesso' : 'aviso');
  }, [impressao.sucesso]);

  return (
    <View style={estilos.tela}>
      <View style={estilos.centro}>
        <View style={estilos.selo}>
          <Text style={estilos.seloGlifo}>✓</Text>
        </View>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Pedido enviado
        </Text>
        <Text style={estilos.linha}>
          Mesa {numeroDaMesa} · comanda #{resultado.comanda_id}
        </Text>
        <Text style={estilos.linha}>
          {resultado.itens_lancados}{' '}
          {resultado.itens_lancados === 1 ? 'item lançado' : 'itens lançados'}
        </Text>

        <Cartao style={estilos.totalCartao}>
          <Rotulo>Total da conta</Rotulo>
          {/* Como veio do Núcleo. O app nunca soma nem formata dinheiro. */}
          <Text style={estilos.total}>R$ {resultado.total}</Text>
        </Cartao>

        {!impressao.sucesso ? (
          <Cartao tom="aviso" style={estilos.aviso}>
            <Text style={estilos.avisoTitulo}>
              {impressao.enfileirado
                ? 'O cupom ficou guardado para reimprimir'
                : 'O cupom não saiu'}
            </Text>
            <Text style={estilos.avisoTexto}>
              O pedido está registrado. Avise a cozinha.
              {impressao.mensagem ? `\n\n${impressao.mensagem}` : ''}
            </Text>
          </Cartao>
        ) : null}
      </View>

      <View style={estilos.rodape}>
        <Botao rotulo="Voltar ao salão" aoTocar={aoVoltarAoSalao} />
        <Botao rotulo="Lançar mais nesta mesa" variante="link" aoTocar={aoContinuarNaMesa} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, justifyContent: 'space-between' },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 6 },
  selo: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: cores.sucesso,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  seloGlifo: { color: cores.sucesso, fontSize: 44, fontWeight: '800' },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '900', marginBottom: 4 },
  linha: { color: cores.textoFraco, fontSize: 15 },
  totalCartao: { marginTop: 22, alignItems: 'center', alignSelf: 'stretch', paddingVertical: 18 },
  total: { color: cores.acento, fontSize: 42, fontWeight: '900' },
  // Âmbar, nunca vermelho. Ver o cabeçalho.
  aviso: { marginTop: 14, alignSelf: 'stretch' },
  avisoTitulo: { color: cores.aviso, fontSize: 16, fontWeight: '800' },
  avisoTexto: { color: cores.textoFraco, fontSize: 14, lineHeight: 20 },
  rodape: { padding: 20, gap: 2 },
});
