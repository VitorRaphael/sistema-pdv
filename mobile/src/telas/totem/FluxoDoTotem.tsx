import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Cardapio, PedidoTotemAceito, PreviaTotem } from '../../contrato';
import { Conexao, FalhaDoNucleo } from '../../nucleo';
import {
  cardapio as buscarCardapio,
  criarPedido,
  fotosDoCardapio,
  previa as buscarPrevia,
  sair as validarSaida,
  saude as consultarSaude,
} from '../../totem/api';
import {
  ItemDoCarrinho,
  adicionarItem,
  alterarQuantidade,
  definirObservacao,
  limparCarrinho,
  paraItensDoPedido,
} from '../../totem/carrinho';
import { criarEnvioDoTotem } from '../../totem/envio';
import {
  INATIVIDADE_CARDAPIO_MS,
  INATIVIDADE_CONFIRMADO_MS,
  INATIVIDADE_SAIDA_MS,
  POLL_SAUDE_FECHADO_MS,
  criarRelogioDeInatividade,
} from '../../totem/inatividade';
import { ativarQuiosque, desativarQuiosque } from '../../totem/quiosque';
import { TipoConsumoTotem, temaTotem } from '../../totem/tema';
import { TotemCardapio } from './TotemCardapio';
import { TotemConfirmado } from './TotemConfirmado';
import { TotemConsumo } from './TotemConsumo';
import { TotemFechado } from './TotemFechado';
import { TotemNome } from './TotemNome';
import { TotemRevisao } from './TotemRevisao';
import { TotemSaida } from './TotemSaida';

type Props = {
  conexao: Conexao;
  lojaInicial: string;
  aoFalhar: (falha: FalhaDoNucleo) => void;
  aoSair: () => void;
};

type EstadoBase =
  | { nome: 'carregando' }
  | { nome: 'fechado' }
  | { nome: 'nome' }
  | { nome: 'consumo' }
  | { nome: 'cardapio' }
  | { nome: 'revisao'; previa: PreviaTotem }
  | { nome: 'enviando'; previa: PreviaTotem }
  | { nome: 'confirmado'; aceito: PedidoTotemAceito };

type Estado = EstadoBase | { nome: 'saida'; anterior: EstadoBase };

function ehSemCaixaAberto(falha: unknown): boolean {
  return (
    falha instanceof FalhaDoNucleo &&
    falha.codigo === 'REGRA' &&
    /caixa aberto/i.test(falha.message)
  );
}

export function FluxoDoTotem({ conexao, lojaInicial, aoFalhar, aoSair }: Props) {
  const [loja, setLoja] = useState(lojaInicial);
  const [estado, setEstado] = useState<Estado>({ nome: 'carregando' });
  const [menu, setMenu] = useState<Cardapio | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [nomeCliente, setNomeCliente] = useState('');
  const [tipoConsumo, setTipoConsumo] = useState<TipoConsumoTotem>('LOCAL');
  const [carrinho, setCarrinho] = useState<ItemDoCarrinho[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [carregandoPrevia, setCarregandoPrevia] = useState(false);
  const [verificandoSaida, setVerificandoSaida] = useState(false);
  const [erroSaida, setErroSaida] = useState<string | null>(null);
  const [sessao, setSessao] = useState(0);

  const envioRef = useRef(criarEnvioDoTotem());
  const fotosCarregadasRef = useRef(false);

  const voltarAoInicio = useCallback(() => {
    setNomeCliente('');
    setTipoConsumo('LOCAL');
    setCarrinho(limparCarrinho());
    setErro(null);
    envioRef.current.novoPedido();
    setSessao((n) => n + 1);
    setEstado({ nome: 'nome' });
  }, []);

  const carregarCardapio = useCallback(async () => {
    try {
      const resposta = await buscarCardapio(conexao);
      setMenu(resposta);
      if (!fotosCarregadasRef.current) {
        fotosCarregadasRef.current = true;
        fotosDoCardapio(conexao)
          .then((res) => setFotos(res.fotos))
          .catch(() => {
            // Fotos são enfeite: falha não impede o totem de vender.
          });
      }
      setEstado({ nome: 'nome' });
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo && (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO')) {
        aoFalhar(falha);
        return;
      }
      setEstado({ nome: 'fechado' });
    }
  }, [conexao, aoFalhar]);

  // Modo quiosque: tela acesa, imersivo e paisagem enquanto o totem estiver ativo.
  useEffect(() => {
    void ativarQuiosque();
    return () => {
      void desativarQuiosque();
    };
  }, []);

  // Abertura: consulta /saude para saber se o caixa está aberto.
  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const s = await consultarSaude(conexao.url);
        if (!ativo) return;
        if (s.loja) setLoja(s.loja);
        if (s.caixa_aberto === false) {
          setEstado({ nome: 'fechado' });
          return;
        }
        await carregarCardapio();
      } catch (falha) {
        if (!ativo) return;
        if (falha instanceof FalhaDoNucleo && falha.codigo === 'APP_VELHO') {
          aoFalhar(falha);
          return;
        }
        setEstado({ nome: 'fechado' });
      }
    })();
    return () => {
      ativo = false;
    };
  }, [conexao.url, carregarCardapio, aoFalhar]);

  // Em FECHADO: faz poll de /saude a cada 15 s.
  useEffect(() => {
    if (estado.nome !== 'fechado') return;
    const timer = setInterval(() => {
      consultarSaude(conexao.url)
        .then((s) => {
          if (s.loja) setLoja(s.loja);
          if (s.caixa_aberto) {
            void carregarCardapio();
          }
        })
        .catch(() => {
          // Sem rede: continua em FECHADO tentando no próximo ciclo.
        });
    }, POLL_SAUDE_FECHADO_MS);
    return () => clearInterval(timer);
  }, [estado.nome, conexao.url, carregarCardapio]);

  // Relógio de inatividade: 90 s em nome/consumo/cardápio/revisão, 20 s em confirmado e saída.
  const relogioRef = useRef<ReturnType<typeof criarRelogioDeInatividade> | null>(null);
  useEffect(() => {
    relogioRef.current?.parar();
    if (
      estado.nome === 'nome' ||
      estado.nome === 'consumo' ||
      estado.nome === 'cardapio' ||
      estado.nome === 'revisao'
    ) {
      const relogio = criarRelogioDeInatividade(INATIVIDADE_CARDAPIO_MS, voltarAoInicio);
      relogioRef.current = relogio;
      relogio.reiniciar();
      return () => relogio.parar();
    }
    if (estado.nome === 'confirmado') {
      const relogio = criarRelogioDeInatividade(INATIVIDADE_CONFIRMADO_MS, voltarAoInicio);
      relogioRef.current = relogio;
      relogio.reiniciar();
      return () => relogio.parar();
    }
    if (estado.nome === 'saida') {
      const anterior = estado.anterior;
      const relogio = criarRelogioDeInatividade(INATIVIDADE_SAIDA_MS, () => {
        setErroSaida(null);
        setEstado(anterior);
      });
      relogioRef.current = relogio;
      relogio.reiniciar();
      return () => relogio.parar();
    }
    return undefined;
  }, [estado, voltarAoInicio]);

  const registrarInteracao = useCallback(() => {
    relogioRef.current?.reiniciar();
  }, []);

  async function revisarPedido() {
    if (carrinho.length === 0 || carregandoPrevia) return;
    setErro(null);
    setCarregandoPrevia(true);
    try {
      const resposta = await buscarPrevia(conexao, paraItensDoPedido(carrinho));
      setEstado({ nome: 'revisao', previa: resposta });
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo && (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO')) {
        aoFalhar(falha);
        return;
      }
      if (ehSemCaixaAberto(falha)) {
        setCarrinho(limparCarrinho());
        envioRef.current.novoPedido();
        setEstado({ nome: 'fechado' });
        return;
      }
      setErro(falha instanceof FalhaDoNucleo ? falha.message : 'Não foi possível calcular o pedido.');
    } finally {
      setCarregandoPrevia(false);
    }
  }

  async function confirmarPedido(previaAtual: PreviaTotem) {
    setErro(null);
    setEstado({ nome: 'enviando', previa: previaAtual });
    const chave = envioRef.current.chaveDaTentativa();
    try {
      const aceito = await criarPedido(conexao, chave, paraItensDoPedido(carrinho), {
        nome_cliente: nomeCliente || undefined,
        tipo_consumo: tipoConsumo,
      });
      envioRef.current.novoPedido();
      setCarrinho(limparCarrinho());
      setEstado({ nome: 'confirmado', aceito });
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo && (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO')) {
        aoFalhar(falha);
        return;
      }
      if (ehSemCaixaAberto(falha)) {
        setCarrinho(limparCarrinho());
        envioRef.current.novoPedido();
        setEstado({ nome: 'fechado' });
        return;
      }
      // Erro de rede ou regra: mantém a MESMA chave em envioRef para reenvio seguro.
      setErro(
        falha instanceof FalhaDoNucleo
          ? falha.message
          : 'Não foi possível enviar o pedido. Tente novamente.',
      );
      setEstado({ nome: 'revisao', previa: previaAtual });
    }
  }

  async function confirmarSaida(senha: string) {
    setErroSaida(null);
    setVerificandoSaida(true);
    try {
      await validarSaida(conexao, senha);
      aoSair();
    } catch (falha) {
      if (falha instanceof FalhaDoNucleo && (falha.codigo === 'TOKEN' || falha.codigo === 'APP_VELHO')) {
        aoFalhar(falha);
        return;
      }
      setErroSaida(falha instanceof FalhaDoNucleo ? falha.message : 'Senha inválida.');
    } finally {
      setVerificandoSaida(false);
    }
  }

  function abrirSaida(anterior: EstadoBase) {
    setErroSaida(null);
    setEstado({ nome: 'saida', anterior });
  }

  if (estado.nome === 'carregando') {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator color={temaTotem.laranja} size="large" />
        <Text style={estilos.carregando}>Abrindo totem...</Text>
      </View>
    );
  }

  if (estado.nome === 'fechado') {
    return <TotemFechado loja={loja} aoPedirSaida={() => abrirSaida(estado)} />;
  }

  if (estado.nome === 'saida') {
    return (
      <TotemSaida
        erro={erroSaida}
        verificando={verificandoSaida}
        aoConfirmar={(senha) => void confirmarSaida(senha)}
        aoCancelar={() => {
          setErroSaida(null);
          setEstado(estado.anterior);
        }}
        aoInteragir={registrarInteracao}
      />
    );
  }

  if (estado.nome === 'nome') {
    return (
      <TotemNome
        key={sessao}
        loja={loja}
        nomeInicial={nomeCliente}
        aoAvancar={(nome) => {
          setNomeCliente(nome);
          setEstado({ nome: 'consumo' });
        }}
        aoInteragir={registrarInteracao}
        aoPedirSaida={() => abrirSaida(estado)}
      />
    );
  }

  if (estado.nome === 'consumo') {
    return (
      <TotemConsumo
        loja={loja}
        nomeCliente={nomeCliente}
        aoEscolher={(tipo) => {
          setTipoConsumo(tipo);
          setEstado({ nome: 'cardapio' });
        }}
        aoVoltar={() => setEstado({ nome: 'nome' })}
        aoInteragir={registrarInteracao}
        aoPedirSaida={() => abrirSaida(estado)}
      />
    );
  }

  if (estado.nome === 'confirmado') {
    return (
      <TotemConfirmado
        nomeCliente={nomeCliente}
        tipoConsumo={tipoConsumo}
        aceito={estado.aceito}
        aoNovoPedido={voltarAoInicio}
        aoPedirSaida={() => abrirSaida(estado)}
      />
    );
  }

  if (estado.nome === 'revisao' || estado.nome === 'enviando') {
    return (
      <TotemRevisao
        nomeCliente={nomeCliente}
        tipoConsumo={tipoConsumo}
        previa={estado.previa}
        enviando={estado.nome === 'enviando'}
        erro={erro}
        aoVoltar={() => {
          setErro(null);
          setEstado({ nome: 'cardapio' });
        }}
        aoConfirmar={() => void confirmarPedido(estado.previa)}
        aoInteragir={registrarInteracao}
        aoPedirSaida={() => abrirSaida(estado)}
      />
    );
  }

  if (!menu) {
    return <TotemFechado loja={loja} aoPedirSaida={() => abrirSaida({ nome: 'fechado' })} />;
  }

  return (
    <TotemCardapio
      loja={loja}
      nomeCliente={nomeCliente}
      tipoConsumo={tipoConsumo}
      cardapio={menu}
      fotos={fotos}
      carrinho={carrinho}
      erro={erro}
      carregandoPrevia={carregandoPrevia}
      aoAdicionar={(id) => {
        setErro(null);
        envioRef.current.novoPedido();
        setCarrinho((atual) => adicionarItem(atual, id));
      }}
      aoAlterarQuantidade={(indice, delta) => {
        setErro(null);
        envioRef.current.novoPedido();
        setCarrinho((atual) => alterarQuantidade(atual, indice, delta));
      }}
      aoMudarObservacao={(indice, texto) => {
        envioRef.current.novoPedido();
        setCarrinho((atual) => definirObservacao(atual, indice, texto));
      }}
      aoLimpar={() => {
        setErro(null);
        envioRef.current.novoPedido();
        setCarrinho(limparCarrinho());
      }}
      aoRevisar={() => void revisarPedido()}
      aoInteragir={registrarInteracao}
      aoPedirSaida={() => abrirSaida({ nome: 'cardapio' })}
    />
  );
}

const estilos = StyleSheet.create({
  centro: {
    flex: 1,
    backgroundColor: temaTotem.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  carregando: { color: temaTotem.textoSecundario, fontSize: 20, fontWeight: '700' },
});
