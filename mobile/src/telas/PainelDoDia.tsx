/**
 * O painel do Início — inspirado na "Visão geral" do 99Food Admin, refeito para
 * o celular: cartões em duas colunas, abas que rolam e um gráfico de barras.
 *
 *  1. **Performance**: cinco cartões (faturamento em destaque), cada um com a
 *     linha "Último sáb R$ X" — o período comparável que o PDV já embutiu.
 *  2. **Consultor**: "N métricas podem melhorar" / "indo bem", com a dica.
 *  3. **Gráfico** dos 7 dias com o período anterior ao lado.
 *  4. **Formas de pagamento** do período.
 *
 * Só exibe. A comparação, a variação em % e a altura de cada barra vêm prontas
 * do PDV (`nuvem/consultor.py`); o app não soma, não compara e não converte
 * dinheiro em número. Dia sem documento diz "sem dados", nunca "R$ 0,00", e
 * nenhuma frase sugere que a loja parou de vender.
 */

import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import {
  LeituraDoConsultor,
  dicaDaMetrica,
  leituraDoConsultor,
  rotuloDaMetrica,
  rotuloDoAnterior,
} from '../dono/consultor';
import {
  EstadoDasMetricas,
  MetricaDoConsultor,
  MetricasDoDia,
  NomeDaSerie,
  PainelDosDias,
  Periodo,
  formatarReais,
  horaDoInstante,
  metricasDoPeriodo,
  mostrarMetrica,
  nomeDaForma,
} from '../dono/metricas';
import { Cartao, Pilula, Rotulo } from '../ui';
import { SeletorDePeriodo } from './SeletorDePeriodo';

export type { EstadoDasMetricas };

type Props = { estado: EstadoDasMetricas };

export function PainelDoDia({ estado }: Props) {
  const [escolhido, setEscolhido] = useState<Periodo>('hoje');

  if (estado.nome === 'carregando') {
    return <Text style={estilos.fraco}>Carregando o resumo…</Text>;
  }
  if (estado.nome === 'erro') {
    return (
      <Cartao tom="perigo">
        <Text style={estilos.erroTitulo}>Não deu para ler o resumo</Text>
        <Text style={estilos.fraco}>{estado.mensagem}</Text>
      </Cartao>
    );
  }

  const atual = metricasDoPeriodo(estado, escolhido);
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.secaoTitulo}>Performance</Text>
      <SeletorDePeriodo periodo={escolhido} aoEscolher={setEscolhido} />

      {atual.metricas ? (
        <>
          <Performance m={atual.metricas} periodo={escolhido} />
          {atual.metricas.consultor ? <Consultor c={atual.metricas.consultor} /> : null}
          <Pagamentos m={atual.metricas} />
        </>
      ) : (
        <SemDados dia={atual.rotulo} />
      )}

      <Grafico painel={estado.painel} />
    </View>
  );
}

function SemDados({ dia }: { dia?: string }) {
  return (
    <Cartao>
      <Text style={estilos.titulo}>Sem dados{dia ? ` em ${dia}` : ''}</Text>
      <Text style={estilos.fraco}>
        Nenhum resumo foi espelhado para este período. Pode não ter havido venda, ou
        o espelho ainda não subiu. O caixa da loja segue vendendo normalmente.
      </Text>
    </Cartao>
  );
}

// ---------------------------------------------------------------------------
// Performance
// ---------------------------------------------------------------------------

function Performance({ m, periodo }: { m: MetricasDoDia; periodo: Periodo }) {
  const anterior = m.anterior;
  const rotulo = rotuloDoAnterior(periodo, anterior?.inicio ?? null);
  const hora = horaDoInstante(m.geradoEm);
  const variacao = (id: string) => m.consultor?.metricas.find((x) => x.id === id) ?? null;
  const linhaAnterior = (valor: string | null) =>
    anterior ? `${rotulo}  ${valor ?? '—'}` : 'Sem período anterior';

  return (
    <View style={estilos.bloco}>
      <View style={estilos.grade}>
        <Kpi
          rotulo="FATURAMENTO"
          valor={formatarReais(m.faturamento)}
          anterior={linhaAnterior(anterior ? formatarReais(anterior.faturamento) : null)}
          variacao={variacao('faturamento')}
          destaque
        />
        <Kpi
          rotulo="VENDAS"
          valor={String(m.vendasFechadas)}
          anterior={linhaAnterior(anterior ? String(anterior.vendasFechadas) : null)}
          variacao={variacao('vendas')}
        />
        <Kpi
          rotulo="TICKET MÉDIO"
          valor={formatarReais(m.ticketMedio)}
          anterior={linhaAnterior(anterior ? formatarReais(anterior.ticketMedio) : null)}
          variacao={variacao('ticket_medio')}
        />
        <Kpi
          rotulo="LUCRO"
          valor={formatarReais(m.lucroItens)}
          anterior={linhaAnterior(anterior ? formatarReais(anterior.lucroItens) : null)}
          variacao={variacao('lucro')}
        />
        <Kpi
          rotulo="CANCELADAS"
          valor={String(m.vendasCanceladas)}
          anterior={linhaAnterior(anterior ? String(anterior.vendasCanceladas) : null)}
          variacao={null}
          alerta={m.vendasCanceladas > 0}
        />
      </View>

      {m.itensSemCusto > 0 ? (
        <Text style={estilos.aviso}>
          O lucro não conta {m.itensSemCusto} {m.itensSemCusto === 1 ? 'item' : 'itens'} sem custo
          cadastrado.
        </Text>
      ) : null}
      <Text style={estilos.fraco}>
        {hora ? `Atualizado às ${hora}` : 'Hora da atualização desconhecida'} · vale o que o caixa
        já fechou
      </Text>
    </View>
  );
}

function Kpi({
  rotulo,
  valor,
  anterior,
  variacao,
  destaque = false,
  alerta = false,
}: {
  rotulo: string;
  valor: string;
  anterior: string;
  variacao: MetricaDoConsultor | null;
  destaque?: boolean;
  alerta?: boolean;
}) {
  return (
    <Cartao style={[estilos.kpi, destaque && estilos.kpiDestaque, alerta && estilos.kpiAlerta]}>
      <Rotulo>{rotulo}</Rotulo>
      <Text style={[estilos.kpiValor, destaque && estilos.kpiValorDestaque]}>{valor}</Text>
      <View style={estilos.kpiRodape}>
        <Text style={estilos.kpiAnterior}>{anterior}</Text>
        <Variacao m={variacao} />
      </View>
    </Cartao>
  );
}

/** ▲/▼ com a variação que o PDV calculou. Em andamento ou sem base: nada. */
function Variacao({ m }: { m: MetricaDoConsultor | null }) {
  if (m === null || m.variacaoPct === null) return null;
  if (m.situacao === 'EM_ANDAMENTO' || m.situacao === 'SEM_BASE') return null;
  const cor =
    m.situacao === 'MELHOROU' ? cores.sucesso : m.situacao === 'PIOROU' ? cores.perigo : cores.textoFraco;
  const sinal = m.variacaoPct.startsWith('-') ? '▼' : '▲';
  const numero = m.variacaoPct.replace(/^[+-]/, '').replace('.', ',');
  return <Text style={[estilos.variacao, { color: cor }]}>{`${sinal} ${numero}%`}</Text>;
}

// ---------------------------------------------------------------------------
// Consultor
// ---------------------------------------------------------------------------

const COR_DO_TOM = { ok: cores.sucesso, atencao: cores.aviso, neutro: cores.textoFraco } as const;

function Consultor({ c }: { c: NonNullable<MetricasDoDia['consultor']> }) {
  const leitura = leituraDoConsultor(c);
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.secaoTitulo}>Consultor</Text>
      <Cartao tom={leitura.tom === 'atencao' ? 'aviso' : 'neutro'}>
        <Text style={[estilos.leituraTitulo, { color: COR_DO_TOM[leitura.tom] }]}>{leitura.titulo}</Text>
        {leitura.aguardandoFechar ? (
          <Text style={estilos.fraco}>
            Faturamento, vendas e lucro só são comparados quando o período fecha. Antes disso o
            volume parcial pareceria queda.
          </Text>
        ) : null}
      </Cartao>
      <Lista leitura={leitura} />
    </View>
  );
}

function Lista({ leitura }: { leitura: LeituraDoConsultor }) {
  return (
    <>
      {leitura.podeMelhorar.map((m) => (
        <Cartao key={m.id}>
          <View style={estilos.linhaSplit}>
            <Text style={estilos.titulo}>{rotuloDaMetrica(m.id)}</Text>
            <Text style={[estilos.valorMetrica, { color: cores.perigo }]}>{mostrarMetrica(m)}</Text>
          </View>
          <Text style={estilos.fraco}>{dicaDaMetrica(m.id)}</Text>
        </Cartao>
      ))}
      {leitura.indoBem.length > 0 ? (
        <>
          <Rotulo style={estilos.secao}>
            {leitura.indoBem.length} {leitura.indoBem.length === 1 ? 'métrica está' : 'métricas estão'}{' '}
            indo bem
          </Rotulo>
          <Cartao>
            {leitura.indoBem.map((m) => (
              <View key={m.id} style={estilos.linhaSplit}>
                <Text style={estilos.diaTexto}>{rotuloDaMetrica(m.id)}</Text>
                <Text style={[estilos.valorMetrica, { color: cores.sucesso }]}>{mostrarMetrica(m)}</Text>
              </View>
            ))}
          </Cartao>
        </>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Pagamentos
// ---------------------------------------------------------------------------

function Pagamentos({ m }: { m: MetricasDoDia }) {
  const formas = Object.entries(m.pagamentos);
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.secaoTitulo}>Formas de pagamento</Text>
      <Cartao>
        {formas.length === 0 ? (
          <Text style={estilos.fraco}>Nenhum pagamento neste período.</Text>
        ) : (
          formas.map(([forma, valor]) => (
            <View key={forma} style={estilos.linhaSplit}>
              <Text style={estilos.diaTexto}>{nomeDaForma(forma)}</Text>
              <Text style={estilos.diaValor}>{formatarReais(valor)}</Text>
            </View>
          ))
        )}
      </Cartao>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Gráfico dos 7 dias
// ---------------------------------------------------------------------------

const ALTURA_DO_GRAFICO = 130;
const ABAS_DO_GRAFICO: { id: NomeDaSerie; rotulo: string }[] = [
  { id: 'faturamento', rotulo: 'Faturamento' },
  { id: 'itens', rotulo: 'Itens' },
  { id: 'lucro', rotulo: 'Lucro' },
];

function Grafico({ painel }: { painel: PainelDosDias | null }) {
  const [serie, setSerie] = useState<NomeDaSerie>('faturamento');
  if (painel === null) {
    return (
      <View style={estilos.bloco}>
        <Text style={estilos.secaoTitulo}>Últimos 7 dias</Text>
        <Text style={estilos.fraco}>O gráfico aparece depois que a loja tiver vendas espelhadas.</Text>
      </View>
    );
  }
  const dados = painel.series[serie];
  const mostrar = (v: string | number | null) =>
    v === null ? 'sem dados' : dados.unidade === 'REAIS' ? formatarReais(String(v)) : String(v);
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.secaoTitulo}>Últimos 7 dias</Text>
      <View style={estilos.abasGrafico}>
        {ABAS_DO_GRAFICO.map((a) => (
          <Pilula key={a.id} rotulo={a.rotulo} ativa={serie === a.id} aoTocar={() => setSerie(a.id)} />
        ))}
      </View>
      <Cartao>
        <Text style={estilos.fraco}>
          {dados.maximo === null ? 'Sem vendas no período' : `Maior barra: ${mostrar(dados.maximo)}`}
        </Text>
        <View style={estilos.barras}>
          {dados.pontos.map((p, i) => {
            const anterior = dados.anteriores[i];
            return (
              <View key={p.dia} style={estilos.coluna}>
                <View style={estilos.par}>
                  <View
                    accessibilityLabel={`${p.dia}: ${mostrar(anterior?.valor ?? null)} no período anterior`}
                    style={[estilos.barra, estilos.barraAnterior, { height: Math.max(2, ((anterior?.altura ?? 0) / 100) * ALTURA_DO_GRAFICO) }]}
                  />
                  <View
                    accessibilityLabel={`${p.dia}: ${mostrar(p.valor)}`}
                    style={[estilos.barra, estilos.barraAtual, { height: Math.max(2, (p.altura / 100) * ALTURA_DO_GRAFICO) }]}
                  />
                </View>
                <Text style={estilos.diaBarra}>{p.dia.slice(8)}</Text>
              </View>
            );
          })}
        </View>
        <View style={estilos.legenda}>
          <View style={[estilos.amostra, estilos.barraAtual]} />
          <Text style={estilos.fraco}>Estes 7 dias</Text>
          <View style={[estilos.amostra, estilos.barraAnterior]} />
          <Text style={estilos.fraco}>7 dias antes</Text>
        </View>
      </Cartao>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { gap: 10 },
  secaoTitulo: { color: cores.texto, fontSize: 18, fontWeight: '800', marginTop: 8 },
  secao: { marginTop: 4 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, padding: 14, gap: 4 },
  kpiDestaque: { flexBasis: '100%' },
  kpiAlerta: { backgroundColor: cores.mesaOcupadaFundo, borderColor: cores.mesaOcupadaBorda },
  kpiValor: { color: cores.texto, fontSize: 22, fontWeight: '800' },
  kpiValorDestaque: { color: cores.acento, fontSize: 32, fontWeight: '900' },
  kpiRodape: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  kpiAnterior: { color: cores.textoFraco, fontSize: 12, flexShrink: 1 },
  variacao: { fontSize: 12, fontWeight: '800' },
  leituraTitulo: { fontSize: 17, fontWeight: '800' },
  linhaSplit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, gap: 10 },
  diaTexto: { color: cores.texto, fontSize: 14, fontWeight: '700', flex: 1 },
  diaValor: { color: cores.texto, fontSize: 14, fontWeight: '800' },
  valorMetrica: { fontSize: 15, fontWeight: '800' },
  titulo: { color: cores.texto, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  aviso: { color: cores.aviso, fontSize: 13, lineHeight: 19 },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
  abasGrafico: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  barras: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: ALTURA_DO_GRAFICO + 24, marginTop: 12 },
  coluna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  par: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: ALTURA_DO_GRAFICO },
  barra: { width: 9, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  barraAtual: { backgroundColor: cores.acento },
  barraAnterior: { backgroundColor: cores.textoFraquissimo },
  diaBarra: { color: cores.textoFraquissimo, fontSize: 11 },
  legenda: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  amostra: { width: 10, height: 10, borderRadius: 2 },
});
