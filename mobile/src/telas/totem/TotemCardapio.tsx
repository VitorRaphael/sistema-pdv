import { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Cardapio, ProdutoDoCardapio } from '../../contrato';
import {
  ItemDoCarrinho,
  LIMITE_OBSERVACAO_CHARS,
  contarItens,
} from '../../totem/carrinho';
import { formatarReais } from '../../totem/formato';
import { TipoConsumoTotem, temaTotem } from '../../totem/tema';

type Props = {
  loja: string;
  nomeCliente: string;
  tipoConsumo: TipoConsumoTotem;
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

export function TotemCardapio({
  loja,
  nomeCliente,
  tipoConsumo,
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
  const [subcategoriaId, setSubcategoriaId] = useState<number | null>(null);
  const [sacolaAberta, setSacolaAberta] = useState(false);

  const produtosPorId = useMemo(() => {
    const mapa = new Map<number, ProdutoDoCardapio>();
    for (const p of cardapio.produtos) {
      mapa.set(p.id, p);
    }
    return mapa;
  }, [cardapio.produtos]);

  const categoriaAtiva = useMemo(
    () => cardapio.categorias.find((c) => c.id === categoriaId) ?? null,
    [cardapio.categorias, categoriaId],
  );

  const subcategorias = categoriaAtiva?.subcategorias ?? [];

  const produtosVisiveis = useMemo(() => {
    let lista = cardapio.produtos;
    if (categoriaId !== null) {
      lista = lista.filter((p) => p.categoria_id === categoriaId);
    }
    if (subcategoriaId !== null) {
      lista = lista.filter((p) => p.subcategoria_id === subcategoriaId);
    }
    return lista;
  }, [cardapio.produtos, categoriaId, subcategoriaId]);

  const quantidadePorProduto = useMemo(() => {
    const mapa = new Map<number, number>();
    for (const item of carrinho) {
      mapa.set(item.produto_id, (mapa.get(item.produto_id) ?? 0) + item.quantidade);
    }
    return mapa;
  }, [carrinho]);

  const totalUnidades = contarItens(carrinho);
  const rotuloConsumo = tipoConsumo === 'LOCAL' ? 'No local' : 'Para levar';

  return (
    <View style={estilos.tela} onTouchStart={aoInteragir}>
      {/* Menu lateral esquerdo: marca + categorias (classes) */}
      <View style={estilos.menuLateral}>
        <Pressable
          accessibilityLabel="Área administrativa"
          delayLongPress={5000}
          onLongPress={aoPedirSaida}
          style={estilos.cabecalhoMarca}
        >
          <Text style={estilos.marca} numberOfLines={2}>
            {loja}
          </Text>
          <View style={estilos.chipCliente}>
            <Text style={estilos.textoChipCliente} numberOfLines={1}>
              {nomeCliente} · {rotuloConsumo}
            </Text>
          </View>
        </Pressable>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={estilos.listaCategorias}
        >
          {cardapio.categorias.map((cat) => {
            const ativa = cat.id === categoriaId;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                accessibilityLabel={`Categoria ${cat.nome}`}
                onPress={() => {
                  aoInteragir();
                  setCategoriaId(cat.id);
                  setSubcategoriaId(null);
                }}
                style={[estilos.itemCategoria, ativa && estilos.itemCategoriaAtiva]}
              >
                <Text
                  style={[estilos.textoCategoria, ativa && estilos.textoCategoriaAtiva]}
                  numberOfLines={2}
                >
                  {cat.nome}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Área principal: subcategorias no topo + grade de itens estilo fast-food */}
      <View style={estilos.areaPrincipal}>
        <View style={estilos.topoPrincipal}>
          <Text style={estilos.tituloCategoria}>{categoriaAtiva?.nome ?? 'Cardápio'}</Text>

          {subcategorias.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={estilos.barraSubcategorias}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Todas as subcategorias"
                onPress={() => {
                  aoInteragir();
                  setSubcategoriaId(null);
                }}
                style={[
                  estilos.pilulaSub,
                  subcategoriaId === null && estilos.pilulaSubAtiva,
                ]}
              >
                <Text
                  style={[
                    estilos.textoPilulaSub,
                    subcategoriaId === null && estilos.textoPilulaSubAtiva,
                  ]}
                >
                  Todos
                </Text>
              </Pressable>

              {subcategorias.map((sub) => {
                const ativa = sub.id === subcategoriaId;
                return (
                  <Pressable
                    key={sub.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Subcategoria ${sub.nome}`}
                    onPress={() => {
                      aoInteragir();
                      setSubcategoriaId(sub.id);
                    }}
                    style={[estilos.pilulaSub, ativa && estilos.pilulaSubAtiva]}
                  >
                    <Text
                      style={[estilos.textoPilulaSub, ativa && estilos.textoPilulaSubAtiva]}
                    >
                      {sub.nome}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {erro ? (
            <View style={estilos.bannerErro}>
              <Text style={estilos.textoErro}>{erro}</Text>
            </View>
          ) : null}
        </View>

        <FlatList
          data={produtosVisiveis}
          keyExtractor={(item) => String(item.id)}
          numColumns={3}
          columnWrapperStyle={estilos.linhaGrade}
          contentContainerStyle={estilos.grade}
          ListEmptyComponent={
            <View style={estilos.vazioGrade}>
              <Text style={estilos.textoVazioGrade}>Nenhum item nesta seção.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const foto = fotos[String(item.id)];
            const qtdNoCarrinho = quantidadePorProduto.get(item.id) ?? 0;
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
                <View style={estilos.caixaFoto}>
                  {foto ? (
                    <Image
                      source={{ uri: `data:image/jpeg;base64,${foto}` }}
                      style={estilos.foto}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={estilos.fotoVazia}>
                      <Text style={estilos.inicial}>{item.nome.slice(0, 1).toUpperCase()}</Text>
                    </View>
                  )}
                  {qtdNoCarrinho > 0 ? (
                    <View style={estilos.badgeProduto}>
                      <Text style={estilos.textoBadgeProduto}>{qtdNoCarrinho}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={estilos.infoProduto}>
                  <Text style={estilos.nomeProduto} numberOfLines={2}>
                    {item.nome}
                  </Text>
                  <View style={estilos.rodapeCard}>
                    <Text style={estilos.precoProduto}>{formatarReais(item.preco)}</Text>
                    <View style={estilos.botaoMais}>
                      <Text style={estilos.textoBotaoMais}>+</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          }}
        />

        {totalUnidades > 0 ? (
          <View style={estilos.rodapeFinalizar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Finalizar pedido (${totalUnidades} ${totalUnidades === 1 ? 'item' : 'itens'})`}
              disabled={carregandoPrevia}
              onPress={() => {
                aoInteragir();
                aoRevisar();
              }}
              style={[estilos.botaoFinalizar, carregandoPrevia && estilos.botaoDesligado]}
            >
              <Text style={estilos.textoFinalizar}>
                {carregandoPrevia
                  ? 'Calculando...'
                  : `Finalizar pedido (${totalUnidades} ${totalUnidades === 1 ? 'item' : 'itens'})`}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Botão flutuante da Sacola/Carrinho no canto inferior direito */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir sacola (${totalUnidades} ${totalUnidades === 1 ? 'item' : 'itens'})`}
        onPress={() => {
          aoInteragir();
          setSacolaAberta(true);
        }}
        style={[
          estilos.botaoCarrinhoFlutuante,
          totalUnidades > 0 && estilos.botaoCarrinhoElevado,
        ]}
      >
        <Text style={estilos.iconeCarrinho}>🛒</Text>
        <Text style={estilos.textoCarrinhoFlutuante}>Sacola</Text>
        <View style={estilos.badgeCarrinho}>
          <Text style={estilos.numeroBadgeCarrinho}>{totalUnidades}</Text>
        </View>
      </Pressable>

      {/* Modal da Sacola de itens */}
      <Modal
        visible={sacolaAberta}
        animationType="slide"
        transparent
        onRequestClose={() => setSacolaAberta(false)}
      >
        <View style={estilos.fundoModal}>
          <View style={estilos.painelSacola}>
            <View style={estilos.topoSacola}>
              <View>
                <Text style={estilos.tituloSacola}>
                  Sua sacola ({totalUnidades} {totalUnidades === 1 ? 'item' : 'itens'})
                </Text>
                <Text style={estilos.subtituloSacola}>
                  {nomeCliente} · {rotuloConsumo}
                </Text>
              </View>
              <View style={estilos.acoesTopoSacola}>
                {carrinho.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Limpar sacola"
                    onPress={() => {
                      aoInteragir();
                      aoLimpar();
                    }}
                    style={estilos.botaoLimpar}
                  >
                    <Text style={estilos.textoLimpar}>Limpar</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar sacola"
                  onPress={() => {
                    aoInteragir();
                    setSacolaAberta(false);
                  }}
                  style={estilos.botaoFecharSacola}
                >
                  <Text style={estilos.textoFecharSacola}>✕</Text>
                </Pressable>
              </View>
            </View>

            {erro ? (
              <View style={estilos.bannerErro}>
                <Text style={estilos.textoErro}>{erro}</Text>
              </View>
            ) : null}

            <ScrollView style={estilos.listaSacola} contentContainerStyle={estilos.conteudoSacola}>
              {carrinho.length === 0 ? (
                <View style={estilos.sacolaVazia}>
                  <Text style={estilos.iconeSacolaVazia}>🛒</Text>
                  <Text style={estilos.textoSacolaVazia}>
                    Sua sacola está vazia. Toque em um item do cardápio para adicionar.
                  </Text>
                </View>
              ) : (
                carrinho.map((linha, indice) => {
                  const prod = produtosPorId.get(linha.produto_id);
                  return (
                    <View key={`${linha.produto_id}-${indice}`} style={estilos.itemSacola}>
                      <View style={estilos.linhaItemTopo}>
                        <View style={estilos.itemTexto}>
                          <Text style={estilos.itemNome}>{prod?.nome ?? `#${linha.produto_id}`}</Text>
                          {prod ? (
                            <Text style={estilos.itemPreco}>
                              {`${linha.quantidade} × ${formatarReais(prod.preco)}`}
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
                        placeholderTextColor={temaTotem.textoFraco}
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

            <View style={estilos.rodapeSacola}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Continuar comprando"
                onPress={() => {
                  aoInteragir();
                  setSacolaAberta(false);
                }}
                style={estilos.botaoSecundario}
              >
                <Text style={estilos.textoSecundario}>Continuar comprando</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Conferir meu pedido"
                disabled={carrinho.length === 0 || carregandoPrevia}
                onPress={() => {
                  aoInteragir();
                  setSacolaAberta(false);
                  aoRevisar();
                }}
                style={[
                  estilos.botaoRevisar,
                  (carrinho.length === 0 || carregandoPrevia) && estilos.botaoDesligado,
                ]}
              >
                <Text style={estilos.textoRevisar}>
                  {carregandoPrevia ? 'Calculando...' : 'Conferir meu pedido →'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: temaTotem.fundo,
  },
  menuLateral: {
    width: 230,
    backgroundColor: temaTotem.superficie,
    borderRightWidth: 1,
    borderRightColor: temaTotem.borda,
    paddingTop: 20,
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 16,
  },
  cabecalhoMarca: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: temaTotem.laranjaSuave,
    borderWidth: 1,
    borderColor: temaTotem.laranja,
    gap: 6,
  },
  marca: {
    color: temaTotem.roxoEscuro,
    fontSize: 20,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  chipCliente: {
    backgroundColor: temaTotem.superficie,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  textoChipCliente: {
    color: temaTotem.textoSecundario,
    fontSize: 13,
    fontWeight: '700',
  },
  listaCategorias: {
    gap: 10,
    paddingBottom: 24,
  },
  itemCategoria: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: temaTotem.fundo,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  itemCategoriaAtiva: {
    backgroundColor: temaTotem.roxo,
    borderColor: temaTotem.roxoEscuro,
  },
  textoCategoria: {
    color: temaTotem.texto,
    fontSize: 18,
    fontWeight: '800',
  },
  textoCategoriaAtiva: {
    color: '#FFFFFF',
  },
  areaPrincipal: {
    flex: 1,
    paddingTop: 20,
    paddingHorizontal: 24,
  },
  topoPrincipal: {
    gap: 12,
    marginBottom: 16,
  },
  tituloCategoria: {
    color: temaTotem.texto,
    fontSize: 30,
    fontWeight: '900',
  },
  barraSubcategorias: {
    gap: 10,
    paddingVertical: 2,
  },
  pilulaSub: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: temaTotem.superficie,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pilulaSubAtiva: {
    backgroundColor: temaTotem.azul,
    borderColor: temaTotem.azul,
  },
  textoPilulaSub: {
    color: temaTotem.textoSecundario,
    fontSize: 16,
    fontWeight: '800',
  },
  textoPilulaSubAtiva: {
    color: '#FFFFFF',
  },
  bannerErro: {
    backgroundColor: temaTotem.perigoSuave,
    borderColor: temaTotem.perigo,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  textoErro: {
    color: temaTotem.perigo,
    fontSize: 16,
    fontWeight: '700',
  },
  grade: {
    gap: 16,
    paddingBottom: 120,
  },
  linhaGrade: {
    gap: 16,
  },
  vazioGrade: {
    paddingVertical: 64,
    alignItems: 'center',
  },
  textoVazioGrade: {
    color: temaTotem.textoFraco,
    fontSize: 18,
    fontWeight: '600',
  },
  cartaoProduto: {
    flex: 1,
    backgroundColor: temaTotem.superficie,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: temaTotem.borda,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  caixaFoto: {
    width: '100%',
    height: 150,
    backgroundColor: temaTotem.superficieSuave,
    position: 'relative',
  },
  foto: {
    width: '100%',
    height: '100%',
  },
  fotoVazia: {
    flex: 1,
    backgroundColor: temaTotem.roxoSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inicial: {
    color: temaTotem.roxo,
    fontSize: 48,
    fontWeight: '900',
  },
  badgeProduto: {
    position: 'absolute',
    top: 10,
    right: 10,
    minWidth: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: temaTotem.amarelo,
    borderWidth: 2,
    borderColor: temaTotem.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  textoBadgeProduto: {
    color: temaTotem.texto,
    fontSize: 16,
    fontWeight: '900',
  },
  infoProduto: {
    padding: 14,
    gap: 10,
  },
  nomeProduto: {
    color: temaTotem.texto,
    fontSize: 18,
    fontWeight: '800',
    minHeight: 44,
  },
  rodapeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  precoProduto: {
    color: temaTotem.roxoEscuro,
    fontSize: 20,
    fontWeight: '900',
  },
  botaoMais: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: temaTotem.roxo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotaoMais: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 28,
  },
  rodapeFinalizar: {
    paddingTop: 12,
    paddingBottom: 18,
    borderTopWidth: 1,
    borderTopColor: temaTotem.borda,
    backgroundColor: temaTotem.fundo,
  },
  botaoFinalizar: {
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: temaTotem.roxo,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  textoFinalizar: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
  },
  botaoCarrinhoFlutuante: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    minHeight: 72,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: temaTotem.roxo,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  botaoCarrinhoElevado: {
    bottom: 112,
  },
  iconeCarrinho: {
    fontSize: 28,
  },
  textoCarrinhoFlutuante: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
  },
  badgeCarrinho: {
    minWidth: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: temaTotem.amarelo,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  numeroBadgeCarrinho: {
    color: temaTotem.texto,
    fontSize: 18,
    fontWeight: '900',
  },
  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  painelSacola: {
    width: '100%',
    maxWidth: 760,
    maxHeight: '90%',
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    padding: 24,
    gap: 16,
  },
  topoSacola: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tituloSacola: {
    color: temaTotem.texto,
    fontSize: 26,
    fontWeight: '900',
  },
  subtituloSacola: {
    color: temaTotem.textoSecundario,
    fontSize: 15,
    fontWeight: '600',
  },
  acoesTopoSacola: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  botaoLimpar: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  textoLimpar: {
    color: temaTotem.perigo,
    fontSize: 16,
    fontWeight: '800',
  },
  botaoFecharSacola: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: temaTotem.superficieSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoFecharSacola: {
    color: temaTotem.texto,
    fontSize: 22,
    fontWeight: '800',
  },
  listaSacola: {
    maxHeight: 420,
  },
  conteudoSacola: {
    gap: 12,
  },
  sacolaVazia: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  iconeSacolaVazia: {
    fontSize: 48,
  },
  textoSacolaVazia: {
    color: temaTotem.textoSecundario,
    fontSize: 18,
    textAlign: 'center',
  },
  itemSacola: {
    backgroundColor: temaTotem.fundo,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: temaTotem.borda,
  },
  linhaItemTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemTexto: {
    flex: 1,
    gap: 4,
  },
  itemNome: {
    color: temaTotem.texto,
    fontSize: 19,
    fontWeight: '800',
  },
  itemPreco: {
    color: temaTotem.roxoEscuro,
    fontSize: 16,
    fontWeight: '700',
  },
  controlesQtd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botaoQtd: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: temaTotem.superficie,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoQtd: {
    color: temaTotem.texto,
    fontSize: 26,
    fontWeight: '900',
  },
  numeroQtd: {
    color: temaTotem.texto,
    fontSize: 20,
    fontWeight: '900',
    minWidth: 28,
    textAlign: 'center',
  },
  campoObs: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: temaTotem.superficie,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    color: temaTotem.texto,
    fontSize: 15,
  },
  rodapeSacola: {
    flexDirection: 'row',
    gap: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: temaTotem.borda,
  },
  botaoSecundario: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    backgroundColor: temaTotem.superficieSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoSecundario: {
    color: temaTotem.texto,
    fontSize: 18,
    fontWeight: '800',
  },
  botaoRevisar: {
    flex: 2,
    minHeight: 64,
    borderRadius: 16,
    backgroundColor: temaTotem.roxo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoDesligado: {
    opacity: 0.4,
  },
  textoRevisar: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
  },
});
