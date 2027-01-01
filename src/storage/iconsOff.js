import { useSyncExternalStore } from 'react';
import { FS } from '../lib/optional';

// Repó ikonok kikapcsolása: mindenhol a sablon ikon (könyv / lakat) jelenik meg.
const FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_icons_off.json` : null;

let off = false;
let touched = false; // a betöltés ne írja felül a közben átállított kapcsolót
const subs = new Set();

const publish = (v) => {
  off = v;
  subs.forEach((fn) => fn());
};

export const iconsOffLoaded = (async () => {
  if (!FILE) return;
  try {
    if (!(await FS.getInfoAsync(FILE)).exists) return;
    const saved = JSON.parse(await FS.readAsStringAsync(FILE));
    if (!touched) publish(saved === true);
  } catch (e) {
    // sérült beállítás: az ikonok bekapcsolva maradnak
  }
})();

export const areIconsOff = () => off;

export function setIconsOff(v) {
  touched = true;
  publish(!!v);
  if (FILE) FS.writeAsStringAsync(FILE, JSON.stringify(off)).catch(() => {});
}

const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const useIconsOff = () => useSyncExternalStore(subscribe, areIconsOff);
