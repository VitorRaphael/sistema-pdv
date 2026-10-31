/**
 * A tela de entrada do dono. Desde 2026-10-31 o painel do dia e o hub de
 * ferramentas entram por `topo`; o que sobra aqui é a conferência da ligação
 * com a nuvem (antes marcada como provisória).
 *
 * Histórico: nasceu PROVISÓRIA, de propósito.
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

import { ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import { ResumoDoEspelho } from '../dono/nuvem';
import { Botao, Cartao, Rotulo } from '../ui';

export type EstadoDoInicio =
  | { nome: 'carregando' }
  | { nome: 'erro'; mensagem: string }
  | { nome: 'pronto'; restauranteId: string; resumo: ResumoDoEspelho };

type Props = {
  email: string;
  estado: EstadoDoInicio;
  aoRecarregar: () => void;
  aoSair: () => void;
  /** O hub de ferramentas da casca, logo abaixo do aviso de tela provisória. */
  topo?: ReactNode;
};

export function DonoInicioTela({ email, estado, aoRecarregar, aoSair, topo }: Props) {
  return (
    <View style={estilos.tela}>
      <ScrollView
        contentContainerStyle={estilos.conteudo}
        refreshControl={
          <RefreshControl
            refreshing={estado.nome === 'carregando'}
            onRefresh={aoRecarregar}
            tintColor={cores.acento}
          />
        }
      >
        <Rotulo>Loja</Rotulo>
        <Text style={estilos.titulo}>
          {estado.nome === 'pronto' ? estado.restauranteId : '—'}
        </Text>
        <Text style={estilos.texto}>{email}</Text>

        {topo}

        <Rotulo style={estilos.secaoLigacao}>Conexão com a nuvem</Rotulo>

        {estado.nome === 'carregando' ? (
          <View style={estilos.centro}>
            <ActivityIndicator color={cores.acento} size="large" />
          </View>
        ) : null}

        {estado.nome === 'erro' ? (
          <Cartao tom="perigo" style={estilos.erroCartao}>
            <Text style={estilos.erroTitulo}>Não deu para ler</Text>
            <Text style={estilos.texto}>{estado.mensagem}</Text>
          </Cartao>
        ) : null}

        {estado.nome === 'pronto' ? (
          <>
            <View style={estilos.numeros}>
              <Numero valor={estado.resumo.vendas} rotulo="VENDAS FECHADAS" />
              <Numero valor={estado.resumo.turnos} rotulo="TURNOS" />
              <Numero valor={estado.resumo.movimentos} rotulo="MOVIMENTOS" />
            </View>

            <Cartao style={estilos.cartao}>
              <Rotulo>Última venda espelhada</Rotulo>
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
            </Cartao>
          </>
        ) : null}
      </ScrollView>

      <View style={estilos.rodape}>
        <Botao rotulo="Atualizar" aoTocar={aoRecarregar} ocupado={estado.nome === 'carregando'} />
        <Botao rotulo="Sair desta conta" variante="link" aoTocar={aoSair} />
      </View>
    </View>
  );
}

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <Cartao style={estilos.numeroCartao}>
      <Text style={estilos.numero}>{valor}</Text>
      <Rotulo>{rotulo}</Rotulo>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, justifyContent: 'space-between' },
  conteudo: { padding: 20, gap: 10 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '900' },
  texto: { color: cores.textoFraco, fontSize: 14, lineHeight: 20 },
  centro: { paddingVertical: 40, alignItems: 'center' },
  secaoLigacao: { marginTop: 18 },
  numeros: { flexDirection: 'row', gap: 10, marginTop: 16 },
  numeroCartao: { flex: 1, padding: 14 },
  numero: { color: cores.acento, fontSize: 26, fontWeight: '800' },
  cartao: { marginTop: 12 },
  valor: { color: cores.texto, fontSize: 24, fontWeight: '800' },
  erroCartao: { marginTop: 16 },
  erroTitulo: { color: cores.perigo, fontSize: 16, fontWeight: '800' },
  rodape: { padding: 20, gap: 2 },
});
