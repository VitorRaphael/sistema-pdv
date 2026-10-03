/**
 * O login do dono.
 *
 * Três coisas aqui não são enfeite:
 *
 * - **Sem "criar conta" e sem "esqueci a senha".** A conta nasce no console do
 *   Firebase (`docs/nuvem/configurar-firebase.md`). É isso que impede qualquer
 *   pessoa que instale o app de pedir acesso ao faturamento, e um botão de
 *   recuperação sem e-mail configurado no projeto falharia calado.
 * - **A configuração que falta é uma tela, não um erro.** Se o `app.json` deste
 *   build não tem a configuração do Firebase, não há login nenhum a tentar — e
 *   o que aparece diz qual campo falta, em vez de "não foi possível entrar".
 * - **O botão desliga enquanto entra.** Toque duplo num login lento manda duas
 *   requisições, e a segunda cai no limite de tentativas do Firebase.
 */

import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { cores } from '../cores';

type Props = {
  /** `null` quando o build está configurado; a lista do que falta quando não. */
  faltandoNaConfiguracao: string[] | null;
  /** Devolve a mensagem do erro, ou `null` quando entrou. */
  aoEntrar: (email: string, senha: string) => Promise<string | null>;
  aoVoltar: () => void;
};

export function DonoLoginTela({ faltandoNaConfiguracao, aoEntrar, aoVoltar }: Props) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const podeEntrar =
    !entrando && email.trim().length > 0 && senha.length > 0 && !faltandoNaConfiguracao;

  async function tentar() {
    if (!podeEntrar) return;
    setEntrando(true);
    setErro(null);
    const mensagem = await aoEntrar(email, senha);
    // `setEntrando(false)` mesmo quando deu certo: a tela só sai daqui quando o
    // observador da sessão avisa, e até lá o botão tem que parar de girar.
    setEntrando(false);
    if (mensagem !== null) setErro(mensagem);
  }

  if (faltandoNaConfiguracao) {
    return (
      <View style={estilos.tela}>
        <View style={estilos.centro}>
          <Text style={estilos.titulo}>Falta configurar o Firebase</Text>
          <Text style={estilos.texto}>
            Este aplicativo foi montado sem a configuração do app Web do
            Firebase, então não há onde entrar. Preencha em{' '}
            <Text style={estilos.mono}>app.json</Text> →{' '}
            <Text style={estilos.mono}>expo.extra.firebase</Text>:
          </Text>
          <Text style={estilos.mono}>{faltandoNaConfiguracao.join(', ')}</Text>
          <Text style={estilos.texto}>
            O passo a passo está em docs/nuvem/configurar-firebase.md. O caixa da
            loja não depende disto.
          </Text>
        </View>
        <Pressable onPress={aoVoltar}>
          <Text style={estilos.link}>Voltar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={estilos.tela}>
      <View style={estilos.centro}>
        <Text style={estilos.titulo}>Entrar como dono</Text>
        <Text style={estilos.texto}>
          A conta é a que está cadastrada no Firebase da loja.
        </Text>

        <TextInput
          style={estilos.campo}
          value={email}
          onChangeText={setEmail}
          placeholder="e-mail"
          placeholderTextColor={cores.textoFraquissimo}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          inputMode="email"
          editable={!entrando}
        />
        <TextInput
          style={estilos.campo}
          value={senha}
          onChangeText={setSenha}
          placeholder="senha"
          placeholderTextColor={cores.textoFraquissimo}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          editable={!entrando}
          onSubmitEditing={tentar}
          returnKeyType="go"
        />

        {erro ? <Text style={estilos.erro}>{erro}</Text> : null}
      </View>

      <View style={estilos.rodape}>
        <Pressable
          style={[estilos.botao, !podeEntrar ? estilos.botaoApagado : null]}
          onPress={tentar}
          disabled={!podeEntrar}
        >
          {entrando ? (
            <ActivityIndicator color={cores.acentoTexto} />
          ) : (
            <Text style={estilos.botaoTexto}>Entrar</Text>
          )}
        </Pressable>
        <Pressable onPress={aoVoltar} disabled={entrando}>
          <Text style={estilos.link}>Voltar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, justifyContent: 'space-between' },
  centro: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '800' },
  texto: { color: cores.textoFraco, fontSize: 15, lineHeight: 21 },
  mono: { color: cores.acento, fontSize: 14, fontFamily: 'monospace' },
  campo: {
    backgroundColor: cores.superficie2,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 12,
    color: cores.texto,
    fontSize: 17,
    padding: 16,
  },
  erro: { color: cores.perigo, fontSize: 15, lineHeight: 21 },
  rodape: { padding: 20, gap: 4 },
  botao: { backgroundColor: cores.acento, borderRadius: 12, padding: 18, alignItems: 'center' },
  botaoApagado: { opacity: 0.4 },
  botaoTexto: { color: cores.acentoTexto, fontSize: 17, fontWeight: '800' },
  link: { color: cores.acento, fontSize: 16, textAlign: 'center', padding: 12 },
});
