import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// SecureStore is encrypted device storage. The web fallback exists only for browser previews.
const web = Platform.OS === 'web';
export const storage = {
  get: async (key: string) => (web ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItemAsync(key)),
  set: async (key: string, value: string) => (web ? globalThis.localStorage?.setItem(key, value) : SecureStore.setItemAsync(key, value)),
  remove: async (key: string) => (web ? globalThis.localStorage?.removeItem(key) : SecureStore.deleteItemAsync(key)),
};
