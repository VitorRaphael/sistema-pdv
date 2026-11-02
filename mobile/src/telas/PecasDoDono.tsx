/**
 * As peças do layout do dono (2026-11-01): título de tela, seletor segmentado,
 * seção com "Ver mais", cartão branco, avatar com inicial, barra e linha de
 * lista. Todas as telas do dono montam com elas, para o app não parecer cinco.
 *
 * Nada aqui conhece dinheiro: valores chegam prontos, como texto.
 */

import { ReactNode, createContext, useContext } from 'react';
import { ActivityIndicator, Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { cores } from '../dono/tema';
import { iniciais } from '../dono/formato';
import { FotosDoCardapio, chaveDoNome } from '../dono/fotos';
import { Toque } from '../ui';
import { Icone } from './Icone';

export const RAIO = 18;

/** O nome da loja, publicado pelo PDV; a casca entrega, o título lê. */
export const LojaContexto = createContext<string>('');

/** Camadas atrás da face dourada: cada uma, um pixel mais fundo, formam a espessura do 3D. */
const PROFUNDIDADE = [1, 2, 3, 4];

/**
 * O título da loja no topo de cada tela principal: centralizado, sem caixa, em dourado com
 * volume (extrusão feita de cópias deslocadas do mesmo texto, porque o React Native só tem UMA
 * sombra de texto). Fica DENTRO da rolagem de cada tela: ao descer, sobe junto e libera o espaço.
 */
export function TituloDaLoja() {
  const loja = useContext(LojaContexto);
  if (loja === '') return null;
  return (
    <View style={estilos.lojaBloco}>
      <View style={estilos.lojaPilha}>
        {PROFUNDIDADE.map((p) => (
          <Text
            key={p}
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            numberOfLines={1}
            style={[estilos.lojaTexto, estilos.lojaCamada, { top: p, left: p, color: p < 3 ? '#B8860B' : '#6B4E00' }]}
          >
            {loja}
          </Text>
        ))}
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[estilos.lojaTexto, estilos.lojaFace]}>
          {loja}
        </Text>
      </View>
    </View>
  );
}

export function TituloDaTela({ titulo, apoio }: { titulo: string; apoio?: string | null }) {
  return (
    <View style={estilos.tituloBloco}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
      {apoio ? <Text style={estilos.apoio}>{apoio}</Text> : null}
    </View>
  );
}

/** As abas cinzas com a escolhida em branco (Hoje · Ontem · Semana · Mês). */
export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoEscolher,
}: {
  opcoes: readonly { id: T; rotulo: string }[];
  valor: T;
  aoEscolher: (id: T) => void;
}) {
  return (
    <View style={estilos.segmentado} accessibilityRole="tablist">
      {opcoes.map((o) => {
        const ativa = o.id === valor;
        return (
          <Toque
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativa }}
            accessibilityLabel={o.rotulo}
            onPress={() => aoEscolher(o.id)}
            style={[estilos.segmento, ativa && estilos.segmentoAtivo]}
          >
            <Text style={[estilos.segmentoTexto, ativa && estilos.segmentoTextoAtivo]}>{o.rotulo}</Text>
          </Toque>
        );
      })}
    </View>
  );
}

/** A pílula de filtro (Todas · Canceladas): amarelo claro quando escolhida. */
export function Filtro({ rotulo, ativo, aoTocar }: { rotulo: string; ativo: boolean; aoTocar: () => void }) {
  return (
    <Toque
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      onPress={aoTocar}
      style={[estilos.filtro, ativo && estilos.filtroAtivo]}
    >
      <Text style={[estilos.filtroTexto, ativo && estilos.filtroTextoAtivo]}>{rotulo}</Text>
    </Toque>
  );
}

export function VerMais({ aoTocar, rotulo = 'Ver mais' }: { aoTocar: () => void; rotulo?: string }) {
  return (
    <Toque accessibilityRole="link" accessibilityLabel={rotulo} onPress={aoTocar} hitSlop={10} style={estilos.verMais}>
      <Text style={estilos.verMaisTexto}>{rotulo}</Text>
      <Icone nome="seta" cor={cores.texto} tamanho={16} espessura={2} />
    </Toque>
  );
}

/** Título de seção fora de cartão ("Mais vendidos", "Ferramentas"). */
export function Secao({ titulo, aoVerMais, children }: { titulo: string; aoVerMais?: () => void; children: ReactNode }) {
  return (
    <View style={estilos.secao}>
      <View style={estilos.secaoTopo}>
        <Text style={estilos.secaoTitulo}>{titulo}</Text>
        {aoVerMais ? <VerMais aoTocar={aoVerMais} /> : null}
      </View>
      {children}
    </View>
  );
}

export function CartaoBranco({
  children,
  style,
  semRecheio = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** `true` para listas: as linhas cuidam do próprio espaço e do divisor. */
  semRecheio?: boolean;
}) {
  return <View style={[estilos.cartao, !semRecheio && estilos.cartaoRecheio, style]}>{children}</View>;
}

/** Cabeçalho dentro do cartão: "Vendas ............ Ver mais >". */
export function TopoDoCartao({ titulo, direita }: { titulo: ReactNode; direita?: ReactNode }) {
  return (
    <View style={estilos.topoDoCartao}>
      {typeof titulo === 'string' ? <Text style={estilos.cartaoTitulo}>{titulo}</Text> : titulo}
      {direita}
    </View>
  );
}

/** O círculo amarelo-claro com a inicial (a imagem `s_mais.png`). Com `posicao`, o selo do ranking. */
export function Avatar({
  nome,
  tamanho = 40,
  posicao,
  forma = 'circulo',
}: {
  nome: string;
  tamanho?: number;
  posicao?: number;
  forma?: 'circulo' | 'quadrado';
}) {
  return (
    <View style={{ width: tamanho, height: tamanho }}>
      <View
        style={[
          estilos.avatar,
          { width: tamanho, height: tamanho, borderRadius: forma === 'circulo' ? tamanho / 2 : tamanho * 0.28 },
        ]}
      >
        <Text style={[estilos.avatarTexto, { fontSize: Math.round(tamanho * 0.38) }]}>{iniciais(nome, 1)}</Text>
      </View>
      {posicao !== undefined ? (
        <View style={estilos.posicao}>
          <Text style={estilos.posicaoTexto}>{posicao}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** As fotos do cardápio que o PDV publicou (nome normalizado → imagem). Vazio até chegarem. */
export const FotosContexto = createContext<FotosDoCardapio>({});

/**
 * O avatar de um PRODUTO: a foto que o dono cadastrou no PDV, quando existe, e a inicial
 * quando não. Mesma forma e tamanho do `Avatar`, então a linha não muda de altura.
 */
export function AvatarDeProduto({
  nome,
  tamanho = 40,
  posicao,
  forma = 'circulo',
}: {
  nome: string;
  tamanho?: number;
  posicao?: number;
  forma?: 'circulo' | 'quadrado';
}) {
  const foto = useContext(FotosContexto)[chaveDoNome(nome)];
  if (!foto) return <Avatar nome={nome} tamanho={tamanho} posicao={posicao} forma={forma} />;
  return (
    <View style={{ width: tamanho, height: tamanho }}>
      <Image
        source={{ uri: foto }}
        accessibilityIgnoresInvertColors
        style={{
          width: tamanho,
          height: tamanho,
          borderRadius: forma === 'circulo' ? tamanho / 2 : tamanho * 0.28,
          backgroundColor: cores.superficie2,
        }}
      />
      {posicao !== undefined ? (
        <View style={estilos.posicao}>
          <Text style={estilos.posicaoTexto}>{posicao}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Barra de 0 a 100, com a largura que o PDV mandou. */
export function Barra({ largura, cor = cores.acento, altura = 6 }: { largura: number; cor?: string; altura?: number }) {
  const segura = Math.min(100, Math.max(0, largura));
  return (
    <View style={[estilos.trilho, { height: altura, borderRadius: altura / 2 }]}>
      <View style={{ width: `${segura}%`, height: altura, borderRadius: altura / 2, backgroundColor: cor }} />
    </View>
  );
}

/** Uma linha de lista dentro de cartão, com divisor embaixo (menos na última). */
export function LinhaDaLista({
  children,
  ultima = false,
  aoTocar,
  rotulo,
  style,
}: {
  children: ReactNode;
  ultima?: boolean;
  aoTocar?: () => void;
  rotulo?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const estilo = [estilos.linha, !ultima && estilos.linhaDivisor, style];
  if (aoTocar === undefined) return <View style={estilo}>{children}</View>;
  return (
    <Toque accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoTocar} vibrar={false} style={estilo}>
      {children}
    </Toque>
  );
}

/** O círculo cinza com ícone (formas de pagamento, ferramentas). */
export function Medalhao({ children, tamanho = 40 }: { children: ReactNode; tamanho?: number }) {
  return <View style={[estilos.medalhao, { width: tamanho, height: tamanho, borderRadius: tamanho / 2 }]}>{children}</View>;
}

export function Vazio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <CartaoBranco>
      <Text style={estilos.vazioTitulo}>{titulo}</Text>
      <Text style={estilos.fraco}>{texto}</Text>
    </CartaoBranco>
  );
}

/** "Sem dados" do período: nunca sugere que a loja parou de vender. */
export function SemDadosNoPeriodo() {
  return (
    <Vazio
      titulo="Sem dados neste período"
      texto="Nenhum resumo foi espelhado ainda. Pode não ter havido venda, ou o espelho ainda não subiu. O caixa da loja segue vendendo normalmente."
    />
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <View style={estilos.carregando}>
      <ActivityIndicator color={cores.destaque} />
      <Text style={estilos.fraco}>{texto}</Text>
    </View>
  );
}

export function ErroDeLeitura({ titulo, mensagem }: { titulo: string; mensagem: string }) {
  return (
    <CartaoBranco style={estilos.erro}>
      <View style={estilos.erroTopo}>
        <Icone nome="alerta" cor={cores.perigo} tamanho={18} />
        <Text style={estilos.erroTitulo}>{titulo}</Text>
      </View>
      <Text style={estilos.fraco}>{mensagem}</Text>
    </CartaoBranco>
  );
}

/** A pílula verde da margem. `"48,0%"` aparece como `"48%"`, o desenho das imagens (só texto). */
export function SeloVerde({ texto }: { texto: string }) {
  return (
    <View style={estilos.seloVerde}>
      <Text style={estilos.seloVerdeTexto}>{texto.replace(/,0+%$/, '%')}</Text>
    </View>
  );
}

export const textos = StyleSheet.create({
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 18 },
  fraquissimo: { color: cores.textoFraquissimo, fontSize: 12 },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  valor: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  aviso: { color: cores.aviso, fontSize: 13, lineHeight: 18 },
});

const estilos = StyleSheet.create({
  lojaBloco: { alignItems: 'center', paddingTop: 4, paddingBottom: 2 },
  lojaPilha: { maxWidth: '100%' },
  lojaTexto: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  lojaCamada: { position: 'absolute' },
  lojaFace: {
    color: '#FDE047',
    textShadowColor: 'rgba(250, 204, 21, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  tituloBloco: { gap: 2 },
  titulo: { color: cores.texto, fontSize: 30, fontWeight: '800', letterSpacing: -0.6 },
  apoio: { color: cores.textoFraco, fontSize: 14 },

  segmentado: {
    flexDirection: 'row',
    backgroundColor: cores.fundo,
    borderRadius: 22,
    padding: 4,
  },
  segmento: { flex: 1, minHeight: 38, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segmentoAtivo: {
    backgroundColor: cores.superficie2,
  },
  segmentoTexto: { color: cores.textoFraco, fontSize: 14, fontWeight: '500' },
  segmentoTextoAtivo: { color: cores.texto, fontWeight: '600' },

  filtro: {
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie2,
    justifyContent: 'center',
  },
  filtroAtivo: { backgroundColor: cores.acentoSuave, borderColor: cores.acento },
  filtroTexto: { color: cores.textoFraco, fontSize: 14, fontWeight: '500' },
  filtroTextoAtivo: { color: cores.destaque, fontWeight: '600' },

  verMais: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verMaisTexto: { color: cores.texto, fontSize: 14, fontWeight: '500' },

  secao: { gap: 12 },
  secaoTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secaoTitulo: { color: cores.texto, fontSize: 17, fontWeight: '700' },

  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: RAIO,
    borderWidth: 1,
    borderColor: cores.borda,
    overflow: 'hidden',
  },
  cartaoRecheio: { padding: 16, gap: 10 },
  topoDoCartao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cartaoTitulo: { color: cores.texto, fontSize: 17, fontWeight: '600' },

  avatar: { backgroundColor: cores.acentoSuave, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { color: cores.destaque, fontWeight: '700' },
  posicao: {
    position: 'absolute',
    top: -4,
    left: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: cores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posicaoTexto: { color: cores.acentoTexto, fontSize: 10, fontWeight: '700' },

  trilho: { flex: 1, backgroundColor: cores.trilho, overflow: 'hidden' },

  linha: { paddingHorizontal: 16, paddingVertical: 14 },
  linhaDivisor: { borderBottomWidth: 1, borderBottomColor: cores.borda },

  medalhao: { backgroundColor: cores.superficie2, alignItems: 'center', justifyContent: 'center' },

  vazioTitulo: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 18 },
  carregando: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  erro: { borderColor: cores.perigo },
  erroTopo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '700' },

  seloVerde: { backgroundColor: cores.sucessoSuave, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  seloVerdeTexto: { color: cores.sucesso, fontSize: 11, fontWeight: '700' },
});
