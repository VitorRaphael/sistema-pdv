/**
 * A aba Vendas: o que foi vendido, venda a venda.
 *
 * Consultor e visualizador — não opera nada. Cada cartão é uma venda que o PDV
 * espelhou; tocar abre o detalhe (itens, pagamentos, motivo do cancelamento).
 * O cabeçalho usa os números do dia que o PDV já somou (`metricas`), e a lista
 * vem da coleção `vendas`. Nenhum total é calculado aqui.
 *
 * Só Hoje e Ontem: uma lista de semanas inteiras seria rolagem sem fim num
 * celular. Para períodos longos, as abas Início e Caixa mostram o resumo.
 */

import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import {
  EstadoDasMetricas,
  formatarReais,
  horaDoInstante,
  metricasDoPeriodo,
  nomeDaForma,
} from '../dono/metricas';
import {
  ResultadoDasVendas,
  VendaDoEspelho,
  LIMITE_POR_CONSULTA,
  localDaVenda,
} from '../dono/vendas';
import { Cartao, Pilula, Rotulo, Toque } from '../ui';

type Dia = 'hoje' | 'ontem';
type Filtro = 'todas' | 'canceladas';

type Props = {
  metricas: EstadoDasMetricas;
  /** Dia (`AAAA-MM-DD`) → vendas. `null` enquanto a conta não está ligada a uma loja. */
  carregar: ((dia: string) => Promise<ResultadoDasVendas>) | null;
  /** `AAAA-MM-DD` de hoje e de ontem, na hora do aparelho. */
  dias: { hoje: string; ontem: string };
};

type Estado =
  | { nome: 'carregando' }
  | { nome: 'erro'; mensagem: string }
  | { nome: 'pronto'; vendas: VendaDoEspelho[]; cortou: boolean };

export function VendasTela({ metricas, carregar, dias }: Props) {
  const [dia, setDia] = useState<Dia>('hoje');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [aberta, setAberta] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado>({ nome: 'carregando' });

  /** Sobe a cada "puxar para atualizar" e refaz a busca. */
  const [tentativa, setTentativa] = useState(0);

  // Não marca `carregando` aqui, de propósito (mesmo padrão do `FluxoDoDono`): o
  // estado já nasce assim, e quem troca de dia ou recarrega a pedido marca antes.
  // `ativo` descarta a resposta de um dia que já não está na tela.
  useEffect(() => {
    if (carregar === null) return;
    let ativo = true;
    void carregar(dias[dia]).then((resultado) => {
      if (!ativo) return;
      setEstado(
        resultado.ok
          ? { nome: 'pronto', vendas: resultado.vendas, cortou: resultado.cortou }
          : { nome: 'erro', mensagem: resultado.mensagem },
      );
    });
    return () => {
      ativo = false;
    };
  }, [carregar, dias, dia, tentativa]);

  // Trocar de dia fecha o detalhe aberto: o id da venda não existe no outro dia.
  const escolherDia = (novo: Dia) => {
    if (novo === dia) return;
    setAberta(null);
    setEstado({ nome: 'carregando' });
    setDia(novo);
  };

  const recarregar = () => {
    setEstado({ nome: 'carregando' });
    setTentativa((n) => n + 1);
  };

  const semLoja = carregar === null;
  const estadoVisivel: Estado = semLoja
    ? { nome: 'erro', mensagem: 'Esta conta ainda não está ligada a uma loja.' }
    : estado;

  const vendas = estadoVisivel.nome === 'pronto' ? estadoVisivel.vendas : [];
  const canceladas = vendas.filter((v) => v.cancelada).length;
  const visiveis = filtro === 'canceladas' ? vendas.filter((v) => v.cancelada) : vendas;

  return (
    <FlatList
      data={estadoVisivel.nome === 'pronto' ? visiveis : []}
      keyExtractor={(v) => v.id}
      contentContainerStyle={estilos.lista}
      refreshControl={
        <RefreshControl
          refreshing={estadoVisivel.nome === 'carregando'}
          onRefresh={recarregar}
          tintColor={cores.acento}
        />
      }
      ListHeaderComponent={
        <View style={estilos.cabecalho}>
          <Text style={estilos.titulo}>Vendas</Text>
          <Text style={estilos.fraco}>O que foi vendido?</Text>
          <View style={estilos.pilulas}>
            <Pilula rotulo="Hoje" ativa={dia === 'hoje'} aoTocar={() => escolherDia('hoje')} />
            <Pilula rotulo="Ontem" ativa={dia === 'ontem'} aoTocar={() => escolherDia('ontem')} />
          </View>
          <Resumo metricas={metricas} dia={dia} />
          <View style={estilos.pilulas}>
            <Pilula rotulo="Todas" ativa={filtro === 'todas'} aoTocar={() => setFiltro('todas')} />
            <Pilula
              rotulo={`Canceladas${estadoVisivel.nome === 'pronto' ? ` (${canceladas})` : ''}`}
              ativa={filtro === 'canceladas'}
              aoTocar={() => setFiltro('canceladas')}
            />
          </View>
          {estadoVisivel.nome === 'erro' ? (
            <Cartao tom="perigo">
              <Text style={estilos.erroTitulo}>Não deu para ler as vendas</Text>
              <Text style={estilos.fraco}>{estadoVisivel.mensagem}</Text>
            </Cartao>
          ) : null}
          {estadoVisivel.nome === 'pronto' && estadoVisivel.cortou ? (
            <Text style={estilos.aviso}>
              Mostrando as {LIMITE_POR_CONSULTA} mais recentes de cada tipo. O resumo acima
              considera todas.
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        estadoVisivel.nome === 'pronto' ? (
          <Cartao>
            <Text style={estilos.subtitulo}>
              {filtro === 'canceladas' ? 'Nenhuma venda cancelada' : 'Nenhuma venda espelhada'}
            </Text>
            <Text style={estilos.fraco}>
              {filtro === 'canceladas'
                ? 'Nada foi cancelado neste dia.'
                : 'Não há vendas neste dia, ou o espelho ainda não subiu. O caixa da loja segue vendendo normalmente.'}
            </Text>
          </Cartao>
        ) : undefined
      }
      renderItem={({ item }) => (
        <CartaoDaVenda
          venda={item}
          aberta={aberta === item.id}
          aoTocar={() => setAberta(aberta === item.id ? null : item.id)}
        />
      )}
    />
  );
}

/** Os números do dia, já somados pelo PDV. */
function Resumo({ metricas, dia }: { metricas: EstadoDasMetricas; dia: Dia }) {
  if (metricas.nome !== 'pronto') return null;
  const m = metricasDoPeriodo(metricas, dia).metricas;
  if (m === null) return <Text style={estilos.fraco}>Sem resumo deste dia ainda.</Text>;
  return (
    <View style={estilos.resumo}>
      <Numero rotulo="FATURAMENTO" valor={formatarReais(m.faturamento)} destaque />
      <Numero rotulo="VENDAS" valor={String(m.vendasFechadas)} />
      <Numero rotulo="TICKET MÉDIO" valor={formatarReais(m.ticketMedio)} />
    </View>
  );
}

function Numero({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <Cartao style={[estilos.numero, destaque && estilos.numeroDestaque]}>
      <Text style={[estilos.numeroValor, destaque && { color: cores.acento }]}>{valor}</Text>
      <Rotulo>{rotulo}</Rotulo>
    </Cartao>
  );
}

function CartaoDaVenda({
  venda: v,
  aberta,
  aoTocar,
}: {
  venda: VendaDoEspelho;
  aberta: boolean;
  aoTocar: () => void;
}) {
  const hora = horaDoInstante(v.quando);
  return (
    <Toque
      accessibilityRole="button"
      accessibilityState={{ expanded: aberta }}
      accessibilityLabel={`${localDaVenda(v)}, ${v.cancelada ? 'cancelada' : formatarReais(v.valorTotal)}`}
      onPress={aoTocar}
      vibrar={false}
      style={[estilos.venda, v.cancelada && estilos.vendaCancelada]}
    >
      <View style={estilos.linhaTopo}>
        <Text style={estilos.local}>{localDaVenda(v)}</Text>
        <Text style={[estilos.valor, v.cancelada && estilos.valorCancelada]}>
          {formatarReais(v.valorTotal)}
        </Text>
      </View>
      <View style={estilos.linhaTopo}>
        <Text style={estilos.fraco}>
          {hora ?? '—'} · {v.atendente ?? v.operador ?? 'sem atendente'}
        </Text>
        {v.cancelada ? <Text style={estilos.seloCancelada}>Cancelada</Text> : null}
      </View>
      {!v.cancelada && v.pagamentos.length > 0 ? (
        <Text style={estilos.fraco}>
          {v.pagamentos.map((p) => nomeDaForma(p.forma)).join(' + ')}
        </Text>
      ) : null}
      {aberta ? <Detalhe venda={v} /> : null}
    </Toque>
  );
}

function Detalhe({ venda: v }: { venda: VendaDoEspelho }) {
  return (
    <View style={estilos.detalhe}>
      {v.cancelada ? (
        <Text style={estilos.motivo}>
          Motivo: {v.motivoCancelamento ?? 'não informado'}
        </Text>
      ) : null}

      <Rotulo>Itens</Rotulo>
      {v.itens.length === 0 ? <Text style={estilos.fraco}>Sem itens registrados.</Text> : null}
      {v.itens.map((i, n) => (
        <View key={`${n}-${i.produto}`} style={estilos.itemLinha}>
          <View style={estilos.itemTexto}>
            <Text style={[estilos.itemNome, i.cancelado && estilos.riscado]}>
              {i.quantidade}× {i.produto}
            </Text>
            {i.observacao ? <Text style={estilos.fraco}>“{i.observacao}”</Text> : null}
            {i.cancelado ? (
              <Text style={estilos.motivo}>Item cancelado: {i.motivoCancelamento ?? 'sem motivo'}</Text>
            ) : null}
          </View>
          <Text style={[estilos.itemValor, i.cancelado && estilos.riscado]}>{formatarReais(i.total)}</Text>
        </View>
      ))}

      {v.valorDesconto !== null && !/^0+(\.0+)?$/.test(v.valorDesconto) ? (
        <View style={estilos.itemLinha}>
          <Text style={estilos.fraco}>Desconto</Text>
          <Text style={estilos.fraco}>− {formatarReais(v.valorDesconto)}</Text>
        </View>
      ) : null}

      {v.pagamentos.length > 0 ? (
        <>
          <Rotulo style={estilos.secao}>Pagamentos</Rotulo>
          {v.pagamentos.map((p, n) => (
            <View key={`${n}-${p.forma}`} style={estilos.itemLinha}>
              <Text style={estilos.itemNome}>
                {nomeDaForma(p.forma)}
                {p.funcionarioConsumo ? ` · ${p.funcionarioConsumo}` : ''}
              </Text>
              <Text style={estilos.itemValor}>{formatarReais(p.valor)}</Text>
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { padding: 20, gap: 10 },
  cabecalho: { gap: 10, marginBottom: 4 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '900' },
  subtitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  aviso: { color: cores.aviso, fontSize: 13, lineHeight: 19 },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  resumo: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numero: { flexBasis: '47%', flexGrow: 1, padding: 14 },
  numeroDestaque: { flexBasis: '100%' },
  numeroValor: { color: cores.texto, fontSize: 20, fontWeight: '800' },
  venda: {
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  vendaCancelada: { backgroundColor: cores.mesaOcupadaFundo, borderColor: cores.mesaOcupadaBorda },
  linhaTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  local: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  valor: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  valorCancelada: { color: cores.textoFraco, textDecorationLine: 'line-through' },
  seloCancelada: {
    color: cores.mesaOcupadaTag,
    borderColor: cores.mesaOcupadaTag,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: '800',
  },
  detalhe: { marginTop: 10, gap: 6, borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 10 },
  secao: { marginTop: 8 },
  itemLinha: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 2 },
  itemTexto: { flex: 1 },
  itemNome: { color: cores.texto, fontSize: 14 },
  itemValor: { color: cores.texto, fontSize: 14, fontWeight: '700' },
  riscado: { color: cores.textoFraco, textDecorationLine: 'line-through' },
  motivo: { color: cores.aviso, fontSize: 13, lineHeight: 19 },
});
