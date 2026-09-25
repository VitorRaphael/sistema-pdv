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
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { cores } from '../cores';
import { Cardapio, MesaDoSalao, PedidoAceito, ProdutoDoCardapio } from '../contrato';
import { Conexao, FalhaDoNucleo, cardapio as buscarCardapio, enviarPedido } from '../nucleo';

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
  const [categoriaAberta, setCategoriaAberta] = useState<number | null>(null);
  const [carrinho, setCarrinho] = useState<LinhaDoCarrinho[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const resposta = await buscarCardapio(conexao);
        if (!vivo) return;
        setMenu(resposta);
        setCategoriaAberta(resposta.categorias[0]?.id ?? null);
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
      <View style={estilos.cabecalho}>
        <Pressable onPress={aoVoltar} hitSlop={12}>
          <Text style={estilos.voltar}>← Salão</Text>
        </Pressable>
        <Text style={estilos.titulo}>Mesa {mesa.numero}</Text>
        {mesa.comanda_id !== null ? (
          <Text style={estilos.subtitulo}>
            Acrescentando na conta aberta · R$ {mesa.total}
          </Text>
        ) : (
          <Text style={estilos.subtitulo}>Abrindo a conta desta mesa</Text>
        )}
      </View>

      <TextInput
        style={estilos.busca}
        value={busca}
        onChangeText={setBusca}
        placeholder="Buscar no cardápio"
        placeholderTextColor={cores.textoFraquissimo}
        autoCorrect={false}
      />

      {!busca.trim() ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={estilos.abas}
        >
          {menu?.categorias.map((categoria) => (
            <Pressable
              key={categoria.id}
              onPress={() => setCategoriaAberta(categoria.id)}
              style={[estilos.aba, categoria.id === categoriaAberta && estilos.abaAtiva]}
            >
              <Text
                style={[
                  estilos.abaTexto,
                  categoria.id === categoriaAberta && estilos.abaTextoAtivo,
                ]}
              >
                {categoria.nome}
              </Text>
            </Pressable>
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
        renderItem={({ item }) => (
          <Pressable style={estilos.produto} onPress={() => acrescentar(item)}>
            <View style={estilos.produtoTexto}>
              <Text style={estilos.produtoNome}>{item.nome}</Text>
              {item.descricao ? (
                <Text style={estilos.produtoDescricao} numberOfLines={1}>
                  {item.descricao}
                </Text>
              ) : null}
            </View>
            {/* String, como veio. */}
            <Text style={estilos.produtoPreco}>R$ {item.preco}</Text>
          </Pressable>
        )}
      />

      {carrinho.length > 0 ? (
        <ScrollView style={estilos.carrinho} keyboardShouldPersistTaps="handled">
          {carrinho.map((linha, indice) => (
            <View key={`${linha.produto.id}-${indice}`} style={estilos.linhaCarrinho}>
              <View style={estilos.stepper}>
                <Pressable onPress={() => mudarQuantidade(indice, -1)} hitSlop={10}>
                  <Text style={estilos.stepperBotao}>−</Text>
                </Pressable>
                <Text style={estilos.stepperValor}>{linha.quantidade}</Text>
                <Pressable onPress={() => mudarQuantidade(indice, +1)} hitSlop={10}>
                  <Text style={estilos.stepperBotao}>+</Text>
                </Pressable>
              </View>
              <View style={estilos.linhaTexto}>
                <Text style={estilos.produtoNome}>{linha.produto.nome}</Text>
                <TextInput
                  style={estilos.observacao}
                  value={linha.observacao}
                  onChangeText={(texto) => mudarObservacao(indice, texto)}
                  placeholder="Observação (ex.: sem cebola)"
                  placeholderTextColor={cores.textoFraquissimo}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

      <View style={estilos.rodape}>
        <Pressable
          style={[estilos.botao, (carrinho.length === 0 || enviando) && estilos.botaoDesligado]}
          disabled={carrinho.length === 0 || enviando}
          onPress={enviar}
        >
          {enviando ? (
            <ActivityIndicator color={cores.acentoTexto} />
          ) : (
            <Text style={estilos.botaoTexto}>
              {itens === 0
                ? 'Toque num produto para começar'
                : `Enviar ${itens} ${itens === 1 ? 'item' : 'itens'} para a produção`}
            </Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  centro: { justifyContent: 'center', alignItems: 'center' },
  cabecalho: { paddingHorizontal: 20, paddingTop: 16, gap: 2 },
  voltar: { color: cores.acento, fontSize: 16, paddingVertical: 6 },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '800' },
  subtitulo: { color: cores.textoFraco, fontSize: 14 },
  busca: {
    margin: 16,
    marginBottom: 8,
    backgroundColor: cores.superficie2,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
    padding: 14,
    color: cores.texto,
    fontSize: 16,
  },
  abas: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  aba: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  abaAtiva: { backgroundColor: cores.acento, borderColor: cores.acento },
  abaTexto: { color: cores.textoFraco, fontSize: 14, fontWeight: '700' },
  abaTextoAtivo: { color: cores.acentoTexto },
  lista: { flex: 1 },
  produto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginVertical: 4,
    padding: 16,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  produtoTexto: { flex: 1, gap: 2 },
  produtoNome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  produtoDescricao: { color: cores.textoFraquissimo, fontSize: 13 },
  produtoPreco: { color: cores.acento, fontSize: 16, fontWeight: '700' },
  vazio: { color: cores.textoFraco, padding: 24, textAlign: 'center' },
  carrinho: {
    maxHeight: 220,
    borderTopWidth: 1,
    borderTopColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  linhaCarrinho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: cores.superficie2,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  stepperBotao: { color: cores.acento, fontSize: 22, fontWeight: '800' },
  stepperValor: { color: cores.texto, fontSize: 17, fontWeight: '800', minWidth: 18, textAlign: 'center' },
  linhaTexto: { flex: 1, gap: 4 },
  observacao: {
    color: cores.textoFraco,
    fontSize: 14,
    paddingVertical: 2,
  },
  rodape: { padding: 16, borderTopWidth: 1, borderTopColor: cores.borda },
  botao: { backgroundColor: cores.acento, borderRadius: 12, padding: 18, alignItems: 'center' },
  botaoDesligado: { opacity: 0.4 },
  botaoTexto: { color: cores.acentoTexto, fontSize: 17, fontWeight: '800' },
  erro: { color: cores.perigo, paddingHorizontal: 20, paddingTop: 8, lineHeight: 21 },
});
