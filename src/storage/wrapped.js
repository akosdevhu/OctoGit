import { FS } from '../lib/optional';

// OctoWrapped: évenkénti számlálók (melyik repót nyitottad meg, melyikbe küldtél issue-t / PR-t, hova kommenteltél).
// Csak számokat tárol repónként, eseménynaplót nem, ezért kicsi marad.
const FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_wrapped.json` : null;

// A korábbi, évszám nélküli megnyitás-számláló (views.js) fájlja: egyszer ebből indul az idei év.
const VIEWS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_views.json` : null;

export const KINDS = ['views', 'issues', 'prs', 'comments'];

// Az adott év OctoWrappedje minden évben december 16-án (helyi idő szerint, éjfélkor) nyílik meg.
// Előtte az adott év statisztikái nem láthatók. A korábbi évek már megnyíltak, azok mindig elérhetők.
export const WRAPPED_MONTH = 11; // december (0-tól számolva)
export const WRAPPED_DAY = 16;
export const wrappedUnlockDate = (year) => new Date(year, WRAPPED_MONTH, WRAPPED_DAY, 0, 0, 0, 0);
export const isWrappedUnlocked = (year, now) => (now || new Date()).getTime() >= wrappedUnlockDate(year).getTime();

// Melyik év OctoWrappedjét nézted meg (megnyitottad, akárhonnan): ettől tűnik el a főoldali értesítés.
// octogit_*.json, így a biztonsági mentés is viszi.
const SEEN_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_wrapped_seen.json` : null;

let DATA = null;
let loading = null;
let timer = null;

const emptyYear = () => ({ views: {}, issues: {}, prs: {}, comments: {} });

async function readJson(path) {
  try {
    const info = await FS.getInfoAsync(path);
    if (!info.exists) return null;
    return JSON.parse(await FS.readAsStringAsync(path));
  } catch (e) {
    return null;
  }
}

async function ensure() {
  if (DATA) return DATA;
  if (!loading) {
    loading = (async () => {
      let d = FILE ? await readJson(FILE) : null;
      if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
      if (!d.years || typeof d.years !== 'object') d.years = {};
      if (!d.seeded && VIEWS_FILE) {
        // Az eddigi megnyitásokból azok, amelyek utolsó nyitása idén volt, az idei évhez számítanak.
        const old = await readJson(VIEWS_FILE);
        const y = String(new Date().getFullYear());
        if (old && typeof old === 'object') {
          const cur = d.years[y] || (d.years[y] = emptyYear());
          Object.keys(old).forEach((k) => {
            const v = old[k];
            if (v && v.n > 0 && v.t && String(new Date(v.t).getFullYear()) === y) cur.views[k] = (cur.views[k] || 0) + v.n;
          });
        }
        d.seeded = true;
      }
      DATA = d;
      return d;
    })();
  }
  return loading;
}

function saveSoon() {
  if (!FILE) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      await FS.writeAsStringAsync(FILE, JSON.stringify(DATA));
    } catch (e) {}
  }, 800);
}

// Mentés előtt: a függő (késleltetett) írást azonnal lemezre teszi.
export async function flushWrapped() {
  clearTimeout(timer);
  if (FILE && DATA) {
    try {
      await FS.writeAsStringAsync(FILE, JSON.stringify(DATA));
    } catch (e) {}
  }
}

// Visszaállítás után: a memóriában lévő másolat eldobása, hogy ne írja felül a visszaállított fájlt.
export function dropWrappedCache() {
  clearTimeout(timer);
  DATA = null;
  loading = null;
}

// kind: 'views' | 'issues' | 'prs' | 'comments'; repo: 'tulajdonos/név'
export async function bumpWrapped(kind, repo) {
  if (!repo || KINDS.indexOf(kind) < 0) return;
  try {
    const d = await ensure();
    const y = String(new Date().getFullYear());
    const cur = d.years[y] || (d.years[y] = emptyYear());
    cur[kind][repo] = (cur[kind][repo] || 0) + 1;
    saveSoon();
  } catch (e) {}
}

export async function getWrappedYear(year) {
  try {
    const d = await ensure();
    const y = d.years[String(year)];
    return y ? { ...emptyYear(), ...y } : emptyYear();
  } catch (e) {
    return emptyYear();
  }
}

// Azok az évek (növekvő sorrendben), amikben van legalább egy számolt esemény; az üres éveket kihagyja.
export async function getWrappedYears() {
  try {
    const d = await ensure();
    return Object.keys(d.years)
      .filter((y) => {
        const v = d.years[y];
        return v && KINDS.some((k) => sumMap(v[k]) > 0);
      })
      .map(Number)
      .filter((n) => !isNaN(n))
      .sort((x, y) => x - y);
  } catch (e) {
    return [];
  }
}

// { 'a/b': 3, ... } -> [{ repo, n }] csökkenő sorrendben, legfeljebb `max` elem
export function topList(map, max) {
  return Object.keys(map || {})
    .map((repo) => ({ repo, n: map[repo] }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.repo.localeCompare(b.repo))
    .slice(0, max || 5);
}

export const sumMap = (map) => Object.keys(map || {}).reduce((s, k) => s + (map[k] || 0), 0);

// A legutóbb megnézett év (0, ha még egyiket sem).
export async function loadWrappedSeen() {
  const d = SEEN_FILE ? await readJson(SEEN_FILE) : null;
  const n = d ? Number(d.year) : 0;
  return n > 0 ? n : 0;
}

export function saveWrappedSeen(year) {
  if (!SEEN_FILE) return;
  FS.writeAsStringAsync(SEEN_FILE, JSON.stringify({ year })).catch(() => {});
}
