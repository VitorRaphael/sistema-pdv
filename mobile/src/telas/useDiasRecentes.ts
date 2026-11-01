/** Carrega os documentos dos últimos `quantos` dias (de ontem para trás, mais hoje), uma vez. */

import { useEffect, useState } from 'react';

import type { MetricasDoDia } from '../dono/metricas';
import { diaEmTexto } from '../dono/periodos';
import type { CarregarDias } from './useDiasDoMes';

export type DiasRecentes =
  | { nome: 'carregando' }
  | { nome: 'erro'; mensagem: string }
  | { nome: 'pronto'; docs: Record<string, MetricasDoDia | null> };

export function useDiasRecentes(carregar: CarregarDias | null, hoje: Date, quantos: number): DiasRecentes {
  const [estado, setEstado] = useState<DiasRecentes>({ nome: 'carregando' });

  useEffect(() => {
    let ativo = true;
    if (carregar === null) return;
    const dias = Array.from({ length: quantos + 1 }, (_, i) => diaEmTexto(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i)));
    carregar(dias)
      .then((docs) => ativo && setEstado({ nome: 'pronto', docs }))
      .catch(() => ativo && setEstado({ nome: 'erro', mensagem: 'Não foi possível ler o histórico agora.' }));
    return () => {
      ativo = false;
    };
    // `hoje` é fixo durante a vida da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregar, quantos]);

  return carregar === null ? { nome: 'erro', mensagem: 'Esta conta ainda não está ligada a uma loja.' } : estado;
}
