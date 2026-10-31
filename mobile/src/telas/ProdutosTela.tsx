/**
 * A aba Produtos: o que vende e o que dá lucro.
 *
 * Consultor e visualizador. O PDV entrega cada produto com a posição em cada
 * ranking, a barra, a margem e a classe (estrela, rever…); o app só escolhe o
 * critério, desenha a barra e escreve a leitura. Nada aqui soma, ordena ou
 * compara dinheiro — a ordem sai de um inteiro (`dono/produtos.ts`).
 *
 * Produto vendido sem custo cadastrado não entra no ranking de lucro e aparece
 * numa seção própria: lucro de quem ninguém mediu seria chute.
 */

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import {
  Criterio,
  DICA_DA_CLASSE,
  NOME_DA_CLASSE,
  barraDoCriterio,
  leituraDoCardapio,
  mostrarPorcentagem,
  ordenarPor,
  semCusto,
} from '../dono/produtos';
import {
  CategoriaDoRanking,
  ClasseDoProduto,
  EstadoDasMetricas,
  MetricasDoDia,
  Periodo,
  ProdutoDoRanking,
  formatarReais,
  metricasDoPeriodo,
} from '../dono/metricas';
import { Botao, Cartao, Pilula, Rotulo } from '../ui';
import { SeletorDePeriodo } from './SeletorDePeriodo';

type Aba = Criterio | 'categorias';

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'quantidade', rotulo: 'Mais vendidos' },
  { id: 'faturamento', rotulo: 'Faturamento' },
  { id: 'lucro', rotulo: 'Lucro' },
  { id: 'categorias', rotulo: 'Categorias' },
];

const TAMANHO_DA_LISTA = 10;

const COR_DA_CLASSE: Record<ClasseDoProduto, string> = {
  ESTRELA: cores.sucesso,
  PUXA_VENDA: cores.aviso,
  OPORTUNIDADE: cores.acento,
  REVER: cores.perigo,
  SEM_CUSTO: cores.textoFraco,
};

export function ProdutosTela({ metricas }: { metricas: EstadoDasMetricas }) {
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const [aba, setAba] = useState<Aba>('quantidade');
  const [verTodos, setVerTodos] = useState(false);

  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Text style={estilos.titulo}>Produtos</Text>
      <Text style={estilos.fraco}>O que vende e o que dá lucro?</Text>
      <SeletorDePeriodo
        periodo={periodo}
        aoEscolher={(p) => {
          setPeriodo(p);
          setVerTodos(false);
        }}
      />

      {metricas.nome === 'carregando' ? <Text style={estilos.fraco}>Carregando…</Text> : null}
      {metricas.nome === 'erro' ? (
        <Cartao tom="perigo">
          <Text style={estilos.erroTitulo}>Não deu para ler os produtos</Text>
          <Text style={estilos.fraco}>{metricas.mensagem}</Text>
        </Cartao>
      ) : null}
      {metricas.nome === 'pronto' ? (
        <Conteudo
          m={metricasDoPeriodo(metricas, periodo).metricas}
          aba={aba}
          aoEscolherAba={(a) => {
            setAba(a);
            setVerTodos(false);
          }}
          verTodos={verTodos}
          aoVerTodos={() => setVerTodos(true)}
        />
      ) : null}
    </ScrollView>
  );
}

function Conteudo({
  m,
  aba,
  aoEscolherAba,
  verTodos,
  aoVerTodos,
}: {
  m: MetricasDoDia | null;
  aba: Aba;
  aoEscolherAba: (a: Aba) => void;
  verTodos: boolean;
  aoVerTodos: () => void;
}) {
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
  if (m.produtos.length === 0) {
    return (
      <Cartao>
        <Text style={estilos.subtitulo}>Nenhum produto vendido</Text>
        <Text style={estilos.fraco}>Não há itens vendidos neste período.</Text>
      </Cartao>
    );
  }

  return (
    <View style={estilos.bloco}>
      <Leitura produtos={m.produtos} />

      <View style={estilos.pilulas}>
        {ABAS.map((a) => (
          <Pilula key={a.id} rotulo={a.rotulo} ativa={aba === a.id} aoTocar={() => aoEscolherAba(a.id)} />
        ))}
      </View>

      {aba === 'categorias' ? (
        <Categorias categorias={m.categorias} />
      ) : (
        <Ranking
          produtos={m.produtos}
          criterio={aba}
          verTodos={verTodos}
          aoVerTodos={aoVerTodos}
        />
      )}
    </View>
  );
}

/** A leitura do cardápio: quem é estrela, quem rever. */
function Leitura({ produtos }: { produtos: ProdutoDoRanking[] }) {
  const leitura = leituraDoCardapio(produtos);
  if (!leitura.classificado) {
    return (
      <Cartao>
        <Text style={estilos.subtitulo}>Poucos produtos para classificar</Text>
        <Text style={estilos.fraco}>
          A leitura do cardápio (estrelas e produtos a rever) aparece quando houver pelo menos 4
          produtos vendidos no período.
        </Text>
      </Cartao>
    );
  }
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.secaoTitulo}>Leitura do cardápio</Text>
      {leitura.grupos.map((g) => (
        <Cartao key={g.classe}>
          <Text style={[estilos.leituraTitulo, { color: COR_DA_CLASSE[g.classe] }]}>
            {g.quantos} {g.quantos === 1 ? 'produto' : 'produtos'} · {NOME_DA_CLASSE[g.classe]}
          </Text>
          <Text style={estilos.item}>
            {g.nomes.join(', ')}
            {g.restantes > 0 ? ` e mais ${g.restantes}` : ''}
          </Text>
          <Text style={estilos.fraco}>{DICA_DA_CLASSE[g.classe]}</Text>
        </Cartao>
      ))}
      {leitura.semCusto > 0 ? (
        <Text style={estilos.aviso}>
          {leitura.semCusto} {leitura.semCusto === 1 ? 'produto vendido está' : 'produtos vendidos estão'}{' '}
          sem custo cadastrado, e por isso fora da classificação e do ranking de lucro.
        </Text>
      ) : null}
    </View>
  );
}

function Ranking({
  produtos,
  criterio,
  verTodos,
  aoVerTodos,
}: {
  produtos: ProdutoDoRanking[];
  criterio: Criterio;
  verTodos: boolean;
  aoVerTodos: () => void;
}) {
  const ordenados = ordenarPor(produtos, criterio);
  const visiveis = verTodos ? ordenados : ordenados.slice(0, TAMANHO_DA_LISTA);
  const sem = criterio === 'lucro' ? semCusto(produtos) : [];
  return (
    <View style={estilos.bloco}>
      {visiveis.map((p, i) => (
        <CartaoDoProduto key={`${p.produto}-${i}`} p={p} criterio={criterio} posicao={i + 1} />
      ))}
      {!verTodos && ordenados.length > TAMANHO_DA_LISTA ? (
        <Botao
          rotulo={`Ver todos (${ordenados.length})`}
          variante="secundario"
          aoTocar={aoVerTodos}
        />
      ) : null}
      {sem.length > 0 ? (
        <>
          <Rotulo style={estilos.secao}>Sem custo cadastrado</Rotulo>
          <Cartao>
            <Text style={estilos.fraco}>
              Estes produtos venderam, mas sem custo o lucro não pode ser medido:
            </Text>
            {sem.map((p, i) => (
              <Text key={`${p.produto}-${i}`} style={estilos.item}>
                • {p.produto} — {p.quantidade}× · {formatarReais(p.faturamento)}
              </Text>
            ))}
          </Cartao>
        </>
      ) : null}
    </View>
  );
}

function valorDoCriterio(p: ProdutoDoRanking, criterio: Criterio): string {
  if (criterio === 'quantidade') return `${p.quantidade}×`;
  if (criterio === 'faturamento') return formatarReais(p.faturamento);
  return formatarReais(p.lucro);
}

function CartaoDoProduto({
  p,
  criterio,
  posicao,
}: {
  p: ProdutoDoRanking;
  criterio: Criterio;
  posicao: number;
}) {
  return (
    <Cartao>
      <View style={estilos.linhaTopo}>
        <Text style={estilos.posicao}>{posicao}º</Text>
        <View style={estilos.nomeBloco}>
          <Text style={estilos.nome}>{p.produto}</Text>
          <Text style={estilos.fraco}>{p.categoria ?? 'sem categoria'}</Text>
        </View>
        <Text style={estilos.valor}>{valorDoCriterio(p, criterio)}</Text>
      </View>
      <View style={estilos.trilho}>
        <View style={[estilos.preenchimento, { width: `${barraDoCriterio(p, criterio)}%` }]} />
      </View>
      <View style={estilos.linhaTopo}>
        <Text style={estilos.fraco}>
          {p.quantidade}× · {formatarReais(p.faturamento)} · margem {mostrarPorcentagem(p.margemPct)}
        </Text>
        {p.classe !== null ? (
          <Text style={[estilos.selo, { color: COR_DA_CLASSE[p.classe], borderColor: COR_DA_CLASSE[p.classe] }]}>
            {NOME_DA_CLASSE[p.classe]}
          </Text>
        ) : null}
      </View>
    </Cartao>
  );
}

function Categorias({ categorias }: { categorias: CategoriaDoRanking[] }) {
  return (
    <View style={estilos.bloco}>
      {categorias.map((c) => (
        <Cartao key={c.categoria}>
          <View style={estilos.linhaTopo}>
            <View style={estilos.nomeBloco}>
              <Text style={estilos.nome}>{c.categoria}</Text>
              <Text style={estilos.fraco}>
                {c.produtos} {c.produtos === 1 ? 'produto' : 'produtos'} · {c.quantidade}× vendidos
              </Text>
            </View>
            <Text style={estilos.valor}>{formatarReais(c.faturamento)}</Text>
          </View>
          <View style={estilos.trilho}>
            <View style={[estilos.preenchimento, { width: `${c.barra}%` }]} />
          </View>
          <Text style={estilos.fraco}>
            {mostrarPorcentagem(c.participacaoPct)} do faturamento · margem {mostrarPorcentagem(c.margemPct)}
          </Text>
        </Cartao>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  rolagem: { padding: 20, gap: 12 },
  bloco: { gap: 10 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '900' },
  subtitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  secaoTitulo: { color: cores.texto, fontSize: 18, fontWeight: '800' },
  secao: { marginTop: 8 },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  aviso: { color: cores.aviso, fontSize: 13, lineHeight: 19 },
  item: { color: cores.texto, fontSize: 14, lineHeight: 21 },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
  leituraTitulo: { fontSize: 16, fontWeight: '800' },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  posicao: { color: cores.textoFraquissimo, fontSize: 14, fontWeight: '800', minWidth: 30 },
  nomeBloco: { flex: 1 },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '800' },
  valor: { color: cores.acento, fontSize: 16, fontWeight: '900' },
  trilho: { height: 6, borderRadius: 3, backgroundColor: cores.superficie2, marginVertical: 8, overflow: 'hidden' },
  preenchimento: { height: 6, borderRadius: 3, backgroundColor: cores.acento },
  selo: {
    fontSize: 11,
    fontWeight: '800',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
});
