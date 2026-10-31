/**
 * O painel do Início: como foi o dia. Hoje, ontem, a semana e o mês, e os últimos 7 dias.
 *
 * Só exibe. Cada número vem pronto do documento `metricas/dia-*` que o PDV
 * calcula; aqui não há soma (ver `dono/metricas.ts`). Semana e mês são documentos que o PDV
 * já publica somados; a lista dos 7 dias mostra o valor de cada dia, sem total.
 *
 * Dia sem documento diz "sem dados" e NUNCA "R$ 0,00": loja fechada ou ainda
 * não espelhado é diferente de uma loja que vendeu zero. E nenhuma frase aqui
 * pode sugerir que a loja parou de vender — o espelho é só atrasado.
 */

import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import {
  MetricasDoDia,
  formatarReais,
  horaDoInstante,
  nomeDaForma,
} from '../dono/metricas';
import { Cartao, Pilula, Rotulo } from '../ui';

export type EstadoDasMetricas =
  | { nome: 'carregando' }
  | { nome: 'erro'; mensagem: string }
  /** `dias`: do mais novo (hoje) ao mais velho; cada um pode não ter documento. */
  | {
      nome: 'pronto';
      dias: { dia: string; metricas: MetricasDoDia | null }[];
      /** A semana e o mês correntes, calculados pelo PDV (o app não soma dias). */
      semana: MetricasDoDia | null;
      mes: MetricasDoDia | null;
    };

type Props = { estado: EstadoDasMetricas };

export function PainelDoDia({ estado }: Props) {
  const [escolhido, setEscolhido] = useState<'hoje' | 'ontem' | 'semana' | 'mes'>('hoje');

  if (estado.nome === 'carregando') {
    return <Text style={estilos.fraco}>Carregando o resumo do dia…</Text>;
  }
  if (estado.nome === 'erro') {
    return (
      <Cartao tom="perigo">
        <Text style={estilos.erroTitulo}>Não deu para ler o resumo</Text>
        <Text style={estilos.fraco}>{estado.mensagem}</Text>
      </Cartao>
    );
  }

  const atual =
    escolhido === 'hoje'
      ? { dia: estado.dias[0]?.dia, metricas: estado.dias[0]?.metricas ?? null }
      : escolhido === 'ontem'
        ? { dia: estado.dias[1]?.dia, metricas: estado.dias[1]?.metricas ?? null }
        : escolhido === 'semana'
          ? { dia: estado.semana?.dia, metricas: estado.semana }
          : { dia: estado.mes?.dia, metricas: estado.mes };
  return (
    <View style={estilos.bloco}>
      <View style={estilos.pilulas}>
        <Pilula rotulo="Hoje" ativa={escolhido === 'hoje'} aoTocar={() => setEscolhido('hoje')} />
        <Pilula rotulo="Ontem" ativa={escolhido === 'ontem'} aoTocar={() => setEscolhido('ontem')} />
        <Pilula rotulo="Semana" ativa={escolhido === 'semana'} aoTocar={() => setEscolhido('semana')} />
        <Pilula rotulo="Mês" ativa={escolhido === 'mes'} aoTocar={() => setEscolhido('mes')} />
      </View>

      {atual.metricas ? <DiaCompleto m={atual.metricas} /> : <SemDados dia={atual.dia} />}

      <Rotulo style={estilos.secao}>Últimos 7 dias</Rotulo>
      <Cartao>
        {estado.dias.map(({ dia, metricas }) => (
          <View key={dia} style={estilos.linhaDia}>
            <Text style={estilos.diaTexto}>{dia.slice(8)}/{dia.slice(5, 7)}</Text>
            <Text style={estilos.diaVendas}>
              {metricas ? `${metricas.vendasFechadas} vendas` : 'sem dados'}
            </Text>
            <Text style={estilos.diaValor}>{metricas ? formatarReais(metricas.faturamento) : '—'}</Text>
          </View>
        ))}
      </Cartao>
    </View>
  );
}

function SemDados({ dia }: { dia?: string }) {
  return (
    <Cartao>
      <Text style={estilos.titulo}>Sem dados{dia ? ` em ${dia}` : ''}</Text>
      <Text style={estilos.fraco}>
        Nenhum resumo foi espelhado para este dia. Pode não ter havido venda, ou
        o espelho ainda não subiu. O caixa da loja segue vendendo normalmente.
      </Text>
    </Cartao>
  );
}

function DiaCompleto({ m }: { m: MetricasDoDia }) {
  const hora = horaDoInstante(m.geradoEm);
  const formas = Object.entries(m.pagamentos);
  return (
    <View style={estilos.bloco}>
      <View style={estilos.grade}>
        <Numero rotulo="FATURAMENTO" valor={formatarReais(m.faturamento)} destaque />
        <Numero rotulo="LUCRO" valor={formatarReais(m.lucroItens)} />
        <Numero rotulo="VENDAS" valor={String(m.vendasFechadas)} />
        <Numero rotulo="TICKET MÉDIO" valor={formatarReais(m.ticketMedio)} />
        <Numero rotulo="CANCELADAS" valor={String(m.vendasCanceladas)} />
      </View>

      {m.itensSemCusto > 0 ? (
        <Text style={estilos.aviso}>
          O lucro não conta {m.itensSemCusto} {m.itensSemCusto === 1 ? 'item' : 'itens'} sem
          custo cadastrado.
        </Text>
      ) : null}

      <Rotulo style={estilos.secao}>Formas de pagamento</Rotulo>
      <Cartao>
        {formas.length === 0 ? (
          <Text style={estilos.fraco}>Nenhum pagamento neste dia.</Text>
        ) : (
          formas.map(([forma, valor]) => (
            <View key={forma} style={estilos.linhaDia}>
              <Text style={estilos.diaTexto}>{nomeDaForma(forma)}</Text>
              <Text style={estilos.diaValor}>{formatarReais(valor)}</Text>
            </View>
          ))
        )}
      </Cartao>

      <Text style={estilos.fraco}>
        {hora ? `Atualizado às ${hora}` : 'Hora da atualização desconhecida'} · vale o que o
        caixa já fechou
      </Text>
    </View>
  );
}

function Numero({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <Cartao style={[estilos.numero, destaque && estilos.numeroDestaque]}>
      <Text style={[estilos.numeroValor, destaque && estilos.numeroValorDestaque]}>{valor}</Text>
      <Rotulo>{rotulo}</Rotulo>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  bloco: { gap: 10 },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numero: { flexBasis: '47%', flexGrow: 1, padding: 14 },
  numeroDestaque: { flexBasis: '100%' },
  numeroValor: { color: cores.texto, fontSize: 22, fontWeight: '800' },
  numeroValorDestaque: { color: cores.acento, fontSize: 30, fontWeight: '900' },
  secao: { marginTop: 8 },
  linhaDia: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 },
  diaTexto: { color: cores.texto, fontSize: 14, fontWeight: '700', flex: 1 },
  diaVendas: { color: cores.textoFraco, fontSize: 13 },
  diaValor: { color: cores.texto, fontSize: 14, fontWeight: '800', minWidth: 96, textAlign: 'right' },
  titulo: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  fraco: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  aviso: { color: cores.aviso, fontSize: 13, lineHeight: 19 },
  erroTitulo: { color: cores.perigo, fontSize: 15, fontWeight: '800' },
});
