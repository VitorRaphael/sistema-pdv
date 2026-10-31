/**
 * A casca do app do dono: barra de abas embaixo, conteúdo em cima.
 *
 * Escopo de 2026-10-31 (`docs/V2.md`): a tela inicial é um menu com abas, e o
 * dono chega a toda ferramenta sem procurar. A navegação é um estado aqui, no
 * mesmo espírito do `App.tsx` (sem Expo Router; ver `mobile/AGENTS.md`).
 *
 * **Esta primeira entrega é só a casca.** As abas Caixa, Vendas, Produtos,
 * Pessoas, Horários e Ao vivo mostram o que VÃO mostrar (o mapa em
 * `dono/menu.ts`) e dizem na tela que ainda não estão prontas — a mesma
 * honestidade da tela provisória: número inventado seria lido como dado real.
 * O Início mantém a prova de ligação com a nuvem, agora com o hub de
 * ferramentas por cima.
 */

import { ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import {
  ABAS_DA_BARRA,
  Ferramenta,
  FERRAMENTAS,
  IdDaAba,
  IdDaFerramenta,
  abaDaFerramenta,
  ferramentaPorId,
  ferramentasDeMais,
} from '../dono/menu';
import { Botao, Cartao, Insignia, Rotulo, Toque } from '../ui';
import { DonoInicioTela, EstadoDoInicio } from './DonoInicioTela';
import { ultimosDias } from '../dono/metricas';
import { ResultadoDasVendas } from '../dono/vendas';
import { CaixaTela } from './CaixaTela';
import { EstadoDasMetricas, PainelDoDia } from './PainelDoDia';
import { HorariosTela } from './HorariosTela';
import { PessoasTela } from './PessoasTela';
import type { CanalDaQuitacao } from './QuitarTela';
import { ProdutosTela } from './ProdutosTela';
import { VendasTela } from './VendasTela';

type Props = {
  /** A conta do dono: a senha de confirmação da quitação é guardada por ela. */
  uid: string;
  email: string;
  estado: EstadoDoInicio;
  metricas: EstadoDasMetricas;
  /** Lê as vendas de um dia; `null` enquanto a conta não está ligada a uma loja. */
  carregarVendas: ((dia: string) => Promise<ResultadoDasVendas>) | null;
  /** Enviar e acompanhar pedidos de quitação; `null` enquanto a conta não está ligada a uma loja. */
  canalDaQuitacao: CanalDaQuitacao | null;
  aoRecarregar: () => void;
  aoSair: () => void;
};

export function DonoCasca({ uid, email, estado, metricas, carregarVendas, canalDaQuitacao, aoRecarregar, aoSair }: Props) {
  const [aberta, setAberta] = useState<IdDaFerramenta | 'mais'>('inicio');
  const [diasDeHoje] = useState(() => {
    const [hoje, ontem] = ultimosDias(new Date(), 2);
    return { hoje, ontem };
  });
  const abaAcesa: IdDaAba = aberta === 'mais' ? 'mais' : abaDaFerramenta(aberta);

  return (
    <View style={estilos.tela}>
      <View style={estilos.conteudo}>
        {aberta === 'inicio' ? (
          <DonoInicioTela
            email={email}
            estado={estado}
            aoRecarregar={aoRecarregar}
            aoSair={aoSair}
            topo={
              <>
                <PainelDoDia estado={metricas} />
                <Hub aoAbrir={setAberta} />
              </>
            }
          />
        ) : aberta === 'vendas' ? (
          <VendasTela metricas={metricas} carregar={carregarVendas} dias={diasDeHoje} />
        ) : aberta === 'pessoas' ? (
          <PessoasTela
            metricas={metricas}
            uid={uid}
            email={email}
            canal={canalDaQuitacao}
            aoAtualizar={aoRecarregar}
          />
        ) : aberta === 'horarios' ? (
          <HorariosTela metricas={metricas} />
        ) : aberta === 'produtos' ? (
          <ProdutosTela metricas={metricas} />
        ) : aberta === 'caixa' ? (
          <CaixaTela metricas={metricas} />
        ) : aberta === 'mais' ? (
          <Mais email={email} aoAbrir={setAberta} aoSair={aoSair} />
        ) : (
          <EmConstrucao ferramenta={ferramentaPorId(aberta)} />
        )}
      </View>

      <View style={estilos.barra}>
        {ABAS_DA_BARRA.map((aba) => {
          const acesa = aba.id === abaAcesa;
          return (
            <Toque
              key={aba.id}
              accessibilityRole="tab"
              accessibilityLabel={aba.rotulo}
              accessibilityState={{ selected: acesa }}
              onPress={() => setAberta(aba.id)}
              style={estilos.aba}
            >
              <Text style={[estilos.abaGlifo, acesa && estilos.abaAcesa]}>{aba.glifo}</Text>
              <Text style={[estilos.abaRotulo, acesa && estilos.abaAcesa]}>{aba.rotulo}</Text>
            </Toque>
          );
        })}
      </View>
    </View>
  );
}

/** Todas as ferramentas numa grade: ninguém precisa descobrir o que existe. */
function Hub({ aoAbrir }: { aoAbrir: (id: IdDaFerramenta) => void }) {
  return (
    <View style={estilos.hub}>
      <Rotulo>Ferramentas</Rotulo>
      <View style={estilos.grade}>
        {FERRAMENTAS.filter((f) => f.id !== 'inicio').map((f) => (
          <Toque
            key={f.id}
            accessibilityRole="button"
            accessibilityLabel={f.rotulo}
            onPress={() => aoAbrir(f.id)}
            style={estilos.atalho}
          >
            <Insignia glifo={f.glifo} />
            <Text style={estilos.atalhoNome}>{f.rotulo}</Text>
            <Text style={estilos.atalhoPergunta}>{f.pergunta}</Text>
          </Toque>
        ))}
      </View>
    </View>
  );
}

function Mais({
  email,
  aoAbrir,
  aoSair,
}: {
  email: string;
  aoAbrir: (id: IdDaFerramenta) => void;
  aoSair: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Text style={estilos.titulo}>Mais</Text>
      {ferramentasDeMais().map((f) => (
        <Toque
          key={f.id}
          accessibilityRole="button"
          onPress={() => aoAbrir(f.id)}
          style={estilos.linha}
        >
          <Insignia glifo={f.glifo} />
          <View style={estilos.linhaTexto}>
            <Text style={estilos.atalhoNome}>{f.rotulo}</Text>
            <Text style={estilos.atalhoPergunta}>{f.pergunta}</Text>
          </View>
        </Toque>
      ))}
      <Rotulo style={estilos.secao}>Conta</Rotulo>
      <Text style={estilos.atalhoPergunta}>{email}</Text>
      <Botao rotulo="Sair desta conta" variante="link" aoTocar={aoSair} />
    </ScrollView>
  );
}

function EmConstrucao({ ferramenta }: { ferramenta: Ferramenta }): ReactNode {
  return (
    <ScrollView contentContainerStyle={estilos.rolagem}>
      <Insignia glifo={ferramenta.glifo} />
      <Text style={estilos.titulo}>{ferramenta.rotulo}</Text>
      <Text style={estilos.atalhoPergunta}>{ferramenta.pergunta}</Text>
      <Cartao tom="aviso">
        <Text style={estilos.avisoTitulo}>Em construção</Text>
        <Text style={estilos.atalhoPergunta}>
          Esta ferramenta ainda não está pronta. Nenhum número é mostrado aqui até
          ela estar ligada aos dados de verdade.
        </Text>
      </Cartao>
      <Rotulo style={estilos.secao}>Vai mostrar</Rotulo>
      {ferramenta.vaiMostrar.map((linha) => (
        <Text key={linha} style={estilos.item}>
          • {linha}
        </Text>
      ))}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flex: 1 },
  barra: {
    flexDirection: 'row',
    backgroundColor: cores.superficie,
    borderTopWidth: 1,
    borderTopColor: cores.borda,
  },
  aba: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56, gap: 2 },
  abaGlifo: { color: cores.textoFraquissimo, fontSize: 20 },
  abaRotulo: { color: cores.textoFraquissimo, fontSize: 11, fontWeight: '700' },
  abaAcesa: { color: cores.acento },
  hub: { gap: 10, marginTop: 14 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  atalho: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: 6,
    padding: 14,
    minHeight: 120,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
  },
  atalhoNome: { color: cores.texto, fontSize: 16, fontWeight: '800' },
  atalhoPergunta: { color: cores.textoFraco, fontSize: 13, lineHeight: 19 },
  rolagem: { padding: 20, gap: 10 },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '900' },
  secao: { marginTop: 14 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 64,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
  },
  linhaTexto: { flex: 1 },
  avisoTitulo: { color: cores.aviso, fontSize: 15, fontWeight: '800' },
  item: { color: cores.textoFraco, fontSize: 14, lineHeight: 22 },
});
