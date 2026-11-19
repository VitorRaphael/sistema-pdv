import { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { cores } from '../../cores';
import { Cardapio, ProdutoDoCardapio } from '../../contrato';
import {
  ItemDoCarrinho,
  LIMITE_OBSERVACAO_CHARS,
  contarItens,
} from '../../totem/carrinho';

type Props = {
  loja: string;
  cardapio: Cardapio;
  fotos: Record<string, string>;
  carrinho: ItemDoCarrinho[];
  erro: string | null;
  carregandoPrevia: boolean;
  aoAdicionar: (produtoId: number) => void;
  aoAlterarQuantidade: (indice: number, delta: number) => void;
  aoMudarObservacao: (indice: number, texto: string) => void;
  aoLimpar: () => void;
  aoRevisar: () => void;
  aoInteragir: () => void;
  aoPedirSaida: () => void;
};

function formatarPrecoTexto(preco: string): string {
  return `R$ ${preco.replace('.', ',')}`;
}

export function TotemCardapio({
  loja,
  cardapio,
  fotos,
  carrinho,
  erro,
  carregandoPrevia,
  aoAdicionar,
  aoAlterarQuantidade,
  aoMudarObservacao,
  aoLimpar,
  aoRevisar,
  aoInteragir,
  aoPedirSaida,
}: Props) {
  const [categoriaId, setCategoriaId] = useState<number | null>(
    cardapio.categorias[0]?.id ?? null,
  );

  const produtosPorId = useMemo(() => {
    const mapa = new Map<number, ProdutoDoCardapio>();
    for (const p of cardapio.produtos) {
      mapa.set(p.id, p);
    }
    return mapa;
  }, [cardapio.produtos]);

  const produtosVisiveis = useMemo(() => {
    if (categoriaId === null) return cardapio.produtos;
    return cardapio.produtos.filter((p) => p.categoria_id === categoriaId);
  }, [cardapio.produtos, categoriaId]);

  const totalUnidades = contarItens(carrinho);

  return (
    <View style={estilos.tela} onTouchStart={aoInteragir}>
      <View style={estilos.cabecalho}>
        <Pressable
          accessibilityLabel="Área administrativa"
          delayLongPress={5000}
          onLongPress={aoPedirSaida}
          style={estilos.areaSecreta}
        >
          <Text style={estilos.loja}>{loja}</Text>
        </Pressable>
        <Text style={estilos.instrucao}>Escolha seus itens e revise o pedido</Text>
      </View>

      <View style={estilos.corpo}>
        <View style={estilos.colunaCardapio}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={estilos.categorias}
          >
            {cardapio.categorias.map((cat) => {
              const ativa = cat.id === categoriaId;
              return (
                <Pressable
                  key={cat.id}
                  accessibilityRole="button"
                  onPress={() => {
                    aoInteragir();
                    setCategoriaId(cat.id);
                  }}
                  style={[estilos.pilula, ativa && estilos.pilulaAtiva]}
                >
                  <Text style={[estilos.pilulaTexto, ativa && estilos.pilulaTextoAtiva]}>
                    {cat.nome}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <FlatList
            data={produtosVisiveis}
            keyExtractor={(item) => String(item.id)}
            numColumns={2}
            columnWrapperStyle={estilos.linhaGrade}
            contentContainerStyle={estilos.grade}
            renderItem={({ item }) => {
              const foto = fotos[String(item.id)];
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Adicionar ${item.nome}`}
                  onPress={() => {
                    aoInteragir();
                    aoAdicionar(item.id);
                  }}
                  style={estilos.cartaoProduto}
                >
                  {foto ? (
                    <Image
                      source={{ uri: `data:image/jpeg;base64,${foto}` }}
                      style={estilos.foto}
                    />
                  ) : (
                    <View style={estilos.fotoVazia}>
                      <Text style={estilos.inicial}>{item.nome.slice(0, 1).toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={estilos.infoProduto}>
                    <Text style={estilos.nomeProduto} numberOfLines={2}>
                      {item.nome}
                    </Text>
                    <Text style={estilos.precoProduto}>{formatarPrecoTexto(item.preco)}</Text>
                  </View>
                </Pressable>
              );
            }}
          />
        </View>

        <View style={estilos.colunaCarrinho}>
          <View style={estilos.topoCarrinho}>
            <Text style={estilos.tituloCarrinho}>
              Seu pedido ({totalUnidades} {totalUnidades === 1 ? 'item' : 'itens'})
            </Text>
            {carrinho.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  aoInteragir();
                  aoLimpar();
                }}
                style={estilos.botaoLimpar}
              >
                <Text style={estilos.textoLimpar}>Limpar</Text>
              </Pressable>
            ) : null}
          </View>

          {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

          <ScrollView style={estilos.listaCarrinho} contentContainerStyle={estilos.listaConteudo}>
            {carrinho.length === 0 ? (
              <Text style={estilos.vazio}>Toque em um item do cardápio para começar.</Text>
            ) : (
              carrinho.map((linha, indice) => {
                const prod = produtosPorId.get(linha.produto_id);
                return (
                  <View key={`${linha.produto_id}-${indice}`} style={estilos.itemCarrinho}>
                    <View style={estilos.linhaItemTopo}>
                      <View style={estilos.itemTexto}>
                        <Text style={estilos.itemNome}>{prod?.nome ?? `#${linha.produto_id}`}</Text>
                        {prod ? (
                          <Text style={estilos.itemPreco}>
                            {`${linha.quantidade} × ${formatarPrecoTexto(prod.preco)}`}
                          </Text>
                        ) : null}
                      </View>
                      <View style={estilos.controlesQtd}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Diminuir ${prod?.nome ?? 'item'}`}
                          onPress={() => {
                            aoInteragir();
                            aoAlterarQuantidade(indice, -1);
                          }}
                          style={estilos.botaoQtd}
                        >
                          <Text style={estilos.textoQtd}>−</Text>
                        </Pressable>
                        <Text style={estilos.numeroQtd}>{linha.quantidade}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Aumentar ${prod?.nome ?? 'item'}`}
                          onPress={() => {
                            aoInteragir();
                            aoAlterarQuantidade(indice, 1);
                          }}
                          style={estilos.botaoQtd}
                        >
                          <Text style={estilos.textoQtd}>+</Text>
                        </Pressable>
                      </View>
                    </View>
                    <TextInput
                      placeholder="Observação (ex.: sem cebola)"
                      placeholderTextColor={cores.textoFraco}
                      value={linha.observacao}
                      maxLength={LIMITE_OBSERVACAO_CHARS}
                      onChangeText={(texto) => {
                        aoInteragir();
                        aoMudarObservacao(indice, texto);
                      }}
                      style={estilos.campoObs}
                    />
                  </View>
                );
              })
            )}
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Revisar pedido"
            disabled={carrinho.length === 0 || carregandoPrevia}
            onPress={() => {
              aoInteragir();
              aoRevisar();
            }}
            style={[
              estilos.botaoRevisar,
              (carrinho.length === 0 || carregandoPrevia) && estilos.botaoDesligado,
            ]}
          >
            <Text style={estilos.textoRevisar}>
              {carregandoPrevia ? 'Calculando...' : 'Revisar pedido'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, padding: 16, gap: 12 },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  areaSecreta: { minHeight: 56, justifyContent: 'center', paddingRight: 16 },
  loja: { color: cores.acento, fontSize: 24, fontWeight: '900' },
  instrucao: { color: cores.textoFraco, fontSize: 18 },
  corpo: { flex: 1, flexDirection: 'row', gap: 16 },
  colunaCardapio: { flex: 2, gap: 12 },
  categorias: { gap: 10, paddingVertical: 4 },
  pilula: {
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: cores.superficie,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: cores.borda,
  },
  pilulaAtiva: { backgroundColor: cores.acento, borderColor: cores.acento },
  pilulaTexto: { color: cores.texto, fontSize: 18, fontWeight: '700' },
  pilulaTextoAtiva: { color: '#111111' },
  grade: { gap: 12, paddingBottom: 16 },
  linhaGrade: { gap: 12 },
  cartaoProduto: {
    flex: 1,
    minHeight: 112,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  foto: { width: 84, height: 84, borderRadius: 12 },
  fotoVazia: {
    width: 84,
    height: 84,
    borderRadius: 12,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inicial: { color: cores.acento, fontSize: 32, fontWeight: '900' },
  infoProduto: { flex: 1, gap: 6 },
  nomeProduto: { color: cores.texto, fontSize: 19, fontWeight: '800' },
  precoProduto: { color: cores.acento, fontSize: 18, fontWeight: '800' },
  colunaCarrinho: {
    flex: 1,
    backgroundColor: cores.superficie,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  topoCarrinho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tituloCarrinho: { color: cores.texto, fontSize: 20, fontWeight: '900' },
  botaoLimpar: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  textoLimpar: { color: cores.textoFraco, fontSize: 16, fontWeight: '700' },
  erro: { color: cores.perigo, fontSize: 16, fontWeight: '700' },
  listaCarrinho: { flex: 1 },
  listaConteudo: { gap: 12 },
  vazio: { color: cores.textoFraco, fontSize: 17, textAlign: 'center', marginTop: 24 },
  itemCarrinho: {
    backgroundColor: cores.fundo,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  linhaItemTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemTexto: { flex: 1, gap: 4 },
  itemNome: { color: cores.texto, fontSize: 17, fontWeight: '800' },
  itemPreco: { color: cores.textoFraco, fontSize: 15 },
  controlesQtd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  botaoQtd: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: cores.borda,
  },
  textoQtd: { color: cores.texto, fontSize: 26, fontWeight: '900' },
  numeroQtd: { color: cores.texto, fontSize: 20, fontWeight: '800', minWidth: 28, textAlign: 'center' },
  campoObs: {
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: cores.superficie,
    color: cores.texto,
    fontSize: 15,
  },
  botaoRevisar: {
    minHeight: 64,
    borderRadius: 14,
    backgroundColor: cores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoDesligado: { opacity: 0.4 },
  textoRevisar: { color: '#111111', fontSize: 22, fontWeight: '900' },
});
