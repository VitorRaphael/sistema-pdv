/**
 * O seletor de período das telas navegáveis (2026-11-01): navegar entre meses
 * (◀ Novembro 2026 ▶) e escolher um dia, um intervalo de dias ou o mês inteiro.
 *
 * Só escolhe; quem lê os dados e soma é a tela. Dia de mês futuro não existe
 * para o dono: a seta de avançar para no mês corrente, e os dias que ainda não
 * aconteceram ficam apagados.
 */

import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Selecao,
  diaDaSemana,
  diaEmTexto,
  mesDeHoje,
  moverMes,
  numeroDoDia,
  rotuloDoMes,
  diasDoMes,
} from '../dono/periodos';
import { cores } from '../dono/tema';
import { Toque } from '../ui';
import { Icone } from './Icone';
import { Segmentado, sombraSuave } from './PecasDoDono';

export type ModoDePeriodo = Selecao['tipo'];

const ROTULO_DO_MODO: Record<ModoDePeriodo, string> = { dia: 'Dia', intervalo: 'Período', mes: 'Mês' };

type Props = {
  modos: readonly ModoDePeriodo[];
  mes: string;
  aoMudarMes: (mes: string) => void;
  selecao: Selecao;
  aoSelecionar: (s: Selecao) => void;
  hoje: Date;
  /** Dias que têm venda: ganham um ponto. Opcional. */
  diasComDados?: ReadonlySet<string>;
};

export function seleciona(modo: ModoDePeriodo, mes: string, hoje: Date): Selecao {
  const ultimo = diasDoMes(mes).filter((d) => d <= diaEmTexto(hoje)).pop() ?? `${mes}-01`;
  if (modo === 'dia') return { tipo: 'dia', dia: ultimo };
  if (modo === 'intervalo') return { tipo: 'intervalo', de: `${mes}-01`, ate: ultimo };
  return { tipo: 'mes' };
}

export function EscolhaDePeriodo({ modos, mes, aoMudarMes, selecao, aoSelecionar, hoje, diasComDados }: Props) {
  const noMesAtual = mes >= mesDeHoje(hoje);
  const limite = diaEmTexto(hoje);

  const tocarNoDia = (dia: string) => {
    if (selecao.tipo === 'dia') return aoSelecionar({ tipo: 'dia', dia });
    if (selecao.tipo !== 'intervalo') return;
    // Dois toques fecham o intervalo; um terceiro recomeça.
    if (selecao.de !== selecao.ate) return aoSelecionar({ tipo: 'intervalo', de: dia, ate: dia });
    aoSelecionar(dia >= selecao.de ? { tipo: 'intervalo', de: selecao.de, ate: dia } : { tipo: 'intervalo', de: dia, ate: selecao.de });
  };

  const dentro = (dia: string) =>
    selecao.tipo === 'dia'
      ? dia === selecao.dia
      : selecao.tipo === 'intervalo'
        ? dia >= selecao.de && dia <= selecao.ate
        : true;

  return (
    <View style={estilos.bloco}>
      <View style={estilos.mes}>
        <Toque accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => aoMudarMes(moverMes(mes, -1))} hitSlop={10} style={[estilos.seta, sombraSuave]}>
          <Icone nome="voltar" cor={cores.texto} tamanho={18} espessura={2} />
        </Toque>
        <Text style={estilos.mesTexto} accessibilityRole="header">
          {rotuloDoMes(mes)}
        </Text>
        <Toque
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          accessibilityState={{ disabled: noMesAtual }}
          disabled={noMesAtual}
          onPress={() => aoMudarMes(moverMes(mes, 1))}
          hitSlop={10}
          style={[estilos.seta, sombraSuave, noMesAtual && estilos.apagado]}
        >
          <Icone nome="seta" cor={cores.texto} tamanho={18} espessura={2} />
        </Toque>
      </View>

      {modos.length > 1 ? (
        <Segmentado
          opcoes={modos.map((m) => ({ id: m, rotulo: ROTULO_DO_MODO[m] }))}
          valor={selecao.tipo}
          aoEscolher={(m) => aoSelecionar(seleciona(m, mes, hoje))}
        />
      ) : null}

      {selecao.tipo !== 'mes' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.dias}>
          {diasDoMes(mes).map((dia) => {
            const futuro = dia > limite;
            const ativo = !futuro && dentro(dia);
            return (
              <Toque
                key={dia}
                accessibilityRole="button"
                accessibilityLabel={`Dia ${numeroDoDia(dia)}`}
                accessibilityState={{ selected: ativo, disabled: futuro }}
                disabled={futuro}
                onPress={() => tocarNoDia(dia)}
                style={[estilos.dia, ativo && estilos.diaAtivo, futuro && estilos.apagado]}
              >
                <Text style={[estilos.diaSemana, ativo && estilos.diaTextoAtivo]}>{diaDaSemana(dia)}</Text>
                <Text style={[estilos.diaNumero, ativo && estilos.diaTextoAtivo]}>{numeroDoDia(dia)}</Text>
                <View
                  style={[
                    estilos.ponto,
                    diasComDados?.has(dia) && (ativo ? estilos.pontoAcesoAtivo : estilos.pontoAceso),
                  ]}
                />
              </Toque>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { gap: 12 },
  mes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mesTexto: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  seta: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apagado: { opacity: 0.35 },
  dias: { gap: 8, paddingVertical: 2 },
  dia: {
    width: 48,
    paddingVertical: 8,
    borderRadius: 14,
    alignItems: 'center',
    gap: 2,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  diaAtivo: { backgroundColor: cores.acento, borderColor: cores.acento },
  diaSemana: { color: cores.textoFraco, fontSize: 11, fontWeight: '600' },
  diaNumero: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  diaTextoAtivo: { color: cores.acentoTexto },
  ponto: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  pontoAceso: { backgroundColor: cores.acento },
  pontoAcesoAtivo: { backgroundColor: cores.acentoTexto },
});
