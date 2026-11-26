import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { AdicionalDoItem, ProdutoDaVitrine } from '../../contrato';
import { LIMITE_ADICIONAIS_POR_ITEM, LIMITE_QUANTIDADE_ADICIONAL } from '../../totem/carrinho';
import { formatarReais } from '../../totem/formato';
import { LARGURA_PARA_FOLHA_LADO_A_LADO } from '../../totem/leiaute';
import { temaTotem } from '../../totem/tema';
import { nomeDoAdicional } from '../../totem/vitrine';
import { FonteDaFoto, FotoDoProduto } from './FotoDoProduto';
import { PainelObservacao } from './PainelObservacao';

/**
 * A folha que abre ao tocar num lanche: adicionais, "virar combo" e observação.
 *
 * Regras (pesquisa de 2026-11-26, `docs/app-totem/vitrine-do-totem.md`):
 * - nenhum adicional pago vem marcado; o cliente escolhe;
 * - o combo mostra o preço DELE e a economia que o Núcleo calculou, nunca um
 *   "+R$" que esconde o total;
 * - "Voltar" e "Adicionar" têm o mesmo tamanho, sem frase que constranja.
 *
 * ZERO dinheiro: cada preço é o texto do Núcleo. Não há total nesta folha.
 */

type Props = {
  /** O produto tocado (ou o da linha que está sendo editada). */
  produto: ProdutoDaVitrine;
  produtos: Map<number, ProdutoDaVitrine>;
  fonteDaFoto: FonteDaFoto;
  /** Editando uma linha da sacola: o que ela já tem. */
  inicial?: { adicionais: AdicionalDoItem[]; observacao: string };
  aoConfirmar: (produtoId: number, adicionais: AdicionalDoItem[], observacao: string) => void;
  aoCancelar: () => void;
  aoInteragir: () => void;
};

export function FolhaDoProduto({
  produto,
  produtos,
  fonteDaFoto,
  inicial,
  aoConfirmar,
  aoCancelar,
  aoInteragir,
}: Props) {
  const [escolhidoId, setEscolhidoId] = useState(produto.id);
  const [quantidades, setQuantidades] = useState<Map<number, number>>(
    () => new Map((inicial?.adicionais ?? []).map((a) => [a.produto_id, a.quantidade])),
  );
  const [observacao, setObservacao] = useState(inicial?.observacao ?? '');
  const [editandoObs, setEditandoObs] = useState(false);
  // Em tela estreita (aparelho em pé) a foto vai em cima e as opções embaixo.
  const empilhada = useWindowDimensions().width < LARGURA_PARA_FOLHA_LADO_A_LADO;

  const escolhido = produtos.get(escolhidoId) ?? produto;
  const combos = produto.combos.filter((c) => produtos.has(c.produto_id));
  const adicionais = useMemo(
    () =>
      escolhido.adicionais
        .map((id) => produtos.get(id))
        .filter((p): p is ProdutoDaVitrine => p !== undefined),
    [escolhido, produtos],
  );
  const aceitos = new Set(adicionais.map((a) => a.id));
  const escolhidos = [...quantidades.entries()].filter(([id, q]) => q > 0 && aceitos.has(id));
  const editando = inicial !== undefined;

  function mudarQuantidade(id: number, delta: number) {
    aoInteragir();
    setQuantidades((atual) => {
      const proxima = new Map(atual);
      const valor = Math.max(0, Math.min((atual.get(id) ?? 0) + delta, LIMITE_QUANTIDADE_ADICIONAL));
      const tipos = [...atual.entries()].filter(([outro, q]) => q > 0 && outro !== id).length;
      if (valor > 0 && (atual.get(id) ?? 0) === 0 && tipos >= LIMITE_ADICIONAIS_POR_ITEM) return atual;
      proxima.set(id, valor);
      return proxima;
    });
  }

  function confirmar() {
    aoInteragir();
    aoConfirmar(
      escolhido.id,
      adicionais
        .filter((a) => (quantidades.get(a.id) ?? 0) > 0)
        .map((a) => ({ produto_id: a.id, quantidade: quantidades.get(a.id) ?? 0 })),
      observacao,
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={aoCancelar}>
      <View style={estilos.fundo} onTouchStart={aoInteragir}>
        {editandoObs ? (
          <PainelObservacao
            nomeDoItem={escolhido.nome}
            observacao={observacao}
            aoMudar={setObservacao}
            aoFechar={() => setEditandoObs(false)}
            aoInteragir={aoInteragir}
          />
        ) : (
          <View style={estilos.folha}>
            <ScrollView
              style={estilos.rolagemDoCorpo}
              contentContainerStyle={empilhada ? estilos.corpoEmpilhado : estilos.corpo}
              scrollEnabled={empilhada}
            >
              <View style={[estilos.colunaFoto, empilhada && estilos.colunaFotoEmpilhada]}>
                <FotoDoProduto
                  produto={escolhido}
                  fonteDaFoto={fonteDaFoto}
                  estilo={[estilos.foto, empilhada && estilos.fotoEmpilhada]}
                  tamanhoDaLetra={96}
                />
                <Text style={estilos.nome}>{escolhido.nome}</Text>
                {escolhido.descricao ? <Text style={estilos.descricao}>{escolhido.descricao}</Text> : null}
                <Text style={estilos.preco}>{formatarReais(escolhido.preco)}</Text>
              </View>

              <ScrollView
                style={empilhada ? undefined : estilos.colunaOpcoes}
                contentContainerStyle={estilos.conteudoOpcoes}
                scrollEnabled={!empilhada}
              >
                {combos.length > 0 ? (
                  <View style={estilos.bloco}>
                    <Text style={estilos.tituloBloco}>Quer virar combo?</Text>
                    {combos.map((oferta) => {
                      const combo = produtos.get(oferta.produto_id)!;
                      const ativo = escolhidoId === combo.id;
                      return (
                        <Pressable
                          key={combo.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: ativo }}
                          accessibilityLabel={`Virar combo ${combo.nome}`}
                          onPress={() => {
                            aoInteragir();
                            setEscolhidoId(ativo ? produto.id : combo.id);
                          }}
                          style={[estilos.cartaoCombo, ativo && estilos.cartaoComboAtivo]}
                        >
                          <FotoDoProduto produto={combo} fonteDaFoto={fonteDaFoto} estilo={estilos.fotoCombo} tamanhoDaLetra={28} />
                          <View style={estilos.textoCombo}>
                            <Text style={estilos.nomeCombo} numberOfLines={2}>
                              {combo.nome}
                            </Text>
                            <Text style={estilos.precoCombo}>
                              {formatarReais(combo.preco)}
                              {oferta.economia ? (
                                <Text style={estilos.economia}>{`  ·  economize ${formatarReais(oferta.economia)}`}</Text>
                              ) : null}
                            </Text>
                          </View>
                          <View style={[estilos.marca, ativo && estilos.marcaAtiva]}>
                            <Text style={estilos.textoMarca}>{ativo ? '✓' : ''}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {adicionais.length > 0 ? (
                  <View style={estilos.bloco}>
                    <Text style={estilos.tituloBloco}>Turbine seu pedido</Text>
                    {adicionais.map((extra) => {
                      const quantidade = quantidades.get(extra.id) ?? 0;
                      const nome = nomeDoAdicional(extra.nome);
                      return (
                        <View key={extra.id} style={[estilos.linhaAdicional, quantidade > 0 && estilos.linhaAdicionalAtiva]}>
                          <View style={estilos.textoAdicional}>
                            <Text style={estilos.nomeAdicional}>{nome}</Text>
                            <Text style={estilos.precoAdicional}>{`+ ${formatarReais(extra.preco)}`}</Text>
                          </View>
                          <View style={estilos.stepper}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Tirar ${nome}`}
                              disabled={quantidade === 0}
                              onPress={() => mudarQuantidade(extra.id, -1)}
                              style={[estilos.botaoStepper, quantidade === 0 && estilos.botaoStepperDesligado]}
                            >
                              <Text style={estilos.textoStepper}>−</Text>
                            </Pressable>
                            <Text style={estilos.numeroStepper}>{quantidade}</Text>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Adicionar ${nome}`}
                              disabled={quantidade >= LIMITE_QUANTIDADE_ADICIONAL}
                              onPress={() => mudarQuantidade(extra.id, 1)}
                              style={[estilos.botaoStepper, estilos.botaoStepperMais]}
                            >
                              <Text style={[estilos.textoStepper, estilos.textoStepperMais]}>+</Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Observação de ${escolhido.nome}`}
                  accessibilityValue={{ text: observacao }}
                  onPress={() => {
                    aoInteragir();
                    setEditandoObs(true);
                  }}
                  style={estilos.campoObs}
                >
                  <Text style={observacao ? estilos.textoObs : estilos.placeholderObs} numberOfLines={1}>
                    {observacao || 'Alguma observação? (ex.: sem cebola)'}
                  </Text>
                  <Text style={estilos.acaoObs}>{observacao ? 'Editar' : '+ Obs'}</Text>
                </Pressable>
              </ScrollView>
            </ScrollView>

            <View style={estilos.rodape}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Voltar ao cardápio"
                onPress={() => {
                  aoInteragir();
                  aoCancelar();
                }}
                style={[estilos.botaoRodape, estilos.botaoVoltar]}
              >
                <Text style={estilos.textoVoltar}>← Voltar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={editando ? 'Salvar alterações' : 'Adicionar ao pedido'}
                onPress={confirmar}
                style={[estilos.botaoRodape, estilos.botaoAdicionar]}
              >
                <Text style={estilos.textoAdicionar}>
                  {editando
                    ? 'Salvar alterações ✓'
                    : escolhidos.length > 0 || escolhidoId !== produto.id
                      ? 'Adicionar ao pedido ✓'
                      : 'Adicionar só o lanche ✓'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(21, 24, 33, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  folha: {
    width: '100%',
    maxWidth: 1100,
    maxHeight: '100%',
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    overflow: 'hidden',
  },
  rolagemDoCorpo: { flexShrink: 1 },
  corpo: { flexDirection: 'row' },
  corpoEmpilhado: { flexDirection: 'column' },
  colunaFotoEmpilhada: { width: '100%', borderRightWidth: 0, borderBottomWidth: 1, borderBottomColor: temaTotem.borda },
  fotoEmpilhada: { width: '60%', alignSelf: 'center' },
  colunaFoto: {
    width: 380,
    padding: 24,
    gap: 10,
    backgroundColor: temaTotem.superficiePedra,
    borderRightWidth: 1,
    borderRightColor: temaTotem.borda,
  },
  foto: { width: '100%', aspectRatio: 1, borderRadius: 22 },
  nome: { color: temaTotem.texto, fontSize: 28, fontWeight: '900' },
  descricao: { color: temaTotem.textoSecundario, fontSize: 17, lineHeight: 24 },
  preco: { color: temaTotem.laranjaEscuro, fontSize: 28, fontWeight: '900' },
  colunaOpcoes: { flex: 1 },
  conteudoOpcoes: { padding: 24, gap: 20 },
  bloco: { gap: 10 },
  tituloBloco: { color: temaTotem.texto, fontSize: 22, fontWeight: '900' },
  cartaoCombo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 80,
    padding: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: temaTotem.borda,
    backgroundColor: temaTotem.superficie,
  },
  cartaoComboAtivo: { borderColor: temaTotem.roxo, backgroundColor: temaTotem.roxoSuave },
  fotoCombo: { width: 64, height: 64, borderRadius: 14 },
  textoCombo: { flex: 1, gap: 4 },
  nomeCombo: { color: temaTotem.texto, fontSize: 18, fontWeight: '800' },
  precoCombo: { color: temaTotem.roxoEscuro, fontSize: 18, fontWeight: '900' },
  economia: { color: temaTotem.verde, fontSize: 16, fontWeight: '800' },
  marca: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: temaTotem.bordaTecla,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcaAtiva: { backgroundColor: temaTotem.roxo, borderColor: temaTotem.roxo },
  textoMarca: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  linhaAdicional: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 72,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: temaTotem.borda,
    backgroundColor: temaTotem.superficie,
    gap: 12,
  },
  linhaAdicionalAtiva: { borderColor: temaTotem.laranja, backgroundColor: temaTotem.laranjaSuave },
  textoAdicional: { flex: 1, gap: 2 },
  nomeAdicional: { color: temaTotem.texto, fontSize: 20, fontWeight: '800' },
  precoAdicional: { color: temaTotem.laranjaTexto, fontSize: 17, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  botaoStepper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: temaTotem.superficieSuave,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoStepperDesligado: { opacity: 0.4 },
  botaoStepperMais: { backgroundColor: temaTotem.laranja, borderColor: temaTotem.laranja },
  textoStepper: { color: temaTotem.texto, fontSize: 28, fontWeight: '900' },
  textoStepperMais: { color: '#FFFFFF' },
  numeroStepper: { minWidth: 28, textAlign: 'center', color: temaTotem.texto, fontSize: 22, fontWeight: '900' },
  campoObs: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: temaTotem.roxoBorda,
    backgroundColor: temaTotem.fundo,
    gap: 12,
  },
  textoObs: { flex: 1, color: temaTotem.texto, fontSize: 18, fontWeight: '700' },
  placeholderObs: { flex: 1, color: temaTotem.textoFraco, fontSize: 18, fontWeight: '600' },
  acaoObs: { color: temaTotem.roxoEscuro, fontSize: 16, fontWeight: '900' },
  rodape: {
    flexDirection: 'row',
    gap: 16,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: temaTotem.borda,
  },
  botaoRodape: { flex: 1, minHeight: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  botaoVoltar: { backgroundColor: temaTotem.superficieSuave, borderWidth: 1.5, borderColor: temaTotem.borda },
  textoVoltar: { color: temaTotem.texto, fontSize: 22, fontWeight: '900' },
  botaoAdicionar: { backgroundColor: temaTotem.laranja },
  textoAdicionar: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
});
