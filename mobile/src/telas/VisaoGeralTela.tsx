/**
 * O Início do dono: a "Visão geral" do layout de 2026-11-01 (imagem `_.png`).
 *
 * Substitui o `PainelDoDia` e a antiga tela de conferência da ligação. De cima
 * para baixo:
 *
 *  1. **Performance**: seis cartões em duas colunas — pedidos, ganhos, lucro,
 *     ticket, e os dois de cancelamento em rosa — cada um com a linha
 *     "Último dom X" e a variação ▲/▼ que o PDV calculou. O seletor de período
 *     (Hoje/Ontem/Semana/Mês) mora dentro do cartão.
 *  2. **Vendas**: o gráfico de linha dos 7 dias contra os 7 anteriores.
 *  3. **Mais vendidos** do período, em cartões lado a lado.
 *  4. **Serviço**: taxa de cancelamento e o que o espelho já recebeu (é a
 *     "prova de ligação" que esta tela mostrava desde a Fase 4).
 *  5. **Consultor**: o que pode melhorar e o que vai bem (fora das imagens,
 *     mantido por decisão do Vitor: nada do que existia some).
 *  6. **Ferramentas**: a lista de tudo o que o app tem.
 *
 * Só exibe. Comparação, variação, altura do gráfico, perda por cancelamento e
 * taxa vêm prontas do PDV; o app não soma, não compara e não converte dinheiro.
 * Dia sem documento diz "sem dados", nunca "R$ 0,00".
 */

import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { dicaDaMetrica, leituraDoConsultor, rotuloDaMetrica, rotuloDoAnterior } from '../dono/consultor';
import { rotuloDoMes } from '../dono/periodos';
import { dataCurta, instanteCurto, mesCurto, variacaoEmTexto } from '../dono/formato';
import { FERRAMENTAS, IdDaFerramenta } from '../dono/menu';
import {
  ComparativoDoMes,
  MetricaDoComparativo,
  ProdutoLider,
  EstadoDasMetricas,
  MetricaDoConsultor,
  MetricasDoDia,
  NomeDaSerie,
  PainelDosDias,
  Periodo,
  formatarReais,
  metricasDoPeriodo,
  mostrarMetrica,
} from '../dono/metricas';
import { ResumoDoEspelho } from '../dono/nuvem';
import { ordenarPor } from '../dono/produtos';
import { cores } from '../dono/tema';
import { Toque } from '../ui';
import { GraficoDeLinha } from './GraficoDeLinha';
import { Icone } from './Icone';
import {

  AvatarDeProduto,
  Carregando,
  CartaoBranco,
  ErroDeLeitura,
  LinhaDaLista,
  Secao,
  TituloDaLoja,
  TopoDoCartao,
  VerMais,
  textos,
} from './PecasDoDono';
import { SeletorDePeriodo } from './SeletorDePeriodo';

/** O estado da leitura do espelho (contagens e última venda). */
export type EstadoDoInicio =
  | { nome: 'carregando' }
  | { nome: 'erro'; mensagem: string }
  | { nome: 'pronto'; restauranteId: string; resumo: ResumoDoEspelho };

type Props = {
  estado: EstadoDoInicio;
  metricas: EstadoDasMetricas;
  aoRecarregar: () => void;
  aoAbrir: (id: IdDaFerramenta) => void;
};

const TITULO_DO_PERIODO: Record<Periodo, string> = {
  hoje: 'Performance de hoje',
  ontem: 'Performance de ontem',
  semana: 'Performance da semana',
  mes: 'Performance do mês',
};

export function VisaoGeralTela({ estado, metricas, aoRecarregar, aoAbrir }: Props) {
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const carregando = estado.nome === 'carregando' || metricas.nome === 'carregando';
  const pronto = metricas.nome === 'pronto' ? metricas : null;
  const atual = pronto ? metricasDoPeriodo(pronto, periodo).metricas : null;
  const ultima = instanteCurto(pronto?.dias[0]?.metricas?.geradoEm ?? pronto?.painel?.geradoEm ?? null);

  return (
    <ScrollView
      contentContainerStyle={estilos.rolagem}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={aoRecarregar} tintColor={cores.destaque} />}
    >
      <Text style={estilos.atualizacao} accessibilityLiveRegion="polite">
        {ultima ? `Última atualização: ${ultima}` : carregando ? 'Atualizando…' : 'Ainda sem atualização da loja'}
      </Text>
      <TituloDaLoja />

      {estado.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler a loja" mensagem={estado.mensagem} /> : null}
      {metricas.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler o resumo" mensagem={metricas.mensagem} /> : null}

      {pronto?.comparativo ? <MesAteHoje c={pronto.comparativo} /> : null}

      <CartaoBranco>
        <TopoDoCartao
          titulo={TITULO_DO_PERIODO[periodo]}
          direita={
            <Toque
              accessibilityRole="button"
              accessibilityLabel="Atualizar"
              onPress={aoRecarregar}
              hitSlop={8}
              style={estilos.botaoRedondo}
            >
              <Icone nome="atualizar" cor={cores.texto} tamanho={16} />
            </Toque>
          }
        />
        <SeletorDePeriodo periodo={periodo} aoEscolher={setPeriodo} />
        {metricas.nome === 'carregando' ? <Carregando texto="Carregando o resumo…" /> : null}
        {pronto && atual ? <Performance m={atual} periodo={periodo} /> : null}
        {pronto && !atual ? (
          <Text style={textos.fraco}>
            Sem dados neste período. Pode não ter havido venda, ou o espelho ainda não subiu. O caixa da
            loja segue vendendo normalmente.
          </Text>
        ) : null}
      </CartaoBranco>

      {pronto ? <IntervaloDoGrafico painel={pronto.painel} /> : null}
      {pronto ? <Grafico painel={pronto.painel} aoVerMais={() => aoAbrir('vendas')} /> : null}

      {atual && atual.produtos.length > 0 ? (
        <Secao titulo="Mais vendidos" aoVerMais={() => aoAbrir('produtos')}>
          <MaisVendidos m={atual} />
        </Secao>
      ) : null}

      <Servico estado={estado} m={atual} aoVerMais={() => aoAbrir('caixa')} />

      {atual?.consultor ? <Consultor m={atual} /> : null}

      <Secao titulo="Ferramentas">
        <CartaoBranco semRecheio>
          {FERRAMENTAS.filter((f) => f.id !== 'inicio').map((f, i, todas) => (
            <LinhaDaLista key={f.id} ultima={i === todas.length - 1} aoTocar={() => aoAbrir(f.id)} rotulo={f.rotulo}>
              <View style={estilos.ferramenta}>
                <Icone nome={f.icone} cor={cores.texto} />
                <View style={estilos.flex}>
                  <Text style={textos.nome}>{f.rotulo}</Text>
                  <Text style={textos.fraco}>{f.descricao}</Text>
                </View>
                <Icone nome="seta" cor={cores.textoFraco} tamanho={18} />
              </View>
            </LinhaDaLista>
          ))}
        </CartaoBranco>
      </Secao>
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Performance
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// O mês até hoje, contra os meses anteriores
// ---------------------------------------------------------------------------

const ROTULO_DO_COMPARATIVO: Record<string, string> = {
  faturamento: 'Vendas',
  mais_vendido: 'Mais vendido',
  ticket_medio: 'Ticket médio',
};

function MesAteHoje({ c }: { c: ComparativoDoMes }) {
  const [ano, mesNumero] = c.mes.split('-').map(Number);
  const diasDoMes = new Date(ano, mesNumero, 0).getDate();
  const andamento = Math.max(0, Math.min(1, diasDoMes > 0 ? c.ateDia / diasDoMes : 0));
  const nomeDoMes = rotuloDoMes(c.mes).split(' ')[0];
  return (
    <View style={estilos.mesCartao}>
      <View style={estilos.mesTopo}>
        <Text style={estilos.mesTitulo} accessibilityRole="header">
          Visão Geral
        </Text>
        <View style={estilos.mesAndamento} accessible accessibilityLabel={`${nomeDoMes}, dia ${c.ateDia} de ${diasDoMes}`}>
          <Text style={estilos.mesAndamentoTexto}>
            {nomeDoMes} <Text style={estilos.mesAndamentoDias}>{`${c.ateDia}/${diasDoMes}`}</Text>
          </Text>
          <View style={estilos.mesBarraTrilho}>
            <View style={[estilos.mesBarra, { width: `${Math.round(andamento * 100)}%` }]} />
          </View>
        </View>
      </View>
      <TabelaDoComparativo c={c} />
    </View>
  );
}

const textoDoLider = (l: ProdutoLider | null) => (l === null ? '—' : `${l.produto} (${l.quantidade})`);

/**
 * As três métricas numa GRADE: uma coluna fixa com os meses à esquerda e uma coluna por métrica.
 * Cada linha é um mês, então tudo alinha por construção (antes, cada métrica era uma caixa
 * própria, e o produto de duas linhas desalinhava as porcentagens ao lado).
 */
function TabelaDoComparativo({ c }: { c: ComparativoDoMes }) {
  const [vendas, lider, ticket] = ['faturamento', 'mais_vendido', 'ticket_medio'].map((id) => c.metricas.find((m) => m.id === id));
  const colunas = [vendas, lider, ticket].filter((m): m is MetricaDoComparativo => m !== undefined);
  const meses = (colunas[0]?.anteriores ?? []).map((a) => a.mes);
  return (
    <View style={estilos.grade3}>
      <View style={estilos.celulaLinha}>
        <View style={estilos.colunaDoMes} />
        {colunas.map((m) => (
          <Text key={m.id} style={[estilos.celula, estilos.mesRotulo]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {ROTULO_DO_COMPARATIVO[m.id] ?? m.id}
          </Text>
        ))}
      </View>
      <View style={[estilos.celulaLinha, estilos.linhaAtual]}>
        <Text style={[estilos.colunaDoMes, estilos.mesMes, estilos.mesMesAceso]}>{mesCurto(c.mes)}</Text>
        {colunas.map((m) => (
          <View key={m.id} style={estilos.celula}>
            {m.id === 'mais_vendido' ? (
              <>
                <Text style={estilos.mesLider} numberOfLines={2}>
                  {m.atual === null ? '—' : m.atual.produto}
                </Text>
                {m.atual ? <Text style={estilos.mesLiderQtd}>{`${m.atual.quantidade} un.`}</Text> : null}
              </>
            ) : (
              <Text style={estilos.mesValor} numberOfLines={1} adjustsFontSizeToFit>
                {m.atual === null ? '—' : formatarReais(String(m.atual))}
              </Text>
            )}
          </View>
        ))}
      </View>
      {meses.map((mes, linha) => (
        <View key={mes} style={[estilos.celulaLinha, estilos.linhaDoMes]}>
          <Text style={[estilos.colunaDoMes, estilos.mesMes, estilos.mesMesApagado]}>{mesCurto(mes)}</Text>
          {colunas.map((m) => {
            const a = m.anteriores[linha];
            if (m.id === 'mais_vendido') {
              const l = (a as { valor: ProdutoLider | null }).valor;
              return (
                <View key={m.id} style={estilos.celula}>
                  <Text style={estilos.mesValorAnterior} numberOfLines={2} accessibilityLabel={`${mesCurto(mes)}: ${textoDoLider(l)}`}>
                    {l === null ? '—' : `${l.produto} · ${l.quantidade} un.`}
                  </Text>
                </View>
              );
            }
            const v = variacaoEmTexto((a as { variacaoPct: string | null }).variacaoPct);
            const situacao = (a as { situacao: string }).situacao;
            // Sem faixa de tolerância (decisão do dono): acima de zero verde e seta para cima, abaixo vermelho e seta para baixo.
            const cor = situacao === 'MELHOROU' ? cores.sucesso : situacao === 'PIOROU' ? cores.perigo : cores.textoFraco;
            return (
              <View key={m.id} style={estilos.celula}>
                <Text style={[estilos.variacao, { color: cor }]}>{v ? `${v.sinal} ${v.numero}%` : '—'}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Performance({ m, periodo }: { m: MetricasDoDia; periodo: Periodo }) {
  const a = m.anterior;
  const rotulo = rotuloDoAnterior(periodo, a?.inicio ?? null);
  const variacao = (id: string) => m.consultor?.metricas.find((x) => x.id === id) ?? null;
  const antes = (valor: string | null | undefined) => (a ? { rotulo, valor: valor ?? '—' } : null);

  return (
    <View style={estilos.grade}>
      <Kpi rotulo="Pedidos finalizados" valor={String(m.vendasFechadas)} antes={antes(a ? String(a.vendasFechadas) : null)} variacao={variacao('vendas')} />
      <Kpi rotulo="Ganhos de vendas" valor={formatarReais(m.faturamento)} antes={antes(a ? formatarReais(a.faturamento) : null)} variacao={variacao('faturamento')} />
      <Kpi rotulo="Lucro estimado" valor={formatarReais(m.lucroItens)} antes={antes(a ? formatarReais(a.lucroItens) : null)} variacao={variacao('lucro')} />
      <Kpi rotulo="Ticket médio" valor={formatarReais(m.ticketMedio)} antes={antes(a ? formatarReais(a.ticketMedio) : null)} variacao={variacao('ticket_medio')} />
      <Kpi rotulo="Pedidos cancelados" valor={String(m.vendasCanceladas)} antes={antes(a ? String(a.vendasCanceladas) : null)} variacao={null} rosa />
      <Kpi
        rotulo="Perda por cancelamento"
        valor={formatarReais(m.valorCancelado)}
        antes={antes(a?.valorCancelado ? formatarReais(a.valorCancelado) : null)}
        variacao={null}
        rosa
      />
      {m.itensSemCusto > 0 ? (
        <Text style={[textos.aviso, estilos.cheio]}>
          O lucro não conta {m.itensSemCusto} {m.itensSemCusto === 1 ? 'item' : 'itens'} sem custo cadastrado.
        </Text>
      ) : null}
    </View>
  );
}

function Kpi({
  rotulo,
  valor,
  antes,
  variacao,
  rosa = false,
}: {
  rotulo: string;
  valor: string;
  antes: { rotulo: string; valor: string } | null;
  variacao: MetricaDoConsultor | null;
  rosa?: boolean;
}) {
  return (
    <View style={[estilos.kpi, rosa && estilos.kpiRosa]} accessible accessibilityLabel={`${rotulo}: ${valor}`}>
      <Text style={estilos.kpiRotulo} numberOfLines={2}>
        {rotulo}
      </Text>
      <View style={estilos.kpiLinhaDoValor}>
        <Text style={estilos.kpiValor} numberOfLines={1} adjustsFontSizeToFit>
          {valor}
        </Text>
        <Variacao m={variacao} />
      </View>
      <Text style={estilos.kpiAntes} numberOfLines={1}>
        {antes ? (
          <>
            {antes.rotulo} <Text style={estilos.kpiAntesValor}>{antes.valor}</Text>
          </>
        ) : (
          'Sem período anterior'
        )}
      </Text>
    </View>
  );
}

/** ▲/▼ com a variação que o PDV calculou. Em andamento ou sem base: nada. */
function Variacao({ m }: { m: MetricaDoConsultor | null }) {
  if (m === null || m.variacaoPct === null) return null;
  if (m.situacao === 'EM_ANDAMENTO' || m.situacao === 'SEM_BASE') return null;
  const cor = m.situacao === 'MELHOROU' ? cores.sucesso : m.situacao === 'PIOROU' ? cores.perigo : cores.textoFraco;
  const sinal = m.variacaoPct.startsWith('-') ? '▼' : '▲';
  const numero = m.variacaoPct.replace(/^[+-]/, '').replace('.', ',');
  return <Text style={[estilos.variacao, { color: cor }]}>{`${sinal}${numero}%`}</Text>;
}

// ---------------------------------------------------------------------------
// Gráfico
// ---------------------------------------------------------------------------

function IntervaloDoGrafico({ painel }: { painel: PainelDosDias | null }) {
  const pontos = painel?.series.faturamento.pontos ?? [];
  if (pontos.length === 0) return null;
  const de = dataCurta(pontos[0].dia);
  const ate = dataCurta(pontos[pontos.length - 1].dia);
  return (
    <View style={estilos.intervalo} accessible accessibilityLabel={`Gráfico de ${de} a ${ate}`}>
      <Text style={estilos.intervaloTexto}>{de}</Text>
      <Text style={estilos.intervaloTraco}>—</Text>
      <Text style={estilos.intervaloTexto}>{ate}</Text>
      <Icone nome="calendario" cor={cores.textoFraco} tamanho={18} />
    </View>
  );
}

const ABAS_DO_GRAFICO: { id: NomeDaSerie; rotulo: string }[] = [
  { id: 'faturamento', rotulo: 'Total de vendas' },
  { id: 'itens', rotulo: 'Itens' },
  { id: 'lucro', rotulo: 'Lucro' },
];

function Grafico({ painel, aoVerMais }: { painel: PainelDosDias | null; aoVerMais: () => void }) {
  const [serie, setSerie] = useState<NomeDaSerie>('faturamento');
  return (
    <CartaoBranco>
      <TopoDoCartao titulo="Vendas" direita={<VerMais aoTocar={aoVerMais} />} />
      {painel === null ? (
        <Text style={textos.fraco}>O gráfico aparece depois que a loja tiver vendas espelhadas.</Text>
      ) : (
        <>
          <View style={estilos.abasDoGrafico}>
            {ABAS_DO_GRAFICO.map((a) => {
              const ativa = a.id === serie;
              return (
                <Toque
                  key={a.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: ativa }}
                  onPress={() => setSerie(a.id)}
                  style={[estilos.abaDoGrafico, ativa && estilos.abaDoGraficoAtiva]}
                >
                  <Text style={[estilos.abaDoGraficoTexto, ativa && estilos.abaDoGraficoTextoAtiva]}>{a.rotulo}</Text>
                </Toque>
              );
            })}
          </View>
          <GraficoDeLinha serie={painel.series[serie]} />
        </>
      )}
    </CartaoBranco>
  );
}

// ---------------------------------------------------------------------------
// Mais vendidos, Serviço, Consultor
// ---------------------------------------------------------------------------

function MaisVendidos({ m }: { m: MetricasDoDia }) {
  const top = ordenarPor(m.produtos, 'faturamento').slice(0, 4);
  return (
    <View style={estilos.maisVendidos}>
      {top.map((p) => (
        <View key={p.produto} style={estilos.produto} accessible accessibilityLabel={`${p.produto}, ${p.quantidade} unidades, ${formatarReais(p.faturamento)}`}>
          <AvatarDeProduto nome={p.produto} tamanho={52} forma="quadrado" />
          <Text style={estilos.produtoNome} numberOfLines={1}>
            {p.produto}
          </Text>
          <Text style={estilos.produtoApoio} numberOfLines={1}>
            {p.quantidade} un
          </Text>
          <Text style={estilos.produtoApoio} numberOfLines={1}>
            {formatarReais(p.faturamento)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Servico({ estado, m, aoVerMais }: { estado: EstadoDoInicio; m: MetricasDoDia | null; aoVerMais: () => void }) {
  const taxa = m?.consultor?.metricas.find((x) => x.id === 'cancelamentos') ?? null;
  const resumo = estado.nome === 'pronto' ? estado.resumo : null;
  const ultima = resumo?.ultimaVenda;
  return (
    <CartaoBranco>
      <TopoDoCartao titulo="Serviço" direita={<VerMais aoTocar={aoVerMais} />} />
      <Bloco rotulo="Taxa de cancelamentos" valor={taxa && taxa.atual !== null ? mostrarMetrica(taxa) : '—'} />
      <Bloco rotulo="Vendas sincronizadas" valor={resumo ? String(resumo.vendas) : '—'} />
      <Bloco rotulo="Turnos / movimentos" valor={resumo ? `${resumo.turnos} / ${resumo.movimentos}` : '—'} />
      {ultima ? (
        <Text style={textos.fraco}>
          Última venda recebida: {formatarReais(ultima.valorTotal)}
          {ultima.fechadaEm ? ` em ${instanteCurto(ultima.fechadaEm)}` : ''}
        </Text>
      ) : resumo ? (
        <Text style={textos.fraco}>Nenhuma venda espelhada ainda. O caixa envia quando a conta fecha e houver internet.</Text>
      ) : null}
    </CartaoBranco>
  );
}

function Bloco({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={estilos.bloco} accessible accessibilityLabel={`${rotulo}: ${valor}`}>
      <Text style={estilos.kpiRotulo}>{rotulo}</Text>
      <Text style={estilos.blocoValor}>{valor}</Text>
    </View>
  );
}

function Consultor({ m }: { m: MetricasDoDia }) {
  const leitura = leituraDoConsultor(m.consultor!);
  const cor = leitura.tom === 'ok' ? cores.sucesso : leitura.tom === 'atencao' ? cores.aviso : cores.textoFraco;
  return (
    <CartaoBranco>
      <TopoDoCartao titulo="Consultor" />
      <Text style={[estilos.leitura, { color: cor }]}>{leitura.titulo}</Text>
      {leitura.aguardandoFechar ? (
        <Text style={textos.fraco}>
          Faturamento, vendas e lucro só são comparados quando o período fecha. Antes disso o volume
          parcial pareceria queda.
        </Text>
      ) : null}
      {leitura.podeMelhorar.map((x) => (
        <View key={x.id} style={estilos.bloco}>
          <View style={estilos.linhaSplit}>
            <Text style={textos.nome}>{rotuloDaMetrica(x.id)}</Text>
            <Text style={[textos.valor, { color: cores.perigo }]}>{mostrarMetrica(x)}</Text>
          </View>
          <Text style={textos.fraco}>{dicaDaMetrica(x.id)}</Text>
        </View>
      ))}
      {leitura.indoBem.map((x) => (
        <View key={x.id} style={estilos.linhaSplit}>
          <Text style={textos.fraco}>{rotuloDaMetrica(x.id)}</Text>
          <Text style={[textos.valor, { color: cores.sucesso }]}>{mostrarMetrica(x)}</Text>
        </View>
      ))}
    </CartaoBranco>
  );
}

const estilos = StyleSheet.create({
  rolagem: { padding: 20, paddingBottom: 120, gap: 18 },
  /** Discreta, no canto superior direito: informa sem disputar atenção com o título. */
  atualizacao: { alignSelf: 'flex-end', marginTop: -12, marginBottom: -14, fontSize: 10.5, color: cores.textoFraco, opacity: 0.55 },
  flex: { flex: 1 },
  cheio: { flexBasis: '100%' },
  botaoRedondo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: cores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },

  mesCartao: { backgroundColor: cores.superficie, borderWidth: 1, borderColor: cores.borda, borderRadius: 20, padding: 16, gap: 14 },
  mesTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  mesTitulo: { color: cores.texto, fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  mesAndamento: { alignItems: 'flex-end', gap: 5, minWidth: 96 },
  mesAndamentoTexto: { color: cores.texto, fontSize: 14, fontWeight: '800' },
  mesAndamentoDias: { color: cores.textoFraco, fontWeight: '800' },
  mesBarraTrilho: { alignSelf: 'stretch', height: 5, borderRadius: 3, backgroundColor: cores.trilho, overflow: 'hidden' },
  mesBarra: { height: 5, borderRadius: 3, backgroundColor: cores.acento },
  grade3: { backgroundColor: cores.superficie2, borderRadius: 14, paddingVertical: 6, paddingHorizontal: 10 },
  celulaLinha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colunaDoMes: { width: 34 },
  celula: { flex: 1, justifyContent: 'center', minWidth: 0 },
  linhaAtual: { minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: cores.borda, paddingBottom: 4, marginBottom: 2 },
  linhaDoMes: { minHeight: 34 },
  mesRotulo: { color: cores.texto, fontSize: 14, fontWeight: '800' },
  mesValor: { color: cores.texto, fontSize: 17, fontWeight: '800', marginBottom: 2 },
  mesMes: { fontSize: 12, fontWeight: '800' },
  mesMesApagado: { color: cores.textoFraquissimo },
  mesMesAceso: { color: '#FFFFFF' },
  mesValorAnterior: { color: cores.textoFraco, fontSize: 11, fontWeight: '700' },
  mesLider: { color: cores.texto, fontSize: 14, fontWeight: '800' },
  mesLiderQtd: { color: cores.textoFraco, fontSize: 12, fontWeight: '800', marginBottom: 2 },


  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, backgroundColor: cores.superficie2, borderRadius: 14, padding: 12, gap: 6 },
  kpiRosa: { backgroundColor: cores.perigoSuave },
  kpiRotulo: { color: cores.textoFraco, fontSize: 12 },
  kpiLinhaDoValor: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kpiValor: { color: cores.texto, fontSize: 20, fontWeight: '800', flexShrink: 1 },
  kpiAntes: { color: cores.textoFraco, fontSize: 11 },
  kpiAntesValor: { color: cores.texto, fontWeight: '600' },
  variacao: { fontSize: 11, fontWeight: '700' },

  intervalo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
    paddingHorizontal: 16,
    minHeight: 44,
  },
  intervaloTexto: { color: cores.texto, fontSize: 15 },
  intervaloTraco: { color: cores.textoFraquissimo },

  abasDoGrafico: { flexDirection: 'row', gap: 6 },
  abaDoGrafico: { paddingHorizontal: 12, minHeight: 34, borderRadius: 17, justifyContent: 'center' },
  abaDoGraficoAtiva: { backgroundColor: cores.superficie2 },
  abaDoGraficoTexto: { color: cores.textoFraco, fontSize: 14 },
  abaDoGraficoTextoAtiva: { color: cores.texto, fontWeight: '600' },

  maisVendidos: { flexDirection: 'row', gap: 8 },
  produto: {
    flex: 1,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
    padding: 8,
    gap: 2,
  },
  produtoNome: { color: cores.texto, fontSize: 12, fontWeight: '600', marginTop: 6 },
  produtoApoio: { color: cores.textoFraco, fontSize: 11 },

  bloco: { backgroundColor: cores.superficie2, borderRadius: 14, padding: 12, gap: 4 },
  blocoValor: { color: cores.texto, fontSize: 24, fontWeight: '800' },
  leitura: { fontSize: 16, fontWeight: '700' },
  linhaSplit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },

  ferramenta: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
