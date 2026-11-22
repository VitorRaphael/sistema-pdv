/**
 * O app do Projeto Turing — atendente (V2 Fase 2) e dono (V2 Fase 4).
 *
 * O fluxo do atendente é uma linha reta: parear → quem está atendendo → salão
 * → mesa → enviar → salão. Por isso a navegação é um estado e não uma biblioteca de rotas: são
 * quatro telas, ninguém digita URL num food truck, e cada peça a mais é
 * superfície para manter numa coisa que precisa abrir rápido no celular do
 * garçom. A Fase 4 acrescentou um papel, não um labirinto: o fluxo do dono
 * inteiro é um componente só (`FluxoDoDono`), com ciclo de vida próprio.
 *
 * **A porta de entrada não fica no caminho de quem já sabe quem é.** A ordem da
 * abertura é: papel guardado → pareamento → pergunta. O celular que pareou na
 * Fase 2 continua caindo direto no salão, sem um toque a mais; o do dono abre
 * na sessão dele. A pergunta aparece só no aparelho que não sabe quem é.
 *
 * O que este arquivo decide, e nenhuma tela decide sozinha:
 *
 * - **Token caído derruba o pareamento.** O dono gerar um QR novo é a
 *   ferramenta dele quando um celular some (contrato, "Pareamento"): quando
 *   qualquer tela toma 401 de token, o segredo guardado é apagado e o app volta
 *   para o QR. Deixar a tela mostrando "erro de autenticação" daria ao garçom
 *   um aparelho que parece funcionar e não lança nada.
 * - **App velho não insiste.** `versao_contrato` maior que a conhecida vira uma
 *   tela que só diz para atualizar — sem botão de tentar de novo, porque tentar
 *   de novo não vai resolver.
 * - **O QR lido pela câmera do celular entra como link.** O esquema
 *   `gestorcomercial` está no `app.json`; o `gestorcomercial://parear?...`
 *   chega pelo `getInitialURL` (app fechado) ou pelo evento `url` (app aberto)
 *   e vai para a tela do QR, que o conclui pelo mesmo caminho da câmera do app.
 *   Aparelho que já tem papel sempre pergunta antes, mostrando o endereço novo,
 *   mesmo papel inclusive: um QR falso lido pela câmera do celular não troca o
 *   caixa em silêncio. A câmera de dentro do app não pergunta.
 * - **Quem atende escolhe o próprio nome antes do salão** (B2.2). Depois de
 *   parear como atendente — e na abertura do aparelho que pareou antes desta
 *   versão e não tem escolha guardada — vem "Quem está atendendo?". A escolha
 *   fica no aparelho (`pareamento.ts`) e some junto com o pareamento; quem já
 *   escolheu abre direto no salão, sem um toque a mais. Totem e dono não
 *   passam por ela. Se o Núcleo recusa um pedido porque essa pessoa foi
 *   desativada ou excluída no PDV, a escolha é esquecida, a lista volta com a
 *   mensagem do Núcleo e o pedido anotado volta à mesa depois da nova escolha.
 */

import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
// `react-native-safe-area-context` e não o `SafeAreaView` do React Native, que
// está deprecado e avisa no console a cada abertura. Este vem dentro do Expo Go.
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { cores } from './src/cores';
// Só a paleta (objeto puro): o tema do dono não traz Firebase para o App.tsx.
import { cores as coresDoDono } from './src/dono/tema';
import { MesaDoSalao, PedidoAceito } from './src/contrato';
import { FluxoDoDono } from './src/dono/FluxoDoDono';
import { FalhaDoNucleo, saude } from './src/nucleo';
import { esquecerPapel, guardarPapel, papelGuardado } from './src/papel';
import {
  AtendenteEscolhido,
  Credenciais,
  apontaParaForaDaRede,
  atendenteGuardado,
  esquecer,
  esquecerAtendente,
  guardar,
  guardarAtendente,
  lerQr,
  recuperar,
} from './src/pareamento';
import { ContaTela } from './src/telas/ContaTela';
import { EntradaTela } from './src/telas/EntradaTela';
import { PareamentoTela } from './src/telas/PareamentoTela';
import { PagamentoTela } from './src/telas/PagamentoTela';
import { LinhaDoCarrinho, PedidoTela } from './src/telas/PedidoTela';
import { QuemSouTela } from './src/telas/QuemSouTela';
import { ResultadoTela } from './src/telas/ResultadoTela';
import { SalaoTela } from './src/telas/SalaoTela';
import { FluxoDoTotem } from './src/telas/totem/FluxoDoTotem';
import { temaTotem } from './src/totem/tema';
import { Botao } from './src/ui';

/** Como o aviso de troca de papel chama cada um. */
const NOME_DO_PAPEL = { atendente: 'atendente', totem: 'totem', dono: 'dono' } as const;

type Tela =
  | { nome: 'abrindo' }
  | { nome: 'entrada' }
  | { nome: 'dono' }
  | { nome: 'parear'; link?: { conteudo: string } }
  | { nome: 'totem' }
  | {
      nome: 'quem_sou';
      /** A mensagem do Núcleo quando quem atendia foi recusado num pedido. */
      aviso?: string;
      /** O pedido anotado que volta à mesa depois da nova escolha. */
      pendente?: { mesa: MesaDoSalao; carrinho: LinhaDoCarrinho[] };
    }
  | { nome: 'salao' }
  | { nome: 'pedido'; mesa: MesaDoSalao; carrinho?: LinhaDoCarrinho[] }
  | { nome: 'conta'; mesa: MesaDoSalao; comandaId: number }
  | { nome: 'pagamento'; mesa: MesaDoSalao; comandaId: number; avisoDaPreConta: string | null }
  | { nome: 'resultado'; mesa: MesaDoSalao; resultado: PedidoAceito }
  | { nome: 'app_velho'; mensagem: string };

export default function App() {
  const [tela, setTela] = useState<Tela>({ nome: 'abrindo' });
  const [credenciais, setCredenciais] = useState<Credenciais | null>(null);
  /** Quem está atendendo neste celular (B2.2). `null` = ainda não escolheu. */
  const [atendente, setAtendente] = useState<AtendenteEscolhido | null>(null);
  const [loja, setLoja] = useState('Caixa');
  /** Muda para pedir ao salão que releia — depois de enviar um pedido. */
  const [recarregarSalao, setRecarregarSalao] = useState(0);
  /** Link de pareamento recebido e ainda não tratado (pode chegar durante a abertura). */
  const [linkPendente, setLinkPendente] = useState<string | null>(null);

  // Na abertura: o papel guardado manda primeiro, depois o pareamento. O
  // `saude` aqui é só para pegar o nome da loja; se ele falhar, o salão mostra
  // o erro com o botão de recarregar, que é onde o garçom vai estar olhando
  // mesmo.
  useEffect(() => {
    (async () => {
      const papel = await papelGuardado();
      if (papel === 'dono') {
        setTela({ nome: 'dono' });
        return;
      }

      const guardadas = await recuperar();
      if (!guardadas) {
        // Nunca pareou e nunca escolheu papel: é aparelho novo, e a pergunta é
        // a tela certa. Quem já pareou e desapareou cai direto no QR, porque o
        // papel ("atendente" ou "totem") continua guardado.
        setTela({ nome: papel === 'atendente' || papel === 'totem' ? 'parear' : 'entrada' });
        return;
      }
      const papelEfetivo = guardadas.papel ?? papel;
      // O papel vai junto: é por ele que um link de outro papel pede confirmação.
      setCredenciais({ ...guardadas, papel: papelEfetivo === 'totem' ? 'totem' : 'atendente' });
      try {
        setLoja((await saude(guardadas.conexao.url)).loja);
      } catch {
        // Silêncio de propósito: o nome da loja é enfeite de cabeçalho.
      }
      if (papelEfetivo === 'totem') {
        setTela({ nome: 'totem' });
        return;
      }
      // Pareado antes da B2.2 (ou a escolha se perdeu): escolhe antes do salão.
      const escolhido = await atendenteGuardado();
      setAtendente(escolhido);
      setTela({ nome: escolhido ? 'salao' : 'quem_sou' });
    })();
  }, []);

  // O QR lido pela câmera do celular: com o app fechado, vem no
  // `getInitialURL`; com ele aberto, no evento `url`.
  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        if (url) setLinkPendente(url);
      })
      .catch(() => {
        // Sem link de entrada: abre como sempre.
      });
    const assinatura = Linking.addEventListener('url', ({ url }) => setLinkPendente(url));
    return () => assinatura.remove();
  }, []);

  // Só depois da abertura: é ela que diz se o aparelho já tem papel.
  useEffect(() => {
    if (!linkPendente || tela.nome === 'abrindo') return;
    setLinkPendente(null);
    const lido = lerQr(linkPendente);
    if (!lido) {
      // QR do sistema com endereço de fora da rede (um QR falso colado na
      // mesa): avisa e não muda nada. Outro link qualquer não é com o App.
      if (apontaParaForaDaRede(linkPendente)) {
        Alert.alert('Código recusado', 'Este código não aponta para um caixa da rede do food truck.');
      }
      return;
    }
    const conteudo = linkPendente;
    const abrirPareamento = () => setTela({ nome: 'parear', link: { conteudo } });
    const atual = tela.nome === 'dono' ? 'dono' : (credenciais?.papel ?? null);
    if (atual === null) {
      abrirPareamento();
      return;
    }
    // Já tem papel: pergunta sempre, mesmo papel inclusive, com o endereço à
    // vista. O link vem de fora do app, e um QR falso trocaria o caixa (para
    // onde iria a senha de cancelamento) sem ninguém ver.
    Alert.alert(
      `Trocar o caixa deste aparelho para ${lido.url.replace(/^http:\/\//i, '')}?`,
      atual === lido.papel
        ? 'Confirme só se o código foi lido na tela do PDV desta loja.'
        : `Este aparelho é do ${NOME_DO_PAPEL[atual]} e o código lido é do ${NOME_DO_PAPEL[lido.papel]}.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Trocar', onPress: abrirPareamento },
      ],
    );
  }, [linkPendente, tela.nome, credenciais]);

  const aoFalhar = useCallback(async (falha: FalhaDoNucleo) => {
    if (falha.codigo === 'APP_VELHO') {
      setTela({ nome: 'app_velho', mensagem: falha.message });
      return;
    }
    // Token: o pareamento acabou. Apagar o segredo é parte do tratamento —
    // guardar um token morto faria o app tentar de novo a cada abertura.
    await esquecer();
    setCredenciais(null);
    setAtendente(null);
    setTela({ nome: 'parear' });
  }, []);

  async function concluirPareamento(novas: Credenciais, nomeDaLoja: string) {
    const ehTotem = novas.papel === 'totem';
    await guardarPapel(ehTotem ? 'totem' : 'atendente');
    await guardar(novas);
    setCredenciais(novas);
    setLoja(nomeDaLoja);
    // `guardar` já apagou a escolha antiga: o caixa (e a equipe) pode ser outro.
    setAtendente(null);
    setTela({ nome: ehTotem ? 'totem' : 'quem_sou' });
  }

  /** O caminho de fuga: o ícone de sair do Salão (antes, um botão de rodapé em toda tela). */
  async function desconectar() {
    await esquecer();
    setCredenciais(null);
    setAtendente(null);
    setTela({ nome: 'parear' });
  }

  return (
    <SafeAreaProvider>
      {/* Todos os papéis (atendente, dono e totem) agora usam tema claro:
          os ícones da barra de status ficam escuros em todo o app. */}
      <SafeAreaView
        style={[
          estilos.raiz,
          tela.nome === 'dono' && estilos.raizDoDono,
          tela.nome === 'totem' && estilos.raizDoTotem,
        ]}
      >
        <StatusBar style="dark" hidden={tela.nome === 'totem'} />
        {tela.nome === 'abrindo' ? (
          <View style={estilos.centro}>
            <ActivityIndicator color={cores.acento} size="large" />
          </View>
        ) : null}

        {tela.nome === 'entrada' ? (
          <EntradaTela
            aoEscolherAtendente={async () => {
              await guardarPapel('atendente');
              setTela({ nome: 'parear' });
            }}
            aoEscolherDono={async () => {
              await guardarPapel('dono');
              setTela({ nome: 'dono' });
            }}
          />
        ) : null}

        {tela.nome === 'dono' ? (
          <FluxoDoDono
            aoVoltar={async () => {
              await esquecerPapel();
              setTela({ nome: 'entrada' });
            }}
          />
        ) : null}

        {tela.nome === 'parear' ? (
          <PareamentoTela aoParear={concluirPareamento} link={tela.link} />
        ) : null}

        {tela.nome === 'totem' && credenciais ? (
          <FluxoDoTotem
            conexao={credenciais.conexao}
            lojaInicial={loja}
            aoFalhar={aoFalhar}
            aoSair={async () => {
              await esquecer();
              await esquecerPapel();
              setCredenciais(null);
              setTela({ nome: 'parear' });
            }}
          />
        ) : null}

        {tela.nome === 'quem_sou' && credenciais ? (
          <QuemSouTela
            conexao={credenciais.conexao}
            loja={loja}
            atual={atendente}
            aviso={tela.aviso}
            pedidoEsperando={tela.pendente !== undefined}
            aoEscolher={async (escolhido) => {
              await guardarAtendente(escolhido);
              setAtendente(escolhido);
              setTela(
                tela.pendente
                  ? { nome: 'pedido', mesa: tela.pendente.mesa, carrinho: tela.pendente.carrinho }
                  : { nome: 'salao' },
              );
            }}
            aoFalhar={aoFalhar}
          />
        ) : null}

        {/* Sem escolha não há salão: se o caixa não responde, a saída daqui é o QR. */}
        {tela.nome === 'quem_sou' && credenciais ? (
          <Botao
            rotulo="Desconectar deste caixa"
            variante="link"
            style={estilos.desparear}
            aoTocar={desconectar}
          />
        ) : null}

        {tela.nome === 'salao' && credenciais && atendente ? (
          <SalaoTela
            conexao={credenciais.conexao}
            loja={loja}
            atendente={atendente.nome}
            aoTrocarAtendente={() => setTela({ nome: 'quem_sou' })}
            recarregarEm={recarregarSalao}
            // Mesa com conta aberta abre a CONTA (itens, "Adicionar itens", "Fechar
            // conta"); mesa livre vai direto ao cardápio abrir a conta.
            aoEscolherMesa={(mesa) =>
              setTela(
                mesa.comanda_id !== null
                  ? { nome: 'conta', mesa, comandaId: mesa.comanda_id }
                  : { nome: 'pedido', mesa },
              )
            }
            aoFalhar={aoFalhar}
            aoDesconectar={desconectar}
          />
        ) : null}

        {tela.nome === 'pedido' && credenciais && atendente ? (
          <PedidoTela
            conexao={credenciais.conexao}
            mesa={tela.mesa}
            funcionarioId={atendente.id}
            carrinhoInicial={tela.carrinho}
            aoAtendenteRecusado={async (mensagem, carrinho) => {
              // Quem estava guardado não vale mais: reabrir o app pergunta de novo.
              await esquecerAtendente();
              setAtendente(null);
              setTela({ nome: 'quem_sou', aviso: mensagem, pendente: { mesa: tela.mesa, carrinho } });
            }}
            // Quem veio da conta ("Adicionar itens") volta para ela; mesa sem
            // conta volta ao salão. Pedido anotado e não enviado nunca sai por
            // aqui em silêncio: o PedidoTela pergunta antes (regra do PDV).
            aoVoltar={() =>
              setTela(
                tela.mesa.comanda_id !== null
                  ? { nome: 'conta', mesa: tela.mesa, comandaId: tela.mesa.comanda_id }
                  : { nome: 'salao' },
              )
            }
            aoEnviar={(resultado) =>
              setTela({ nome: 'resultado', mesa: tela.mesa, resultado })
            }
            aoFalhar={aoFalhar}
            aoVerConta={() =>
              setTela({ nome: 'conta', mesa: tela.mesa, comandaId: tela.mesa.comanda_id ?? 0 })
            }
          />
        ) : null}

        {tela.nome === 'conta' && credenciais ? (
          <ContaTela
            conexao={credenciais.conexao}
            comandaId={tela.comandaId}
            numeroDaMesa={tela.mesa.numero}
            aoVoltar={() => {
              setRecarregarSalao((n) => n + 1);
              setTela({ nome: 'salao' });
            }}
            aoAdicionarItens={() => setTela({ nome: 'pedido', mesa: tela.mesa })}
            aoFecharConta={(avisoDaPreConta) =>
              setTela({ nome: 'pagamento', mesa: tela.mesa, comandaId: tela.comandaId, avisoDaPreConta })
            }
            aoMudar={(total) => {
              setRecarregarSalao((n) => n + 1);
              // O cabeçalho da mesa mostra o total: sem isto ele voltaria velho.
              setTela((atual) =>
                atual.nome === 'conta' ? { ...atual, mesa: { ...atual.mesa, total } } : atual,
              );
            }}
            aoCancelarConta={() => setTela({ nome: 'salao' })}
            aoFalhar={aoFalhar}
          />
        ) : null}

        {tela.nome === 'pagamento' && credenciais ? (
          <PagamentoTela
            conexao={credenciais.conexao}
            comandaId={tela.comandaId}
            numeroDaMesa={tela.mesa.numero}
            avisoDaPreConta={tela.avisoDaPreConta}
            aoVoltar={() => setTela({ nome: 'conta', mesa: tela.mesa, comandaId: tela.comandaId })}
            aoMudar={() => setRecarregarSalao((n) => n + 1)}
            aoConcluir={() => {
              setRecarregarSalao((n) => n + 1);
              setTela({ nome: 'salao' });
            }}
            aoFalhar={aoFalhar}
          />
        ) : null}

        {tela.nome === 'resultado' ? (
          <ResultadoTela
            resultado={tela.resultado}
            numeroDaMesa={tela.mesa.numero}
            aoVoltarAoSalao={() => {
              setRecarregarSalao((n) => n + 1);
              setTela({ nome: 'salao' });
            }}
            aoContinuarNaMesa={() =>
              // A mesa agora TEM conta aberta: o próximo pedido tem que ir pela
              // comanda, senão o Núcleo recusa com 409 (mesa e comanda juntas).
              setTela({
                nome: 'pedido',
                mesa: { ...tela.mesa, comanda_id: tela.resultado.comanda_id, status: 'OCUPADA', total: tela.resultado.total },
              })
            }
          />
        ) : null}

        {tela.nome === 'app_velho' ? (
          <View style={estilos.centro}>
            <Text style={estilos.titulo}>Atualize o aplicativo</Text>
            <Text style={estilos.texto}>{tela.mensagem}</Text>
          </View>
        ) : null}

        {/* Link de pareamento que não concluiu num aparelho já pareado: o
            pareamento antigo continua guardado e vale voltar para ele. */}
        {tela.nome === 'parear' && credenciais ? (
          <Botao
            rotulo="Voltar sem trocar"
            variante="link"
            style={estilos.desparear}
            aoTocar={() =>
              setTela({
                nome: credenciais.papel === 'totem' ? 'totem' : atendente ? 'salao' : 'quem_sou',
              })
            }
          />
        ) : null}

        {/* O caminho de volta de quem escolheu o papel errado. Só na tela do
            QR: depois de pareado, o caminho é o ícone de sair do Salão. */}
        {tela.nome === 'parear' && !credenciais ? (
          <Botao
            rotulo="Este aparelho não é do atendente"
            variante="link"
            style={estilos.desparear}
            aoTocar={async () => {
              await esquecerPapel();
              setTela({ nome: 'entrada' });
            }}
          />
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: cores.fundo },
  raizDoDono: { backgroundColor: coresDoDono.fundo },
  raizDoTotem: { backgroundColor: temaTotem.fundo },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  titulo: { color: cores.texto, fontSize: 24, fontWeight: '900' },
  texto: { color: cores.textoFraco, fontSize: 16, textAlign: 'center', lineHeight: 22 },
  desparear: { minHeight: 40 },
});
