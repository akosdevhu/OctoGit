import { FS } from '../lib/optional';

// Az utolsó betöltött profil / repólista / értesítések lemezre mentve: induláskor ez azonnal megjelenik,
// a friss adat a háttérben tölt be, és csendben leváltja. (Nincs üres kezdőképernyő a hálózatra várva.)
// Fontos: a fájlnév NEM octogit_*.json, így a biztonsági mentés (backup.js) nem viszi magával a GitHub-adatokat.
const FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}gh_snapshot_cache.json` : null;
const VERSION = 1;

let lastBody = '';
let blocked = false;

// Belépett munkamenet indulásakor: újra engedélyezi a mentést.
export function armSnapshot() {
  blocked = false;
}

export async function loadSnapshot() {
  if (!FILE) return null;
  try {
    const text = await FS.readAsStringAsync(FILE);
    const s = JSON.parse(text);
    if (!s || s.v !== VERSION || !s.user || !Array.isArray(s.repos) || !Array.isArray(s.notifs)) return null;
    lastBody = text;
    return s;
  } catch (e) {
    return null;
  }
}

// Csak akkor ír, ha az adat tényleg változott.
export function saveSnapshot({ user, repos, notifs }) {
  if (!FILE || blocked || !user) return;
  const body = JSON.stringify({ v: VERSION, user, repos, notifs });
  if (body === lastBody) return;
  lastBody = body;
  FS.writeAsStringAsync(FILE, body).catch(() => {});
}

// Kijelentkezéskor: a másik fiók adata sem villanhat fel.
export function clearSnapshot() {
  blocked = true;
  lastBody = '';
  if (FILE) FS.deleteAsync(FILE, { idempotent: true }).catch(() => {});
}
