import { useSyncExternalStore } from 'react';
import { FS } from '../lib/optional';

// Liquid Glass témában az üveghatás kikapcsolható: ilyenkor az üveges felületek AMOLED fekete hátteret kapnak.
export const AMOLED = '#000000';
export const AMOLED_ON = '#1c1c1e'; // a kijelölt gomb / chip, hogy a tiszta feketétől megkülönböztethető maradjon
export const AMOLED_FILL = { backgroundColor: AMOLED, borderColor: 'transparent' };
export const AMOLED_FILL_ON = { backgroundColor: AMOLED_ON };

const FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_glass_off.json` : null;

let off = false;
let touched = false; // a betöltés ne írja felül a közben átállított kapcsolót
const subs = new Set();

const publish = (v) => {
  off = v;
  subs.forEach((fn) => fn());
};

(async () => {
  if (!FILE) return;
  try {
    if (!(await FS.getInfoAsync(FILE)).exists) return;
    const saved = JSON.parse(await FS.readAsStringAsync(FILE));
    if (!touched) publish(saved === true);
  } catch (e) {
    // sérült beállítás: marad az üveghatás
  }
})();

export function setGlassOff(v) {
  touched = true;
  publish(!!v);
  if (FILE) FS.writeAsStringAsync(FILE, JSON.stringify(off)).catch(() => {});
}

const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const snapshot = () => off;
export const useGlassOff = () => useSyncExternalStore(subscribe, snapshot);
