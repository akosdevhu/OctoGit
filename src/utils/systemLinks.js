import { Platform, Linking } from 'react-native';

// Android rendszerbeállítás: „Megnyitás alapértelmezetten” → github.com linkek.
// A natív modul (modules/octo-links) olvassa a valós állapotot és nyitja meg a megfelelő rendszer-oldalt.
// Ha a modul nincs a buildben (pl. csak OTA frissítés), nem dob hibát: az állapot 'unknown', a megnyitás pedig az app infólapjára esik vissza.
let Native = null;
try {
  const core = require('expo-modules-core');
  Native = core.requireOptionalNativeModule ? core.requireOptionalNativeModule('OctoLinks') : null;
} catch (e) {
  Native = null;
}

export const GH_HOST = 'github.com';

// 'on'         – az app kezeli a github.com linkeket (ellenőrzött vagy a felhasználó által hozzáadott)
// 'off'        – nem ő kezeli
// 'undeclared' – a buildben nincs github.com intent-filter (app.json)
// 'unknown'    – nem lekérdezhető (nem Android, Android 11 vagy régebbi, vagy nincs natív modul)
export function readSystemLinks() {
  if (Platform.OS !== 'android' || !Native || !Native.getState) return Promise.resolve('unknown');
  try {
    return Promise.resolve(Native.getState(GH_HOST)).catch(() => 'unknown');
  } catch (e) {
    return Promise.resolve('unknown');
  }
}

export function openLinkSettings() {
  if (Platform.OS !== 'android') return Promise.resolve();
  try {
    if (Native && Native.openSettings) {
      Native.openSettings();
      return Promise.resolve();
    }
  } catch (e) {}
  return Linking.openSettings().catch(() => {});
}
