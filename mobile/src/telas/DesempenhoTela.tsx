/**
 * A aba Desempenho (2026-11-01): a análise da loja a partir dos dados do PDV.
 *
 * Versão 1, só com o que a loja já gera:
 *  1. Os campeões dos últimos 30 dias — o item que mais vende e o que mais dá lucro
 *     (nem sempre são o mesmo, e é aí que está a decisão).
 *  2. A previsão dos próximos 7 dias e do mês, pelo histórico de cada dia da semana
 *     e pelos feriados (`dono/previsao.ts`). Sempre com faixa: é estimativa.
 *  3. Os dias da semana do melhor para o pior.
 *  4. Lucro e margem do período, e o aviso dos itens sem custo.
 *
 * Fora desta versão, de propósito: clima e eventos locais (precisam de fonte externa).
 */

import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatarReais } from '../dono/metricas';
import { centavos, diaEmTexto, emDecimal, fatiaPct, somarDias } from '../dono/periodos';
import { aprender, preverMes, preverProximosDias, rankingDaSemana } from '../dono/previsao';
import { mostrarPorcentagem } from '../dono/produtos';
import { cores } from '../dono/tema';
import { Toque } from '../ui';
import { Icone } from './Icone';
import { AvatarDeProduto, Barra, Carregando, CartaoBranco, ErroDeLeitura, Secao, TituloDaTela, Vazio, sombraSuave, textos } from './PecasDoDono';
import { CarregarDias } from './useDiasDoMes';
import { useDiasRecentes } from './useDiasRecentes';

const DIAS_DE_HISTORICO = 90;
const emReais = (c: number) => formatarReais(emDecimal(c));

export function DesempenhoTela({
  carregarDias,
  hoje,
  aoAbrirHorarios,
}: {
  carregarDias: CarregarDias | null;
  hoje: Date;
  aoAbrirHorarios: () => void;
}) {
  const carga = useDiasRecentes(carregarDias, hoje, DIAS_DE_HISTORICO);

  const analise = useMemo(() => {
    if (carga.nome !== 'pronto') return null;
    const docs = carga.docs;
    const limite30 = diaEmTexto(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 30));
    const ultimos30 = somarDias(Object.entries(docs).filter(([d]) => d > limite30).map(([, v]) => v));
    const modelo = aprender(docs, hoje);
    return {
      ultimos30,
      modelo,
      semana: preverProximosDias(modelo, hoje, 7),
      mes: preverMes(modelo, docs, hoje),
      dias: rankingDaSemana(modelo),
    };
  }, [carga, hoje]);

  const maisVendido = analise?.ultimos30.produtos[0] ?? null;
  const maisLucro =
    analise?.ultimos30.produtos
      .filter((p) => p.lucro !== null)
      .sort((a, b) => centavos(b.lucro) - centavos(a.lucro))[0] ?? null;
  const maiorPrevisto = Math.max(1, ...(analise?.semana.map((d) => d.previsto ?? 0) ?? [0]));
  const melhorMedia = analise?.dias[0]?.media ?? 1;

  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <TituloDaTela titulo="Desempenho" apoio="O que os seus números dizem" />
      {carga.nome === 'carregando' ? <Carregando texto="Analisando o histórico…" /> : null}
      {carga.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler o histórico" mensagem={carga.mensagem} /> : null}
      {analise && analise.modelo.diasDeHistorico === 0 ? (
        <Vazio titulo="Ainda sem histórico" texto="Quando o PDV espelhar algumas semanas de vendas, a análise aparece aqui." />
      ) : null}

      {analise && analise.modelo.diasDeHistorico > 0 ? (
        <>
          <Secao titulo="Os campeões · últimos 30 dias">
            <View style={estilos.duplas}>
              <Campeao rotulo="Mais vendido" nome={maisVendido?.produto ?? null} detalhe={maisVendido ? `${maisVendido.quantidade} un · ${mostrarPorcentagem(maisVendido.participacaoPct)} das vendas` : ''} />
              <Campeao rotulo="Mais lucro" nome={maisLucro?.produto ?? null} detalhe={maisLucro?.lucro ? `${formatarReais(maisLucro.lucro)} de lucro` : ''} />
            </View>
            {maisVendido && maisLucro && maisVendido.produto !== maisLucro.produto ? (
              <Text style={textos.fraco}>
                {`O que mais vende (${maisVendido.produto}) não é o que mais rende (${maisLucro.produto}). Vale destacar o segundo no cardápio.`}
              </Text>
            ) : null}
            {analise.ultimos30.produtos.some((p) => p.lucro === null) ? (
              <Text style={textos.aviso}>Alguns itens estão sem custo cadastrado e ficam fora do ranking de lucro.</Text>
            ) : null}
          </Secao>

          <Secao titulo="Previsão da semana">
            <CartaoBranco semRecheio>
              {analise.semana.map((d, i) => (
                <View key={d.dia} style={[estilos.diaLinha, i === analise.semana.length - 1 && estilos.semBorda]} accessible accessibilityLabel={`${d.diaDaSemana} ${d.dia.slice(8)}: ${d.fechado ? 'loja costuma fechar' : d.previsto === null ? 'sem histórico' : emReais(d.previsto)}`}>
                  <View style={estilos.diaNome}>
                    <Text style={textos.nome}>{`${d.diaDaSemana.slice(0, 3)} ${d.dia.slice(8)}`}</Text>
                    {d.feriado ? <Text style={estilos.feriado}>{d.feriado}</Text> : null}
                  </View>
                  <View style={estilos.flex}>
                    {d.previsto !== null ? <Barra largura={Math.round((d.previsto / maiorPrevisto) * 100)} altura={8} /> : <Text style={textos.fraquissimo}>{d.fechado ? 'costuma fechar' : 'sem histórico'}</Text>}
                  </View>
                  <View style={estilos.diaValor}>
                    <Text style={textos.valor}>{d.previsto !== null ? emReais(d.previsto) : '—'}</Text>
                    {d.minimo !== null && d.maximo !== null ? <Text style={textos.fraquissimo}>{`${emReais(d.minimo)}–${emReais(d.maximo)}`}</Text> : null}
                  </View>
                </View>
              ))}
            </CartaoBranco>
          </Secao>

          <Secao titulo="Previsão do mês">
            <CartaoBranco>
              <Text style={textos.fraco}>Deve fechar o mês em</Text>
              <Text style={estilos.grande}>{emReais(analise.mes.previsto)}</Text>
              <Text style={textos.fraco}>{`Entre ${emReais(analise.mes.minimo)} e ${emReais(analise.mes.maximo)}`}</Text>
              <Text style={textos.fraco}>{`Já vendido: ${emReais(analise.mes.realizado)} · faltam ${analise.mes.diasRestantes} dias`}</Text>
            </CartaoBranco>
            <Text style={textos.fraco}>
              {`Feita com ${analise.modelo.diasDeHistorico} dias de vendas, o dia da semana e os feriados${analise.modelo.feriadosVistos > 0 ? ` (feriados pesam ×${analise.modelo.fatorDeFeriado.toFixed(2).replace('.', ',')}, aprendido com ${analise.modelo.feriadosVistos} no seu histórico)` : ' (ainda sem feriado no histórico: usando ×1,20)'}. Não considera clima nem eventos.`}
            </Text>
          </Secao>

          <Secao titulo="Seus melhores dias da semana">
            <CartaoBranco semRecheio>
              {analise.dias.map((d, i) => (
                <View key={d.dia} style={[estilos.diaLinha, i === analise.dias.length - 1 && estilos.semBorda]}>
                  <Text style={[textos.nome, estilos.semana]}>{d.dia.slice(0, 3)}</Text>
                  <View style={estilos.flex}>
                    <Barra largura={Math.round((d.media / melhorMedia) * 100)} altura={8} />
                  </View>
                  <Text style={textos.valor}>{emReais(d.media)}</Text>
                </View>
              ))}
            </CartaoBranco>
            {analise.dias.length >= 2 ? (
              <Text style={textos.fraco}>
                {`${analise.dias[0].dia} e ${analise.dias[1].dia} são os dias que mais rendem: ${mostrarPorcentagem(fatiaPct(analise.dias[0].media + analise.dias[1].media, analise.dias.reduce((s, d) => s + d.media, 0)))} das médias da semana.`}
              </Text>
            ) : null}
          </Secao>

          <Secao titulo="Lucro · últimos 30 dias">
            <CartaoBranco>
              <Text style={estilos.grande}>{formatarReais(analise.ultimos30.lucro)}</Text>
              <Text style={textos.fraco}>
                {`de ${formatarReais(analise.ultimos30.faturamento)} vendidos · margem ${mostrarPorcentagem(fatiaPct(centavos(analise.ultimos30.lucro), centavos(analise.ultimos30.faturamento)))} (só itens com custo)`}
              </Text>
            </CartaoBranco>
          </Secao>

          <Toque accessibilityRole="button" accessibilityLabel="Ver horários de pico" onPress={aoAbrirHorarios} style={[estilos.botaoHorarios, sombraSuave]}>
            <Icone nome="horarios" cor={cores.destaque} />
            <Text style={estilos.botaoTexto}>Ver horários de pico</Text>
            <Icone nome="seta" cor={cores.textoFraquissimo} tamanho={18} />
          </Toque>
          <Text style={textos.fraco}>Em breve: clima (chuva e calor) e eventos da sua região entrando na previsão.</Text>
        </>
      ) : null}
    </ScrollView>
  );
}

function Campeao({ rotulo, nome, detalhe }: { rotulo: string; nome: string | null; detalhe: string }) {
  return (
    <View style={[estilos.campeao, sombraSuave]} accessible accessibilityLabel={`${rotulo}: ${nome ?? 'sem dados'}`}>
      <Text style={textos.fraco}>{rotulo}</Text>
      {nome ? <AvatarDeProduto nome={nome} tamanho={44} forma="quadrado" /> : null}
      <Text style={textos.nome} numberOfLines={2}>
        {nome ?? '—'}
      </Text>
      <Text style={textos.fraquissimo}>{detalhe}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  rolagem: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32, gap: 18 },
  flex: { flex: 1 },
  duplas: { flexDirection: 'row', gap: 10 },
  campeao: { flex: 1, backgroundColor: cores.superficie, borderRadius: 16, borderWidth: 1, borderColor: cores.borda, padding: 12, gap: 6 },
  diaLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: cores.borda },
  semBorda: { borderBottomWidth: 0 },
  diaNome: { width: 70 },
  diaValor: { alignItems: 'flex-end', minWidth: 96 },
  semana: { width: 36 },
  feriado: { color: cores.aviso, fontSize: 11, fontWeight: '700' },
  grande: { color: cores.texto, fontSize: 30, fontWeight: '800' },
  botaoHorarios: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    backgroundColor: cores.superficie,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  botaoTexto: { flex: 1, color: cores.texto, fontSize: 15, fontWeight: '600' },
});
