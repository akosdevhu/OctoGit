import { useMemo, useEffect, useSyncExternalStore } from 'react';
import { Animated } from 'react-native';

// A kereső (SearchDock) és a képernyő közös állapota, oldalanként külön példányban.
const INITIAL = { query: '', filterVisible: false, filtersActive: false, onFilter: null };

function createDock() {
  let state = INITIAL;
  const subs = new Set();
  const subscribe = (fn) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };
  const snapshot = () => state;
  // A lista görgetési helye (natív meghajtás): a sáv ezt követi.
  const scroll = new Animated.Value(0);
  const set = (patch) => {
    if (Object.keys(patch).every((k) => Object.is(state[k], patch[k]))) return;
    state = { ...state, ...patch };
    subs.forEach((fn) => fn());
  };
  const reset = () => {
    scroll.setValue(0);
    set(INITIAL);
  };
  return { scroll, set, reset, use: () => useSyncExternalStore(subscribe, snapshot) };
}

export const exploreDock = createDock();
export const reposDock = createDock();

// A képernyő listájának (PullScroll) bekötése. Lefelé görgetve a sáv feljebb csúszik, amíg a kereső (rowH)
// el nem tűnik a fejléc mögött; bárhol a listában visszafelé görgetve azonnal visszajön.
export function useDockScroll(dock, rowH) {
  useEffect(() => dock.reset, [dock]);
  const lift = useMemo(() => {
    // Az iOS-es túlhúzás (negatív érték) nem számít görgetésnek.
    const y = dock.scroll.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' });
    // diffClamp: az elmozdulás irányát követi, nem a lista tetejétől mért távolságot.
    return Animated.multiply(Animated.diffClamp(y, 0, rowH), -1);
  }, [dock, rowH]);
  // chipLift 0: a "Frissítés" gomb a teljes sáv alatt jelenik meg, mert visszagörgetéskor a kereső is látszik.
  return { lift, scrollProps: { scrollAnim: dock.scroll, chipLift: 0 } };
}
