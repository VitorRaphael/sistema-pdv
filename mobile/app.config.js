/**
 * Completa o `app.json` com o que não vai para o repositório.
 *
 * A `apiKey` Web do Firebase vem de `EXPO_PUBLIC_FIREBASE_API_KEY`, que o Expo
 * lê do `mobile/.env` (fora do git; modelo em `mobile/.env.example`). Sem ela o
 * app do dono abre a tela que diz qual campo falta (`src/dono/configuracao.ts`).
 */
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    firebase: {
      ...config.extra?.firebase,
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
    },
  },
});
