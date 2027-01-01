import { useEffect, useSyncExternalStore } from 'react';
import { getStoredToken } from '../../auth';
import { ExpoImage, FS, ImageManipulator } from '../lib/optional';
import { ghGet } from '../services/githubApi';
import { analyzePng, analyzeSvg } from '../utils/iconLook';
import { areIconsOff, iconsOffLoaded, useIconsOff } from './iconsOff';

let DocPicker = null;
try {
  DocPicker = require('expo-document-picker');
} catch (e) {
  DocPicker = null;
}

let ImgPicker = null;
try {
  ImgPicker = require('expo-image-picker');
} catch (e) {
  ImgPicker = null;
}

// Repó ikonok, csak a telefonon tárolva.
// Bejegyzés: { mode: 'auto' | 'custom' | 'none', file, sha, checked }
//   auto   : a repóban talált icon fájl (file = '' ha nincs ilyen)
//   custom : a felhasználó saját képe
//   none   : mindig az alapértelmezett könyv / lakat
const DIR = FS && FS.documentDirectory ? FS.documentDirectory : null;
const INDEX = DIR ? `${DIR}octogit_repo_icons.json` : null;

const FOUND_TTL = 7 * 24 * 3600 * 1000; // ennyi idő után nézzük meg, változott-e az ikon
const MISSING_TTL = 24 * 3600 * 1000; // ha nem volt icon.png, ennyi idő után keressük újra
const RETRY_AFTER = 10 * 60 * 1000; // hálózati hiba / kéréskorlát után
const MAX_BYTES = 2 * 1024 * 1024;
const PARALLEL = 1; // egyszerre ennyi repót vizsgálunk, hogy a lista ne fogyassza el a kéréskorlátot
const SKIP_DIRS = /(^|\/)(node_modules|vendor|pods|build|dist|tests?|examples?)\//i;
// Elfogadott formátumok, előnyben a lista eleje. SVG-t csak az expo-image tud megjeleníteni.
const TYPES = ['png', 'webp', ...(ExpoImage ? ['svg'] : []), 'jpg', 'jpeg', 'gif', 'ico', 'bmp', 'avif', 'heic', 'heif'];
const ICON_NAME = new RegExp(`(^|/)icon\\.(${TYPES.join('|')})$`, 'i');
const MIME = { png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', ico: 'image/x-icon', bmp: 'image/bmp', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif' };
const SCAN_V = 3; // a keresési szabály változásakor a korábbi eredményeket újra ellenőrizzük
const extOf = (path) => (String(path || '').split('?')[0].match(/\.([A-Za-z0-9]{2,5})$/) || [])[1]?.toLowerCase() || '';

let state = {};
let epoch = 0;
const subs = new Set();
const failed = new Map(); // kulcs -> mikor próbálható újra
const queued = new Set();
const queue = [];
let running = 0;

const keyOf = (owner, name) => `${owner}/${name}`.toLowerCase();
const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const emit = () => subs.forEach((fn) => fn());
const persist = () => {
  if (INDEX) FS.writeAsStringAsync(INDEX, JSON.stringify(state)).catch(() => {});
};
const removeFile = (file) => {
  if (file && DIR && !file.startsWith('data:')) FS.deleteAsync(DIR + file, { idempotent: true }).catch(() => {});
};
const put = (key, entry) => {
  const old = state[key];
  state = { ...state };
  if (entry) state[key] = entry;
  else delete state[key];
  if (old && old.file && (!entry || entry.file !== old.file)) removeFile(old.file);
  emit();
  persist();
};
const newFile = (ext) => `repoicon_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

const loaded = (async () => {
  if (!INDEX) return;
  try {
    if (!(await FS.getInfoAsync(INDEX)).exists) return;
    const saved = JSON.parse(await FS.readAsStringAsync(INDEX));
    if (saved && typeof saved === 'object') {
      state = { ...saved, ...state };
      emit();
    }
  } catch (e) {
    // sérült index: az ikonokat újra megkeressük
  }
})();

// A legfelsőbb szinten lévő icon fájl nyer, azonos mélységnél az assets mappa, azon belül a TYPES sorrendje.
function bestIcon(tree) {
  const score = (p) => p.split('/').length * 10 - (/(^|\/)assets?\//i.test(p) ? 1 : 0);
  const rank = (p) => TYPES.indexOf(extOf(p));
  return (
    (tree || [])
      .filter((f) => f.type === 'blob' && ICON_NAME.test(f.path) && !SKIP_DIRS.test(f.path) && f.size > 0 && f.size <= MAX_BYTES)
      .sort((a, b) => score(a.path) - score(b.path) || rank(a.path) - rank(b.path) || a.path.localeCompare(b.path))[0] || null
  );
}

async function scan(owner, name) {
  const key = keyOf(owner, name);
  const started = epoch;
  const token = await getStoredToken();
  if (!token) return; // bemutató mód / nincs belépés
  const base = `/repos/${owner}/${name}`;
  let icon = null;
  try {
    // Privát repónak nincs ikonja. Itt is ellenőrizzük, mert a hívó nem mindig tudja még, hogy privát.
    const info = await ghGet(base, token);
    if (!info || !info.private) {
      const d = await ghGet(`${base}/git/trees/HEAD?recursive=1`, token);
      icon = bestIcon(d && d.tree);
    }
  } catch (e) {
    if (!e || (e.status !== 404 && e.status !== 409)) throw e; // 409: üres repó
  }
  const cur = state[key];
  // Közben a felhasználó mást választott, vagy kijelentkezett: nem írjuk felül.
  const stale = () => started !== epoch || (state[key] && state[key].mode !== 'auto');
  if (stale()) return;
  if (!icon) return put(key, { mode: 'auto', file: '', sha: '', v: SCAN_V, checked: Date.now() });
  if (cur && cur.sha === icon.sha && cur.file) return put(key, { ...cur, v: SCAN_V, checked: Date.now() });
  const blob = await ghGet(`${base}/git/blobs/${icon.sha}`, token);
  const b64 = String((blob && blob.content) || '').replace(/\s/g, '');
  if (!b64 || stale()) return;
  const ext = extOf(icon.path);
  let file = `data:${MIME[ext]};base64,${b64}`;
  if (DIR) {
    file = newFile(ext);
    await FS.writeAsStringAsync(DIR + file, b64, { encoding: 'base64' });
    if (stale()) return removeFile(file);
  }
  put(key, { mode: 'auto', file, sha: icon.sha, v: SCAN_V, checked: Date.now() });
}

function pump() {
  while (running < PARALLEL && queue.length) {
    const { owner, name } = queue.shift();
    const key = keyOf(owner, name);
    running += 1;
    scan(owner, name)
      .catch(() => failed.set(key, Date.now() + RETRY_AFTER))
      .finally(() => {
        running -= 1;
        queued.delete(key);
        pump();
      });
  }
}

async function request(owner, name) {
  await loaded;
  await iconsOffLoaded;
  if (areIconsOff()) return;
  const key = keyOf(owner, name);
  const e = state[key];
  if (e && e.mode !== 'auto') return;
  if (e && e.v === SCAN_V && Date.now() - e.checked < (e.file ? FOUND_TTL : MISSING_TTL)) return;
  if (queued.has(key) || (failed.get(key) || 0) > Date.now()) return;
  queued.add(key);
  queue.push({ owner, name });
  setTimeout(pump, 800); // előbb a lista jelenjen meg, az ikonkeresés ráér
}

const LOOK_V = 1; // az elemzés változásakor újraszámoljuk
const looking = new Set();
let lookChain = Promise.resolve();

async function readLook(file) {
  const inline = file.startsWith('data:');
  const uri = inline ? file : DIR + file;
  const ext = inline ? (file.match(/^data:image\/([a-z-]+)/) || [])[1] : extOf(file);
  if (String(ext).startsWith('svg')) {
    return inline ? null : analyzeSvg(await FS.readAsStringAsync(uri));
  }
  // Ha van image-manipulator: minden formátumból kicsi PNG (gyorsabb is).
  if (ImageManipulator && ImageManipulator.manipulateAsync) {
    const r = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 128 } }], { format: 'png', base64: true });
    return analyzePng(r.base64);
  }
  if (ext !== 'png') return null;
  return analyzePng(inline ? file.split(',')[1] : await FS.readAsStringAsync(uri, { encoding: 'base64' }));
}

// Egyszerre egy képet elemzünk, az eredmény a bejegyzésbe kerül.
function requestLook(key, file) {
  if (looking.has(file)) return;
  looking.add(file);
  lookChain = lookChain.then(async () => {
    await new Promise((done) => setTimeout(done, 1500)); // ne az első kirajzolással egy időben terheljen
    let look = null;
    try {
      look = await readLook(file);
    } catch (e) {
      look = null;
    }
    const cur = state[key];
    if (cur && cur.file === file) put(key, { ...cur, look, lookV: LOOK_V });
    looking.delete(file);
  });
}

// { uri, mode, look }. Ha kell, a háttérben elindítja az icon fájl keresését.
// Privát repónál mindig üres az uri, és a korábban letöltött ikon törlődik.
export function useRepoIcon(owner, name, isPrivate) {
  const key = keyOf(owner, name);
  const entry = useSyncExternalStore(subscribe, () => state[key]);
  const off = useIconsOff();
  useEffect(() => {
    if (!owner || !name) return;
    if (!isPrivate) request(owner, name);
    else if (entry && entry.mode === 'auto' && entry.file) put(key, null);
  }, [key, entry, isPrivate, off]);
  const file = !off && !isPrivate && entry && entry.mode !== 'none' ? entry.file : '';
  const uri = !file ? '' : file.startsWith('data:') ? file : DIR + file;
  const ready = !!file && entry.lookV === LOOK_V;
  useEffect(() => {
    if (file && !ready) requestLook(key, file);
  }, [key, file, ready]);
  return { uri, mode: (entry && entry.mode) || 'auto', look: ready ? entry.look : null };
}

// Automatikus keresés (újra) egy repóra.
export function setRepoIconAuto(owner, name) {
  const key = keyOf(owner, name);
  failed.delete(key);
  put(key, null);
}

export function setRepoIconNone(owner, name) {
  put(keyOf(owner, name), { mode: 'none', file: '', checked: Date.now() });
}

// Kép a telefon galériájából, négyzetre vágva. false, ha a felhasználó megszakította.
export async function pickRepoIcon(owner, name) {
  if (!ImgPicker || !DIR) throw new Error('noimgpicker');
  const perm = ImgPicker.requestMediaLibraryPermissionsAsync ? await ImgPicker.requestMediaLibraryPermissionsAsync() : { granted: true };
  if (perm && perm.granted === false && perm.accessPrivileges !== 'limited') throw new Error('noperm');
  const r = await ImgPicker.launchImageLibraryAsync({
    mediaTypes: ImgPicker.MediaType ? ['images'] : ImgPicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.9,
    exif: false,
  });
  const asset = r && !r.canceled && r.assets && r.assets[0];
  if (!asset) return false;
  const ext = (String(asset.uri).split('?')[0].match(/\.([A-Za-z0-9]{2,5})$/) || [])[1] || 'jpg';
  const file = newFile(ext.toLowerCase());
  await FS.copyAsync({ from: asset.uri, to: DIR + file });
  put(keyOf(owner, name), { mode: 'custom', file, checked: Date.now() });
  return true;
}

// Kép a telefon fájljai közül (pl. SVG vagy ICO, amit a galéria nem mutat). false, ha megszakították.
export async function pickRepoIconFile(owner, name) {
  if (!DocPicker || !DIR) throw new Error('nopicker');
  const r = await DocPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
  if (!r || r.canceled || r.type === 'cancel') return false;
  const asset = (r.assets && r.assets[0]) || r;
  let ext = extOf(asset.name);
  if (!TYPES.includes(ext)) ext = TYPES.find((t) => MIME[t] === asset.mimeType) || '';
  if (!ext) throw new Error('type');
  const file = newFile(ext);
  await FS.copyAsync({ from: asset.uri, to: DIR + file });
  put(keyOf(owner, name), { mode: 'custom', file, checked: Date.now() });
  return true;
}

// Átnevezéskor a kézzel választott beállítás az új névre kerül.
export function moveRepoIcon(owner, oldName, newName) {
  const from = keyOf(owner, oldName);
  const to = keyOf(owner, newName);
  const e = state[from];
  if (!e || from === to) return;
  removeFile(state[to] && state[to].file);
  state = { ...state, [to]: e };
  delete state[from];
  emit();
  persist();
}

// Kijelentkezéskor: a repókból letöltött (akár privát) ikonok törlődnek, a saját választások maradnak.
export async function clearAutoRepoIcons() {
  epoch += 1;
  queue.length = 0;
  queued.clear();
  failed.clear();
  await loaded;
  const next = {};
  Object.keys(state).forEach((k) => {
    if (state[k].mode === 'auto') removeFile(state[k].file);
    else next[k] = state[k];
  });
  state = next;
  emit();
  persist();
}
