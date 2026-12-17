// Stockage clé / valeur synchrone (équivalent de localStorage) : mobile = expo-sqlite, web = kv.web.ts.
// Le jeton du joueur va dans le trousseau sécurisé du téléphone (expo-secure-store).
import Storage from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';

export function kvGet<T>(k: string, def: T): T {
  try { const s = Storage.getItemSync(k); const v = s == null ? null : JSON.parse(s); return v == null ? def : v; } catch { return def; }
}
export function kvSet(k: string, v: unknown): void {
  try { Storage.setItemSync(k, JSON.stringify(v)); } catch {}
}

// SecureStore n'accepte que [A-Za-z0-9._-] dans les clés : les nôtres conviennent.
export function secretGet<T>(k: string, def: T): T {
  try { const s = SecureStore.getItem(k); const v = s == null ? null : JSON.parse(s); return v == null ? def : v; } catch { return def; }
}
export function secretSet(k: string, v: unknown): void {
  try {
    if (v == null) SecureStore.deleteItemAsync(k).catch(() => {});
    else SecureStore.setItem(k, JSON.stringify(v));
  } catch {}
}
