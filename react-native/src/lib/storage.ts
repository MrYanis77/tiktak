/**
 * Stockage des jetons : trousseau chiffré du téléphone (expo-secure-store),
 * localStorage sur le web (prévisualisation uniquement).
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export async function getSecure(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function setSecure(key: string, value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (value === null) globalThis.localStorage?.removeItem(key);
      else globalThis.localStorage?.setItem(key, value);
    } catch {
      // stockage indisponible (navigation privée) : la session reste en mémoire
    }
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value);
}
