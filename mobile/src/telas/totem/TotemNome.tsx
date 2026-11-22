import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { temaTotem } from '../../totem/tema';
import { TecladoNomeTotem } from './TecladoNomeTotem';

const MAX_NOME = 40;

type Props = {
  loja: string;
  nomeInicial: string;
  aoAvancar: (nome: string) => void;
  aoInteragir: () => void;
  aoPedirSaida: () => void;
};

function acrescentarCaractere(atual: string, caractere: string): string {
  if (atual.length >= MAX_NOME) return atual;
  if (caractere === ' ') {
    if (atual.length === 0 || atual.endsWith(' ')) return atual;
    return `${atual} `;
  }
  const inicioDePalavra = atual.length === 0 || atual.endsWith(' ');
  const letra = inicioDePalavra ? caractere.toUpperCase() : caractere.toLowerCase();
  return `${atual}${letra}`;
}

export function TotemNome({ loja, nomeInicial, aoAvancar, aoInteragir, aoPedirSaida }: Props) {
  const [nome, setNome] = useState(nomeInicial);
  const [tecladoAberto, setTecladoAberto] = useState(false);
  const nomeLimpo = nome.trim();

  function continuar() {
    aoInteragir();
    if (!nomeLimpo) return;
    aoAvancar(nomeLimpo);
  }

  function abrirTeclado() {
    aoInteragir();
    setTecladoAberto(true);
  }

  function digitar(caractere: string) {
    aoInteragir();
    setNome((atual) => acrescentarCaractere(atual, caractere));
  }

  function apagar() {
    aoInteragir();
    setNome((atual) => atual.slice(0, -1));
  }

  function limpar() {
    aoInteragir();
    setNome('');
  }

  return (
    <View style={estilos.tela} onTouchStart={aoInteragir}>
      <Pressable
        accessibilityLabel="Área administrativa"
        delayLongPress={5000}
        onLongPress={aoPedirSaida}
        style={estilos.cantoSecreto}
      />

      {/* Metade superior: centraliza o cartão sem nunca encostar ou cortar no topo */}
      <View style={[estilos.zonaCartao, tecladoAberto && estilos.zonaCartaoComTeclado]}>
        <View style={[estilos.cartao, tecladoAberto && estilos.cartaoCompacto]}>
          <View style={[estilos.seloMarca, tecladoAberto && estilos.seloMarcaCompacto]}>
            <Text style={[estilos.textoSelo, tecladoAberto && estilos.textoSeloCompacto]}>
              {loja}
            </Text>
          </View>

          <Text style={[estilos.titulo, tecladoAberto && estilos.tituloCompacto]}>
            Qual é o seu nome?
          </Text>

          {!tecladoAberto ? (
            <Text style={estilos.subtitulo}>
              Vamos usar seu nome para chamar o seu pedido com carinho.
            </Text>
          ) : null}

          <View style={[estilos.linhaEntrada, tecladoAberto && estilos.linhaEntradaCompacta]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Digite seu nome"
              accessibilityValue={{ text: nome }}
              onPress={abrirTeclado}
              style={[
                estilos.campo,
                tecladoAberto && estilos.campoAtivo,
                tecladoAberto && estilos.campoFlex,
              ]}
            >
              {nome ? (
                <Text style={estilos.textoCampo} numberOfLines={1}>
                  {nome}
                  {tecladoAberto ? <Text style={estilos.cursor}>|</Text> : null}
                </Text>
              ) : (
                <Text style={estilos.placeholderCampo} numberOfLines={1}>
                  {tecladoAberto ? 'Toque nas letras abaixo' : 'Toque aqui para digitar seu nome'}
                </Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continuar"
              disabled={!nomeLimpo}
              onPress={continuar}
              style={[
                estilos.botao,
                tecladoAberto && estilos.botaoCompacto,
                !nomeLimpo && estilos.botaoDesligado,
              ]}
            >
              <Text style={estilos.textoBotao}>Continuar →</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Metade inferior (~46% da tela): teclado próprio proporcional com teclas grandes */}
      {tecladoAberto ? (
        <View style={estilos.zonaTeclado}>
          <TecladoNomeTotem
            aoDigitar={digitar}
            aoApagar={apagar}
            aoLimpar={limpar}
            aoFechar={() => {
              aoInteragir();
              setTecladoAberto(false);
            }}
            podeLimpar={nome.length > 0}
          />
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: temaTotem.fundo,
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 16,
  },
  cantoSecreto: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 96,
    height: 96,
    zIndex: 10,
  },
  zonaCartao: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 24,
  },
  zonaCartaoComTeclado: {
    flex: 52,
    paddingBottom: 0,
  },
  zonaTeclado: {
    flex: 48,
    width: '100%',
    alignItems: 'center',
  },
  cartao: {
    width: '100%',
    maxWidth: 740,
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    padding: 36,
    alignItems: 'center',
    gap: 18,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  cartaoCompacto: {
    maxWidth: 1180,
    paddingVertical: 18,
    paddingHorizontal: 28,
    gap: 12,
  },
  seloMarca: {
    backgroundColor: temaTotem.laranjaSuave,
    borderColor: temaTotem.laranja,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
  },
  seloMarcaCompacto: {
    paddingHorizontal: 16,
    paddingVertical: 5,
  },
  textoSelo: {
    color: temaTotem.roxoEscuro,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  textoSeloCompacto: {
    fontSize: 15,
  },
  titulo: {
    color: temaTotem.texto,
    fontSize: 38,
    fontWeight: '900',
    textAlign: 'center',
  },
  tituloCompacto: {
    fontSize: 28,
  },
  subtitulo: {
    color: temaTotem.textoSecundario,
    fontSize: 19,
    textAlign: 'center',
    lineHeight: 26,
  },
  linhaEntrada: {
    width: '100%',
    gap: 16,
  },
  linhaEntradaCompacta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  campo: {
    width: '100%',
    minHeight: 76,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: temaTotem.roxo,
    backgroundColor: temaTotem.fundo,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campoAtivo: {
    borderWidth: 3,
    backgroundColor: temaTotem.roxoSuave,
  },
  campoFlex: {
    flex: 1,
    width: undefined,
  },
  textoCampo: {
    fontSize: 28,
    fontWeight: '800',
    color: temaTotem.texto,
    textAlign: 'center',
  },
  cursor: {
    color: temaTotem.roxo,
    fontWeight: '900',
  },
  placeholderCampo: {
    fontSize: 22,
    fontWeight: '600',
    color: temaTotem.textoFraco,
    textAlign: 'center',
  },
  botao: {
    width: '100%',
    minHeight: 74,
    borderRadius: 18,
    backgroundColor: temaTotem.roxo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoCompacto: {
    width: 'auto',
    minWidth: 240,
    paddingHorizontal: 28,
  },
  botaoDesligado: {
    opacity: 0.35,
  },
  textoBotao: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
});
