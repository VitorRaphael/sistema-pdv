/**
 * Funcionários → Atendentes: quem vendeu quanto no período escolhido (Dia, Semana ou Mês, com os
 * meses e semanas passados), incluindo o caixa.
 *
 * Desde a Fase D (2026-11-22) o período é UM documento do PDV e as pessoas vêm prontas dele
 * (`pessoas.atendentes` / `pessoas.operadores`: valor, vendas, fatia e barra em `Decimal`).
 * O app não soma nem compara.
 */

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatarReais } from '../dono/metricas';
import { Selecao, idDoDocumento, mesDeHoje } from '../dono/periodos';
import { mostrarPorcentagem } from '../dono/produtos';
import { cores } from '../dono/tema';
import { EscolhaDePeriodo, seleciona } from './EscolhaDePeriodo';
import { Avatar, Barra, Carregando, CartaoBranco, ErroDeLeitura, LinhaDaLista, Secao, SemDadosNoPeriodo, Vazio, textos } from './PecasDoDono';
import { CarregarDias, useDiasDoMes } from './useDiasDoMes';
import { CarregarMetrica, useMetricaDoPeriodo } from './useMetricaDoPeriodo';

type PessoaDaLista = { nome: string; faturamento: string; vendas: number; participacaoPct: string | null; barra: number };

type Props = {
  carregarDias: CarregarDias | null;
  carregarMetrica: CarregarMetrica | null;
  hoje: Date;
  versao: number;
};

export function AtendentesAba({ carregarDias, carregarMetrica, hoje, versao }: Props) {
  const [mes, setMes] = useState(() => mesDeHoje(hoje));
  const [selecao, setSelecao] = useState<Selecao>({ tipo: 'mes' });
  const doMes = useDiasDoMes(selecao.tipo === 'dia' ? carregarDias : null, mes, hoje, versao);
  const periodo = useMetricaDoPeriodo(carregarMetrica, idDoDocumento(selecao, mes), versao);

  const comDados = useMemo(
    () => new Set(doMes.nome === 'pronto' ? Object.entries(doMes.docs).filter(([, v]) => v !== null).map(([k]) => k) : []),
    [doMes],
  );
  const mudarMes = (novo: string) => {
    setMes(novo);
    setSelecao((s) => (s.tipo === 'dia' ? seleciona('dia', novo, hoje) : s));
  };

  const doc = periodo.nome === 'pronto' ? periodo.doc : null;
  const atendentes: PessoaDaLista[] = (doc?.pessoas.atendentes ?? []).map((a) => ({ ...a, barra: a.barraFaturamento }));
  const caixas: PessoaDaLista[] = doc?.pessoas.operadores ?? [];

  return (
    <>
      <EscolhaDePeriodo
        modos={['dia', 'semana', 'mes']}
        mes={mes}
        aoMudarMes={mudarMes}
        selecao={selecao}
        aoSelecionar={setSelecao}
        hoje={hoje}
        diasComDados={comDados}
      />
      {periodo.nome === 'carregando' ? <Carregando /> : null}
      {periodo.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler as vendas" mensagem={periodo.mensagem} /> : null}
      {periodo.nome === 'pronto' && doc === null ? <SemDadosNoPeriodo /> : null}
      {doc !== null && atendentes.length === 0 && caixas.length === 0 ? (
        <Vazio titulo="Sem vendas no período" texto="Ninguém vendeu nos dias escolhidos." />
      ) : null}
      {atendentes.length > 0 ? (
        <Secao titulo="Atendentes">
          <Lista pessoas={atendentes} papel="Atendente" />
        </Secao>
      ) : null}
      {caixas.length > 0 ? (
        <Secao titulo="Caixa">
          <Lista pessoas={caixas} papel="Caixa" />
        </Secao>
      ) : null}
      {doc !== null && (atendentes.length > 0 || caixas.length > 0) ? (
        <Text style={textos.fraco}>{`Total vendido no período: ${formatarReais(doc.faturamento)}. A % é a fatia desse total (atendente e caixa são vistas separadas, e cada uma soma 100%).`}</Text>
      ) : null}
    </>
  );
}

function Lista({ pessoas, papel }: { pessoas: PessoaDaLista[]; papel: string }) {
  return (
    <CartaoBranco semRecheio>
      {pessoas.map((p, i) => (
        <LinhaDaLista key={`${papel}-${p.nome}`} ultima={i === pessoas.length - 1}>
          <View style={estilos.linha} accessible accessibilityLabel={`${p.nome}, ${formatarReais(p.faturamento)}, ${mostrarPorcentagem(p.participacaoPct)} do total`}>
            <Avatar nome={p.nome} tamanho={40} />
            <View style={estilos.meio}>
              <View style={estilos.topo}>
                <Text style={[textos.nome, estilos.flex]} numberOfLines={1}>
                  {p.nome}
                </Text>
                <Text style={textos.valor}>{formatarReais(p.faturamento)}</Text>
              </View>
              <View style={estilos.topo}>
                <View style={estilos.flex}>
                  <Barra largura={p.barra} altura={6} />
                </View>
                <Text style={estilos.pct}>{mostrarPorcentagem(p.participacaoPct)}</Text>
              </View>
              <Text style={textos.fraquissimo}>{`${p.vendas} ${p.vendas === 1 ? 'venda' : 'vendas'}`}</Text>
            </View>
          </View>
        </LinhaDaLista>
      ))}
    </CartaoBranco>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meio: { flex: 1, gap: 4 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pct: { width: 52, textAlign: 'right', color: cores.texto, fontSize: 13, fontWeight: '700' },
});
