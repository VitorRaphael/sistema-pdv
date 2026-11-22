/**
 * A casca do app do dono (redesign 2026-11-22):
 * conteúdo em tema creme claro + barra de abas fixa embaixo com quatro abas
 * limpas (Dashboard, Vendas, Financeiro, Menu).
 *
 * A navegação segue como estado local aqui, no mesmo espírito do `App.tsx`
 * (sem Expo Router; ver `mobile/AGENTS.md`). As ferramentas que não ficam na
 * barra (Produtos, Funcionários, Desempenho, Horários e Pessoas) abrem pelo
 * Menu ou pelos atalhos do Dashboard, com uma barra de "Voltar" no topo e a
 * aba Menu acesa.
 *
 * O nome da loja vem do PDV (Configurações → nome da loja, publicado no
 * `metricas/painel`). Sem nome cadastrado, aparece o código da loja na nuvem.
 */

import { ReactNode, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { ABAS_DA_BARRA, IdDaAba, IdDaFerramenta, abaDaFerramenta } from '../dono/menu';
import { FotosDoCardapio } from '../dono/fotos';
import { EstadoDasMetricas } from '../dono/metricas';
import { FotosContexto, LojaContexto } from './PecasDoDono';
import { cores } from '../dono/tema';
import { ResultadoDasVendas } from '../dono/vendas';
import { Toque } from '../ui';
import { CaixaTela } from './CaixaTela';
import { CarregarConsumo } from './ConsumoAba';
import { DesempenhoTela } from './DesempenhoTela';
import { FuncionariosTela } from './FuncionariosTela';
import { HorariosTela } from './HorariosTela';
import { Icone } from './Icone';
import { MaisTela } from './MaisTela';
import { PessoasTela } from './PessoasTela';
import { ProdutosTela } from './ProdutosTela';
import type { CanalDaQuitacao } from './QuitarTela';
import type { CarregarDias } from './useDiasDoMes';
import { VendasTela } from './VendasTela';
import { EstadoDoInicio, VisaoGeralTela } from './VisaoGeralTela';

export type { EstadoDoInicio };

type Props = {
  /** A conta do dono: a senha de confirmação da quitação é guardada por ela. */
  uid: string;
  email: string;
  estado: EstadoDoInicio;
  metricas: EstadoDasMetricas;
  /** Lê as vendas de um dia; `null` enquanto a conta não está ligada a uma loja. */
  carregarVendas: ((dia: string) => Promise<ResultadoDasVendas>) | null;
  /** Lê os documentos de métricas de vários dias; `null` enquanto a conta não está ligada a uma loja. */
  carregarDias?: CarregarDias | null;
  /** Lê o consumo de funcionário de vários meses; `null` enquanto a conta não está ligada a uma loja. */
  carregarConsumo?: CarregarConsumo | null;
  /** Enviar e acompanhar pedidos de quitação; `null` enquanto a conta não está ligada a uma loja. */
  canalDaQuitacao: CanalDaQuitacao | null;
  aoRecarregar: () => void;
  aoSair: () => void;
  /** A aba em que a casca abre (padrão: Dashboard). */
  telaInicial?: IdDaFerramenta | 'mais';
  /** O "hoje" da tela; só os testes passam, para não dependerem do relógio. */
  hoje?: Date;
  /** As fotos do cardápio (nome → imagem), publicadas pelo PDV; vazio enquanto não chegam. */
  fotos?: FotosDoCardapio;
};

type TelaAberta = IdDaFerramenta | 'mais';

type Aberta = {
  tela: TelaAberta;
  visaoDePessoas?: 'consumo' | 'atendentes';
  /** Para onde o botão Voltar leva nas subtelas abertas a partir de outra tela. */
  voltarPara?: { tela: TelaAberta; rotulo: string };
};

export function DonoCasca({
  uid,
  email,
  estado,
  metricas,
  carregarVendas,
  carregarDias = null,
  carregarConsumo = null,
  canalDaQuitacao,
  aoRecarregar,
  aoSair,
  telaInicial = 'inicio',
  hoje: hojeDoTeste,
  fotos = {},
}: Props) {
  const [aberta, setAberta] = useState<Aberta>({ tela: telaInicial });
  const [hoje] = useState(() => hojeDoTeste ?? new Date());
  const abrir = (tela: TelaAberta, voltarPara?: { tela: TelaAberta; rotulo: string }) =>
    setAberta({ tela, voltarPara });
  const abaAcesa: IdDaAba = aberta.tela === 'mais' ? 'mais' : abaDaFerramenta(aberta.tela);
  const loja =
    (metricas.nome === 'pronto' ? metricas.painel?.loja : null) ??
    (estado.nome === 'pronto' ? estado.restauranteId : null) ??
    'Sua loja';

  const destinoVoltar = aberta.voltarPara ?? { tela: 'mais' as const, rotulo: 'Menu' };

  return (
    <FotosContexto.Provider value={fotos}>
      <LojaContexto.Provider value={loja}>
        <View style={estilos.tela}>
          <View style={estilos.conteudo}>
            {aberta.tela === 'inicio' ? (
              <VisaoGeralTela
                estado={estado}
                metricas={metricas}
                aoRecarregar={aoRecarregar}
                aoAbrir={(id) =>
                  abrir(
                    id,
                    ABAS_DA_BARRA.some((a) => a.id === id) ? undefined : { tela: 'inicio', rotulo: 'Dashboard' },
                  )
                }
              />
            ) : null}
            {aberta.tela === 'caixa' ? <CaixaTela carregarDias={carregarDias} hoje={hoje} /> : null}
            {aberta.tela === 'vendas' ? <VendasTela carregar={carregarVendas} carregarDias={carregarDias} hoje={hoje} /> : null}
            {aberta.tela === 'produtos' ? (
              <ComVoltar aoVoltar={() => abrir(destinoVoltar.tela)} rotulo={destinoVoltar.rotulo}>
                <ProdutosTela carregarDias={carregarDias} hoje={hoje} />
              </ComVoltar>
            ) : null}
            {aberta.tela === 'funcionarios' ? (
              <ComVoltar aoVoltar={() => abrir(destinoVoltar.tela)} rotulo={destinoVoltar.rotulo}>
                <FuncionariosTela
                  metricas={metricas}
                  carregarDias={carregarDias}
                  carregarConsumo={carregarConsumo}
                  uid={uid}
                  email={email}
                  canal={canalDaQuitacao}
                  aoAtualizar={aoRecarregar}
                  hoje={hoje}
                  abaInicial={aberta.visaoDePessoas}
                />
              </ComVoltar>
            ) : null}
            {aberta.tela === 'desempenho' ? (
              <ComVoltar aoVoltar={() => abrir(destinoVoltar.tela)} rotulo={destinoVoltar.rotulo}>
                <DesempenhoTela
                  carregarDias={carregarDias}
                  hoje={hoje}
                  aoAbrirHorarios={() => abrir('horarios', { tela: 'desempenho', rotulo: 'Desempenho' })}
                />
              </ComVoltar>
            ) : null}
            {aberta.tela === 'mais' ? (
              <MaisTela
                metricas={metricas}
                email={email}
                aoAbrirFerramenta={(id) => abrir(id, { tela: 'mais', rotulo: 'Menu' })}
                aoAbrirPessoas={(visao) =>
                  setAberta({
                    tela: 'funcionarios',
                    visaoDePessoas: visao,
                    voltarPara: { tela: 'mais', rotulo: 'Menu' },
                  })
                }
                aoAbrirHorarios={() => abrir('horarios', { tela: 'mais', rotulo: 'Menu' })}
                aoSair={aoSair}
              />
            ) : null}
            {aberta.tela === 'pessoas' ? (
              <ComVoltar aoVoltar={() => abrir(destinoVoltar.tela)} rotulo={destinoVoltar.rotulo}>
                <PessoasTela
                  metricas={metricas}
                  uid={uid}
                  email={email}
                  canal={canalDaQuitacao}
                  aoAtualizar={aoRecarregar}
                  visaoInicial={aberta.visaoDePessoas === 'consumo' ? 'consumo' : undefined}
                />
              </ComVoltar>
            ) : null}
            {aberta.tela === 'horarios' ? (
              <ComVoltar aoVoltar={() => abrir(destinoVoltar.tela)} rotulo={destinoVoltar.rotulo}>
                <HorariosTela metricas={metricas} />
              </ComVoltar>
            ) : null}
          </View>

          <View style={estilos.barra} accessibilityRole="tablist">
            {ABAS_DA_BARRA.map((aba) => {
              const acesa = aba.id === abaAcesa;
              return (
                <Toque
                  key={aba.id}
                  accessibilityRole="tab"
                  accessibilityLabel={aba.rotulo}
                  accessibilityState={{ selected: acesa }}
                  onPress={() => abrir(aba.id)}
                  style={estilos.aba}
                >
                  <Icone
                    nome={aba.icone}
                    cor={acesa ? cores.douradoAba : cores.textoFraco}
                    tamanho={23}
                    espessura={acesa ? 2.1 : 1.7}
                  />
                  <Text style={[estilos.abaRotulo, acesa && estilos.abaRotuloAceso]} numberOfLines={1}>
                    {aba.rotulo}
                  </Text>
                </Toque>
              );
            })}
          </View>
        </View>
      </LojaContexto.Provider>
    </FotosContexto.Provider>
  );
}

/** O "voltar" das subtelas abertas pelo Menu ou pelo Dashboard. */
function ComVoltar({ aoVoltar, children, rotulo = 'Menu' }: { aoVoltar: () => void; children: ReactNode; rotulo?: string }) {
  return (
    <View style={estilos.conteudo}>
      <Toque accessibilityRole="button" accessibilityLabel={`Voltar para ${rotulo}`} onPress={aoVoltar} hitSlop={10} style={estilos.voltar}>
        <Icone nome="voltar" cor={cores.destaque} tamanho={18} espessura={2.2} />
        <Text style={estilos.voltarTexto}>{rotulo}</Text>
      </Toque>
      <View style={estilos.conteudo}>{children}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flex: 1 },
  voltar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
    minHeight: 40,
  },
  voltarTexto: { color: cores.destaque, fontSize: 15, fontWeight: '700' },

  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.superficie,
    borderTopWidth: 1,
    borderTopColor: cores.borda,
    paddingTop: 8,
    paddingBottom: 10,
    paddingHorizontal: 8,
    ...Platform.select({
      ios: {
        shadowColor: cores.sombra,
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
      default: {},
    }),
  },
  aba: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
  },
  abaRotulo: { color: cores.textoFraco, fontSize: 11.5, fontWeight: '500' },
  abaRotuloAceso: { color: cores.douradoAba, fontWeight: '700' },
});
