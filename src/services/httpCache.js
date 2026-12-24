// httpCache.js – közös ETag-gyorsítótár és kérés-összevonás a GitHub API hívásokhoz
// (a gyökérbeli github.js és a services/githubApi.js is ezt használja).
//
// ETag: ha az adat nem változott, a GitHub üres 304-es választ ad. Ez nem számít bele a rate limitbe,
// és szinte semmi adatot nem visz át (kevesebb rádió-, JSON- és CPU-használat). A válasz SZÖVEGÉT tároljuk,
// és minden hívó maga parse-olja: így egyik hívó sem tudja véletlenül módosítani a másik adatát.
//
// A gyorsítótár csak memóriában él. Nem kötjük a tokenhez (a token 8 óránként megújul, és minden megújításkor
// eldobna mindent), hanem kijelentkezéskor ürítjük: clearHttpCache() (AppRoot.handleLogout és 401-es válasz).

const MAX_ENTRIES = 80;
const BUDGET = 6000000; // összes karakter (~12 MB memória)
const MAX_ONE = 2000000; // ennél nagyobb választ (pl. óriás README) nem tárolunk

const entries = new Map(); // kulcs -> { etag, text, size }  (a Map sorrendje = használati sorrend, az első a legrégebbi)
const inflight = new Map();
let used = 0;
let epoch = 0;

export const cacheEpoch = () => epoch;

export function cacheGet(key) {
  const e = entries.get(key);
  if (!e) return null;
  entries.delete(key);
  entries.set(key, e);
  return e;
}

// ep: a kérés indulásakor olvasott cacheEpoch(); ha közben kiürítették (kijelentkezés), a válasz nem kerül be.
export function cacheSet(key, etag, text, ep) {
  if (ep !== undefined && ep !== epoch) return;
  const old = entries.get(key);
  if (old) {
    used -= old.size;
    entries.delete(key);
  }
  if (!etag || !text || text.length > MAX_ONE) return;
  entries.set(key, { etag, text, size: text.length });
  used += text.length;
  while (entries.size > MAX_ENTRIES || used > BUDGET) {
    const k = entries.keys().next().value;
    used -= entries.get(k).size;
    entries.delete(k);
  }
}

export function clearHttpCache() {
  epoch += 1;
  entries.clear();
  inflight.clear();
  used = 0;
}

// Ugyanarra a kulcsra egyszerre induló kérések egyetlen hálózati kérésen osztoznak
// (pl. indulás + visszatérés + adatváltozás-esemény egyszerre frissít).
export function dedupe(key, start) {
  const cur = inflight.get(key);
  if (cur) return cur;
  const p = start().finally(() => {
    if (inflight.get(key) === p) inflight.delete(key);
  });
  inflight.set(key, p);
  return p;
}
