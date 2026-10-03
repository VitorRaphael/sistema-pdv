/**
 * A primeira tela do dono — e ela é PROVISÓRIA, de propósito.
 *
 * O Vitor decidiu em 2026-10-03 projetar o escopo do app do dono com calma,
 * porque esta tela vai ser o menu inicial do programa inteiro e não um
 * dashboard qualquer. Até lá, o que está aqui não tenta adivinhar o menu: é a
 * **prova de ligação**, que é o que o alicerce desta fase precisa mostrar —
 * quem entrou, qual loja esta conta lê, e que o dado da Fase 3 atravessa
 * Auth + regra + Firestore até o celular.
 *
 * O aviso de "tela provisória" está escrito na tela de propósito. Uma tela de
 * números sem esse aviso seria lida como decisão de produto tomada, e a decisão
 * ainda não foi tomada.
 *
 * O valor da venda é exibido **como veio** — `string`, do jeito que o espelho
 * gravou. Nada aqui soma dinheiro (`mobile/AGENTS.md`).
 */

import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import { ResumoDoEspelho } from '../dono/nuvem';

export type EstadoDoInicio =
  | { nome: 'carregando' }
  | { nome: 'erro'; mensagem: string }
  | { nome: 'pronto'; restauranteId: string; resumo: ResumoDoEspelho };

type Props = {
  email: string;
  estado: EstadoDoInicio;
  aoRecarregar: () => void;
  aoSair: () => void;
};

export function DonoInicioTela({ email, estado, aoRecarregar, aoSair }: Props) {
  return (
    <View style={estilos.tela}>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <Text style={estilos.rotulo}>LOJA</Text>
        <Text style={estilos.titulo}>
          {estado.nome === 'pronto' ? estado.restauranteId : '—'}
        </Text>
        <Text style={estilos.texto}>{email}</Text>

        <View style={estilos.provisorio}>
          <Text style={estilos.provisorioTitulo}>Tela provisória</Text>
          <Text style={estilos.provisorioTexto}>
            O menu inicial do app do dono ainda vai ser projetado. O que aparece
            abaixo é a conferência de que a leitura da nuvem está de pé.
          </Text>
        </View>

        {estado.nome === 'carregando' ? (
          <View style={estilos.centro}>
            <ActivityIndicator color={cores.acento} size="large" />
          </View>
        ) : null}

        {estado.nome === 'erro' ? (
          <View style={estilos.erroCartao}>
            <Text style={estilos.erroTitulo}>Não deu para ler</Text>
            <Text style={estilos.texto}>{estado.mensagem}</Text>
          </View>
        ) : null}

        {estado.nome === 'pronto' ? (
          <>
            <View style={estilos.numeros}>
              <Numero valor={estado.resumo.vendas} rotulo="VENDAS FECHADAS" />
              <Numero valor={estado.resumo.turnos} rotulo="TURNOS" />
              <Numero valor={estado.resumo.movimentos} rotulo="MOVIMENTOS" />
            </View>

            <View style={estilos.cartao}>
              <Text style={estilos.rotulo}>ÚLTIMA VENDA ESPELHADA</Text>
              {estado.resumo.ultimaVenda ? (
                <>
                  <Text style={estilos.valor}>
                    R$ {estado.resumo.ultimaVenda.valorTotal ?? '—'}
                  </Text>
                  <Text style={estilos.texto}>
                    {estado.resumo.ultimaVenda.id}
                    {estado.resumo.ultimaVenda.mesa !== null
                      ? ` · mesa ${estado.resumo.ultimaVenda.mesa}`
                      : ''}
                  </Text>
                  <Text style={estilos.texto}>
                    {estado.resumo.ultimaVenda.fechadaEm ?? 'sem hora de fechamento'}
                  </Text>
                </>
              ) : (
                <Text style={estilos.texto}>
                  Nenhuma venda espelhada ainda. O caixa envia quando a conta
                  fecha e houver internet.
                </Text>
              )}
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={estilos.rodape}>
        <Pressable
          style={estilos.botao}
          onPress={aoRecarregar}
          disabled={estado.nome === 'carregando'}
        >
          <Text style={estilos.botaoTexto}>Atualizar</Text>
        </Pressable>
        <Pressable onPress={aoSair}>
          <Text style={estilos.link}>Sair desta conta</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <View style={estilos.numeroCartao}>
      <Text style={estilos.numero}>{valor}</Text>
      <Text style={estilos.rotulo}>{rotulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, justifyContent: 'space-between' },
  conteudo: { padding: 20, gap: 10 },
  rotulo: { color: cores.textoFraquissimo, fontSize: 11, letterSpacing: 1.5 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '800' },
  texto: { color: cores.textoFraco, fontSize: 14, lineHeight: 20 },
  centro: { paddingVertical: 40, alignItems: 'center' },
  provisorio: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    // Âmbar: é um aviso, e não uma falha. A mesma regra de cor do resultado do
    // pedido (regra 2 do contrato).
    borderColor: cores.aviso,
    backgroundColor: cores.superficie,
    gap: 4,
  },
  provisorioTitulo: { color: cores.aviso, fontSize: 15, fontWeight: '800' },
  provisorioTexto: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  numeros: { flexDirection: 'row', gap: 10, marginTop: 16 },
  numeroCartao: {
    flex: 1,
    backgroundColor: cores.superficie,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  numero: { color: cores.acento, fontSize: 26, fontWeight: '800' },
  cartao: {
    marginTop: 12,
    backgroundColor: cores.superficie,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  valor: { color: cores.texto, fontSize: 24, fontWeight: '800' },
  erroCartao: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: cores.perigo,
    backgroundColor: cores.superficie,
    gap: 6,
  },
  erroTitulo: { color: cores.perigo, fontSize: 16, fontWeight: '800' },
  rodape: { padding: 20, gap: 4 },
  botao: { backgroundColor: cores.acento, borderRadius: 12, padding: 18, alignItems: 'center' },
  botaoTexto: { color: cores.acentoTexto, fontSize: 17, fontWeight: '800' },
  link: { color: cores.acento, fontSize: 16, textAlign: 'center', padding: 12 },
});
