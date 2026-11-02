/**
 * A aba Mais: equipe, horários e conta (layout de 2026-11-01, imagens
 * `_mais.png` e `s_mais.png`).
 *
 * Um resumo de cada ferramenta que não cabe na barra, com "Ver mais" para a
 * tela inteira:
 *
 *  - **Pessoas**: quem vendeu quanto na semana (os três primeiros, na ordem que
 *    o PDV deu) e, logo abaixo, o consumo em aberto da equipe — o caminho mais
 *    curto para a quitação, que é a única coisa que o app faz além de ler.
 *  - **Horários**: as barras por hora da semana, com o pico em amarelo. A
 *    altura de cada barra e a palavra PICO vêm do PDV.
 *  - **Conta**: o e-mail e o "Sair desta conta".
 *
 * Os avatares são a inicial no círculo (`s_mais.png`): fotos de gente não
 * sobem para a nuvem.
 */

import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { horaEmTexto } from '../dono/horarios';
import { EstadoDasMetricas, HoraDoMovimento, formatarReais } from '../dono/metricas';
import { cores } from '../dono/tema';
import { Toque } from '../ui';
import { Icone } from './Icone';
import {
  Avatar,
  Carregando,
  CartaoBranco,
  ErroDeLeitura,
  LinhaDaLista,
  Medalhao,
  Secao,
  TituloDaTela,
  textos,
} from './PecasDoDono';

type Props = {
  metricas: EstadoDasMetricas;
  email: string;
  aoAbrirPessoas: (visao?: 'consumo') => void;
  aoAbrirHorarios: () => void;
  aoSair: () => void;
};

export function MaisTela({ metricas, email, aoAbrirPessoas, aoAbrirHorarios, aoSair }: Props) {
  const pronto = metricas.nome === 'pronto' ? metricas : null;
  const semana = pronto?.semana ?? null;
  const atendentes = semana ? [...semana.pessoas.atendentes].sort((a, b) => a.posFaturamento - b.posFaturamento).slice(0, 3) : [];
  const consumo = pronto?.consumo ?? null;

  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <TituloDaTela titulo="Ajustes" apoio="Equipe, horários e conta" />
      {metricas.nome === 'carregando' ? <Carregando /> : null}
      {metricas.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler o resumo" mensagem={metricas.mensagem} /> : null}

      <Secao titulo="Pessoas · quem vendeu quanto" aoVerMais={() => aoAbrirPessoas()}>
        <CartaoBranco semRecheio>
          {atendentes.length === 0 ? (
            <LinhaDaLista ultima={consumo === null}>
              <Text style={textos.fraco}>
                {pronto ? 'Nenhuma venda espelhada nesta semana ainda.' : 'Os atendentes aparecem quando o resumo carregar.'}
              </Text>
            </LinhaDaLista>
          ) : (
            atendentes.map((a, i) => (
              <LinhaDaLista
                key={a.nome}
                ultima={i === atendentes.length - 1 && consumo === null}
                aoTocar={() => aoAbrirPessoas()}
                rotulo={`${a.nome}, ${a.vendas} vendas, ${formatarReais(a.faturamento)}`}
              >
                <View style={estilos.linha}>
                  <Avatar nome={a.nome} />
                  <View style={estilos.meio}>
                    <Text style={textos.nome}>{a.nome}</Text>
                    <Text style={textos.fraquissimo}>
                      {a.vendas} {a.vendas === 1 ? 'venda' : 'vendas'}
                    </Text>
                  </View>
                  <Text style={textos.valor}>{formatarReais(a.faturamento)}</Text>
                </View>
              </LinhaDaLista>
            ))
          )}
          {consumo !== null ? (
            <LinhaDaLista ultima aoTocar={() => aoAbrirPessoas('consumo')} rotulo="Consumo da equipe em aberto">
              <View style={estilos.linha}>
                <Medalhao>
                  <Icone nome="consumo" cor={cores.destaque} tamanho={20} />
                </Medalhao>
                <View style={estilos.meio}>
                  <Text style={textos.nome}>Consumo em aberto</Text>
                  <Text style={textos.fraquissimo}>
                    {consumo.funcionarios.length === 0
                      ? 'Ninguém deve nada'
                      : `${consumo.funcionarios.length} ${consumo.funcionarios.length === 1 ? 'pessoa deve' : 'pessoas devem'} · toque para quitar`}
                  </Text>
                </View>
                <Text style={textos.valor}>{formatarReais(consumo.totalEmAberto)}</Text>
                <Icone nome="seta" cor={cores.textoFraco} tamanho={18} />
              </View>
            </LinhaDaLista>
          ) : null}
        </CartaoBranco>
        {semana ? <Text style={textos.fraquissimo}>Valores desta semana, de segunda até agora.</Text> : null}
      </Secao>

      <Secao titulo="Horários · quando a loja enche" aoVerMais={aoAbrirHorarios}>
        <CartaoBranco>
          {semana && semana.horarios.length > 0 ? (
            <BarrasDasHoras horas={semana.horarios} />
          ) : (
            <Text style={textos.fraco}>As horas aparecem quando houver vendas espelhadas nesta semana.</Text>
          )}
        </CartaoBranco>
      </Secao>

      <Secao titulo="Conta">
        <CartaoBranco semRecheio>
          <LinhaDaLista>
            <View style={estilos.linha}>
              <Icone nome="email" cor={cores.textoFraco} tamanho={18} />
              <Text style={[textos.nome, estilos.meio]} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </LinhaDaLista>
          <Toque accessibilityRole="button" accessibilityLabel="Sair desta conta" onPress={aoSair} style={estilos.sair}>
            <Icone nome="sair" cor={cores.perigo} tamanho={18} />
            <Text style={estilos.sairTexto}>Sair desta conta</Text>
          </Toque>
        </CartaoBranco>
      </Secao>
    </ScrollView>
  );
}

const ALTURA_DAS_BARRAS = 104;

/** As barras azuis com o pico em amarelo. Altura e classe vêm prontas do PDV. */
export function BarrasDasHoras({ horas }: { horas: HoraDoMovimento[] }) {
  const pico = horas.find((h) => h.classe === 'PICO') ?? null;
  return (
    <View style={estilos.barrasBloco}>
      <View style={estilos.barras}>
        {horas.map((h) => (
          <View key={h.hora} style={estilos.coluna} accessible accessibilityLabel={`${horaEmTexto(h.hora)}: ${h.vendas} vendas`}>
            <View style={estilos.colunaTrilho}>
              <View
                style={[
                  estilos.barra,
                  {
                    height: Math.max(8, (h.barraFaturamento / 100) * ALTURA_DAS_BARRAS),
                    backgroundColor: h.classe === 'PICO' ? cores.acento : h.classe === 'SEM_VENDA' ? cores.trilho : cores.azulSuave,
                  },
                ]}
              />
            </View>
            <Text style={estilos.hora}>{horaEmTexto(h.hora)}</Text>
          </View>
        ))}
      </View>
      {pico ? (
        <Text style={textos.fraco}>
          Pico às <Text style={estilos.forte}>{horaEmTexto(pico.hora)}</Text> · prepare a equipe
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  rolagem: { padding: 20, paddingBottom: 120, gap: 20 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meio: { flex: 1, gap: 2 },
  sair: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52 },
  sairTexto: { color: cores.perigo, fontSize: 15, fontWeight: '600' },

  barrasBloco: { gap: 12 },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  coluna: { flex: 1, alignItems: 'center', gap: 6 },
  colunaTrilho: { height: ALTURA_DAS_BARRAS, width: '100%', justifyContent: 'flex-end' },
  barra: { width: '100%', borderRadius: 10 },
  hora: { color: cores.textoFraco, fontSize: 10 },
  forte: { color: cores.texto, fontWeight: '700' },
});
