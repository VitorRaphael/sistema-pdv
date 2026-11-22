/**
 * A aba Produtos (2026-11-01): o ranking do período escolhido, do mais vendido
 * ao menos vendido. Cada linha traz o nome, a quantidade, uma barra e a fatia
 * (%) que o item representa nas vendas do período.
 *
 * O período é um dia, um intervalo de dias ou o mês inteiro, e dá para navegar
 * pelos meses passados. A fatia se recalcula conforme o período — ela vem da
 * soma dos documentos dos dias (`dono/periodos.ts`), em centavos inteiros.
 *
 * A leitura de classes (estrela, rever…), as categorias e o ranking por lucro
 * foram para a aba Desempenho, que é onde o dono decide o que fazer com cada item.
 */

import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatarReais } from '../dono/metricas';
import { Selecao, diasAteHoje, diasDaSelecao, mesDeHoje, somarDias } from '../dono/periodos';
import { mostrarPorcentagem } from '../dono/produtos';
import { cores } from '../dono/tema';
import { EscolhaDePeriodo } from './EscolhaDePeriodo';
import { AvatarDeProduto, Barra, Carregando, CartaoBranco, ErroDeLeitura, LinhaDaLista, TituloDaTela, Vazio, textos } from './PecasDoDono';
import { CarregarDias, useDiasDoMes } from './useDiasDoMes';

const TAMANHO_DA_LISTA = 15;

export function ProdutosTela({ carregarDias, hoje }: { carregarDias: CarregarDias | null; hoje: Date }) {
  const [mes, setMes] = useState(() => mesDeHoje(hoje));
  const [selecao, setSelecao] = useState<Selecao>({ tipo: 'mes' });
  const [verTodos, setVerTodos] = useState(false);
  const doMes = useDiasDoMes(carregarDias, mes, hoje);

  const mudarMes = (novo: string) => {
    setMes(novo);
    setVerTodos(false);
    // Dia e intervalo pertencem ao mês antigo: volta para o último dia do novo.
    setSelecao((s) => {
      if (s.tipo === 'mes') return s;
      const dias = diasAteHoje(novo, hoje);
      const ultimo = dias[dias.length - 1] ?? `${novo}-01`;
      return s.tipo === 'dia' ? { tipo: 'dia', dia: ultimo } : { tipo: 'intervalo', de: `${novo}-01`, ate: ultimo };
    });
  };

  const comDados = useMemo(
    () => new Set(doMes.nome === 'pronto' ? Object.entries(doMes.docs).filter(([, v]) => v !== null).map(([k]) => k) : []),
    [doMes],
  );
  const somado = useMemo(() => {
    if (doMes.nome !== 'pronto') return null;
    return somarDias(diasDaSelecao(selecao, mes, hoje).map((d) => doMes.docs[d]));
  }, [doMes, selecao, mes, hoje]);

  const produtos = somado?.produtos ?? [];
  const lista = verTodos ? produtos : produtos.slice(0, TAMANHO_DA_LISTA);

  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <TituloDaTela titulo="Produtos" apoio="O que mais vende, do primeiro ao último" />
      <EscolhaDePeriodo
        modos={['dia', 'intervalo', 'mes']}
        mes={mes}
        aoMudarMes={mudarMes}
        selecao={selecao}
        aoSelecionar={(s) => {
          setSelecao(s);
          setVerTodos(false);
        }}
        hoje={hoje}
        diasComDados={comDados}
      />
      {doMes.nome === 'carregando' ? <Carregando /> : null}
      {doMes.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler os produtos" mensagem={doMes.mensagem} /> : null}
      {doMes.nome === 'pronto' && produtos.length === 0 ? (
        <Vazio titulo="Nenhum produto vendido" texto="Não há itens vendidos no período escolhido." />
      ) : null}
      {lista.length > 0 ? (
        <CartaoBranco semRecheio>
          {lista.map((p, i) => (
            <LinhaDaLista key={p.produto} ultima={i === lista.length - 1 && (verTodos || produtos.length <= TAMANHO_DA_LISTA)}>
              <View style={estilos.linha} accessible accessibilityLabel={`${i + 1}º ${p.produto}, ${p.quantidade} unidades, ${mostrarPorcentagem(p.participacaoPct)} das vendas`}>
                <Text style={estilos.posicao}>{i + 1}</Text>
                <AvatarDeProduto nome={p.produto} tamanho={40} />
                <View style={estilos.meio}>
                  <View style={estilos.topo}>
                    <Text style={[textos.nome, estilos.flex]} numberOfLines={1}>
                      {p.produto}
                    </Text>
                    <Text style={textos.valor}>{p.quantidade} un</Text>
                  </View>
                  <View style={estilos.barraLinha}>
                    <View style={estilos.flex}>
                      <Barra largura={p.barra} altura={6} />
                    </View>
                    <Text style={estilos.pct}>{mostrarPorcentagem(p.participacaoPct)}</Text>
                  </View>
                  <Text style={textos.fraquissimo}>{formatarReais(p.faturamento)}</Text>
                </View>
              </View>
            </LinhaDaLista>
          ))}
          {!verTodos && produtos.length > TAMANHO_DA_LISTA ? (
            <LinhaDaLista ultima aoTocar={() => setVerTodos(true)} rotulo="Ver todos os produtos">
              <Text style={estilos.verTodos}>{`Ver todos (${produtos.length})`}</Text>
            </LinhaDaLista>
          ) : null}
        </CartaoBranco>
      ) : null}
      {somado && produtos.length > 0 ? (
        <Text style={textos.fraco}>
          {`${somado.diasComVenda} ${somado.diasComVenda === 1 ? 'dia' : 'dias'} com venda · a % é a fatia de cada item no faturamento dos itens do período.`}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  rolagem: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32, gap: 16 },
  flex: { flex: 1 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  posicao: { width: 20, color: cores.textoFraco, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  meio: { flex: 1, gap: 4 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barraLinha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pct: { width: 52, textAlign: 'right', color: cores.texto, fontSize: 13, fontWeight: '700' },
  verTodos: { color: cores.texto, fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
