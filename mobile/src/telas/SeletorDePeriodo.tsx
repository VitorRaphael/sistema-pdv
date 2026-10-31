/** As pílulas Hoje / Ontem / Semana / Mês, iguais em toda tela de métricas. */

import { StyleSheet, View } from 'react-native';

import { Periodo } from '../dono/metricas';
import { Pilula } from '../ui';

const OPCOES: { id: Periodo; rotulo: string }[] = [
  { id: 'hoje', rotulo: 'Hoje' },
  { id: 'ontem', rotulo: 'Ontem' },
  { id: 'semana', rotulo: 'Semana' },
  { id: 'mes', rotulo: 'Mês' },
];

export function SeletorDePeriodo({
  periodo,
  aoEscolher,
}: {
  periodo: Periodo;
  aoEscolher: (p: Periodo) => void;
}) {
  return (
    <View style={estilos.linha}>
      {OPCOES.map((o) => (
        <Pilula key={o.id} rotulo={o.rotulo} ativa={periodo === o.id} aoTocar={() => aoEscolher(o.id)} />
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
