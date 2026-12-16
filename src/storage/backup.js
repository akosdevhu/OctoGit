import { Platform, Share } from 'react-native';
import { ExpoSharing, ExpoUpdates, FS } from '../lib/optional';
import { pickFiles } from '../services/pickers';
import { appVersion } from '../utils/appInfo';
import { dropViewsCache, flushViews } from './views';
import { dropWrappedCache, flushWrapped } from './wrapped';

// Biztonsági mentés: minden, ami nem a GitHubon van, hanem az app saját adata (octogit_*.json fájlok):
// OctoWrapped és megnyitás-statisztikák, kitűzött repók, fontos / kész értesítések, megjelenés (kitek, saját kit),
// nyelv, kapcsolók, repónkénti képmappák, minijáték rekord, üzenőfal-olvasottság.
// A bejelentkezési token és a refresh token NEM kerül bele (biztonsági okból); visszaállítás után sem kell újra bejelentkezni.
const NAME_RE = /^octogit_[A-Za-z0-9_-]+\.json$/;
const SKIP = ['octogit_update_dismissed.json'];
const FORMAT = 1;

const pad = (n) => String(n).padStart(2, '0');

export const backupAvailable = () => !!(FS && FS.documentDirectory && FS.readDirectoryAsync);

export async function collectBackup() {
  await flushWrapped();
  await flushViews();
  const files = {};
  const names = await FS.readDirectoryAsync(FS.documentDirectory);
  for (const name of names) {
    if (!NAME_RE.test(name) || SKIP.indexOf(name) >= 0) continue;
    try {
      files[name] = JSON.parse(await FS.readAsStringAsync(`${FS.documentDirectory}${name}`));
    } catch (e) {
      // sérült fájlt kihagyjuk
    }
  }
  return { app: 'octogit', format: FORMAT, createdAt: new Date().toISOString(), appVersion: appVersion() || '', files };
}

const fileName = () => {
  const d = new Date();
  return `octogit-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Visszatérés: { ok, cancelled?, count, name }
export async function exportBackup() {
  const data = await collectBackup();
  const count = Object.keys(data.files).length;
  const text = JSON.stringify(data);
  const base = fileName();
  if (Platform.OS === 'android' && FS.StorageAccessFramework) {
    try {
      const SAF = FS.StorageAccessFramework;
      const perm = await SAF.requestDirectoryPermissionsAsync();
      if (!perm.granted) return { ok: false, cancelled: true, count };
      const uri = await SAF.createFileAsync(perm.directoryUri, base, 'application/json');
      await FS.writeAsStringAsync(uri, text, { encoding: FS.EncodingType ? FS.EncodingType.UTF8 : 'utf8' });
      return { ok: true, count, name: `${base}.json` };
    } catch (e) {
      // tovább a megosztásra
    }
  }
  try {
    if (FS.cacheDirectory) {
      const uri = `${FS.cacheDirectory}${base}.json`;
      await FS.writeAsStringAsync(uri, text);
      if (ExpoSharing && ExpoSharing.shareAsync && (!ExpoSharing.isAvailableAsync || (await ExpoSharing.isAvailableAsync()))) {
        await ExpoSharing.shareAsync(uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'OctoGit' });
        return { ok: true, count, name: `${base}.json` };
      }
      if (Platform.OS === 'ios') {
        await Share.share({ url: uri });
        return { ok: true, count, name: `${base}.json` };
      }
    }
  } catch (e) {
    // utolsó lehetőség: szövegként megosztjuk
  }
  const r = await Share.share({ message: text, title: base });
  return { ok: r.action !== Share.dismissedAction, cancelled: r.action === Share.dismissedAction, count, name: `${base}.json` };
}

// Kiválasztott mentésfájl beolvasása és ellenőrzése (még nem ír semmit).
export async function pickBackup() {
  const picked = await pickFiles();
  if (!picked.length) return null;
  const raw = await FS.readAsStringAsync(picked[0].uri);
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    data = null;
  }
  if (!data || data.app !== 'octogit' || !data.files || typeof data.files !== 'object' || Array.isArray(data.files)) throw new Error('invalid');
  if (typeof data.format === 'number' && data.format > FORMAT) throw new Error('newer');
  const names = Object.keys(data.files).filter((n) => NAME_RE.test(n) && SKIP.indexOf(n) < 0);
  if (!names.length) throw new Error('invalid');
  return { data, names, createdAt: data.createdAt || '' };
}

// A mentés tartalmával felülírja az app adatait. Utána újra kell indítani az appot.
export async function applyBackup(picked) {
  let n = 0;
  for (const name of picked.names) {
    await FS.writeAsStringAsync(`${FS.documentDirectory}${name}`, JSON.stringify(picked.data.files[name]));
    n += 1;
  }
  dropWrappedCache();
  dropViewsCache();
  return n;
}

// true, ha sikerült újraindítani; különben a felhasználónak kell kézzel.
export async function reloadApp() {
  try {
    if (ExpoUpdates && ExpoUpdates.reloadAsync) {
      await ExpoUpdates.reloadAsync();
      return true;
    }
  } catch (e) {}
  return false;
}
