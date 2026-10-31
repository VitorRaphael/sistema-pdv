/**
 * A aba Pessoas: quem vendeu quanto.
 *
 * Consultor e visualizador. O PDV entrega posição, barra, ticket e selos; o app
 * desenha e escreve a leitura. Como são números de gente, o tom é cuidadoso:
 * cancelamento aparece como fato (número e taxa) e pede conferência, e o ticket
 * de quem vendeu pouco não entra em comparação.
 */

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import {
  NOME_DA_DIRECAO,
  NOME_DO_SELO,
  leituraDaTendencia,
  leituraDosAtendentes,
  nomeDaPessoa,
  resumoDoAtendente,
} from '../dono/pessoas';
import {
  AtendenteDoPeriodo,
  ConsumoDeFuncionario,
  EstadoDasMetricas,
  MetricasDoDia,
  OperadorDoPeriodo,
  Periodo,
  SeloDoAtendente,
  TendenciaDaPessoa,
  TendenciasDoPeriodo,
  formatarReais,
  metricasDoPeriodo,
} from '../dono/metricas';
import { mostrarPorcentagem } from '../dono/produtos';
import { Cartao, Pilula } from '../ui';
import { SeletorDePeriodo } from './SeletorDePeriodo';

type Visao = 'atendentes' | 'tendencia' | 'caixa' | 'consumo';

const VISOES: { id: Visao; rotulo: string }[] = [
  { id: 'atendentes', rotulo: 'Atendentes' },
  { id: 'tendencia', rotulo: 'Tendência' },
  { id: 'caixa', rotulo: 'Caixa' },
  { id: 'consumo', rotulo: 'Consumo' },
];

const COR_DO_SELO: Record<SeloDoAtendente, string> = {
  DESTAQUE_VENDAS: cores.acento,
  MELHOR_TICKET: cores.sucesso,
  // Âmbar de "olha isso", não vermelho de erro: é um pedido de conferência.
  CANCELAMENTOS: cores.aviso,
};

export function PessoasTela({ metricas }: { metricas: EstadoDasMetricas }) {
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const [visao, setVisao] = useState<Visao>('atendentes');

  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Text style={estilos.titulo}>Pessoas</Text>
      <Text style={estilos.fraco}>Quem vendeu quanto?</Text>
      <SeletorDePeriodo periodo={periodo} aoEscolher={setPeriodo} />

      {metricas.nome === 'carregando' ? <Text style={estilos.fraco}>Carregando…</Text> : null}
      {metricas.nome === 'erro' ? (
        <Cartao tom="perigo">
          <Text style={estilos.erroTitulo}>Não deu para ler as pessoas</Text>
          <Text style={estilos.fraco}>{metricas.mensagem}</Text>
        </Cartao>
      ) : null}
      {metricas.nome === 'pronto' ? (
        <Conteudo
          m={metricasDoPeriodo(metricas, periodo).metricas}
          tendencias={metricas.tendencias}
          visao={visao}
          aoEscolherVisao={setVisao}
        />
      ) : null}
    </ScrollView>
  );
}

function Conteudo({
  m,
  tendencias,
  visao,
  aoEscolherVisao,
}: {
  m: MetricasDoDia | null;
  tendencias: TendenciasDoPeriodo | null;
  visao: Visao;
  aoEscolherVisao: (v: Visao) => void;
}) {
  if (visao === 'tendencia') {
    return (
      <View style={estilos.bloco}>
        <Abas visao={visao} aoEscolherVisao={aoEscolherVisao} />
        <Tendencias dados={tendencias} />
      </View>
    );
  }
  if (m === null) {
    return (
      <Cartao>
        <Text style={estilos.subtitulo}>Sem dados neste período</Text>
        <Text style={estilos.fraco}>
          Nenhum resumo foi espelhado ainda. Pode não ter havido venda, ou o espelho ainda não
          subiu. O caixa da loja segue vendendo normalmente.
        </Text>
      </Cartao>
    );
  }
  const { atendentes, operadores, consumo } = m.pessoas;

  return (
    <View style={estilos.bloco}>
      <Abas visao={visao} aoEscolherVisao={aoEscolherVisao} />

      {visao === 'atendentes' ? <Atendentes lista={atendentes} /> : null}
      {visao === 'caixa' ? <Caixa lista={operadores} /> : null}
      {visao === 'consumo' ? <Consumo lista={consumo} /> : null}
    </View>
  );
}

function Abas({ visao, aoEscolherVisao }: { visao: Visao; aoEscolherVisao: (v: Visao) => void }) {
  return (
    <View style={estilos.pilulas}>
      {VISOES.map((v) => (
        <Pilula key={v.id} rotulo={v.rotulo} ativa={visao === v.id} aoTocar={() => aoEscolherVisao(v.id)} />
      ))}
    </View>
  );
}

function Tendencias({ dados }: { dados: TendenciasDoPeriodo | null }) {
  if (dados === null || dados.pessoas.length === 0) {
    return (
      <Vazio
        titulo="Nenhuma tendência ainda"
        texto="A tendência de cada atendente aparece depois de 28 dias de casa, e é atualizada uma vez por dia."
      />
    );
  }
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.fraco}>
        Cada pessoa contra ela mesma: os últimos dias contra o mesmo tempo logo antes, por dia
        trabalhado. Não depende do período escolhido acima e é atualizada uma vez por dia.
      </Text>
      {dados.pessoas.map((t) => (
        <CartaoDaTendencia key={t.nome} t={t} />
      ))}
    </View>
  );
}

const COR_DA_DIRECAO = { SUBINDO: cores.sucesso, ESTAVEL: cores.textoFraco, CAINDO: cores.aviso } as const;

function CartaoDaTendencia({ t }: { t: TendenciaDaPessoa }) {
  const l = leituraDaTendencia(t);
  // Âmbar e não vermelho para o ritmo menor: é uma descrição, não uma nota.
  const cor = t.direcao !== null && t.situacao === 'COM_BASE' ? COR_DA_DIRECAO[t.direcao] : cores.textoFraco;
  return (
    <Cartao>
      <View style={estilos.linhaTopo}>
        <View style={estilos.nomeBloco}>
          <Text style={estilos.nome}>{nomeDaPessoa(t.nome, 'atendente')}</Text>
          <Text style={estilos.fraco}>
            {t.diasDeCasa} {t.diasDeCasa === 1 ? 'dia' : 'dias'} de casa
          </Text>
        </View>
        <Text style={[estilos.selo, { color: cor, borderColor: cor }]}>
          {t.direcao !== null && t.situacao === 'COM_BASE' ? NOME_DA_DIRECAO[t.direcao] : 'Sem base'}
        </Text>
      </View>
      <Text style={[estilos.subtitulo, estilos.espaco]}>{l.titulo}</Text>
      {l.frases.map((f) => (
        <Text key={f} style={estilos.fraco}>
          {f}
        </Text>
      ))}
    </Cartao>
  );
}

function Vazio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Cartao>
      <Text style={estilos.subtitulo}>{titulo}</Text>
      <Text style={estilos.fraco}>{texto}</Text>
    </Cartao>
  );
}

function Atendentes({ lista }: { lista: AtendenteDoPeriodo[] }) {
  if (lista.length === 0) {
    return <Vazio titulo="Nenhuma venda neste período" texto="Os atendentes aparecem quando houver vendas." />;
  }
  const frases = leituraDosAtendentes(lista);
  return (
    <View style={estilos.bloco}>
      {frases.length > 0 ? (
        <Cartao tom="marca">
          <Text style={estilos.leituraTitulo}>Leitura</Text>
          {frases.map((f) => (
            <Text key={f} style={estilos.fraco}>
              {f}
            </Text>
          ))}
        </Cartao>
      ) : null}
      {lista.map((a) => (
        <Cartao key={a.nome}>
          <View style={estilos.linhaTopo}>
            <Text style={estilos.posicao}>{a.posFaturamento}º</Text>
            <View style={estilos.nomeBloco}>
              <Text style={estilos.nome}>{nomeDaPessoa(a.nome, 'atendente')}</Text>
              <Text style={estilos.fraco}>{resumoDoAtendente(a)}</Text>
            </View>
            <Text style={estilos.valor}>{formatarReais(a.faturamento)}</Text>
          </View>
          <Barra largura={a.barraFaturamento} />
          <View style={estilos.linhaTopo}>
            <Text style={estilos.fraco}>{mostrarPorcentagem(a.participacaoPct)} do faturamento</Text>
            <View style={estilos.selos}>
              {a.selos.map((s) => (
                <Text key={s} style={[estilos.selo, { color: COR_DO_SELO[s], borderColor: COR_DO_SELO[s] }]}>
                  {NOME_DO_SELO[s]}
                </Text>
              ))}
            </View>
          </View>
        </Cartao>
      ))}
    </View>
  );
}

function Caixa({ lista }: { lista: OperadorDoPeriodo[] }) {
  if (lista.length === 0) {
    return <Vazio titulo="Nenhuma venda neste período" texto="Os operadores de caixa aparecem quando houver vendas." />;
  }
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.fraco}>Quem registrou a venda no caixa.</Text>
      {lista.map((o) => (
        <Cartao key={o.nome}>
          <View style={estilos.linhaTopo}>
            <Text style={estilos.posicao}>{o.pos}º</Text>
            <View style={estilos.nomeBloco}>
              <Text style={estilos.nome}>{nomeDaPessoa(o.nome, 'operador')}</Text>
              <Text style={estilos.fraco}>
                {o.vendas} {o.vendas === 1 ? 'venda' : 'vendas'} · {mostrarPorcentagem(o.participacaoPct)}
              </Text>
            </View>
            <Text style={estilos.valor}>{formatarReais(o.faturamento)}</Text>
          </View>
          <Barra largura={o.barra} />
        </Cartao>
      ))}
    </View>
  );
}

function Consumo({ lista }: { lista: ConsumoDeFuncionario[] }) {
  if (lista.length === 0) {
    return (
      <Vazio
        titulo="Nenhum consumo de funcionário"
        texto="Não houve conta paga como consumo interno neste período."
      />
    );
  }
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.fraco}>O que cada funcionário consumiu, lançado como consumo interno.</Text>
      {lista.map((c) => (
        <Cartao key={c.nome}>
          <View style={estilos.linhaTopo}>
            <Text style={estilos.posicao}>{c.pos}º</Text>
            <View style={estilos.nomeBloco}>
              <Text style={estilos.nome}>{nomeDaPessoa(c.nome, 'funcionário')}</Text>
              <Text style={estilos.fraco}>
                {c.pagamentos} {c.pagamentos === 1 ? 'lançamento' : 'lançamentos'} · {mostrarPorcentagem(c.participacaoPct)}
              </Text>
            </View>
            <Text style={estilos.valor}>{formatarReais(c.valor)}</Text>
          </View>
          <Barra largura={c.barra} />
        </Cartao>
      ))}
    </View>
  );
}

function Barra({ largura }: { largura: number }) {
  return (
    <View style={estilos.trilho}>
      <View style={[estilos.preenchimento, { width: `${largura}%` }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  rolagem: { padding: 20, gap: 12 },
  bloco: { gap: 10 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '900' },
  subtitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
  leituraTitulo: { color: cores.acento, fontSize: 16, fontWeight: '800' },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  posicao: { color: cores.textoFraquissimo, fontSize: 14, fontWeight: '800', minWidth: 30 },
  nomeBloco: { flex: 1 },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '800' },
  valor: { color: cores.acento, fontSize: 16, fontWeight: '900' },
  trilho: { height: 6, borderRadius: 3, backgroundColor: cores.superficie2, marginVertical: 8, overflow: 'hidden' },
  preenchimento: { height: 6, borderRadius: 3, backgroundColor: cores.acento },
  espaco: { marginTop: 8 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end', flexShrink: 1 },
  selo: { fontSize: 11, fontWeight: '800', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
});
