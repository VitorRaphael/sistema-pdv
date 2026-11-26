# Gerar o APK e atualizar os celulares

Decidido em 2026-11-26, quando a cota grátis do EAS acabou no meio do mês e o
APK 1.4.3 não saiu pela nuvem. Desde então **o APK é montado no notebook** e só
o arquivo pronto sobe para a Expo, para gerar o link de sempre.

## Por que assim

A conta da Expo é a `vitor0703`, no plano **Free**: 15 builds Android por mês
na nuvem (a cota volta no dia 1º). Cada `eas build` na nuvem gasta um, e um
build cancelado também conta. Um APK de teste a cada ajuste esgota a cota.

O **build local** (`eas build --local`) faz o mesmo trabalho no notebook:

| | Build na nuvem (antigo) | Build local (atual) |
|---|---|---|
| Gasta a cota de 15/mês | sim | **não** |
| Custo | grátis até a cota | grátis, sem limite |
| Chave que assina o APK | keystore da conta EAS | **a mesma** (baixada da conta) |
| Tempo | fila de baixa prioridade | ~15 min (primeira vez), menos depois |

Como a keystore é a mesma, o APK local **instala por cima** do que está nos
celulares, sem desinstalar e sem perder login ou dados. Conferido no 1.4.3: o
certificado SHA-256 (`5eb4fc2b…a05313`) é igual ao do 1.4.2 feito na nuvem.

**Descartado: uma segunda conta Expo** para ganhar mais 15 builds. Fere os
termos da Expo (contornar limite) e a conta nova teria outra keystore: o APK
não instalaria por cima.

## O que precisa estar instalado (uma vez por máquina)

Nada disso pede `sudo`; fica tudo na pasta do usuário.

- **JDK 17** pelo SDKMAN: `sdk install java 17.0.21.1+2-tem`, respondendo
  **não** a "set as default". O Java padrão da máquina (25) não muda; o 17 só
  entra no build, pelo `JAVA_HOME`. O Gradle do React Native não aceita bem o 25.
- **Android SDK** em `~/Android/Sdk`:
  - `cmdline-tools/latest`, o zip `commandlinetools-linux-*_latest.zip` da Google;
  - pelo `sdkmanager`, depois de aceitar as licenças (`yes | sdkmanager --licenses`):
    `platform-tools`, `platforms/android-37.0`, `build-tools;37.0.0`,
    `ndk;27.1.12297006`.
- As versões certas estão em `mobile/node_modules/react-native/gradle/libs.versions.toml`
  (`compileSdk`, `buildTools`, `ndkVersion`). Ao subir o Expo/React Native,
  confira lá e instale a versão nova.
- Estar logado no EAS: `npx eas whoami` deve mostrar `vitor0703`.

## Passo a passo de uma versão nova

1. **Subir a versão** em `mobile/app.json`:
   - `expo.version`: o número que aparece para as pessoas (1.4.3 → 1.4.4);
   - `expo.android.versionCode`: **sempre +1** (10 → 11). O Android recusa
     atualizar para um `versionCode` menor ou igual ao instalado.
2. **Commitar.** O build local monta o que está **commitado** no git, não o que
   está solto na pasta.
3. **Montar o APK** (em `mobile/`):

   ```bash
   export JAVA_HOME=~/.sdkman/candidates/java/17.0.21.1+2-tem
   export ANDROID_HOME=~/Android/Sdk ANDROID_SDK_ROOT=~/Android/Sdk
   export PATH=$JAVA_HOME/bin:$PATH
   npx eas build --platform android --profile apk --local --non-interactive \
     --output ~/Downloads/projeto-turing-1.4.4.apk
   ```

4. **Gerar o link** para baixar no celular:

   ```bash
   npx eas upload -p android --build-path ~/Downloads/projeto-turing-1.4.4.apk --non-interactive
   ```

   Ele devolve um link `expo.dev/accounts/vitor0703/projects/projeto-turing-atendente/builds/…`,
   igual ao dos builds da nuvem. Isso gasta a cota de **"Uploaded builds"**
   (10 por mês), que é **separada** dos 15 builds.
5. **Registrar** no `CONTEXT.md` a versão, o `versionCode` e o link.

## Atualizar o app nos celulares

O app não está na Play Store e **não tem atualização pela internet** (OTA: o
`expo-updates` não está instalado). Toda mudança chega instalando o APK novo
em cada aparelho: atendente, totem e dono.

**Pelo link (o jeito do dia a dia):**

1. Abrir o link no celular e baixar o APK.
2. Na primeira vez, o Android pede **"Permitir instalar apps desta fonte"**:
   ativar para o navegador e voltar.
3. **"Deseja atualizar este app?"** → **Atualizar**.
4. Se o Play Protect avisar que o app é desconhecido: **Mais detalhes →
   Instalar mesmo assim**. O aviso aparece porque o app não veio da Play Store.
5. Conferir em Configurações → Apps → Projeto Turing: a versão nova.

**Pelo cabo (bom para o totem, que fica parado):** com Depuração USB ligada no
aparelho (Modo desenvolvedor),
`~/Android/Sdk/platform-tools/adb install -r ~/Downloads/projeto-turing-X.Y.Z.apk`.

## Quando ainda usar o build na nuvem

Só se o notebook não puder fazer o build (sem a máquina, SDK quebrado). O
comando é o mesmo sem `--local` e **gasta 1 da cota**. Não cancele um build da
nuvem sem motivo: o cancelado também conta.
