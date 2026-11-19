/**
 * A casca do app do dono (layout de 2026-11-01, imagem `grid.png`): o conteúdo e a barra de abas
 * flutuante embaixo — Início, Caixa, Vendas, Produtos, Equipe, Desempenho e a engrenagem (Ajustes,
 * conta e configurações), com a aba acesa numa pílula amarela. O nome da loja NÃO é mais um
 * cabeçalho fixo: é o `TituloDaLoja`, o primeiro item da rolagem do Início, e só dele (2026-11-02).
 *
 * A navegação é um estado aqui, no mesmo espírito do `App.tsx` (sem Expo
 * Router; ver `mobile/AGENTS.md`). Pessoas e Horários não estão na barra: são
 * abertas pelos "Ver mais" da aba Mais (e pela lista de Ferramentas do Início)
 * e têm um "voltar" no topo, com a aba Mais acesa.
 *
 * O nome da loja vem do PDV (Configurações → nome da loja, publicado no
 * `metricas/painel`). Sem nome cadastrado, aparece o código da loja na nuvem.
 * O sino das imagens ficou de fora de propósito: ainda não existe nada para
 * avisar, e um sino que nunca toca ensina o dono a ignorá-lo.
 */

import { ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
  /** A aba em que a casca abre (padrão: Início). Usado pela captura de telas da revisão visual. */
  telaInicial?: IdDaFerramenta | 'mais';
  /** O "hoje" da tela; só os testes passam, para não dependerem do relógio. */
  hoje?: Date;
  /** As fotos do cardápio (nome → imagem), publicadas pelo PDV; vazio enquanto não chegam. */
  fotos?: FotosDoCardapio;
};

type Aberta = { tela: IdDaFerramenta | 'mais'; visaoDePessoas?: 'consumo' };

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
  const abrir = (tela: IdDaFerramenta | 'mais') => setAberta({ tela });
  const abaAcesa: IdDaAba = aberta.tela === 'mais' ? 'mais' : abaDaFerramenta(aberta.tela);
  const loja =
    (metricas.nome === 'pronto' ? metricas.painel?.loja : null) ??
    (estado.nome === 'pronto' ? estado.restauranteId : null) ??
    'Sua loja';

  return (
    <FotosContexto.Provider value={fotos}>
    <LojaContexto.Provider value={loja}>
    <View style={estilos.tela}>
      <View style={estilos.conteudo}>
        {aberta.tela === 'inicio' ? (
          <VisaoGeralTela estado={estado} metricas={metricas} aoRecarregar={aoRecarregar} aoAbrir={abrir} />
        ) : null}
        {aberta.tela === 'caixa' ? <CaixaTela carregarDias={carregarDias} hoje={hoje} /> : null}
        {aberta.tela === 'vendas' ? <VendasTela carregar={carregarVendas} carregarDias={carregarDias} hoje={hoje} /> : null}
        {aberta.tela === 'funcionarios' ? (
          <FuncionariosTela
            metricas={metricas}
            carregarDias={carregarDias}
            carregarConsumo={carregarConsumo}
            uid={uid}
            email={email}
            canal={canalDaQuitacao}
            aoAtualizar={aoRecarregar}
            hoje={hoje}
            abaInicial={aberta.visaoDePessoas === 'consumo' ? 'consumo' : undefined}
          />
        ) : null}
        {aberta.tela === 'desempenho' ? (
          <DesempenhoTela carregarDias={carregarDias} hoje={hoje} aoAbrirHorarios={() => abrir('horarios')} />
        ) : null}
        {aberta.tela === 'produtos' ? <ProdutosTela carregarDias={carregarDias} hoje={hoje} /> : null}
        {aberta.tela === 'mais' ? (
          <MaisTela
            metricas={metricas}
            email={email}
            aoAbrirPessoas={(visao) => setAberta({ tela: 'funcionarios', visaoDePessoas: visao })}
            aoAbrirHorarios={() => abrir('horarios')}
            aoSair={aoSair}
          />
        ) : null}
        {aberta.tela === 'pessoas' ? (
          <ComVoltar aoVoltar={() => abrir('mais')}>
            <PessoasTela
              metricas={metricas}
              uid={uid}
              email={email}
              canal={canalDaQuitacao}
              aoAtualizar={aoRecarregar}
              visaoInicial={aberta.visaoDePessoas}
            />
          </ComVoltar>
        ) : null}
        {aberta.tela === 'horarios' ? (
          <ComVoltar aoVoltar={() => abrir('desempenho')} rotulo="Desempenho">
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
              style={[estilos.aba, acesa && estilos.abaAcesa]}
            >
              <Icone nome={aba.icone} cor={acesa ? cores.acentoTexto : cores.textoFraco} tamanho={21} espessura={acesa ? 2.1 : 1.8} />
              {acesa ? (
                <Text style={estilos.abaRotuloAceso} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {aba.rotulo}
                </Text>
              ) : null}
            </Toque>
          );
        })}
      </View>
    </View>
    </LojaContexto.Provider>
    </FotosContexto.Provider>
  );
}

/** O "voltar" das telas que não estão na barra (Pessoas e Horários). */
function ComVoltar({ aoVoltar, children, rotulo = 'Mais' }: { aoVoltar: () => void; children: ReactNode; rotulo?: string }) {
  return (
    <View style={estilos.conteudo}>
      <Toque accessibilityRole="button" accessibilityLabel={`Voltar para ${rotulo}`} onPress={aoVoltar} hitSlop={10} style={estilos.voltar}>
        <Icone nome="voltar" cor={cores.texto} tamanho={18} espessura={2} />
        <Text style={estilos.voltarTexto}>{rotulo}</Text>
      </Toque>
      <View style={estilos.conteudo}>{children}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flex: 1 },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingTop: 12, minHeight: 40 },
  voltarTexto: { color: cores.texto, fontSize: 15, fontWeight: '500' },

  barra: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.superficie,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 6,
    gap: 4,
  },
  aba: { flex: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, minHeight: 48, borderRadius: 999 },
  abaAcesa: { flex: 2.4, backgroundColor: cores.acento },
  abaRotuloAceso: { color: cores.acentoTexto, fontSize: 14, fontWeight: '700', flexShrink: 1 },
});
