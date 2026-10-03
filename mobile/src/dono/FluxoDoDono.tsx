/**
 * O fluxo do dono, inteiro: configuração → login → leitura.
 *
 * **Por que é um componente e não mais estados no `App.tsx`.** O `App.tsx`
 * manda no fluxo do atendente, que é uma linha reta de quatro telas e não
 * conhece Firebase nenhum. O que o dono precisa (ler configuração, subir SDK,
 * observar sessão, resolver vínculo, consultar) é um ciclo de vida próprio, com
 * dependência própria. Mantê-lo aqui conserva a cerca que a Fase 1 pôs no lado
 * do Python e que vale igual aqui: **quem lança pedido na mesa não atravessa o
 * código da nuvem.**
 *
 * **A sessão manda na tela, não o resultado do login.** O SDK restaura a
 * sessão guardada do AsyncStorage depois de a tela já estar montada; quem
 * decide entre login e início é o `observarSessao`.
 */

import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { cores } from '../cores';
import { DonoInicioTela, EstadoDoInicio } from '../telas/DonoInicioTela';
import { DonoLoginTela } from '../telas/DonoLoginTela';
import { configuracaoDoApp } from './configuracao';
import { Ligacao, ligar } from './firebase';
import { ResumoDoEspelho, resumoDoEspelho, vinculoDoDono, mensagemDoErroDaNuvem } from './nuvem';
import { DonoLogado, entrar, observarSessao, sair } from './sessao';

type Props = {
  /** Volta à porta de entrada — e esquece que este aparelho era do dono. */
  aoVoltar: () => void;
};

export function FluxoDoDono({ aoVoltar }: Props) {
  const leitura = configuracaoDoApp();
  // Sobe o SDK na primeira renderização deste componente, e só aqui: é a
  // primeira coisa que o papel "dono" faz e a única que o papel "atendente"
  // nunca faz. O inicializador preguiçoso do `useState` e não um `useEffect`
  // porque efeito que chama `setState` em seguida renderiza duas vezes e
  // deixaria a tela de login piscar antes de haver o que mostrar.
  const [ligacao] = useState<Ligacao | null>(() =>
    leitura.ok ? ligar(leitura.configuracao) : null,
  );
  const [dono, setDono] = useState<DonoLogado | null>(null);
  /** `true` até o SDK dizer se havia sessão guardada. */
  const [restaurando, setRestaurando] = useState(leitura.ok);
  const [estado, setEstado] = useState<EstadoDoInicio>({ nome: 'carregando' });

  // Não marca `carregando` aqui, de propósito: o estado já nasce assim, e quem
  // recarrega a pedido marca antes de chamar.
  const carregar = useCallback(
    async (banco: Ligacao['banco'], uid: string) => {
      const vinculo = await vinculoDoDono(banco, uid);
      if (!vinculo.ok) {
        setEstado({ nome: 'erro', mensagem: vinculo.mensagem });
        return;
      }
      try {
        const resumo: ResumoDoEspelho = await resumoDoEspelho(banco, vinculo.restauranteId);
        setEstado({ nome: 'pronto', restauranteId: vinculo.restauranteId, resumo });
      } catch (erro) {
        setEstado({ nome: 'erro', mensagem: mensagemDoErroDaNuvem(erro) });
      }
    },
    [],
  );

  // Um efeito só, e ele faz o que efeito serve para fazer: assina um sistema de
  // fora (o Auth) e reage no retorno de chamada. A carga da nuvem acontece
  // AQUI, quando a sessão fica conhecida, e não num segundo efeito que observa
  // o estado que este acabou de escrever — sessão nova é exatamente o momento
  // de ler, e ler em cascata depois de renderizar seria o mesmo trabalho uma
  // renderização mais tarde.
  useEffect(() => {
    if (ligacao === null) return;
    return observarSessao(ligacao.auth, (quem) => {
      setDono(quem);
      setRestaurando(false);
      if (quem !== null) void carregar(ligacao.banco, quem.uid);
      else setEstado({ nome: 'carregando' });
    });
  }, [ligacao, carregar]);

  if (restaurando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator color={cores.acento} size="large" />
      </View>
    );
  }

  if (dono === null || ligacao === null) {
    return (
      <DonoLoginTela
        faltandoNaConfiguracao={leitura.ok ? null : leitura.faltando}
        aoEntrar={async (email, senha) => {
          if (ligacao === null) return 'A ligação com o Firebase não subiu.';
          const resultado = await entrar(ligacao.auth, email, senha);
          return resultado.ok ? null : resultado.mensagem;
        }}
        aoVoltar={aoVoltar}
      />
    );
  }

  return (
    <DonoInicioTela
      email={dono.email}
      estado={estado}
      aoRecarregar={() => {
        setEstado({ nome: 'carregando' });
        void carregar(ligacao.banco, dono.uid);
      }}
      aoSair={async () => {
        await sair(ligacao.auth);
        // O `observarSessao` já derruba a tela para o login; voltar à porta de
        // entrada é o que faz o aparelho deixar de ser "do dono" — senão a
        // próxima abertura cairia num login que ninguém pediu.
        aoVoltar();
      }}
    />
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
