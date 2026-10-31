/**
 * A aba Caixa: o dinheiro bateu?
 *
 * Consultor e visualizador — não opera nada. O PDV entrega os turnos já
 * conferidos (esperado, contado, diferença e a palavra `situacao`); o app
 * mostra os números como vieram e a leitura em português de `consultor.ts`.
 * Nada aqui soma nem compara dinheiro.
 *
 * Hoje e Ontem listam os turnos um a um. Semana e Mês mostram o resumo do
 * período (faltas e sobras que o PDV somou), porque dezenas de turnos numa
 * lista ninguém abre — para ver um turno, escolhe-se o dia.
 */

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import { Leitura, leituraDoCaixa, palavraDaSituacao } from '../dono/consultor';
import {
  EstadoDasMetricas,
  MetricasDoDia,
  Periodo,
  TurnoConferido,
  formatarReais,
  horaDoInstante,
  metricasDoPeriodo,
} from '../dono/metricas';
import { Cartao, Rotulo } from '../ui';
import { SeletorDePeriodo } from './SeletorDePeriodo';

const NOMES_DOS_MOVIMENTOS: [string, string][] = [
  ['REFORCO', 'Reforços'],
  ['SANGRIA', 'Sangrias'],
  ['DESPESA', 'Despesas'],
  ['CONSUMO_FUNCIONARIO', 'Consumo de funcionário'],
];

const COR_DO_TOM = { ok: cores.sucesso, atencao: cores.aviso, neutro: cores.textoFraco } as const;

export function CaixaTela({ metricas }: { metricas: EstadoDasMetricas }) {
  const [periodo, setPeriodo] = useState<Periodo>('hoje');

  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Text style={estilos.titulo}>Caixa</Text>
      <Text style={estilos.fraco}>O dinheiro bateu?</Text>
      <SeletorDePeriodo periodo={periodo} aoEscolher={setPeriodo} />

      {metricas.nome === 'carregando' ? <Text style={estilos.fraco}>Carregando…</Text> : null}
      {metricas.nome === 'erro' ? (
        <Cartao tom="perigo">
          <Text style={estilos.erroTitulo}>Não deu para ler o caixa</Text>
          <Text style={estilos.fraco}>{metricas.mensagem}</Text>
        </Cartao>
      ) : null}
      {metricas.nome === 'pronto' ? (
        <Conteudo metricas={metricasDoPeriodo(metricas, periodo).metricas} periodo={periodo} />
      ) : null}
    </ScrollView>
  );
}

function Conteudo({ metricas, periodo }: { metricas: MetricasDoDia | null; periodo: Periodo }) {
  if (metricas === null) {
    return (
      <Cartao>
        <Text style={estilos.subtitulo}>Sem dados neste período</Text>
        <Text style={estilos.fraco}>
          Nenhum resumo foi espelhado ainda. Pode não ter havido movimento, ou o espelho
          ainda não subiu. O caixa da loja segue funcionando normalmente.
        </Text>
      </Cartao>
    );
  }
  const leitura = leituraDoCaixa(metricas);
  const detalhado = periodo === 'hoje' || periodo === 'ontem';
  return (
    <View style={estilos.bloco}>
      <CartaoDaLeitura leitura={leitura} />

      <Rotulo style={estilos.secao}>Movimentos da gaveta</Rotulo>
      <Cartao>
        {NOMES_DOS_MOVIMENTOS.map(([chave, nome]) => (
          <Linha key={chave} nome={nome} valor={formatarReais(metricas.movimentos[chave] ?? '0.00')} />
        ))}
      </Cartao>

      {detalhado ? (
        <>
          <Rotulo style={estilos.secao}>Turnos</Rotulo>
          {metricas.turnos.length === 0 ? (
            <Text style={estilos.fraco}>Nenhum turno fechado neste dia.</Text>
          ) : (
            metricas.turnos.map((t) => <CartaoDoTurno key={t.id} turno={t} />)
          )}
        </>
      ) : (
        <Text style={estilos.fraco}>
          Para ver cada turno, escolha Hoje ou Ontem. Semana e mês mostram o resumo.
        </Text>
      )}
    </View>
  );
}

function CartaoDaLeitura({ leitura }: { leitura: Leitura }) {
  const cor = COR_DO_TOM[leitura.tom];
  return (
    <Cartao tom={leitura.tom === 'atencao' ? 'aviso' : 'neutro'}>
      <Text style={[estilos.leituraTitulo, { color: cor }]}>{leitura.titulo}</Text>
      {leitura.detalhes.map((d) => (
        <Text key={d} style={estilos.fraco}>
          {d}
        </Text>
      ))}
    </Cartao>
  );
}

function CartaoDoTurno({ turno: t }: { turno: TurnoConferido }) {
  const cor =
    t.situacao === 'EXATO'
      ? cores.sucesso
      : t.situacao === 'NAO_CONFERIDO'
        ? cores.textoFraco
        : t.situacao === 'FALTA'
          ? cores.perigo
          : cores.aviso;
  const conferido = t.situacao !== 'NAO_CONFERIDO';
  return (
    <Cartao>
      <View style={estilos.cabecalhoTurno}>
        <Text style={estilos.subtitulo}>Turno {t.numero ?? t.id}</Text>
        <Text style={[estilos.selo, { color: cor, borderColor: cor }]}>
          {palavraDaSituacao(t.situacao)}
        </Text>
      </View>
      <Text style={estilos.fraco}>
        {t.abertoPor ?? '—'} abriu · {t.fechadoPor ?? '—'} fechou
        {horaDoInstante(t.fechadoEm) ? ` às ${horaDoInstante(t.fechadoEm)}` : ''}
      </Text>

      {conferido ? (
        <>
          <Bloco titulo="Dinheiro">
            <Linha nome="Esperado" valor={formatarReais(t.esperadoDinheiro)} />
            <Linha nome="Contado" valor={formatarReais(t.contadoDinheiro)} />
            <Linha nome="Diferença" valor={formatarReais(t.diferencaDinheiro)} cor={cor} forte />
          </Bloco>
          <Bloco titulo="Maquininha">
            <Linha nome="Esperado" valor={formatarReais(t.esperadoMaquininha)} />
            <Linha nome="Contado" valor={formatarReais(t.contadoMaquininha)} />
            <Linha nome="Diferença" valor={formatarReais(t.diferencaMaquininha)} cor={cor} forte />
          </Bloco>
        </>
      ) : (
        <Text style={estilos.fraco}>Este turno fechou sem contagem de valores.</Text>
      )}

      <Bloco titulo="Movimentos do turno">
        <Linha nome="Abertura" valor={formatarReais(t.valorAbertura)} />
        <Linha nome="Reforços" valor={formatarReais(t.reforcos)} />
        <Linha nome="Sangrias" valor={formatarReais(t.sangrias)} />
        <Linha nome="Despesas" valor={formatarReais(t.despesas)} />
      </Bloco>
      {t.observacao ? <Text style={estilos.observacao}>“{t.observacao}”</Text> : null}
    </Cartao>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={estilos.subbloco}>
      <Rotulo>{titulo}</Rotulo>
      {children}
    </View>
  );
}

function Linha({ nome, valor, cor, forte = false }: { nome: string; valor: string; cor?: string; forte?: boolean }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.linhaNome}>{nome}</Text>
      <Text style={[estilos.linhaValor, forte && estilos.linhaForte, cor ? { color: cor } : null]}>
        {valor}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  rolagem: { padding: 20, gap: 12 },
  bloco: { gap: 10 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '900' },
  subtitulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  secao: { marginTop: 8 },
  leituraTitulo: { fontSize: 17, fontWeight: '800' },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
  cabecalhoTurno: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  selo: {
    fontSize: 12,
    fontWeight: '800',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  subbloco: { marginTop: 10, gap: 2 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  linhaNome: { color: cores.textoFraco, fontSize: 14 },
  linhaValor: { color: cores.texto, fontSize: 14, fontWeight: '700' },
  linhaForte: { fontWeight: '900' },
  observacao: { color: cores.textoFraco, fontSize: 13, fontStyle: 'italic', marginTop: 8 },
});
