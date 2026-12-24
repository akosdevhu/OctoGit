import { useSyncExternalStore } from 'react';
import { Animated } from 'react-native';

// Az Explore keresője a fejlécbe is be tud úszni, a fejléc viszont a képernyők FÖLÖTT van, ezért a kereső
// nem az ExploreScreenben, hanem külön rétegben (ExploreSearchDock) él. A kettő közös állapota itt van.
const INITIAL = { query: '', filterVisible: false, filtersActive: false, onFilter: null, collapsed: false };
let state = INITIAL;
const subs = new Set();

const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const snapshot = () => state;
export const useDock = () => useSyncExternalStore(subscribe, snapshot);

export function setDock(patch) {
  if (Object.keys(patch).every((k) => Object.is(state[k], patch[k]))) return;
  state = { ...state, ...patch };
  subs.forEach((fn) => fn());
}

// Az Explore lista görgetési helye (natív meghajtás): a kereső és a sáv ezt követi.
export const dockScroll = new Animated.Value(0);

export function resetDock() {
  dockScroll.setValue(0);
  setDock(INITIAL);
}
