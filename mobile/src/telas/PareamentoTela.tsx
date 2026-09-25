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
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { cores } from '../cores';
import { FalhaDoNucleo, saude } from '../nucleo';
import { Credenciais, lerEnderecoDigitado, lerQr } from '../pareamento';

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
          <Text style={estilos.endereco}>{pendente.url}</Text>

          <TextInput
            style={estilos.campo}
            value={senha}
            onChangeText={setSenha}
            placeholder="Senha de Login"
            placeholderTextColor={cores.textoFraquissimo}
            secureTextEntry
            keyboardType="number-pad"
            autoFocus
          />

          {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

          <Pressable
            style={[estilos.botao, (!senha || conferindo) && estilos.botaoDesligado]}
            disabled={!senha || conferindo}
            onPress={() => concluir(pendente.url, pendente.token, senha)}
          >
            {conferindo ? (
              <ActivityIndicator color={cores.acentoTexto} />
            ) : (
              <Text style={estilos.botaoTexto}>Conectar ao caixa</Text>
            )}
          </Pressable>

          <Pressable onPress={() => { setPendente(null); setSenha(''); setErro(null); }}>
            <Text style={estilos.link}>Voltar</Text>
          </Pressable>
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

          <TextInput
            style={estilos.campo}
            value={urlDigitada}
            onChangeText={setUrlDigitada}
            placeholder="192.168.0.12:8000"
            placeholderTextColor={cores.textoFraquissimo}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <TextInput
            style={[estilos.campo, estilos.campoLongo]}
            value={tokenDigitado}
            onChangeText={setTokenDigitado}
            placeholder="Código do pareamento"
            placeholderTextColor={cores.textoFraquissimo}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
          />

          {erro ? <Text style={estilos.erro}>{erro}</Text> : null}

          <Pressable style={estilos.botao} onPress={confirmarDigitado}>
            <Text style={estilos.botaoTexto}>Continuar</Text>
          </Pressable>
          <Pressable onPress={() => { setModo('camera'); setErro(null); }}>
            <Text style={estilos.link}>Usar a câmera</Text>
          </Pressable>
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
        ) : (
          <View style={estilos.visorVazio}>
            <Text style={estilos.ajuda}>
              {permissao?.canAskAgain === false
                ? 'A câmera está bloqueada para este aplicativo. Use "Digitar à mão" ou libere a câmera nas configurações do celular.'
                : 'Para ler o código, o aplicativo precisa da câmera.'}
            </Text>
            {permissao?.canAskAgain !== false ? (
              <Pressable style={estilos.botao} onPress={() => pedirPermissao()}>
                <Text style={estilos.botaoTexto}>Liberar câmera</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>

      <View style={estilos.conteudo}>
        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
        <Pressable onPress={() => { setModo('digitar'); setErro(null); }}>
          <Text style={estilos.link}>Digitar à mão</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 24, gap: 12 },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '800' },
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
  visorVazio: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  campo: {
    backgroundColor: cores.superficie2,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
    padding: 16,
    color: cores.texto,
    fontSize: 17,
  },
  campoLongo: { minHeight: 90, textAlignVertical: 'top' },
  botao: {
    backgroundColor: cores.acento,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  botaoDesligado: { opacity: 0.4 },
  botaoTexto: { color: cores.acentoTexto, fontSize: 17, fontWeight: '800' },
  link: { color: cores.acento, fontSize: 16, textAlign: 'center', padding: 12 },
  erro: { color: cores.perigo, fontSize: 15, lineHeight: 21 },
});
