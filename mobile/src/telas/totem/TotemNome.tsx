import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { temaTotem } from '../../totem/tema';
import { TecladoNomeTotem } from './TecladoNomeTotem';

const MAX_NOME = 40;
const LOGO_SCOOBY = require('../../../assets/scooby-logo.png');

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
          {tecladoAberto ? (
            <View style={estilos.cabecalhoCompacto}>
              <View style={estilos.caixaLogoCompacta}>
                <Image
                  source={LOGO_SCOOBY}
                  resizeMode="contain"
                  accessibilityLabel="Logo Scooby Lanches"
                  style={estilos.logoCompacta}
                />
              </View>
              <Text style={estilos.tituloCompacto}>Qual é o seu nome?</Text>
              <View style={estilos.seloMarcaCompacto}>
                <Text style={estilos.textoSeloCompacto}>{loja}</Text>
              </View>
            </View>
          ) : (
            <>
              <View style={estilos.caixaLogo}>
                <Image
                  source={LOGO_SCOOBY}
                  resizeMode="contain"
                  accessibilityLabel="Logo Scooby Lanches"
                  style={estilos.logo}
                />
              </View>

              <View style={estilos.seloMarca}>
                <Text style={estilos.textoSelo}>{loja}</Text>
              </View>

              <Text style={estilos.titulo}>Qual é o seu nome?</Text>

              <Text style={estilos.subtitulo}>
                Vamos usar seu nome para chamar o seu pedido com carinho.
              </Text>
            </>
          )}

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

      {/* Metade inferior (~54% da tela): teclado próprio largo e confortável */}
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
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 12,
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
    paddingHorizontal: 12,
  },
  zonaCartaoComTeclado: {
    flex: 44,
    paddingHorizontal: 0,
  },
  zonaTeclado: {
    flex: 56,
    width: '100%',
    alignItems: 'center',
  },
  cartao: {
    width: '100%',
    maxWidth: 740,
    backgroundColor: temaTotem.superficie,
    borderRadius: 28,
    paddingVertical: 30,
    paddingHorizontal: 36,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: temaTotem.borda,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  cartaoCompacto: {
    maxWidth: 1360,
    paddingVertical: 14,
    paddingHorizontal: 22,
    gap: 10,
  },
  cabecalhoCompacto: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  caixaLogo: {
    width: 92,
    height: 92,
    borderRadius: 20,
    backgroundColor: temaTotem.superficie,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 92,
    height: 92,
    borderRadius: 20,
  },
  caixaLogoCompacta: {
    width: 52,
    height: 52,
    borderRadius: 13,
    backgroundColor: temaTotem.superficie,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCompacta: {
    width: 52,
    height: 52,
    borderRadius: 13,
  },
  seloMarca: {
    backgroundColor: temaTotem.roxoSuave,
    borderColor: temaTotem.roxoBorda,
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 999,
  },
  seloMarcaCompacto: {
    backgroundColor: temaTotem.roxoSuave,
    borderColor: temaTotem.roxoBorda,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
  },
  textoSelo: {
    color: temaTotem.roxoEscuro,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  textoSeloCompacto: {
    color: temaTotem.roxoEscuro,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  titulo: {
    color: temaTotem.texto,
    fontSize: 36,
    fontWeight: '900',
    textAlign: 'center',
  },
  tituloCompacto: {
    color: temaTotem.texto,
    fontSize: 26,
    fontWeight: '900',
  },
  subtitulo: {
    color: temaTotem.textoSecundario,
    fontSize: 18,
    textAlign: 'center',
    lineHeight: 25,
  },
  linhaEntrada: {
    width: '100%',
    gap: 14,
    marginTop: 4,
  },
  linhaEntradaCompacta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 0,
  },
  campo: {
    width: '100%',
    minHeight: 72,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: temaTotem.laranjaBorda,
    backgroundColor: temaTotem.fundo,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campoAtivo: {
    minHeight: 64,
    borderWidth: 2.5,
    borderColor: temaTotem.laranja,
    backgroundColor: temaTotem.laranjaSuave,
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
    color: temaTotem.laranja,
    fontWeight: '900',
  },
  placeholderCampo: {
    fontSize: 21,
    fontWeight: '600',
    color: temaTotem.textoFraco,
    textAlign: 'center',
  },
  botao: {
    width: '100%',
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: temaTotem.laranja,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: temaTotem.laranjaEscuro,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  botaoCompacto: {
    width: 'auto',
    minHeight: 64,
    minWidth: 230,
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
