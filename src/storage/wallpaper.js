import { useSyncExternalStore } from 'react';
import { FS } from '../lib/optional';

let ImgPicker = null;
try {
  ImgPicker = require('expo-image-picker');
} catch (e) {
  ImgPicker = null;
}

// A saját háttérkép: a kép másolata és a sötétítés mértéke az app saját mappájában tárolódik.
const DIR = FS && FS.documentDirectory ? FS.documentDirectory : null;
const SETTINGS_FILE = DIR ? `${DIR}octogit_wallpaper.json` : null;
export const DEFAULT_DIM = 0.45;

// file: a kiválasztott kép ('' = sima háttér), files: minden korábban hozzáadott kép.
let state = { file: '', uri: '', files: [], dim: DEFAULT_DIM };
const subs = new Set();

export const wallpaperUri = (file) => (file && DIR ? DIR + file : '');

const publish = (next) => {
  // Csak a fájlnevet mentjük: a mappa útvonala (iOS-en) frissítés után megváltozhat.
  const merged = { ...state, ...next };
  state = { ...merged, uri: wallpaperUri(merged.file) };
  subs.forEach((fn) => fn());
};

const persist = () => {
  if (SETTINGS_FILE) FS.writeAsStringAsync(SETTINGS_FILE, JSON.stringify({ file: state.file, files: state.files, dim: state.dim })).catch(() => {});
};

(async () => {
  if (!SETTINGS_FILE) return;
  try {
    if (!(await FS.getInfoAsync(SETTINGS_FILE)).exists) return;
    const saved = JSON.parse(await FS.readAsStringAsync(SETTINGS_FILE));
    // A régi mentésben csak a kiválasztott kép (file) van: az is bekerül a listába.
    const all = Array.isArray(saved.files) ? saved.files.slice() : [];
    if (saved.file && !all.includes(saved.file)) all.push(saved.file);
    const files = [];
    for (const f of all) if ((await FS.getInfoAsync(DIR + f)).exists) files.push(f);
    publish({ file: files.includes(saved.file) ? saved.file : '', files, dim: typeof saved.dim === 'number' ? saved.dim : DEFAULT_DIM });
  } catch (e) {
    // sérült beállítás: marad a sima háttér
  }
})();

const removeFile = (file) => {
  if (file && DIR) FS.deleteAsync(DIR + file, { idempotent: true }).catch(() => {});
};

const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const snapshot = () => state;
export const useWallpaper = () => useSyncExternalStore(subscribe, snapshot);

// Képválasztás a galériából. false, ha a felhasználó megszakította.
export async function pickWallpaper() {
  if (!ImgPicker || !DIR) throw new Error('noimgpicker');
  const perm = ImgPicker.requestMediaLibraryPermissionsAsync ? await ImgPicker.requestMediaLibraryPermissionsAsync() : { granted: true };
  if (perm && perm.granted === false && perm.accessPrivileges !== 'limited') throw new Error('noperm');
  const r = await ImgPicker.launchImageLibraryAsync({
    mediaTypes: ImgPicker.MediaType ? ['images'] : ImgPicker.MediaTypeOptions.Images,
    quality: 0.9,
    exif: false,
  });
  const asset = r && !r.canceled && r.assets && r.assets[0];
  if (!asset) return false;
  const ext = (String(asset.uri).split('?')[0].match(/\.([A-Za-z0-9]{2,5})$/) || [])[1] || 'jpg';
  // Mindig új név, különben a kép-gyorsítótár a régit mutatná.
  const file = `octogit_wallpaper_${Date.now()}.${ext.toLowerCase()}`;
  await FS.copyAsync({ from: asset.uri, to: DIR + file });
  publish({ file, files: [...state.files, file] });
  persist();
  return true;
}

// file = '' : sima háttér. A képek megmaradnak a listában.
export function selectWallpaper(file) {
  publish({ file });
  persist();
}

export function setWallpaperDim(dim) {
  publish({ dim });
  persist();
}

export function deleteWallpaper(file) {
  publish({ file: state.file === file ? '' : state.file, files: state.files.filter((f) => f !== file) });
  persist();
  removeFile(file);
}
