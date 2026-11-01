/**
 * Montar e mandar o pedido de uma mesa.
 *
 * **O que esta tela deliberadamente NÃO faz: conta de dinheiro.** Não há
 * "total do carrinho" em lugar nenhum, e não é esquecimento — é a regra 1 do
 * contrato. Somar `preco × quantidade` aqui seria fazer em ponto flutuante,
 * no celular, a conta que o Núcleo faz em `Decimal`; na primeira divergência de
 * centavo, o cliente estaria vendo um número e a cozinha outro. O que a tela
 * mostra é a CONTAGEM de itens, e o total chega pronto na resposta do envio.
 *
 * O cardápio é lido uma vez ao abrir. Ele já vem filtrado pelo Núcleo — só o
 * que é vendável agora —, então não há o que esconder aqui.
 *
 * O botão de enviar desliga enquanto a promessa não resolve. É a trava
 * combinada no contrato v1, que não tem idempotência por chave: dois toques
 * seriam dois pedidos, e a comanda do cliente sairia duplicada.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { cores } from '../cores';
import { Cardapio, MesaDoSalao, PedidoAceito, ProdutoDoCardapio } from '../contrato';
import { Conexao, FalhaDoNucleo, cardapio as buscarCardapio, enviarPedido, fotosDoCardapio } from '../nucleo';
import { Botao, Cabecalho, Campo, Cartao, Pilula, Rotulo, Toque } from '../ui';

type Props = {
  conexao: Conexao;
  senha: string;
  mesa: MesaDoSalao;
  aoVoltar: () => void;
  aoEnviar: (resultado: PedidoAceito) => void;
  aoFalhar: (falha: FalhaDoNucleo) => void;
};

/** Uma linha do carrinho. `observacao` é por linha, como no PDV. */
type LinhaDoCarrinho = {
  produto: ProdutoDoCardapio;
  quantidade: number;
  observacao: string;
};

export function PedidoTela({ conexao, senha, mesa, aoVoltar, aoEnviar, aoFalhar }: Props) {
  const [menu, setMenu] = useState<Cardapio | null>(null);
  /** id do produto → JPEG em base64. Chega depois do cardápio e, se falhar, ficam as iniciais. */
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [categoriaAberta, setCategoriaAberta] = useState<number | null>(null);
  const [carrinho, setCarrinho] = useState<LinhaDoCarrinho[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [carrinhoAberto, setCarrinhoAberto] = useState(true);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const resposta = await buscarCardapio(conexao);
        if (!vivo) return;
        setMenu(resposta);
        setCategoriaAberta(resposta.categorias[0]?.id ?? null);
        fotosDoCardapio(conexao)
          .then((r) => vivo && setFotos(r.fotos))
          .catch(() => undefined);
      } catch (falha) {
        if (!vivo) return;
        if (falha instanceof FalhaDoNucleo && (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO')) {
          aoFalhar(falha);
          return;
        }
        setErro(falha instanceof FalhaDoNucleo ? falha.message : 'Não foi possível ler o cardápio.');
      }
    })();
    return () => {
      vivo = false;
    };
  }, [conexao, aoFalhar]);

  const visiveis = useMemo(() => {
    if (!menu) return [];
    const termo = busca.trim().toLowerCase();
    if (termo) {
      // Buscando, a categoria deixa de filtrar: quem digita "coca" quer a
      // Coca, esteja ela na aba que estiver.
      return menu.produtos.filter((p) => p.nome.toLowerCase().includes(termo));
    }
    return menu.produtos.filter((p) => p.categoria_id === categoriaAberta);
  }, [menu, categoriaAberta, busca]);

  const itens = carrinho.reduce((soma, linha) => soma + linha.quantidade, 0);

  // Quantas unidades de cada produto já estão no carrinho — contagem, não
  // dinheiro. É o que deixa a lista dizer "este já foi" sem abrir o carrinho.
  const noCarrinho = useMemo(() => {
    const por = new Map<number, number>();
    for (const linha of carrinho) {
      por.set(linha.produto.id, (por.get(linha.produto.id) ?? 0) + linha.quantidade);
    }
    return por;
  }, [carrinho]);

  function acrescentar(produto: ProdutoDoCardapio) {
    setCarrinho((atual) => {
      // Agrupa por produto SÓ enquanto a linha não tem observação: "sem cebola"
      // e "com tudo" são dois pedidos diferentes para a cozinha, e juntá-los
      // faria a bobina sair mentindo.
      const existente = atual.findIndex((l) => l.produto.id === produto.id && !l.observacao);
      if (existente >= 0) {
        const copia = [...atual];
        copia[existente] = { ...copia[existente], quantidade: copia[existente].quantidade + 1 };
        return copia;
      }
      return [...atual, { produto, quantidade: 1, observacao: '' }];
    });
  }

  function mudarQuantidade(indice: number, delta: number) {
    setCarrinho((atual) => {
      const copia = [...atual];
      const nova = copia[indice].quantidade + delta;
      if (nova <= 0) return copia.filter((_, i) => i !== indice);
      copia[indice] = { ...copia[indice], quantidade: nova };
      return copia;
    });
  }

  function mudarObservacao(indice: number, texto: string) {
    setCarrinho((atual) => {
      const copia = [...atual];
      copia[indice] = { ...copia[indice], observacao: texto };
      return copia;
    });
  }

  async function enviar() {
    if (enviando || carrinho.length === 0) return;
    setEnviando(true);
    setErro(null);
    try {
      const resultado = await enviarPedido(conexao, {
        // Mesa OU comanda, nunca as duas: a mesa que já tem conta aberta entra
        // pela comanda, senão o Núcleo recusa com 409.
        ...(mesa.comanda_id !== null
          ? { comanda_id: mesa.comanda_id }
          : { mesa_id: mesa.id }),
        pin: senha,
        itens: carrinho.map((linha) => ({
          produto_id: linha.produto.id,
          quantidade: linha.quantidade,
          observacao: linha.observacao.trim() || null,
        })),
      });
      aoEnviar(resultado);
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo && (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO')) {
        aoFalhar(falha);
        return;
      }
      setErro(falha instanceof FalhaDoNucleo ? falha.message : 'O pedido não foi enviado.');
    } finally {
      setEnviando(false);
    }
  }

  if (!menu && !erro) {
    return (
      <View style={[estilos.tela, estilos.centro]}>
        <ActivityIndicator color={cores.acento} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={estilos.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Cabecalho
        aoVoltar={aoVoltar}
        rotuloVoltar="Salão"
        titulo={`Mesa ${mesa.numero}`}
        apoio={
          mesa.comanda_id !== null
            ? `Acrescentando na conta aberta · R$ ${mesa.total}`
            : 'Abrindo a conta desta mesa'
        }
      />

      <Campo
        style={estilos.busca}
        value={busca}
        onChangeText={setBusca}
        placeholder="Buscar no cardápio"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />

      {!busca.trim() ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={estilos.abas}
        >
          {menu?.categorias.map((categoria) => (
            <Pilula
              key={categoria.id}
              rotulo={categoria.nome}
              ativa={categoria.id === categoriaAberta}
              aoTocar={() => setCategoriaAberta(categoria.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      <FlatList
        style={estilos.lista}
        data={visiveis}
        keyExtractor={(produto) => String(produto.id)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={estilos.vazio}>
            {busca.trim() ? 'Nada com esse nome no cardápio.' : 'Esta categoria está vazia.'}
          </Text>
        }
        renderItem={({ item }) => {
          const qtd = noCarrinho.get(item.id) ?? 0;
          return (
            <Toque
              accessibilityRole="button"
              accessibilityLabel={`Adicionar ${item.nome}, R$ ${item.preco}${qtd ? `, ${qtd} no pedido` : ''}`}
              style={[estilos.produto, qtd > 0 && estilos.produtoNoCarrinho]}
              onPress={() => acrescentar(item)}
            >
              <FotoDoProduto nome={item.nome} base64={fotos[String(item.id)]} />
              <View style={estilos.produtoTexto}>
                <Text style={estilos.produtoNome}>{item.nome}</Text>
                {item.descricao ? (
                  <Text style={estilos.produtoDescricao} numberOfLines={1}>
                    {item.descricao}
                  </Text>
                ) : null}
              </View>
              {qtd > 0 ? (
                <View style={estilos.contador}>
                  <Text style={estilos.contadorTexto}>{qtd}</Text>
                </View>
              ) : null}
              {/* String, como veio. */}
              <Text style={estilos.produtoPreco}>R$ {item.preco}</Text>
            </Toque>
          );
        }}
      />

      {carrinho.length > 0 ? (
        <View style={estilos.carrinhoCaixa}>
          <Toque
            accessibilityRole="button"
            accessibilityLabel={carrinhoAberto ? 'Recolher o pedido' : 'Abrir o pedido'}
            vibrar={false}
            onPress={() => setCarrinhoAberto((aberto) => !aberto)}
            style={estilos.carrinhoTopo}
          >
            <Rotulo>Pedido · {itens} {itens === 1 ? 'item' : 'itens'}</Rotulo>
            <Text style={estilos.carrinhoSeta}>{carrinhoAberto ? '⌄' : '⌃'}</Text>
          </Toque>
          {carrinhoAberto ? (
            <ScrollView style={estilos.carrinho} keyboardShouldPersistTaps="handled">
              {carrinho.map((linha, indice) => (
                <View key={`${linha.produto.id}-${indice}`} style={estilos.linhaCarrinho}>
                  <View style={estilos.stepper}>
                    <Toque
                      accessibilityRole="button"
                      accessibilityLabel={`Diminuir ${linha.produto.nome}`}
                      onPress={() => mudarQuantidade(indice, -1)}
                      hitSlop={10}
                      style={estilos.stepperToque}
                    >
                      <Text style={estilos.stepperBotao}>−</Text>
                    </Toque>
                    <Text style={estilos.stepperValor}>{linha.quantidade}</Text>
                    <Toque
                      accessibilityRole="button"
                      accessibilityLabel={`Aumentar ${linha.produto.nome}`}
                      onPress={() => mudarQuantidade(indice, +1)}
                      hitSlop={10}
                      style={estilos.stepperToque}
                    >
                      <Text style={estilos.stepperBotao}>+</Text>
                    </Toque>
                  </View>
                  <View style={estilos.linhaTexto}>
                    <Text style={estilos.produtoNome}>{linha.produto.nome}</Text>
                    <Campo
                      style={estilos.observacao}
                      value={linha.observacao}
                      onChangeText={(texto) => mudarObservacao(indice, texto)}
                      placeholder="Observação (ex.: sem cebola)"
                    />
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}

      {erro ? (
        <Cartao tom="perigo" style={estilos.erroCartao}>
          <Text style={estilos.erro}>{erro}</Text>
        </Cartao>
      ) : null}

      <View style={estilos.rodape}>
        <Botao
          rotulo={
            itens === 0
              ? 'Toque num produto para começar'
              : `Enviar ${itens} ${itens === 1 ? 'item' : 'itens'} para a produção`
          }
          desligado={carrinho.length === 0}
          ocupado={enviando}
          aoTocar={() => void enviar()}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/** A foto que o dono cadastrou no PDV; sem ela, a inicial do nome (a linha mantém a mesma altura). */
function FotoDoProduto({ nome, base64 }: { nome: string; base64?: string }) {
  if (base64) {
    return (
      <Image
        source={{ uri: `data:image/jpeg;base64,${base64}` }}
        accessibilityIgnoresInvertColors
        style={estilos.foto}
      />
    );
  }
  return (
    <View style={[estilos.foto, estilos.fotoVazia]}>
      <Text style={estilos.fotoInicial}>{nome.trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  foto: { width: 44, height: 44, borderRadius: 10 },
  fotoVazia: { backgroundColor: cores.superficie2, alignItems: 'center', justifyContent: 'center' },
  fotoInicial: { color: cores.textoFraco, fontSize: 18, fontWeight: '800' },
  tela: { flex: 1, backgroundColor: cores.fundo },
  centro: { justifyContent: 'center', alignItems: 'center' },
  busca: { marginHorizontal: 16, marginTop: 4, marginBottom: 8 },
  abas: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  lista: { flex: 1 },
  produto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    marginHorizontal: 16,
    marginVertical: 4,
    padding: 16,
    borderRadius: 14,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  produtoNoCarrinho: { borderColor: cores.acento },
  produtoTexto: { flex: 1, gap: 2 },
  produtoNome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  produtoDescricao: { color: cores.textoFraquissimo, fontSize: 13 },
  produtoPreco: { color: cores.acento, fontSize: 16, fontWeight: '800' },
  contador: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 6,
    backgroundColor: cores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contadorTexto: { color: cores.acentoTexto, fontSize: 13, fontWeight: '900' },
  vazio: { color: cores.textoFraco, padding: 24, textAlign: 'center' },
  carrinhoCaixa: {
    borderTopWidth: 1,
    borderTopColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  carrinhoTopo: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  carrinhoSeta: { color: cores.textoFraco, fontSize: 18, fontWeight: '800' },
  carrinho: { maxHeight: 200 },
  linhaCarrinho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.superficie2,
    borderRadius: 999,
  },
  stepperToque: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepperBotao: { color: cores.acento, fontSize: 24, fontWeight: '800' },
  stepperValor: { color: cores.texto, fontSize: 17, fontWeight: '800', minWidth: 20, textAlign: 'center' },
  linhaTexto: { flex: 1, gap: 4 },
  observacao: { minHeight: 40, paddingVertical: 8, fontSize: 14, color: cores.textoFraco },
  rodape: { padding: 16, borderTopWidth: 1, borderTopColor: cores.borda },
  erroCartao: { marginHorizontal: 16, marginTop: 8 },
  erro: { color: cores.perigo, lineHeight: 21 },
});
