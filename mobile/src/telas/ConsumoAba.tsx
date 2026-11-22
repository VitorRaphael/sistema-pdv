/**
 * Funcionários → Consumo (2026-11-01): tudo o que cada funcionário retirou no período
 * escolhido (dia, intervalo ou mês, navegando pelos meses passados), com a assinatura
 * de cada retirada e a situação Aberto → Parcial → Pago. "Quitar" abre o fluxo de
 * quitação de sempre (senha do app, pedido ao PDV).
 *
 * A situação vem pronta do PDV. O total do período é somado aqui em centavos inteiros.
 */

import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConsumoDoMes, ItemDaRetirada, RetiradaDoMes, SituacaoDaRetirada } from '../dono/equipe';
import { ConsumoEmAberto, FuncionarioEmAberto } from '../dono/consumo';
import { formatarReais } from '../dono/metricas';
import { Selecao, centavos, diasDaSelecao, emDecimal, mesDeHoje } from '../dono/periodos';
import { cores } from '../dono/tema';
import { Toque } from '../ui';
import { Assinatura } from './Assinatura';
import { EscolhaDePeriodo, seleciona } from './EscolhaDePeriodo';
import { Carregando, CartaoBranco, ErroDeLeitura, LinhaDaLista, Vazio, sombraSuave, textos } from './PecasDoDono';

export type CarregarConsumo = (meses: string[]) => Promise<Record<string, ConsumoDoMes | null>>;

const COR: Record<SituacaoDaRetirada, string> = { ABERTO: cores.perigo, PARCIAL: cores.aviso, PAGO: cores.sucesso };
const FUNDO_SELO: Record<SituacaoDaRetirada, string> = {
  ABERTO: cores.perigoSuave,
  PARCIAL: cores.avisoSuave,
  PAGO: cores.sucessoSuave,
};
const ROTULO: Record<SituacaoDaRetirada, string> = { ABERTO: 'Aberto', PARCIAL: 'Parcial', PAGO: 'Pago' };

type Carga = { nome: 'carregando' } | { nome: 'erro'; mensagem: string } | { nome: 'pronto'; mes: ConsumoDoMes | null };

type Props = {
  carregar: CarregarConsumo | null;
  /** O que está em aberto agora (para o botão Quitar). */
  emAberto: ConsumoEmAberto | null;
  pedidosPendentes: number[];
  aoQuitar: ((f: FuncionarioEmAberto) => void) | null;
  hoje: Date;
  /** Sobe a cada atualização geral; força reler o mês. */
  versao: number;
};

export function ConsumoAba({ carregar, emAberto, pedidosPendentes, aoQuitar, hoje, versao }: Props) {
  const [mes, setMes] = useState(() => mesDeHoje(hoje));
  const [selecao, setSelecao] = useState<Selecao>({ tipo: 'mes' });
  const [aberta, setAberta] = useState<number | null>(null);
  const [carga, setCarga] = useState<{ chave: string; valor: Carga }>({ chave: '', valor: { nome: 'carregando' } });
  const chave = `${mes}|${versao}`;

  useEffect(() => {
    let ativo = true;
    if (carregar === null) return;
    carregar([mes])
      .then((r) => ativo && setCarga({ chave, valor: { nome: 'pronto', mes: r[mes] ?? null } }))
      .catch(() => ativo && setCarga({ chave, valor: { nome: 'erro', mensagem: 'Não foi possível ler o consumo deste mês agora.' } }));
    return () => {
      ativo = false;
    };
  }, [carregar, chave, mes]);

  const atual: Carga = useMemo(
    () =>
      carregar === null
        ? { nome: 'erro', mensagem: 'Esta conta ainda não está ligada a uma loja.' }
        : carga.chave === chave
          ? carga.valor
          : { nome: 'carregando' },
    [carregar, carga, chave],
  );

  const mudarMes = (novo: string) => {
    setMes(novo);
    setAberta(null);
    setSelecao((s) => (s.tipo === 'mes' ? s : seleciona(s.tipo, novo, hoje)));
  };

  const dias = useMemo(() => new Set(diasDaSelecao(selecao, mes, hoje)), [selecao, mes, hoje]);
  const retiradas = useMemo(
    () => (atual.nome === 'pronto' && atual.mes ? atual.mes.retiradas.filter((r) => dias.has(r.em.slice(0, 10))) : []),
    [atual, dias],
  );
  const comDados = useMemo(
    () => new Set(atual.nome === 'pronto' && atual.mes ? atual.mes.retiradas.map((r) => r.em.slice(0, 10)) : []),
    [atual],
  );

  const grupos = useMemo(() => {
    const por = new Map<number, { nome: string; itens: RetiradaDoMes[]; total: number; pendente: number }>();
    for (const r of retiradas) {
      const g = por.get(r.funcionarioId) ?? { nome: r.nome, itens: [], total: 0, pendente: 0 };
      g.itens.push(r);
      g.total += centavos(r.valor);
      g.pendente += centavos(r.pendente);
      por.set(r.funcionarioId, g);
    }
    return [...por.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [retiradas]);

  const total = grupos.reduce((s, [, g]) => s + g.total, 0);
  const pendente = grupos.reduce((s, [, g]) => s + g.pendente, 0);

  return (
    <>
      <EscolhaDePeriodo
        modos={['dia', 'intervalo', 'mes']}
        mes={mes}
        aoMudarMes={mudarMes}
        selecao={selecao}
        aoSelecionar={(s) => {
          setSelecao(s);
          setAberta(null);
        }}
        hoje={hoje}
        diasComDados={comDados}
      />
      {atual.nome === 'carregando' ? <Carregando texto="Carregando o consumo…" /> : null}
      {atual.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler o consumo" mensagem={atual.mensagem} /> : null}
      {atual.nome === 'pronto' && retiradas.length === 0 ? (
        <Vazio titulo="Sem consumo no período" texto="Nenhum funcionário retirou consumo nos dias escolhidos." />
      ) : null}

      {retiradas.length > 0 ? (
        <View style={estilos.resumo}>
          <View style={[estilos.resumoCaixa, sombraSuave]}>
            <Text style={estilos.resumoRotulo}>Consumido</Text>
            <Text style={estilos.resumoValor}>{formatarReais(emDecimal(total))}</Text>
          </View>
          <View style={[estilos.resumoCaixa, sombraSuave]}>
            <Text style={estilos.resumoRotulo}>Em aberto</Text>
            <Text style={[estilos.resumoValor, pendente > 0 && { color: cores.perigo }]}>{formatarReais(emDecimal(pendente))}</Text>
          </View>
        </View>
      ) : null}

      {grupos.map(([id, g]) => {
        const devendo = emAberto?.funcionarios.find((f) => f.funcionarioId === id) ?? null;
        const esperando = pedidosPendentes.includes(id);
        return (
          <CartaoBranco key={id} semRecheio>
            <View style={estilos.grupoTopo}>
              <View style={estilos.flex}>
                <Text style={textos.nome}>{g.nome}</Text>
                <Text style={textos.fraco}>
                  {formatarReais(emDecimal(g.total))} no período · {g.pendente > 0 ? `${formatarReais(emDecimal(g.pendente))} em aberto` : 'tudo pago'}
                </Text>
              </View>
              {devendo && aoQuitar ? (
                <Toque
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar consumo de ${g.nome}`}
                  disabled={esperando}
                  onPress={() => aoQuitar(devendo)}
                  style={[estilos.quitar, esperando && estilos.quitarApagado]}
                >
                  <Text style={estilos.quitarTexto}>{esperando ? 'Aguardando PDV' : 'Quitar'}</Text>
                </Toque>
              ) : null}
            </View>
            {g.itens.map((r, i) => (
              <LinhaDaLista key={r.id} ultima={i === g.itens.length - 1} aoTocar={() => setAberta(aberta === r.id ? null : r.id)} rotulo={`Retirada de ${formatarReais(r.valor)}`}>
                <View style={estilos.linha}>
                  <View style={estilos.flex}>
                    <Text style={textos.nome}>{formatarReais(r.valor)}</Text>
                    <Text style={textos.fraquissimo}>{`${r.em.slice(8, 10)}/${r.em.slice(5, 7)} às ${r.em.slice(11, 16)}`}</Text>
                  </View>
                  <View style={[estilos.seloBox, { backgroundColor: FUNDO_SELO[r.situacao] }]}>
                    <Text style={[estilos.selo, { color: COR[r.situacao] }]}>{ROTULO[r.situacao]}</Text>
                  </View>
                </View>
                {aberta === r.id ? (
                  <View style={estilos.detalhe}>
                    {r.situacao !== 'ABERTO' ? <Text style={textos.fraco}>{`Quitado ${formatarReais(r.quitado)} · falta ${formatarReais(r.pendente)}`}</Text> : null}
                    <Assinatura json={r.assinatura} />
                    <ItensDaRetirada itens={r.itens} />
                  </View>
                ) : null}
              </LinhaDaLista>
            ))}
          </CartaoBranco>
        );
      })}
    </>
  );
}

/** "02/11 às 20:15" a partir do ISO sem fuso do PDV. */
const dataEHora = (em: string) => `${em.slice(8, 10)}/${em.slice(5, 7)} às ${em.slice(11, 16)}`;

/** O que o funcionário levou: produto, quando e quanto. Valores como vieram do PDV. */
function ItensDaRetirada({ itens }: { itens: ItemDaRetirada[] }) {
  return (
    <View style={estilos.itens} accessibilityLabel="Itens retirados">
      <Text style={estilos.itensTitulo}>ITENS RETIRADOS</Text>
      {itens.length === 0 ? (
        <Text style={textos.fraco}>O PDV ainda não enviou os itens desta retirada.</Text>
      ) : (
        itens.map((item, i) => (
          <View key={`${item.produto}-${item.em}-${i}`} style={[estilos.item, i > 0 && estilos.itemComDivisor]}>
            <View style={estilos.flex}>
              <Text style={textos.nome}>{`${item.quantidade}× ${item.produto}`}</Text>
              <Text style={textos.fraquissimo}>{dataEHora(item.em)}</Text>
            </View>
            <Text style={textos.valor}>{formatarReais(item.valor)}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  itens: { marginTop: 4, gap: 2 },
  itensTitulo: { color: cores.textoFraco, fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  itemComDivisor: { borderTopWidth: 1, borderTopColor: cores.borda },
  resumo: { flexDirection: 'row', gap: 10 },
  resumoCaixa: { flex: 1, backgroundColor: cores.superficie, borderRadius: 16, borderWidth: 1, borderColor: cores.borda, padding: 14, gap: 3 },
  resumoRotulo: { color: cores.textoFraco, fontSize: 12.5, fontWeight: '600' },
  resumoValor: { color: cores.texto, fontSize: 21, fontWeight: '900' },
  grupoTopo: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: cores.borda },
  quitar: { backgroundColor: cores.acento, borderRadius: 12, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  quitarApagado: { opacity: 0.5 },
  quitarTexto: { color: cores.acentoTexto, fontSize: 13, fontWeight: '800' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  seloBox: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  selo: { fontSize: 12, fontWeight: '700' },
  detalhe: { marginTop: 10, gap: 8 },
});
