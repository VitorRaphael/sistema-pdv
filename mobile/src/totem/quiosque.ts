/**
 * Modo quiosque do totem: tela sempre acesa, barra de navegação oculta no
 * Android e orientação travada em paisagem enquanto o fluxo do totem estiver
 * montado. Ao desmontar (saída autorizada pelo PDV), desfaz os três.
 *
 * Todas as chamadas são best-effort: em ambiente de teste ou aparelho sem
 * suporte a algum módulo nativo, o totem segue operando normalmente.
 */

import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Platform } from 'react-native';

const TAG_KEEP_AWAKE = 'totem-quiosque';

export async function ativarQuiosque(): Promise<void> {
  try {
    await activateKeepAwakeAsync(TAG_KEEP_AWAKE);
  } catch {
    // Sem suporte no ambiente atual.
  }

  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
  } catch {
    // Sem suporte no ambiente atual.
  }

  if (Platform.OS === 'android') {
    try {
      await NavigationBar.setVisibilityAsync('hidden');
    } catch {
      // Sem suporte no ambiente atual.
    }
  }
}

export async function desativarQuiosque(): Promise<void> {
  try {
    await deactivateKeepAwake(TAG_KEEP_AWAKE);
  } catch {
    // Sem suporte no ambiente atual.
  }

  try {
    await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  } catch {
    // Sem suporte no ambiente atual.
  }

  if (Platform.OS === 'android') {
    try {
      await NavigationBar.setVisibilityAsync('visible');
    } catch {
      // Sem suporte no ambiente atual.
    }
  }
}
