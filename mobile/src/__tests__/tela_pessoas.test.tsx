/**
 * A tela Pessoas MONTADA de verdade. Os outros testes do app cobrem a lógica; este cobre
 * o que só se vê desenhando: o defeito de 2026-10-31 foi uma tela que, num período sem
 * resumo, escondia os botões Tendência e Consumo — e nenhum teste de lógica podia pegar isso.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConsumoEmAberto } from '../dono/consumo';
import { EstadoDasMetricas } from '../dono/metricas';
import { CanalDaQuitacao } from '../telas/QuitarTela';
import { PessoasTela } from '../telas/PessoasTela';

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(),
  digestStringAsync: jest.fn(),
  randomUUID: () => 'id-de-teste',
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));
jest.mock('../cofre', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('firebase/firestore', () => ({}));

const CONSUMO: ConsumoEmAberto = {
  geradoEm: '2026-10-31T14:30:00',
  totalEmAberto: '55.00',
  funcionarios: [
    { funcionarioId: 7, nome: 'Zé da Chapa', ativo: true, saldo: '40.00', retiradas: [], retiradasOmitidas: 0 },
    { funcionarioId: 9, nome: 'Ana', ativo: true, saldo: '15.00', retiradas: [], retiradasOmitidas: 0 },
  ],
};

function estado(extra: Partial<Extract<EstadoDasMetricas, { nome: 'pronto' }>> = {}): EstadoDasMetricas {
  return {
    nome: 'pronto',
    // hoje e ontem SEM resumo: é o caso do defeito
    dias: [
      { dia: '2026-10-31', metricas: null },
      { dia: '2026-10-30', metricas: null },
    ],
    semana: null,
    mes: null,
    painel: null,
    tendencias: null,
    consumo: CONSUMO,
    pedidosPendentes: [],
    ...extra,
  };
}

const CANAL: CanalDaQuitacao = {
  enviar: jest.fn(),
  acompanhar: jest.fn(),
};

async function montar(metricas: EstadoDasMetricas, canal: CanalDaQuitacao | null = CANAL) {
  return render(
    <PessoasTela metricas={metricas} uid="dono1" email="dono@loja.com" canal={canal} aoAtualizar={jest.fn()} />,
  );
}

describe('os botões das visões', () => {
  it('aparecem mesmo quando o período não tem resumo (o defeito de 2026-10-31)', async () => {
    await montar(estado());
    for (const rotulo of ['Atendentes', 'Tendência', 'Caixa', 'Consumo']) {
      expect(screen.getByText(rotulo)).toBeTruthy();
    }
    expect(screen.getByText('Sem dados neste período')).toBeTruthy();
  });

  it('e dá para chegar ao Consumo a partir daí', async () => {
    await montar(estado());
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText('Em aberto agora')).toBeTruthy();
    expect(screen.getByText('Zé da Chapa')).toBeTruthy();
  });

  it('e à Tendência', async () => {
    await montar(estado());
    await fireEvent.press(screen.getByText('Tendência'));
    expect(screen.getByText('Nenhuma tendência ainda')).toBeTruthy();
    expect(screen.getByText('Consumo')).toBeTruthy(); // os botões continuam lá
  });

  it('voltar de uma visão para outra continua possível', async () => {
    await montar(estado());
    await fireEvent.press(screen.getByText('Consumo'));
    await fireEvent.press(screen.getByText('Atendentes'));
    expect(screen.getByText('Sem dados neste período')).toBeTruthy();
  });
});

describe('o consumo em aberto', () => {
  it('lista quem deve, o total e um botão Quitar por pessoa', async () => {
    await montar(estado());
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText('R$ 55,00')).toBeTruthy();
    expect(screen.getByText('R$ 40,00')).toBeTruthy();
    expect(screen.getAllByText('Quitar')).toHaveLength(2);
  });

  it('o consumo em aberto aparece sem depender do período ter resumo', async () => {
    await montar(estado());
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText('Lançado no período')).toBeTruthy();
    expect(screen.getByText('Sem dados neste período.')).toBeTruthy();
    expect(screen.getAllByText('Quitar').length).toBeGreaterThan(0);
  });

  it('PDV que ainda não publicou: diz isso, sem botão Quitar', async () => {
    await montar(estado({ consumo: null }));
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText(/Ainda não há dados do consumo em aberto/)).toBeTruthy();
    expect(screen.queryByText('Quitar')).toBeNull();
  });

  it('ninguém deve nada: diz isso', async () => {
    await montar(estado({ consumo: { geradoEm: null, totalEmAberto: '0.00', funcionarios: [] } }));
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText('Ninguém deve nada')).toBeTruthy();
  });

  it('pedido pendente desliga o Quitar daquela pessoa e avisa', async () => {
    await montar(estado({ pedidosPendentes: [7] }));
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText('Aguardando o PDV')).toBeTruthy();
    expect(screen.getByText(/pedido de quitação esperando o PDV/)).toBeTruthy();
    expect(screen.getAllByText('Quitar')).toHaveLength(1); // a Ana continua podendo
  });

  it('sem ligação com a loja não há botão Quitar', async () => {
    await montar(estado(), null);
    await fireEvent.press(screen.getByText('Consumo'));
    expect(screen.getByText('Em aberto agora')).toBeTruthy();
    expect(screen.queryByText('Quitar')).toBeNull();
  });
});

describe('a tela de quitar', () => {
  async function abrir() {
    await montar(estado());
    await fireEvent.press(screen.getByText('Consumo'));
    await fireEvent.press(screen.getAllByText('Quitar')[0]);
  }

  it('abre com "quitar tudo" como padrão e mostra o saldo', async () => {
    await abrir();
    expect(screen.getByText('Quitar o consumo de Zé da Chapa')).toBeTruthy();
    expect(screen.getByText('Quitar tudo')).toBeTruthy();
    expect(screen.getByText('Quitar um valor')).toBeTruthy();
    expect(screen.getByText('Em aberto: R$ 40,00')).toBeTruthy();
    expect(screen.queryByText('Valor a quitar')).toBeNull(); // o teclado só aparece no parcial
  });

  it('"quitar um valor" mostra o campo em R$ 0,00 e o teclado', async () => {
    await abrir();
    await fireEvent.press(screen.getByText('Quitar um valor'));
    expect(screen.getByText('Valor a quitar')).toBeTruthy();
    expect(screen.getByText('R$ 0,00')).toBeTruthy();
    expect(screen.getByLabelText('Apagar')).toBeTruthy();
  });

  it('o teclado compõe o valor em centavos, só em texto', async () => {
    await abrir();
    await fireEvent.press(screen.getByText('Quitar um valor'));
    for (const d of ['1', '2', '5', '0']) await fireEvent.press(screen.getByLabelText(d));
    expect(screen.getByText('R$ 12,50')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Apagar'));
    expect(screen.getByText('R$ 1,25')).toBeTruthy();
  });

  it('parcial sem valor não segue para a senha', async () => {
    await abrir();
    await fireEvent.press(screen.getByText('Quitar um valor'));
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('Digite o valor que quer quitar.')).toBeTruthy();
    expect(screen.queryByText('Confirme com a sua senha')).toBeNull();
  });

  it('total segue direto para a senha, e nada foi enviado ainda', async () => {
    await abrir();
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.getByText('Confirme com a sua senha')).toBeTruthy();
    expect(CANAL.enviar).not.toHaveBeenCalled();
  });

  it('cancelar a senha volta à escolha, sem enviar nada', async () => {
    await abrir();
    await fireEvent.press(screen.getByText('Continuar'));
    await fireEvent.press(screen.getByText('Cancelar'));
    expect(screen.getByText('Quitar tudo')).toBeTruthy();
    expect(CANAL.enviar).not.toHaveBeenCalled();
  });

  it('cancelar a escolha volta à lista do consumo', async () => {
    await abrir();
    await fireEvent.press(screen.getByText('Cancelar'));
    expect(screen.getByText('Em aberto agora')).toBeTruthy();
  });
});
