/**
 * A caixa/tabela da aba Vendas (2026-11-01): uma linha por dia do mês com valor
 * vendido, mesas, ticket médio, cancelamentos e consumo, e o total do mês no
 * rodapé. Tocar numa linha escolhe o dia (quem desenha as vendas dele é a tela).
 */

import { StyleSheet, Text, View } from 'react-native';

import { formatarReais, MetricasDoDia } from '../dono/metricas';
import { Somado, centavos, diaDaSemana, numeroDoDia, somarDias } from '../dono/periodos';
import { cores } from '../dono/tema';
import { LinhaDaLista, sombraSuave } from './PecasDoDono';

const sem = (v: string | null) => (v === null ? '—' : formatarReais(v).replace('R$', '').trim());

type Props = {
  dias: string[];
  docs: Record<string, MetricasDoDia | null>;
  escolhido: string | null;
  aoEscolher: (dia: string) => void;
};

export function TabelaDosDias({ dias, docs, escolhido, aoEscolher }: Props) {
  const total = somarDias(dias.map((d) => docs[d]));
  const ordem = [...dias].sort().reverse();
  return (
    <View style={[estilos.tabela, sombraSuave]}>
      <Cabecalho />
      {ordem.map((dia, i) => (
        <Linha key={dia} dia={dia} m={docs[dia] ?? null} ativo={dia === escolhido} ultima={false} aoTocar={() => aoEscolher(dia)} indice={i} />
      ))}
      <Rodape total={total} />
    </View>
  );
}

function Cabecalho() {
  return (
    <View style={[estilos.linha, estilos.cabecalho]}>
      <Text style={[estilos.cel, estilos.dia, estilos.titulo]}>Dia</Text>
      <Text style={[estilos.cel, estilos.valor, estilos.titulo]}>Vendas R$</Text>
      <Text style={[estilos.cel, estilos.pequeno, estilos.titulo]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        Mesas
      </Text>
      <Text style={[estilos.cel, estilos.valor, estilos.titulo]}>Ticket</Text>
      <Text style={[estilos.cel, estilos.pequeno, estilos.titulo]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        Canc.
      </Text>
      <Text style={[estilos.cel, estilos.valor, estilos.titulo]}>Consumo</Text>
    </View>
  );
}

function Linha({ dia, m, ativo, aoTocar }: { dia: string; m: MetricasDoDia | null; ativo: boolean; ultima: boolean; aoTocar: () => void; indice: number }) {
  const vazio = m === null;
  const consumo = m ? m.pagamentos.CONSUMO_INTERNO ?? null : null;
  return (
    <LinhaDaLista ultima={false} aoTocar={aoTocar} rotulo={`Dia ${numeroDoDia(dia)}`}>
      <View style={[estilos.linha, ativo && estilos.ativa]}>
        <Text style={[estilos.cel, estilos.dia, vazio && estilos.apagado]}>
          {diaDaSemana(dia)} {numeroDoDia(dia)}
        </Text>
        <Text style={[estilos.cel, estilos.valor, estilos.forte, vazio && estilos.apagado]}>{vazio ? '—' : sem(m.faturamento)}</Text>
        <Text style={[estilos.cel, estilos.pequeno, vazio && estilos.apagado]}>{vazio ? '—' : m.mesasAtendidas}</Text>
        <Text style={[estilos.cel, estilos.valor, vazio && estilos.apagado]}>{vazio ? '—' : sem(m.ticketMedio)}</Text>
        <Text style={[estilos.cel, estilos.pequeno, !vazio && m.vendasCanceladas > 0 && estilos.alerta, vazio && estilos.apagado]}>
          {vazio ? '—' : m.vendasCanceladas}
        </Text>
        <Text style={[estilos.cel, estilos.valor, vazio && estilos.apagado]}>{vazio || consumo === null || centavos(consumo) === 0 ? '—' : sem(consumo)}</Text>
      </View>
    </LinhaDaLista>
  );
}

function Rodape({ total }: { total: Somado }) {
  return (
    <View style={[estilos.linha, estilos.rodape]}>
      <Text style={[estilos.cel, estilos.dia, estilos.forte]}>Mês</Text>
      <Text style={[estilos.cel, estilos.valor, estilos.forte]}>{sem(total.faturamento)}</Text>
      <Text style={[estilos.cel, estilos.pequeno, estilos.forte]}>{total.mesas}</Text>
      <Text style={[estilos.cel, estilos.valor, estilos.forte]}>{sem(total.ticketMedio)}</Text>
      <Text style={[estilos.cel, estilos.pequeno, estilos.forte]}>{total.canceladas}</Text>
      <Text style={[estilos.cel, estilos.valor, estilos.forte]}>{sem(total.consumoInterno)}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tabela: { backgroundColor: cores.superficie, borderRadius: 18, borderWidth: 1, borderColor: cores.borda, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 4 },
  cabecalho: { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: cores.superficie2 },
  rodape: { paddingHorizontal: 12, paddingVertical: 12, backgroundColor: cores.superficie2, borderTopWidth: 1, borderTopColor: cores.borda },
  ativa: { backgroundColor: cores.lavandaFundo, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 8 },
  cel: { color: cores.texto, fontSize: 12 },
  dia: { width: 52 },
  valor: { flex: 1, textAlign: 'right' },
  pequeno: { width: 34, textAlign: 'right' },
  titulo: { color: cores.textoFraco, fontSize: 11, fontWeight: '700' },
  forte: { fontWeight: '700' },
  apagado: { color: cores.textoFraquissimo },
  alerta: { color: cores.perigo, fontWeight: '700' },
});
