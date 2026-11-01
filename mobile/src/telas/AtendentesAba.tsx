/**
 * Funcionários → Atendentes (2026-11-01): quem vendeu quanto no período escolhido
 * (dia, intervalo ou mês, com os meses passados), incluindo o caixa. Cada pessoa
 * mostra o valor vendido e a fatia (%) do total do período.
 */

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatarReais } from '../dono/metricas';
import { PessoaSomada, Selecao, diasAteHoje, diasDaSelecao, mesDeHoje, somarDias } from '../dono/periodos';
import { mostrarPorcentagem } from '../dono/produtos';
import { cores } from '../dono/tema';
import { EscolhaDePeriodo, seleciona } from './EscolhaDePeriodo';
import { Avatar, Barra, Carregando, CartaoBranco, ErroDeLeitura, LinhaDaLista, Secao, Vazio, textos } from './PecasDoDono';
import { CarregarDias, useDiasDoMes } from './useDiasDoMes';

export function AtendentesAba({ carregarDias, hoje, versao }: { carregarDias: CarregarDias | null; hoje: Date; versao: number }) {
  const [mes, setMes] = useState(() => mesDeHoje(hoje));
  const [selecao, setSelecao] = useState<Selecao>({ tipo: 'mes' });
  const doMes = useDiasDoMes(carregarDias, mes, hoje, versao);

  const comDados = useMemo(
    () => new Set(doMes.nome === 'pronto' ? Object.entries(doMes.docs).filter(([, v]) => v !== null).map(([k]) => k) : []),
    [doMes],
  );
  const somado = useMemo(
    () => (doMes.nome === 'pronto' ? somarDias(diasDaSelecao(selecao, mes, hoje).map((d) => doMes.docs[d])) : null),
    [doMes, selecao, mes, hoje],
  );
  const mudarMes = (novo: string) => {
    setMes(novo);
    setSelecao((s) => (s.tipo === 'mes' ? s : seleciona(s.tipo, novo, hoje)));
  };
  void diasAteHoje;

  const atendentes = somado?.pessoas.filter((p) => p.papel === 'Atendente') ?? [];
  const caixas = somado?.pessoas.filter((p) => p.papel === 'Caixa') ?? [];

  return (
    <>
      <EscolhaDePeriodo
        modos={['dia', 'intervalo', 'mes']}
        mes={mes}
        aoMudarMes={mudarMes}
        selecao={selecao}
        aoSelecionar={setSelecao}
        hoje={hoje}
        diasComDados={comDados}
      />
      {doMes.nome === 'carregando' ? <Carregando /> : null}
      {doMes.nome === 'erro' ? <ErroDeLeitura titulo="Não deu para ler as vendas" mensagem={doMes.mensagem} /> : null}
      {somado && somado.pessoas.length === 0 ? <Vazio titulo="Sem vendas no período" texto="Ninguém vendeu nos dias escolhidos." /> : null}
      {somado && atendentes.length > 0 ? (
        <Secao titulo="Atendentes">
          <Lista pessoas={atendentes} />
        </Secao>
      ) : null}
      {somado && caixas.length > 0 ? (
        <Secao titulo="Caixa">
          <Lista pessoas={caixas} />
        </Secao>
      ) : null}
      {somado && somado.pessoas.length > 0 ? (
        <Text style={textos.fraco}>{`Total vendido no período: ${formatarReais(somado.faturamento)}. A % é a fatia desse total (atendente e caixa são vistas separadas, e cada uma soma 100%).`}</Text>
      ) : null}
    </>
  );
}

function Lista({ pessoas }: { pessoas: PessoaSomada[] }) {
  return (
    <CartaoBranco semRecheio>
      {pessoas.map((p, i) => (
        <LinhaDaLista key={`${p.papel}-${p.nome}`} ultima={i === pessoas.length - 1}>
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
