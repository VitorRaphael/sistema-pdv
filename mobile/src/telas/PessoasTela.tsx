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

import { cores } from '../dono/tema';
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
  horaDoInstante,
  metricasDoPeriodo,
} from '../dono/metricas';
import { mostrarPorcentagem } from '../dono/produtos';
import { ConsumoEmAberto, FuncionarioEmAberto } from '../dono/consumo';
import { Botao, Cartao, Pilula } from '../ui';
import { CanalDaQuitacao, QuitarTela } from './QuitarTela';
import { SeletorDePeriodo } from './SeletorDePeriodo';

type Visao = 'atendentes' | 'tendencia' | 'caixa' | 'consumo';

const VISOES: { id: Visao; rotulo: string }[] = [
  { id: 'atendentes', rotulo: 'Atendentes' },
  { id: 'tendencia', rotulo: 'Tendência' },
  { id: 'caixa', rotulo: 'Caixa' },
  { id: 'consumo', rotulo: 'Consumo' },
];

const COR_DO_SELO: Record<SeloDoAtendente, string> = {
  DESTAQUE_VENDAS: cores.destaque,
  MELHOR_TICKET: cores.sucesso,
  // Âmbar de "olha isso", não vermelho de erro: é um pedido de conferência.
  CANCELAMENTOS: cores.aviso,
};

type PropsDaTela = {
  metricas: EstadoDasMetricas;
  uid: string;
  email: string;
  /** `null` enquanto a conta não está ligada a uma loja: o botão de quitar some. */
  canal: CanalDaQuitacao | null;
  /** Recarrega os números (depois de uma quitação aplicada). */
  aoAtualizar: () => void;
  /** A visão em que a tela abre: o atalho "Consumo em aberto" da aba Mais abre direto no consumo. */
  visaoInicial?: 'consumo';
};

export function PessoasTela({ metricas, uid, email, canal, aoAtualizar, visaoInicial }: PropsDaTela) {
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const [visao, setVisao] = useState<Visao>(visaoInicial ?? 'atendentes');
  const [quitando, setQuitando] = useState<FuncionarioEmAberto | null>(null);

  // A tela de quitar toma o lugar da lista: é um fluxo de um passo de cada vez, e sair dele
  // pelo "Fechar" volta para o mesmo lugar.
  if (quitando !== null && canal !== null) {
    return (
      <QuitarTela
        funcionario={quitando}
        uid={uid}
        email={email}
        canal={canal}
        aoFechar={(mudou) => {
          setQuitando(null);
          if (mudou) aoAtualizar();
        }}
      />
    );
  }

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
          emAberto={metricas.consumo}
          pedidosPendentes={metricas.pedidosPendentes}
          podeQuitar={canal !== null}
          aoQuitar={setQuitando}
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
  emAberto,
  pedidosPendentes,
  podeQuitar,
  aoQuitar,
  visao,
  aoEscolherVisao,
}: {
  m: MetricasDoDia | null;
  tendencias: TendenciasDoPeriodo | null;
  emAberto: ConsumoEmAberto | null;
  pedidosPendentes: number[];
  podeQuitar: boolean;
  aoQuitar: (f: FuncionarioEmAberto) => void;
  visao: Visao;
  aoEscolherVisao: (v: Visao) => void;
}) {
  // Os botões das visões são SEMPRE desenhados. Antes, um período sem resumo devolvia só o
  // aviso "Sem dados" e escondia os botões — e com eles o caminho para a Tendência e para o
  // Consumo, que NÃO dependem do período escolhido.
  return (
    <View style={estilos.bloco}>
      <Abas visao={visao} aoEscolherVisao={aoEscolherVisao} />

      {visao === 'tendencia' ? <Tendencias dados={tendencias} /> : null}

      {visao === 'consumo' ? (
        <>
          <EmAberto
            dados={emAberto}
            pedidosPendentes={pedidosPendentes}
            podeQuitar={podeQuitar}
            aoQuitar={aoQuitar}
          />
          <Text style={estilos.secaoTitulo}>Lançado no período</Text>
          {m === null ? (
            <Text style={estilos.fraco}>Sem dados neste período.</Text>
          ) : (
            <Consumo lista={m.pessoas.consumo} />
          )}
        </>
      ) : null}

      {visao === 'atendentes' || visao === 'caixa' ? (
        m === null ? (
          <SemDadosNoPeriodo />
        ) : visao === 'atendentes' ? (
          <Atendentes lista={m.pessoas.atendentes} />
        ) : (
          <Caixa lista={m.pessoas.operadores} />
        )
      ) : null}
    </View>
  );
}

function SemDadosNoPeriodo() {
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

function EmAberto({
  dados,
  pedidosPendentes,
  podeQuitar,
  aoQuitar,
}: {
  dados: ConsumoEmAberto | null;
  pedidosPendentes: number[];
  podeQuitar: boolean;
  aoQuitar: (f: FuncionarioEmAberto) => void;
}) {
  if (dados === null) {
    return (
      <Vazio
        titulo="Consumo em aberto"
        texto="Ainda não há dados do consumo em aberto. O PDV publica quando estiver conectado."
      />
    );
  }
  const hora = horaDoInstante(dados.geradoEm);
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.secaoTitulo}>Em aberto agora</Text>
      <Text style={estilos.fraco}>
        O que cada funcionário ainda deve do consumo interno
        {hora ? ` · atualizado às ${hora}` : ''}.
      </Text>
      {dados.funcionarios.length === 0 ? (
        <Cartao>
          <Text style={estilos.subtitulo}>Ninguém deve nada</Text>
          <Text style={estilos.fraco}>Todo o consumo lançado já foi quitado.</Text>
        </Cartao>
      ) : (
        <>
          <Cartao tom="marca">
            <Text style={estilos.fraco}>Total em aberto</Text>
            <Text style={estilos.valorGrande}>{formatarReais(dados.totalEmAberto)}</Text>
          </Cartao>
          {dados.funcionarios.map((f) => {
            const aguardando = pedidosPendentes.includes(f.funcionarioId);
            return (
              <Cartao key={f.funcionarioId}>
                <View style={estilos.linhaTopo}>
                  <View style={estilos.nomeBloco}>
                    <Text style={estilos.nome}>{f.nome}</Text>
                    <Text style={estilos.fraco}>
                      {f.retiradas.length + f.retiradasOmitidas}{' '}
                      {f.retiradas.length + f.retiradasOmitidas === 1 ? 'retirada' : 'retiradas'}
                      {f.ativo ? '' : ' · funcionário desativado'}
                    </Text>
                  </View>
                  <Text style={estilos.valor}>{formatarReais(f.saldo)}</Text>
                </View>
                {aguardando ? (
                  <Text style={estilos.aviso}>
                    Há um pedido de quitação esperando o PDV. Aguarde antes de pedir outro.
                  </Text>
                ) : null}
                {podeQuitar ? (
                  <Botao
                    rotulo={aguardando ? 'Aguardando o PDV' : 'Quitar'}
                    variante="secundario"
                    desligado={aguardando}
                    aoTocar={() => aoQuitar(f)}
                  />
                ) : null}
              </Cartao>
            );
          })}
        </>
      )}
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
  rolagem: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32, gap: 14 },
  bloco: { gap: 12 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  subtitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  secaoTitulo: { color: cores.texto, fontSize: 18, fontWeight: '800', marginTop: 6 },
  aviso: { color: cores.aviso, fontSize: 13, lineHeight: 19 },
  valorGrande: { color: cores.texto, fontSize: 30, fontWeight: '900' },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
  leituraTitulo: { color: cores.destaque, fontSize: 16, fontWeight: '800' },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  posicao: { color: cores.textoFraquissimo, fontSize: 14, fontWeight: '800', minWidth: 30 },
  nomeBloco: { flex: 1 },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '800' },
  valor: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  trilho: { height: 6, borderRadius: 3, backgroundColor: cores.trilho, marginVertical: 8, overflow: 'hidden' },
  preenchimento: { height: 6, borderRadius: 3, backgroundColor: cores.acento },
  espaco: { marginTop: 8 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end', flexShrink: 1 },
  selo: { fontSize: 11, fontWeight: '800', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
});
