/**
 * A primeira tela da vida do aparelho: apontar para o QR do caixa.
 *
 * Duas portas, e a segunda é o ponto do desenho: câmera negada, lente
 * quebrada ou tela do PDV riscada não podem deixar um celular inútil no meio
 * do salão. Por isso "Digitar à mão" fica visível o tempo todo, e não escondido
 * atrás de um erro.
 *
 * A senha da loja é pedida aqui, uma vez, e guardada com o token (ver
 * `pareamento.ts`). O pareamento só é dado por concluído depois de o `saude`
 * responder: gravar credencial que nunca foi testada só adiaria a descoberta
 * do erro para o primeiro pedido, que é o pior momento possível.
 */

import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cores } from '../cores';
import { FalhaDoNucleo, saude } from '../nucleo';
import { Credenciais, lerEnderecoDigitado, lerQr } from '../pareamento';
import { Botao, Campo, Cartao, batida } from '../ui';

type Props = {
  aoParear: (credenciais: Credenciais, loja: string) => void;
};

type Modo = 'camera' | 'digitar';

export function PareamentoTela({ aoParear }: Props) {
  const [modo, setModo] = useState<Modo>('camera');
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [erro, setErro] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(false);

  // O que o QR trouxe, esperando a senha. A senha não vem no código: ela é da
  // loja e é digitada por quem está autorizado a pôr o celular em campo.
  const [pendente, setPendente] = useState<{ url: string; token: string } | null>(null);
  const [senha, setSenha] = useState('');

  // Os campos da porta manual.
  const [urlDigitada, setUrlDigitada] = useState('');
  const [tokenDigitado, setTokenDigitado] = useState('');

  async function concluir(url: string, token: string, senhaDigitada: string) {
    setErro(null);
    setConferindo(true);
    try {
      const resposta = await saude(url);
      if (!resposta.pareado) {
        // O contrato prevê exatamente este caso: PDV sem token nenhum gravado.
        // Dizer "senha inválida" aqui mandaria o garçom procurar o problema no
        // lugar errado.
        setErro('O caixa ainda não tem um código de pareamento. Peça para gerar um no PDV.');
        return;
      }
      aoParear({ conexao: { url, token }, senha: senhaDigitada }, resposta.loja);
    } catch (falha) {
      setErro(
        falha instanceof FalhaDoNucleo
          ? falha.message
          : 'Não foi possível falar com o caixa.',
      );
    } finally {
      setConferindo(false);
    }
  }

  function aoLerCodigo(conteudo: string) {
    if (pendente || conferindo) return; // a câmera dispara muitas vezes por segundo
    const lido = lerQr(conteudo);
    if (!lido) {
      setErro('Este código não é o do caixa. Aponte para o QR da tela de Configurações.');
      return;
    }
    setErro(null);
    batida('sucesso');
    setPendente(lido);
  }

  function confirmarDigitado() {
    const url = lerEnderecoDigitado(urlDigitada);
    if (!url) {
      setErro('Digite o endereço que aparece embaixo do QR, no PDV.');
      return;
    }
    if (!tokenDigitado.trim()) {
      setErro('Digite o código que aparece embaixo do endereço, no PDV.');
      return;
    }
    setPendente({ url, token: tokenDigitado.trim() });
  }

  // ------------------------------------------------------------------
  // Terceiro passo: a senha da loja, para os dois caminhos
  // ------------------------------------------------------------------
  if (pendente) {
    return (
      <KeyboardAvoidingView
        style={estilos.tela}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={estilos.conteudo}>
          <Text style={estilos.titulo}>Senha da loja</Text>
          <Text style={estilos.ajuda}>
            É a Senha de Login usada no PDV. Ela fica guardada neste aparelho, para o
            atendimento não parar a cada pedido.
          </Text>
          <Cartao tom="marca">
            <Text style={estilos.endereco}>{pendente.url}</Text>
          </Cartao>

          <Campo
            value={senha}
            onChangeText={setSenha}
            placeholder="Senha de Login"
            secureTextEntry
            keyboardType="number-pad"
            autoFocus
          />

          {erro ? (
            <Cartao tom="perigo">
              <Text style={estilos.erro}>{erro}</Text>
            </Cartao>
          ) : null}

          <Botao
            rotulo="Conectar ao caixa"
            desligado={!senha}
            ocupado={conferindo}
            aoTocar={() => void concluir(pendente.url, pendente.token, senha)}
          />
          <Botao
            rotulo="Voltar"
            variante="link"
            aoTocar={() => {
              setPendente(null);
              setSenha('');
              setErro(null);
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ------------------------------------------------------------------
  // Porta 2: digitar à mão
  // ------------------------------------------------------------------
  if (modo === 'digitar') {
    return (
      <KeyboardAvoidingView
        style={estilos.tela}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={estilos.conteudo}>
          <Text style={estilos.titulo}>Digitar à mão</Text>
          <Text style={estilos.ajuda}>
            No PDV, em Configurações → Atendimento pelo Celular, o endereço e o código
            aparecem escritos embaixo do QR.
          </Text>

          <Campo
            value={urlDigitada}
            onChangeText={setUrlDigitada}
            placeholder="192.168.0.12:8000"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Campo
            style={estilos.campoLongo}
            value={tokenDigitado}
            onChangeText={setTokenDigitado}
            placeholder="Código do pareamento"
            autoCapitalize="none"
            autoCorrect={false}
            multiline
          />

          {erro ? (
            <Cartao tom="perigo">
              <Text style={estilos.erro}>{erro}</Text>
            </Cartao>
          ) : null}

          <Botao rotulo="Continuar" aoTocar={confirmarDigitado} />
          <Botao
            rotulo="Usar a câmera"
            variante="link"
            aoTocar={() => {
              setModo('camera');
              setErro(null);
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ------------------------------------------------------------------
  // Porta 1: a câmera
  // ------------------------------------------------------------------
  return (
    <View style={estilos.tela}>
      <View style={estilos.conteudo}>
        <Text style={estilos.titulo}>Conectar ao caixa</Text>
        <Text style={estilos.ajuda}>
          Aponte para o QR que está no PDV, em Configurações → Atendimento pelo Celular.
        </Text>
      </View>

      <View style={estilos.visor}>
        {permissao?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => aoLerCodigo(data)}
          />
        ) : null}
        {permissao?.granted ? (
          <View pointerEvents="none" style={estilos.mira} />
        ) : (
          <View style={estilos.visorVazio}>
            <Text style={estilos.ajuda}>
              {permissao?.canAskAgain === false
                ? 'A câmera está bloqueada para este aplicativo. Use "Digitar à mão" ou libere a câmera nas configurações do celular.'
                : 'Para ler o código, o aplicativo precisa da câmera.'}
            </Text>
            {permissao?.canAskAgain !== false ? (
              <Botao rotulo="Liberar câmera" aoTocar={() => void pedirPermissao()} />
            ) : null}
          </View>
        )}
      </View>

      <View style={estilos.conteudo}>
        {erro ? (
          <Cartao tom="perigo">
            <Text style={estilos.erro}>{erro}</Text>
          </Cartao>
        ) : null}
        <Botao
          rotulo="Digitar à mão"
          variante="secundario"
          aoTocar={() => {
            setModo('digitar');
            setErro(null);
          }}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 24, gap: 12 },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '900' },
  ajuda: { color: cores.textoFraco, fontSize: 15, lineHeight: 21 },
  endereco: { color: cores.acento, fontSize: 14 },
  visor: {
    flex: 1,
    margin: 24,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  mira: {
    position: 'absolute',
    alignSelf: 'center',
    top: '22%',
    width: '62%',
    aspectRatio: 1,
    borderWidth: 3,
    borderColor: cores.acento,
    borderRadius: 20,
    opacity: 0.85,
  },
  visorVazio: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  campoLongo: { minHeight: 90, textAlignVertical: 'top' },
  erro: { color: cores.perigo, fontSize: 15, lineHeight: 21 },
});
